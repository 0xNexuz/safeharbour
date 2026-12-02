import type { Point } from "./types";

/**
 * quotes/historical returns different shapes for `id` and `symbol` lookups:
 * data.quotes, data[id].quotes, or data[SYMBOL] = [{id, quotes}, ...]. Find the asset with this CMC id.
 */
export function findAsset(data: unknown, cmcId: number): { name?: string; quotes: any[] } | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (Array.isArray(d.quotes) && (d.id === undefined || Number(d.id) === cmcId)) return d as any;
  for (const v of Object.values(d)) {
    const list = Array.isArray(v) ? v : [v];
    for (const a of list) {
      if (a && typeof a === "object" && Number(a.id) === cmcId && Array.isArray(a.quotes)) return a;
    }
  }
  return null;
}

/** Keeps only finite, positive prices; one point per quote. */
export function quotesToPoints(quotes: any[], currency: string): Point[] {
  const points: Point[] = [];
  for (const q of quotes ?? []) {
    const price = q?.quote?.[currency]?.price;
    const ts = q?.timestamp;
    if (typeof price === "number" && Number.isFinite(price) && price > 0 && typeof ts === "string") {
      points.push([ts.slice(0, 10), price]);
    }
  }
  return points;
}
