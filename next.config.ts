import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // На проде проверяем типы — лучше поймать проблемы на CI, чем в runtime.
    ignoreBuildErrors: false,
  },
  reactStrictMode: true,

  // Папка examples исключена из проверки TypeScript через tsconfig.json:
  // это демо-код, не часть приложения, и ему не нужны production-зависимости.
  pageExtensions: ["ts", "tsx", "js", "jsx"],

  // Заголовки для корректной работы PWA и Service Worker.
  // SW не должен кешироваться браузером — иначе не обновится при деплое.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          { key: "Content-Type", value: "application/manifest+json" },
        ],
      },
    ];
  },
};

export default nextConfig;
