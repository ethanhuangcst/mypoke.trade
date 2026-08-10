import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Required for docker/Dockerfile.web (Next standalone server)
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "assets.tcgdex.net",
      },
    ],
  },
  // Runtime uploads land under public/uploads but standalone does not serve them;
  // stream via API (see api/uploads/copies/...).
  async rewrites() {
    return [
      {
        source: "/uploads/copies/:userId/:name",
        destination: "/api/uploads/copies/:userId/:name",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
