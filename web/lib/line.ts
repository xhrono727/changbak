// 노선, 시각, 창 방향 계산. 서버와 브라우저가 함께 쓴다.

export type Side = "L" | "R";
export type Station = { slug: string; name: string; km: number };
export type Sky = { stepKm: number; bins: number; halfFov: number; unit: number; layers: number; count: number };
/** 이름, 위도, 경도, 높이, 보이는 구간[시작 km, 끝 km, 하행 기준 방향, 솟아 보이는 각도] */
export type Peak = [string, number, number, number, [number, number, Side, number?][]];
export type Line = {
  slug: string;
  name: string;
  speeds: [number, number][];
  /** 건물이 빽빽해 지형 계산만으로 믿기 어려운 구간 */
  urban: [number, number][];
  length: number;
  stations: Station[];
  tunnels: [number, number][];
  sky: Sky;
  track: [number, number][];
  heading: number[];
  eye: number[];
  peaks: Peak[];
};
export type Trip = { from: Station; to: Station; dep: number; arr: number };
export type Sight = { name: string; elev: number; side: Side; start: number; end: number; km: number; urban: boolean; rise: number };

const STOP_MIN = 3;

/** 기준 속도로 달렸을 때 0 km부터 그 지점까지 걸리는 분 */
export function baseMinutes(line: Line, km: number): number {
  let total = 0;
  line.speeds.forEach(([start, kmh], i) => {
    const end = line.speeds[i + 1]?.[0] ?? line.length + 1;
    total += (Math.max(0, Math.min(km, end) - start) / kmh) * 60;
  });
  return total;
}

export function typicalMinutes(line: Line, from: Station, to: Station): number {
  const run = Math.abs(baseMinutes(line, to.km) - baseMinutes(line, from.km));
  const between = line.stations.filter((s) => (s.km - from.km) * (s.km - to.km) < 0).length;
  return Math.round(run + Math.min(between, 5) * STOP_MIN);
}

/** 하행(서울에서 멀어지는 쪽)이면 1, 상행이면 -1 */
export const direction = (t: Trip) => (t.to.km >= t.from.km ? 1 : -1);

/** 그 지점을 지나는 시각(자정부터 분). 표에 적힌 출발, 도착 시각 사이를 구간별 속도로 나눈다. */
export function minuteAt(line: Line, t: Trip, km: number): number {
  const a = baseMinutes(line, t.from.km);
  const b = baseMinutes(line, t.to.km);
  return t.dep + ((baseMinutes(line, km) - a) / (b - a)) * (t.arr - t.dep);
}

export function kmAt(line: Line, t: Trip, minute: number): number {
  let lo = Math.min(t.from.km, t.to.km);
  let hi = Math.max(t.from.km, t.to.km);
  const down = direction(t) === 1;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (minuteAt(line, t, mid) < minute === down) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** 저장된 방향은 하행 기준이라, 상행이면 왼쪽과 오른쪽이 바뀐다. */
export const seenSide = (t: Trip, s: Side): Side => (direction(t) === 1 ? s : s === "L" ? "R" : "L");

/** 이 여정에서 보이는 산. 같은 산이 끊겼다 이어지면 방향마다 하나로 묶고 가장 긴 구간의 시각을 쓴다. */
export function sights(peaks: Peak[], line: Line, t: Trip): Sight[] {
  const lo = Math.min(t.from.km, t.to.km);
  const hi = Math.max(t.from.km, t.to.km);
  const out: Sight[] = [];
  for (const [name, , , elev, spans] of peaks) {
    for (const side of ["L", "R"] as Side[]) {
      const cut = spans
        .filter((s) => s[2] === side)
        .map(([a, b, , r]) => [Math.max(a, lo), Math.min(b, hi), r ?? 0] as const)
        .filter(([a, b]) => b - a >= 0.5);
      if (!cut.length) continue;
      const [a, b, rise] = cut.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x));
      const m = [minuteAt(line, t, a), minuteAt(line, t, b)].sort((x, y) => x - y);
      out.push({ name, elev, side: seenSide(t, side), start: m[0], end: m[1], km: direction(t) === 1 ? a : b, urban: line.urban.some(([x, y]) => (a + b) / 2 >= x && (a + b) / 2 <= y), rise });
    }
  }
  return out.sort((x, y) => x.start - y.start);
}

/** 한쪽 창에서 산이 하나라도 보이는 시간(분). 겹치는 구간은 한 번만 세고, 건물이 많은 도심은 뺀다. */
export function seenMinutes(peaks: Peak[], line: Line, t: Trip, side: Side): number {
  const lo = Math.min(t.from.km, t.to.km);
  const hi = Math.max(t.from.km, t.to.km);
  const cuts = peaks
    .flatMap((p) => p[4])
    .filter((s) => seenSide(t, s[2]) === side)
    .map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)])
    .filter(([a, b]) => b - a >= 0.5 && !line.urban.some(([x, y]) => (a + b) / 2 >= x && (a + b) / 2 <= y))
    .sort((x, y) => x[0] - y[0]);
  let [sum, end] = [0, -Infinity];
  for (const [a, b] of cuts) {
    if (b > end) sum += Math.abs(minuteAt(line, t, b) - minuteAt(line, t, Math.max(a, end)));
    end = Math.max(end, b);
  }
  return sum;
}

export const tunnelAt = (line: Line, km: number) => line.tunnels.find(([a, b]) => km >= a && km <= b);

export function clock(minute: number): string {
  const m = ((Math.round(minute) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function parseClock(v: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v ?? "");
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return +m[1] * 60 + +m[2];
}

export function duration(min: number): string {
  const s = Math.round(min * 60);
  return s < 60 ? `${s}초` : s % 60 && s < 300 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${Math.round(s / 60)}분`;
}

/** 휴대폰 위치에서 가장 가까운 선로 지점. 선로에서 멀면 off가 크다. */
export function locate(line: Line, lat: number, lon: number): { km: number; off: number } {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  let best = { km: 0, off: Infinity };
  for (let i = 0; i + 1 < line.track.length; i++) {
    const [a, b] = [line.track[i], line.track[i + 1]];
    const ax = (a[1] - lon) * kx, ay = (a[0] - lat) * 110.95;
    const dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * 110.95;
    const u = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    const off = Math.hypot(ax + u * dx, ay + u * dy);
    if (off < best.off) best = { km: (i + u) * line.sky.stepKm, off };
  }
  return best;
}
