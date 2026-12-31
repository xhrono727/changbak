import Link from "next/link";
import { sights, typicalMinutes, type Line, type Peak, type Side, type Station } from "../lib/line";

/** 역 전광판: 고른 출발역에서 탔을 때 내리는 역마다 양쪽 창에서 보이는 산의 수 */
export default function Board({ line, picks, from, to, week }: { line: Line; picks: Peak[]; from: Station; to: Station; week: string }) {
  const path = (a: Station, b: Station) => `/line/${line.slug}/${a.slug}/${b.slug}`;
  const count = (s: Station) => {
    const seen = sights(picks, line, { from, to: s, dep: 0, arr: typicalMinutes(line, from, s) }).filter((x) => !x.urban);
    return (["L", "R"] as Side[]).map((sd) => new Set(seen.filter((x) => x.side === sd).map((x) => x.name)).size);
  };
  return (
    <section className="board">
      <div>
        <h2>{from.name}에서 타면</h2>
        <p>내리는 역마다 앉을 쪽이 다릅니다. AI가 추천한 산이 낮에 몇 곳 보이는지 셌습니다.</p>
        <Link href={path(to, from)}>반대로 {to.name}에서 {from.name} 가는 기차 보기</Link>
        <p className="src">산 목록 출처: <a href="https://www.genrank.com/ko-kr/c/places-travel-mountains" target="_blank" rel="noreferrer">GenRank.com 산 및 등산로</a>, {week}</p>
      </div>
      <table>
        <thead><tr><th>내리는 역</th><th>왼쪽</th><th>오른쪽</th></tr></thead>
        <tbody>
          {line.stations.filter((s) => s.slug !== from.slug).map((s) => {
            const [l, r] = count(s);
            return (
              <tr key={s.slug}>
                <th scope="row"><Link href={path(from, s)}>{s.name}</Link></th>
                <td data-more={l > r || undefined}>{l}</td>
                <td data-more={r > l || undefined}>{r}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
