import type { Metadata } from "next";
import Link from "next/link";
import Notice from "../../components/notice";
import Questions from "../../components/questions";
import TopThree from "../../components/top-three";
import Outline from "../../components/outline";
import { isVisible, LINES, loadMountains, type Mountain } from "../../lib/data";
import { categoryUrl, loadQuestions, weekLabel } from "../../lib/genrank";
import { mainShape, type Shape } from "../../lib/shape";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "AI가 추천한 산, 기차에서 보일까",
  description: "AI 답변에 나온 산 가운데 용산–목포, 서울–부산 고속열차 창밖으로 보이는 산과 보이지 않는 산을 지형으로 계산해 나눴습니다.",
  alternates: { canonical: "/mountain" },
};

const Row = ({ m, shape }: { m: Mountain; shape?: Shape | null }) => (
  <li>
    {shape && <Outline shape={shape} />}
    <Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link>
    <span>{m.place.elev.toLocaleString("ko")}m</span>
    <a href={m.genrank.url}>GenRank.com {m.genrank.categoryName} {m.genrank.rank}위</a>
  </li>
);

export default async function Page() {
  const res = await loadMountains();
  if (!res.ok) return <div className="page"><h1>AI가 추천한 산, 기차에서 보일까</h1><Notice reason={res.reason} message={res.message} /></div>;
  const questions = await loadQuestions(res.week);
  const seen = res.mountains.filter(isVisible);
  const hidden = res.mountains.filter((m) => Object.keys(m.on).length > 0 && !isVisible(m));
  const far = res.mountains.filter((m) => !Object.keys(m.on).length);
  const shapes = await Promise.all(seen.map((m) => mainShape(m, LINES.find((l) => m.on[l]?.spans.length)!)));
  return (
    <div className="page">
      <h1>AI가 추천한 산 {res.mountains.length}곳 가운데 {seen.length}곳이 창밖으로 보입니다</h1>
      <p>용산–목포와 서울–부산 고속열차 기준입니다. 출처: <a href={categoryUrl("places-travel-mountains")}>GenRank.com 산 및 등산로</a>, {weekLabel(res.week)} 측정.</p>
      <TopThree mountains={res.mountains} week={res.week} />
      <Questions questions={questions} mountains={res.mountains} week={res.week} title="AI에게 이렇게 물어 나온 산입니다" />
      <h2>보이는 산</h2>
      <p>그림은 기차 창에서 가장 잘 드러나는 자리의 실제 능선이고, 주황색이 정상입니다.</p>
      <ul className="list hills">{seen.map((m, i) => <Row key={m.name} m={m} shape={shapes[i]} />)}</ul>
      <h2>가까이 지나가도 안 보이는 산</h2>
      <ul className="list">{hidden.map((m) => <Row key={m.name} m={m} />)}</ul>
      <h2>선로에서 40km 넘게 떨어진 산</h2>
      <ul className="list">{far.map((m) => <Row key={m.name} m={m} />)}</ul>
    </div>
  );
}
