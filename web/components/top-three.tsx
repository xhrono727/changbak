import Link from "next/link";
import { byHeight, isVisible, LINES, loadLine, topThree, type Mountain } from "../lib/data";
import { categoryUrl, weekLabel } from "../lib/genrank";
import Rank from "./rank";

/** AI가 맨 앞에 꼽은 산 셋이 기차에서 보이는지, 안 보이면 왜인지 */
export default async function TopThree({ mountains, week }: { mountains: Mountain[]; week: string }) {
  const top = topThree(mountains);
  if (!top.length) return null;
  const names = Object.fromEntries(await Promise.all(LINES.map(async (l) => [l, (await loadLine(l)).name])));
  const n = top.filter(isVisible).length;
  const why = (m: Mountain) => {
    if (isVisible(m)) return `${LINES.filter((l) => m.on[l]?.spans.length).map((l) => names[l]).join(", ")}에서 보입니다.`;
    const near = LINES.filter((l) => m.on[l]).sort((a, b) => m.on[a]!.nearest_km - m.on[b]!.nearest_km)[0];
    if (!near) return "두 노선 다 40km 넘게 떨어져 있습니다.";
    const p = m.on[near]!;
    return `${names[near]} 기차가 ${p.nearest_km}km 옆을 지나${p.blocked ? `갑니다. ${p.blocked.by_km}km 앞에 있는 높이 ${p.blocked.by_m}m 땅에 가려서 안 보입니다.` : "지만 너무 잠깐 스칩니다."}`;
  };
  const h = byHeight(mountains);
  const seen = top.filter(isVisible).map((m) => m.name);
  return (
    <section className="top-three">
      <h2>{n === 0 ? "AI가 가장 먼저 꼽은 산 셋은 기차에서 안 보입니다" : n === top.length ? "AI가 가장 먼저 꼽은 산 셋은 다 보입니다" : `AI가 가장 먼저 꼽은 산 셋 중에 보이는 건 ${seen.join(", ")}뿐입니다`}</h2>
      <div>
        <ol>
          {top.map((m) => (
            <li key={m.name}>
              <Rank m={m} />
              <p><Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link> {why(m)}</p>
            </li>
          ))}
        </ol>
        {h && h.higher.length > 1 && (
          <>
            <p className="heights">높은 산이라고 잘 보이지는 않습니다. 기차에서 보이는 산 중에 가장 높은 건 {h.tallest.name}({h.tallest.place.elev.toLocaleString("ko")}m)입니다.</p>
            <p className="heights">그보다 높은 {h.higher.slice(0, 2).map((m) => m.name).join(", ")} 등 {h.higher.length}곳은 하나도 안 보입니다. 700m가 안 되는 산은 {h.low}곳 중 {h.lowSeen}곳이 보입니다.</p>
          </>
        )}
        <p className="src">순위 출처: <a href={categoryUrl("places-travel-mountains")}>GenRank.com 산 및 등산로</a>, {weekLabel(week)}</p>
      </div>
    </section>
  );
}
