import { card } from "../../../lib/card";
import { LINES, loadLine, loadMountainsFully, visibleOn } from "../../../lib/data";
export { size } from "../../../lib/card";
export const contentType = "image/png";
export const alt = "기차 창밖으로 산이 보이는지 알려 주는 그림";
export default async function Image({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name).normalize("NFC");
  const m = (await loadMountainsFully()).mountains.find((x) => x.name === name);
  const id = m && LINES.find((l) => visibleOn(m, l));
  if (!m || !id) return card(m ? `${name}, 기차에서 보일까` : "이 기차, 어느 쪽 창에 앉을까", m ? "지금 다루는 노선에서는 보이지 않습니다" : "AI가 추천한 산이 보이는 쪽과 시각", "yongsan-mokpo", 230, "L");
  const [line, s] = [await loadLine(id), [...m.on[id]!.spans].sort((a, b) => b.rise - a.rise)[0]];
  return card(`${name}, 기차에서 보일까`, `${line.stations.at(-1)!.name} 가는 길 ${s.side === "L" ? "왼쪽" : "오른쪽"} 창`, id, s.best, s.side);
}
