export type Point = [date: string, price: number];

export interface Receipt {
  /** Endpoint path, e.g. /v2/cryptocurrency/quotes/historical */
  endpoint: string;
  /** Full request path with query string. Never contains the API key. */
  request: string;
  fetchedAt: string;
  creditCount?: number;
  /** "live" = called just now with the server key. "sample" = captured earlier, shipped with the repo. */
  mode: "live" | "sample";
  /** Small excerpt of the real response, so a reader can check the number. */
  excerpt?: unknown;
  note?: string;
}

export interface Series {
  cmcId: number;
  symbol: string;
  name: string;
  currency: string;
  points: Point[];
  receipt: Receipt;
  /** True when the series was computed from two CMC series instead of fetched directly. */
  derived?: string;
}

export interface TimelineStep {
  date: string;
  contributed: number;
  value: number;
}

export interface ReplayResult {
  key: string;
  label: string;
  kind: "cash" | "stablecoin" | "gold" | "crypto";
  contributed: number;
  finalValue: number;
  returnPct: number;
  /** Lowest point of value versus money put in, as a percentage (0 or negative). */
  worstUnderwaterPct: number;
  worstUnderwaterDate: string | null;
  /** Highest point of value versus money put in, as a percentage (0 or positive). */
  bestAheadPct: number;
  bestAheadDate: string | null;
  deposits: number;
  timeline: TimelineStep[];
  derived?: string;
}

export type TrustVerdict = "holding" | "wobbling" | "broken" | "unknown";

export interface PegRecord {
  symbol: string;
  days: number;
  maxDeviationPct: number;
  worstDate: string | null;
  worstPrice: number | null;
  daysBeyondWobble: number;
  verdict: TrustVerdict;
  reason: string;
}

export interface GoldTokenCheck {
  symbol: string;
  name: string;
  issuer: string | null;
  price: number;
  deviationPct: number;
  volume24h: number;
  verdict: TrustVerdict;
  reason: string;
}
