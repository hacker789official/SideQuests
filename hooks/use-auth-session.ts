import { useContext } from "react"
import { AuthSessionContext } from "@/components/clerk-auth-provider"

export function useAuthSession() {
  const { session, loading } = useContext(AuthSessionContext)
  return { session, user: session, loading }
}
