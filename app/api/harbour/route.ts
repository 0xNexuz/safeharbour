import { NextResponse } from "next/server";
import { CURRENCIES, isCurrency } from "../../../lib/currencies";
import { HarbourError, buildHarbour } from "../../../lib/harbour";
import { clientKey, createLimiter } from "../../../lib/ratelimit";

export const dynamic = "force-dynamic";

const limit = createLimiter(60, 60_000);

export async function GET(req: Request) {
  const gate = limit(clientKey(req));
  if (!gate.ok) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } });
  }
  const q = new URL(req.url).searchParams;
  const currency = (q.get("currency") ?? "NGN").toUpperCase();
  const amountRaw = q.get("amount") ?? "50000";
  const amount = Number(amountRaw);
  const start = q.get("start");
  const mode = q.get("mode") === "sample" ? "sample" : "auto";

  if (!isCurrency(currency)) {
    return NextResponse.json({ error: `Unsupported currency. Use one of ${CURRENCIES.join(", ")}.` }, { status: 400 });
  }
  if (!/^\d+(\.\d+)?$/.test(amountRaw) || !Number.isFinite(amount) || amount <= 0 || amount > 1e12) {
    return NextResponse.json({ error: "amount must be a plain number greater than zero." }, { status: 400 });
  }
  if (start !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(Date.parse(start)))) {
    return NextResponse.json({ error: "start must be a real date in YYYY-MM-DD form." }, { status: 400 });
  }

  try {
    const result = await buildHarbour({ currency, monthlyAmount: amount, start, mode });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof HarbourError) return NextResponse.json({ error: e.message, hint: e.hint ?? null }, { status: e.status });
    return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
  }
}
