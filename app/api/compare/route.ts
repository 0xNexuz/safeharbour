import { NextResponse } from "next/server";
import { buildCompare } from "../../../lib/compare";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await buildCompare());
  } catch {
    return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
  }
}
