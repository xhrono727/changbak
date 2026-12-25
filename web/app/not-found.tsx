import Link from "next/link";
export default function NotFound() {
  return <div className="page"><h1>이번 주 추천 목록에 없는 산입니다</h1><p>이름을 다시 확인하거나 <Link href="/mountain">산 목록</Link>에서 골라 주세요.</p></div>;
}
