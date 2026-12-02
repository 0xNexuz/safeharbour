import type { GoldTokenCheck, PegRecord, Point, TrustVerdict } from "./types";

/** Thresholds are deliberate, fixed and shown in the UI. They are judgements, not CMC values. */
export const PEG_WOBBLE_PCT = 0.5;
export const PEG_BROKEN_PCT = 2;
export const GOLD_WOBBLE_PCT = 0.75;
export const GOLD_BROKEN_PCT = 3;
/** Gold tokens trading less than this in 24h are not judged: the price is too thin to trust. */
export const GOLD_MIN_VOLUME_USD = 100_000;
/** Some wrappers represent one gram, not one troy ounce. */
export const GRAMS_PER_TROY_OUNCE = 31.1034768;
/** A price within this share of (ounce reference / 31.1) is treated as gram-denominated. */
const GRAM_MATCH_TOLERANCE = 0.05;

function classify(devPct: number, wobble: number, broken: number): TrustVerdict {
  const d = Math.abs(devPct);
  if (d >= broken) return "broken";
  if (d >= wobble) return "wobbling";
  return "holding";
}

/** Daily closing-price record of a dollar stablecoin against $1.00. */
export function pegRecord(symbol: string, usdPoints: Point[]): PegRecord {
  const pts = usdPoints.filter(([, p]) => Number.isFinite(p) && p > 0);
  if (pts.length === 0) {
    return { symbol, days: 0, maxDeviationPct: 0, worstDate: null, worstPrice: null, daysBeyondWobble: 0, verdict: "unknown", reason: "No USD price history available." };
  }
  let worst = 0;
  let worstDate: string | null = null;
  let worstPrice: number | null = null;
  let beyond = 0;
  for (const [d, p] of pts) {
    const dev = (p - 1) * 100;
    if (Math.abs(dev) >= PEG_WOBBLE_PCT) beyond++;
    if (Math.abs(dev) > Math.abs(worst)) {
      worst = dev;
      worstDate = d;
      worstPrice = p;
    }
  }
  const verdict = classify(worst, PEG_WOBBLE_PCT, PEG_BROKEN_PCT);
  const maxDeviationPct = Math.round(worst * 1000) / 1000;
  const reason =
    verdict === "holding"
      ? `Never closed more than ${Math.abs(maxDeviationPct).toFixed(3)}% away from $1 across ${pts.length} daily closes.`
      : `Closed ${Math.abs(maxDeviationPct).toFixed(2)}% ${worst < 0 ? "below" : "above"} $1 on ${worstDate}; ${beyond} day(s) at or beyond ${PEG_WOBBLE_PCT}%.`;
  return { symbol, days: pts.length, maxDeviationPct, worstDate, worstPrice, daysBeyondWobble: beyond, verdict, reason };
}

interface RwaToken {
  symbol: string;
  name: string;
  price: number;
  issuer_name?: string | null;
  volume_24h?: number;
}

/** Returns the per-ounce price, converting when the token is clearly priced per gram. */
export function perOunce(price: number, ounceReference: number): { price: number; perGram: boolean } {
  const asOunce = price * GRAMS_PER_TROY_OUNCE;
  const perGram = Math.abs(asOunce / ounceReference - 1) <= GRAM_MATCH_TOLERANCE && Math.abs(price / ounceReference - 1) > 0.5;
  return perGram ? { price: asOunce, perGram: true } : { price, perGram: false };
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Compares each tokenised-gold wrapper with the median price of the liquid wrappers.
 * A wrapper far from its peers is not tracking gold, whatever its name says.
 */
export function goldParity(tokens: RwaToken[]): { reference: number | null; checks: GoldTokenCheck[] } {
  const liquid = tokens.filter((t) => Number.isFinite(t.price) && t.price > 0 && (t.volume_24h ?? 0) >= GOLD_MIN_VOLUME_USD);
  // First pass uses raw prices; gram-priced tokens sit far below and cannot move the median of the majority.
  const rough = liquid.length >= 2 ? median(liquid.map((t) => t.price)) : null;
  const reference = rough === null ? null : median(liquid.map((t) => perOunce(t.price, rough).price));
  const checks = tokens
    .filter((t) => Number.isFinite(t.price) && t.price > 0)
    .map((t): GoldTokenCheck => {
      const volume24h = t.volume_24h ?? 0;
      const base = { symbol: t.symbol, name: t.name, issuer: t.issuer_name ?? null, price: t.price, volume24h };
      if (reference === null) {
        return { ...base, deviationPct: 0, verdict: "unknown", reason: "Fewer than two liquid wrappers to compare against." };
      }
      const unit = perOunce(t.price, reference);
      const deviationPct = Math.round((unit.price / reference - 1) * 10000) / 100;
      const unitNote = unit.perGram ? " Priced per gram; compared per troy ounce." : "";
      if (volume24h < GOLD_MIN_VOLUME_USD) {
        return { ...base, deviationPct, verdict: "unknown", reason: `Under $${GOLD_MIN_VOLUME_USD.toLocaleString("en-US")} traded in 24h, too thin to judge.${unitNote}` };
      }
      const verdict = classify(deviationPct, GOLD_WOBBLE_PCT, GOLD_BROKEN_PCT);
      const side = deviationPct < 0 ? "below" : "above";
      return { ...base, deviationPct, verdict, reason: `${Math.abs(deviationPct).toFixed(2)}% ${side} the median of liquid gold wrappers.${unitNote}` };
    })
    .sort((a, b) => b.volume24h - a.volume24h);
  return { reference, checks };
}
