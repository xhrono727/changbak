import "server-only";
import { unstable_cache } from "next/cache";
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
  slow: "GenRank.com 응답이 늦어서 추천 목록을 기다리는 중입니다. 받는 대로 산 이름이 나옵니다.",
  down: "GenRank.com이 지금 응답하지 않습니다. 잠시 뒤에 새로 고침 해 주세요.",
  limit: "GenRank.com에서 하루에 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 와 주세요.",
  key: "GenRank.com 접속 키가 없거나 틀려서 추천 목록을 읽지 못했습니다.",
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

/** AI에게 물은 질문 하나와, 답에 나온 이름마다 그 이름을 댄 AI의 수 */
export type Question = { slug: string; text: string; ais: number; named: { name: string; count: number; rank: number }[] };
type Listed = { questions: { slug: string; text: string; status: string }[] };
type Results = {
  results: {
    question: { slug: string; text: string };
    week_start: string;
    responses: { status: string; entities: { slug: string; name: string; rank: number }[] }[];
  }[];
};

/** 산 순위를 만든 질문과 답. 다섯 질문을 요청 한 번에 읽고, 이름과 수만 추려 측정 주마다 저장한다. */
const readQuestions = unstable_cache(
  async (week: string): Promise<Question[]> => {
    const { questions } = await get<Listed>("/categories/places-travel-mountains/questions?language=ko", 6 * HOUR);
    const slugs = questions.filter((q) => q.status === "active").map((q) => q.slug);
    if (!slugs.length) return [];
    // 주소에 주를 적을 수 없는 경로라 응답을 따로 저장하지 않고, 추린 결과만 주마다 저장한다.
    const { results } = await get<Results>(`/questions/results?language=ko&slugs=${slugs.join(",")}`, 0);
    if (results.some((r) => r.week_start !== week)) throw new Error("질문의 측정 주가 순위와 다름");
    return results.map(({ question, responses }) => {
      const ok = responses.filter((r) => r.status === "ok");
      const named = new Map<string, { name: string; count: number; rank: number }>();
      for (const r of ok)
        for (const e of new Map(r.entities.map((x) => [x.slug, x])).values()) {
          const old = named.get(e.slug);
          named.set(e.slug, { name: e.name, count: (old?.count ?? 0) + 1, rank: Math.min(old?.rank ?? Infinity, e.rank) });
        }
      return { slug: question.slug, text: question.text, ais: ok.length, named: [...named.values()].sort((a, b) => b.count - a.count || a.rank - b.rank) };
    });
  },
  ["questions-1"],
  { revalidate: 30 * 24 * HOUR },
);

/** 질문을 받지 못하면 빈 목록을 돌려준다. 앉을 쪽을 알려 주는 데는 필요하지 않다. */
export async function loadQuestions(week: string, patience = PATIENCE): Promise<Question[]> {
  const coming = readQuestions(week).catch((e) => {
    console.error("GenRank 질문을 읽지 못함", String(e));
    return [] as Question[];
  });
  after(() => coming);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Question[]>((ok) => {
    timer = setTimeout(() => ok([]), patience);
  });
  return Promise.race([coming, late]).finally(() => clearTimeout(timer));
}

export const questionUrl = (slug: string) => `https://www.genrank.com/ko-kr/q/${slug}`;
export const entityUrl = (slug: string) => `https://www.genrank.com/ko-kr/e/${slug}`;
export const categoryUrl = (key: string) => `https://www.genrank.com/ko-kr/c/${key}`;

/** 2026-12-20 → 2026년 12월 20일 주 */
export function weekLabel(week: string): string {
  const [y, m, d] = week.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 주`.replaceAll(" ", "\u00a0");
}
