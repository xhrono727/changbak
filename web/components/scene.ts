import type { Line, Peak, Side, Trip } from "../lib/line";
import { direction, tunnelAt } from "../lib/line";

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join(",")})`;

// 하늘, 능선, 들의 색. 해 높이에 따라 섞는다.
type Tone = { sky: RGB; low: RGB; near: RGB; mid: RGB; far: RGB; dim: number };
const DAY: Tone = { sky: [30, 110, 176], low: [228, 235, 226], near: [38, 88, 62], mid: [88, 136, 120], far: [146, 180, 188], dim: 0 };
const EDGE: Tone = { sky: [62, 74, 124], low: [247, 176, 116], near: [52, 50, 62], mid: [104, 84, 100], far: [178, 132, 128], dim: 0.35 };
const NIGHT: Tone = { sky: [14, 21, 40], low: [38, 50, 78], near: [9, 14, 22], mid: [17, 25, 38], far: [26, 36, 54], dim: 0.8 };

function tone(minute: number, s: { rise: number; set: number }): Tone {
  const up = Math.min(minute - s.rise, s.set - minute); // 해가 뜬 뒤, 또는 지기 전까지 남은 분
  const [a, b, t] = up >= 5 ? [EDGE, DAY, Math.min(1, (up - 5) / 60)] : [EDGE, NIGHT, Math.min(1, Math.max(0, (-up - 5) / 35))];
  const c = (k: "sky" | "low" | "near" | "mid" | "far") => mix(a[k], b[k], t);
  return { sky: c("sky"), low: c("low"), near: c("near"), mid: c("mid"), far: c("far"), dim: a.dim + (b.dim - a.dim) * t };
}

/** 타는 달의 들과 숲. 겨울은 벼를 벤 논, 봄은 물을 댄 논, 여름은 벼, 가을은 익은 벼. */
function season(date: string): { field: RGB; row: RGB; wood: RGB; leaf: number; bales: boolean } {
  const m = +date.slice(5, 7);
  if (m >= 6 && m <= 8) return { field: [112, 160, 74], row: [84, 134, 58], wood: [46, 104, 58], leaf: 0.15, bales: false };
  if (m >= 9 && m <= 11) return { field: [224, 178, 66], row: [192, 144, 44], wood: [166, 92, 42], leaf: 0.38, bales: m === 11 };
  if (m >= 4 && m <= 5) return { field: [150, 178, 176], row: [112, 146, 122], wood: [104, 150, 82], leaf: 0.25, bales: false };
  return { field: [206, 184, 122], row: [172, 148, 88], wood: [104, 98, 72], leaf: 0.3, bales: true };
}
const seed = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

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
  o: { line: Line; sky: Uint8Array | null; trip: Trip; km: number; side: Side; minute: number; sun: { rise: number; set: number }; picks: Peak[]; motion: number; font: string; date: string; clear: number; words: [right: number, bottom: number][]; pan: { v: number; ease: boolean }; focus: string },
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
  const c = tone(o.minute, o.sun);
  const land = season(o.date);
  const dusk = (x: RGB) => css(mix(x, c.near, c.dim));
  // 기차가 앞으로 가면 왼쪽 창의 풍경은 왼쪽으로, 오른쪽 창의 풍경은 오른쪽으로 흐른다
  const flow = (o.side === "L" ? -1 : 1) * o.motion;
  const tunnel = tunnelAt(o.line, o.km);

  if (tunnel) {
    ctx.fillStyle = "#17191b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#24282a";
    const gap = 150;
    const go = flow * 260;
    for (let x = (((go % gap) + gap) % gap) - gap; x < w; x += gap) ctx.fillRect(x, h * 0.3, 56, 5);
    return;
  }

  // 하늘: 번지게 하지 않고 물감처럼 여덟 띠로 칠한다
  const base = h * (w < 620 ? 0.77 : 0.74);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = css(mix(c.sky, c.low, Math.max(0, (i / 7 - 0.3) / 0.7) ** 1.15));
    ctx.fillRect(0, (base * i) / 8, w, h);
  }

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
  // 1도에 몇 px. 6.5도까지 솟는 산은 이름표까지 글씨 아래에 들어온다
  const V = Math.min((h * 0.5) / 11, 24, Math.max(9, (base - o.clear - 52) / 6.5));
  const f = Math.max(0, Math.min(count - 1.001, o.km / stepKm));
  const k = Math.floor(f), u = f - k;
  const s = stored === "R" ? 1 : 0;
  const at = (kk: number, l: number, b: number) => o.sky![((kk * 2 + s) * layers + l) * bins + b] * unit;
  const top = new Float32Array(bins);

  if (o.sky) {
    for (let l = layers - 1; l >= 0; l--) {
      ctx.fillStyle = css(mix([c.near, c.mid, c.far][l], land.wood, (1 - c.dim) * land.leaf * [1, 0.6, 0.15][l]));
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

  const city = o.line.urban.some(([a, b]) => o.km >= a && o.km <= b);
  ground(ctx, { w, h, base, flow, city, land, dusk, dim: c.dim });

  if (!o.sky) return; // 능선을 받기 전에는 이름을 띄우지 않는다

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
  const night = c.dim > 0.55;
  const label = (p: (typeof picks)[number], picked: boolean) => {
    const size = picked ? (w < 620 ? 23 : 30) : 14;
    ctx.font = picked ? `400 ${size}px "Do Hyeon", ${o.font}` : `600 ${size}px ${o.font}`;
    const tw = ctx.measureText(p.name).width;
    const pad = picked ? 11 : 0;
    const x = X(p.az);
    const left = Math.max(14 + pad, Math.min(w - tw - 14 - pad, x - tw / 2));
    if (used.some(([a, b]) => left - pad < b + 8 && left + tw + pad > a - 8)) return;
    const py = base - Math.min(Math.max(p.rise, groundAt(p.az) - 0.3), 13) * V;
    // 아파트가 있는 구간에서는 이름을 지붕 위로 올린다
    const roof = city ? base - (h - base) * 0.9 : h;
    // 답 글씨가 바로 위에 있을 때만 그 아래로 내린다
    const under = Math.max(8, ...o.words.filter(([right]) => left - pad < right + 12).map(([, bottom]) => bottom));
    const ty = Math.max(under + size + 14, Math.min(py, roof) - (picked ? 34 : 16));
    // 답 글씨에 밀려 능선 위에 겹치는 작은 이름은 적지 않는다
    if (!picked && ty > Math.min(py, roof) - 6) return;
    used.push([left - pad, left + tw + pad]);
    if (picked) {
      // 산꼭대기의 표지석처럼, 어떤 하늘에서도 읽히는 흰 판에 이름을 적는다
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.roundRect(left - pad, ty - size - 5, tw + pad * 2, size + 17, 5);
      ctx.fill();
      ctx.fillRect(x - 1.5, ty + 10, 3, Math.max(0, py - ty - 9));
      ctx.fillStyle = "#14202b";
      ctx.fillText(p.name, left, ty + 2);
    } else {
      ctx.fillStyle = night ? "#b6c2d6" : "#1d3a4a";
      ctx.fillRect(x - 0.5, ty + 5, 1, Math.max(0, py - ty - 6));
      ctx.fillText(p.name, left, ty);
    }
  };
  picks.sort(first).forEach((p) => label(p, true));
  rest.forEach((p) => label(p, false));
}

type Ground = { w: number; h: number; base: number; flow: number; city: boolean; land: ReturnType<typeof season>; dusk: (c: RGB) => string; dim: number };

/** 창 아래쪽의 들과 마을. 능선과 달리 자료가 아니라 꾸민 그림이고, 가까울수록 빨리 지나간다. */
function ground(ctx: CanvasRenderingContext2D, { w, h, base, flow, city, land, dusk, dim }: Ground) {
  const deep = h - base;
  ctx.fillStyle = dusk(city ? [146, 156, 150] : land.field);
  ctx.fillRect(0, base, w, deep);
  // 같은 간격으로 놓인 것을 속도에 맞춰 흘려 보낸다
  const each = (gap: number, speed: number, paint: (x: number, n: number) => void) => {
    const go = flow * speed;
    for (let n = Math.floor((-go - gap) / gap); n * gap + go < w + gap; n++) paint(n * gap + go, n);
  };

  if (city) {
    each(74, 26, (x, n) => {
      const r = seed(n);
      const tall = deep * (0.5 + r * 0.6);
      ctx.fillStyle = dusk(r > 0.5 ? [232, 229, 220] : [214, 219, 222]);
      ctx.fillRect(x, base + deep * 0.2 - tall, 46 + r * 14, tall);
      ctx.fillStyle = dim > 0.55 ? "#f3cf7a" : dusk([128, 146, 160]);
      for (let y = base + deep * 0.2 - tall + 8; y < base + deep * 0.1; y += 9) for (let i = 0; i < 4; i++) if (dim <= 0.55 || seed(n * 31 + y + i) > 0.45) ctx.fillRect(x + 6 + i * 11, y, 6, 4);
    });
  } else {
    // 먼 나무 줄
    each(38, 16, (x, n) => {
      const r = seed(n + 40);
      if (r < 0.35) return;
      ctx.fillStyle = dusk(land.wood);
      ctx.beginPath();
      ctx.ellipse(x + 14, base + 2, 15 + r * 9, 5 + r * 6, 0, Math.PI, 0);
      ctx.fill();
    });
    // 논: 크기와 빛깔이 조금씩 다른 배미가 이어지고, 사이로 논둑이 지나간다
    const rows = [0, 0.09, 0.2, 0.36, 0.6, 1];
    for (let i = 0; i < rows.length - 1; i++) {
      const [y0, y1] = [base + deep * rows[i], base + deep * rows[i + 1]];
      const gap = 90 + i * 70;
      each(gap, 22 + i * 62, (x, n) => {
        const r = seed(n * 7 + i * 131);
        const lean = (y1 - y0) * 0.9;
        const left = x + seed(n + i * 17) * gap * 0.35;
        const right = x + gap + seed(n + 1 + i * 17) * gap * 0.35;
        ctx.fillStyle = dusk(mix(land.field, land.row, r * 0.55));
        ctx.beginPath();
        ctx.moveTo(left, y0);
        ctx.lineTo(right, y0);
        ctx.lineTo(right - lean, y1);
        ctx.lineTo(left - lean, y1);
        ctx.fill();
        // 벼를 심은 줄. 배미마다 있기도 하고 없기도 하다
        ctx.strokeStyle = dusk(land.row);
        ctx.lineWidth = 1 + i * 0.5;
        ctx.beginPath();
        if (r > 0.45) for (let u = 0.25; u < 1; u += 0.25) {
          const y = y0 + (y1 - y0) * u;
          ctx.moveTo(left - lean * u + 6, y);
          ctx.lineTo(right - lean * u - 6 - r * 30, y);
        }
        ctx.moveTo(left, y0);
        ctx.lineTo(left - lean, y1);
        ctx.stroke();
      });
      ctx.fillStyle = dusk(mix(land.row, land.wood, 0.35));
      ctx.fillRect(0, y0 - 0.5, w, 1 + i * 0.7);
    }

    const rect = (c: RGB | string, x: number, y: number, a: number, b: number) => {
      ctx.fillStyle = typeof c === "string" ? c : dusk(c);
      ctx.fillRect(x, y, a, b);
    };
    const pane = dim > 0.55 ? "#f3cf7a" : ([92, 104, 110] as RGB);
    // 마을: 크기가 다른 집 몇 채가 붙어 있고, 더러는 옥상에 물탱크를 인 양옥이다
    each(330, 44, (from, n) => {
      if (seed(n + 5) < 0.18) return;
      let x = from + seed(n + 90) * 120;
      const many = 1 + Math.floor(seed(n + 61) * 3.6);
      for (let i = 0; i < many; i++) {
        const r = seed(n * 13 + i * 5 + 2);
        const z = 0.62 + seed(n * 3 + i * 11) * 0.5;
        const y = base + deep * (0.06 + seed(n + i * 29) * 0.07);
        const wide = (32 + r * 22) * z;
        if (r > 0.78) {
          rect([222, 212, 196], x, y - 27 * z, wide, 27 * z);
          rect([190, 178, 160], x - 2, y - 29 * z, wide + 4, 3 * z);
          rect([176, 92, 70], x, y - 15 * z, wide, 2 * z);
          for (const [a, b] of [[0.14, 23], [0.6, 23], [0.6, 10]]) rect(pane, x + wide * a, y - b * z, 8 * z, 6 * z);
          rect([58, 128, 190], x + wide * 0.66, y - 37 * z, 9 * z, 8 * z);
        } else {
          rect([238, 232, 218], x, y - 13 * z, wide, 13 * z);
          rect(pane, x + wide * 0.18, y - 9 * z, 6 * z, 5 * z);
          if (r > 0.3) rect(pane, x + wide * 0.62, y - 9 * z, 7 * z, 9 * z);
          ctx.fillStyle = dusk(r < 0.2 ? [120, 124, 128] : r < 0.42 ? [44, 98, 154] : r < 0.62 ? [170, 78, 56] : [70, 104, 84]);
          ctx.beginPath();
          ctx.moveTo(x - 5 * z, y - 12 * z);
          ctx.lineTo(x + 5 * z, y - 21 * z);
          ctx.lineTo(x + wide - 5 * z, y - 21 * z);
          ctx.lineTo(x + wide + 5 * z, y - 12 * z);
          ctx.fill();
        }
        x += wide + 4 + r * 16;
      }
    });
    // 비닐하우스
    each(720, 58, (from, n) => {
      const x = from + 380 + seed(n + 33) * 200;
      for (let i = 0; i < 3 + Math.floor(seed(n + 8) * 4); i++) {
        ctx.fillStyle = dusk(i % 2 ? [214, 224, 226] : [236, 241, 240]);
        ctx.beginPath();
        ctx.ellipse(x + i * 21, base + deep * 0.17, 11, 9, 0, Math.PI, 0);
        ctx.fill();
      }
    });
    // 가을걷이가 끝난 논에 놓인 하얀 볏짚 뭉치
    if (land.bales) each(300, 120, (from, n) => {
      if (seed(n + 71) < 0.3) return;
      for (let i = 0; i < 2 + Math.floor(seed(n + 19) * 4); i++) {
        const x = from + 40 + i * (17 + seed(n + i) * 26);
        const y = base + deep * (0.3 + seed(n * 5 + i) * 0.13);
        ctx.fillStyle = dusk([244, 246, 245]);
        ctx.beginPath();
        ctx.ellipse(x, y, 7, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dusk([206, 213, 214]);
        ctx.beginPath();
        ctx.ellipse(x + 2.5, y, 3, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // 전차선 기둥과 늘어진 전선
  const gap = Math.max(460, w * 1.1);
  each(gap, 400, (from) => {
    const x = from - 40; // 멈춰 있을 때는 기둥이 창에 걸리지 않게
    ctx.strokeStyle = "#1c2730";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.03);
    ctx.quadraticCurveTo(x + gap / 2, h * 0.09, x + gap, h * 0.03);
    ctx.stroke();
    ctx.fillStyle = "#1c2730";
    ctx.fillRect(x - 5, 0, 10, h);
    ctx.fillStyle = "#5c6a74";
    ctx.fillRect(x - 5, 0, 3, h);
  });
}
