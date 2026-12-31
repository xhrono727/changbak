import type { NextConfig } from "next";
export default {
  outputFileTracingIncludes: { "/*": ["./data/**", "./public/lines/**", "./assets/**", "./app/*.css"] },
  headers: async () => [{ source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] }],
} satisfies NextConfig;
