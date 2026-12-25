"use client";
import { useSyncExternalStore } from "react";

export type SavedTrip = { line: string; query: string; from: string; to: string; date: string; dep: string; side: string };
const KEY = "changbak-trips";
const listeners = new Set<() => void>();

const raw = () => {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
};
const parse = (s: string): SavedTrip[] => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const same = (a: SavedTrip, b: SavedTrip) => a.line === b.line && a.from === b.from && a.to === b.to && a.date === b.date && a.dep === b.dep;
const write = (list: SavedTrip[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  listeners.forEach((f) => f());
  return true;
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  addEventListener("storage", f);
  return () => {
    listeners.delete(f);
    removeEventListener("storage", f);
  };
};

export const useSaved = () => parse(useSyncExternalStore(subscribe, raw, () => "[]"));
export const isSaved = (list: SavedTrip[], t: SavedTrip) => list.some((x) => same(x, t));
/** 이 휴대폰에만 담는다. 가까운 날짜부터 여섯 편까지. */
export const keep = (t: SavedTrip) => write([t, ...parse(raw()).filter((x) => !same(x, t))].slice(0, 6).sort((a, b) => (a.date + a.dep).localeCompare(b.date + b.dep)));
export const drop = (t: SavedTrip) => write(parse(raw()).filter((x) => !same(x, t)));

const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const left = (date: string) => {
  const n = Math.round((Date.parse(date) - Date.parse(today())) / 864e5);
  return n > 0 ? `${n}일 남음` : n === 0 ? "오늘 타는 기차" : "다녀온 기차";
};

export default function Saved() {
  const list = useSaved();
  if (!list.length) return null;
  return (
    <section className="saved" aria-label="담아 둔 기차">
      <h2>담아 둔 기차</h2>
      <ul>
        {list.map((t) => (
          <li key={t.line + t.query}>
            <a href={`/line/${t.line}?${t.query}`}>
              <b>{t.from}→{t.to}</b> {+t.date.slice(5, 7)}월 {+t.date.slice(8)}일 {t.dep}, {t.side} <span>{left(t.date)}</span>
            </a>
            <button onClick={() => drop(t)} aria-label={`${t.from}→${t.to} ${t.date} 지우기`}>지우기</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
