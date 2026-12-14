import type { NextConfig } from "next";

import createNextIntlPlugin from "next-intl/plugin";

const isProd = process.env.NODE_ENV === "production";
const internalHost = process.env.TAURI_DEV_HOST || "localhost";

// NEXT_PUBLIC_* values are inlined into the static export, so a missing backend
// URL would ship a broken bundle: fail the build instead.
if (!process.env.NEXT_PUBLIC_SERVER_URL) {
  throw new Error(
    "NEXT_PUBLIC_SERVER_URL is not set. Define it in app/.env.development / app/.env.production or the shell environment.",
  );
}

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  output: "export",
  allowedDevOrigins: ["192.168.*.*"],
  // Note: This feature is required to use the Next.js Image component in SSG mode.
  // See https://nextjs.org/docs/messages/export-image-api for different workarounds.
  images: {
    unoptimized: true,
  },
  // Configure assetPrefix or else the server won't properly resolve your assets.
  assetPrefix: isProd ? undefined : `http://${internalHost}:3000`,
};

const withIntl = createNextIntlPlugin();

export default withIntl(nextConfig);
