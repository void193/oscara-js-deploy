import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };

export function uploadBuffer(
  buffer: Buffer,
  options: { folder: string; publicId: string; resourceType: "image" | "video" }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: options.publicId,
        resource_type: options.resourceType,
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) return reject(error ?? new Error("Cloudinary upload failed"));
        // Cloudinary's secure_url embeds a version segment (/v169.../) that's
        // only a cache-busting hint — dropping it gives a stable URL that
        // always resolves to the current asset. Frontend/Hero.tsx derives a
        // "-mobile" variant URL by string-replacing the extension on the
        // stored URL (see Hero.tsx); a version segment that differs between
        // the desktop/mobile uploads would silently break that trick.
        resolve(result.secure_url.replace(/\/v\d+\//, "/"));
      }
    );
    stream.end(buffer);
  });
}
