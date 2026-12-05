"use client"

import { ClerkProvider, useUser } from "@clerk/nextjs"
import { createContext, useEffect, useMemo, useState, type ReactNode } from "react"
import type { AccountSummary } from "@/lib/cloud-account"

type SessionAccount = AccountSummary & { clerkUserId: string }
type AuthState = { session: SessionAccount | null; loading: boolean }
export const AuthSessionContext = createContext<AuthState>({ session: null, loading: false })

function ClerkSessionBridge({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser()
  const [session, setSession] = useState<SessionAccount | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    if (!isLoaded) return
    if (!isSignedIn || !user) {
      setSession(null)
      setLoading(false)
      window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
      return
    }
    setLoading(true)
    fetch("/api/account?action=me", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || "Account session lookup failed.")
        return payload.account as SessionAccount | null
      })
      .then((account) => {
        if (!active) return
        setSession(account)
        setLoading(false)
        window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
      })
      .catch(() => {
        if (!active) return
        setSession(null)
        setLoading(false)
        window.dispatchEvent(new Event("ACCOUNT_SESSION_UPDATED"))
      })
    return () => { active = false }
  }, [isLoaded, isSignedIn, user?.id])

  const value = useMemo(() => ({ session, loading: !isLoaded || loading }), [session, isLoaded, loading])
  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>
}

export function ClerkAuthProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  if (!enabled) return <AuthSessionContext.Provider value={{ session: null, loading: false }}>{children}</AuthSessionContext.Provider>
  return (
    <ClerkProvider proxyUrl="/__clerk">
      <ClerkSessionBridge>{children}</ClerkSessionBridge>
    </ClerkProvider>
  )
}
