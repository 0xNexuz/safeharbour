import "server-only";
import { findAsset, quotesToPoints } from "./parse";
import type { Receipt, Series } from "./types";

const ROOT = "https://pro-api.coinmarketcap.com";

export class CmcError extends Error {
  constructor(
    public http: number,
    public code: string | number | null,
    message: string,
    public detail: string | null,
    public request: string,
  ) {
    super(message);
  }
}

export function hasKey(): boolean {
  return Boolean(process.env.CMC_API_KEY);
}

/**
 * One authenticated GET.
 * - The key travels only in a header and never appears in a receipt, a log or an error.
 * - Responses are stored in Next's Data Cache for `revalidateSeconds`, which survives across
 *   serverless instances. Without this, every cold start would spend API credits again.
 */
export async function cmcGet(path: string, params: Record<string, string | number>, revalidateSeconds: number): Promise<{ body: any; receipt: Receipt }> {
  const key = process.env.CMC_API_KEY;
  if (!key) throw new CmcError(0, null, "CMC_API_KEY is not set on the server.", null, path);
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const request = qs ? `${path}?${qs}` : path;

  let res: Response;
  try {
    res = await fetch(ROOT + request, {
      headers: { Accept: "application/json", "X-CMC_PRO_API_KEY": key },
      next: { revalidate: revalidateSeconds },
      signal: AbortSignal.timeout(25_000),
    });
  } catch (e) {
    throw new CmcError(0, null, `Network error calling CoinMarketCap: ${(e as Error).name}`, null, request);
  }
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON body is handled below */
  }
  const st = body?.status ?? {};
  if (!res.ok || Number(st.error_code)) {
    throw new CmcError(res.status, st.error_code ?? null, String(st.error_message ?? `HTTP ${res.status}`), st.error_detail ? String(st.error_detail) : null, request);
  }
  return {
    body,
    receipt: { endpoint: path, request, fetchedAt: st.timestamp ?? new Date().toISOString(), creditCount: st.credit_count, mode: "live" },
  };
}

const DAY = 86_400;

export function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
}

/** The app always asks for the same window, so a visitor cannot vary the upstream request. */
export function fixedWindow(): { start: string; end: string } {
  return { start: daysAgo(360), end: daysAgo(1) };
}

export interface HistoryResult {
  series: Series;
  /** Set when the plan refused the requested start and the window was shortened. */
  clampedTo: string | null;
}

/**
 * Daily closing prices for one asset in one currency over the fixed window.
 * If the plan's history limit refuses the start date, retries once from the earliest date the API names.
 */
export async function history(cmcId: number, symbol: string, currency: string): Promise<HistoryResult> {
  const path = "/v2/cryptocurrency/quotes/historical";
  const { start, end } = fixedWindow();
  const call = (from: string) => cmcGet(path, { id: cmcId, time_start: from, time_end: end, interval: "1d", convert: currency }, DAY);

  let clampedTo: string | null = null;
  let out;
  try {
    out = await call(start);
  } catch (e) {
    const m = e instanceof CmcError ? /newer than (\d{4}-\d{2}-\d{2})/.exec(`${e.message} ${e.detail ?? ""}`) : null;
    if (!m) throw e;
    const d = new Date(m[1] + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 2); // stay clear of the boundary
    clampedTo = d.toISOString().slice(0, 10);
    out = await call(clampedTo);
  }

  const asset = findAsset(out.body.data, cmcId);
  if (!asset) throw new CmcError(200, null, `No quotes for CMC id ${cmcId} in the response.`, null, out.receipt.request);
  const points = quotesToPoints(asset.quotes, currency);
  if (points.length === 0) throw new CmcError(200, null, `Response had no ${currency} prices for ${symbol}.`, null, out.receipt.request);

  return {
    clampedTo,
    series: {
      cmcId,
      symbol,
      name: asset.name ?? symbol,
      currency,
      points,
      receipt: { ...out.receipt, excerpt: { first: asset.quotes[0], last: asset.quotes[asset.quotes.length - 1] } },
    },
  };
}

export async function rwaGoldLatest(): Promise<{ tokens: any[]; averageTokenizedPrice: number | null; receipt: Receipt }> {
  const { body, receipt } = await cmcGet("/v5/real-world-assets/quotes/latest", { rwa_id: 1 }, 600);
  const asset = body?.data?.rwa_assets?.[0];
  if (!asset) throw new CmcError(200, null, "RWA response had no gold asset.", null, receipt.request);
  return {
    tokens: Array.isArray(asset.tokens) ? asset.tokens : [],
    averageTokenizedPrice: asset.average_tokenized_price ?? null,
    receipt: { ...receipt, excerpt: { name: asset.name, average_tokenized_price: asset.average_tokenized_price, tokens: (asset.tokens ?? []).slice(0, 3) } },
  };
}

export async function keyInfo(): Promise<{ monthlyLimit: number | null; creditsLeft: number | null }> {
  const { body } = await cmcGet("/v1/key/info", {}, 300);
  return {
    monthlyLimit: body?.data?.plan?.credit_limit_monthly ?? null,
    creditsLeft: body?.data?.usage?.current_month?.credits_left ?? null,
  };
}
