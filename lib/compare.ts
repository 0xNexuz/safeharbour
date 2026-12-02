import "server-only";
import { CmcError, hasKey, history } from "./cmc";
import { type CompareResult, type CompareRow, USD_ASSETS, compareRow } from "./compare-core";
import { CURRENCY_LIST } from "./currencies";
import type { Point } from "./types";

export type { CompareResult, CompareRow };

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

/**
 * The same monthly plan in every offered currency.
 * Costs one upstream call per currency (USDT in that currency) plus three shared USD series;
 * local prices of gold and Bitcoin are derived as USD price x that day's FX rate.
 */
export async function buildCompare(): Promise<CompareResult> {
  if (!hasKey()) {
    return { available: false, note: "The comparison needs live data. Set CMC_API_KEY on the server.", window: null, rows: [] };
  }
  const usd: Record<string, Point[]> = {};
  try {
    for (const a of USD_ASSETS) usd[a.key] = (await history(a.cmcId, a.key, "USD")).series.points;
  } catch (e) {
    return { available: false, note: `Could not load USD prices: ${(e as Error).message}`, window: null, rows: [] };
  }

  const rows = await pool([...CURRENCY_LIST], 3, async (c): Promise<CompareRow> => {
    try {
      const local = (await history(825, "USDT", c.code)).series.points;
      return compareRow(c.code, c.name, usd, local);
    } catch (e) {
      const msg = e instanceof CmcError ? e.message : "request failed";
      return { currency: c.code, name: c.name, dollarMovePct: null, winner: null, winnerLabel: null, returns: [], error: msg };
    }
  });

  rows.sort((a, b) => (b.dollarMovePct ?? -Infinity) - (a.dollarMovePct ?? -Infinity));
  const dates = usd.USDT.map(([d]) => d);
  return {
    available: true,
    note: "Gold and Bitcoin here are their USD price multiplied by each day's exchange rate, taken from USDT's price in that currency. The main replay above fetches each local price directly, so figures can differ slightly.",
    window: { start: dates[0], end: dates[dates.length - 1] },
    rows,
  };
}
