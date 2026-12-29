import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return ["/store/:path*", "/cart/:path*", "/checkout/:path*", "/order/:path*"]
      .map(source => ({ source, destination: "/", permanent: false }));
  },
  devIndicators: false,
};

export default nextConfig;
