"use client"

import { useClerk } from "@clerk/nextjs"
import { Loader2, LogOut } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { setSyncCredentials } from "@/lib/sync-config"
import { stopAutoSync } from "@/lib/auto-sync"

export function ClerkSignOutButton({ label = false }: { label?: boolean }) {
  const { signOut } = useClerk()
  const [pending, setPending] = useState(false)
  return (
    <Button
      size="sm"
      variant="outline"
      className={label ? "h-9 gap-2 px-3" : "h-7 px-2 text-[11px]"}
      disabled={pending}
      onClick={async () => {
        setPending(true)
        stopAutoSync()
        setSyncCredentials(null)
        await signOut({ redirectUrl: "/" })
      }}
      aria-label="Sign out"
    >
      {pending ? <Loader2 className="size-3 animate-spin" /> : <LogOut className="size-3" />}
      {label ? <span>Sign out</span> : null}
    </Button>
  )
}
