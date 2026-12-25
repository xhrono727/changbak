import type { NextConfig } from "next";
export default {
  outputFileTracingIncludes: { "/*": ["./data/**", "./public/lines/**", "./assets/**", "./styles/**"] },
} satisfies NextConfig;
