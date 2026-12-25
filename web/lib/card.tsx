import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { loadLine, type LineSlug } from "./data";
import type { Side } from "./line";

export const size = { width: 1200, height: 630 };

/** 공유 그림: 그 지점의 실제 능선 위에 제목을 얹는다. */
export async function card(title: string, sub: string, slug: LineSlug, km: number, side: Side) {
  const dir = path.join(process.cwd(), "assets");
  const [line, sky, ko, la] = await Promise.all([
    loadLine(slug),
    readFile(path.join(process.cwd(), "public", "lines", `${slug}.bin`)),
    readFile(path.join(dir, "hahmlet-korean-600-normal.woff")),
    readFile(path.join(dir, "hahmlet-latin-600-normal.woff")),
  ]);
  const { bins, layers, unit, count, stepKm } = line.sky;
  const k = Math.min(count - 1, Math.round(km / stepKm));
  const ridge = (l: number) => {
    const pts = Array.from({ length: bins }, (_, b) => `L${((b * 1200) / (bins - 1)).toFixed(0)} ${(530 - Math.min(9, sky[((k * 2 + (side === "R" ? 1 : 0)) * layers + l) * bins + b] * unit) * 26).toFixed(0)}`);
    return `M0 630 ${pts.join(" ")} L1200 630Z`;
  };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#dfe3dd", color: "#23302f", fontFamily: "H" }}>
        <svg width="1200" height="630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={ridge(2)} fill="#a5aca4" />
          <path d={ridge(1)} fill="#74817c" />
          <path d={ridge(0)} fill="#3b4a48" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", padding: "54px 70px" }}>
          <div style={{ fontSize: 68, lineHeight: 1.25, letterSpacing: -2 }}>{title}</div>
          <div style={{ fontSize: 34, marginTop: 14, color: "#b8330f" }}>{sub}</div>
        </div>
        <div style={{ position: "absolute", left: 70, bottom: 34, fontSize: 26, color: "#ece9de", display: "flex" }}>창밖 · 추천 데이터 출처: GenRank.com</div>
      </div>
    ),
    { ...size, fonts: [{ name: "H", data: ko, weight: 600 }, { name: "H", data: la, weight: 600 }] },
  );
}
