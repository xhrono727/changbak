import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Notice from "../../../components/notice";
import { isVisible, loadLine, loadMountains, type FullPeak, type Mountain } from "../../../lib/data";
import { weekLabel } from "../../../lib/genrank";
import type { Line } from "../../../lib/line";

type Props = { params: Promise<{ name: string }> };
export const dynamic = "force-dynamic";

async function find(params: Props["params"]) {
  const name = decodeURIComponent((await params).name).normalize("NFC");
  const res = await loadMountains();
  return { name, res, m: res.mountains.find((x) => x.name === name) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, m } = await find(params);
  if (!m) return { title: name };
  const best = m.peak && longest(m.peak);
  return {
    title: `${m.name}, 기차에서 보일까`,
    description: best
      ? `용산에서 목포로 가는 고속열차에서 ${m.name}은 ${best.side === "L" ? "왼쪽" : "오른쪽"} 창으로 보입니다. 가장 가까울 때 ${best.km}km 떨어져 있습니다.`
      : `${m.name}은 용산–목포 고속열차 창밖으로 보이지 않습니다. 왜 안 보이는지 지형 단면으로 보여 드립니다.`,
    alternates: { canonical: `/mountain/${encodeURIComponent(m.name)}` },
  };
}

const longest = (p: FullPeak) => [...p.spans].sort((a, b) => b.to - b.from - (a.to - a.from))[0];

function where(line: Line, km: number) {
  const i = line.stations.findIndex((s) => s.km > km);
  return i > 0 ? `${line.stations[i - 1].name}–${line.stations[i].name} 사이` : line.stations.at(-1)!.name;
}

function Section({ m }: { m: Mountain }) {
  const b = m.peak!.blocked!;
  const [W, H, base] = [640, 220, 190];
  const max = Math.max(...b.profile, m.place.elev, b.eye) * 1.12;
  const x = (i: number) => (i / (b.profile.length - 1)) * W;
  const y = (v: number) => base - (v / max) * (base - 24);
  const bx = (b.by_km / b.km) * W;
  return (
    <figure className="section">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`선로에서 ${b.by_km}km 떨어진 높이 ${b.by_m}m 능선이 ${m.name}을 가린다`}>
        <path d={`M0 ${base} ${b.profile.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ")} L${W} ${base}Z`} className="land" />
        <line x1="0" y1={y(b.eye)} x2={bx} y2={y(b.by_m)} className="sight" />
        <circle cx="3" cy={y(b.eye)} r="4" className="eye" />
        <text x="2" y={H - 8}>기차</text>
        <text x={Math.min(W - 90, Math.max(50, bx))} y={Math.max(14, y(b.by_m) - 10)} textAnchor="middle" className="wall">여기서 막힘</text>
        <text x={W - 2} y={H - 8} textAnchor="end">{m.name} {m.place.elev}m</text>
      </svg>
      <figcaption>선로에서 가장 가까운 지점의 지형 단면입니다. {b.by_km}km 앞 높이 {b.by_m}m 지형이 시선을 막습니다. 높이는 늘려 그렸습니다.</figcaption>
    </figure>
  );
}

export default async function Page({ params }: Props) {
  const [{ name, res, m }, line] = await Promise.all([find(params), loadLine()]);
  if (!res.ok) return <div className="page"><h1>{name}, 기차에서 보일까</h1><Notice reason={res.reason} /></div>;
  if (!m) notFound();
  const best = isVisible(m) ? longest(m.peak!) : null;
  return (
    <div className="page">
      <p className="crumb"><Link href="/mountain">산 목록</Link></p>
      <h1>{best ? `${m.name}은 기차에서 보입니다` : `${m.name}은 이 기차에서 보이지 않습니다`}</h1>
      {best && (
        <>
          <p>용산에서 목포로 갈 때는 {best.side === "L" ? "왼쪽" : "오른쪽"} 창, 목포에서 용산으로 올 때는 {best.side === "L" ? "오른쪽" : "왼쪽"} 창입니다. 높이는 {m.place.elev.toLocaleString("ko")}m이고, 가장 오래 이어지는 곳은 {where(line, best.best)}입니다.</p>
          <table>
            <thead><tr><th>구간</th><th>하행 창</th><th>길이</th><th>산까지</th></tr></thead>
            <tbody>
              {m.peak!.spans.map((s) => (
                <tr key={s.from}><td>{where(line, s.best)}</td><td>{s.side === "L" ? "왼쪽" : "오른쪽"}</td><td>{(s.to - s.from).toFixed(1)}km</td><td>{s.km}km</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {!best && m.peak?.blocked && (
        <>
          <p>선로에서 {m.peak.nearest_km}km까지 다가가지만 정상이 드러나는 구간이 없습니다.</p>
          <Section m={m} />
        </>
      )}
      {!best && !m.peak?.blocked && <p>{m.peak ? `선로에서 가장 가까울 때 ${m.peak.nearest_km}km 떨어져 있지만, 이름을 붙일 만큼 길게 보이는 구간이 없습니다.` : "용산–목포 선로에서 40km 넘게 떨어져 있어, 맑은 날에도 알아보기 어렵습니다."}</p>}
      <p className="src">출처: <a href={m.genrank.url}>GenRank.com {m.genrank.name}</a>, {m.genrank.categoryName} {m.genrank.rank}위, {weekLabel(res.week)} 측정. AI 답변에 나온 순위이며 산의 좋고 나쁨이 아닙니다.</p>
      <p><Link href="/" className="go">내 기차표로 시각 보기</Link></p>
    </div>
  );
}
