// One-time migration: uploads every file under public/uploads/ to Cloudinary,
// then repoints every DB column that stored a local "/uploads/..." path at
// the new Cloudinary URL. Safe to re-run — Cloudinary uploads use
// overwrite:false + a deterministic public_id, so re-running just reuses the
// existing asset instead of duplicating it, and DB rows already pointing at
// a Cloudinary URL are skipped.
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../backend/lib/prisma";
import { uploadBuffer } from "../backend/lib/cloudinary";
import { readFile } from "node:fs/promises";

const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");
const VIDEO_EXT = new Set([".mp4", ".webm", ".mov"]);

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

async function main() {
  const files = await walk(UPLOADS_ROOT);
  console.log(`Found ${files.length} files under public/uploads/`);

  const urlMap = new Map<string, string>();
  let done = 0;

  for (const absPath of files) {
    const relPath = path.relative(UPLOADS_ROOT, absPath).split(path.sep).join("/");
    const oldUrl = `/uploads/${relPath}`;
    const section = relPath.split("/")[0];
    const ext = path.extname(relPath).toLowerCase();
    const publicId = path.basename(relPath, ext);
    const resourceType = VIDEO_EXT.has(ext) ? "video" : "image";

    const buffer = await readFile(absPath);
    const size = (await stat(absPath)).size;

    try {
      const newUrl = await uploadBuffer(buffer, {
        folder: `oscara/${section}`,
        publicId,
        resourceType,
      });
      urlMap.set(oldUrl, newUrl);
      done++;
      console.log(`[${done}/${files.length}] ${oldUrl} -> ${newUrl} (${(size / 1024 / 1024).toFixed(1)}MB)`);
    } catch (err) {
      console.error(`FAILED to upload ${oldUrl}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log(`\nUploaded ${urlMap.size}/${files.length} files. Updating database rows...`);

  async function migrateField<T extends { id: string }>(
    label: string,
    rows: (T & Record<string, unknown>)[],
    field: string,
    update: (id: string, value: string) => Promise<unknown>
  ) {
    let updated = 0;
    for (const row of rows) {
      const value = row[field];
      if (typeof value !== "string") continue;
      const newUrl = urlMap.get(value);
      if (!newUrl) continue;
      await update(row.id, newUrl);
      updated++;
    }
    if (updated > 0) console.log(`${label}.${field}: updated ${updated} row(s)`);
  }

  await migrateField("Category", await prisma.category.findMany(), "heroImage", (id, url) =>
    prisma.category.update({ where: { id }, data: { heroImage: url } })
  );
  await migrateField("Design", await prisma.design.findMany(), "featuredImage", (id, url) =>
    prisma.design.update({ where: { id }, data: { featuredImage: url } })
  );
  await migrateField("DesignImage", await prisma.designImage.findMany(), "url", (id, url) =>
    prisma.designImage.update({ where: { id }, data: { url } })
  );
  await migrateField("DesignWork", await prisma.designWork.findMany(), "featuredImage", (id, url) =>
    prisma.designWork.update({ where: { id }, data: { featuredImage: url } })
  );
  await migrateField("DesignWorkImage", await prisma.designWorkImage.findMany(), "url", (id, url) =>
    prisma.designWorkImage.update({ where: { id }, data: { url } })
  );
  await migrateField("ConstructionProject", await prisma.constructionProject.findMany(), "featuredImage", (id, url) =>
    prisma.constructionProject.update({ where: { id }, data: { featuredImage: url } })
  );
  await migrateField("ProjectImage", await prisma.projectImage.findMany(), "url", (id, url) =>
    prisma.projectImage.update({ where: { id }, data: { url } })
  );
  await migrateField("Project", await prisma.project.findMany(), "featuredImage", (id, url) =>
    prisma.project.update({ where: { id }, data: { featuredImage: url } })
  );
  await migrateField("ProjectGalleryImage", await prisma.projectGalleryImage.findMany(), "url", (id, url) =>
    prisma.projectGalleryImage.update({ where: { id }, data: { url } })
  );
  await migrateField("Service", await prisma.service.findMany(), "image", (id, url) =>
    prisma.service.update({ where: { id }, data: { image: url } })
  );
  await migrateField("TeamMember", await prisma.teamMember.findMany(), "image", (id, url) =>
    prisma.teamMember.update({ where: { id }, data: { image: url } })
  );
  await migrateField("Testimonial", await prisma.testimonial.findMany(), "videoUrl", (id, url) =>
    prisma.testimonial.update({ where: { id }, data: { videoUrl: url } })
  );
  await migrateField("Testimonial", await prisma.testimonial.findMany(), "thumbnail", (id, url) =>
    prisma.testimonial.update({ where: { id }, data: { thumbnail: url } })
  );
  await migrateField("SocialPost", await prisma.socialPost.findMany(), "thumbnail", (id, url) =>
    prisma.socialPost.update({ where: { id }, data: { thumbnail: url } })
  );
  await migrateField("MediaFeature", await prisma.mediaFeature.findMany(), "thumbnail", (id, url) =>
    prisma.mediaFeature.update({ where: { id }, data: { thumbnail: url } })
  );
  const siteSettings = await prisma.siteSettings.findUnique({ where: { id: "singleton" } });
  if (siteSettings?.heroVideoUrl && urlMap.has(siteSettings.heroVideoUrl)) {
    await prisma.siteSettings.update({
      where: { id: "singleton" },
      data: { heroVideoUrl: urlMap.get(siteSettings.heroVideoUrl) },
    });
    console.log("SiteSettings.heroVideoUrl: updated");
  }

  console.log("\nMigration complete.");
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
