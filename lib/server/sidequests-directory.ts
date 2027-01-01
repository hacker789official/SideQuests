import { clerkClient } from "@clerk/nextjs/server"

import { readNightfallProfile } from "@/lib/server/sidequests-profile"

export type NightfallDirectoryUser = {
  id: string
  firstName: string | null
  lastName: string | null
  imageUrl: string
  privateMetadata: Record<string, unknown>
}

function sideQuestsProfile(user: NightfallDirectoryUser) {
  return readNightfallProfile(user.privateMetadata)
}

export function toPublicNightfallUser(user: NightfallDirectoryUser) {
  const profile = sideQuestsProfile(user)
  const name =
    profile.name ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    "Nightfall member"
  return {
    id: user.id,
    handle: profile.handle,
    displayName: name,
    avatarId: profile.avatarId,
    imageUrl: profile.avatarId === "photo" ? user.imageUrl : null,
  }
}

export async function findClerkUserByHandle(
  handle: string
): Promise<NightfallDirectoryUser | null> {
  const normalizedHandle = handle.trim().replace(/^@/, "").toLowerCase()
  if (!/^[a-z0-9_]{3,20}$/.test(normalizedHandle)) return null
  const client = await clerkClient()
  const pageSize = 500
  const maxUsers = 10000
  for (let offset = 0; offset < maxUsers; offset += pageSize) {
    const page = await client.users.getUserListWithoutCount({
      limit: pageSize,
      offset,
    })
    const users = page.data as unknown as NightfallDirectoryUser[]
    const match = users.find(
      (user) => sideQuestsProfile(user).handle === normalizedHandle
    )
    if (match) return match
    if (users.length < pageSize) return null
  }
  return null
}

export async function getClerkUserById(
  id: string
): Promise<NightfallDirectoryUser | null> {
  try {
    const client = await clerkClient()
    const user = await client.users.getUser(id)
    return user as unknown as NightfallDirectoryUser
  } catch {
    return null
  }
}
