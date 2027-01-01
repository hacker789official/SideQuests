import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

import { readAppValue, writeAppValue } from "@/lib/server/app-store"
import {
  getClerkUserById,
  toPublicNightfallUser,
} from "@/lib/server/sidequests-directory"
import {
  isNightfallProfileComplete,
  readNightfallProfile,
} from "@/lib/server/sidequests-profile"
import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"
import {
  appendDirectMessage,
  areMutualFriends,
  isSafePlainText,
} from "@/lib/server/sidequests-social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const privateHeaders = { "Cache-Control": "private, no-store" }
const partyKey = (id: string) => `sidequests:watch-party:v1:${id}`
const sameOrigin = (request: NextRequest) => {
  const origin = request.headers.get("origin")
  return origin === request.nextUrl.origin
}

type PartyMessage = {
  id: string
  senderId: string
  text: string
  createdAt: string
}
type WatchParty = {
  id: string
  title: string
  mediaId: number
  mediaType: "movie" | "tv" | "anime"
  hostId: string
  guestId: string
  participants: string[]
  members: ReturnType<typeof toPublicNightfallUser>[]
  createdAt: string
  status: "waiting" | "countdown" | "ended"
  startAt: string | null
  readyIds: string[]
  messages: PartyMessage[]
}

async function currentIdentity() {
  const identity = await getCurrentSignedInClerkUser()
  if (!identity)
    return {
      error: NextResponse.json(
        { error: "Sign in with a verified email to use watch parties." },
        { status: 401, headers: privateHeaders }
      ),
    }
  if (
    !isNightfallProfileComplete(
      readNightfallProfile(identity.user.privateMetadata)
    )
  ) {
    return {
      error: NextResponse.json(
        {
          error:
            "Complete your Nightfall profile before joining a watch party.",
        },
        { status: 409, headers: privateHeaders }
      ),
    }
  }
  return { identity }
}

async function roomPayload(room: WatchParty, userId: string) {
  return { room, members: room.members || [], currentUserId: userId }
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await currentIdentity()
    if (authResult.error) return authResult.error
    const roomId = request.nextUrl.searchParams.get("id") || ""
    if (!/^[0-9a-f-]{36}$/i.test(roomId))
      return NextResponse.json(
        { error: "Invalid watch-party room." },
        { status: 400, headers: privateHeaders }
      )
    const room = await readAppValue<WatchParty>(partyKey(roomId))
    if (!room || !room.participants.includes(authResult.identity.user.id))
      return NextResponse.json(
        { error: "Watch-party room not found." },
        { status: 404, headers: privateHeaders }
      )
    const otherId =
      room.participants.find((id) => id !== authResult.identity.user.id) || ""
    if (!(await areMutualFriends(authResult.identity.user.id, otherId)))
      return NextResponse.json(
        {
          error:
            "This room is no longer available because the friendship ended.",
        },
        { status: 403, headers: privateHeaders }
      )
    return NextResponse.json(
      await roomPayload(room, authResult.identity.user.id),
      { headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Watch party] Read failed", error)
    return NextResponse.json(
      { error: "Watch party is temporarily unavailable." },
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
    const authResult = await currentIdentity()
    if (authResult.error) return authResult.error
    const userId = authResult.identity.user.id
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const action = String(body.action || "")

    if (action === "create") {
      const friendId = typeof body.friendId === "string" ? body.friendId : ""
      const mediaId = Number(body.mediaId)
      const mediaType = body.mediaType
      const title = typeof body.title === "string" ? body.title.trim() : ""
      if (
        !friendId ||
        friendId === userId ||
        !Number.isSafeInteger(mediaId) ||
        mediaId <= 0 ||
        !["movie", "tv", "anime"].includes(String(mediaType)) ||
        !isSafePlainText(title, 120)
      ) {
        return NextResponse.json(
          { error: "Choose a friend and valid movie, TV, or anime title." },
          { status: 400, headers: privateHeaders }
        )
      }
      if (!(await areMutualFriends(userId, friendId)))
        return NextResponse.json(
          { error: "Watch parties are available only with accepted friends." },
          { status: 403, headers: privateHeaders }
        )
      const [hostProfile, guestProfile] = await Promise.all([
        getClerkUserById(userId),
        getClerkUserById(friendId),
      ])
      if (!hostProfile || !guestProfile)
        return NextResponse.json(
          { error: "A participant account is unavailable." },
          { status: 404, headers: privateHeaders }
        )
      const id = randomUUID()
      const room: WatchParty = {
        id,
        title,
        mediaId,
        mediaType: mediaType as WatchParty["mediaType"],
        hostId: userId,
        guestId: friendId,
        participants: [userId, friendId],
        members: [
          toPublicNightfallUser(hostProfile),
          toPublicNightfallUser(guestProfile),
        ],
        createdAt: new Date().toISOString(),
        status: "waiting",
        startAt: null,
        readyIds: [userId],
        messages: [],
      }
      await writeAppValue(partyKey(id), room)
      const roomUrl = `/watch-party/${id}`
      await appendDirectMessage(
        userId,
        friendId,
        `Watch party invite: ${roomUrl} — ${title}`
      )
      return NextResponse.json({ id, roomUrl }, { headers: privateHeaders })
    }

    const roomId = typeof body.roomId === "string" ? body.roomId : ""
    if (!/^[0-9a-f-]{36}$/i.test(roomId))
      return NextResponse.json(
        { error: "Invalid watch-party room." },
        { status: 400, headers: privateHeaders }
      )
    const room = await readAppValue<WatchParty>(partyKey(roomId))
    if (!room || !room.participants.includes(userId))
      return NextResponse.json(
        { error: "Watch-party room not found." },
        { status: 404, headers: privateHeaders }
      )
    const otherId = room.participants.find((id) => id !== userId) || ""
    if (!(await areMutualFriends(userId, otherId)))
      return NextResponse.json(
        {
          error:
            "This room is no longer available because the friendship ended.",
        },
        { status: 403, headers: privateHeaders }
      )

    if (action === "ready") {
      room.readyIds = Array.from(new Set([...room.readyIds, userId]))
      await writeAppValue(partyKey(roomId), room)
      return NextResponse.json(await roomPayload(room, userId), {
        headers: privateHeaders,
      })
    }
    if (action === "start") {
      if (room.hostId !== userId)
        return NextResponse.json(
          { error: "Only the host can start the shared countdown." },
          { status: 403, headers: privateHeaders }
        )
      if (!room.participants.every((id) => room.readyIds.includes(id)))
        return NextResponse.json(
          { error: "Wait until both friends are ready." },
          { status: 409, headers: privateHeaders }
        )
      room.status = "countdown"
      room.startAt = new Date(Date.now() + 10_000).toISOString()
      await writeAppValue(partyKey(roomId), room)
      return NextResponse.json(await roomPayload(room, userId), {
        headers: privateHeaders,
      })
    }
    if (action === "message") {
      const text = typeof body.text === "string" ? body.text.trim() : ""
      if (!isSafePlainText(text, 500))
        return NextResponse.json(
          { error: "Room chat messages must be 1–500 plain-text characters." },
          { status: 400, headers: privateHeaders }
        )
      const since = Date.now() - 60_000
      if (
        room.messages.filter(
          (message) =>
            message.senderId === userId &&
            Date.parse(message.createdAt) >= since
        ).length >= 20
      )
        return NextResponse.json(
          { error: "Slow down and try again in a minute." },
          { status: 429, headers: privateHeaders }
        )
      room.messages.push({
        id: randomUUID(),
        senderId: userId,
        text,
        createdAt: new Date().toISOString(),
      })
      room.messages = room.messages.slice(-200)
      await writeAppValue(partyKey(roomId), room)
      return NextResponse.json(
        { message: room.messages[room.messages.length - 1] },
        { headers: privateHeaders }
      )
    }
    if (action === "end") {
      if (room.hostId !== userId)
        return NextResponse.json(
          { error: "Only the host can end this room." },
          { status: 403, headers: privateHeaders }
        )
      room.status = "ended"
      await writeAppValue(partyKey(roomId), room)
      return NextResponse.json({ ok: true }, { headers: privateHeaders })
    }
    return NextResponse.json(
      { error: "Unknown watch-party action." },
      { status: 400, headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Watch party] Write failed", error)
    return NextResponse.json(
      { error: "The watch-party action could not be saved." },
      { status: 503, headers: privateHeaders }
    )
  }
}
