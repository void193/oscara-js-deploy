import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

const SITE_URL = "https://www.ojaskaraabuilders.com";

const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/projects", priority: 0.8, changeFrequency: "weekly" },
  { path: "/construction-projects", priority: 0.8, changeFrequency: "weekly" },
  { path: "/services", priority: 0.7, changeFrequency: "monthly" },
  { path: "/design", priority: 0.7, changeFrequency: "monthly" },
  { path: "/cost-estimator", priority: 0.6, changeFrequency: "monthly" },
  { path: "/testimonials", priority: 0.6, changeFrequency: "monthly" },
  { path: "/team", priority: 0.5, changeFrequency: "monthly" },
  { path: "/social", priority: 0.5, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, constructionProjects, designWorks] = await Promise.all([
    prisma.project.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    prisma.constructionProject.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    prisma.designWork.findMany({
      where: { published: true },
      select: { slug: true, kind: true, scope: true, updatedAt: true },
    }),
  ]);

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: `${SITE_URL}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  const projectEntries: MetadataRoute.Sitemap = projects.map((p) => ({
    url: `${SITE_URL}/projects/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const constructionProjectEntries: MetadataRoute.Sitemap = constructionProjects.map((p) => ({
    url: `${SITE_URL}/construction-projects/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // /design/[kind]/[scope] listing pages — only the combinations that
  // actually have published work, so the sitemap never points at an
  // effectively-empty page.
  const scopeCombos = new Set(designWorks.map((d) => `${d.kind}/${d.scope}`));
  const designScopeEntries: MetadataRoute.Sitemap = Array.from(scopeCombos).map((combo) => ({
    url: `${SITE_URL}/design/${combo}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  const designWorkEntries: MetadataRoute.Sitemap = designWorks.map((d) => ({
    url: `${SITE_URL}/design/${d.kind}/${d.scope}/${d.slug}`,
    lastModified: d.updatedAt,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [...staticEntries, ...projectEntries, ...constructionProjectEntries, ...designScopeEntries, ...designWorkEntries];
}
