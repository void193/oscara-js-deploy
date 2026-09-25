import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GoldLabel } from "@/components/ui/GoldLabel";
import { DiamondDivider } from "@/components/ui/DiamondDivider";
import { ImageGallery } from "@/components/ImageGallery";
import { Reveal } from "@/components/ui/Reveal";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { slug } });
  if (!project || !project.published) return {};

  const title = project.location ? `${project.title} — ${project.location}` : project.title;
  const description =
    project.description ||
    `${project.title} — a project by Ojaskaraa Builders${project.location ? ` in ${project.location}` : ""}, Nepal.`;

  return {
    title,
    description,
    alternates: { canonical: `/projects/${slug}` },
    openGraph: project.featuredImage ? { images: [project.featuredImage] } : undefined,
  };
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await prisma.project.findUnique({
    where: { slug },
    include: { images: { orderBy: { order: "asc" } } },
  });
  if (!project || !project.published) notFound();

  const related = await prisma.project.findMany({
    where: { published: true, id: { not: project.id }, category: project.category },
    orderBy: { order: "asc" },
    take: 3,
  });

  const galleryMedia = project.images.map((i) => ({
    url: i.url,
    type: (i.mediaType === "video" ? "video" : "image") as "image" | "video",
  }));
  const media =
    project.featuredImage && !galleryMedia.some((m) => m.url === project.featuredImage)
      ? [{ url: project.featuredImage, type: "image" as const }, ...galleryMedia]
      : galleryMedia;

  return (
    <div className="bg-ink-950 pt-32 pb-28">
      <div className="mx-auto max-w-5xl px-6 md:px-10">
        <Link href="/projects" className="text-xs text-bone/50 hover:text-bone">
          ← Back to Projects
        </Link>
        <Reveal>
          <GoldLabel className="mt-4 text-xs">{project.category || "[FILL: Category]"}</GoldLabel>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="mt-4 font-display text-4xl text-gold-3d sm:text-5xl md:text-6xl">{project.title}</h1>
        </Reveal>
        {project.location && (
          <Reveal delay={0.12}>
            <p className="mt-3 flex items-center gap-2 text-sm uppercase tracking-widest2 text-emerald-400/90">
              <span className="h-1.5 w-1.5 rotate-45 border border-emerald-400" />
              {project.location}
            </p>
          </Reveal>
        )}
        <Reveal delay={0.15}>
          <DiamondDivider align="start" className="my-10 max-w-xs" />
        </Reveal>

        <Reveal delay={0.2}>
          <ImageGallery items={media} alt={project.title} />
        </Reveal>

        <Reveal delay={0.25} className="mt-14 max-w-2xl">
          <p className="text-base leading-relaxed text-bone/60 sm:text-lg">
            {project.description || "[FILL: Project information]"}
          </p>
        </Reveal>

        {related.length > 0 && (
          <div className="mt-24">
            <p className="text-[11px] uppercase tracking-widest2 text-gold-300 mb-6">Related Projects</p>
            <div className="flex flex-wrap gap-6">
              {related.map((r) => (
                <Link
                  key={r.id}
                  href={`/projects/${r.slug}`}
                  className="text-sm text-bone/60 hover:text-gold-200 border-b border-gold-700/30 pb-1 transition-colors"
                >
                  {r.title}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
