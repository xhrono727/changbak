"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page"><h1>화면을 못 띄웠어요</h1><p>잠시 뒤 다시 열어 주세요.</p><button onClick={reset}>다시 열기</button></div>;
}
