"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CompareResult } from "../lib/compare-core";
import { CURRENCY_LIST } from "../lib/currencies";
import { money, pct } from "../lib/format";
import type { HarbourResult } from "../lib/harbour";

const COLORS: Record<string, string> = { CASH: "#15233b", USDT: "#1f6f5c", USDC: "#3a6ea5", PAXG: "#b08a1e", BTC: "#b4532a" };

function Chart({ data }: { data: HarbourResult }) {
  const W = 960, H = 340, L = 52, R = 10, T = 14, B = 28;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  // Plot each holding against the money put in, so 0% means "exactly what you saved".
  const rel = data.options.map((o) => ({ key: o.key, label: o.label, vals: o.timeline.map((t) => (t.value / t.contributed - 1) * 100), abs: o.timeline.map((t) => t.value) }));
  const all = rel.flatMap((r) => r.vals);
  const lo = Math.min(-2, Math.floor(Math.min(...all) / 5) * 5);
  const hi = Math.max(2, Math.ceil(Math.max(...all) / 5) * 5);
  const n = rel[0].vals.length;
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R);
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const dates = data.options[0].timeline.map((t) => t.date);
  const xt = [0, Math.floor((n - 1) / 2), n - 1];
  const step = hi - lo > 40 ? 10 : 5;
  const yt: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) yt.push(v);

  const locate = (clientX: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const px = ((clientX - box.left) / box.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const h = hover;
  const order = h === null ? [] : [...rel].sort((a, b) => b.vals[h] - a.vals[h]);

  return (
    <div className="card chart">
      <div className="readout" aria-live="polite">
        {h === null ? (
          <span className="small">Move across the chart to read any day.</span>
        ) : (
          <>
            <strong>{dates[h]}</strong>
            {order.map((r) => (
              <span key={r.key}><i className="swatch" style={{ background: COLORS[r.key] ?? "#555" }} />{r.label}: {r.key === "CASH" ? money(r.abs[h], data.currency) : `${money(r.abs[h], data.currency)} (${pct(r.vals[h])})`}</span>
            ))}
          </>
        )}
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Each option's value compared with the money put in, in ${data.currency}`}
        onMouseMove={(e) => locate(e.clientX)} onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => locate(e.touches[0].clientX)} onTouchMove={(e) => locate(e.touches[0].clientX)}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4ddcf" />
            <text x={L - 8} y={y(v) + 4} fontSize="12" fill="#5d6779" textAnchor="end">{v > 0 ? "+" : ""}{v.toFixed(0)}%</text>
          </g>
        ))}
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="#15233b" strokeDasharray="6 5" strokeWidth="1.6" />
        <g key={`${data.currency}-${data.mode}-${data.window.start}`}>
          {rel.filter((r) => r.key !== "CASH").map((r) =>
            r.key === "USDC" ? (
              <path key={r.key} d={path(r.vals)} fill="none" stroke={COLORS[r.key]} strokeWidth="1.8" strokeLinejoin="round" strokeDasharray="2 5" className="fade" />
            ) : (
              <path key={r.key} d={path(r.vals)} fill="none" stroke={COLORS[r.key] ?? "#555"} strokeWidth={r.key === data.verdict.winner ? 3 : 1.8} strokeLinejoin="round" pathLength={1} className="draw" />
            ),
          )}
          {rel.filter((r) => r.key !== "CASH").map((r) => {
            const peak = Math.max(...r.vals);
            if (peak <= 0.05) return null;
            const i = r.vals.indexOf(peak);
            return (
              <g key={r.key + "-peak"} className="fade late">
                <circle cx={x(i)} cy={y(peak)} r="4.5" fill="#fbf9f4" stroke={COLORS[r.key] ?? "#555"} strokeWidth="2" />
                <title>{`${r.label} best point: ${pct(peak)} on ${dates[i]}`}</title>
              </g>
            );
          })}
        </g>
        {h !== null && (
          <g pointerEvents="none">
            <line x1={x(h)} x2={x(h)} y1={T} y2={H - B} stroke="#15233b" strokeWidth="1" opacity="0.45" />
            {rel.map((r) => <circle key={r.key} cx={x(h)} cy={y(r.vals[h])} r="4" fill={COLORS[r.key] ?? "#555"} stroke="#fbf9f4" strokeWidth="1.5" />)}
          </g>
        )}
        {xt.map((i) => (
          <text key={i} x={x(i)} y={H - 8} fontSize="12" fill="#5d6779" textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}>{dates[i]}</text>
        ))}
      </svg>
      <div className="legend">
        {data.options.map((o) => (
          <span key={o.key}><i className="swatch" style={o.key === "CASH" ? { background: "repeating-linear-gradient(90deg,#15233b 0 5px,transparent 5px 9px)" } : o.key === "USDC" ? { background: "repeating-linear-gradient(90deg,#3a6ea5 0 3px,transparent 3px 7px)" } : { background: COLORS[o.key] ?? "#555" }} />{o.label}{o.key === "CASH" ? " (the 0% line)" : ""}</span>
        ))}
        <span><i className="dot" />best point of each option</span>
      </div>
    </div>
  );
}

export default function Page() {
  const [currency, setCurrency] = useState("NGN");
  const [amount, setAmount] = useState("50000");
  const [data, setData] = useState<HarbourResult | null>(null);
  const [error, setError] = useState<{ error: string; hint?: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [compare, setCompare] = useState<CompareResult | null>(null);

  const load = useCallback(async (cur: string, amt: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/harbour?currency=${cur}&amount=${encodeURIComponent(amt)}`);
      const body = await res.json();
      if (!res.ok) {
        setData(null);
        setError(body);
      } else setData(body);
    } catch {
      setData(null);
      setError({ error: "Could not reach the server." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load("NGN", "50000");
    fetch("/api/compare").then((r) => r.json()).then((b) => { if (b && Array.isArray(b.rows)) setCompare(b); }).catch(() => {});
  }, [load]);

  const pick = (code: string) => {
    const c = CURRENCY_LIST.find((x) => x.code === code);
    if (!c) return;
    setCurrency(c.code);
    setAmount(String(c.amount));
    load(c.code, String(c.amount));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main>
      <header className="top">
        <h1 className="brand">Safe Harbour<small>Where should your savings have lived, and can you trust it?</small></h1>
        {data && <span className={`badge ${data.mode}`} title={data.mode === "live" ? "Fetched from CoinMarketCap just now" : "Real responses captured earlier, shipped with the app"}>{data.mode === "live" ? "LIVE CMC DATA" : "SAMPLE DATA"}</span>}
      </header>

      <form className="controls" onSubmit={(e) => { e.preventDefault(); load(currency, amount); }}>
        <label>Your currency
          <select value={currency} onChange={(e) => { const c = CURRENCY_LIST.find((x) => x.code === e.target.value)!; setCurrency(c.code); setAmount(String(c.amount)); load(c.code, String(c.amount)); }}>
            {CURRENCY_LIST.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}
          </select>
        </label>
        <label>Saved each month
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-label={`Amount saved each month in ${currency}`} />
        </label>
        <button type="submit" disabled={loading}>{loading ? "Replaying…" : "Replay my savings"}</button>
      </form>

      {error && (
        <div className="error" role="alert">
          <strong>{error.error}</strong>
          {error.hint && <div className="small">{error.hint}</div>}
        </div>
      )}

      {data && (
        <>
          <div className="verdict" key={data.currency + data.monthlyAmount}>
            <h2>{data.verdict.headline}</h2>
            <p>{data.verdict.detail}</p>
            <div className="window">{data.window.start} to {data.window.end} · {data.window.days} daily prices{data.window.clampedByPlan ? " · window shortened by the API plan's history limit" : ""}</div>
          </div>

          <section>
            <h3>The replay</h3>
            <p className="sub">One deposit on the first day of each month, bought at that day&apos;s price. The chart shows each holding against the money put in: below the dashed line means worth less than you saved, in {data.currency}.</p>
            <Chart data={data} />
          </section>

          <section>
            <h3>How each option ended</h3>
            <p className="sub">Ranked by final value. &quot;Best point&quot; and &quot;worst point&quot; are the furthest your holding rose above, or fell below, what you had put in by that day.</p>
            <div className="card scroll">
              <table>
                <thead><tr><th>Option</th><th className="num">Put in</th><th className="num">Ended at</th><th className="num">Return</th><th className="num hide-s">Best point</th><th className="num hide-s">Worst point</th><th>Trust</th></tr></thead>
                <tbody>
                  {data.options.map((o) => (
                    <tr key={o.key} className={o.key === data.verdict.winner ? "winner" : ""}>
                      <td>{o.label}{o.derived && <div className="small" title={o.derived}>derived series</div>}</td>
                      <td className="num">{money(o.contributed, data.currency)}</td>
                      <td className="num">{money(o.finalValue, data.currency)}</td>
                      <td className={`num ${o.returnPct < 0 ? "neg" : o.returnPct > 0 ? "pos" : ""}`}>{pct(o.returnPct)}</td>
                      <td className="num hide-s">{o.bestAheadDate && o.bestAheadPct >= 0.05 ? `${pct(o.bestAheadPct)} on ${o.bestAheadDate}` : "never above"}</td>
                      <td className="num hide-s">{o.worstUnderwaterDate && o.worstUnderwaterPct <= -0.05 ? `${pct(o.worstUnderwaterPct)} on ${o.worstUnderwaterDate}` : "never below"}</td>
                      <td>{o.trust ? <span className={`pill ${o.trust}`}>{o.trust}</span> : <span className="small">not judged</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3>The same plan in other currencies</h3>
            <p className="sub">Sorted by how much the US dollar gained against each currency over the window. Where the dollar gained, stablecoins protected savers; where it fell, local cash did. Pick a row to replay it.</p>
            {!compare && <div className="card small">Loading the comparison…</div>}
            {compare && !compare.available && <div className="card small">{compare.note}</div>}
            {compare && compare.available && (
              <div className="card scroll">
                <table>
                  <thead><tr><th>Currency</th><th className="num">Dollar vs currency</th><th>Best place</th><th className="num">USDT</th><th className="num">Gold</th><th className="num">Bitcoin</th></tr></thead>
                  <tbody>
                    {compare.rows.map((r) => {
                      const get = (k: string) => r.returns.find((x) => x.key === k);
                      const cell = (k: string) => { const v = get(k); return v ? <td className={`num ${v.returnPct < -0.05 ? "neg" : v.returnPct > 0.05 ? "pos" : ""}`} title={v.bestAheadDate ? `Best point ${pct(v.bestAheadPct)} on ${v.bestAheadDate}` : undefined}>{pct(v.returnPct)}</td> : <td className="num small">n/a</td>; };
                      return (
                        <tr key={r.currency} className={r.currency === data.currency ? "winner" : ""}>
                          <td><button type="button" className="link" onClick={() => pick(r.currency)}>{r.name}</button> <span className="small">{r.currency}</span></td>
                          {r.error ? <td colSpan={5} className="small">Unavailable: {r.error}</td> : (
                            <>
                              <td className={`num ${(r.dollarMovePct ?? 0) > 0.05 ? "neg" : (r.dollarMovePct ?? 0) < -0.05 ? "pos" : ""}`}>{r.dollarMovePct === null ? "n/a" : pct(r.dollarMovePct)}</td>
                              <td>{r.winnerLabel}</td>
                              {cell("USDT")}{cell("PAXG")}{cell("BTC")}
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="small">{compare.note} Local cash is 0% by definition. Hover a figure for that option&apos;s best point.</p>
              </div>
            )}
          </section>

          <section>
            <h3>Can you trust it?</h3>
            <p className="sub">Fixed thresholds: a stablecoin wobbles at {data.trust.thresholds.pegWobblePct}% from $1 and is broken at {data.trust.thresholds.pegBrokenPct}%. A gold wrapper wobbles at {data.trust.thresholds.goldWobblePct}% from its peers and is broken at {data.trust.thresholds.goldBrokenPct}%.</p>
            <div className="grid2">
              <div className="card">
                <strong>Stablecoin peg record</strong>
                {data.trust.stablecoins.map((p) => (
                  <div className="trust-row" key={p.symbol}>
                    <span className={`pill ${p.verdict}`}>{p.verdict}</span>
                    <div><strong>{p.symbol}</strong><p>{p.reason}</p></div>
                  </div>
                ))}
              </div>
              <div className="card">
                <strong>Tokenised gold wrappers</strong>
                {data.trust.gold.reference !== null && <div className="small">Median of liquid wrappers: ${data.trust.gold.reference.toFixed(2)}</div>}
                {data.trust.gold.checks.map((c) => (
                  <div className="trust-row" key={c.symbol}>
                    <span className={`pill ${c.verdict}`}>{c.verdict}</span>
                    <div><strong>{c.symbol} <span className="small">{c.issuer ?? c.name} · ${c.price.toFixed(2)}</span></strong><p>{c.reason}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section>
            <h3>Receipts</h3>
            <p className="sub">Every number above comes from CoinMarketCap API calls you can inspect. The API key is never shown.</p>
            <details className="card receipts">
              <summary>Show the {data.receipts.length} API calls behind these numbers</summary>
              {data.receipts.map((r, i) => (
                <details className="receipt" key={i}>
                  <summary><strong>{r.label}</strong><code>{r.endpoint}</code><span className="small">{r.mode} · {r.fetchedAt}{r.creditCount != null ? ` · ${r.creditCount} credit(s)` : ""}</span></summary>
                  <pre>{`GET ${r.request}\n\n${JSON.stringify(r.excerpt, null, 2)}`}</pre>
                </details>
              ))}
            </details>
          </section>

          <section>
            <ul className="notes">{data.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </section>
        </>
      )}
    </main>
  );
}
