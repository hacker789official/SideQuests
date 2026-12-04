import { auth, currentUser } from "@clerk/nextjs/server"
import { hasAccountStoreConfig as isAccountStoreConfigured, readAccountStore } from "@/lib/server/app-store"

export type SignedInAccount = {
  username: string
  email: string
  displayName: string
  clerkUserId: string
  legacyAccount?: Record<string, unknown>
}

export function hasAccountStoreConfig() {
  return isAccountStoreConfigured()
}

/**
 * Resolve Clerk identity to the existing SideQuests identity by verified email.
 * Existing users keep their username and profile/storage key. New users use
 * their immutable Clerk user ID as the stable account key.
 */
export async function getSignedInAccount(_request?: Request): Promise<SignedInAccount | null> {
  const { isAuthenticated, userId } = await auth()
  if (!isAuthenticated || !userId) return null

  const user = await currentUser()
  if (!user) return null
  const primary = user.emailAddresses.find((address) => address.id === user.primaryEmailAddressId)
  if (!primary || primary.verification?.status !== "verified") return null

  const email = primary.emailAddress.trim().toLowerCase()
  const store = await readAccountStore()
  const legacy = Object.values(store.accounts || {}).find((account) =>
    typeof account.email === "string" && account.email.trim().toLowerCase() === email
  ) as Record<string, unknown> | undefined
  const username = typeof legacy?.username === "string" ? legacy.username : userId
  const clerkName = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
  const displayName = typeof legacy?.displayName === "string" && legacy.displayName.trim()
    ? legacy.displayName
    : clerkName || email.split("@")[0]

  return { username, email, displayName, clerkUserId: userId, legacyAccount: legacy }
}
