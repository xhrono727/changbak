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
export type Picks = { ok: true; week: string; picks: Pick[] } | ({ ok: false } & Failure);
export type Failure = { reason: "key" | "limit" | "down" | "slow"; message: string };

/** 추천 목록을 받지 못했을 때 화면에 그대로 나오는 말 (components/notice.tsx) */
const MESSAGES: Record<Failure["reason"], string> = {
  slow: "GenRank.com 응답이 늦어 추천 목록을 기다리고 있습니다. 받는 대로 산 이름을 채웁니다.",
  down: "GenRank.com이 지금 답하지 않습니다. 잠시 뒤 새로 고쳐 주세요.",
  limit: "GenRank.com에서 오늘 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 열어 주세요.",
  key: "GenRank.com 접속 키가 없거나 맞지 않아 추천 목록을 읽지 못했습니다.",
};
const fail = (reason: Failure["reason"]) => ({ ok: false as const, reason, message: MESSAGES[reason] });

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
  if (!process.env.GENRANK_API_KEY) return fail("key");
  try {
    const { runs } = await get<Runs>("/runs?language=ko&scope=national&weeks=4", 6 * HOUR);
    const week = runs.filter((r) => r.status === "completed").map((r) => r.week_start).sort().at(-1);
    if (!week) return fail("down");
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
    return fail(status === 429 ? "limit" : status === 401 || status === 403 ? "key" : "down");
  }
}

/** 화면은 이만큼만 기다린다. 늦으면 늦다고 알리고, 받던 응답은 마저 받아 다음 요청에 쓴다. */
const PATIENCE = 2500;
export async function loadPicksSoon(): Promise<Picks> {
  const coming = loadPicks();
  after(() => coming);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<Picks>((ok) => {
    timer = setTimeout(() => ok(fail("slow")), PATIENCE);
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
