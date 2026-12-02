import "server-only";
import sampleHistory from "../data/sample/history.json";
import sampleGold from "../data/sample/rwa-gold-latest.json";
import { CmcError, daysAgo, hasKey, history, keyInfo, rwaGoldLatest } from "./cmc";
import { type Currency } from "./currencies";
import { money } from "./format";
import { multiplySeries, rank, replayAsset, replayCash, seriesDates } from "./replay";
import { GOLD_BROKEN_PCT, GOLD_WOBBLE_PCT, PEG_BROKEN_PCT, PEG_WOBBLE_PCT, goldParity, pegRecord } from "./trust";
import type { GoldTokenCheck, PegRecord, Point, Receipt, ReplayResult, Series, TrustVerdict } from "./types";

export const ASSETS = [
  { key: "USDT", cmcId: 825, label: "USDT", kind: "stablecoin" as const },
  { key: "USDC", cmcId: 3408, label: "USDC", kind: "stablecoin" as const },
  { key: "PAXG", cmcId: 4705, label: "Tokenised gold (PAXG)", kind: "gold" as const },
  { key: "BTC", cmcId: 1, label: "Bitcoin", kind: "crypto" as const },
];

export interface HarbourInput {
  currency: Currency;
  monthlyAmount: number;
  start: string | null;
  mode: "auto" | "sample";
}

export interface HarbourResult {
  mode: "live" | "sample";
  currency: Currency;
  monthlyAmount: number;
  window: { start: string; end: string; days: number; clampedByPlan: boolean };
  options: (ReplayResult & { trust: TrustVerdict | null })[];
  verdict: { headline: string; detail: string; winner: string };
  trust: {
    stablecoins: PegRecord[];
    gold: { reference: number | null; checks: GoldTokenCheck[] };
    thresholds: { pegWobblePct: number; pegBrokenPct: number; goldWobblePct: number; goldBrokenPct: number };
  };
  plan: { monthlyLimit: number | null; creditsLeft: number | null } | null;
  receipts: (Receipt & { label: string })[];
  notes: string[];
}

export class HarbourError extends Error {
  constructor(public status: number, message: string, public hint?: string) {
    super(message);
  }
}

interface Loaded {
  mode: "live" | "sample";
  local: Record<string, Series>;
  usd: Record<string, Point[]>;
  gold: { tokens: any[]; receipt: Receipt };
  plan: HarbourResult["plan"];
  clamped: boolean;
  receipts: (Receipt & { label: string })[];
  notes: string[];
}

function loadSample(): Loaded {
  const S = sampleHistory.series as unknown as Record<string, Series>;
  const usdcNgn: Series = {
    ...S.USDC_USD,
    currency: "NGN",
    points: multiplySeries(S.USDC_USD.points, S.USDT_NGN.points),
    derived: "USDC in USD multiplied by USDT in NGN, date by date (assumes USDT at $1).",
  };
  const local = { USDT: S.USDT_NGN, USDC: usdcNgn, PAXG: S.PAXG_NGN, BTC: S.BTC_NGN };
  const goldAsset = (sampleGold as any).body.data.rwa_assets[0];
  const goldReceipt: Receipt = {
    endpoint: "/v5/real-world-assets/quotes/latest",
    request: (sampleGold as any).request,
    fetchedAt: (sampleGold as any).fetchedAt,
    mode: "sample",
    excerpt: { name: goldAsset.name, average_tokenized_price: goldAsset.average_tokenized_price, tokens: goldAsset.tokens.slice(0, 3) },
  };
  const rc = (label: string, s: Series): Receipt & { label: string } => {
    const r = s.receipt as any;
    return { label, endpoint: r.endpoint, request: r.request, fetchedAt: r.fetchedAt, creditCount: r.creditCount, mode: "sample", excerpt: { first: r.firstQuote, last: r.lastQuote } };
  };
  return {
    mode: "sample",
    local,
    usd: { USDC: S.USDC_USD.points },
    gold: { tokens: goldAsset.tokens, receipt: goldReceipt },
    plan: null,
    clamped: false,
    receipts: [
      rc("USDT in NGN, daily", S.USDT_NGN),
      rc("USDC in USD, daily (peg record)", S.USDC_USD),
      rc("PAXG in NGN, daily", S.PAXG_NGN),
      rc("BTC in NGN, daily", S.BTC_NGN),
      { label: "Tokenised gold wrappers, latest", ...goldReceipt },
    ],
    notes: [
      `SAMPLE mode: real CoinMarketCap responses captured on ${String(sampleHistory.capturedAt).slice(0, 10)}, not live data.`,
      "The sample has no USD series for USDT, so its peg record is not judged here. Live mode fetches it.",
    ],
  };
}

async function loadLive(currency: Currency): Promise<Loaded> {
  const receipts: (Receipt & { label: string })[] = [];
  const notes: string[] = [];
  let clamped = false;

  const localResults = await Promise.all(ASSETS.map((a) => history(a.cmcId, a.key, currency)));
  const local: Record<string, Series> = {};
  localResults.forEach((r, i) => {
    local[ASSETS[i].key] = r.series;
    if (r.clampedTo) clamped = true;
    receipts.push({ label: `${ASSETS[i].key} in ${currency}, daily`, ...r.series.receipt });
  });

  const usd: Record<string, Point[]> = {};
  for (const a of ASSETS.filter((x) => x.kind === "stablecoin")) {
    try {
      const r = await history(a.cmcId, a.key, "USD");
      usd[a.key] = r.series.points;
      receipts.push({ label: `${a.key} in USD, daily (peg record)`, ...r.series.receipt });
    } catch (e) {
      notes.push(`Peg record for ${a.key} unavailable: ${(e as Error).message}`);
    }
  }

  let gold: Loaded["gold"] = { tokens: [], receipt: { endpoint: "/v5/real-world-assets/quotes/latest", request: "", fetchedAt: "", mode: "live" } };
  try {
    const g = await rwaGoldLatest();
    gold = { tokens: g.tokens, receipt: g.receipt };
    receipts.push({ label: "Tokenised gold wrappers, latest", ...g.receipt });
  } catch (e) {
    notes.push(`Gold wrapper check unavailable: ${(e as Error).message}`);
  }

  let plan: HarbourResult["plan"] = null;
  try {
    const k = await keyInfo();
    plan = { monthlyLimit: k.monthlyLimit, creditsLeft: k.creditsLeft };
  } catch {
    /* plan info is optional */
  }
  if (clamped) notes.push("Your CoinMarketCap plan limits history, so the window starts later than requested.");
  return { mode: "live", local, usd, gold, plan, clamped, receipts, notes };
}

export async function buildHarbour(input: HarbourInput): Promise<HarbourResult> {
  const { currency, monthlyAmount } = input;
  const live = input.mode !== "sample" && hasKey();
  if (!live && currency !== "NGN") {
    throw new HarbourError(400, `Sample data only covers NGN.`, "Set CMC_API_KEY on the server to use live data for other currencies.");
  }

  const requestedStart = input.start ?? daysAgo(360);
  let data: Loaded;
  if (live) {
    try {
      data = await loadLive(currency);
    } catch (e) {
      if (e instanceof CmcError) {
        throw new HarbourError(502, `CoinMarketCap refused a request for ${currency}: ${e.message}`, `${e.request}${e.detail ? " — " + e.detail : ""}`);
      }
      throw new HarbourError(502, `Could not reach CoinMarketCap: ${(e as Error).message}`);
    }
  } else {
    data = loadSample();
  }

  const dates = seriesDates(Object.values(data.local));
  const first = dates[0];
  const start = requestedStart > first ? requestedStart : first;
  if (start > dates[dates.length - 1]) throw new HarbourError(400, `No data on or after ${start}.`);

  const results: ReplayResult[] = [replayCash(dates, monthlyAmount, start, currency)];
  for (const a of ASSETS) {
    const s = data.local[a.key];
    if (!s) continue;
    results.push(replayAsset(a.key, a.label, a.kind, s.points, monthlyAmount, start, s.derived));
  }

  const stablecoins = ASSETS.filter((a) => a.kind === "stablecoin").map((a) =>
    data.usd[a.key] ? pegRecord(a.key, data.usd[a.key].filter(([d]) => d >= start)) : pegRecord(a.key, []),
  );
  const gold = goldParity(data.gold.tokens);
  const trustOf = (key: string): TrustVerdict | null => {
    const peg = stablecoins.find((p) => p.symbol === key);
    if (peg) return peg.verdict;
    if (key === "PAXG") return gold.checks.find((c) => c.symbol === "PAXG")?.verdict ?? "unknown";
    return null;
  };

  const ranked = rank(results);
  const winner = ranked[0];
  const last = ranked[ranked.length - 1];
  const months = winner.deposits;
  const winnerTrust = trustOf(winner.key);
  const caveat = winnerTrust && winnerTrust !== "holding" ? ` Its trust check reads "${winnerTrust}", so treat that result with care.` : "";
  const headline =
    winner.key === "CASH"
      ? `Keeping ${currency} cash beat every option here.`
      : `${winner.label} held your savings best.`;
  const detail =
    `${money(monthlyAmount, currency)} a month for ${months} months is ${money(winner.contributed, currency)} put in. ` +
    `${winner.label} ended at ${money(winner.finalValue, currency)}; ${last.label} ended lowest at ${money(last.finalValue, currency)}.` +
    caveat;

  const timelineDates = winner.timeline.map((t) => t.date);
  return {
    mode: data.mode,
    currency,
    monthlyAmount,
    window: { start: timelineDates[0], end: timelineDates[timelineDates.length - 1], days: timelineDates.length, clampedByPlan: data.clamped },
    options: ranked.map((r) => ({ ...r, trust: trustOf(r.key) })),
    verdict: { headline, detail, winner: winner.key },
    trust: {
      stablecoins,
      gold,
      thresholds: { pegWobblePct: PEG_WOBBLE_PCT, pegBrokenPct: PEG_BROKEN_PCT, goldWobblePct: GOLD_WOBBLE_PCT, goldBrokenPct: GOLD_BROKEN_PCT },
    },
    plan: data.plan,
    receipts: data.receipts,
    notes: [
      ...data.notes,
      "Returns are nominal: they are not adjusted for inflation.",
      "CoinMarketCap's fiat rates can differ from the rate you actually get on the street or peer-to-peer.",
      "This is a replay of the past. It is not a forecast and not financial advice.",
    ],
  };
}
