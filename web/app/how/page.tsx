import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "계산한 방법",
  description: "기차 창밖으로 산 정상이 보이는지 선로, 터널, 지형 자료로 계산한 방법과 맞지 않을 수 있는 경우를 적었습니다.",
  alternates: { canonical: "/how" },
};

export default function Page() {
  return (
    <div className="page">
      <h1>계산한 방법</h1>
      <p>선로를 100m마다 끊고, 앉은 사람의 눈높이에서 산 정상까지 직선을 그어 봅니다. 중간에 그 선보다 높은 땅이 있으면 안 보이는 것으로 칩니다.</p>
      <p>40km쯤 되면 지구가 둥근 것도 무시할 수 없습니다. 빛이 공기에서 휘는 것과 함께 계산에 넣었습니다.</p>
      <h2>셈에서 뺀 것</h2>
      <ul className="points">
        <li>터널 안</li>
        <li>40km보다 먼 산</li>
        <li>창에서 앞뒤로 50도 넘게 벗어난 산</li>
        <li>500m도 못 가서 사라지는 산</li>
        <li>지도에는 있지만 아직 열차가 다니지 않는 선로</li>
      </ul>
      <h2>틀릴 수 있는 곳</h2>
      <ul className="points">
        <li>방음벽과 건물, 나무는 지형 자료에 없습니다.</li>
        <li>땅을 깎아 만든 좁은 구간이나 높은 다리도 다 나오지는 않습니다.</li>
        <li>안개나 미세먼지가 심한 날에는 덜 보입니다.</li>
        <li>서는 역이 많으면 시각이 몇 분씩 어긋납니다.</li>
      </ul>
      <p>시각은 표에 적힌 출발과 도착 사이를 구간별 속도로 나눈 값입니다. 기차 안에서 "지금 타고 있어요"를 누르면 휴대폰 위치로 다시 맞춥니다.</p>
      <p>실제 열차에 타서 맞춰 보는 일은 아직 못 했습니다.</p>
      <h2>산 고르기</h2>
      <p>어떤 산을 찾을지는 <a href="https://www.genrank.com/data/api">GenRank.com API</a>에서 받아 옵니다. AI가 답변에서 꼽은 산의 순위이고, 매주 새로 바뀝니다.</p>
      <p>이름이 같은 산이 여럿이면 널리 알려진 쪽을 골랐습니다. 둘레길이나 코스는 정상이 없어서 넣지 못했습니다.</p>
    </div>
  );
}
