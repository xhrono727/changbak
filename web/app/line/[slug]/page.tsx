import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LinePage, { type Query } from "../../../components/line-page";
import { isLine, loadLine } from "../../../lib/data";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Query> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isLine(slug)) return {};
  const line = await loadLine(slug);
  return {
    title: `${line.name} 기차, 어느 쪽 창에 앉을까`,
    description: `${line.name} 고속열차에서 AI가 추천한 산이 왼쪽 창으로 보일지 오른쪽 창으로 보일지, 몇 시 몇 분에 보일지 계산했습니다.`,
    alternates: { canonical: `/line/${slug}` },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, q] = await Promise.all([params, searchParams]);
  if (!isLine(slug)) notFound();
  return <LinePage slug={slug} q={q} />;
}
