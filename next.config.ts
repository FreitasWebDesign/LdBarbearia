import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // localhost is allowed by Next.js itself. Keep the explicit loopback and
  // local-network host available so client chunks can hydrate during testing.
  allowedDevOrigins: ["127.0.0.1", "192.168.0.114"],
};

export default nextConfig;
