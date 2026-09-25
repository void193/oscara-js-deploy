import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

// Two things applied to every stored URL:
// 1. Drop the version segment (/v169.../) — it's only a cache-busting
//    hint; a stable URL without it still always resolves to the current
//    asset, and keeps URLs predictable for Hero.tsx's mobile-variant
//    derivation.
// 2. Insert Cloudinary's q_auto,f_auto transformation right after
//    /upload/ — this asks Cloudinary's own infrastructure to
//    compress/reformat the asset for delivery instead of doing that
//    locally (Render's free-tier CPU is far too throttled for that).
function toStableUrl(secureUrl: string): string {
  const versionless = secureUrl.replace(/\/v\d+\//, "/");
  return versionless.replace("/upload/", "/upload/q_auto,f_auto/");
}

function uploadOnce(
  buffer: Buffer,
  options: { folder: string; publicId: string; resourceType: "image" | "video" }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const uploadOptions = {
      folder: options.folder,
      public_id: options.publicId,
      resource_type: options.resourceType,
      overwrite: false,
      timeout: 120_000,
    };
    const callback: import("cloudinary").UploadResponseCallback = (error, result) => {
      if (error || !result) return reject(error ?? new Error("Cloudinary upload failed"));
      resolve(toStableUrl(result.secure_url));
    };

    // Chunked upload has real per-request overhead (session init, one
    // round trip per chunk) — worth it only once a single request is
    // actually likely to time out. Measured: a 2MB video via
    // upload_chunked_stream took 44-58s, the same file via plain
    // upload_stream took 10s. Only route genuinely large videos through
    // chunking; everything else uses the plain, faster path.
    const CHUNK_THRESHOLD_BYTES = 20 * 1024 * 1024; // 20MB
    const useChunked = options.resourceType === "video" && buffer.length > CHUNK_THRESHOLD_BYTES;
    const stream = useChunked
      ? cloudinary.uploader.upload_chunked_stream(uploadOptions, callback)
      : cloudinary.uploader.upload_stream(uploadOptions, callback);
    stream.end(buffer);
  });
}

export async function uploadBuffer(
  buffer: Buffer,
  options: { folder: string; publicId: string; resourceType: "image" | "video" }
): Promise<string> {
  const attempts = 3;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await uploadOnce(buffer, options);
    } catch (err) {
      lastError = err;
      if (attempt < attempts) await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  throw lastError;
}

// Renames an existing asset in place (no re-upload, no content change) —
// used to give already-uploaded files descriptive, keyword-relevant names
// for image-search SEO instead of their original screenshot/camera
// filenames. overwrite:false means this throws instead of silently
// clobbering a different asset if the target name is somehow already taken.
export async function renameAsset(
  fromPublicId: string,
  toPublicId: string,
  resourceType: "image" | "video"
): Promise<string> {
  const result = await cloudinary.uploader.rename(fromPublicId, toPublicId, {
    resource_type: resourceType,
    overwrite: false,
  });
  return toStableUrl(result.secure_url);
}

// Extracts a Cloudinary public_id (folder + filename, no extension, no
// transformation/version segments) from one of our stored URLs. Relies on
// every asset living under the "oscara/" folder — that's the one constant
// across both the q_auto,f_auto-prefixed URLs (current) and the older
// un-prefixed ones (uploaded before that transformation was added).
export function extractPublicId(url: string): string | null {
  const match = url.match(/\/upload\/(?:[a-z_,\d]+\/)?(oscara\/[^?]+)\.\w+(?:$|\?)/);
  return match ? match[1] : null;
}
