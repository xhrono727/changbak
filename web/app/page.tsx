import type { Metadata } from "next";
import Notice from "../components/notice";
import Ride from "../components/ride";
import { isVisible, loadLine, loadMountains, toPeak } from "../lib/data";
import { weekLabel } from "../lib/genrank";
import { clock, parseClock, typicalMinutes } from "../lib/line";

type Query = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page({ searchParams }: { searchParams: Query }) {
  const [q, line, res] = await Promise.all([searchParams, loadLine(), loadMountains()]);
  const station = (v: string | undefined, fallback: string) => (line.stations.some((s) => s.slug === v) ? v! : fallback);
  const from = station(one(q.from), "yongsan");
  let to = station(one(q.to), "mokpo");
  if (from === to) to = from === "mokpo" ? "yongsan" : "mokpo";
  const get = (s: string) => line.stations.find((x) => x.slug === s)!;
  const dep = parseClock(one(q.dep)) ?? 9 * 60;
  const arr = parseClock(one(q.arr)) ?? dep + typicalMinutes(line, get(from), get(to));
  const day = one(q.date);
  const date = day && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) ? day : new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const side = one(q.side);
  const seen = res.mountains.filter(isVisible);

  return (
    <>
      <div className="intro">
        <h1>이 기차, 어느 쪽 창에 앉을까</h1>
        <p>AI가 추천한 산이 어느 창으로 몇 시 몇 분에 보이는지 알려 드립니다. 지금은 용산–목포 고속열차를 봅니다.</p>
      </div>
      {!res.ok && <Notice reason={res.reason} />}
      <Ride
        line={line}
        picks={seen.map(toPeak)}
        info={Object.fromEntries(seen.map((m) => [m.name, { url: m.genrank.url, rank: m.genrank.rank, categoryName: m.genrank.categoryName }]))}
        week={res.ok ? weekLabel(res.week) : null}
        start={{ from, to, dep: clock(dep), arr: clock(arr), date, side: side === "L" || side === "R" ? side : null }}
      />
    </>
  );
}
