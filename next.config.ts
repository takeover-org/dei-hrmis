import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // a self-contained server folder for the Docker image (see Dockerfile and docs/DEPLOY.md)
  output: "standalone",
  experimental: {
    // staff files are up to 10 MB (checked again in src/lib/staff/files.ts); the default is 1 MB
    serverActions: { bodySizeLimit: "11mb" },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // browsers only ever use HTTPS for this site once they have seen it (sent only over HTTPS, so harmless locally)
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
};

export default nextConfig;
