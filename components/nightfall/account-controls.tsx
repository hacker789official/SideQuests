"use client"

import * as React from "react"
import { ChevronRight, Zap } from "lucide-react"

import { cn } from "@/lib/utils"
import { useAuthSession } from "@/hooks/use-auth-session"
import { ProfileAvatar } from "@/components/profile-avatar"
import SyncDialog from "@/components/sync-dialog"

function useAccountDialog() {
  const [open, setOpen] = React.useState(false)
  return { open, setOpen }
}

function AccountAvatar({ size = "sm" }: { size?: "sm" | "md" }) {
  const { user } = useAuthSession()
  if (user) {
    return (
      <ProfileAvatar
        avatarId={user.avatarId}
        imageUrl={user.imageUrl}
        name={user.displayName}
        size={size}
        className="border border-[var(--nf-line-strong)]"
      />
    )
  }
  return (
    <span
      className={cn(
        "grid place-items-center rounded-full bg-white/[0.07] text-gold",
        size === "md" ? "size-11" : "size-9"
      )}
    >
      <Zap className={size === "md" ? "size-5" : "size-4"} />
    </span>
  )
}

/** Compact round account button for the phone top bar. */
export function AccountIconButton({ className }: { className?: string }) {
  const { user, loading } = useAuthSession()
  const { open, setOpen } = useAccountDialog()
  const label = loading
    ? "Checking account"
    : user
    ? `Account: ${user.handle ? `@${user.handle}` : user.displayName}`
    : "Sign in or sync"

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        title={label}
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full border border-[var(--nf-line)] bg-white/[0.04] transition hover:border-gold-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
          className
        )}
      >
        <AccountAvatar />
      </button>
      <SyncDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Full profile row pinned to the bottom of the desktop sidebar. */
export function AccountProfileRow() {
  const { user, loading } = useAuthSession()
  const { open, setOpen } = useAccountDialog()

  const name = loading
    ? "Loading…"
    : user
    ? user.displayName || "Nightfall member"
    : "Sign in"
  const detail = loading
    ? " "
    : user
    ? user.handle
      ? `@${user.handle}`
      : user.email || "Synced profile"
    : "Sync & account"

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full items-center gap-3 rounded-card p-2 text-left transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        aria-label={user ? "Open account and sync settings" : "Sign in or set up sync"}
      >
        <AccountAvatar size="md" />
        <span className="min-w-0 flex-1 xl:block hidden">
          <span className="block truncate text-sm font-bold text-nf-text">
            {name}
          </span>
          <span className="block truncate text-caption text-nf-muted">
            {detail}
          </span>
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-nf-faint transition-transform group-hover:translate-x-0.5 group-hover:text-gold xl:block" />
      </button>
      <SyncDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
