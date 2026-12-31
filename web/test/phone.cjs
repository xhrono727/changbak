/**
 * 휴대폰 화면을 재는 검사. 서버를 띄운 뒤 실행한다.
 *   npm run build && npm start
 *   npm install --no-save playwright && npx playwright install chromium
 *   node test/phone.cjs http://localhost:3000
 * 넘치거나 잘린 곳, 기준보다 작은 글자나 버튼, 다시 열어도 남지 않는 기차가 있으면 실패로 끝난다.
 */
const { chromium } = require("playwright");

const base = process.argv[2] ?? "http://localhost:3000";
const sizes = [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [768, 1024], [1440, 900]];
const pages = ["/", "/line/seoul-busan", "/line/seoul-busan?from=gyeongju&to=ulsan", "/line/yongsan-mokpo/yongsan/gwangju-songjeong", "/question/mountain-trails-beginners-ko", "/mountain", `/mountain/${encodeURIComponent("덕유산")}`, "/how"];

const measure = () => {
  const shown = (e) => e.getBoundingClientRect().width > 0;
  const all = (s) => [...document.querySelectorAll(s)].filter(shown);
  const bottom = (s) => Math.round(document.querySelector(s)?.getBoundingClientRect().bottom ?? 0);
  const size = (e) => parseFloat(getComputedStyle(e).fontSize);
  const texts = all("body *").filter((e) => !e.closest("svg") && e.tagName !== "OPTION" && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  const fields = all("select, input:not([type=range])");
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    cut: fields.filter((e) => e.scrollWidth > e.clientWidth + 1).length,
    tap: Math.min(...all("button, select, input:not([type=range]), header nav a").map((e) => Math.round(e.getBoundingClientRect().height))),
    text: Math.min(...texts.map(size)),
    field: fields.length ? Math.min(...fields.map(size)) : Infinity,
    answer: bottom(".answer h2"),
    window: bottom(".window canvas"),
    ticket: bottom(".ticket .leg input"),
  };
};

// 창이 그려지면 버튼도 눌린다
const ready = (page) => page.waitForFunction(() => !document.querySelector(".window canvas") || document.querySelector(".window canvas").width !== 300);

(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const bad = [];
  const rows = await Promise.all(sizes.map(async ([width, height]) => {
    const context = await browser.newContext({ viewport: { width, height }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
    const page = await context.newPage();
    page.on("pageerror", (e) => bad.push(`${width} ${e.message}`));
    const got = [];
    for (const path of pages) {
      await page.goto(base + path, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const check = async (where) => {
        const m = await page.evaluate(measure);
        got.push(m);
        if (m.over > 0 || m.cut || m.tap < 40 || m.text < 13 || m.field < 16) bad.push(`${width} ${where} ${JSON.stringify(m)}`);
      };
      await check(path);
      // 탭이 있으면 하나씩 열어 같은 것을 잰다
      for (const tab of (await page.getByRole("tab").all()).slice(1)) {
        await ready(page);
        await tab.click();
        await check(`${path} ${await tab.innerText()}`);
      }
    }
    await page.goto(base);
    await ready(page);
    await page.getByRole("button", { name: "이 기차 담아 두기" }).click();
    await page.goto(`${base}/line/seoul-busan`);
    const kept = await page.locator(".saved li").count();
    if (kept !== 1) bad.push(`${width} 담아 둔 기차가 남지 않음`);
    await context.close();
    const min = (k) => Math.min(...got.map((m) => m[k]));
    const max = (k) => Math.max(...got.map((m) => m[k]));
    return `| ${width}×${height} | ${max("over")}px | ${max("cut")}곳 | ${got[0].answer}px | ${got[0].window}px | ${got[0].ticket}px | ${min("tap")}px | ${min("text")}px | ${min("field")}px | ${kept ? "남음" : "없음"} |`;
  }));
  await browser.close();
  console.log("| 화면 | 가로 넘침 | 잘린 칸 | 앉을 쪽 아래 끝 | 열차 창 아래 끝 | 기차표 시각 아래 끝 | 가장 낮은 버튼 | 가장 작은 글자 | 입력 글자 | 다시 열었을 때 담아 둔 기차 |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  console.log(rows.join("\n"));
  if (bad.length) {
    console.error(bad.join("\n"));
    process.exitCode = 1;
  }
})();
