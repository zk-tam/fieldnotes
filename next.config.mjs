import { fileURLToPath } from "node:url";
import { existsSync, readdirSync } from "node:fs";

/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  webpack(config, { isServer }) {
    if (!isServer) {
      config.module.rules.push({
        test: /pdfjs-dist[\\/]build[\\/]pdf\.mjs$/,
        loader: fileURLToPath(
          new URL("./scripts/pdf-browser.cjs", import.meta.url),
        ),
      });
    }
    return config;
  },
  env: {
    NEXT_PUBLIC_SAMPLES: JSON.stringify(
      existsSync("public/books")
        ? readdirSync("public/books").filter((file) =>
            file.endsWith("-preview.pdf"),
          )
        : [],
    ),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Content-Security-Policy", value: "default-src 'self'" },
        ],
      },
    ];
  },
};

export default config;
