import type { Shape } from "../lib/shape";

/** 그 산이 창에서 보이는 모양. 지형 자료에서 오려 낸 실제 능선이고, 빨간 점이 정상이다. */
export default function Outline({ shape, height }: { shape: Shape; height?: number }) {
  const [near, mid, far] = shape.ridges;
  return (
    <svg className="outline" style={height ? { height } : undefined} viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={far} className="far" />
      <path d={mid} className="mid" />
      <path d={near} className="near" />
      <path d={`M${shape.top[0]} ${shape.top[1] - 3}l-7 -13h14z`} className="peak" />
    </svg>
  );
}
