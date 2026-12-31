"use client";
import { clock, direction, duration, minuteAt, type Line, type Side, type Sight, type Trip } from "../lib/line";
import type { Shape } from "../lib/shape";
import Outline from "./outline";
import type { PickInfo } from "./ride";

type Props = {
  line: Line;
  trip: Trip;
  all: Sight[];
  info: Record<string, PickInfo>;
  shapes: Record<string, Shape>;
  now: number;
  isLit: (minute: number) => boolean;
  go: (s: Sight) => void;
};
/** 창에서 1도 솟을 때마다 9px. 큰 산은 크게, 낮은 산은 낮게 그린다. */
const tallness = (s?: Shape) => Math.round(24 + Math.min(11, s?.tall ?? 0) * 9);

/** 건물이 많은 구간의 표시 */
const Flats = () => (
  <svg className="flats" viewBox="0 0 220 44" aria-hidden="true">
    <path d="M0 44V14h22v30zM27 44V8h19v36zM52 44V20h30v24zM88 44V4h17v40zM110 44V12h24v32zM139 44V26h34v18zM178 44V10h18v34zM201 44V18h19v26z" />
    <path className="win" d="M4 19h14M4 25h14M4 31h14M4 37h14M31 13h11M31 19h11M31 25h11M31 31h11M31 37h11M56 25h22M56 31h22M56 37h22M92 9h9M92 15h9M92 21h9M92 27h9M92 33h9M114 17h16M114 23h16M114 29h16M114 35h16M143 31h26M143 37h26M182 15h10M182 21h10M182 27h10M182 33h10M205 23h11M205 29h11M205 35h11" />
  </svg>
);
const SIDE = { L: "왼쪽 창", R: "오른쪽 창" } as const;

/** 선로를 따라 내려가는 노선도. 산은 실제로 보이는 쪽에, 지나가는 순서대로 놓는다. */
export default function Route({ line, trip, all, info, shapes, now, isLit, go }: Props) {
  const [lo, hi] = [Math.min(trip.from.km, trip.to.km), Math.max(trip.from.km, trip.to.km)];
  const stops = line.stations.filter((s) => s.km >= lo && s.km <= hi).map((s) => ({ at: minuteAt(line, trip, s.km), stop: s }));
  const open = all.filter((s) => !s.urban).map((s) => ({ at: s.start, sight: s }));
  const city = all.filter((s) => s.urban);
  const items: { at: number; stop?: Line["stations"][number]; sight?: Sight; city?: Sight[] }[] = [...stops, ...open];
  if (city.length) items.push({ at: (city[0].start + city.at(-1)!.end) / 2, city });
  items.sort((a, b) => a.at - b.at);
  // 저장된 윤곽은 하행 기준이라, 상행이면 좌우를 바꿔 찾는다
  const shape = (s: Sight) => shapes[`${s.name}|${direction(trip) === 1 ? s.side : s.side === "L" ? "R" : "L"}`];
  const cityName = `${line.stations[0].name}~${line.stations[1].name}`;

  return (
    <ol className="route">
      {items.map((it, i) => {
        // 역 사이가 멀수록 선로를 길게 둔다
        const gap = i ? Math.min(56, Math.round((it.at - items[i - 1].at) * 2.4)) : 0;
        if (it.stop)
          return (
            <li key={it.stop.slug} className="stop" style={{ marginTop: gap }} data-end={it.stop.slug === trip.from.slug || it.stop.slug === trip.to.slug || undefined}>
              <b>{it.stop.name}</b> <time>{clock(it.at)}</time>
            </li>
          );
        if (it.city)
          return (
            <li key="city" className="city" style={{ marginTop: gap }}>
              <Flats />
              <p>{cityName} 사이에도 산이 있지만 건물에 가릴 수 있어서 셈에서 뺐습니다.</p>
              {(["L", "R"] as Side[]).map((sd) => {
                const list = it.city!.filter((s) => s.side === sd);
                return (
                  <details key={sd} data-side={sd} open={!open.length}>
                    <summary>{SIDE[sd]} {list.length}곳</summary>
                    <ul>
                      {list.map((s) => (
                        <li key={s.name}>
                          <button onClick={() => go(s)}>{clock(s.start)} {s.name}</button>
                          {info[s.name] && <a href={info[s.name].url} target="_blank" rel="noreferrer">GenRank {info[s.name].rank}위</a>}
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </li>
          );
        const s = it.sight!;
        const lit = isLit(s.start);
        return (
          <li key={s.name + s.side} className="hill" data-side={s.side} data-night={!lit || undefined} data-now={(now >= s.start && now <= s.end) || undefined} style={{ marginTop: gap, "--h": `${tallness(shape(s))}px` } as React.CSSProperties}>
            <button onClick={() => go(s)} aria-label={`${clock(s.start)} ${SIDE[s.side]} ${s.name} 창밖 보기`}>
              {shape(s) && <Outline shape={shape(s)} />}
              <span className="row"><b>{s.name}</b><time>{clock(s.start)}</time></span>
              <span className="len">{lit ? `${duration(s.end - s.start)} 동안 보임` : "해가 져서 안 보임"}</span>
            </button>
            {info[s.name] && <a href={info[s.name].url} target="_blank" rel="noreferrer">GenRank {info[s.name].rank}위</a>}
          </li>
        );
      })}
    </ol>
  );
}
