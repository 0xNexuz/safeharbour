import { describe, expect, it } from "vitest";
import history from "../data/sample/history.json";
import gold from "../data/sample/rwa-gold-latest.json";
import { depositDates, multiplySeries, rank, replayAsset, replayCash } from "../lib/replay";
import { goldParity, pegRecord } from "../lib/trust";
import type { Point } from "../lib/types";

const S = history.series as unknown as Record<string, { points: Point[] }>;

describe("depositDates", () => {
  it("takes the first available day of each month from the start date", () => {
    const dates = ["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-02", "2026-03-05"];
    expect(depositDates(dates, "2026-01-31")).toEqual(["2026-01-31", "2026-02-01", "2026-03-05"]);
  });
});

describe("replayAsset", () => {
  const flat: Point[] = [["2026-01-01", 10], ["2026-01-15", 10], ["2026-02-01", 10], ["2026-02-20", 10]];

  it("returns exactly what was put in when the price never moves", () => {
    const r = replayAsset("X", "X", "crypto", flat, 100, "2026-01-01");
    expect(r.contributed).toBe(200);
    expect(r.finalValue).toBe(200);
    expect(r.returnPct).toBe(0);
    expect(r.worstUnderwaterPct).toBe(0);
  });

  it("matches a hand-worked two-deposit example", () => {
    // 100 buys 10 units at 10; 100 buys 5 units at 20; 15 units at 30 = 450.
    const pts: Point[] = [["2026-01-01", 10], ["2026-02-01", 20], ["2026-02-28", 30]];
    const r = replayAsset("X", "X", "crypto", pts, 100, "2026-01-01");
    expect(r.finalValue).toBe(450);
    expect(r.returnPct).toBe(125);
  });

  it("records the worst point underwater", () => {
    const pts: Point[] = [["2026-01-01", 10], ["2026-01-10", 5], ["2026-01-20", 10]];
    const r = replayAsset("X", "X", "crypto", pts, 100, "2026-01-01");
    expect(r.worstUnderwaterPct).toBe(-50);
    expect(r.worstUnderwaterDate).toBe("2026-01-10");
  });

  it("rejects bad input instead of returning a number", () => {
    expect(() => replayAsset("X", "X", "crypto", flat, 0, "2026-01-01")).toThrow();
    expect(() => replayAsset("X", "X", "crypto", flat, 100, "2030-01-01")).toThrow();
  });

  it("ignores zero, negative and non-finite prices", () => {
    const pts: Point[] = [["2026-01-01", 10], ["2026-01-02", 0], ["2026-01-03", Number.NaN], ["2026-01-04", 10]];
    const r = replayAsset("X", "X", "crypto", pts, 100, "2026-01-01");
    expect(r.timeline).toHaveLength(2);
    expect(r.finalValue).toBe(100);
  });
});

describe("real captured CoinMarketCap data (naira, Dec 2025 to Dec 2026)", () => {
  const start = "2025-12-08";
  const amount = 50_000;
  const dates = S.USDT_NGN.points.map(([d]) => d);
  const cash = replayCash(dates, amount, start, "NGN");
  const usdt = replayAsset("USDT", "USDT", "stablecoin", S.USDT_NGN.points, amount, start);
  const btc = replayAsset("BTC", "Bitcoin", "crypto", S.BTC_NGN.points, amount, start);
  const paxg = replayAsset("PAXG", "PAX Gold", "gold", S.PAXG_NGN.points, amount, start);

  it("makes 13 monthly deposits in every option", () => {
    for (const r of [cash, usdt, btc, paxg]) {
      expect(r.deposits).toBe(13);
      expect(r.contributed).toBe(650_000);
    }
  });

  it("shows naira cash beating USDT, gold and BTC over this window", () => {
    const order = rank([cash, usdt, btc, paxg]).map((r) => r.key);
    expect(order[0]).toBe("CASH");
    expect(usdt.returnPct).toBeLessThan(0);
    expect(paxg.returnPct).toBeLessThan(usdt.returnPct);
    expect(btc.returnPct).toBeLessThan(paxg.returnPct);
  });

  it("derives USDC in naira from two CMC series", () => {
    const usdcNgn = multiplySeries(S.USDC_USD.points, S.USDT_NGN.points);
    expect(usdcNgn.length).toBe(359);
    const r = replayAsset("USDC", "USDC", "stablecoin", usdcNgn, amount, start);
    expect(Math.abs(r.returnPct - usdt.returnPct)).toBeLessThan(0.2);
  });
});

describe("pegRecord", () => {
  it("rates USDC as holding on the captured 12 months", () => {
    const r = pegRecord("USDC", S.USDC_USD.points);
    expect(r.verdict).toBe("holding");
    expect(Math.abs(r.maxDeviationPct)).toBeLessThan(0.1);
    expect(r.days).toBe(359);
  });

  it("flags a wobble and a break at the stated thresholds", () => {
    expect(pegRecord("X", [["2026-01-01", 1], ["2026-01-02", 0.994]]).verdict).toBe("wobbling");
    const broken = pegRecord("X", [["2026-01-01", 1], ["2026-01-02", 0.88], ["2026-01-03", 0.999]]);
    expect(broken.verdict).toBe("broken");
    expect(broken.worstDate).toBe("2026-01-02");
    expect(broken.daysBeyondWobble).toBe(1);
  });

  it("says unknown when there is no data", () => {
    expect(pegRecord("X", []).verdict).toBe("unknown");
  });
});

describe("goldParity", () => {
  const tokens = (gold as any).body.data.rwa_assets[0].tokens;

  it("judges the captured gold wrappers against their liquid peers", () => {
    const { reference, checks } = goldParity(tokens);
    expect(reference).toBeGreaterThan(1000);
    const paxg = checks.find((c) => c.symbol === "PAXG")!;
    expect(paxg.verdict).toBe("holding");
    expect(checks.length).toBe(tokens.length);
  });

  it("refuses to judge thin tokens and flags an outlier", () => {
    const { checks } = goldParity([
      { symbol: "A", name: "A", price: 100, volume_24h: 5_000_000 },
      { symbol: "B", name: "B", price: 100.2, volume_24h: 5_000_000 },
      { symbol: "C", name: "C", price: 90, volume_24h: 5_000_000 },
      { symbol: "D", name: "D", price: 70, volume_24h: 10 },
    ]);
    expect(checks.find((c) => c.symbol === "C")!.verdict).toBe("broken");
    expect(checks.find((c) => c.symbol === "D")!.verdict).toBe("unknown");
  });

  it("does not call a gram-priced wrapper broken", () => {
    const { checks } = goldParity(tokens);
    const cgo = checks.find((c) => c.symbol === "CGO")!;
    expect(cgo.verdict).toBe("holding");
    expect(cgo.reason).toContain("per gram");
    expect(Math.abs(cgo.deviationPct)).toBeLessThan(0.75);
  });

  it("still flags a wrapper that matches neither ounce nor gram pricing", () => {
    const { checks } = goldParity([
      { symbol: "A", name: "A", price: 3600, volume_24h: 5_000_000 },
      { symbol: "B", name: "B", price: 3602, volume_24h: 5_000_000 },
      { symbol: "C", name: "C", price: 3598, volume_24h: 5_000_000 },
      { symbol: "G", name: "G", price: 100, volume_24h: 5_000_000 },
    ]);
    expect(checks.find((c) => c.symbol === "G")!.verdict).toBe("broken");
  });

  it("says unknown when there is nothing to compare with", () => {
    const { reference, checks } = goldParity([{ symbol: "A", name: "A", price: 100, volume_24h: 5_000_000 }]);
    expect(reference).toBeNull();
    expect(checks[0].verdict).toBe("unknown");
  });
});
