import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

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
      // Two things baked into the stored URL:
      // 1. Drop the version segment (/v169.../) — it's only a cache-busting
      //    hint; a stable URL without it still always resolves to the
      //    current asset, and keeps URLs predictable for step 2 and for
      //    Hero.tsx's mobile-variant derivation.
      // 2. Insert Cloudinary's q_auto,f_auto transformation right after
      //    /upload/ — this asks Cloudinary's own infrastructure to
      //    compress/reformat the asset for delivery (e.g. serve video as a
      //    smaller-bitrate format, images as WebP/AVIF when supported)
      //    instead of doing that with local ffmpeg. Render's free-tier CPU
      //    is far too throttled for that (a 2MB clip took 58s to transcode
      //    locally, timing out the admin panel on anything bigger) — this
      //    moves the work off our server entirely.
      const versionless = result.secure_url.replace(/\/v\d+\//, "/");
      resolve(versionless.replace("/upload/", "/upload/q_auto,f_auto/"));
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
