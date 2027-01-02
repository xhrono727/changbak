import type { Mountain } from "../lib/data";

/** GenRank.com 원문으로 가는 순위. 분야가 산이 아니면 분야를 함께 적는다. */
export default function Rank({ m }: { m: Mountain }) {
  const { url, rank, category, categoryName } = m.genrank;
  return <a className="rank" href={url} title={`GenRank.com ${categoryName} ${rank}위`}><small>GenRank</small> {category === "places-travel-mountains" ? "" : `${categoryName} `}{rank}위</a>;
}
