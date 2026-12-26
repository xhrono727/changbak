import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import LinePage, { type Query } from "../../../../../components/line-page";
import { isLine, loadLine, loadMountains, seat, seatAnswer, seatPath } from "../../../../../lib/data";

type Props = { params: Promise<{ slug: string; from: string; to: string }>; searchParams: Promise<Query> };

const find = cache(async (slug: string, from: string, to: string) => {
  if (!isLine(slug)) return null;
  const line = await loadLine(slug);
  const [a, b] = [from, to].map((s) => line.stations.find((x) => x.slug === s));
  return a && b && a !== b ? { slug, line, a, b } : null;
});

/** 구간마다 따로 열리는 주소. "용산에서 광주송정 갈 때 어느 쪽 창"에 바로 답한다. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const hit = await find(p.slug, p.from, p.to);
  if (!hit) return {};
  const { line, a, b } = hit;
  const res = await loadMountains();
  const s = seat(res.mountains, line, a, b);
  const names = [...s.L, ...s.R].slice(0, 4).join(", ");
  return {
    title: `${a.name}에서 ${b.name}까지, 어느 쪽 창에 앉을까`,
    description: names
      ? `${a.name}→${b.name} 고속열차 창밖으로 보이는 산: ${seatAnswer(s)}. ${names}이 보이는 시각을 기차표에 맞춰 알려 드립니다.`
      : `${a.name}→${b.name} 고속열차에서 AI가 추천한 산이 보이는지, 보이면 어느 쪽 창인지 지형으로 계산했습니다.`,
    alternates: { canonical: seatPath(line, a, b) },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [p, q] = await Promise.all([params, searchParams]);
  const hit = await find(p.slug, p.from, p.to);
  if (!hit) notFound();
  return <LinePage slug={hit.slug} q={{ ...q, from: p.from, to: p.to }} named />;
}
