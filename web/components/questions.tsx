import Link from "next/link";
import { answered, isVisible, type Mountain } from "../lib/data";
import { questionUrl, weekLabel, type Question } from "../lib/genrank";

/** AI에게 물은 질문마다, 답에 나온 산 가운데 몇 곳이 창밖으로 보이는지 */
export default function Questions({ questions, mountains, week, title }: { questions: Question[]; mountains: Mountain[]; week: string; title: string }) {
  if (!questions.length) return null;
  return (
    <section className="asked">
      <h2>{title}</h2>
      <div>
        <ul>
          {questions.map((q) => {
            const all = answered(q, mountains);
            const n = all.filter((a) => isVisible(a.m)).length;
            return (
              <li key={q.slug}>
                <Link href={`/question/${q.slug}`}>{q.text}</Link>
                <p>{n ? `AI가 꼽은 산 ${all.length}곳 중 ${n}곳이 기차에서 보입니다.` : `AI가 꼽은 산 ${all.length}곳은 기차에서 안 보입니다.`} <a href={questionUrl(q.slug)}>AI 답변 원문</a></p>
              </li>
            );
          })}
        </ul>
        <p className="src">질문과 답변 출처: GenRank.com, {weekLabel(week)}</p>
      </div>
    </section>
  );
}
