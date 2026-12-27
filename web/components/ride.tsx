"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  clock, direction, duration, kmAt, locate, minuteAt, parseClock, sights, tunnelAt, typicalMinutes,
  type Line, type Peak, type Side, type Sight, type Trip,
} from "../lib/line";
import { drop, isSaved, keep, useSaved, type SavedTrip } from "./saved";
import { isLight, sun } from "../lib/sun";
import { draw } from "./scene";

export type PickInfo = { url: string; rank: number; categoryName: string };
type Props = {
  line: Line;
  picks: Peak[];
  info: Record<string, PickInfo>;
  week: string | null;
  /** 제목에 역 이름을 넣는다 (구간마다 따로 열리는 주소) */
  named: boolean;
  children: React.ReactNode;
  start: { from: string; to: string; dep: string; arr: string; date: string; side: Side | null };
};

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

export default function Ride({ line, picks, info, week, named, children, start }: Props) {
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
  const hero = (side: Side) => lit.filter((s) => s.side === side).sort((a, b) => +a.urban - +b.urban || b.rise - a.rise)[0];

  // 답 옆에 이름을 적을 산: 앉을 쪽에서 가장 크게 보이는 셋
  const best = lit.filter((s, i) => s.side === better && !s.urban && info[s.name] && lit.findIndex((x) => x.name === s.name && x.side === s.side) === i).sort((a, b) => b.rise - a.rise).slice(0, 3);

  const [side, setSide] = useState<Side>(start.side ?? better);
  const [minute, setMinute] = useState(() => {
    const h = hero(start.side ?? better);
    return h ? (h.start + h.end) / 2 : trip.dep + 20;
  });
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState<"off" | "wait" | "gps" | "clock">("off");
  const [say, setSay] = useState("");
  const [sky, setSky] = useState<Uint8Array | null>(null);
  const [skyFail, setSkyFail] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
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
    } else setMinute(trip.dep + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip]);

  // 주소에 여정을 담아 그대로 보낼 수 있게 한다
  const query = new URLSearchParams({ from, to, dep, arr, date, side }).toString();
  useEffect(() => {
    if (!first.current) window.history.replaceState(null, "", `/line/${line.slug}${named ? `/${from}/${to}` : ""}?${query}`);
  }, [query]);

  const nowSeen = all.filter((s) => s.side === side && m >= s.start && m <= s.end);

  pace.current = nowSeen.length ? SLOW : SKIM;

  // 그리기. 그릴 값은 ref에 두고, 움직이는 고리는 언제나 하나만 돈다.
  const paint = () => {
    if (canvas.current)
      draw(canvas.current, { line, sky, trip, km, side, minute: m, sun: day, picks, motion: motion.current, pan: pan.current, focus: nowSeen[0]?.name ?? "", font: getComputedStyle(document.body).getPropertyValue("--serif") || "serif" });
  };
  const latest = useRef(paint);
  useEffect(() => {
    latest.current = paint;
    paint();
  });
  useEffect(() => {
    const again = () => latest.current();
    document.fonts?.ready.then(again);
    addEventListener("resize", again);
    return () => removeEventListener("resize", again);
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
          setSay("위치 신호가 끊겨 다시 찾고 있습니다. 마지막으로 잡은 자리를 보여 드립니다.");
          return;
        }
        setLive("off");
        setSay(`${why} 지금은 표에 적힌 ${clock(trip.dep)}–${clock(trip.arr)} 사이가 아니라서 위치를 짐작할 수도 없습니다. 출발한 뒤 다시 눌러 주세요.`);
        return;
      }
      setLive("clock");
      setSay(`${why} 표에 적힌 시각으로 짐작한 자리입니다.`);
      setMinute(now);
    };
    const watch = navigator.geolocation?.watchPosition(
      (p) => {
        const hit = locate(line, p.coords.latitude, p.coords.longitude);
        if (hit.off > 1.5) return byClock(`선로에서 ${Math.round(hit.off)}km 떨어져 있습니다.`);
        gpsAt = Date.now();
        setLive("gps");
        setSay("휴대폰 위치로 맞추고 있습니다.");
        setMinute(minuteAt(line, trip, hit.km));
      },
      () => {
        if (!gpsAt || Date.now() - gpsAt > 25000) byClock("휴대폰 위치를 읽지 못했습니다.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
    if (watch === undefined) byClock("이 브라우저는 위치를 알려 주지 않습니다.");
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
    setSay("위치를 찾는 중입니다.");
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  };

  const calendar = () => {
    const stamp = (min: number) => {
      const d = new Date(Date.parse(`${date}T00:00:00+09:00`) + Math.round(min * 60) * 1000);
      return d.toISOString().replace(/[-:]|\.\d+/g, "");
    };
    const body = lit
      .filter((s) => s.side === side)
      .map((s, i) => ["BEGIN:VEVENT", `UID:${date}-${i}-${trip.dep}@changbak`, `DTSTAMP:${stamp(0)}`, `DTSTART:${stamp(s.start)}`, `DTEND:${stamp(Math.max(s.end, s.start + 1))}`, `SUMMARY:${SIDE[side]}에 ${s.name}`, `DESCRIPTION:${trip.from.name}–${trip.to.name} 열차 창밖. 지형으로 계산한 시각입니다.`, "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1M", `DESCRIPTION:곧 ${s.name}`, "END:VALARM", "END:VEVENT"].join("\r\n"));
    const url = URL.createObjectURL(new Blob([["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//changbak//KO", ...body, "END:VCALENDAR"].join("\r\n")], { type: "text/calendar" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `창밖-${trip.from.name}-${trip.to.name}.ics` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSay(`${SIDE[side]}에서 보이는 ${body.length}번을 달력 파일로 받았습니다. 1분 전에 알림이 울립니다.`);
  };

  const share = async () => {
    const url = `${location.origin}/line/${line.slug}?${query}`;
    const names = [...new Set(lit.filter((s) => s.side === side).map((s) => s.name))].slice(0, 4).join(", ");
    const text = `${trip.from.name}→${trip.to.name} ${dep} 기차, ${SIDE[side]}에 앉으면 ${names}이 보여요.`;
    try {
      if (navigator.share) await navigator.share({ title: "창밖", text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setSay("일행에게 보낼 글과 주소를 복사했습니다.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setSay("복사하지 못했습니다. 주소창의 주소를 보내 주세요.");
    }
  };

  const mine: SavedTrip = { line: line.slug, query, from: trip.from.name, to: trip.to.name, date, dep, side: SIDE[side] };
  const kept = isSaved(useSaved(), mine);
  const toggleKeep = () => {
    if (kept) drop(mine);
    else if (!keep(mine)) setSay("이 브라우저에서는 기차를 담아 둘 수 없습니다. 달력에 담아 주세요.");
  };

  const jump = () => {
    const list = all.filter((s) => s.side === side);
    const s = list.find((x) => x.start > m + 0.2) ?? list[0];
    setLive("off");
    setMinute(Math.max(trip.dep, s.start - 0.1));
    setPlaying(true);
  };

  const go = (s: Sight) => {
    setLive("off");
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

  const headline = dark ? "해가 져서 창밖이 어둡습니다" : tunnel ? "터널 안입니다" : nowSeen.length ? `${nowSeen.map((s) => s.name).join(", ")}이 보입니다` : next ? `${duration(next.start - m)} 뒤 ${next.name}` : `${SIDE[side]}에 더 남은 산이 없습니다`;

  const city = `${line.stations[0].name}–${line.stations[1].name}`;
  const now = nowSeen[0] && info[nowSeen[0].name];
  const rows = (sd: Side, urban: boolean) =>
    all.filter((s) => s.side === sd && s.urban === urban).map((s) => (
                      <li key={s.name} data-night={!isLight(day, s.start) || undefined}>
                        <button onClick={() => go(s)} aria-label={`${clock(s.start)} ${s.name} 창밖 보기`}>
                          <time>{clock(s.start)}</time>
                          <b>{s.name}</b>
                          <span>{isLight(day, s.start) ? `${duration(s.end - s.start)}` : "어두움"}</span>
                        </button>
                        {info[s.name] && <a href={info[s.name].url} target="_blank" rel="noreferrer">GenRank.com {info[s.name].categoryName} {info[s.name].rank}위</a>}
                      </li>
                    ));

  return (
    <>
      <div className="intro">
        <h1>{named ? `${trip.from.name}에서 ${trip.to.name}까지, 어느 쪽 창에 앉을까` : "이 기차, 어느 쪽 창에 앉을까"}</h1>
        <p>AI가 추천한 산이 어느 창으로 몇 시 몇 분에 보이는지 알려 드립니다.</p>
      </div>
      {children}
      <form className="ticket" onSubmit={(e) => e.preventDefault()} aria-label="기차표">
        <label>
          <span>출발역</span>
          <select value={from} onChange={(e) => change(e.target.value, e.target.value === to ? from : to, dep)}>
            {line.stations.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </label>
        <label>
          <span>도착역</span>
          <select value={to} onChange={(e) => change(e.target.value === from ? to : from, e.target.value, dep)}>
            {line.stations.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </label>
        <label>
          <span>타는 날</span>
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <label>
          <span>출발 시각</span>
          <input type="time" value={dep} onChange={(e) => e.target.value && change(from, to, e.target.value, false)} />
        </label>
        <label>
          <span>도착 시각</span>
          <input type="time" value={arr} onChange={(e) => { if (e.target.value) { setArr(e.target.value); setArrTyped(true); } }} />
        </label>
      </form>
      <div className="answer" aria-live="polite">
        <h2>
          {!week ? "추천 목록을 받으면 앉을 쪽을 알려 드립니다" : !all.length ? "이 구간에서는 AI가 추천한 산이 보이지 않습니다" : !lit.length ? "해가 진 뒤라 두 창 모두 어둡습니다" : nL + nR === 0 ? "산은 있지만 건물에 가릴 수 있습니다" : nL === nR ? `양쪽 모두 ${nL}곳, 마음에 드는 산 쪽으로` : `${SIDE[better]}에 앉으세요`}
        </h2>
        {lit.length > 0 && <p>AI 추천 산이 왼쪽 창 {nL}곳, 오른쪽 창 {nR}곳</p>}
        {best.length > 0 && (
          <p className="best">
            {best.map((s) => (
              <a key={s.name} href={info[s.name].url} target="_blank" rel="noreferrer">{s.name} {info[s.name].rank}위</a>
            ))}
          </p>
        )}
        {week && <p className="from">{best.length > 0 && "산을 누르면 원문. "}출처: <a href="https://www.genrank.com/ko-kr/c/places-travel-mountains" target="_blank" rel="noreferrer">GenRank.com</a>, {week}</p>}
        <div className="keep">
          <button onClick={toggleKeep} aria-pressed={kept}>{kept ? "담아 둠" : "이 기차 담아 두기"}</button>
          <span>{kept ? "맨 위에 있습니다. 다시 누르면 지웁니다." : "이 휴대폰에 남아, 다시 열면 맨 위에 나옵니다."}</span>
        </div>
      </div>

      <figure className="window">
        <canvas ref={canvas} role="img" aria-label={`${clock(m)} ${SIDE[side]} 풍경. ${headline}`} />
        {skyFail && (
          <div className="overlay">
            <p>능선 자료를 받지 못했습니다. 아래 시각표는 그대로 쓸 수 있습니다.</p>
            <button onClick={loadSky}>다시 받기</button>
          </div>
        )}
        {!sky && !skyFail && <p className="overlay">능선을 그리는 중</p>}
        <figcaption>
          <strong>{headline}</strong>
          <span>{clock(m)} · {lastSt ? `${lastSt.name}에서 ${Math.abs(km - lastSt.km).toFixed(0)}km` : `${km.toFixed(0)}km`} · 높이는 늘려 그림</span>
          {now && !tunnel && !dark && <a href={now.url} target="_blank" rel="noreferrer">{nowSeen[0].name}: GenRank.com {now.categoryName} {now.rank}위{week && `, ${week}`}</a>}
        </figcaption>
      </figure>

      {!arrTyped && <p className="hint">도착 시각은 어림값입니다. 표에 적힌 시각으로 바꾸면 산이 보이는 때가 더 잘 맞습니다.</p>}

      <div className="strip">
        <div className="sides" role="group" aria-label="창 방향">
          {(["L", "R"] as Side[]).map((s) => (
            <button key={s} aria-pressed={side === s} onClick={() => setSide(s)}>{SIDE[s]}</button>
          ))}
        </div>
        <div className="rail">
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            {all.map((s, i) => (
              <rect key={i} x={pct(s.start)} width={Math.max(0.35, pct(s.end) - pct(s.start))} y={s.side === "L" ? 5 : 24} height={11} className={isLight(day, s.start) ? (s.side === side ? "on" : "off") : "night"} />
            ))}
            <rect x="0" y="18.5" width="100" height="3" className="track" />
            {line.tunnels.map(([a, b], i) => {
              const [x, y] = inTrip(a, b);
              if (y <= x) return null;
              const [p, q] = [pct(minuteAt(line, trip, x)), pct(minuteAt(line, trip, y))].sort((n, o) => n - o);
              return <rect key={i} x={p} width={q - p} y="18.5" height="3" className="tunnel" />;
            })}
            <rect x={pct(m) - 0.15} y="0" width="0.3" height="40" className="head" />
          </svg>
          <input type="range" min={trip.dep} max={trip.arr} step={0.05} value={m} aria-label="여정 가운데 지점" aria-valuetext={`${clock(m)}, ${headline}`}
            onChange={(e) => { setLive("off"); setPlaying(false); setMinute(+e.target.value); }} />
          <ol>
            {line.stations.filter((s) => inTrip(s.km, s.km)[0] === s.km && inTrip(s.km, s.km)[1] === s.km).map((s) => {
              const p = pct(minuteAt(line, trip, s.km));
              return <li key={s.slug} data-end={s.slug === from || s.slug === to || undefined} style={{ left: `${p}%`, transform: `translateX(${p > 95 ? -100 : p < 5 ? 0 : -50}%)` }}>{s.name}</li>;
            })}
          </ol>
        </div>
        <div className="play">
          <button onClick={() => { setLive("off"); setPlaying(!playing); }}>{playing ? "멈추기" : "달려 보기"}</button>
          <button onClick={jump} disabled={!all.some((s) => s.side === side)}>다음 산으로</button>
          <button className="main" aria-pressed={liveOn} onClick={ride}>{liveOn ? "그만 알리기" : "지금 타고 있어요"}</button>
        </div>
        <p className="say" role="status">{say}</p>
      </div>

      <section className="verdict" aria-label="보이는 산과 시각">
        {all.length > 0 && <h2>보이는 산과 시각</h2>}
        {lit.length > 0 && <p>맑은 날 지형만 놓고 계산했습니다. 건물이 많은 {city} 사이는 따로 적었습니다.</p>}
        {week && all.length === 0 && (
          <div className="empty" role="status">
            <h2>{trip.from.name}–{trip.to.name}에서는 보이는 산이 0곳입니다</h2>
            <p>AI가 추천한 산을 모두 맞춰 봤지만, 이 구간의 선로에서 정상까지 트인 곳이 없었습니다. 창에는 지나가는 다른 봉우리 이름이 그대로 나옵니다.</p>
            <a className="go" href={`/line/${line.slug}`}>{line.stations[0].name}–{line.stations[line.stations.length - 1].name} 전체로 보기</a>
          </div>
        )}
        {all.length > 0 && (
          <>
            <div className="table">
              {(["L", "R"] as Side[]).map((sd) => (
                <div key={sd} data-on={sd === side || undefined}>
                  <h3>{SIDE[sd]}</h3>
                  <ul>
                    {rows(sd, false)}
                    {!all.some((s) => s.side === sd && !s.urban) && <li className="none">{city} 말고는 보이는 산이 없습니다</li>}
                  </ul>
                  {all.some((s) => s.side === sd && s.urban) && (
                    <details open={nL + nR === 0}>
                      <summary>건물이 많은 {city} 사이 {all.filter((s) => s.side === sd && s.urban).length}곳</summary>
                      <ul>{rows(sd, true)}</ul>
                    </details>
                  )}
                </div>
              ))}
            </div>
            <div className="do">
              <button className="main" onClick={calendar} disabled={!lit.some((s) => s.side === side)}>{SIDE[side]} 시각을 달력에 담기</button>
              <button onClick={share}>일행에게 보내기</button>
              <a href="https://www.letskorail.com" target="_blank" rel="noreferrer">코레일에서 좌석 고르기</a>
            </div>
          </>
        )}
        {week && <p className="src">출처: <a href="https://www.genrank.com/ko-kr/c/places-travel-mountains" target="_blank" rel="noreferrer">GenRank.com 산 및 등산로</a>, {week} 측정. AI 답변에 나온 순위이며 산의 좋고 나쁨이 아닙니다.</p>}
      </section>
    </>
  );
}
