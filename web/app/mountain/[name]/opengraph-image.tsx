import { card } from "../../../lib/card";
import { isVisible, loadMountains } from "../../../lib/data";
export { size } from "../../../lib/card";
export const contentType = "image/png";
export const alt = "기차 창밖으로 산이 보이는지 알려 주는 그림";
export default async function Image({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name).normalize("NFC");
  const m = (await loadMountains()).mountains.find((x) => x.name === name);
  if (!m || !isVisible(m)) return card(m ? `${name}, 기차에서 보일까` : "이 기차, 어느 쪽 창에 앉을까", m ? "이 기차에서는 보이지 않습니다" : "용산–목포 고속열차", 230, "L");
  const s = [...m.peak!.spans].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  return card(`${name}, 기차에서 보일까`, `목포 가는 길 ${s.side === "L" ? "왼쪽" : "오른쪽"} 창`, s.best, s.side);
}
