import { auth, currentUser } from "@clerk/nextjs/server"

import {
  hasAccountStoreConfig as isAccountStoreConfigured,
  readAccountStore,
} from "@/lib/server/app-store"
import { readNightfallProfile } from "@/lib/server/sidequests-profile"

export type SignedInAccount = {
  username: string
  email: string
  displayName: string
  clerkUserId: string
  handle: string
  avatarId: string
  imageUrl: string | null
  legacyAccount?: Record<string, unknown>
}

export function hasAccountStoreConfig() {
  return isAccountStoreConfigured()
}

export async function getCurrentSignedInClerkUser() {
  const { isAuthenticated, userId } = await auth()
  if (!isAuthenticated || !userId) return null

  const user = await currentUser()
  if (!user || user.id !== userId) return null
  const primary = user.emailAddresses.find(
    (address) => address.id === user.primaryEmailAddressId
  )
  if (!primary || primary.verification?.status !== "verified") return null
  return { user, email: primary.emailAddress.trim().toLowerCase() }
}

/**
 * Resolve Clerk identity to the existing Nightfall identity by verified email.
 * Existing users keep their legacy username and profile/storage key. New users
 * use their immutable Clerk user ID as the stable account key.
 */
export async function getSignedInAccount(
  _request?: Request
): Promise<SignedInAccount | null> {
  const identity = await getCurrentSignedInClerkUser()
  if (!identity) return null
  const { user, email } = identity
  const store = await readAccountStore()
  const legacy = Object.values(store.accounts || {}).find(
    (account) =>
      typeof account.email === "string" &&
      account.email.trim().toLowerCase() === email
  ) as Record<string, unknown> | undefined
  const profile = readNightfallProfile(user.privateMetadata)
  const username =
    typeof legacy?.username === "string" ? legacy.username : user.id
  const clerkName = [user.firstName, user.lastName]
    .filter(Boolean)
    .join(" ")
    .trim()
  const displayName =
    profile.name ||
    (typeof legacy?.displayName === "string" && legacy.displayName.trim()
      ? legacy.displayName
      : clerkName || email.split("@")[0])

  return {
    username,
    email,
    displayName,
    clerkUserId: user.id,
    handle: profile.handle,
    avatarId: profile.avatarId,
    imageUrl: profile.avatarId === "photo" ? user.imageUrl : null,
    legacyAccount: legacy,
  }
}
