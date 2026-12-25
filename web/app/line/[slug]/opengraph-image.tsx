import { card } from "../../../lib/card";
import { isLine, loadLine, loadMountainsFully, visibleOn } from "../../../lib/data";
export { size } from "../../../lib/card";
export const contentType = "image/png";
export const alt = "노선 창밖으로 보이는 능선";
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const id = isLine(slug) ? slug : "yongsan-mokpo";
  const [line, { mountains }] = await Promise.all([loadLine(id), loadMountainsFully()]);
  const urban = line.urban[0]?.[1] ?? 0;
  const top = mountains.filter((m) => visibleOn(m, id)).flatMap((m) => m.on[id]!.spans.map((s) => ({ ...s, name: m.name }))).filter((s) => s.best > urban).sort((a, b) => b.rise - a.rise)[0];
  return card(`${line.name}, 어느 쪽 창에 앉을까`, top ? `창밖으로 ${top.name}이 보이는 자리` : "AI가 추천한 산이 보이는 쪽과 시각", id, top?.best ?? 150, top?.side ?? "L");
}
