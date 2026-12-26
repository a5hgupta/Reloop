"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function Nav({ items }: { items: string[][] }) {
  const path = usePathname();
  return <nav>{items.map(([href, label, icon]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}><span>{icon}</span>{label}</Link>)}</nav>;
}
// mouse glow on cards, and a spinner on whichever button submitted
export function Fx() {
  const path = usePathname();
  useEffect(() => {
    let frame = 0, e: PointerEvent;
    const paint = () => {
      frame = 0;
      const card = (e.target as HTMLElement).closest?.<HTMLElement>("li, form");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--x", `${e.clientX - r.left}px`);
      card.style.setProperty("--y", `${e.clientY - r.top}px`);
    };
    // at most one layout read per frame
    const move = (ev: PointerEvent) => { e = ev; frame ||= requestAnimationFrame(paint); };
    let timer: ReturnType<typeof setTimeout>;
    const busy = (e: SubmitEvent) => {
      const b = e.submitter;
      b?.classList.add("busy");
      timer = setTimeout(() => b?.classList.remove("busy"), 6000);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("submit", busy);
    return () => {
      document.removeEventListener("pointermove", move); document.removeEventListener("submit", busy);
      clearTimeout(timer); cancelAnimationFrame(frame); document.querySelectorAll(".busy").forEach(b => b.classList.remove("busy"));
    };
  }, [path]);
  return null;
}
export function Count({ value }: { value: number }) {
  const [n, setN] = useState(value);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(value);
    let frame = 0; const start = performance.now();
    const step = (t: number) => { const p = Math.min((t - start) / 700, 1); setN(p === 1 ? value : Math.round(value * p * (2 - p))); if (p < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{n.toLocaleString("en-IN")}</>;
}
export function Confetti() {
  return <div className="confetti" aria-hidden>{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * 0.12}s` }} />)}</div>;
}
