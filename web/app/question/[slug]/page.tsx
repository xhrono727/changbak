import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import Notice from "../../../components/notice";
import Questions from "../../../components/questions";
import { answered, isVisible, LINES, loadLine, loadMountains, visibleOn, type Mountain } from "../../../lib/data";
import { loadQuestions, questionUrl, weekLabel } from "../../../lib/genrank";

type Props = { params: Promise<{ slug: string }> };

const find = cache(async (slug: string) => {
  const res = await loadMountains();
  const questions = res.ok ? await loadQuestions(res.week, 8000) : [];
  return { res, questions, q: questions.find((x) => x.slug === slug) };
});

/** 질문마다 따로 열리는 주소. 그 질문에 AI가 답한 산이 기차에서 보이는지 알려 준다. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { res, q } = await find(slug);
  if (!q) return { title: "AI에게 물은 산" };
  const all = answered(q, res.mountains);
  const seen = all.filter((a) => isVisible(a.m)).map((a) => a.m.name);
  return {
    title: `${q.text} AI가 답한 산, 기차에서 보일까`,
    description: `"${q.text}"라고 물었을 때 AI가 답한 산 ${all.length}곳 가운데 ${seen.length}곳이 용산–목포, 서울–부산 고속열차 창밖으로 보입니다.${seen.length ? ` ${seen.slice(0, 4).join(", ")} 등입니다.` : ""}`,
    alternates: { canonical: `/question/${slug}` },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const [{ res, questions, q }, ...lines] = await Promise.all([find(slug), ...LINES.map((l) => loadLine(l))]);
  if (!res.ok) return <div className="page"><h1>AI가 답한 산, 기차에서 보일까</h1><Notice reason={res.reason} message={res.message} /></div>;
  if (!questions.length) return <div className="page"><h1>AI가 답한 산, 기차에서 보일까</h1><p>GenRank.com에서 이 질문의 답을 아직 받지 못했습니다. 잠시 뒤 새로 고치거나 <Link href="/mountain">산 목록</Link>을 봐 주세요.</p></div>;
  if (!q) notFound();
  const all = answered(q, res.mountains);
  const seen = all.filter((a) => isVisible(a.m));
  const from = (m: Mountain) => lines.filter((l) => visibleOn(m, l.slug as (typeof LINES)[number])).map((l) => l.name).join(", ");
  const Row = ({ m, count }: { m: Mountain; count: number }) => (
    <li>
      <Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link>
      <span>AI {q.ais}곳 중 {count}곳이 답함</span>
      {from(m) && <p>{from(m)} 창밖으로 보임</p>}
      <a href={m.genrank.url}>GenRank.com {m.genrank.categoryName} {m.genrank.rank}위</a>
    </li>
  );
  return (
    <div className="page">
      <p className="crumb"><Link href="/mountain">산 목록</Link></p>
      <h1>{q.text}</h1>
      <p>AI {q.ais}곳에 이렇게 물었을 때 나온 산 {all.length}곳 가운데 {seen.length ? `${seen.length}곳이 용산–목포나 서울–부산 고속열차 창밖으로 보입니다.` : "용산–목포나 서울–부산 고속열차 창밖으로 보이는 산은 없습니다."}</p>
      <p className="src">출처: <a href={questionUrl(q.slug)}>GenRank.com에서 이 질문의 AI 답변 원문 보기</a>, {weekLabel(res.week)} 측정. 많이 답한 순서이며 산의 좋고 나쁨이 아닙니다. 둘레길이나 코스 이름은 빼고 산만 셌습니다.</p>
      {seen.length > 0 && <><h2>기차에서 보이는 산</h2><ul className="list">{seen.map((a) => <Row key={a.m.name} {...a} />)}</ul></>}
      {seen.length < all.length && <><h2>기차에서 안 보이는 산</h2><ul className="list">{all.filter((a) => !isVisible(a.m)).map((a) => <Row key={a.m.name} {...a} />)}</ul></>}
      <Questions questions={questions.filter((x) => x.slug !== slug)} mountains={res.mountains} week={res.week} title="다른 질문" />
      <p><Link href="/" className="go">내 기차표로 앉을 쪽 보기</Link></p>
    </div>
  );
}
