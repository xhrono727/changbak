import type { Metadata } from "next";
import Link from "next/link";
import Notice from "../../components/notice";
import Rank from "../../components/rank";
import Questions from "../../components/questions";
import Tabs from "../../components/tabs";
import TopThree from "../../components/top-three";
import Outline from "../../components/outline";
import { isVisible, LINES, loadMountains, type Mountain } from "../../lib/data";
import { categoryUrl, loadQuestions, weekLabel } from "../../lib/genrank";
import { mainShape } from "../../lib/shape";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "AI가 추천한 산, 기차에서 보일까",
  description: "AI 답변에 나온 산이 용산~목포, 서울~부산 고속열차에서 보이는지 지형으로 하나씩 계산했습니다.",
  alternates: { canonical: "/mountain" },
};

const Names = ({ list }: { list: Mountain[] }) => (
  <p className="names">
    {list.map((m) => <span key={m.name}><Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link> <Rank m={m} /></span>)}
  </p>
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
      <h1>AI가 추천한 산 {res.mountains.length}곳 중 {seen.length}곳이 기차에서 보입니다</h1>
      <p>용산~목포와 서울~부산 고속열차를 기준으로 계산했습니다. 그림은 창에서 가장 잘 보이는 자리의 실제 능선이고, 주황색 표시가 정상입니다.</p>
      <p className="src">산 목록과 순위 출처: <a href={categoryUrl("places-travel-mountains")}>GenRank.com 산 및 등산로</a>, {weekLabel(res.week)}</p>
      <Tabs name="산 목록" tabs={[
        { id: "seen", label: `보이는 산 ${seen.length}`, node: (
      <ul className="hills">
        {seen.map((m, i) => (
          <li key={m.name}>
            <Link href={`/mountain/${encodeURIComponent(m.name)}`}>
              {shapes[i] && <Outline shape={shapes[i]} height={Math.round(16 + Math.min(11, shapes[i].tall) * 7)} />}
              <b>{m.name}</b>
            </Link>
            <p>{m.place.elev.toLocaleString("ko")}m <Rank m={m} /></p>
          </li>
        ))}
      </ul>
        ) },
        { id: "hidden", label: `안 보이는 산 ${hidden.length + far.length}`, node: (
          <>
      <TopThree mountains={res.mountains} week={res.week} />
      <h2>가까이 지나가도 안 보이는 산</h2>
      <Names list={hidden} />
      <h2>선로에서 40km 넘게 떨어진 산</h2>
      <Names list={far} />
          </>
        ) },
        ...(questions.length ? [{ id: "asked", label: "AI에게 물은 질문", node: (
      <Questions questions={questions} mountains={res.mountains} week={res.week} title="GenRank가 AI에게 물은 질문" />
        ) }] : []),
      ]} />
    </div>
  );
}
