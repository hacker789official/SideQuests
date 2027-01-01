import { useContext } from "react"

import { AuthSessionContext } from "@/components/clerk-auth-provider"

export function useAuthSession() {
  const { session, loading, refresh } = useContext(AuthSessionContext)
  return { session, user: session, loading, refresh }
}
