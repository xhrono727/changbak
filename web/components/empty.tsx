import type { Line, Trip } from "../lib/line";

/** 고른 구간에 보이는 산이 하나도 없을 때. 탭을 넘기지 않아도 보이게 열차 창 바로 아래에 띄운다. */
export default function Empty({ line, trip }: { line: Line; trip: Trip }) {
  return (
    <div className="empty" role="status">
      <strong>{trip.from.name}~{trip.to.name}에서는 보이는 산이 0곳입니다</strong>
      <p>추천 목록에 있는 산은 여기서 다 가립니다. 지나가는 다른 봉우리 이름은 창에 나옵니다.</p>
      <a className="go" href={`/line/${line.slug}`}>{line.stations[0].name}~{line.stations.at(-1)!.name} 전체로 보기</a>
    </div>
  );
}
