"use client";

import { useEffect, useId, useRef, useState } from "react";
import { money, pct } from "../lib/format";
import type { HarbourResult } from "../lib/harbour";

/** Monochrome: each option is told apart by line style and a label at the line's end, not by colour. */
export const STYLE: Record<string, { stroke: string; width: number; dash?: string; short: string }> = {
  CASH: { stroke: "#0c0c0c", width: 1.6, dash: "7 6", short: "CASH" },
  USDT: { stroke: "#0c0c0c", width: 2.6, short: "USDT" },
  USDC: { stroke: "#0c0c0c", width: 2.6, dash: "0.5 6", short: "USDC" },
  PAXG: { stroke: "#0c0c0c", width: 2, dash: "11 5", short: "GOLD" },
  BTC: { stroke: "#8b8b86", width: 2.4, short: "BTC" },
};

/** Marker captions sit on a paper-coloured halo so a line passing behind them never cuts the letters. */
const LABEL = { fontWeight: 700, textAnchor: "middle" as const, fontFamily: "'Space Mono', ui-monospace, monospace", fill: "#0c0c0c", stroke: "#f6f4ee", strokeWidth: 4, paintOrder: "stroke" as const, strokeLinejoin: "round" as const };

export function Swatch({ k }: { k: string }) {
  const s = STYLE[k] ?? STYLE.USDT;
  return (
    <svg className="sw" width="26" height="8" viewBox="0 0 26 8" aria-hidden="true">
      <line x1="1" x2="25" y1="4" y2="4" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinecap="round" />
    </svg>
  );
}

export default function Chart({ data, focus, onFocus }: { data: HarbourResult; focus: string | null; onFocus: (key: string | null) => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setCompact(e.contentRect.width < 560));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // On a phone the chart is redrawn taller with larger type, instead of shrinking the desktop drawing.
  const W = compact ? 480 : 960, H = compact ? 400 : 380, L = compact ? 44 : 52, R = compact ? 50 : 64, T = 16, B = 30;
  const FS = compact ? 13 : 12;
  const clip = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const rel = data.options.map((o) => ({ key: o.key, label: o.label, vals: o.timeline.map((t) => (t.value / t.contributed - 1) * 100), abs: o.timeline.map((t) => t.value) }));
  const all = rel.flatMap((r) => r.vals);
  const lo = Math.min(-2, Math.floor(Math.min(...all) / 5) * 5);
  const hi = Math.max(2, Math.ceil(Math.max(...all) / 5) * 5);
  const n = rel[0].vals.length;
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R);
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const dates = data.options[0].timeline.map((t) => t.date);
  const fo = focus ? data.options.find((o) => o.key === focus) : undefined;
  const idxOf = (d?: string | null) => (d ? dates.indexOf(d) : -1);
  const toggle = (key: string) => onFocus(focus === key ? null : key);
  const xt = compact ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1];
  const step = hi - lo > 40 || compact ? 10 : 5;
  const yt: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);

  // End-of-line labels, nudged apart so they never overlap.
  const ends = rel.map((r) => ({ key: r.key, y: y(r.vals[n - 1]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  const overflow = ends.length ? Math.max(0, ends[ends.length - 1].y - (H - B - 2)) : 0;
  for (const e of ends) e.y -= overflow;

  const locate = (clientX: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const px = ((clientX - box.left) / box.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const h = hover;
  const order = h === null ? [] : [...rel].sort((a, b) => b.vals[h] - a.vals[h]);

  return (
    <div className="panel chart" ref={wrapRef}>
      <div className="readout" aria-live="polite">
        {h === null && fo ? (
          <>
            <strong className="mono"><Swatch k={fo.key} />{fo.label}</strong>
            <span>ended {money(fo.finalValue, data.currency)} ({pct(fo.returnPct)})</span>
            <span>best {fo.bestAheadDate && fo.bestAheadPct >= 0.05 ? `${pct(fo.bestAheadPct)} on ${fo.bestAheadDate}` : "never above"}</span>
            <span>worst {fo.worstUnderwaterDate && fo.worstUnderwaterPct <= -0.05 ? `${pct(fo.worstUnderwaterPct)} on ${fo.worstUnderwaterDate}` : "never below"}</span>
            <button type="button" className="clear mono" onClick={() => onFocus(null)}>SHOW ALL</button>
          </>
        ) : h === null ? (
          <span className="mono dim">{compact ? "DRAG ACROSS THE CHART TO READ ANY DAY. TAP A LEGEND ITEM TO ISOLATE IT" : "MOVE ACROSS THE CHART TO READ ANY DAY →"}</span>
        ) : (
          <>
            <strong className="mono">{dates[h]}</strong>
            {order.map((r) => (
              <span key={r.key}><Swatch k={r.key} />{STYLE[r.key]?.short ?? r.key} {r.key === "CASH" ? money(r.abs[h], data.currency) : `${money(r.abs[h], data.currency)} (${pct(r.vals[h])})`}</span>
            ))}
          </>
        )}
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Each option's value compared with the money put in, in ${data.currency}`}
        onMouseMove={(e) => locate(e.clientX)} onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => locate(e.touches[0].clientX)} onTouchMove={(e) => locate(e.touches[0].clientX)}>
        <defs>
          <clipPath id={clip}><rect key={`${data.currency}${data.window.start}${data.mode}`} className="wipe" x={L - 4} y="0" width={W - L - R + 8} height={H} /></clipPath>
        </defs>
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#0c0c0c" strokeWidth="1" strokeDasharray="1 5" opacity="0.35" />
            <text x={L - 8} y={y(v) + 4} fontSize={FS} fill="#0c0c0c" textAnchor="end" fontFamily="'Space Mono', ui-monospace, monospace">{v > 0 ? "+" : ""}{v.toFixed(0)}%</text>
          </g>
        ))}
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke={STYLE.CASH.stroke} strokeDasharray={STYLE.CASH.dash} strokeWidth={focus === "CASH" ? 3.4 : STYLE.CASH.width} style={{ opacity: focus && focus !== "CASH" ? 0.45 : 1, transition: "opacity .3s" }} />
        <g clipPath={`url(#${clip})`}>
          {rel.filter((r) => r.key !== "CASH").map((r) => {
            const s = STYLE[r.key] ?? STYLE.USDT;
            const bold = focus ? r.key === focus : r.key === data.verdict.winner;
            return <path key={r.key} d={path(r.vals)} fill="none" stroke={s.stroke} strokeWidth={bold ? s.width + (focus ? 1.4 : 1.2) : s.width} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" style={{ opacity: focus && r.key !== focus ? 0.14 : 1, transition: "opacity .3s, stroke-width .3s" }} />;
          })}
        </g>
        <g key={`p${data.currency}${data.window.start}`} className="late">
          {rel.filter((r) => r.key !== "CASH").map((r) => {
            const peak = Math.max(...r.vals);
            if (peak <= 0.05) return null;
            const i = r.vals.indexOf(peak);
            return (
              <g key={r.key} style={{ opacity: focus && r.key !== focus ? 0.14 : 1, transition: "opacity .3s" }}>
                <circle cx={x(i)} cy={y(peak)} r={r.key === focus ? 6.5 : 5} fill="#f6f4ee" stroke="#0c0c0c" strokeWidth="2" />
                <title>{`${r.label} best point: ${pct(peak)} on ${dates[i]}`}</title>
              </g>
            );
          })}
          {fo && fo.key !== "CASH" && (() => {
            const r = rel.find((q) => q.key === fo.key)!;
            const clampX = (v: number) => Math.max(L + 22, Math.min(W - R - 22, v));
            const out = [];
            const bi = fo.bestAheadPct >= 0.05 ? idxOf(fo.bestAheadDate) : -1;
            if (bi >= 0) out.push(<text key="b" x={clampX(x(bi))} y={Math.max(T + 10, y(r.vals[bi]) - 12)} {...LABEL} fontSize={FS - 2}>BEST</text>);
            const wi = fo.worstUnderwaterPct <= -0.05 ? idxOf(fo.worstUnderwaterDate) : -1;
            if (wi >= 0) {
              const wy = y(r.vals[wi]);
              out.push(<rect key="ws" x={x(wi) - 5} y={wy - 5} width="10" height="10" transform={`rotate(45 ${x(wi)} ${wy})`} fill="#0c0c0c" stroke="#f6f4ee" strokeWidth="1.5" />);
              out.push(<text key="w" x={clampX(x(wi))} y={wy + 20 > H - B ? wy - 12 : wy + 20} {...LABEL} fontSize={FS - 2}>WORST</text>);
            }
            return out;
          })()}
          {ends.map((e) => (
            <text key={e.key} x={W - R + 8} y={e.y + 4} fontSize={FS - 1} fontWeight="700" fontFamily="'Space Mono', ui-monospace, monospace" fill="#0c0c0c" textDecoration={focus === e.key ? "underline" : undefined} style={{ cursor: "pointer", opacity: focus && focus !== e.key ? 0.3 : 1, transition: "opacity .3s" }} onClick={() => toggle(e.key)}>{STYLE[e.key]?.short}</text>
          ))}
        </g>
        {h !== null && (
          <g pointerEvents="none">
            <line x1={x(h)} x2={x(h)} y1={T} y2={H - B} stroke="#0c0c0c" strokeWidth="1" />
            {rel.map((r) => <circle key={r.key} cx={x(h)} cy={y(r.vals[h])} r="4" fill="#0c0c0c" stroke="#f6f4ee" strokeWidth="1.5" />)}
          </g>
        )}
        {xt.map((i) => (
          <text key={i} x={x(i)} y={H - 8} fontSize={FS} fill="#0c0c0c" fontFamily="'Space Mono', ui-monospace, monospace" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{dates[i]}</text>
        ))}
      </svg>
      <div className="legend mono">
        {data.options.map((o) => (
          <button type="button" key={o.key} className={`lg ${focus === o.key ? "on" : ""}`} aria-pressed={focus === o.key} onClick={() => toggle(o.key)}>
            <Swatch k={o.key} />{o.label}{o.key === "CASH" ? " = the 0% line" : ""}
          </button>
        ))}
        <span><i className="dot" />best point</span>
        {fo && fo.key !== "CASH" && <span><i className="dia" />worst point</span>}
      </div>
    </div>
  );
}
