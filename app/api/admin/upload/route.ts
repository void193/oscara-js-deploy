import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getSessionUser } from "@/lib/auth";
import { slugify } from "@/lib/slugify";
import { transcodeVideoForWeb } from "@/lib/transcodeVideo";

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

  const baseName = slugify(file.name.replace(/\.[^.]+$/, "")) || "file";

  let buffer: Buffer = Buffer.from(await file.arrayBuffer());
  let outExt = ext;
  const isHero = section === "hero";

  if (isVideo) {
    // Phone-camera footage is routinely 4K/HEVC at 80-100+ Mbps — that's the
    // difference between a video that starts instantly and one that spins
    // for a minute on a visitor's connection. Re-encode to a capped,
    // faststart-flagged MP4; silently keep the original if ffmpeg isn't
    // available on this server (see transcodeVideoForWeb). The hero video
    // is always rendered muted (audio is pure dead weight, drop it), plays
    // full-bleed on the very first screen visitors see, and only gets
    // replaced rarely — worth spending extra encode time (preset "slow")
    // for meaningfully better quality-per-byte than everyday uploads need.
    const transcoded = await transcodeVideoForWeb(buffer, isHero ? { crf: 20, muted: true, preset: "slow" } : undefined);
    if (transcoded) {
      buffer = transcoded;
      outExt = "mp4";
    }
  }

  const uuid = crypto.randomUUID();
  const filename = `${baseName}-${uuid}.${outExt}`;

  const dir = path.join(process.cwd(), "public", "uploads", section);
  await mkdir(dir, { recursive: true });

  await writeFile(path.join(dir, filename), buffer);

  // The hero video plays full-bleed behind the whole first screen, so it's
  // worth shipping a second, much smaller variant for phones — Hero.tsx
  // picks between them with <source media>, matched by this exact
  // "-mobile" naming convention. If this step fails or ffmpeg is missing,
  // the page just falls back to the one video for everyone (see Hero.tsx).
  if (isHero && isVideo && outExt === "mp4") {
    const mobile = await transcodeVideoForWeb(Buffer.from(await file.arrayBuffer()), { maxWidth: 854, crf: 22, muted: true, preset: "slow" });
    if (mobile) {
      const mobileFilename = `${baseName}-${uuid}-mobile.${outExt}`;
      await writeFile(path.join(dir, mobileFilename), mobile);
    }
  }

  return NextResponse.json({
    url: `/uploads/${section}/${filename}`,
    mediaType: isVideo ? "video" : "image",
  });
}
