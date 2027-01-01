"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutGrid, Search } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  bottomNav,
  isNavActive,
  moreNav,
  primaryNav,
} from "@/components/nightfall/nav-config"
import { useSearchCommand } from "@/components/nightfall/search-command"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

export function MobileBottomNav() {
  const pathname = usePathname() || "/"
  const [moreOpen, setMoreOpen] = React.useState(false)
  const { openSearch } = useSearchCommand()

  const moreActive =
    !bottomNav.some((item) => isNavActive(pathname, item)) ||
    pathname.startsWith("/anime") ||
    pathname.startsWith("/manga") ||
    pathname.startsWith("/wrapped") ||
    pathname.startsWith("/search")

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5 border-t border-[var(--nf-line)] bg-[color-mix(in_srgb,var(--nf-surface)_88%,transparent)] px-1.5 pb-1 pt-1.5 backdrop-blur-2xl">
          {bottomNav.map((item) => {
            const active = isNavActive(pathname, item)
            const Icon = item.icon
            return (
              <Link
                key={item.label}
                href={item.href!}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 text-[10px] font-bold transition-colors active:scale-95",
                  active ? "text-gold" : "text-nf-faint hover:text-nf-text"
                )}
              >
                <Icon
                  className="size-[22px]"
                  strokeWidth={active ? 2.4 : 2}
                />
                <span className="leading-none">{item.label}</span>
              </Link>
            )
          })}

          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="More sections"
                aria-expanded={moreOpen}
                className={cn(
                  "flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 text-[10px] font-bold transition-colors active:scale-95",
                  moreActive ? "text-gold" : "text-nf-faint hover:text-nf-text"
                )}
              >
                <LayoutGrid className="size-[22px]" strokeWidth={moreActive ? 2.4 : 2} />
                <span className="leading-none">More</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[86dvh] overflow-y-auto">
              <SheetHeader className="px-1 pb-2 text-left">
                <SheetTitle className="text-title">Browse Nightfall</SheetTitle>
              </SheetHeader>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  openSearch()
                }}
                className="mb-3 flex h-12 w-full items-center gap-3 rounded-full border border-[var(--nf-line)] bg-white/[0.04] px-4 text-sm font-semibold text-nf-faint transition hover:border-gold-line hover:text-nf-text"
              >
                <Search className="size-5 text-gold" />
                Search movies, shows, anime, manga…
              </button>

              <div className="grid grid-cols-4 gap-1.5">
                {primaryNav
                  .filter((item) => item.href)
                  .map((item) => {
                    const Icon = item.icon
                    const active = isNavActive(pathname, item)
                    return (
                      <Link
                        key={item.label}
                        href={item.href!}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          "flex min-h-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-card border p-2 text-center transition active:scale-95",
                          active
                            ? "border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold"
                            : "border-[var(--nf-line)] bg-white/[0.02] text-nf-muted hover:border-[var(--nf-line-strong)] hover:text-nf-text"
                        )}
                      >
                        <Icon className="size-5" />
                        <span className="text-[10.5px] font-bold leading-tight">
                          {item.label}
                        </span>
                      </Link>
                    )
                  })}
              </div>

              <p className="px-1 pb-1 pt-5 text-[10px] font-extrabold uppercase tracking-[0.22em] text-nf-faint">
                More from Batcave
              </p>
              <div className="space-y-1">
                {moreNav.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.label}
                      href={item.href!}
                      onClick={() => setMoreOpen(false)}
                      className="flex min-h-[3rem] items-center gap-3 rounded-card px-3 py-2 text-sm font-bold text-nf-muted transition-colors hover:bg-white/[0.05] hover:text-nf-text"
                    >
                      <Icon className="size-[18px] text-gold/80" />
                      {item.label}
                    </Link>
                  )
                })}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </>
  )
}
