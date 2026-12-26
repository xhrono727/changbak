import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import { Hahmlet, IBM_Plex_Sans_KR } from "next/font/google";
import Link from "next/link";

const serif = Hahmlet({ weight: ["400", "600"], preload: false, variable: "--serif" });
const sans = IBM_Plex_Sans_KR({ weight: ["400", "600"], preload: false, variable: "--sans" });

// 꾸밈 규칙은 첫 HTML의 <style>에 넣는다. 열차 안처럼 통신이 느려도 꾸밈 파일을 기다리지 않고 바로 그린다.
const css = ["globals.css", "phone.css"].map((f) => readFileSync(join(process.cwd(), "app", f), "utf8")).join("\n");

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")),
  title: { default: "창밖: 이 기차, 어느 쪽 창에 앉을까", template: "%s | 창밖" },
  description: "AI가 추천한 산이 기차 왼쪽 창으로 보일지 오른쪽 창으로 보일지, 몇 시 몇 분에 보일지 알려 드립니다. 용산–목포, 서울–부산 고속열차.",
  openGraph: { siteName: "창밖", locale: "ko_KR", type: "website" },
};
export const viewport: Viewport = { themeColor: "#ece9de" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <style href="changbak" precedence="default">{css}</style>
        <header>
          <Link href="/" className="mark">창밖</Link>
          <nav>
            <Link href="/mountain">산 목록</Link>
            <Link href="/how">계산한 방법</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          <p>추천 데이터 출처: <a href="https://www.genrank.com">GenRank.com</a></p>
          <p>선로와 봉우리: Overture Maps Foundation, © OpenStreetMap contributors. 지형: Mapzen Terrain Tiles(SRTM 등).</p>
        </footer>
      </body>
    </html>
  );
}
