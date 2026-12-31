"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type Tab = { id: string; label: string; node: ReactNode };

/**
 * 한 번에 한 가지만 보여 주는 탭. 고른 탭은 주소 끝에 #으로 남아 그대로 보내거나 다시 열 수 있다.
 * 안 고른 내용도 첫 HTML에는 모두 들어 있다.
 */
export default function Tabs({ tabs, name }: { tabs: Tab[]; name: string }) {
  const [on, setOn] = useState(tabs[0].id);
  const box = useRef<HTMLDivElement>(null);
  const shown = tabs.some((t) => t.id === on) ? on : tabs[0].id;

  useEffect(() => {
    const read = () => {
      const id = location.hash.slice(1);
      if (tabs.some((t) => t.id === id)) setOn(id);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (id: string) => {
    setOn(id);
    history.replaceState(null, "", location.pathname + location.search + (id === tabs[0].id ? "" : `#${id}`));
    // 긴 탭을 읽다가 옮기면 새 탭의 처음부터 보여 준다
    const top = box.current!.getBoundingClientRect().top;
    if (top < 0) scrollTo(0, scrollY + top);
  };
  const arrow = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.findIndex((t) => t.id === shown) + step + tabs.length) % tabs.length].id;
    pick(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div className="tabs" ref={box}>
      <div className="tabbar" role="tablist" aria-label={name} onKeyDown={arrow}>
        {tabs.map((t) => (
          <button key={t.id} id={`tab-${t.id}`} role="tab" aria-selected={t.id === shown} aria-controls={`panel-${t.id}`} tabIndex={t.id === shown ? 0 : -1} data-tab={t.id} onClick={() => pick(t.id)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={t.id !== shown}>{t.node}</div>
      ))}
    </div>
  );
}
