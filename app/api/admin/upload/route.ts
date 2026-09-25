import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { uploadBuffer } from "@/lib/cloudinary";

const ALLOWED_SECTIONS = [
  "hero",
  "categories",
  "designs",
  "design-portfolio",
  "construction-projects",
  "projects",
  "media-coverage",
  "services",
  "team",
  "testimonials",
  "social",
] as const;

// What each upload's filename is named after, instead of the source file's
// own name (a phone screenshot/camera filename like "IMG_1234" or
// "screenshot-2026-...", which carries no SEO value) — keyword-relevant to
// what's actually in the image/video, for image-search SEO. The record's
// own title/location isn't known yet at upload time (the form gets filled
// in after), so this is the most descriptive name available at this point.
const SECTION_KEYWORDS: Record<(typeof ALLOWED_SECTIONS)[number], string> = {
  hero: "ojaskaraa-builders-hero-construction-company-nepal",
  categories: "ojaskaraa-builders-category-nepal",
  designs: "ojaskaraa-builders-design-nepal",
  "design-portfolio": "ojaskaraa-builders-interior-exterior-design-nepal",
  "construction-projects": "ojaskaraa-builders-construction-project-chitwan-kathmandu",
  projects: "ojaskaraa-builders-house-construction-project-nepal",
  "media-coverage": "ojaskaraa-builders-media-feature",
  services: "ojaskaraa-builders-civil-engineering-construction-service-nepal",
  team: "ojaskaraa-builders-team-civil-engineer",
  testimonials: "ojaskaraa-builders-client-testimonial-nepal",
  social: "ojaskaraa-builders-social-post",
};

const MAX_SIZE_BYTES = 200 * 1024 * 1024; // 200MB

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const section = formData?.get("section");

  if (!(file instanceof File) || typeof section !== "string") {
    return NextResponse.json({ error: "Missing file or section" }, { status: 400 });
  }

  if (!ALLOWED_SECTIONS.includes(section as (typeof ALLOWED_SECTIONS)[number])) {
    return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  const isImage = file.type.startsWith("image/");
  const isVideo = file.type.startsWith("video/");
  if (!isImage && !isVideo) {
    return NextResponse.json({ error: "File must be an image or video" }, { status: 400 });
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "File is too large (max 200MB)" }, { status: 413 });
  }

  const ext = EXT_BY_MIME[file.type];
  if (!ext) {
    return NextResponse.json({ error: `Unsupported file type: ${file.type}` }, { status: 400 });
  }

  const buffer: Buffer = Buffer.from(await file.arrayBuffer());

  const uuid = crypto.randomUUID().slice(0, 8);
  const publicId = `${SECTION_KEYWORDS[section as (typeof ALLOWED_SECTIONS)[number]]}-${uuid}`;

  // Video/image optimization (resolution/bitrate/format) happens on
  // Cloudinary's infrastructure via the q_auto,f_auto transformation baked
  // into the returned URL (see uploadBuffer) — not locally with ffmpeg.
  // Render's free-tier CPU is far too throttled for that (a 2MB clip took
  // 58s to transcode locally, timing out the admin panel on anything
  // bigger), so this route just ships the raw file straight to Cloudinary.
  const url = await uploadBuffer(buffer, {
    folder: `oscara/${section}`,
    publicId,
    resourceType: isVideo ? "video" : "image",
  });

  return NextResponse.json({
    url,
    mediaType: isVideo ? "video" : "image",
  });
}
