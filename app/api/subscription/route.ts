import { NextRequest, NextResponse } from "next/server"

import { getSignedInAccount } from "@/lib/server/sidequests-session"
import { getSubscription } from "@/lib/server/subscription-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  let account
  try {
    account = await getSignedInAccount(request)
    if (!account)
      return NextResponse.json(
        { account: null, subscription: null },
        { headers: { "Cache-Control": "no-store" } }
      )
    const subscription = await getSubscription(account.username)
    return NextResponse.json(
      {
        account: { username: account.username },
        subscription: subscription
          ? {
              status: subscription.status,
              plan: subscription.plan,
              currentPeriodEnd: subscription.currentPeriodEnd,
              cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
              entitled: subscription.entitled,
            }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch {
    return NextResponse.json(
      { error: "Subscription status is temporarily unavailable." },
      { status: 503 }
    )
  }
}
