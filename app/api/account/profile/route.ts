import { NextRequest, NextResponse } from "next/server"
import { clerkClient } from "@clerk/nextjs/server"

import { findClerkUserByHandle } from "@/lib/server/sidequests-directory"
import {
  isNightfallProfileComplete,
  normalizeNightfallProfileInput,
  readNightfallProfile,
} from "@/lib/server/sidequests-profile"
import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const privateHeaders = { "Cache-Control": "private, no-store" }
const sameOrigin = (request: NextRequest) => {
  const origin = request.headers.get("origin")
  return origin === request.nextUrl.origin
}

export async function GET() {
  try {
    const identity = await getCurrentSignedInClerkUser()
    if (!identity) {
      return NextResponse.json(
        { error: "Sign in with a verified email to continue." },
        { status: 401, headers: privateHeaders }
      )
    }
    const profile = readNightfallProfile(identity.user.privateMetadata)
    return NextResponse.json(
      {
        profile,
        complete: isNightfallProfileComplete(profile),
        imageUrl: identity.user.imageUrl,
      },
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
    if (!sameOrigin(request)) {
      return NextResponse.json(
        { error: "Cross-origin request rejected." },
        { status: 403, headers: privateHeaders }
      )
    }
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
    const normalized = normalizeNightfallProfileInput(
      body.name,
      body.countryCode,
      body.handle,
      body.avatarId
    )
    if (!normalized) {
      return NextResponse.json(
        {
          error:
            "Enter a name and country, choose an avatar, and use a 3–20 character handle (letters, numbers, underscores).",
        },
        { status: 400, headers: privateHeaders }
      )
    }
    if (normalized.avatarId === "photo" && !identity.user.imageUrl) {
      return NextResponse.json(
        { error: "Upload your profile photo before selecting it." },
        { status: 400, headers: privateHeaders }
      )
    }
    const existingHandle = await findClerkUserByHandle(normalized.handle)
    if (existingHandle && existingHandle.id !== identity.user.id) {
      return NextResponse.json(
        { error: "That username is already taken. Choose another handle." },
        { status: 409, headers: privateHeaders }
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
