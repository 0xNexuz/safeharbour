import { NextResponse } from "next/server";
import { buildCompare } from "../../../lib/compare";
import { clientKey, createLimiter } from "../../../lib/ratelimit";

export const dynamic = "force-dynamic";

const limit = createLimiter(12, 60_000);

export async function GET(req: Request) {
  const gate = limit(clientKey(req));
  if (!gate.ok) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": String(gate.retryAfterSec) } });
  }
  try {
    return NextResponse.json(await buildCompare());
  } catch {
    return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
  }
}
