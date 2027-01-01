import { NextRequest, NextResponse } from "next/server"

import {
  findClerkUserByHandle,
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
  getDirectMessages,
  getSocialState,
  isSafePlainText,
  saveSocialState,
} from "@/lib/server/sidequests-social"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
const privateHeaders = { "Cache-Control": "private, no-store" }
const sameOrigin = (request: NextRequest) => {
  const origin = request.headers.get("origin")
  return origin === request.nextUrl.origin
}

async function requireIdentity() {
  const identity = await getCurrentSignedInClerkUser()
  if (!identity)
    return {
      error: NextResponse.json(
        { error: "Sign in with a verified email to use Friends." },
        { status: 401, headers: privateHeaders }
      ),
    }
  const profile = readNightfallProfile(identity.user.privateMetadata)
  if (!isNightfallProfileComplete(profile))
    return {
      error: NextResponse.json(
        { error: "Complete your Nightfall profile before using Friends." },
        { status: 409, headers: privateHeaders }
      ),
    }
  return { identity }
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireIdentity()
    if (authResult.error) return authResult.error
    const { identity } = authResult
    const action = request.nextUrl.searchParams.get("action") || "state"

    if (action === "search") {
      const raw = request.nextUrl.searchParams.get("username") || ""
      const handle = raw.trim().replace(/^@/, "").toLowerCase()
      if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
        return NextResponse.json(
          { error: "Enter a 3–20 character username." },
          { status: 400, headers: privateHeaders }
        )
      }
      const match = await findClerkUserByHandle(handle)
      if (!match || match.id === identity.user.id) {
        return NextResponse.json({ result: null }, { headers: privateHeaders })
      }
      return NextResponse.json(
        { result: toPublicNightfallUser(match) },
        { headers: privateHeaders }
      )
    }

    if (action === "messages") {
      const friendId = request.nextUrl.searchParams.get("with") || ""
      if (!(await areMutualFriends(identity.user.id, friendId))) {
        return NextResponse.json(
          { error: "Messages are available only between accepted friends." },
          { status: 403, headers: privateHeaders }
        )
      }
      return NextResponse.json(
        { messages: await getDirectMessages(identity.user.id, friendId) },
        { headers: privateHeaders }
      )
    }

    if (action !== "state")
      return NextResponse.json(
        { error: "Unknown social action." },
        { status: 400, headers: privateHeaders }
      )
    const state = await getSocialState(identity.user.id)
    const [friends, incoming, outgoing] = await Promise.all([
      Promise.all(
        state.friends.map(async (id) => {
          const user = await getClerkUserById(id)
          return user ? toPublicNightfallUser(user) : null
        })
      ),
      Promise.all(
        state.incoming.map(async (item) => {
          const user = await getClerkUserById(item.userId)
          return user
            ? { ...toPublicNightfallUser(user), createdAt: item.createdAt }
            : null
        })
      ),
      Promise.all(
        state.outgoing.map(async (item) => {
          const user = await getClerkUserById(item.userId)
          return user
            ? { ...toPublicNightfallUser(user), createdAt: item.createdAt }
            : null
        })
      ),
    ])
    return NextResponse.json(
      {
        friends: friends.filter(Boolean),
        incoming: incoming.filter(Boolean),
        outgoing: outgoing.filter(Boolean),
      },
      { headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Social] Read failed", error)
    return NextResponse.json(
      { error: "Friends data is temporarily unavailable." },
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
    const authResult = await requireIdentity()
    if (authResult.error) return authResult.error
    const userId = authResult.identity.user.id
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const action = String(body.action || "")
    const current = await getSocialState(userId)

    if (action === "request") {
      const handle =
        typeof body.username === "string"
          ? body.username.trim().replace(/^@/, "").toLowerCase()
          : ""
      if (!/^[a-z0-9_]{3,20}$/.test(handle))
        return NextResponse.json(
          { error: "Enter a valid username." },
          { status: 400, headers: privateHeaders }
        )
      const target = await findClerkUserByHandle(handle)
      if (!target || target.id === userId)
        return NextResponse.json(
          { error: "No other Nightfall member found with that username." },
          { status: 404, headers: privateHeaders }
        )
      if (await areMutualFriends(userId, target.id))
        return NextResponse.json(
          { error: "You are already friends." },
          { status: 409, headers: privateHeaders }
        )
      if (current.incoming.some((item) => item.userId === target.id))
        return NextResponse.json(
          {
            error: "That member already sent you a request. Accept it instead.",
          },
          { status: 409, headers: privateHeaders }
        )
      if (current.outgoing.some((item) => item.userId === target.id))
        return NextResponse.json(
          { error: "A request is already pending." },
          { status: 409, headers: privateHeaders }
        )
      const targetState = await getSocialState(target.id)
      if (current.outgoing.length >= 100 || targetState.incoming.length >= 100)
        return NextResponse.json(
          { error: "A friend-request limit was reached." },
          { status: 409, headers: privateHeaders }
        )
      const createdAt = new Date().toISOString()
      current.outgoing.push({ userId: target.id, createdAt })
      targetState.incoming.push({ userId, createdAt })
      await saveSocialState(userId, current)
      await saveSocialState(target.id, targetState)
      return NextResponse.json({ ok: true }, { headers: privateHeaders })
    }

    const friendId = typeof body.friendId === "string" ? body.friendId : ""
    if (!friendId || friendId === userId)
      return NextResponse.json(
        { error: "Choose a valid friend." },
        { status: 400, headers: privateHeaders }
      )
    const other = await getSocialState(friendId)

    if (action === "accept") {
      if (!current.incoming.some((item) => item.userId === friendId))
        return NextResponse.json(
          { error: "That request is no longer pending." },
          { status: 404, headers: privateHeaders }
        )
      current.incoming = current.incoming.filter(
        (item) => item.userId !== friendId
      )
      current.friends = Array.from(
        new Set([...current.friends, friendId])
      ).slice(0, 500)
      other.outgoing = other.outgoing.filter((item) => item.userId !== userId)
      other.friends = Array.from(new Set([...other.friends, userId])).slice(
        0,
        500
      )
      await saveSocialState(userId, current)
      await saveSocialState(friendId, other)
      return NextResponse.json({ ok: true }, { headers: privateHeaders })
    }

    if (action === "decline") {
      if (!current.incoming.some((item) => item.userId === friendId))
        return NextResponse.json(
          { error: "That request is no longer pending." },
          { status: 404, headers: privateHeaders }
        )
      current.incoming = current.incoming.filter(
        (item) => item.userId !== friendId
      )
      other.outgoing = other.outgoing.filter((item) => item.userId !== userId)
      await saveSocialState(userId, current)
      await saveSocialState(friendId, other)
      return NextResponse.json({ ok: true }, { headers: privateHeaders })
    }

    if (action === "remove") {
      if (!(await areMutualFriends(userId, friendId)))
        return NextResponse.json(
          { error: "Only an accepted friend can be removed." },
          { status: 404, headers: privateHeaders }
        )
      current.friends = current.friends.filter((id) => id !== friendId)
      other.friends = other.friends.filter((id) => id !== userId)
      current.incoming = current.incoming.filter(
        (item) => item.userId !== friendId
      )
      current.outgoing = current.outgoing.filter(
        (item) => item.userId !== friendId
      )
      other.incoming = other.incoming.filter((item) => item.userId !== userId)
      other.outgoing = other.outgoing.filter((item) => item.userId !== userId)
      await saveSocialState(userId, current)
      await saveSocialState(friendId, other)
      return NextResponse.json({ ok: true }, { headers: privateHeaders })
    }

    if (action === "message") {
      const text = typeof body.text === "string" ? body.text.trim() : ""
      if (!isSafePlainText(text, 1000))
        return NextResponse.json(
          { error: "Messages must be 1–1000 plain-text characters." },
          { status: 400, headers: privateHeaders }
        )
      if (!(await areMutualFriends(userId, friendId)))
        return NextResponse.json(
          { error: "Only accepted friends can message each other." },
          { status: 403, headers: privateHeaders }
        )
      const messages = await getDirectMessages(userId, friendId)
      const minuteAgo = Date.now() - 60_000
      if (
        messages.filter(
          (item) =>
            item.senderId === userId && Date.parse(item.createdAt) >= minuteAgo
        ).length >= 30
      )
        return NextResponse.json(
          { error: "Slow down and try again in a minute." },
          { status: 429, headers: privateHeaders }
        )
      const message = await appendDirectMessage(userId, friendId, text)
      return NextResponse.json({ message }, { headers: privateHeaders })
    }

    return NextResponse.json(
      { error: "Unknown social action." },
      { status: 400, headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Social] Write failed", error)
    return NextResponse.json(
      { error: "The social action could not be saved." },
      { status: 503, headers: privateHeaders }
    )
  }
}
