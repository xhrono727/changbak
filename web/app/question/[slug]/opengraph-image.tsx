import { card } from "../../../lib/card";
import { answered, isVisible, loadMountainsFully } from "../../../lib/data";
import { loadQuestions } from "../../../lib/genrank";
export { size } from "../../../lib/card";
export const contentType = "image/png";
export const alt = "AI에게 물은 질문과, 답에 나온 산 가운데 기차에서 보이는 산의 수";
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await loadMountainsFully();
  const q = res.ok ? (await loadQuestions(res.week, 8000)).find((x) => x.slug === slug) : undefined;
  const all = q ? answered(q, res.mountains) : [];
  return card(q?.text ?? "AI가 답한 산, 기차에서 보일까", q ? `AI가 답한 산 ${all.length}곳 중 ${all.filter((a) => isVisible(a.m)).length}곳이 창밖으로 보입니다` : "보이는 산과 앞산에 가리는 산을 나눴습니다", "seoul-busan", 320.2, "L");
}
