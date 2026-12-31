// 도현과 Pretendard의 나눠 받는 글꼴을 public/fonts로 옮긴다. 화면에 나온 글자가 든 조각만 내려받게 된다.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const from = new URL("../node_modules/pretendard/dist/web/variable/", import.meta.url);
const to = new URL("../public/fonts/", import.meta.url);
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(new URL("woff2-dynamic-subset/", from), new URL("woff2-dynamic-subset/", to), { recursive: true });
const css = readFileSync(new URL("pretendardvariable-dynamic-subset.css", from), "utf8");
const sign = new URL("../node_modules/@fontsource/do-hyeon/", import.meta.url);
cpSync(new URL("files/", sign), new URL("files/", to), { recursive: true, filter: (f) => !f.endsWith(".woff") });
writeFileSync(new URL("fonts.css", to), (readFileSync(new URL("index.css", sign), "utf8") + css).replace(/\s*\n\s*/g, ""));
