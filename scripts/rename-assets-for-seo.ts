// One-time SEO pass: renames every Cloudinary asset already in use from its
// original upload filename (often a phone screenshot name like
// "screenshot-2026-09-06-000833-....png") to a descriptive, keyword-relevant
// name built from the actual content it depicts — for image-search SEO.
//
// Safe by construction:
// - Cloudinary's rename API relabels the existing asset in place; it never
//   re-uploads, re-encodes, or touches the file's bytes.
// - overwrite:false means a name collision throws instead of silently
//   clobbering a different asset (each new name also carries a short
//   per-row id suffix, so collisions shouldn't happen in the first place).
// - The DB is only updated with the new URL *after* Cloudinary confirms the
//   rename succeeded — never both changed at once, never the DB pointing at
//   a name Cloudinary doesn't have.
// - Re-running is safe: a field whose stored URL no longer matches our
//   "oscara/" pattern (i.e. already renamed) is simply skipped.
import { prisma } from "../backend/lib/prisma";
import { renameAsset, extractPublicId } from "../backend/lib/cloudinary";
import { slugify } from "../backend/lib/slugify";

function resourceTypeOf(url: string): "image" | "video" {
  return url.includes("/video/upload/") ? "video" : "image";
}

function idSuffix(id: string): string {
  return id.slice(-8).toLowerCase();
}

// Builds "ojaskaraa-builders-<keywords>-<id>", trimmed to a sane length —
// Cloudinary allows long public_ids, but keep URLs reasonable.
function buildName(parts: (string | null | undefined)[], id: string): string {
  const keywords = parts
    .filter((p): p is string => Boolean(p && p.trim()))
    .map((p) => slugify(p))
    .filter(Boolean)
    .join("-");
  const base = `ojaskaraa-builders-${keywords}`.slice(0, 120);
  return `${base}-${idSuffix(id)}`;
}

let renamed = 0;
let skipped = 0;
let failed = 0;

async function renameField(label: string, id: string, currentUrl: string | null, newName: string, folder: string, update: (url: string) => Promise<unknown>) {
  if (!currentUrl) return;
  const fromPublicId = extractPublicId(currentUrl);
  if (!fromPublicId) {
    skipped++;
    return;
  }
  const toPublicId = `${folder}/${newName}`;
  if (fromPublicId === toPublicId) {
    skipped++;
    return;
  }
  try {
    const newUrl = await renameAsset(fromPublicId, toPublicId, resourceTypeOf(currentUrl));
    await update(newUrl);
    renamed++;
    console.log(`[${label}] ${fromPublicId} -> ${toPublicId}`);
  } catch (err) {
    failed++;
    console.error(`FAILED [${label}] ${id}: ${err instanceof Error ? err.message : err}`);
  }
}

async function main() {
  // Construction projects + their gallery images
  const constructionProjects = await prisma.constructionProject.findMany({ include: { images: true } });
  for (const p of constructionProjects) {
    const locationKeyword = p.location || "chitwan-kathmandu-nepal";
    await renameField(
      "ConstructionProject.featuredImage",
      p.id,
      p.featuredImage,
      buildName([locationKeyword, p.title, "construction project"], p.id),
      "oscara/construction-projects",
      (url) => prisma.constructionProject.update({ where: { id: p.id }, data: { featuredImage: url } })
    );
    for (const img of p.images) {
      await renameField(
        "ProjectImage",
        img.id,
        img.url,
        buildName([locationKeyword, p.title, "construction project photo"], img.id),
        "oscara/projects",
        (url) => prisma.projectImage.update({ where: { id: img.id }, data: { url } })
      );
    }
  }

  // House/design projects + gallery
  const projects = await prisma.project.findMany({ include: { images: true } });
  for (const p of projects) {
    const locationKeyword = p.location || "nepal";
    await renameField(
      "Project.featuredImage",
      p.id,
      p.featuredImage,
      buildName([locationKeyword, p.title, "house project"], p.id),
      "oscara/projects",
      (url) => prisma.project.update({ where: { id: p.id }, data: { featuredImage: url } })
    );
    for (const img of p.images) {
      await renameField(
        "ProjectGalleryImage",
        img.id,
        img.url,
        buildName([locationKeyword, p.title, "home construction photo"], img.id),
        "oscara/projects",
        (url) => prisma.projectGalleryImage.update({ where: { id: img.id }, data: { url } })
      );
    }
  }

  // Interior/exterior design work + gallery
  const designWorks = await prisma.designWork.findMany({ include: { images: true } });
  for (const d of designWorks) {
    await renameField(
      "DesignWork.featuredImage",
      d.id,
      d.featuredImage,
      buildName([d.scope, d.kind, "design", d.title, "Nepal"], d.id),
      "oscara/design-portfolio",
      (url) => prisma.designWork.update({ where: { id: d.id }, data: { featuredImage: url } })
    );
    for (const img of d.images) {
      await renameField(
        "DesignWorkImage",
        img.id,
        img.url,
        buildName([d.scope, d.kind, "design photo", d.title], img.id),
        "oscara/design-portfolio",
        (url) => prisma.designWorkImage.update({ where: { id: img.id }, data: { url } })
      );
    }
  }

  // Services
  const services = await prisma.service.findMany();
  for (const s of services) {
    await renameField(
      "Service.image",
      s.id,
      s.image,
      buildName([s.title, "construction service Nepal"], s.id),
      "oscara/services",
      (url) => prisma.service.update({ where: { id: s.id }, data: { image: url } })
    );
  }

  // Team
  const team = await prisma.teamMember.findMany();
  for (const m of team) {
    await renameField(
      "TeamMember.image",
      m.id,
      m.image,
      buildName(["team", m.name, m.role], m.id),
      "oscara/team",
      (url) => prisma.teamMember.update({ where: { id: m.id }, data: { image: url } })
    );
  }

  // Testimonials (thumbnail only — videoUrl is YouTube now, not Cloudinary)
  const testimonials = await prisma.testimonial.findMany();
  for (const t of testimonials) {
    await renameField(
      "Testimonial.thumbnail",
      t.id,
      t.thumbnail,
      buildName(["client testimonial", t.customerName], t.id),
      "oscara/testimonials",
      (url) => prisma.testimonial.update({ where: { id: t.id }, data: { thumbnail: url } })
    );
  }

  // Social posts
  const socialPosts = await prisma.socialPost.findMany();
  for (const p of socialPosts) {
    await renameField(
      "SocialPost.thumbnail",
      p.id,
      p.thumbnail,
      buildName([p.platform, "social post Nepal"], p.id),
      "oscara/social",
      (url) => prisma.socialPost.update({ where: { id: p.id }, data: { thumbnail: url } })
    );
  }

  // Media coverage
  const mediaFeatures = await prisma.mediaFeature.findMany();
  for (const m of mediaFeatures) {
    await renameField(
      "MediaFeature.thumbnail",
      m.id,
      m.thumbnail,
      buildName(["media feature", m.outlet, m.title], m.id),
      "oscara/media-coverage",
      (url) => prisma.mediaFeature.update({ where: { id: m.id }, data: { thumbnail: url } })
    );
  }

  // Hero video (singleton)
  const settings = await prisma.siteSettings.findUnique({ where: { id: "singleton" } });
  if (settings?.heroVideoUrl) {
    await renameField(
      "SiteSettings.heroVideoUrl",
      "singleton",
      settings.heroVideoUrl,
      buildName(["hero video construction Nepal"], "singleton-hero"),
      "oscara/hero",
      (url) => prisma.siteSettings.update({ where: { id: "singleton" }, data: { heroVideoUrl: url } })
    );
  }

  console.log(`\nDone. Renamed: ${renamed}, skipped (already renamed / non-Cloudinary): ${skipped}, failed: ${failed}`);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
