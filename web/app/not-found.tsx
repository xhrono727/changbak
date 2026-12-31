import Link from "next/link";
export default function NotFound() {
  return <div className="page"><h1>없는 주소거나, 이번 주 추천 목록에서 빠진 산입니다</h1><p><Link href="/">첫 화면</Link>에서 기차표를 넣거나 <Link href="/mountain">산 목록</Link>에서 골라 주세요.</p></div>;
}
