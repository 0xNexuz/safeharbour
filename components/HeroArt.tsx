"use client";

import Mascot, { type Mood } from "./Mascot";

/** Small deterministic generator, so server and client render the same scatter. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const STOCK = ["peg?", "hold", "…", "what if", "+", "−", "1.00", "0.999", "/v2/quotes", "id=825", "daily", "close", "rate", "then", "now", "save", "wait", "?"];

export interface Tab { key: string; label: string; winner: boolean }

/**
 * Hero artwork: the selected currency's mascot filed in a drawer of index tabs (one per savings option),
 * with a trail of data fragments drifting away behind it. Fragments are real figures from the current replay
 * where available.
 */
export default function HeroArt({ code, symbol, mood, tabs, facts }: { code: string; symbol: string; mood: Mood; tabs: Tab[]; facts: string[] }) {
  const r = rng(code.charCodeAt(0) * 131 + code.charCodeAt(1) * 17 + code.charCodeAt(2));
  const words = [...facts, ...facts, ...STOCK];
  const chips = Array.from({ length: 54 }, (_, i) => {
    const t = r();
    const x = 300 - Math.pow(t, 0.7) * 300; // dense near the mascot, sparse far left
    const spread = 40 + (300 - x) * 0.42;
    const y = 190 + (r() - 0.5) * spread * 1.5;
    const w = words[Math.floor(r() * words.length)];
    const far = (300 - x) / 300;
    const dark = r() > 0.55;
    return { i, x, y, w, far, dark, d: r() * 6, dur: 5 + r() * 5, scale: 1 - far * 0.45 };
  });
  return (
    <div className="hero-art" aria-hidden="true">
      <svg className="trail" viewBox="0 0 560 420" preserveAspectRatio="xMidYMid meet">
        {chips.map((c) => {
          const cw = Math.max(18, c.w.length * 6.4 + 14) * c.scale;
          const ch = 17 * c.scale;
          return (
            <g key={c.i} className="chip" style={{ animationDelay: `${-c.d}s`, animationDuration: `${c.dur}s`, ["--o" as any]: 1 - c.far * 0.78 }}>
              <rect x={c.x} y={c.y} width={cw} height={ch} rx={ch / 2} fill={c.dark ? "#0c0c0c" : "#f6f4ee"} stroke="#0c0c0c" strokeWidth={c.dark ? 0 : 1} />
              {c.far < 0.72 && (
                <text x={c.x + cw / 2} y={c.y + ch * 0.7} textAnchor="middle" fontSize={10 * c.scale} fontFamily="'Space Mono', ui-monospace, monospace" fill={c.dark ? "#f6f4ee" : "#0c0c0c"}>{c.w}</text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="drawer">
        <div className="tabs">
          {tabs.map((t, i) => (
            <span key={t.key} className={`tab ${t.winner ? "win" : ""}`} style={{ animationDelay: `${0.08 * i}s`, zIndex: t.winner ? 3 : 1 }}>{t.label}</span>
          ))}
        </div>
        <div className="sitter" key={code}><Mascot code={code} symbol={symbol} mood={mood} size={210} /></div>
        <div className="front">
          <span className="handle" />
          <span className="plate">FIG. 01 · {code} · FILED UNDER “SAVINGS”</span>
        </div>
      </div>
    </div>
  );
}
