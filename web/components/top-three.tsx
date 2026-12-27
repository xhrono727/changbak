import Link from "next/link";
import { byHeight, isVisible, LINES, loadLine, topThree, type Mountain } from "../lib/data";
import { weekLabel } from "../lib/genrank";

/** AI가 맨 앞에 꼽은 산 셋이 기차에서 보이는지, 안 보이면 왜인지 */
export default async function TopThree({ mountains, week }: { mountains: Mountain[]; week: string }) {
  const top = topThree(mountains);
  if (!top.length) return null;
  const names = Object.fromEntries(await Promise.all(LINES.map(async (l) => [l, (await loadLine(l)).name])));
  const n = top.filter(isVisible).length;
  const why = (m: Mountain) => {
    if (isVisible(m)) return `${LINES.filter((l) => m.on[l]?.spans.length).map((l) => names[l]).join(", ")} 창밖으로 보입니다.`;
    const near = LINES.filter((l) => m.on[l]).sort((a, b) => m.on[a]!.nearest_km - m.on[b]!.nearest_km)[0];
    if (!near) return "두 노선 모두 40km 넘게 떨어져 지나갑니다.";
    const p = m.on[near]!;
    return `${names[near]} 선로가 ${p.nearest_km}km까지 다가가지만, ${p.blocked ? `${p.blocked.by_km}km 앞 높이 ${p.blocked.by_m}m 땅에 막힙니다.` : "알아볼 만큼 길게 드러나지 않습니다."}`;
  };
  const h = byHeight(mountains);
  return (
    <section className="top-three">
      <h2>{n === 0 ? "AI가 맨 앞에 꼽은 산 셋은 두 노선 어디서도 안 보입니다" : `AI가 맨 앞에 꼽은 산 셋 가운데 ${n}곳만 창밖으로 보입니다`}</h2>
      <ol className="list">
        {top.map((m) => (
          <li key={m.name}>
            <Link href={`/mountain/${encodeURIComponent(m.name)}`}>{m.name}</Link>
            <p>{why(m)}</p>
            <a href={m.genrank.url}>GenRank.com {m.genrank.categoryName} {m.genrank.rank}위, {weekLabel(week)}</a>
          </li>
        ))}
      </ol>
      {h && h.higher.length > 1 && (
        <p className="heights">
          창밖으로 보이는 산 가운데 가장 높은 산은 {h.tallest.name}({h.tallest.place.elev.toLocaleString("ko")}m)입니다. 이보다 높은 {h.higher.slice(0, 2).map((m) => m.name).join(", ")} 등 {h.higher.length}곳은 두 노선 어디서도 안 보입니다. 700m가 안 되는 산은 {h.low}곳 가운데 {h.lowSeen}곳이 보입니다.
        </p>
      )}
    </section>
  );
}
