import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { loadLine, type LineSlug, type Mountain, type Span } from "./data";
import type { Side } from "./line";

/** 창에서 본 산의 윤곽. 가까운 능선, 중간, 먼 능선 순서의 SVG 경로와 정상의 자리(0~300, 0~100). */
export type Shape = { ridges: [string, string, string]; top: [number, number]; km: number; tall: number };
export const shapeKey = (name: string, side: Side) => `${name}|${side}`;

const loadSky = cache((slug: LineSlug) => readFile(path.join(process.cwd(), "public", "lines", `${slug}.bin`)));
const HALF = 13; // 산을 가운데 두고 좌우로 보여 줄 각도
const W = 300;
const H = 100;

/** 산이 보이는 구간에서, 앞 능선 위로 가장 잘 드러나는 지점의 실제 능선을 오려 낸다. */
export async function shapeOf(m: Mountain, slug: LineSlug, side: Side): Promise<Shape | null> {
  const spans = m.on[slug]?.spans.filter((s) => s.side === side) ?? [];
  if (!spans.length) return null;
  const [line, bin] = await Promise.all([loadLine(slug), loadSky(slug)]);
  const { bins, halfFov, unit, layers, count, stepKm } = line.sky;
  const step = (2 * halfFov) / (bins - 1);

  const look = (k: number) => {
    const [lat, lon] = line.track[k];
    const n = (m.place.lat - lat) * 110.95;
    const e = (m.place.lon - lon) * 111.32 * Math.cos((lat * Math.PI) / 180);
    const az = ((((Math.atan2(e, n) * 180) / Math.PI - line.heading[k] - (side === "R" ? 90 : -90)) % 360) + 540) % 360 - 180;
    const d = Math.hypot(n, e);
    const rise = (Math.atan2(m.place.elev - line.eye[k] - (d * d) / 14.65, d * 1000) * 180) / Math.PI;
    const at = (l: number, b: number) => bin[((k * 2 + (side === "R" ? 1 : 0)) * layers + l) * bins + b] * unit;
    const wall = Math.max(...Array.from({ length: bins }, (_, b) => (Math.abs(-halfFov + b * step - az) < HALF ? Math.max(at(0, b), at(1, b), at(2, b)) : 0)));
    return { k, az, rise, at, clear: rise / Math.max(rise, wall) };
  };
  const spots = spans.flatMap((s) => {
    const ks = Array.from({ length: Math.floor(s.to / stepKm) - Math.ceil(s.from / stepKm) + 1 }, (_, i) => Math.ceil(s.from / stepKm) + i);
    return ks.length ? ks : [Math.round(s.best / stepKm)];
  }).filter((k) => k < count && k < line.track.length).map(look);
  const big = Math.max(...spots.map((s) => s.rise));
  const { k, az, at } = spots.filter((s) => s.rise >= big * 0.6).reduce((a, b) => (b.clear > a.clear ? b : a));
  const mid = Math.max(HALF - halfFov, Math.min(halfFov - HALF, az));
  const first = Math.max(0, Math.floor((mid - HALF + halfFov) / step));
  const last = Math.min(bins - 1, Math.ceil((mid + HALF + halfFov) / step));
  const x = (deg: number) => ((deg - mid + HALF) / (2 * HALF)) * W;
  const cols = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const tall = Math.max(0.5, ...cols.flatMap((b) => [0, 1, 2].map((l) => at(l, b))));
  const y = (deg: number) => H - (deg / tall) * (H - 22);
  const ridge = (l: number) => `M${x(-halfFov + first * step).toFixed(0)} ${H}${cols.map((b) => `L${x(-halfFov + b * step).toFixed(0)} ${y(at(l, b)).toFixed(0)}`).join("")}V${H}Z`;
  const b = Math.max(0, Math.min(bins - 1, Math.round((az + halfFov) / step)));
  return { km: k * stepKm, tall, ridges: [ridge(0), ridge(1), ridge(2)], top: [Math.round(Math.max(8, Math.min(W - 8, x(az)))), Math.round(y(Math.max(at(0, b), at(1, b), at(2, b))))] };
}

/** 그 노선에서 보이는 산 전부의 윤곽 */
export async function shapesOn(mountains: Mountain[], slug: LineSlug): Promise<Record<string, Shape>> {
  const all = await Promise.all(mountains.flatMap((m) => (["L", "R"] as Side[]).map(async (s) => [shapeKey(m.name, s), await shapeOf(m, slug, s)] as const)));
  return Object.fromEntries(all.filter((x): x is [string, Shape] => x[1] !== null));
}

/** 그 노선에서 가장 크게 보이는 쪽의 윤곽 */
export const mainShape = (m: Mountain, slug: LineSlug) => {
  const top = m.on[slug]?.spans.reduce((a: Span, b) => (b.rise > a.rise ? b : a));
  return top ? shapeOf(m, slug, top.side) : Promise.resolve(null);
};
