const WHY = {
  key: "GenRank.com 접속 키가 없거나 맞지 않아 추천 목록을 읽지 못했습니다.",
  limit: "GenRank.com에서 오늘 읽을 수 있는 횟수를 다 썼습니다. 내일 다시 열어 주세요.",
  down: "GenRank.com이 지금 답하지 않습니다. 잠시 뒤 새로 고쳐 주세요.",
};

export default function Notice({ reason }: { reason: keyof typeof WHY }) {
  return <p className="notice" role="alert">{WHY[reason]} 그동안 창에는 지도에 있는 봉우리 이름만 나옵니다.</p>;
}
