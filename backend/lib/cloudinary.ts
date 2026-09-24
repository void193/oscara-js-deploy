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
      // Cloudinary's secure_url embeds a version segment (/v169.../) that's
      // only a cache-busting hint — dropping it gives a stable URL that
      // always resolves to the current asset. Frontend/Hero.tsx derives a
      // "-mobile" variant URL by string-replacing the extension on the
      // stored URL (see Hero.tsx); a version segment that differs between
      // the desktop/mobile uploads would silently break that trick.
      resolve(result.secure_url.replace(/\/v\d+\//, "/"));
    };

    // Large videos time out easily as a single request over a
    // slow/variable connection — upload_chunked_stream splits them into
    // chunks (6MB default) so a hiccup only costs one chunk, not the
    // whole upload. Images stay on the plain stream upload.
    const stream =
      options.resourceType === "video"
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
