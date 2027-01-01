import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"

import { isProfileCharacterAvatarId } from "@/lib/profile-avatars"
import {
  readAccountStore,
  readAppValue,
  writeAppValue,
} from "@/lib/server/app-store"
import { getSignedInAccount } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type WatchData = {
  watchHistory: string
  watchHistoryEnabled: string
  watches: string
  watchProgress: Record<string, string>
  updated_at: string
  deletedItems?: Record<string, number>
}
type Profile = {
  id: string
  name: string
  avatar: string
  createdAt: string
  data: WatchData
}
type ProfileStore = { version: 1; profiles: Profile[]; activeProfileId: string }
const MAX_PROFILES = 5
const profileKey = (username: string) => `sidequests:profiles:v1:${username}`
const emptyWatchData = (): WatchData => ({
  watchHistory: "[]",
  watchHistoryEnabled: "true",
  watches: "[]",
  watchProgress: {},
  updated_at: new Date().toISOString(),
  deletedItems: {},
})
const safeProfile = ({ data: _data, ...profile }: Profile) => profile
const validName = (name: unknown) =>
  typeof name === "string" &&
  name.trim().length >= 1 &&
  name.trim().length <= 32
const validAvatar = (avatar: unknown) =>
  avatar === "default" || isProfileCharacterAvatarId(avatar)

async function loadProfiles(
  username: string,
  legacyData?: WatchData
): Promise<ProfileStore> {
  const current = await readAppValue<ProfileStore>(profileKey(username))
  if (current?.version === 1 && Array.isArray(current.profiles)) return current
  const accountStore = await readAccountStore()
  const accountLegacyData = accountStore.accounts?.[username]?.data as
    | WatchData
    | undefined
  const id = randomUUID()
  const initial: ProfileStore = {
    version: 1,
    activeProfileId: id,
    profiles: [
      {
        id,
        name: "Main",
        avatar: "default",
        createdAt: new Date().toISOString(),
        data: legacyData || accountLegacyData || emptyWatchData(),
      },
    ],
  }
  await writeAppValue(profileKey(username), initial)
  return initial
}
function validWatchData(value: unknown): value is Partial<WatchData> {
  if (!value || typeof value !== "object") return false
  const data = value as Record<string, unknown>
  if (
    data.watchHistory !== undefined &&
    (typeof data.watchHistory !== "string" ||
      data.watchHistory.length > 2_000_000)
  )
    return false
  if (
    data.watches !== undefined &&
    (typeof data.watches !== "string" || data.watches.length > 2_000_000)
  )
    return false
  if (
    data.watchHistoryEnabled !== undefined &&
    !["true", "false"].includes(String(data.watchHistoryEnabled))
  )
    return false
  if (
    data.watchProgress !== undefined &&
    (!data.watchProgress ||
      typeof data.watchProgress !== "object" ||
      Array.isArray(data.watchProgress) ||
      JSON.stringify(data.watchProgress).length > 2_000_000)
  )
    return false
  if (
    data.deletedItems !== undefined &&
    (!data.deletedItems ||
      typeof data.deletedItems !== "object" ||
      Array.isArray(data.deletedItems))
  )
    return false
  return true
}

export async function GET(request: NextRequest) {
  try {
    const account = await getSignedInAccount(request)
    if (!account)
      return NextResponse.json(
        { error: "Sign in to manage profiles." },
        { status: 401 }
      )
    const store = await loadProfiles(account.username)
    const action = request.nextUrl.searchParams.get("action") || "list"
    if (action === "list")
      return NextResponse.json({
        profiles: store.profiles.map(safeProfile),
        activeProfileId: store.activeProfileId,
      })
    if (action === "data") {
      const id =
        request.nextUrl.searchParams.get("profileId") || store.activeProfileId
      const profile = store.profiles.find((item) => item.id === id)
      if (!profile)
        return NextResponse.json(
          { error: "Profile not found." },
          { status: 404 }
        )
      return NextResponse.json({
        profile: safeProfile(profile),
        data: profile.data,
      })
    }
    return NextResponse.json(
      { error: "Unknown profile action." },
      { status: 400 }
    )
  } catch (error) {
    console.error("[Profiles] Read failed", error)
    return NextResponse.json(
      { error: "Profiles could not be loaded from durable storage." },
      { status: 503 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const account = await getSignedInAccount(request)
    if (!account)
      return NextResponse.json(
        { error: "Sign in to manage profiles." },
        { status: 401 }
      )
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >
    const store = await loadProfiles(account.username)
    const action = String(body.action || "")

    if (action === "create") {
      if (!validName(body.name))
        return NextResponse.json(
          { error: "Profile name must be 1–32 characters." },
          { status: 400 }
        )
      if (body.avatar !== undefined && !validAvatar(body.avatar))
        return NextResponse.json(
          { error: "Invalid profile avatar." },
          { status: 400 }
        )
      if (store.profiles.length >= MAX_PROFILES)
        return NextResponse.json(
          { error: `You can create up to ${MAX_PROFILES} profiles.` },
          { status: 409 }
        )
      const profileName = String(body.name).trim()
      const profileAvatar =
        typeof body.avatar === "string" ? body.avatar : "hero"
      const profile: Profile = {
        id: randomUUID(),
        name: profileName,
        avatar: profileAvatar,
        createdAt: new Date().toISOString(),
        data: emptyWatchData(),
      }
      store.profiles.push(profile)
      store.activeProfileId = profile.id
      await writeAppValue(profileKey(account.username), store)
      return NextResponse.json({
        profile: safeProfile(profile),
        activeProfileId: profile.id,
      })
    }

    const profileId = String(body.profileId || "")
    const profile = store.profiles.find((item) => item.id === profileId)
    if (!profile)
      return NextResponse.json({ error: "Profile not found." }, { status: 404 })
    if (action === "select") {
      store.activeProfileId = profile.id
      await writeAppValue(profileKey(account.username), store)
      return NextResponse.json({ activeProfileId: profile.id })
    }
    if (action === "rename") {
      if (!validName(body.name))
        return NextResponse.json(
          { error: "Profile name must be 1–32 characters." },
          { status: 400 }
        )
      profile.name = String(body.name).trim()
      if (body.avatar !== undefined) {
        if (!validAvatar(body.avatar))
          return NextResponse.json(
            { error: "Invalid profile avatar." },
            { status: 400 }
          )
        profile.avatar = String(body.avatar)
      }
      await writeAppValue(profileKey(account.username), store)
      return NextResponse.json({ profile: safeProfile(profile) })
    }
    if (action === "delete") {
      if (store.profiles.length <= 1)
        return NextResponse.json(
          { error: "Keep at least one profile." },
          { status: 409 }
        )
      store.profiles = store.profiles.filter((item) => item.id !== profile.id)
      if (store.activeProfileId === profile.id)
        store.activeProfileId = store.profiles[0].id
      await writeAppValue(profileKey(account.username), store)
      return NextResponse.json({
        profiles: store.profiles.map(safeProfile),
        activeProfileId: store.activeProfileId,
      })
    }
    if (action === "sync") {
      if (!validWatchData(body.data))
        return NextResponse.json(
          { error: "Invalid watch data." },
          { status: 400 }
        )
      const incoming = body.data as Partial<WatchData>
      const current = profile.data || emptyWatchData()
      profile.data = {
        ...current,
        ...incoming,
        watchProgress: {
          ...(current.watchProgress || {}),
          ...(incoming.watchProgress || {}),
        },
        deletedItems: {
          ...(current.deletedItems || {}),
          ...(incoming.deletedItems || {}),
        },
        updated_at: new Date().toISOString(),
      }
      store.activeProfileId = profile.id
      await writeAppValue(profileKey(account.username), store)
      return NextResponse.json({
        data: profile.data,
        syncedAt: profile.data.updated_at,
        profileId: profile.id,
      })
    }
    return NextResponse.json(
      { error: "Unknown profile action." },
      { status: 400 }
    )
  } catch (error) {
    console.error("[Profiles] Write failed", error)
    return NextResponse.json(
      {
        error: "The profile change could not be confirmed in durable storage.",
      },
      { status: 503 }
    )
  }
}
