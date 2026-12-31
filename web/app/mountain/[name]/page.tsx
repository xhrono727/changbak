import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Outline from "../../../components/outline";
import Notice from "../../../components/notice";
import { answered, LINES, loadLine, loadMountains, visibleOn, type Blocked, type FullPeak, type LineSlug, type Mountain } from "../../../lib/data";
import { loadQuestions, questionUrl, weekLabel } from "../../../lib/genrank";
import { mainShape } from "../../../lib/shape";
import type { Line, Side } from "../../../lib/line";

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
  const on = LINES.filter((l) => visibleOn(m, l));
  const names = await Promise.all(on.map(async (l) => (await loadLine(l)).name));
  return {
    title: `${m.name}, 기차에서 보일까`,
    description: on.length
      ? `${m.name}은 ${names.join(", ")} 고속열차 창밖으로 보입니다. 어느 역 사이, 어느 쪽 창인지 지형으로 계산했습니다.`
      : `${m.name}은 용산~목포, 서울~부산 고속열차 창밖으로 보이지 않습니다. ${LINES.some((l) => m.on[l]) ? "선로가 얼마나 가까이 지나고 왜 안 보이는지 지형으로 살펴봤습니다." : "두 노선 모두 40km 넘게 떨어져 지나갑니다."}`,
    alternates: { canonical: `/mountain/${encodeURIComponent(m.name)}` },
  };
}

const biggest = (p: FullPeak) => [...p.spans].sort((a, b) => b.rise - a.rise)[0];

function where(line: Line, km: number) {
  const i = line.stations.findIndex((s) => s.km > km);
  return i > 0 ? `${line.stations[i - 1].name}~${line.stations[i].name} 사이` : line.stations.at(-1)!.name;
}

function Section({ m, b }: { m: Mountain; b: Blocked }) {
  const [W, H, base] = [640, 220, 190];
  const max = Math.max(...b.profile, m.place.elev, b.eye) * 1.12;
  const x = (i: number) => (i / (b.profile.length - 1)) * W;
  const y = (v: number) => base - (v / max) * (base - 24);
  const bx = (b.by_km / b.km) * W;
  return (
    <figure className="section">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`선로에서 ${b.by_km}km 떨어진 높이 ${b.by_m}m 능선이 ${m.name}을 가린다`}>
        <path d={`M0 ${base} ${b.profile.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ")} L${W} ${base}Z`} className="land" />
        <rect y={base} width={W} height={H - base} className="foot" />
        <line x1="0" y1={y(b.eye)} x2={bx} y2={y(b.by_m)} className="sight" />
        <circle cx="3" cy={y(b.eye)} r="4" className="eye" />
        <text x="10" y={H - 8}>기차</text>
        <text x={Math.min(W - 90, Math.max(50, bx))} y={Math.max(14, y(b.by_m) - 10)} textAnchor="middle" className="wall">여기서 막힘</text>
        <text x={W - 10} y={H - 8} textAnchor="end">{m.name} {m.place.elev}m</text>
      </svg>
      <figcaption>산에 가장 가까워지는 자리에서 잘라 본 땅입니다. {b.by_km}km 앞 높이 {b.by_m}m 땅이 산을 가립니다. 높이는 늘려 그렸습니다.</figcaption>
    </figure>
  );
}

async function OnLine({ m, line }: { m: Mountain; line: Line }) {
  const p = m.on[line.slug as LineSlug];
  const shape = p?.spans.length ? await mainShape(m, line.slug as LineSlug) : null;
  const [head, tail] = [line.stations[0].name, line.stations.at(-1)!.name];
  const side = (s: Side, flip = false) => ((s === "L") !== flip ? "왼쪽" : "오른쪽");
  return (
    <section>
      <h2><Link href={`/line/${line.slug}`}>{line.name}</Link></h2>
      {!p && <p>선로에서 40km 넘게 떨어져 있어서 맑은 날에도 알아보기 어렵습니다.</p>}
      {p && p.spans.length > 0 && (
        <>
          <p>{where(line, biggest(p).best)}에서 가장 크게 보입니다. {tail}로 갈 때는 {side(biggest(p).side)} 창, {head}로 올 때는 {side(biggest(p).side, true)} 창에 앉으세요.</p>
          {shape && (
            <figure className="look">
              <Outline shape={shape} />
              <figcaption>{where(line, shape.km)}에서 본 실제 능선입니다. 주황색 표시가 {m.name} 정상이고, 높이는 늘려 그렸습니다.</figcaption>
            </figure>
          )}
          <table>
            <thead><tr><th>구간</th><th>{tail} 방면</th><th>길이</th><th>산까지</th></tr></thead>
            <tbody>
              {p.spans.map((s) => (
                <tr key={s.from}><td>{where(line, s.best)}</td><td>{side(s.side)}</td><td>{(s.to - s.from).toFixed(1)}km</td><td>{s.km}km</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {p?.blocked && (
        <>
          <p>선로에서 {p.nearest_km}km까지 다가가는데, 정상이 500m 넘게 이어서 보이는 곳은 없습니다.</p>
          <Section m={m} b={p.blocked} />
        </>
      )}
      {p && !p.spans.length && !p.blocked && <p>{p.nearest_km}km까지 다가가는데, 너무 잠깐 스쳐서 알아보기 어렵습니다.</p>}
    </section>
  );
}

export default async function Page({ params }: Props) {
  const [{ name, res, m }, ...lines] = await Promise.all([find(params), ...LINES.map((l) => loadLine(l))]);
  if (!res.ok) return <div className="page"><h1>{name}, 기차에서 보일까</h1><Notice reason={res.reason} message={res.message} /></div>;
  if (!m) notFound();
  const asked = (await loadQuestions(res.week)).flatMap((q) => {
    const hit = answered(q, res.mountains).find((a) => a.m === m);
    return hit ? [{ q, count: hit.count }] : [];
  });
  const seen = lines.filter((l) => visibleOn(m, l.slug as LineSlug));
  return (
    <div className="page">
      <p className="crumb"><Link href="/mountain">산 목록</Link></p>
      <h1>{seen.length ? `${m.name}은 ${seen.map((l) => l.name).join(", ")} 기차에서 보입니다` : `${m.name}은 기차에서 안 보입니다`}</h1>
      <p className="src">높이 {m.place.elev.toLocaleString("ko")}m. 출처: <a href={m.genrank.url}>GenRank.com {m.genrank.name}</a>, {m.genrank.categoryName} {m.genrank.rank}위, {weekLabel(res.week)}</p>
      {[...lines].sort((a, b) => +visibleOn(m, b.slug as LineSlug) - +visibleOn(m, a.slug as LineSlug)).map((l) => <OnLine key={l.slug} m={m} line={l} />)}
      {asked.length > 0 && (
        <section>
          <h2>{m.name}을 꼽은 질문</h2>
          <ul className="asked-in">
            {asked.map(({ q, count }) => (
              <li key={q.slug}>
                <Link href={`/question/${q.slug}`}>{q.text}</Link>
                <p>AI {q.ais}곳 중 {count}곳이 꼽았습니다. <a href={questionUrl(q.slug)}>GenRank.com 답변 원문</a>, {weekLabel(res.week)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p><Link href={seen[0] ? `/line/${seen[0].slug}` : "/"} className="go">내 기차표로 시각 보기</Link></p>
    </div>
  );
}
