"use client"

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { ClerkProvider, useUser } from "@clerk/nextjs"

import type { AccountSummary } from "@/lib/cloud-account"
import { ProfileCompletionGate } from "@/components/profile-completion-gate"

type SessionAccount = AccountSummary & { clerkUserId: string }
type AuthState = {
  session: SessionAccount | null
  loading: boolean
  refresh: () => Promise<void>
}
const noRefresh = async () => undefined
export const AuthSessionContext = createContext<AuthState>({
  session: null,
  loading: false,
  refresh: noRefresh,
})

function ClerkSessionBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser()
  const [session, setSession] = useState<SessionAccount | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!isLoaded) return
    if (!isSignedIn || !user) {
      setSession(null)
      setLoading(false)
      window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
      return
    }

    const email =
      user.primaryEmailAddress?.emailAddress ||
      user.emailAddresses[0]?.emailAddress ||
      ""
    const fallbackSession: SessionAccount = {
      email,
      displayName:
        user.fullName ||
        user.firstName ||
        email.split("@")[0] ||
        "Nightfall member",
      username: user.username || user.id,
      clerkUserId: user.id,
      handle: "",
      avatarId: "hero",
      imageUrl: user.imageUrl || null,
      accountCode: "",
      createdAt: "",
      updatedAt: "",
    }
    setSession(fallbackSession)
    setLoading(false)
    window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
    try {
      const response = await fetch("/api/account?action=me", {
        cache: "no-store",
        credentials: "include",
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok)
        throw new Error(payload.error || "Account session lookup failed.")
      setSession((payload.account as SessionAccount | null) || fallbackSession)
    } catch {
      setSession(fallbackSession)
    }
    window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
  }, [isLoaded, isSignedIn, user])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const value = useMemo(
    () => ({ session, loading: !isLoaded || loading, refresh }),
    [session, isLoaded, loading, refresh]
  )
  return (
    <AuthSessionContext.Provider value={value}>
      {children}
      <ProfileCompletionGate />
    </AuthSessionContext.Provider>
  )
}

export function ClerkAuthProvider({
  children,
  enabled,
}: {
  children: ReactNode
  enabled: boolean
}) {
  if (!enabled)
    return (
      <AuthSessionContext.Provider
        value={{ session: null, loading: false, refresh: noRefresh }}
      >
        {children}
      </AuthSessionContext.Provider>
    )
  return (
    <ClerkProvider proxyUrl="/__clerk">
      <ClerkSessionBridge>{children}</ClerkSessionBridge>
    </ClerkProvider>
  )
}
