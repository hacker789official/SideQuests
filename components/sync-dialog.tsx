"use client"

import Link from "next/link"

import { useAuthSession } from "@/hooks/use-auth-session"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ClerkSignOutButton } from "@/components/clerk-sign-out-button"

interface SyncDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function SyncDialog({ open, onOpenChange }: SyncDialogProps) {
  const { user, loading } = useAuthSession()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-gold-200/15 bg-slate-950/95 text-white">
        <DialogHeader>
          <DialogTitle>
            {user ? "Your Nightfall account" : "Sign in to Nightfall"}
          </DialogTitle>
        </DialogHeader>
        {user ? (
          <div className="space-y-3 text-sm text-slate-300">
            <p>
              Signed in as {user.email || user.displayName || user.username}.
              Your profiles and saved library sync through your account.
            </p>
            <Button
              variant="outline"
              className="w-full border-gold-200/20 text-gold-100 hover:bg-gold-300/10"
              onClick={() => {
                onOpenChange(false)
                window.dispatchEvent(new Event("SIDEQUESTS_EDIT_PROFILE"))
              }}
            >
              Edit account details
            </Button>
            {user.isAdmin && (
              <Button
                asChild
                variant="outline"
                className="w-full border-gold-200/20 text-gold-100 hover:bg-gold-300/10"
              >
                <Link
                  href="/admin/accounts"
                  onClick={() => onOpenChange(false)}
                >
                  Open account report
                </Link>
              </Button>
            )}
            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => onOpenChange(false)}>
                Continue browsing
              </Button>
              <ClerkSignOutButton label />
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-slate-300">
            <p>
              {loading
                ? "Checking your session…"
                : "Use Clerk to sign in or create an account. Existing Nightfall accounts are matched by verified email; any library already stored with that account will be preserved."}
            </p>
            <Button asChild className="w-full" disabled={loading}>
              <Link href="/sign-in" onClick={() => onOpenChange(false)}>
                Continue to sign in
              </Link>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
