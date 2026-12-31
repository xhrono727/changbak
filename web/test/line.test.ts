import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { clock, kmAt, locate, minuteAt, parseClock, seenMinutes, sights, type Line, type Trip } from "../lib/line.ts";
import { findPlace } from "../lib/match.ts";

const line: Line = JSON.parse(readFileSync(new URL("../public/lines/yongsan-mokpo.json", import.meta.url), "utf8"));
const st = (s: string) => line.stations.find((x) => x.slug === s)!;
const down: Trip = { from: st("yongsan"), to: st("mokpo"), dep: 540, arr: 690 };
const up: Trip = { from: st("mokpo"), to: st("yongsan"), dep: 540, arr: 690 };

test("출발역과 도착역은 표에 적힌 시각과 같다", () => {
  for (const t of [down, up]) {
    assert.equal(Math.round(minuteAt(line, t, t.from.km)), 540);
    assert.equal(Math.round(minuteAt(line, t, t.to.km)), 690);
  }
});

test("시각과 지점은 서로 되돌릴 수 있다", () => {
  for (const t of [down, up]) for (const km of [20, 160, 300]) assert.ok(Math.abs(kmAt(line, t, minuteAt(line, t, km)) - km) < 0.05);
});

test("상행은 하행과 창 방향이 반대다", () => {
  const side = (t: Trip) => sights(line.peaks, line, t).find((s) => s.name === "무등산(천왕봉)")!.side;
  assert.equal(side(down), "L");
  assert.equal(side(up), "R");
});

test("산이 보이는 시간은 겹치는 구간을 한 번만 세고, 상행은 반대쪽과 같다", () => {
  const one = line.peaks.find((p) => p[0] === "무등산(천왕봉)")!;
  const a = seenMinutes([one], line, down, "L");
  assert.ok(a > 0 && a < down.arr - down.dep);
  assert.equal(seenMinutes([one, one], line, down, "L"), a);
  assert.ok(Math.abs(seenMinutes([one], line, up, "R") - a) < 0.01);
});

test("구간 밖의 산은 나오지 않는다", () => {
  const t: Trip = { from: st("yongsan"), to: st("osong"), dep: 540, arr: 590 };
  assert.ok(!sights(line.peaks, line, t).some((s) => s.name === "무등산(천왕봉)"));
});

test("역 좌표는 선로 위에서 찾힌다", () => {
  const p = locate(line, 35.1377, 126.7908);
  assert.ok(p.off < 0.3 && Math.abs(p.km - st("gwangju-songjeong").km) < 1);
});

test("시각 입력을 읽고 자정을 넘긴다", () => {
  assert.equal(parseClock("09:05"), 545);
  assert.equal(parseClock("25:00"), null);
  assert.equal(clock(1445), "00:05");
});

const gaz = JSON.parse(readFileSync(new URL("../data/gazetteer.json", import.meta.url), "utf8"));

test("산 이름을 널리 알려진 봉우리에 맞춘다", () => {
  assert.equal(findPlace("덕유산국립공원", gaz)?.place.elev, 1614);
  assert.equal(findPlace("마니산", gaz)?.place.elev, 469);
  assert.equal(findPlace("속리산", gaz)?.place.elev, 1058);
  assert.equal(findPlace("백암산 (전남 장성)", gaz)?.place.elev, 741);
});

test("도시, 둘레길, 숲은 산으로 치지 않는다", () => {
  for (const n of ["부산", "북한산 둘레길", "서울숲", "constructor", "장태산"]) assert.equal(findPlace(n, gaz), null);
});
