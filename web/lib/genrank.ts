import "server-only";
import { after } from "next/server";

// GenRank.com API v2. 키는 서버에서만 읽고, 받은 응답은 저장해 쓴다.
const BASE = "https://www.genrank.com/api/v2";
// 산 순위는 235곳 안팎이라 세 쪽까지 읽는다.
const LISTS = [
  ["places-travel-mountains", 0],
  ["places-travel-mountains", 100],
  ["places-travel-mountains", 200],
  ["places-travel-parks", 0],
] as const;
const HOUR = 3600;

export type Pick = { name: string; slug: string; rank: number; category: string; categoryName: string };
export type Picks = { ok: true; week: string; picks: Pick[] } | { ok: false; reason: "key" | "limit" | "down" | "slow" };

class ApiError extends Error {
  constructor(public status: number) {
    super(`GenRank API ${status}`);
  }
}

async function get<T>(path: string, revalidate: number): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new ApiError(res.status);
  return res.json() as Promise<T>;
}

type Runs = { runs: { week_start: string; status: string }[] };
type Rankings = {
  category: { key: string; name_ko: string };
  week_start: string;
  rankings: { slug: string; name: string; rank: number }[];
};

/** 끝난 측정 주를 여섯 시간마다 확인하고, 주가 바뀌었을 때만 순위를 새로 받는다. */
export async function loadPicks(): Promise<Picks> {
  if (!process.env.GENRANK_API_KEY) return { ok: false, reason: "key" };
  try {
    const { runs } = await get<Runs>("/runs?language=ko&scope=national&weeks=4", 6 * HOUR);
    const week = runs.filter((r) => r.status === "completed").map((r) => r.week_start).sort().at(-1);
    if (!week) return { ok: false, reason: "down" };
    const pages = await Promise.all(
      LISTS.map(([c, offset]) => get<Rankings>(`/categories/${c}/rankings?language=ko&week=${week}&limit=100&offset=${offset}`, 30 * 24 * HOUR)),
    );
    const seen = new Map<string, Pick>();
    for (const p of pages)
      for (const r of p.rankings)
        if (!seen.has(r.slug)) seen.set(r.slug, { name: r.name, slug: r.slug, rank: r.rank, category: p.category.key, categoryName: p.category.name_ko });
    return { ok: true, week, picks: [...seen.values()] };
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0;
    console.error("GenRank API 응답 실패", status || String(e));
    return { ok: false, reason: status === 429 ? "limit" : status === 401 || status === 403 ? "key" : "down" };
  }
}

/** 화면은 이만큼만 기다린다. 늦으면 늦다고 알리고, 받던 응답은 마저 받아 다음 요청에 쓴다. */
const PATIENCE = 2500;
export async function loadPicksSoon(): Promise<Picks> {
  const coming = loadPicks();
  after(() => coming);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<Picks>((ok) => {
    timer = setTimeout(() => ok({ ok: false, reason: "slow" }), PATIENCE);
  });
  return Promise.race([coming, slow]).finally(() => clearTimeout(timer));
}

export const entityUrl = (slug: string) => `https://www.genrank.com/ko-kr/e/${slug}`;
export const categoryUrl = (key: string) => `https://www.genrank.com/ko-kr/c/${key}`;

/** 2026-12-20 → 2026년 12월 20일 주 */
export function weekLabel(week: string): string {
  const [y, m, d] = week.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 주`;
}
