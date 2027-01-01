import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

import { readAppValue, writeAppValue } from "@/lib/server/app-store"
import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const privateHeaders = { "Cache-Control": "private, no-store" }
const keyFor = (userId: string) => `sidequests:replay-events:v1:${userId}`
type ReplayEvent = {
  id: string
  mediaId: number
  mediaType: "movie" | "tv" | "anime"
  title: string
  genres: string[]
  startedAt: string
  timeZone: string
}
const sameOrigin = (request: NextRequest) => {
  const origin = request.headers.get("origin")
  return origin === request.nextUrl.origin
}
function eventYear(event: ReplayEvent) {
  try {
    return Number(
      new Intl.DateTimeFormat("en", {
        timeZone: event.timeZone || "UTC",
        year: "numeric",
      }).format(new Date(event.startedAt))
    )
  } catch {
    return new Date(event.startedAt).getUTCFullYear()
  }
}

export async function GET(request: NextRequest) {
  try {
    const identity = await getCurrentSignedInClerkUser()
    if (!identity)
      return NextResponse.json(
        { error: "Sign in to view your Replay." },
        { status: 401, headers: privateHeaders }
      )
    const year = Number(
      request.nextUrl.searchParams.get("year") || new Date().getFullYear()
    )
    if (
      !Number.isInteger(year) ||
      year < 2020 ||
      year > new Date().getFullYear() + 1
    ) {
      return NextResponse.json(
        { error: "Choose a valid year." },
        { status: 400, headers: privateHeaders }
      )
    }
    const allEvents =
      (await readAppValue<ReplayEvent[]>(keyFor(identity.user.id))) || []
    const events = allEvents
      .filter((event) => eventYear(event) === year)
      .slice(-2500)
    return NextResponse.json({ year, events }, { headers: privateHeaders })
  } catch (error) {
    console.error("[Replay] Read failed", error)
    return NextResponse.json(
      { error: "Your Replay is temporarily unavailable." },
      { status: 503, headers: privateHeaders }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!sameOrigin(request))
      return NextResponse.json(
        { error: "Cross-origin request rejected." },
        { status: 403, headers: privateHeaders }
      )
    const identity = await getCurrentSignedInClerkUser()
    if (!identity)
      return NextResponse.json(
        { error: "Sign in to record a playback session." },
        { status: 401, headers: privateHeaders }
      )
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const mediaId = Number(body.mediaId)
    const mediaType = body.mediaType
    const title =
      typeof body.title === "string" ? body.title.trim().slice(0, 120) : ""
    if (
      !Number.isSafeInteger(mediaId) ||
      mediaId <= 0 ||
      !["movie", "tv", "anime"].includes(String(mediaType))
    ) {
      return NextResponse.json(
        { error: "Invalid playback details." },
        { status: 400, headers: privateHeaders }
      )
    }
    const genres = Array.isArray(body.genres)
      ? body.genres
          .filter((value): value is string => typeof value === "string")
          .map((value) => value.trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 8)
      : []
    let timeZone = "UTC"
    if (typeof body.timeZone === "string" && body.timeZone.length <= 80) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: body.timeZone })
        timeZone = body.timeZone
      } catch {
        timeZone = "UTC"
      }
    }
    const key = keyFor(identity.user.id)
    const events = (await readAppValue<ReplayEvent[]>(key)) || []
    const now = Date.now()
    const lastSameTitle = [...events]
      .reverse()
      .find(
        (event) => event.mediaId === mediaId && event.mediaType === mediaType
      )
    if (lastSameTitle && now - Date.parse(lastSameTitle.startedAt) < 60_000) {
      return NextResponse.json(
        { ok: true, deduplicated: true },
        { headers: privateHeaders }
      )
    }
    const event: ReplayEvent = {
      id: randomUUID(),
      mediaId,
      mediaType: mediaType as ReplayEvent["mediaType"],
      title:
        title ||
        `${
          mediaType === "tv" ? "TV" : mediaType === "anime" ? "Anime" : "Movie"
        } #${mediaId}`,
      genres,
      startedAt: new Date(now).toISOString(),
      timeZone,
    }
    await writeAppValue(key, [...events, event].slice(-2500))
    return NextResponse.json({ ok: true, event }, { headers: privateHeaders })
  } catch (error) {
    console.error("[Replay] Record failed", error)
    return NextResponse.json(
      { error: "This playback session could not be recorded." },
      { status: 503, headers: privateHeaders }
    )
  }
}
