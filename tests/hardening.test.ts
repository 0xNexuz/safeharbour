import { describe, expect, it } from "vitest";
import { compareRow } from "../lib/compare-core";
import { CURRENCIES, isCurrency } from "../lib/currencies";
import { money, pct } from "../lib/format";
import { findAsset, quotesToPoints } from "../lib/parse";
import { divideSeries, replayAsset } from "../lib/replay";
import type { Point } from "../lib/types";

const days = (n: number): string[] =>
  Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));

describe("findAsset (CoinMarketCap response shapes)", () => {
  const quotes = [{ timestamp: "2026-01-01T00:00:00.000Z", quote: { NGN: { price: 10 } } }];
  it("reads the id-keyed object shape", () => {
    expect(findAsset({ "825": { id: 825, name: "Tether USDt", quotes } }, 825)?.name).toBe("Tether USDt");
  });
  it("reads the bare single-asset shape", () => {
    expect(findAsset({ id: 825, quotes }, 825)?.quotes).toHaveLength(1);
  });
  it("picks the right asset when a symbol lookup returns ticker collisions", () => {
    const data = { BTC: [{ id: 99999, name: "Impostor", quotes }, { id: 1, name: "Bitcoin", quotes }] };
    expect(findAsset(data, 1)?.name).toBe("Bitcoin");
  });
  it("returns null instead of the wrong asset", () => {
    expect(findAsset({ BTC: [{ id: 99999, quotes }] }, 1)).toBeNull();
    expect(findAsset({ id: 99999, quotes }, 1)).toBeNull();
    expect(findAsset(null, 1)).toBeNull();
    expect(findAsset("oops", 1)).toBeNull();
  });
});

describe("quotesToPoints", () => {
  it("drops missing, zero, negative, string and non-finite prices", () => {
    const q = [
      { timestamp: "2026-01-01T00:00:00.000Z", quote: { NGN: { price: 10 } } },
      { timestamp: "2026-01-02T00:00:00.000Z", quote: { NGN: { price: 0 } } },
      { timestamp: "2026-01-03T00:00:00.000Z", quote: { NGN: { price: -4 } } },
      { timestamp: "2026-01-04T00:00:00.000Z", quote: { NGN: { price: "12" } } },
      { timestamp: "2026-01-05T00:00:00.000Z", quote: { USD: { price: 1 } } },
      { timestamp: 123, quote: { NGN: { price: 5 } } },
      null,
    ];
    expect(quotesToPoints(q as any[], "NGN")).toEqual([["2026-01-01", 10]]);
  });
});

describe("best point", () => {
  it("records the highest point above money put in", () => {
    const pts: Point[] = [["2026-01-01", 10], ["2026-01-10", 15], ["2026-01-20", 9]];
    const r = replayAsset("X", "X", "crypto", pts, 100, "2026-01-01");
    expect(r.bestAheadPct).toBe(50);
    expect(r.bestAheadDate).toBe("2026-01-10");
    expect(r.worstUnderwaterPct).toBe(-10);
  });
});

describe("compareRow", () => {
  const d = days(90);
  const flat = (v: number): Point[] => d.map((x) => [x, v]);
  const usd = { USDT: flat(1), PAXG: flat(3600), BTC: flat(60000) };

  it("says stablecoins won where the dollar gained", () => {
    const local: Point[] = d.map((x, i) => [x, 1000 * (1 + i / 890)]); // dollar up 10%
    const row = compareRow("XXX", "Test", usd, local);
    expect(row.dollarMovePct).toBe(10);
    expect(row.winner).not.toBe("CASH");
    expect(row.returns.find((r) => r.key === "USDT")!.returnPct).toBeGreaterThan(0);
  });

  it("says local cash won where the dollar fell", () => {
    const local: Point[] = d.map((x, i) => [x, 1000 * (1 - i / 890)]);
    const row = compareRow("XXX", "Test", usd, local);
    expect(row.dollarMovePct).toBe(-10);
    expect(row.winner).toBe("CASH");
    expect(row.winnerLabel).toBe("Local cash");
  });

  it("does not let a USDT wobble leak into the exchange rate", () => {
    const wobble: Point[] = d.map((x, i) => [x, i === 40 ? 0.9 : 1]);
    const local: Point[] = d.map((x, i) => [x, 1000 * (i === 40 ? 0.9 : 1)]);
    const fx = divideSeries(local, wobble);
    expect(Math.max(...fx.map(([, p]) => p))).toBeCloseTo(1000, 6);
    expect(Math.min(...fx.map(([, p]) => p))).toBeCloseTo(1000, 6);
  });

  it("refuses to judge with too little data", () => {
    const row = compareRow("XXX", "Test", usd, [[d[0], 1000]]);
    expect(row.error).not.toBeNull();
    expect(row.winner).toBeNull();
  });
});

describe("currency allowlist and formatting", () => {
  it("accepts only listed codes", () => {
    expect(isCurrency("NGN")).toBe(true);
    expect(isCurrency("USD")).toBe(false);
    expect(isCurrency("ngn")).toBe(false);
    expect(isCurrency("NGN&convert=EUR")).toBe(false);
    expect(new Set(CURRENCIES).size).toBe(CURRENCIES.length);
  });
  it("never shows a bare dollar sign for a non-dollar currency", () => {
    expect(money(50000, "ARS")).toBe("ARS 50,000");
    expect(money(1000, "MXN")).toBe("MXN 1,000");
    expect(money(50000, "NGN")).toContain("50,000");
    expect(money(50000, "NGN")).not.toContain("$");
  });
  it("does not print minus zero", () => {
    expect(pct(-0.04)).toBe("0.0%");
    expect(pct(-0.06)).toBe("-0.1%");
    expect(pct(10.44)).toBe("+10.4%");
  });
});
