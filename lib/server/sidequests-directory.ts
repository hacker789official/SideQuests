import { clerkClient } from "@clerk/nextjs/server"

import { readSideQuestsProfile } from "@/lib/server/sidequests-profile"

export type SideQuestsDirectoryUser = {
  id: string
  firstName: string | null
  lastName: string | null
  imageUrl: string
  privateMetadata: Record<string, unknown>
}

function sideQuestsProfile(user: SideQuestsDirectoryUser) {
  return readSideQuestsProfile(user.privateMetadata)
}

export function toPublicSideQuestsUser(user: SideQuestsDirectoryUser) {
  const profile = sideQuestsProfile(user)
  const name =
    profile.name ||
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    "SideQuests member"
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
): Promise<SideQuestsDirectoryUser | null> {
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
    const users = page.data as unknown as SideQuestsDirectoryUser[]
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
): Promise<SideQuestsDirectoryUser | null> {
  try {
    const client = await clerkClient()
    const user = await client.users.getUser(id)
    return user as unknown as SideQuestsDirectoryUser
  } catch {
    return null
  }
}
