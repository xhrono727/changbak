import Link from "next/link";
import { LINES, loadLine, loadMountains, seat, seatPath, toPeak, visibleOn, type LineSlug } from "../lib/data";
import { loadQuestions, weekLabel } from "../lib/genrank";
import { shapesOn } from "../lib/shape";
import { clock, parseClock, typicalMinutes } from "../lib/line";
import Notice from "./notice";
import Questions from "./questions";
import Rank from "./rank";
import Ride from "./ride";
import Saved from "./saved";
import TopThree from "./top-three";

export type Query = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LinePage({ slug, q, named = false }: { slug: LineSlug; q: Query; named?: boolean }) {
  const [lines, res] = await Promise.all([Promise.all(LINES.map((l) => loadLine(l))), loadMountains()]);
  const questions = res.ok ? await loadQuestions(res.week, 800) : [];
  const line = lines[LINES.indexOf(slug)];
  const station = (v: string | undefined, fallback: string) => (line.stations.some((s) => s.slug === v) ? v! : fallback);
  const [head, tail] = [line.stations[0].slug, line.stations.at(-1)!.slug];
  const from = station(one(q.from), head);
  let to = station(one(q.to), tail);
  if (from === to) to = from === tail ? head : tail;
  const get = (s: string) => line.stations.find((x) => x.slug === s)!;
  const dep = parseClock(one(q.dep)) ?? 9 * 60;
  const arr = parseClock(one(q.arr)) ?? dep + typicalMinutes(line, get(from), get(to));
  const day = one(q.date);
  const date = day && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) ? day : new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const side = one(q.side);
  const seen = res.mountains.filter((m) => visibleOn(m, slug));
  const hidden = res.mountains.filter((m) => m.on[slug] && !visibleOn(m, slug)).sort((a, b) => a.genrank.rank - b.genrank.rank);

  return (
    <>
      <Ride
        key={`${slug}-${from}-${to}-${res.ok}`}
        line={line}
        picks={seen.map((m) => toPeak(m, slug))}
        info={Object.fromEntries(seen.map((m) => [m.name, { url: m.genrank.url, rank: m.genrank.rank, categoryName: m.genrank.categoryName }]))}
        week={res.ok ? weekLabel(res.week) : null}
        named={named}
        shapes={await shapesOn(seen, slug)}
        lines={
          <nav className="lines" aria-label="노선">
            {lines.map((l) => <Link key={l.slug} href={`/line/${l.slug}`} aria-current={l.slug === slug ? "page" : undefined}>{l.name}</Link>)}
          </nav>
        }
        start={{ from, to, dep: clock(dep), arr: clock(arr), date, side: side === "L" || side === "R" ? side : null }}
      >
        <Saved />
        {!res.ok && <Notice reason={res.reason} message={res.message} />}
      </Ride>
      {res.ok && (
        <section className="board">
          <div>
            <h2>{get(from).name}에서 타면</h2>
            <p>내리는 역마다 앉을 쪽이 다릅니다. 낮에 갈 때 보이는 산만 셌습니다.</p>
            <Link href={seatPath(line, get(to), get(from))}>반대로 {get(to).name}에서 {get(from).name} 가는 기차 보기</Link>
          </div>
          <table>
            <thead><tr><th>내리는 역</th><th>왼쪽</th><th>오른쪽</th></tr></thead>
            <tbody>
              {line.stations.filter((s) => s.slug !== from).map((s) => {
                const { L, R } = seat(res.mountains, line, get(from), s);
                return (
                  <tr key={s.slug}>
                    <th scope="row"><Link href={seatPath(line, get(from), s)}>{s.name}</Link></th>
                    <td data-more={L.length > R.length || undefined}>{L.length}</td>
                    <td data-more={R.length > L.length || undefined}>{R.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {res.ok && <TopThree mountains={res.mountains} week={res.week} />}
      {res.ok && <Questions questions={questions} mountains={res.mountains} week={res.week} title="GenRank가 AI에게 물은 질문" />}
      {res.ok && hidden.length > 0 && (
        <section className="missed">
          <h2>가까이 지나가도 안 보이는 산</h2>
          <div>
            <p className="names">
              {hidden.map((m) => (
                <span key={m.name}><Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link> {m.on[slug]!.nearest_km}km <Rank m={m} /></span>
              ))}
            </p>
            <p>AI가 추천했고 선로에서 40km 안에 있는데, 앞산에 가리거나 너무 잠깐 스칩니다. 이름을 누르면 어디서 막히는지 볼 수 있어요.</p>
            <p className="src">순위 출처: GenRank.com, {weekLabel(res.week)}</p>
          </div>
        </section>
      )}
    </>
  );
}
