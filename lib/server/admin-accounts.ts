import "server-only"
import { clerkClient } from "@clerk/nextjs/server"

import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"

type SidequestsProfile = {
  name?: unknown
  country?: unknown
}

export type AdminAccountRow = {
  name: string
  country: string
  email: string
  createdAt: string
  lastSignInAt: string
}

const asString = (value: unknown) =>
  typeof value === "string" ? value.trim() : ""

function asIsoDate(value: unknown): string {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? "" : value.toISOString()
  if (typeof value === "number" || typeof value === "string") {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? "" : date.toISOString()
  }
  return ""
}

/** Authorization is based only on the verified Clerk email resolved server-side. */
export async function isSidequestsAdmin(): Promise<boolean> {
  const configuredEmail =
    process.env.SIDEQUESTS_ADMIN_EMAIL?.trim().toLowerCase()
  if (!configuredEmail) return false

  try {
    const account = await getCurrentSignedInClerkUser()
    return Boolean(
      account?.email && account.email.trim().toLowerCase() === configuredEmail
    )
  } catch {
    return false
  }
}

/** Retrieve every Clerk user in batches, without exposing IDs or private credentials. */
export async function listAdminAccountRows(): Promise<AdminAccountRow[]> {
  const client = await clerkClient()
  const rows: AdminAccountRow[] = []
  const limit = 500
  let offset = 0

  while (true) {
    const result = await client.users.getUserListWithoutCount({ limit, offset })
    const users = result.data
    for (const user of users) {
      const metadata = user.privateMetadata?.sidequestsProfile
      const profile =
        metadata && typeof metadata === "object"
          ? (metadata as SidequestsProfile)
          : undefined
      const fallbackName = [user.firstName, user.lastName]
        .filter(Boolean)
        .join(" ")
        .trim()
      const email =
        user.emailAddresses.find(
          (address) => address.id === user.primaryEmailAddressId
        )?.emailAddress ??
        user.emailAddresses[0]?.emailAddress ??
        ""

      rows.push({
        name: asString(profile?.name) || fallbackName,
        // Country is intentionally sourced only from user-entered profile metadata.
        country: asString(profile?.country),
        email: email.trim(),
        createdAt: asIsoDate(user.createdAt),
        lastSignInAt: asIsoDate(user.lastSignInAt),
      })
    }
    if (users.length < limit) break
    offset += users.length
  }

  return rows
}
