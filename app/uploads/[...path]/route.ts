import { NextRequest, NextResponse } from "next/server";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";

// `next start` resolves `public/` assets against a manifest built at
// `next build` time — a file the admin panel writes to public/uploads/
// *after* the server has started reliably 404s (a cached not-found
// response, even though the file genuinely exists on disk) until the next
// rebuild. Route Handlers are dynamic per-request by default, so serving
// uploads through this one instead of relying on implicit public-folder
// serving sidesteps that entirely — it just reads whatever's on disk right
// now, every time.

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  if (segments.length === 0 || segments.some((s) => s === ".." || s.includes("/") || s.includes("\\"))) {
    return new NextResponse(null, { status: 404 });
  }

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const filePath = path.join(uploadsRoot, ...segments);
  if (filePath !== uploadsRoot && !filePath.startsWith(uploadsRoot + path.sep)) {
    return new NextResponse(null, { status: 404 });
  }

  let stats;
  try {
    stats = await stat(filePath);
  } catch {
    return new NextResponse(null, { status: 404 });
  }
  if (!stats.isFile()) return new NextResponse(null, { status: 404 });

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
  const range = request.headers.get("range");

  // Filenames are UUID-suffixed (see app/api/admin/upload/route.ts) — a
  // given URL never gets overwritten with different content, so caching it
  // hard is safe and lets browsers/CDNs stop re-requesting it entirely.
  const baseHeaders = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
  };

  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    const start = match?.[1] ? parseInt(match[1], 10) : 0;
    const end = match?.[2] ? Math.min(parseInt(match[2], 10), stats.size - 1) : stats.size - 1;
    const chunkSize = end - start + 1;
    const nodeStream = createReadStream(filePath, { start, end });
    return new NextResponse(Readable.toWeb(nodeStream) as unknown as ReadableStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${stats.size}`,
        "Content-Length": String(chunkSize),
      },
    });
  }

  const nodeStream = createReadStream(filePath);
  return new NextResponse(Readable.toWeb(nodeStream) as unknown as ReadableStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(stats.size),
    },
  });
}
