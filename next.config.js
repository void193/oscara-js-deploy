/** @type {import('next').NextConfig} */
const nextConfig = {
  // "standalone" output (.next/standalone/server.js) is for hosts that run
  // that file directly instead of the `next start` CLI (e.g. cPanel's
  // Node.js Selector / Passenger). package.json's own "start" script runs
  // `next start` — and Next.js explicitly does not support that combination
  // (it warns "next start does not work with output: standalone" and can
  // misbehave at runtime). Since nothing here actually runs the standalone
  // server, leave this unset and let `next start` serve the regular build.
  // Only re-enable this if "start" is changed to run
  // `node .next/standalone/server.js` instead.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
  },
  experimental: {
    // Next.js 16 caps request bodies passing through middleware.ts at 10MB by
    // default. Our middleware matches /api/admin/:path*, which includes the
    // media upload route — so without raising this, any video upload over
    // 10MB gets cut off before it reaches our own 200MB size check, and fails
    // with a misleading "Missing file or section" error. Match our route's
    // own cap (see MAX_SIZE_BYTES in app/api/admin/upload/route.ts).
    proxyClientMaxBodySize: "200mb",
  },
};

module.exports = nextConfig;
