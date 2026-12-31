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
  const cityName = `${line.stations[0].name}–${line.stations[1].name}`;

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
              <p>{cityName} 사이는 아파트와 건물에 가릴 수 있어 따로 셌습니다.</p>
              {(["L", "R"] as Side[]).map((sd) => {
                const list = it.city!.filter((s) => s.side === sd);
                return (
                  <details key={sd} data-side={sd} open={!open.length}>
                    <summary>{SIDE[sd]} {list.length}곳</summary>
                    <ul>
                      {list.map((s) => (
                        <li key={s.name}>
                          <button onClick={() => go(s)}>{clock(s.start)} {s.name}</button>
                          {info[s.name] && <a href={info[s.name].url} target="_blank" rel="noreferrer">GenRank.com {info[s.name].rank}위</a>}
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
          <li key={s.name + s.side} className="hill" data-side={s.side} data-night={!lit || undefined} data-now={(now >= s.start && now <= s.end) || undefined} style={{ marginTop: gap }}>
            <button onClick={() => go(s)} aria-label={`${clock(s.start)} ${SIDE[s.side]} ${s.name} 창밖 보기`}>
              {shape(s) && <Outline shape={shape(s)} />}
              <span className="row"><b>{s.name}</b><time>{clock(s.start)}</time></span>
              <span className="len">{lit ? `${duration(s.end - s.start)} 동안 보임` : "해가 져서 어두움"}</span>
            </button>
            {info[s.name] && <a href={info[s.name].url} target="_blank" rel="noreferrer">GenRank.com {info[s.name].rank}위</a>}
          </li>
        );
      })}
    </ol>
  );
}
