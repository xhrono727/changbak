"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Failure } from "../lib/genrank";

const TRIES = 3;

export default function Notice({ reason, message }: Failure) {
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

  const text = reason === "slow" && !waiting ? "GenRank.com 응답이 계속 늦습니다. 조금 있다가 다시 받아 주세요." : message;
  return (
    <div className="notice" role={reason === "slow" ? "status" : "alert"}>
      <p>{text} 그동안 창에는 지도에 있는 봉우리 이름만 나옵니다.</p>
      {reason === "slow" && !waiting && <button onClick={() => setTried(0)}>다시 받기</button>}
    </div>
  );
}
