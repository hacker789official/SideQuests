"use client"

import Link from "next/link"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useAuthSession } from "@/hooks/use-auth-session"

interface SyncDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function SyncDialog({ open, onOpenChange }: SyncDialogProps) {
  const { user, loading } = useAuthSession()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-cyan-200/15 bg-slate-950/95 text-white">
        <DialogHeader>
          <DialogTitle>{user ? "Your SideQuests account" : "Sign in to SideQuests"}</DialogTitle>
        </DialogHeader>
        {user ? (
          <div className="space-y-3 text-sm text-slate-300">
            <p>Signed in as {user.email}. Your profiles and saved library sync through your account.</p>
            <Button className="w-full" onClick={() => onOpenChange(false)}>Done</Button>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-slate-300">
            <p>{loading ? "Checking your session…" : "Use Clerk to sign in or create an account. Existing SideQuests accounts are matched by verified email; any library already stored with that account will be preserved."}</p>
            <Button asChild className="w-full" disabled={loading}>
              <Link href="/sign-in" onClick={() => onOpenChange(false)}>Continue to sign in</Link>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
