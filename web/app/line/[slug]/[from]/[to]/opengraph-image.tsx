import { card } from "../../../../../lib/card";
import { isLine, loadLine, loadMountainsFully, seat, seatAnswer } from "../../../../../lib/data";
export { size } from "../../../../../lib/card";
export const contentType = "image/png";
export const alt = "그 구간에서 앉을 쪽과 보이는 산의 수";
export default async function Image({ params }: { params: Promise<{ slug: string; from: string; to: string }> }) {
  const p = await params;
  const slug = isLine(p.slug) ? p.slug : "yongsan-mokpo";
  const [line, { mountains }] = await Promise.all([loadLine(slug), loadMountainsFully()]);
  const [a, b] = [p.from, p.to].map((s, i) => line.stations.find((x) => x.slug === s) ?? line.stations.at(-i)!);
  return card(`${a.name}에서 ${b.name}까지`, seatAnswer(seat(mountains, line, a, b)), slug, slug === "seoul-busan" ? 320.2 : 161.9, "L");
}
