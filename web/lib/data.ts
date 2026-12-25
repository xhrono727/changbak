import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { entityUrl, loadPicks } from "./genrank";
import type { Line, Peak, Side } from "./line";
import { findPlace, type Place } from "./match";

export type Span = { from: number; to: number; side: Side; best: number; km: number; rise: number };
export type Blocked = { at: number; km: number; eye: number; by_km: number; by_m: number; profile: number[] };
export type FullPeak = Place & { nearest_km: number; spans: Span[]; blocked?: Blocked };
export type Mountain = {
  /** 산 이름 (주소에도 쓴다) */
  name: string;
  place: Place;
  /** 이 노선에서 40 km 안에 있을 때만 */
  peak: FullPeak | null;
  genrank: { name: string; url: string; rank: number; category: string; categoryName: string };
};

export const LINE = "yongsan-mokpo";
const read = async (file: string) => JSON.parse(await readFile(file, "utf8"));

export const loadLine = cache(async (): Promise<Line> => read(path.join(process.cwd(), "public", "lines", `${LINE}.json`)));
const loadPeaks = cache(async (): Promise<Map<string, FullPeak>> => {
  const { peaks } = (await read(path.join(process.cwd(), "data", "lines", `${LINE}.json`))) as { peaks: FullPeak[] };
  return new Map(peaks.map((p) => [`${p.lat},${p.lon}`, p]));
});

/** AI가 추천한 산을 봉우리와 맞추고, 이 노선에서 보이는지 붙인다. */
export const loadMountains = cache(async () => {
  const [peaks, gazetteer, res] = await Promise.all([loadPeaks(), read(path.join(process.cwd(), "data", "gazetteer.json")) as Promise<Record<string, Place>>, loadPicks()]);
  if (!res.ok) return { ok: false as const, reason: res.reason, mountains: [] as Mountain[] };
  const out = new Map<string, Mountain>();
  for (const p of res.picks) {
    const hit = findPlace(p.name, gazetteer);
    if (!hit || out.has(hit.base)) continue;
    const peak = peaks.get(`${hit.place.lat},${hit.place.lon}`) ?? null;
    out.set(hit.base, { name: hit.base, place: hit.place, peak, genrank: { name: p.name, url: entityUrl(p.slug), rank: p.rank, category: p.category, categoryName: p.categoryName } });
  }
  return { ok: true as const, week: res.week, mountains: [...out.values()] };
});

export const isVisible = (m: Mountain) => (m.peak?.spans.length ?? 0) > 0;

/** 창에 이름을 붙일 산 (이름, 위도, 경도, 높이, 보이는 구간) */
export const toPeak = (m: Mountain): Peak => [m.name, m.place.lat, m.place.lon, m.place.elev, m.peak!.spans.map((s) => [s.from, s.to, s.side, s.rise])];
