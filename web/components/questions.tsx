import Link from "next/link";
import { answered, isVisible, type Mountain } from "../lib/data";
import { questionUrl, weekLabel, type Question } from "../lib/genrank";

/** AI에게 물은 질문마다, 답에 나온 산 가운데 몇 곳이 창밖으로 보이는지 */
export default function Questions({ questions, mountains, week, title }: { questions: Question[]; mountains: Mountain[]; week: string; title: string }) {
  if (!questions.length) return null;
  return (
    <section className="hidden-list">
      <h2>{title}</h2>
      <ul className="list">
        {questions.map((q) => {
          const all = answered(q, mountains);
          return (
            <li key={q.slug}>
              <Link href={`/question/${q.slug}`}>{q.text}</Link>
              <span>{all.length}곳 중 {all.filter((a) => isVisible(a.m)).length}곳 보임</span>
              <a href={questionUrl(q.slug)}>GenRank.com에서 AI 답변 원문 보기, {weekLabel(week)}</a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
