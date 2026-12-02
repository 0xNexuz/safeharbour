import type { Point, ReplayResult, Series, TimelineStep } from "./types";

/** First available data point of each calendar month, starting at `start` (YYYY-MM-DD). */
export function depositDates(dates: string[], start: string): string[] {
  const out: string[] = [];
  let lastMonth = "";
  for (const d of dates) {
    if (d < start) continue;
    const month = d.slice(0, 7);
    if (month !== lastMonth) {
      out.push(d);
      lastMonth = month;
    }
  }
  return out;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Replays a fixed monthly deposit into one asset.
 * Each deposit buys units at that day's price; the holding is revalued every day.
 * Deterministic: same series and inputs always give the same result.
 */
export function replayAsset(
  key: string,
  label: string,
  kind: ReplayResult["kind"],
  points: Point[],
  monthlyAmount: number,
  start: string,
  derived?: string,
): ReplayResult {
  if (!(monthlyAmount > 0)) throw new Error("monthlyAmount must be greater than zero");
  const usable = points.filter(([d, p]) => d >= start && Number.isFinite(p) && p > 0);
  if (usable.length === 0) throw new Error(`No price data on or after ${start} for ${key}`);

  const deposits = new Set(depositDates(usable.map(([d]) => d), start));
  let units = 0;
  let contributed = 0;
  let worst = 0;
  let worstDate: string | null = null;
  let best = 0;
  let bestDate: string | null = null;
  const timeline: TimelineStep[] = [];

  for (const [date, price] of usable) {
    if (deposits.has(date)) {
      units += monthlyAmount / price;
      contributed += monthlyAmount;
    }
    const value = units * price;
    const underwater = (value / contributed - 1) * 100;
    if (underwater < worst) {
      worst = underwater;
      worstDate = date;
    }
    if (underwater > best) {
      best = underwater;
      bestDate = date;
    }
    timeline.push({ date, contributed, value: round2(value) });
  }

  const finalValue = timeline[timeline.length - 1].value;
  return {
    key,
    label,
    kind,
    contributed,
    finalValue,
    returnPct: round2((finalValue / contributed - 1) * 100),
    worstUnderwaterPct: round2(worst),
    worstUnderwaterDate: worstDate,
    bestAheadPct: round2(best),
    bestAheadDate: bestDate,
    deposits: deposits.size,
    timeline,
    derived,
  };
}

/** Local cash: the money is simply kept. Nominal, not inflation-adjusted. */
export function replayCash(dates: string[], monthlyAmount: number, start: string, currency: string): ReplayResult {
  const usable = dates.filter((d) => d >= start);
  if (usable.length === 0) throw new Error(`No dates on or after ${start}`);
  const deposits = new Set(depositDates(usable, start));
  let contributed = 0;
  const timeline: TimelineStep[] = usable.map((date) => {
    if (deposits.has(date)) contributed += monthlyAmount;
    return { date, contributed, value: contributed };
  });
  return {
    key: "CASH",
    label: `${currency} cash`,
    kind: "cash",
    contributed,
    finalValue: contributed,
    returnPct: 0,
    worstUnderwaterPct: 0,
    worstUnderwaterDate: null,
    bestAheadPct: 0,
    bestAheadDate: null,
    deposits: deposits.size,
    timeline,
  };
}

/** Multiplies two daily series date by date (used to express a USD series in local currency). */
export function multiplySeries(a: Point[], b: Point[]): Point[] {
  const bMap = new Map(b);
  const out: Point[] = [];
  for (const [d, p] of a) {
    const q = bMap.get(d);
    if (q !== undefined) out.push([d, p * q]);
  }
  return out;
}

export function rank(results: ReplayResult[]): ReplayResult[] {
  return [...results].sort((x, y) => y.finalValue - x.finalValue);
}

export function seriesDates(series: Series[]): string[] {
  const all = new Set<string>();
  for (const s of series) for (const [d] of s.points) all.add(d);
  return [...all].sort();
}

/** Divides series a by series b date by date (used to turn a local stablecoin price into an FX rate). */
export function divideSeries(a: Point[], b: Point[]): Point[] {
  const bMap = new Map(b);
  const out: Point[] = [];
  for (const [d, p] of a) {
    const q = bMap.get(d);
    if (q !== undefined && q > 0) out.push([d, p / q]);
  }
  return out;
}
