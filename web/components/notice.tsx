"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const WHY = {
  key: "GenRank.com 접속 키가 없거나 맞지 않아 추천 목록을 읽지 못했습니다.",
  limit: "GenRank.com에서 오늘 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 열어 주세요.",
  down: "GenRank.com이 지금 답하지 않습니다. 잠시 뒤 새로 고쳐 주세요.",
};
const TRIES = 3;

export default function Notice({ reason }: { reason: keyof typeof WHY | "slow" }) {
  const router = useRouter();
  const [tried, setTried] = useState(0);
  const waiting = reason === "slow" && tried < TRIES;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => {
      router.refresh();
      setTried((n) => n + 1);
    }, 4000);
    return () => clearTimeout(t);
  }, [waiting, tried, router]);

  const text = reason !== "slow" ? WHY[reason] : waiting ? "GenRank.com 응답이 늦어 추천 목록을 기다리고 있습니다. 받는 대로 산 이름을 채웁니다." : "GenRank.com 응답이 계속 늦습니다. 잠시 뒤 다시 받아 주세요.";
  return (
    <div className="notice" role={reason === "slow" ? "status" : "alert"}>
      <p>{text} 그동안 창에는 지도에 있는 봉우리 이름만 나옵니다.</p>
      {reason === "slow" && !waiting && <button onClick={() => setTried(0)}>다시 받기</button>}
    </div>
  );
}
