import { NextRequest, NextResponse } from "next/server"
import { clerkClient } from "@clerk/nextjs/server"

import {
  isSideQuestsProfileComplete,
  normalizeSideQuestsProfileInput,
  readSideQuestsProfile,
} from "@/lib/server/sidequests-profile"
import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const privateHeaders = { "Cache-Control": "private, no-store" }

export async function GET() {
  try {
    const identity = await getCurrentSignedInClerkUser()
    if (!identity) {
      return NextResponse.json(
        { error: "Sign in with a verified email to continue." },
        { status: 401, headers: privateHeaders }
      )
    }
    const profile = readSideQuestsProfile(identity.user.privateMetadata)
    return NextResponse.json(
      { profile, complete: isSideQuestsProfileComplete(profile) },
      { headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Account profile] Read failed", error)
    return NextResponse.json(
      { error: "Your profile could not be checked right now." },
      { status: 503, headers: privateHeaders }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const identity = await getCurrentSignedInClerkUser()
    if (!identity) {
      return NextResponse.json(
        { error: "Sign in with a verified email to continue." },
        { status: 401, headers: privateHeaders }
      )
    }
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const normalized = normalizeSideQuestsProfileInput(
      body.name,
      body.countryCode
    )
    if (!normalized) {
      return NextResponse.json(
        { error: "Enter a name (up to 60 characters) and choose a country." },
        { status: 400, headers: privateHeaders }
      )
    }

    const profile = { ...normalized, completedAt: new Date().toISOString() }
    const client = await clerkClient()
    await client.users.updateUserMetadata(identity.user.id, {
      privateMetadata: { sidequestsProfile: profile },
    })

    return NextResponse.json(
      { profile, complete: true },
      { headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Account profile] Save failed", error)
    return NextResponse.json(
      { error: "Your profile could not be saved. Please try again." },
      { status: 503, headers: privateHeaders }
    )
  }
}
