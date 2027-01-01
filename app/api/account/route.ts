import { NextRequest, NextResponse } from "next/server"

import { getSignedInAccount } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const emptyData = () => ({
  watchHistory: "[]",
  watchHistoryEnabled: "true",
  watches: "[]",
  watchProgress: {},
  updated_at: new Date().toISOString(),
  deletedItems: {},
})

export async function GET(request: NextRequest) {
  try {
    const action = request.nextUrl.searchParams.get("action") || "me"
    const account = await getSignedInAccount(request)
    if (action === "me") {
      if (!account) return NextResponse.json({ account: null })
      const legacy = account.legacyAccount || {}
      const adminEmail =
        process.env.SIDEQUESTS_ADMIN_EMAIL?.trim().toLowerCase()
      return NextResponse.json(
        {
          account: {
            email: account.email,
            displayName: account.displayName,
            username: account.username,
            clerkUserId: account.clerkUserId,
            handle: account.handle,
            avatarId: account.avatarId,
            imageUrl: account.imageUrl,
            isAdmin: Boolean(
              adminEmail && account.email.trim().toLowerCase() === adminEmail
            ),
            accountCode:
              typeof legacy.accountCode === "string" ? legacy.accountCode : "",
            createdAt:
              typeof legacy.createdAt === "string" ? legacy.createdAt : "",
            updatedAt:
              typeof legacy.updatedAt === "string" ? legacy.updatedAt : "",
          },
        },
        { headers: { "Cache-Control": "private, no-store" } }
      )
    }
    if (action === "data") {
      if (!account)
        return NextResponse.json(
          { error: "Sign in to continue." },
          { status: 401 }
        )
      const data =
        account.legacyAccount?.data &&
        typeof account.legacyAccount.data === "object"
          ? account.legacyAccount.data
          : emptyData()
      return NextResponse.json(
        { data },
        { headers: { "Cache-Control": "private, no-store" } }
      )
    }
    return NextResponse.json(
      { error: "Unknown account action." },
      { status: 400 }
    )
  } catch (error) {
    console.error("[Account] Clerk session lookup failed", error)
    return NextResponse.json(
      { error: "Account session is unavailable." },
      { status: 503 }
    )
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Username/PIN account endpoints are retired. Use Clerk sign-in; existing accounts are matched by verified email.",
    },
    { status: 410 }
  )
}
