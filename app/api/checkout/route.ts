import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** Checkout is intentionally disabled until Nightfall explicitly launches paid plans. */
export async function POST() {
  return NextResponse.json(
    { error: "Checkout is currently disabled." },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  )
}
