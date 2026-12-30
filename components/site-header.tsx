"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Sparkles, Zap } from "lucide-react"

import { cn } from "@/lib/utils"
import { useAuthSession } from "@/hooks/use-auth-session"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ProfileAvatar } from "@/components/profile-avatar"
import { SearchInput } from "@/components/search-input"
import { SiteMenu } from "@/components/site-menu"
import { SiteNav } from "@/components/site-nav"
import { SiteSettings } from "@/components/site-settings"
import SyncDialog from "@/components/sync-dialog"

export const SiteHeader = () => {
  const pathname = usePathname()
  const { user, loading: accountLoading } = useAuthSession()
  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  if (pathname?.startsWith("/app")) {
    return null
  }

  const isFloatingHeaderPage =
    pathname === "/" || /^\/(movie|tv|person)\/\d+/.test(pathname || "")

  return (
    <header
      className={cn(
        "sq-site-header fixed inset-x-0 top-0 z-40 w-full transition-all duration-300",
        isFloatingHeaderPage
          ? "fixed border-b-0"
          : "border-b border-white/[0.08] bg-zinc-950/95 backdrop-blur-xl",
        isFloatingHeaderPage && isScrolled
          ? "border-b border-cyan-300/15 bg-zinc-950/90 shadow-[0_12px_40px_rgba(0,0,0,0.30)] backdrop-blur-xl"
          : isFloatingHeaderPage
          ? "border-transparent bg-gradient-to-b from-zinc-950/95 via-zinc-950/55 to-transparent"
          : ""
      )}
    >
      <div className="sq-site-header__inner container flex h-14 items-center gap-2 px-3 sm:h-16 sm:justify-between sm:gap-3 sm:px-4 lg:h-[4.5rem] lg:px-0">
        <Link
          href="/"
          aria-label="SideQuests home"
          className="sq-site-header__brand group flex shrink-0 items-center gap-2 text-sm font-black tracking-tight text-white"
        >
          <span className="group-hover:bg-cyan-300/20 flex size-8 items-center justify-center rounded-xl border border-cyan-200/35 bg-cyan-300/10 text-cyan-200 shadow-[0_0_22px_rgba(34,211,238,0.22)] transition sm:size-9">
            <Zap className="size-4 fill-current sm:size-[18px]" />
          </span>
          <span className="hidden sm:inline">
            Side<span className="text-cyan-300">Quests</span>
          </span>
        </Link>
        <SiteNav />

        <div className="flex min-w-0 flex-1 justify-end gap-1.5 sm:gap-2">
          <Suspense
            fallback={<Skeleton className="h-10 w-[min(14rem,50vw)] sm:w-60" />}
          >
            <SearchInput className="w-[min(8rem,33vw)] sm:w-56 lg:w-64 2xl:w-52" />
          </Suspense>

          <SiteSettings />

          <Link
            href="/subscribe"
            aria-label="SideQuests Membership"
            title="Membership"
            className="inline-flex size-9 shrink-0 items-center justify-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.06] text-cyan-100 transition hover:border-cyan-200/40 hover:bg-cyan-300/[0.12] sm:w-auto sm:px-3"
          >
            <Sparkles className="size-4" />
            <span className="hidden text-[11px] font-bold uppercase tracking-wider sm:inline">
              Membership
            </span>
          </Link>

          <Button
            variant="outline"
            size="icon"
            className="size-9 shrink-0 rounded-full border border-cyan-300/15 bg-white/[0.04] text-zinc-300 shadow-sm backdrop-blur-md transition-all hover:border-cyan-300/40 hover:bg-cyan-300/10 hover:text-cyan-100 active:scale-95"
            onClick={() => setShowSyncDialog(true)}
            title={
              accountLoading
                ? "Checking account"
                : user
                ? `Signed in as ${
                    user.handle ? `@${user.handle}` : user.displayName
                  }`
                : "Sign in"
            }
          >
            {user ? (
              <ProfileAvatar
                avatarId={user.avatarId}
                imageUrl={user.imageUrl}
                name={user.displayName}
                size="sm"
                className="border-cyan-200/30"
              />
            ) : (
              <span className="grid size-8 place-items-center rounded-full bg-cyan-300/10 text-cyan-100">
                <Zap className="size-4" />
              </span>
            )}
            <span className="sr-only">
              {accountLoading
                ? "Checking account"
                : user
                ? "Your account"
                : "Sign in"}
            </span>
          </Button>

          <div className="min-[1920px]:hidden">
            <SiteMenu />
          </div>
        </div>
      </div>

      <SyncDialog open={showSyncDialog} onOpenChange={setShowSyncDialog} />
    </header>
  )
}
