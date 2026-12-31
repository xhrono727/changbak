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
    readFile(path.join(dir, "do-hyeon.woff")),
    readFile(path.join(dir, "do-hyeon-latin.woff")),
  ]);
  const { bins, layers, unit, count, stepKm } = line.sky;
  const k = Math.min(count - 1, Math.round(km / stepKm));
  const ridge = (l: number) => {
    const pts = Array.from({ length: bins }, (_, b) => `L${((b * 1200) / (bins - 1)).toFixed(0)} ${(470 - Math.min(9, sky[((k * 2 + (side === "R" ? 1 : 0)) * layers + l) * bins + b] * unit) * 24).toFixed(0)}`);
    return `M0 630 ${pts.join(" ")} L1200 630Z`;
  };
  // 열차 창으로 내다본 모습: 띠로 칠한 하늘, 실제 능선 세 겹, 논
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#e6e9eb", padding: 26, fontFamily: "P, L" }}>
        <div style={{ display: "flex", width: "100%", height: "100%", border: "16px solid #aeb6bd", borderRadius: 84, overflow: "hidden", position: "relative", background: "#1e6eb0" }}>
          <svg width="1200" height="630" style={{ position: "absolute", left: -42, top: -42 }}>
            <rect y="250" width="1200" height="60" fill="#3a80b9" />
            <rect y="310" width="1200" height="60" fill="#6b9fc6" />
            <rect y="370" width="1200" height="120" fill="#a9c8d6" />
            <path d={ridge(2)} fill="#92b4bc" />
            <path d={ridge(1)} fill="#588878" />
            <path d={ridge(0)} fill="#26583e" />
            <rect y="470" width="1200" height="160" fill="#ceb87a" />
            <rect y="492" width="1200" height="3" fill="#ac9458" />
            <rect y="520" width="1200" height="5" fill="#ac9458" />
          </svg>
          <div style={{ display: "flex", flexDirection: "column", padding: "38px 52px", color: "#fff" }}>
            <div style={{ fontSize: title.length > 20 ? 58 : 76, lineHeight: 1.15, letterSpacing: -1 }}>{title}</div>
            <div style={{ fontSize: 33, marginTop: 14, letterSpacing: 0 }}>{sub}</div>
          </div>
          <div style={{ position: "absolute", left: 52, bottom: 24, fontSize: 25, color: "#14202b", display: "flex" }}>창밖, 추천 데이터 출처: GenRank.com</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "P", data: ko, weight: 400 }, { name: "L", data: la, weight: 400 }] },
  );
}
