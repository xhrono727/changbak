import type { Line, Peak, Side, Trip } from "../lib/line";
import { direction, tunnelAt } from "../lib/line";

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join(",")})`;

// 하늘과 능선의 먹색. 해 높이에 따라 섞는다.
const DAY = { sky: [217, 224, 222] as RGB, low: [236, 233, 222] as RGB, ink: [44, 58, 56] as RGB };
const EDGE = { sky: [150, 160, 172] as RGB, low: [232, 186, 148] as RGB, ink: [43, 42, 52] as RGB };
const NIGHT = { sky: [22, 26, 34] as RGB, low: [30, 34, 43] as RGB, ink: [12, 14, 19] as RGB };

function palette(minute: number, s: { rise: number; set: number }) {
  const up = Math.min(minute - s.rise, s.set - minute); // 해가 뜬 뒤, 또는 지기 전까지 남은 분
  const t = Math.max(0, Math.min(1, (up - 5) / 60));
  const n = Math.max(0, Math.min(1, (-up - 5) / 35));
  const pick = (k: "sky" | "low" | "ink") => (up >= 5 ? mix(EDGE[k], DAY[k], t) : mix(EDGE[k], NIGHT[k], n));
  return { sky: pick("sky"), low: pick("low"), ink: pick("ink") };
}

export type Label = { name: string; x: number; y: number; km: number; picked: boolean };

export function visibleAt(peaks: Peak[], line: Line, km: number, stored: Side) {
  const i = Math.min(line.track.length - 1, Math.round(km / line.sky.stepKm));
  const [lat, lon] = line.track[i];
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const out: { name: string; az: number; rise: number; dist: number }[] = [];
  for (const [name, pla, plo, elev, spans] of peaks) {
    if (!spans.some(([a, b, s]) => s === stored && km >= a - 0.1 && km <= b + 0.1)) continue;
    const n = (pla - lat) * 110.95, e = (plo - lon) * kx;
    const dist = Math.hypot(n, e);
    const center = line.heading[i] + (stored === "R" ? 90 : -90);
    const az = ((((Math.atan2(e, n) * 180) / Math.PI - center) % 360) + 540) % 360 - 180;
    const rise = (Math.atan2(elev - line.eye[i] - (dist * dist) / (2 * 6371 * 1.15) * 1000, dist * 1000) * 180) / Math.PI;
    out.push({ name, az, rise, dist });
  }
  return out;
}

export function draw(
  canvas: HTMLCanvasElement,
  o: { line: Line; sky: Uint8Array | null; trip: Trip; km: number; side: Side; minute: number; sun: { rise: number; set: number }; picks: Peak[]; motion: number; font: string; pan: { v: number; ease: boolean }; focus: string },
) {
  const ctx = canvas.getContext("2d")!;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const stored: Side = direction(o.trip) === 1 ? o.side : o.side === "L" ? "R" : "L";
  const { bins, halfFov, unit, layers, count, stepKm } = o.line.sky;
  const c = palette(o.minute, o.sun);
  const tunnel = tunnelAt(o.line, o.km);

  if (tunnel) {
    ctx.fillStyle = "#17191b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#24282a";
    const gap = 150;
    const go = (o.side === "R" ? -1 : 1) * o.motion * 260;
    for (let x = (((go % gap) + gap) % gap) - gap; x < w; x += gap) ctx.fillRect(x, h * 0.3, 56, 5);
    return;
  }

  // 하늘: 번지는 대신 네 겹의 띠로 칠한다
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = css(mix(c.sky, c.low, i / 3));
    ctx.fillRect(0, (h * 0.78 * i) / 4, w, h);
  }

  const base = h * 0.8;
  const fov = w < 620 ? 30 : 44;
  // 좁은 화면에서는 고개를 돌리듯, 추천한 산이 창 안에 들어오게 시선을 옮긴다
  const first = (a: { name: string; rise: number }, b: { name: string; rise: number }) => +(b.name === o.focus) - +(a.name === o.focus) || b.rise - a.rise;
  const near = visibleAt(o.picks, o.line, o.km, stored).sort(first)[0];
  const room = halfFov - fov;
  const reach = fov * 0.62;
  const want = near ? Math.max(-room, Math.min(room, near.az > reach ? near.az - reach : near.az < -reach ? near.az + reach : 0)) : 0;
  o.pan.v += (want - o.pan.v) * (o.pan.ease ? 0.05 : 1);
  const pan = o.pan.v;
  const X = (az: number) => w / 2 + ((az - pan) / fov) * (w / 2);
  const V = Math.min((h * 0.6) / 11, 24); // 1도에 몇 px
  const f = Math.max(0, Math.min(count - 1.001, o.km / stepKm));
  const k = Math.floor(f), u = f - k;
  const s = stored === "R" ? 1 : 0;
  const at = (kk: number, l: number, b: number) => o.sky![((kk * 2 + s) * layers + l) * bins + b] * unit;
  const top = new Float32Array(bins);

  if (o.sky) {
    for (let l = layers - 1; l >= 0; l--) {
      ctx.fillStyle = css(mix(c.ink, c.low, [0.08, 0.42, 0.7][l]));
      ctx.beginPath();
      ctx.moveTo(-2, h);
      for (let b = 0; b < bins; b++) {
        const deg = at(k, l, b) * (1 - u) + at(k + 1, l, b) * u;
        top[b] = Math.max(top[b], deg);
        const x = X(-halfFov + (b * 2 * halfFov) / (bins - 1));
        ctx.lineTo(x, base - Math.min(deg, 13) * V);
      }
      ctx.lineTo(w + 2, h);
      ctx.fill();
    }
  }

  // 선로 옆 둑과 전차선 기둥
  ctx.fillStyle = css(mix(c.ink, [0, 0, 0], 0.25));
  ctx.fillRect(0, h * 0.9, w, h);
  const gap = w * 1.15;
  const go = (o.side === "R" ? -1 : 1) * o.motion * 190;
  for (let x = (((go % gap) + gap) % gap) - gap; x < w + gap; x += gap) ctx.fillRect(x, 0, 7, h);

  // 이름표: AI가 추천한 산을 먼저, 남는 자리에 다른 봉우리
  const groundAt = (az: number) => top[Math.round(((az + halfFov) / (2 * halfFov)) * (bins - 1))] ?? 0;
  const inView = (p: { az: number }) => Math.abs(p.az - pan) < fov * 0.95;
  const picks = visibleAt(o.picks, o.line, o.km, stored).filter(inView);
  const rest = visibleAt(o.line.peaks, o.line, o.km, stored)
    .filter(inView)
    .filter((p) => !picks.some((q) => Math.abs(q.az - p.az) < 3 && Math.abs(q.dist - p.dist) < 3))
    .sort((a, b) => b.rise - a.rise)
    .slice(0, 6);
  const used: [number, number][] = [];
  const dark = o.minute < o.sun.rise - 5 || o.minute > o.sun.set + 5;
  const label = (p: (typeof picks)[number], picked: boolean) => {
    const size = picked ? (w < 620 ? 25 : 34) : 13;
    ctx.font = `${picked ? 600 : 400} ${size}px ${o.font}`;
    const tw = ctx.measureText(p.name).width;
    const x = X(p.az);
    const left = Math.max(12, Math.min(w - tw - 12, x - tw / 2));
    if (used.some(([a, b]) => left < b + 10 && left + tw > a - 10)) return;
    used.push([left, left + tw]);
    const py = base - Math.min(Math.max(p.rise, groundAt(p.az) - 0.3), 13) * V;
    const ty = Math.max(size + 14, py - (picked ? 46 : 20));
    ctx.fillStyle = picked ? (dark ? "#ff9d76" : "#b8330f") : dark ? "#aab0b5" : css(mix(c.ink, c.sky, 0.12));
    ctx.fillRect(x - (picked ? 1 : 0.5), ty + 7, picked ? 2 : 1, Math.max(0, py - ty - 9));
    ctx.fillText(p.name, left, ty);
  };
  picks.sort(first).forEach((p) => label(p, true));
  rest.forEach((p) => label(p, false));
}
