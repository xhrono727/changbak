import type { MetadataRoute } from "next";
import { loadMountains } from "../lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  const { mountains } = await loadMountains();
  return ["", "/mountain", "/how", ...mountains.map((m) => `/mountain/${encodeURIComponent(m.name)}`)].map((p) => ({ url: site + p }));
}
