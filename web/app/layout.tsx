import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import Link from "next/link";

// 꾸밈 규칙은 첫 HTML의 <style>에 넣는다. 열차 안처럼 통신이 느려도 꾸밈 파일을 기다리지 않고 바로 그린다.
const css = ["globals.css", "phone.css"].map((f) => readFileSync(join(process.cwd(), "app", f), "utf8")).join("\n");

// 첫 화면의 제목과 설명. 다른 주소는 app 아래 각 page.tsx의 generateMetadata가 산, 구간, 질문에 맞춰 따로 만들고,
// 공유 그림(og:image)은 같은 폴더의 opengraph-image.tsx가 그린다.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")),
  title: { default: "창밖: 이 기차, 어느 쪽 창에 앉을까", template: "%s | 창밖" },
  description: "AI가 추천한 산이 기차 왼쪽 창으로 보이는지 오른쪽 창으로 보이는지, 몇 시 몇 분에 지나가는지 알려 줍니다. 용산~목포, 서울~부산 고속열차.",
  openGraph: { siteName: "창밖", locale: "ko_KR", type: "website" },
};
export const viewport: Viewport = { themeColor: "#e6e9eb" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <style href="changbak" precedence="default">{css}</style>
        <noscript><style>{"[role=tabpanel][hidden]{display:block}"}</style></noscript>
        <header>
          <Link href="/" className="mark">창밖</Link>
          <nav>
            <Link href="/mountain">산 목록</Link>
            <Link href="/how">계산한 방법</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>
          <p>추천 데이터 출처: <a href="https://www.genrank.com">GenRank.com</a>. 순위는 AI 답변을 기준으로 매긴 것이라, 산이 좋고 나쁜 차례와는 다릅니다.</p>
          <p>선로와 봉우리: Overture Maps Foundation, © OpenStreetMap contributors. 지형: Mapzen Terrain Tiles(SRTM 등).</p>
        </footer>
        {/* 글꼴은 맨 뒤에서 받는다. 통신이 느리면 휴대폰 글꼴로 먼저 보이고, 받는 대로 바뀐다. */}
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </body>
    </html>
  );
}
