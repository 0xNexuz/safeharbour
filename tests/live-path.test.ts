import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const KEY = "test-key-never-real-123";
const quote = (date: string, cur: string, price: number) => ({ timestamp: `${date}T00:00:00.000Z`, quote: { [cur]: { price } } });
const ok = (data: unknown) => new Response(JSON.stringify({ status: { error_code: 0, timestamp: "2026-12-02T00:00:00.000Z", credit_count: 1 }, data }), { status: 200 });
const fail = (http: number, code: number, message: string, detail?: string) =>
  new Response(JSON.stringify({ status: { error_code: code, error_message: message, error_detail: detail } }), { status: http });

function series(cur: string, n = 60, price = (i: number) => 100 + i) {
  return Array.from({ length: n }, (_, i) => quote(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), cur, price(i)));
}

let calls: { url: string; headers: Record<string, string> }[] = [];

beforeEach(() => {
  calls = [];
  process.env.CMC_API_KEY = KEY;
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.CMC_API_KEY;
});

function stub(handler: (url: URL) => Response) {
  vi.stubGlobal("fetch", async (input: string, init: any) => {
    calls.push({ url: String(input), headers: init?.headers ?? {} });
    return handler(new URL(String(input)));
  });
}

describe("history()", () => {
  it("sends the key only in a header and keeps it out of the receipt", async () => {
    stub((u) => ok({ "825": { id: 825, name: "Tether USDt", quotes: series(u.searchParams.get("convert")!) } }));
    const { history } = await import("../lib/cmc");
    const r = await history(825, "USDT", "NGN");
    expect(calls[0].headers["X-CMC_PRO_API_KEY"]).toBe(KEY);
    expect(calls[0].url).not.toContain(KEY);
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(r.series.points).toHaveLength(60);
    expect(r.series.receipt.request).toContain("id=825");
    expect(r.series.receipt.request).toContain("convert=NGN");
    expect(r.clampedTo).toBeNull();
  });

  it("always asks for the same fixed window", async () => {
    stub(() => ok({ "1": { id: 1, quotes: series("USD") } }));
    const { history, fixedWindow } = await import("../lib/cmc");
    await history(1, "BTC", "USD");
    const u = new URL(calls[0].url);
    expect(u.searchParams.get("time_start")).toBe(fixedWindow().start);
    expect(u.searchParams.get("time_end")).toBe(fixedWindow().end);
  });

  it("shortens the window once when the plan refuses the start date", async () => {
    let n = 0;
    stub(() => (n++ === 0 ? fail(400, 400, "Your plan allows 12 months of historical access. Please upgrade your plan or choose a startDate that is newer than 2025-12-01T07:46:16Z.") : ok({ "1": { id: 1, quotes: series("USD") } })));
    const { history } = await import("../lib/cmc");
    const r = await history(1, "BTC", "USD");
    expect(calls).toHaveLength(2);
    expect(r.clampedTo).toBe("2025-12-03");
    expect(new URL(calls[1].url).searchParams.get("time_start")).toBe("2025-12-03");
  });

  it("does not retry on a plan-gated endpoint and reports the reason", async () => {
    stub(() => fail(403, 1006, "Your API Key subscription plan doesn't support this endpoint."));
    const { history, CmcError } = await import("../lib/cmc");
    await expect(history(1, "BTC", "USD")).rejects.toBeInstanceOf(CmcError);
    expect(calls).toHaveLength(1);
  });

  it("rejects a response for the wrong asset instead of using it", async () => {
    stub(() => ok({ "999": { id: 999, quotes: series("USD") } }));
    const { history } = await import("../lib/cmc");
    await expect(history(1, "BTC", "USD")).rejects.toThrow(/No quotes for CMC id 1/);
  });

  it("rejects a response with no usable prices", async () => {
    stub(() => ok({ "1": { id: 1, quotes: [quote("2026-01-01", "USD", 0), quote("2026-01-02", "USD", Number.NaN)] } }));
    const { history } = await import("../lib/cmc");
    await expect(history(1, "BTC", "USD")).rejects.toThrow(/no USD prices/);
  });

  it("turns a network failure into a clean error without the key", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError(`connect failed for key ${KEY}`); });
    const { history } = await import("../lib/cmc");
    await expect(history(1, "BTC", "USD")).rejects.toSatisfy((e: Error) => !e.message.includes(KEY));
  });

  it("refuses to call anything without a key", async () => {
    delete process.env.CMC_API_KEY;
    stub(() => ok({}));
    const { history } = await import("../lib/cmc");
    await expect(history(1, "BTC", "USD")).rejects.toThrow(/CMC_API_KEY/);
    expect(calls).toHaveLength(0);
  });
});

describe("buildCompare()", () => {
  it("makes one call per currency plus three USD series, and survives one currency failing", async () => {
    stub((u) => {
      const cur = u.searchParams.get("convert")!;
      const id = Number(u.searchParams.get("id"));
      if (cur === "GHS") return fail(400, 400, "Invalid value for convert");
      if (cur === "USD") return ok({ [id]: { id, quotes: series("USD", 60, () => (id === 825 ? 1 : 1000)) } });
      return ok({ "825": { id: 825, quotes: series(cur, 60, (i) => 500 + i) } });
    });
    const { buildCompare } = await import("../lib/compare");
    const { CURRENCY_LIST } = await import("../lib/currencies");
    const r = await buildCompare();
    expect(r.available).toBe(true);
    expect(calls).toHaveLength(CURRENCY_LIST.length + 3);
    expect(r.rows).toHaveLength(CURRENCY_LIST.length);
    const ghs = r.rows.find((x) => x.currency === "GHS")!;
    expect(ghs.error).toContain("Invalid value");
    const ngn = r.rows.find((x) => x.currency === "NGN")!;
    expect(ngn.dollarMovePct).toBeGreaterThan(0);
    expect(ngn.winner).toBe("USDT");
    expect(JSON.stringify(r)).not.toContain(KEY);
  });

  it("reports unavailable without a key and makes no calls", async () => {
    delete process.env.CMC_API_KEY;
    stub(() => ok({}));
    const { buildCompare } = await import("../lib/compare");
    const r = await buildCompare();
    expect(r.available).toBe(false);
    expect(calls).toHaveLength(0);
  });
});
