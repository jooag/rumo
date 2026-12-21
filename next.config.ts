import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// YouTube embeds are the only third-party frames allowed (lessons use youtube-nocookie).
const YOUTUBE = "https://www.youtube-nocookie.com https://www.youtube.com";

/**
 * CSP without nonces (keeps pages statically prerenderable with Cache Components).
 * 'unsafe-inline' scripts are needed for Next's inline bootstrap without nonces;
 * 'unsafe-eval' and the HMR websocket are only allowed in development.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://i.ytimg.com",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  `frame-src ${YOUTUBE}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "worker-src 'self' blob:",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const yt = `self "https://www.youtube-nocookie.com" "https://www.youtube.com"`;
const permissionsPolicy = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "payment=()",
  "usb=()",
  "browsing-topics=()",
  `fullscreen=(${yt})`,
  `picture-in-picture=(${yt})`,
  `encrypted-media=(${yt})`,
  `autoplay=(${yt})`,
].join(", ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: permissionsPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Dev-only badge: keep it off the sidebar's user menu (bottom-left).
  devIndicators: { position: "bottom-right" },
  experimental: {
    // Authenticated layouts redirect when there is no session; only validate
    // instant navigation where a segment opts in via `export const instant`.
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
