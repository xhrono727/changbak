"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clock, direction, duration, kmAt, locate, minuteAt, parseClock, seenMinutes, sights, tunnelAt, typicalMinutes,
  type Line, type Peak, type Side, type Sight, type Trip,
} from "../lib/line";
import { drop, isSaved, keep, useSaved, type SavedTrip } from "./saved";
import { isLight, sun } from "../lib/sun";
import type { Shape } from "../lib/shape";
import Route from "./route";
import { draw } from "./scene";
import Board from "./board";
import Empty from "./empty";
import Tabs from "./tabs";

export type PickInfo = { url: string; rank: number; categoryName: string };
type Props = {
  line: Line;
  picks: Peak[];
  info: Record<string, PickInfo>;
  week: string | null;
  /** 제목에 역 이름을 넣는다 (구간마다 따로 열리는 주소) */
  named: boolean;
  /** 산마다의 실제 윤곽 */
  shapes: Record<string, Shape>;
  /** 노선 고르기 */
  lines: React.ReactNode;
  /** AI 추천 탭: 앞에 꼽은 산, 질문, 가까워도 안 보이는 산 */
  ai: React.ReactNode;
  /** 창 위에 놓을 것: 담아 둔 기차, 알림 */
  children: React.ReactNode;
  start: { from: string; to: string; dep: string; arr: string; date: string; side: Side | null };
};

const hours = (min: number) => (min < 60 ? `${min}분` : `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ""}`);
const SIDE = { L: "왼쪽 창", R: "오른쪽 창" } as const;
// 달려 보기에서 1초에 지나가는 분. 산이 보이면 실제의 세 배, 아니면 아홉 배로 달린다.
const SLOW = 0.05;
const SKIM = 0.15;
const kstMinute = () => {
  const d = new Date(Date.now() + 9 * 36e5);
  return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60;
};

function beep() {
  try {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 660;
    g.gain.setValueAtTime(0.15, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.7);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.7);
  } catch {
    // 소리를 낼 수 없는 브라우저에서는 화면과 진동으로만 알린다
  }
}

export default function Ride({ line, picks, info, week, named, shapes, lines, ai, children, start }: Props) {
  const [from, setFrom] = useState(start.from);
  const [to, setTo] = useState(start.to);
  const [dep, setDep] = useState(start.dep);
  const [arr, setArr] = useState(start.arr);
  const [date, setDate] = useState(start.date);
  const [arrTyped, setArrTyped] = useState(false);

  const st = (s: string) => line.stations.find((x) => x.slug === s)!;
  const trip: Trip = useMemo(() => {
    const [a, b] = [st(from), st(to)];
    const d = parseClock(dep) ?? 540;
    let e = parseClock(arr) ?? d + typicalMinutes(line, a, b);
    if (e <= d) e += 1440;
    return { from: a, to: b, dep: d, arr: e };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, dep, arr, line]);

  const change = (f: string, t: string, d: string, keepArr = false) => {
    setFrom(f);
    setTo(t);
    setDep(d);
    if (!keepArr) setArr(clock((parseClock(d) ?? 540) + typicalMinutes(line, st(f), st(t))));
  };

  const all = useMemo(() => sights(picks, line, trip), [picks, line, trip]);
  const day = useMemo(() => sun(date), [date]);
  const lit = all.filter((s) => isLight(day, s.start));
  const total = (side: Side) => new Set(lit.filter((s) => s.side === side && !s.urban).map((s) => s.name)).size;
  const [nL, nR] = [total("L"), total("R")];
  const better: Side = nR > nL ? "R" : "L";
  const gaze = useMemo(() => (["L", "R"] as Side[]).map((s) => seenMinutes(picks, line, trip, s)), [picks, line, trip]);
  const hero = (side: Side) => lit.filter((s) => s.side === side).sort((a, b) => +a.urban - +b.urban || b.rise - a.rise)[0];

  // 답 옆에 이름을 적을 산: 앉을 쪽에서 가장 크게 보이는 셋
  const best = lit.filter((s, i) => s.side === better && !s.urban && info[s.name] && lit.findIndex((x) => x.name === s.name && x.side === s.side) === i).sort((a, b) => b.rise - a.rise).slice(0, 3);

  // 보여 줄 산이 없으면 터널이 아닌 첫 자리
  const outdoors = () => {
    let at = trip.dep + 1;
    while (at < trip.arr - 1 && tunnelAt(line, kmAt(line, trip, at))) at += 0.5;
    return at;
  };

  const [side, setSide] = useState<Side>(start.side ?? better);
  const [minute, setMinute] = useState(() => {
    const h = hero(start.side ?? better);
    return h ? (h.start + h.end) / 2 : outdoors();
  });
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState<"off" | "wait" | "gps" | "clock">("off");
  const [say, setSay] = useState("");
  const [sent, setSent] = useState(""); // 달력, 보내기 버튼 바로 아래에 띄우는 말
  const [sky, setSky] = useState<Uint8Array | null>(null);
  const [skyFail, setSkyFail] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const motion = useRef(0);
  const pace = useRef(SKIM);
  const pan = useRef({ v: 0, ease: false });
  const told = useRef(new Set<string>());
  const m = Math.max(trip.dep, Math.min(trip.arr, minute));
  const km = kmAt(line, trip, m);

  const loadSky = useCallback(() => {
    setSkyFail(false);
    fetch(`/lines/${line.slug}.bin`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => setSky(new Uint8Array(b)))
      .catch(() => setSkyFail(true));
  }, [line.slug]);
  useEffect(loadSky, [loadSky]);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  // 여정이 바뀌면 그 여정에서 가장 크게 보이는 산으로 옮긴다
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    told.current.clear();
    if (live !== "off") return;
    const h = hero(side) ?? hero(side === "L" ? "R" : "L");
    if (h) {
      setSide(h.side);
      setMinute((h.start + h.end) / 2);
    } else setMinute(outdoors());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip]);

  // 주소에 여정을 담아 그대로 보낼 수 있게 한다
  const query = new URLSearchParams({ from, to, dep, arr, date, side }).toString();
  useEffect(() => {
    if (!first.current) window.history.replaceState(null, "", `/line/${line.slug}${named ? `/${from}/${to}` : ""}?${query}${location.hash}`);
  }, [query]);

  const nowSeen = all.filter((s) => s.side === side && m >= s.start && m <= s.end);

  pace.current = nowSeen.length ? SLOW : SKIM;

  // 그리기. 그릴 값은 ref에 두고, 움직이는 고리는 언제나 하나만 돈다.
  const paint = () => {
    if (!canvas.current) return;
    const box = answer.current;
    const words = box ? [...box.children].map((e): [number, number] => [box.offsetLeft + (e as HTMLElement).offsetWidth, box.offsetTop + (e as HTMLElement).offsetTop + (e as HTMLElement).offsetHeight]) : [];
    draw(canvas.current, { line, sky, trip, km, side, minute: m, sun: day, picks, motion: motion.current, pan: pan.current, focus: nowSeen[0]?.name ?? "", font: getComputedStyle(document.body).fontFamily, date, clear: words.at(-1)?.[1] ?? 0, words });
  };
  const latest = useRef(paint);
  useEffect(() => {
    latest.current = paint;
    paint();
  });
  useEffect(() => {
    const again = () => latest.current();
    document.fonts?.ready.then(again);
    document.fonts?.addEventListener("loadingdone", again);
    addEventListener("resize", again);
    return () => {
      document.fonts?.removeEventListener("loadingdone", again);
      removeEventListener("resize", again);
    };
  }, []);
  useEffect(() => {
    const riding = live === "gps" || live === "clock";
    pan.current.ease = playing;
    if (!playing && !riding) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      if (!still) motion.current += dt;
      if (playing) setMinute((v) => Math.min(trip.arr, v + dt * pace.current));
      latest.current();
      id = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(id);
  }, [playing, live, trip.arr]);
  useEffect(() => {
    if (playing && m >= trip.arr) setPlaying(false);
  }, [playing, m, trip.arr]);

  // 타는 중: 위치를 잡으면 선로 위 지점으로, 못 잡으면 표에 적힌 시각으로
  const liveOn = live !== "off";
  useEffect(() => {
    if (!liveOn) return;
    let gpsAt = 0;
    let lock: WakeLockSentinel | undefined;
    navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    const byClock = (why: string) => {
      const now = kstMinute();
      if (now < trip.dep || now > trip.arr) {
        // 터널에서는 위치가 자주 끊긴다. 한 번이라도 잡았으면 끄지 않고 기다린다.
        if (gpsAt) {
          setLive("wait");
          setSay("위치 신호가 끊겼습니다. 마지막 자리를 띄워 두고 다시 찾는 중이에요.");
          return;
        }
        setLive("off");
        setSay(`${why} 지금은 ${clock(trip.dep)}~${clock(trip.arr)} 기차가 달리는 시간이 아닙니다. 출발하고 나서 다시 눌러 주세요.`);
        return;
      }
      setLive("clock");
      setSay(`${why} 대신 표에 적힌 시각으로 짐작했습니다.`);
      setMinute(now);
    };
    const watch = navigator.geolocation?.watchPosition(
      (p) => {
        const hit = locate(line, p.coords.latitude, p.coords.longitude);
        if (hit.off > 1.5) return byClock(`선로에서 ${Math.round(hit.off)}km 떨어져 있습니다.`);
        gpsAt = Date.now();
        setLive("gps");
        setSay("휴대폰 위치로 맞추는 중이에요.");
        setMinute(minuteAt(line, trip, hit.km));
      },
      () => {
        if (!gpsAt || Date.now() - gpsAt > 25000) byClock("휴대폰 위치를 읽지 못했습니다.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
    if (watch === undefined) byClock("이 브라우저에서는 위치를 알 수 없습니다.");
    const tick = setInterval(() => {
      if (gpsAt && Date.now() - gpsAt > 25000) byClock("위치 신호가 끊겼습니다.");
      else if (!gpsAt) setMinute((v) => (v >= trip.dep && kstMinute() <= trip.arr && kstMinute() >= trip.dep ? kstMinute() : v));
    }, 2000);
    return () => {
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      clearInterval(tick);
      lock?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveOn, trip, line]);

  // 보이기 1분 전에 알린다
  const next = all.find((s) => s.end > m && s.side === side);
  useEffect(() => {
    if (live !== "gps" && live !== "clock") return;
    if (!next || next.start - m > 1 || told.current.has(next.name + next.start)) return;
    told.current.add(next.name + next.start);
    navigator.vibrate?.([200, 100, 200]);
    beep();
    if ("Notification" in window && Notification.permission === "granted")
      navigator.serviceWorker?.ready.then((r) => r.showNotification(`곧 ${SIDE[next.side]}에 ${next.name}`, { body: `${clock(next.start)}부터 ${duration(next.end - next.start)} 동안`, tag: "changbak" })).catch(() => {});
  }, [m, next, live]);

  const ride = () => {
    if (liveOn) {
      setLive("off");
      setSay("");
      return;
    }
    setPlaying(false);
    setLive("wait");
    setSay("위치를 찾는 중이에요.");
    canvas.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  };

  const calendar = () => {
    const stamp = (min: number) => {
      const d = new Date(Date.parse(`${date}T00:00:00+09:00`) + Math.round(min * 60) * 1000);
      return d.toISOString().replace(/[-:]|\.\d+/g, "");
    };
    const body = lit
      .filter((s) => s.side === side)
      .map((s, i) => ["BEGIN:VEVENT", `UID:${date}-${i}-${trip.dep}@changbak`, `DTSTAMP:${stamp(0)}`, `DTSTART:${stamp(s.start)}`, `DTEND:${stamp(Math.max(s.end, s.start + 1))}`, `SUMMARY:${SIDE[side]}에 ${s.name}`, `DESCRIPTION:${trip.from.name}~${trip.to.name} 열차 창밖. 지형으로 계산한 시각입니다.`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1M", `DESCRIPTION:곧 ${s.name}`, "END:VALARM", "END:VEVENT"].join("\r\n"));
    const url = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//changbak//KO", ...body, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `창밖-${trip.from.name}-${trip.to.name}.ics` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSent(`${SIDE[side]}에서 보이는 ${body.length}번을 달력 파일로 받았습니다. 1분 전에 알림이 울립니다.`);
  };

  const share = async () => {
    const url = `${location.origin}/line/${line.slug}?${query}`;
    const names = [...new Set(lit.filter((s) => s.side === side).map((s) => s.name))].slice(0, 4).join(", ");
    const text = `${trip.from.name}→${trip.to.name} ${dep} 기차, ${SIDE[side]}에 앉으면 ${names}이 보여요.`;
    try {
      if (navigator.share) await navigator.share({ title: "창밖", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setSent("보낼 글과 주소를 복사했습니다.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setSent("복사하지 못했습니다. 주소창의 주소를 보내 주세요.");
    }
  };

  const mine: SavedTrip = { line: line.slug, query, from: trip.from.name, to: trip.to.name, date, dep, side: SIDE[side] };
  const kept = isSaved(useSaved(), mine);
  const toggleKeep = () => {
    if (kept) drop(mine);
    else if (!keep(mine)) setSay("이 브라우저에는 담아 둘 수 없습니다. 달력에 담아 주세요.");
  };

  // 창을 직접 움직이면 위치 따라가기를 끝낸다
  const letGo = () => {
    if (liveOn) setSay("");
    setLive("off");
  };

  const jump = () => {
    const list = all.filter((s) => s.side === side);
    const s = list.find((x) => x.start > m + 0.2) ?? list[0];
    letGo();
    setMinute(Math.max(trip.dep, s.start - 0.1));
    setPlaying(true);
  };

  const go = (s: Sight) => {
    letGo();
    setPlaying(false);
    setSide(s.side);
    setMinute((s.start + s.end) / 2);
    canvas.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const tunnel = tunnelAt(line, km);
  const passed = [...line.stations].filter((s) => (s.km - km) * direction(trip) <= 0.3 && (s.km - trip.from.km) * direction(trip) >= 0);
  const lastSt = direction(trip) === 1 ? passed.at(-1) : passed[0];
  const pct = (min: number) => ((min - trip.dep) / (trip.arr - trip.dep)) * 100;
  const inTrip = (a: number, b: number) => [Math.max(a, Math.min(trip.from.km, trip.to.km)), Math.min(b, Math.max(trip.from.km, trip.to.km))] as const;
  const dark = !isLight(day, m);
  // 띠 아래 역 이름: 앞 이름이나 종점과 겹칠 만큼 가까운 역은 뺀다
  const names = line.stations.filter((s) => (s.km - trip.from.km) * (s.km - trip.to.km) <= 0).reduce((list: typeof line.stations, s) => {
    const at = (x: typeof s) => pct(minuteAt(line, trip, x.km));
    const end = s.slug === from || s.slug === to;
    const last = line.stations.find((x) => x.slug === (direction(trip) === 1 ? to : from))!;
    return end || (Math.abs(at(s) - at(list.at(-1)!)) > 9 && Math.abs(at(s) - at(last)) > 9) ? [...list, s] : list;
  }, []);

  const headline = dark ? "해가 져서 안 보입니다" : tunnel ? "터널 안" : nowSeen.length ? `${nowSeen.map((s) => s.name).join(", ")}이 보여요` : next ? `${duration(next.start - m)} 뒤 ${next.name}` : `${SIDE[side]}에는 이제 산이 없습니다`;

  const now = nowSeen[0] && info[nowSeen[0].name];
  const said = !week ? "추천 목록을 기다리는 중입니다" : !all.length ? "이 구간에는 보이는 산이 없습니다" : !lit.length ? "해가 져서 어느 쪽도 안 보입니다" : nL + nR === 0 ? "산은 있는데 건물에 가릴 수 있습니다" : nL === nR ? "어느 쪽이든 괜찮아요" : `${better === "L" ? "왼쪽" : "오른쪽"} 창가에 앉으세요`;
  return (
    <>
      <div className="car">
        <div className="intro">
          <h1>{named ? `${trip.from.name}에서 ${trip.to.name}까지, 어느 쪽 창에 앉을까` : "이 기차, 어느 쪽 창에 앉을까"}</h1>
          <p>AI가 추천한 산이 보이는 쪽과 시각을 알려 줍니다.</p>
        </div>
        {children}
        <figure className="window">
          <div className="pane">
            <canvas ref={canvas} role="img" aria-label={`${clock(m)} ${SIDE[side]} 풍경. ${headline}`} />
            <div className="answer" ref={answer} aria-live="polite">
              <h2 data-long={said.length > 14 || undefined}>{said}</h2>
              {nL + nR > 0 && <p>AI 추천 산이 왼쪽에 {nL}곳, 오른쪽에 {nR}곳</p>}
            </div>
            {skyFail && (
              <div className="overlay">
                <p>능선 그림을 받지 못했습니다. 아래 노선도는 그대로 쓸 수 있습니다.</p>
                <button onClick={loadSky}>다시 받기</button>
              </div>
            )}
            {!sky && !skyFail && <div className="overlay"><p>능선을 그리는 중</p></div>}
            <div className="glass">
              <div className="sides" role="group" aria-label="창 방향">
                {(["L", "R"] as Side[]).map((s) => (
                  <button key={s} aria-pressed={side === s} onClick={() => setSide(s)}>{SIDE[s]}</button>
                ))}
              </div>
              <button className="run" onClick={liveOn ? ride : () => setPlaying(!playing)}>{liveOn ? "그만 알리기" : playing ? "멈추기" : "달려 보기"}</button>
            </div>
          </div>
          <div className="rail">
            <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
              {all.map((s, i) => (
                <rect key={i} x={pct(s.start)} width={Math.max(0.6, pct(s.end) - pct(s.start))} y={s.side === "L" ? 3 : 26} height={11} className={isLight(day, s.start) ? (s.side === side ? "on" : "off") : "night"} />
              ))}
              <rect x="0" y="17.5" width="100" height="5" className="track" />
              {line.tunnels.map(([a, b], i) => {
                const [x, y] = inTrip(a, b);
                if (y <= x) return null;
                const [p, q] = [pct(minuteAt(line, trip, x)), pct(minuteAt(line, trip, y))].sort((n, o) => n - o);
                return <rect key={i} x={p} width={q - p} y="17.5" height="5" className="tunnel" />;
              })}
            </svg>
            <i className="head" style={{ left: `${pct(m)}%` }} />
            <input type="range" min={trip.dep} max={trip.arr} step={0.05} value={m} aria-label="여정 가운데 지점" aria-valuetext={`${clock(m)}, ${headline}`}
              onChange={(e) => { letGo(); setPlaying(false); setMinute(+e.target.value); }} />
            <ol>
              {names.map((s) => {
                const p = pct(minuteAt(line, trip, s.km));
                return <li key={s.slug} data-end={s.slug === from || s.slug === to || undefined} style={{ left: `${p}%`, transform: `translateX(${p > 95 ? -100 : p < 5 ? 0 : -50}%)` }}>{s.name}</li>;
              })}
            </ol>
          </div>
          <figcaption>
            {week && all.length === 0 && <Empty line={line} trip={trip} />}
            {all.length > 0 && <button onClick={jump} disabled={!all.some((s) => s.side === side)}>다음 산으로</button>}
            {(all.length > 0 || !week) && <strong>{headline}</strong>}
            <span>{clock(m)} {lastSt ? `${lastSt.name}에서 ${Math.abs(km - lastSt.km).toFixed(0)}km` : `${km.toFixed(0)}km`}{now && !tunnel && !dark && !best.some((s) => s.name === nowSeen[0].name) && <>, <a href={now.url} target="_blank" rel="noreferrer" title={`GenRank.com ${now.categoryName} ${now.rank}위`}>GenRank {now.rank}위</a></>}</span>
            {say && <p className="live" aria-hidden="true">{say}</p>}
            {week && best.length > 0 && (
              <p className="best">
                크게 보이는 산{" "}
                {best.map((s) => (
                  <a key={s.name} href={info[s.name].url} target="_blank" rel="noreferrer">{s.name} GenRank {info[s.name].rank}위</a>
                ))}
              </p>
            )}
            {week && <p className="from">순위 출처: <a href="https://www.genrank.com/ko-kr/c/places-travel-mountains" target="_blank" rel="noreferrer">GenRank.com 산 및 등산로</a>, {week}</p>}
          </figcaption>
        </figure>
      </div>

      <Tabs name="기차 정보" tabs={[{ id: "ticket", label: "기차표", node: (
      <div className="tray">
        <div className="in">
          <div className="paper">
            <form className="ticket" onSubmit={(e) => e.preventDefault()} aria-label="기차표">
              <div className="day">
                {lines}
                <input type="date" aria-label="타는 날" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
              </div>
              <div className="leg">
                <label>
                  <span>출발역</span>
                  <select value={from} onChange={(e) => change(e.target.value, e.target.value === to ? from : to, dep)}>
                    {line.stations.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                  </select>
                </label>
                <label>
                  <input type="time" aria-label="출발 시각" value={dep} onChange={(e) => e.target.value && change(from, to, e.target.value, false)} />
                </label>
              </div>
              <svg className="to" viewBox="0 0 28 28" aria-hidden="true"><path d="M8 4l14 10L8 24z" /></svg>
              <div className="leg">
                <label>
                  <span>도착역</span>
                  <select value={to} onChange={(e) => change(e.target.value === from ? to : from, e.target.value, dep)}>
                    {line.stations.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                  </select>
                </label>
                <label>
                  <input type="time" aria-label="도착 시각" value={arr} onChange={(e) => { if (e.target.value) { setArr(e.target.value); setArrTyped(true); } }} />
                </label>
              </div>
              <div className="stub">
                <button type="button" onClick={toggleKeep} aria-pressed={kept}>{kept ? "담아 둠" : "이 기차 담아 두기"}</button>
                <span>{kept ? "다시 누르면 지웁니다." : "다음에 열면 맨 위에 나옵니다."}</span>
              </div>
            </form>
            {!arrTyped && <p className="hint">도착 시각은 대략 넣어 둔 값입니다. 표를 보고 고쳐 주세요.</p>}
          </div>

          <div className="aboard">
            <h2>타고 있을 때</h2>
            <p role="status">{say || "휴대폰 위치를 따라가다가 산이 나오기 1분 전에 소리와 진동으로 알려 드립니다."}</p>
            <button className="main" aria-pressed={liveOn} onClick={ride}>{liveOn ? "그만 알리기" : "지금 타고 있어요"}</button>
          </div>
        </div>
      </div>
      ) }, { id: "mountains", label: "보이는 산", node: (
      <section className="verdict">
        {!week && <p className="in wait">추천 목록을 받으면 산과 시각이 여기에 나옵니다.</p>}
        {week && all.length === 0 && <p className="in wait">{trip.from.name}~{trip.to.name}에서는 보이는 산이 0곳이라 노선도에 놓을 산이 없습니다.</p>}
        {all.length > 0 && (
          <>
            <div className="in">
              <h2>{trip.from.name}에서 {trip.to.name}까지 보이는 산</h2>
              {lit.length === all.length && gaze[0] + gaze[1] > 0 && <p className="gaze">{hours(trip.arr - trip.dep)} 가운데 산이 보이는 시간은 왼쪽 창 {duration(gaze[0])}, 오른쪽 창 {duration(gaze[1])}입니다.</p>}
              <p>창에서 크게 보이는 산일수록 크게 그렸습니다. 산을 누르면 위쪽 창에서 볼 수 있어요.</p>
            </div>
            <div className="map">
              <p className="ends" aria-hidden="true"><b>왼쪽 창</b><b>오른쪽 창</b></p>
              <Route line={line} trip={trip} all={all} info={info} shapes={shapes} now={m} isLit={(x) => isLight(day, x)} go={go} />
            </div>
            <div className="in">
              <div className="do">
                <button className="main" onClick={calendar} disabled={!lit.some((s) => s.side === side)}>{SIDE[side]} 시각을 달력에 담기</button>
                <button onClick={share}>일행에게 보내기</button>
                <a href="https://www.letskorail.com" target="_blank" rel="noreferrer">코레일에서 좌석 고르기</a>
              </div>
              <p className="sent" role="status">{sent}</p>
            </div>
          </>
        )}
        {week && (
          <div className="src in">
            <p>능선은 실제 지형이고 높이만 늘려 그렸습니다. 창 아래쪽의 논과 집은 그냥 그림입니다.</p>
            <p>맑은 날을 기준으로 계산해서 날씨와 건물은 빠져 있습니다.</p>
            <p>산 목록과 순위 출처: <a href="https://www.genrank.com/ko-kr/c/places-travel-mountains" target="_blank" rel="noreferrer">GenRank.com 산 및 등산로</a>, {week}.</p>
          </div>
        )}
      </section>
      ) }, ...(week ? [
        { id: "seats", label: "역별 자리", node: <Board line={line} picks={picks} from={trip.from} to={trip.to} week={week} /> },
        { id: "ai", label: "AI 추천", node: ai },
      ] : [])]} />
    </>
  );
}
