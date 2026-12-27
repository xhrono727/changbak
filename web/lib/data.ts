import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { entityUrl, loadPicks, loadPicksSoon, type Question } from "./genrank";
import { sights, typicalMinutes, type Line, type Peak, type Side, type Station } from "./line";
import { baseName, findPlace, type Place } from "./match";

export type Span = { from: number; to: number; side: Side; best: number; km: number; rise: number };
export type Blocked = { at: number; km: number; eye: number; by_km: number; by_m: number; profile: number[] };
export type FullPeak = Place & { nearest_km: number; spans: Span[]; blocked?: Blocked };
export type Mountain = {
  /** 산 이름 (주소에도 쓴다) */
  name: string;
  place: Place;
  /** 노선별 계산 결과. 40 km 안에 있을 때만 있다. */
  on: Partial<Record<LineSlug, FullPeak>>;
  genrank: { name: string; url: string; rank: number; category: string; categoryName: string };
};

export const LINES = ["yongsan-mokpo", "seoul-busan"] as const;
export type LineSlug = (typeof LINES)[number];
export const isLine = (s: string): s is LineSlug => (LINES as readonly string[]).includes(s);
const read = async (file: string) => JSON.parse(await readFile(file, "utf8"));

export const loadLine = cache(async (slug: LineSlug): Promise<Line> => read(path.join(process.cwd(), "public", "lines", `${slug}.json`)));
const loadPeaks = cache(async (slug: LineSlug): Promise<Map<string, FullPeak>> => {
  const { peaks } = (await read(path.join(process.cwd(), "data", "lines", `${slug}.json`))) as { peaks: FullPeak[] };
  return new Map(peaks.map((p) => [`${p.lat},${p.lon}`, p]));
});

/** AI가 추천한 산을 봉우리와 맞추고, 노선마다 보이는지 붙인다. */
const build = async (picks: typeof loadPicks) => {
  const [gazetteer, res, ...perLine] = await Promise.all([read(path.join(process.cwd(), "data", "gazetteer.json")) as Promise<Record<string, Place>>, picks(), ...LINES.map((l) => loadPeaks(l))]);
  if (!res.ok) return { ok: false as const, reason: res.reason, message: res.message, mountains: [] as Mountain[] };
  const out = new Map<string, Mountain>();
  for (const p of res.picks) {
    const hit = findPlace(p.name, gazetteer);
    if (!hit || out.has(hit.base)) continue;
    const on: Mountain["on"] = {};
    LINES.forEach((l, i) => {
      const peak = perLine[i].get(`${hit.place.lat},${hit.place.lon}`);
      if (peak) on[l] = peak;
    });
    out.set(hit.base, { name: hit.base, place: hit.place, on, genrank: { name: p.name, url: entityUrl(p.slug), rank: p.rank, category: p.category, categoryName: p.categoryName } });
  }
  return { ok: true as const, week: res.week, mountains: [...out.values()] };
};
/** 화면용. 추천 목록이 늦으면 기다리지 않고 늦다고 알린다. */
export const loadMountains = cache(() => build(loadPicksSoon));
/** 사이트맵과 공유 그림용. 끝까지 기다린다. */
export const loadMountainsFully = cache(() => build(loadPicks));

const TOP = "places-travel-mountains";
/** 산 순위 1~3위. 셋 다 봉우리와 맞췄을 때만 돌려준다. */
export function topThree(mountains: Mountain[]): Mountain[] {
  const top = [1, 2, 3].map((r) => mountains.find((m) => m.genrank.category === TOP && m.genrank.rank === r));
  return top.every((m) => m !== undefined) ? top : [];
}

export const visibleOn = (m: Mountain, l: LineSlug) => (m.on[l]?.spans.length ?? 0) > 0;
export const isVisible = (m: Mountain) => LINES.some((l) => visibleOn(m, l));

/** 창에 이름을 붙일 산 (이름, 위도, 경도, 높이, 보이는 구간) */
export const toPeak = (m: Mountain, l: LineSlug): Peak => [m.name, m.place.lat, m.place.lon, m.place.elev, m.on[l]!.spans.map((s) => [s.from, s.to, s.side, s.rise])];

/** 높이와 보임의 관계: 보이는 산 가운데 가장 높은 산, 그보다 높은 산들, 700m가 안 되는 산들 */
export function byHeight(mountains: Mountain[]) {
  const seen = mountains.filter(isVisible).sort((a, b) => b.place.elev - a.place.elev);
  if (!seen.length) return null;
  const low = mountains.filter((m) => m.place.elev < 700);
  const higher = mountains.filter((m) => m.place.elev > seen[0].place.elev).sort((a, b) => b.place.elev - a.place.elev);
  return { tallest: seen[0], higher, low: low.length, lowSeen: low.filter(isVisible).length };
}

/** 질문의 답에 나온 산. 둘레길이나 코스 이름은 산이 아니므로 뺀다. */
export function answered(q: Question, mountains: Mountain[]): { m: Mountain; count: number }[] {
  const out = new Map<string, { m: Mountain; count: number }>();
  for (const n of q.named) {
    const m = mountains.find((x) => x.name === baseName(n.name));
    if (m && !out.has(m.name)) out.set(m.name, { m, count: n.count });
  }
  return [...out.values()];
}

export type Seat = { L: string[]; R: string[] };
/** 그 구간을 낮에 갈 때 왼쪽과 오른쪽 창에서 보이는 산. 건물이 많은 구간은 뺀다. */
export function seat(mountains: Mountain[], line: Line, from: Station, to: Station): Seat {
  const slug = line.slug as LineSlug;
  const picks = mountains.filter((m) => visibleOn(m, slug)).map((m) => toPeak(m, slug));
  const seen = sights(picks, line, { from, to, dep: 0, arr: typicalMinutes(line, from, to) }).filter((s) => !s.urban);
  const names = (side: Side) => [...new Set(seen.filter((s) => s.side === side).sort((a, b) => b.rise - a.rise).map((s) => s.name))];
  return { L: names("L"), R: names("R") };
}
export const seatPath = (line: { slug: string }, from: Station, to: Station) => `/line/${line.slug}/${from.slug}/${to.slug}`;
/** "왼쪽 창에 앉으세요"에 해당하는 짧은 답 */
export function seatAnswer({ L, R }: Seat): string {
  if (!L.length && !R.length) return "보이는 산 없음";
  return L.length === R.length ? `양쪽 ${L.length}곳씩` : L.length > R.length ? `왼쪽 창 ${L.length}곳, 오른쪽 ${R.length}곳` : `오른쪽 창 ${R.length}곳, 왼쪽 ${L.length}곳`;
}
