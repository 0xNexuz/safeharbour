"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Chart, { STYLE, Swatch } from "../components/Chart";
import HeroArt from "../components/HeroArt";
import Mascot, { type Mood } from "../components/Mascot";
import { CountUp, Reveal } from "../components/Motion";
import type { CompareResult } from "../lib/compare-core";
import { CURRENCY_LIST } from "../lib/currencies";
import { money, pct } from "../lib/format";
import type { HarbourResult } from "../lib/harbour";

/** A currency that gained on the dollar smiles; one that lost ground sweats. */
function moodFromDollarMove(move: number | null | undefined): Mood {
  if (move === null || move === undefined) return "flat";
  if (move > 0.5) return "down";
  if (move < -0.5) return "up";
  return "flat";
}

function Signed({ n }: { n: number }) {
  const r = Math.round(n * 10) / 10;
  return <span className="signed">{r > 0 ? "▲" : r < 0 ? "▼" : "■"} {pct(n)}</span>;
}

function Pill({ v }: { v: string }) {
  return <span className={`pill ${v}`}>{v}</span>;
}

export default function Page() {
  const [currency, setCurrency] = useState("NGN");
  const [amount, setAmount] = useState("50000");
  const [data, setData] = useState<HarbourResult | null>(null);
  const [error, setError] = useState<{ error: string; hint?: string | null } | null>(null);
  const [loading, setLoading] = useState(false);
  const [compare, setCompare] = useState<CompareResult | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const crewRef = useRef<HTMLDivElement>(null);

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

  const pick = (code: string, scroll = false) => {
    const c = CURRENCY_LIST.find((x) => x.code === code);
    if (!c) return;
    setCurrency(c.code);
    setAmount(String(c.amount));
    setFocus(null);
    load(c.code, String(c.amount));
    // Keep the chosen coinling in view inside the horizontally scrolling row.
    const row = crewRef.current;
    const btn = row?.querySelector<HTMLElement>(`[data-code="${c.code}"]`);
    if (row && btn) row.scrollTo({ left: btn.offsetLeft - row.clientWidth / 2 + btn.offsetWidth / 2, behavior: "smooth" });
    if (scroll) document.getElementById("verdict")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /** Isolate one option on the chart; tap it again to show all. Bring the chart into view if the row was far from it. */
  const toggleFocus = (key: string) => {
    setFocus((f) => (f === key ? null : key));
    const el = document.getElementById("replay-chart");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const visible = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    if (visible < r.height * 0.7) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const scrollToVerdict = () => document.getElementById("verdict")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const cur = CURRENCY_LIST.find((c) => c.code === currency)!;
  const moveOf = (code: string) => compare?.rows.find((r) => r.currency === code)?.dollarMovePct ?? null;
  const usdt = data?.options.find((o) => o.key === "USDT");
  const heroMood: Mood = data && data.currency === currency && usdt ? moodFromDollarMove(usdt.returnPct) : moodFromDollarMove(moveOf(currency));
  const tabs = (data?.options ?? []).map((o) => ({ key: o.key, label: STYLE[o.key]?.short ?? o.key, winner: o.key === data?.verdict.winner }));
  const facts = (data?.options ?? []).filter((o) => o.key !== "CASH").flatMap((o) => [`${STYLE[o.key]?.short} ${pct(o.returnPct)}`, money(o.finalValue, data!.currency)]);
  const winner = data?.options.find((o) => o.key === data.verdict.winner);
  const maxMove = Math.max(1, ...(compare?.rows ?? []).map((r) => Math.abs(r.dollarMovePct ?? 0)));

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <main>
        <header className="top">
          <span className="wordmark">SAFE HARBOUR</span>
          <span className="mono dim hide-s">001/∞ · BUILT ON THE COINMARKETCAP API</span>
          {data && <span className={`badge ${data.mode}`} title={data.mode === "live" ? "Fetched from CoinMarketCap" : "Real responses captured earlier, shipped with the app"}><i />{data.mode === "live" ? "LIVE CMC DATA" : "SAMPLE DATA"}</span>}
        </header>

        <section className="hero">
          <div className="hero-copy">
            <p className="mono kicker">A SAVINGS REPLAY IN YOUR OWN CURRENCY</p>
            <h1>
              <span>WHERE SHOULD</span>
              <span>YOUR SAVINGS</span>
              <span className="spaced">HAVE</span>
              <span>LIVED?</span>
            </h1>
            <p className="rule-line"><b />AND CAN YOU <em>TRUST</em> IT</p>
            <p className="lede">Crypto is quoted in dollars. You are not paid in dollars. Pick your currency and replay a year of saving in cash, stablecoins, tokenised gold and Bitcoin.</p>
          </div>
          <HeroArt code={cur.code} symbol={cur.symbol} mood={heroMood} tabs={tabs} facts={facts} />
        </section>

        <section className="picker" aria-label="Choose your currency">
          <div className="section-head">
            <h2>Pick your coinling</h2>
            <p className="mono dim">ONE PER CURRENCY · THEY SMILE WHERE THE CURRENCY GAINED ON THE DOLLAR THIS YEAR, AND SWEAT WHERE IT LOST</p>
          </div>
          <div className="crew" role="list" ref={crewRef}>
            {CURRENCY_LIST.map((c, i) => (
              <button key={c.code} data-code={c.code} type="button" role="listitem" className={`crew-tab ${c.code === currency ? "on" : ""}`} aria-pressed={c.code === currency} onClick={() => pick(c.code)} style={{ animationDelay: `${i * 0.03}s` }} title={c.name}>
                <Mascot code={c.code} symbol={c.symbol} mood={moodFromDollarMove(moveOf(c.code))} size={44} idle={c.code === currency} title={`${c.name} mascot`} />
                <span className="mono">{c.code}</span>
              </button>
            ))}
          </div>
          <form className="slip" onSubmit={(e) => { e.preventDefault(); load(currency, amount); }}>
            <div className="cell"><span className="mono k">CURRENCY</span><span className="v">{cur.name}</span></div>
            <label className="cell"><span className="mono k">SAVED EACH MONTH</span>
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} aria-label={`Amount saved each month in ${currency}`} />
            </label>
            <div className="cell"><span className="mono k">WINDOW</span><span className="v mono">{data ? `${data.window.start} → ${data.window.end}` : "…"}</span></div>
            <button type="submit" className="go" disabled={loading}>{loading ? "Replaying…" : "Replay my savings"}</button>
          </form>
        </section>

        {error && (
          <div className="error" role="alert">
            <strong>{error.error}</strong>
            {error.hint && <div className="mono small">{error.hint}</div>}
          </div>
        )}

        {data && winner && (
          <>
            <section id="verdict" className={`verdict ${loading ? "busy" : ""}`} aria-live="polite">
              <div className="verdict-art" key={data.currency}><Mascot code={cur.code} symbol={cur.symbol} mood={heroMood} size={150} /></div>
              <div>
                <p className="mono kicker">THE VERDICT · {data.window.days} DAILY PRICES</p>
                <h2 key={data.verdict.headline}>{data.verdict.headline}</h2>
                <p className="detail">{data.verdict.detail}</p>
                <div className="stats">
                  <div><span className="mono k">PUT IN</span><b><CountUp value={winner.contributed} format={(n) => money(n, data.currency)} /></b></div>
                  <div><span className="mono k">BEST ENDED AT</span><b><CountUp value={winner.finalValue} format={(n) => money(n, data.currency)} /></b></div>
                  <div><span className="mono k">WORST ENDED AT</span><b><CountUp value={data.options[data.options.length - 1].finalValue} format={(n) => money(n, data.currency)} /></b></div>
                </div>
              </div>
            </section>

            <Reveal>
              <div className="section-head">
                <h2>The replay</h2>
                <p>One deposit on the first day of each month, bought at that day&apos;s price. Above the dashed line your holding was worth more than you had saved; below it, less.</p>
              </div>
              <div id="replay-chart"><Chart data={data} focus={focus} onFocus={(k) => (k === null ? setFocus(null) : toggleFocus(k))} /></div>
            </Reveal>

            <Reveal>
              <div className="section-head">
                <h2>How each option ended</h2>
                <p>Ranked by final value. Best and worst point are the furthest each holding stood above, or below, the money put in by that day. Tap a row to isolate it on the chart.</p>
              </div>
              <div className="panel scroll">
                <table>
                  <thead><tr><th>Option</th><th className="num hide-s">Put in</th><th className="num">Ended at</th><th className="num">Return</th><th className="num hide-s">Best point</th><th className="num hide-s">Worst point</th><th>Trust</th></tr></thead>
                  <tbody className={focus ? "hasfocus" : ""}>
                    {data.options.map((o) => (
                      <tr key={o.key} className={`pickable ${o.key === data.verdict.winner ? "winner" : ""} ${focus === o.key ? "focus" : ""}`} onClick={() => toggleFocus(o.key)}>
                        <td>
                          <button type="button" className="rowpick" aria-pressed={focus === o.key} aria-label={`${focus === o.key ? "Show all options on the chart" : `Show ${o.label} on the chart`}`}>
                            <Swatch k={o.key} /><span>{o.label}</span>
                          </button>
                          {o.derived && <div className="mono small dim" title={o.derived}>derived series</div>}
                        </td>
                        <td className="num hide-s">{money(o.contributed, data.currency)}</td>
                        <td className="num">{money(o.finalValue, data.currency)}</td>
                        <td className="num"><Signed n={o.returnPct} /></td>
                        <td className="num hide-s">{o.bestAheadDate && o.bestAheadPct >= 0.05 ? `${pct(o.bestAheadPct)} · ${o.bestAheadDate}` : "never above"}</td>
                        <td className="num hide-s">{o.worstUnderwaterDate && o.worstUnderwaterPct <= -0.05 ? `${pct(o.worstUnderwaterPct)} · ${o.worstUnderwaterDate}` : "never below"}</td>
                        <td>{o.trust ? <Pill v={o.trust} /> : <span className="mono small dim">not judged</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>

            <Reveal className="band">
              <div className="section-head">
                <h2>The same plan, everywhere else</h2>
                <p>Sorted by how far the US dollar moved against each currency. Where the dollar gained, stablecoins protected savers. Where it fell, local cash did. Tap anywhere on a row to replay it.</p>
              </div>
              {!compare && <div className="panel mono small">LOADING THE COMPARISON…</div>}
              {compare && !compare.available && <div className="panel mono small">{compare.note}</div>}
              {compare && compare.available && (
                <div className="panel scroll">
                  <table className="cmp">
                    <thead><tr><th>Currency</th><th>Dollar vs currency</th><th>Best place</th><th className="num">USDT</th><th className="num hide-s">Gold</th><th className="num hide-s">Bitcoin</th></tr></thead>
                    <tbody>
                      {compare.rows.map((r) => {
                        const c = CURRENCY_LIST.find((x) => x.code === r.currency)!;
                        const get = (k: string) => r.returns.find((x) => x.key === k);
                        const cell = (k: string, cls = "") => { const v = get(k); return v ? <td className={`num ${cls}`} title={v.bestAheadDate ? `Best point ${pct(v.bestAheadPct)} on ${v.bestAheadDate}` : undefined}><Signed n={v.returnPct} /></td> : <td className={`num ${cls}`}>n/a</td>; };
                        const m = r.dollarMovePct ?? 0;
                        return (
                          <tr key={r.currency} className={`pickable ${r.currency === data.currency ? "winner" : ""}`} onClick={() => (r.currency === data.currency ? scrollToVerdict() : pick(r.currency, true))}>
                            <td>
                              <button type="button" className="rowpick" aria-pressed={r.currency === data.currency} aria-label={`Replay the plan in ${r.name}`}>
                                <Mascot code={c.code} symbol={c.symbol} mood={moodFromDollarMove(r.dollarMovePct)} size={30} idle={false} />
                                <span>{r.name} <span className="mono small dim">{r.currency}</span></span>
                              </button>
                            </td>
                            {r.error ? <td colSpan={5} className="mono small">Unavailable: {r.error}</td> : (
                              <>
                                <td>
                                  <div className="bar" aria-hidden="true"><i className={m >= 0 ? "pos" : "neg"} style={{ width: `${(Math.abs(m) / maxMove) * 50}%` }} /></div>
                                  <span className="mono small">{r.dollarMovePct === null ? "n/a" : pct(r.dollarMovePct)}</span>
                                </td>
                                <td>{r.winnerLabel}</td>
                                {cell("USDT")}{cell("PAXG", "hide-s")}{cell("BTC", "hide-s")}
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="mono small dim foot">{compare.note} Local cash is 0% by definition.</p>
                </div>
              )}
            </Reveal>

            <Reveal>
              <div className="section-head">
                <h2>Can you trust it?</h2>
                <p>Fixed rules, no opinions. A stablecoin wobbles at {data.trust.thresholds.pegWobblePct}% from $1 and is broken at {data.trust.thresholds.pegBrokenPct}%. A gold token wobbles at {data.trust.thresholds.goldWobblePct}% from its peers and is broken at {data.trust.thresholds.goldBrokenPct}%.</p>
              </div>
              <div className="grid2">
                <div className="panel">
                  <h3>Stablecoin peg record</h3>
                  {data.trust.stablecoins.map((p) => (
                    <div className="trust-row" key={p.symbol}><Pill v={p.verdict} /><div><strong>{p.symbol}</strong><p>{p.reason}</p></div></div>
                  ))}
                </div>
                <div className="panel">
                  <h3>Tokenised gold wrappers</h3>
                  {data.trust.gold.reference !== null && <p className="mono small dim">MEDIAN OF LIQUID WRAPPERS · ${data.trust.gold.reference.toFixed(2)}</p>}
                  {data.trust.gold.checks.map((c) => (
                    <div className="trust-row" key={c.symbol}><Pill v={c.verdict} /><div><strong>{c.symbol} <span className="mono small dim">{c.issuer ?? c.name} · ${c.price.toFixed(2)}</span></strong><p>{c.reason}</p></div></div>
                  ))}
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div className="section-head">
                <h2>Receipts</h2>
                <p>Every number above comes from CoinMarketCap API calls you can inspect. The API key is never shown.</p>
              </div>
              <details className="cabinet">
                <summary><span className="handle" /><span className="mono">OPEN THE DRAWER · {data.receipts.length} API CALLS</span></summary>
                <div className="files">
                  {data.receipts.map((r, i) => (
                    <details className="receipt" key={i}>
                      <summary><span className="filetab mono">{String(i + 1).padStart(2, "0")}</span><strong>{r.label}</strong><code>{r.endpoint}</code><span className="mono small dim">{r.mode} · {r.fetchedAt}{r.creditCount != null ? ` · ${r.creditCount} credit(s)` : ""}</span></summary>
                      <pre>{`GET ${r.request}\n\n${JSON.stringify(r.excerpt, null, 2)}`}</pre>
                    </details>
                  ))}
                </div>
              </details>
            </Reveal>

            <footer>
              <div>
                <span className="wordmark">SAFE HARBOUR</span>
                <p className="mono small">BUILT FOR BUILD WITH CMC: API HACKATHON, ROUND 2 · DATA AND VISUALISATION</p>
              </div>
              <ul className="notes">{data.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </footer>
          </>
        )}
      </main>
    </>
  );
}
