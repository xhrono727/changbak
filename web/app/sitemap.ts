import type { MetadataRoute } from "next";
import { loadQuestions } from "../lib/genrank";
import { LINES, loadLine, loadMountainsFully, seat, seatPath } from "../lib/data";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  const res = await loadMountainsFully();
  const { mountains } = res;
  const questions = res.ok ? await loadQuestions(res.week, 8000) : [];
  const lines = await Promise.all(LINES.map((l) => loadLine(l)));
  const seats = lines.flatMap((line) =>
    line.stations.flatMap((a) =>
      line.stations.filter((b) => {
        if (a === b) return false;
        const s = seat(mountains, line, a, b);
        return s.L.length + s.R.length > 0;
      }).map((b) => seatPath(line, a, b)),
    ),
  );
  return ["", "/mountain", "/how", ...LINES.map((l) => `/line/${l}`), ...seats, ...questions.map((q) => `/question/${q.slug}`), ...mountains.map((m) => `/mountain/${encodeURIComponent(m.name)}`)].map((p) => ({ url: site + p }));
}
