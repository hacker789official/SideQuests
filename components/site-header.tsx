"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Heart } from "lucide-react"

import { cn } from "@/lib/utils"
import { SiteSettings } from "@/components/site-settings"
import { SearchTriggerButton } from "@/components/nightfall/search-command"
import { AccountIconButton } from "@/components/nightfall/account-controls"
import { KeyboardShortcuts } from "@/components/nightfall/keyboard-shortcuts"
import { pageTitleForPath } from "@/components/nightfall/nav-config"

export const SiteHeader = () => {
  const pathname = usePathname() || "/"
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const update = () => {
      const header = document.querySelector<HTMLElement>(".sq-site-header")
      if (header) {
        document.documentElement.style.setProperty(
          "--nf-header-h",
          `${header.offsetHeight}px`
        )
      }
    }
    update()
    window.addEventListener("resize", update)
    window.addEventListener("orientationchange", update)
    const t = window.setTimeout(update, 300)
    return () => {
      window.removeEventListener("resize", update)
      window.removeEventListener("orientationchange", update)
      window.clearTimeout(t)
    }
  }, [pathname])

  return (
    <header
      className={cn(
        "sq-site-header nf-topbar border-b transition-[background-color,border-color] duration-300",
        scrolled
          ? "border-[var(--nf-line)] bg-black/90 backdrop-blur-2xl"
          : "border-transparent bg-black/60 backdrop-blur-xl"
      )}
    >
      <div className="nf-container flex h-16 items-center gap-2 sm:gap-3">
        <Link
          href="/"
          aria-label="Nightfall home"
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/mark.png"
            alt=""
            className="size-8 drop-shadow-[0_0_12px_rgba(212,175,55,0.45)]"
          />
          <span className="hidden leading-none min-[420px]:block">
            <span className="block text-[16px] font-extrabold tracking-[-0.03em] text-nf-text">
              Nightfall
            </span>
            <span className="mt-0.5 block text-[8px] font-extrabold uppercase tracking-[0.3em] text-gold">
              A Batcave project
            </span>
          </span>
        </Link>

        <div className="hidden min-w-0 shrink-0 items-center gap-3 lg:flex">
          <span aria-hidden className="h-8 w-[3px] rounded-full bg-gold" />
          <p
            key={pathname}
            className="nf-fade-in truncate text-[15px] font-extrabold tracking-[-0.02em] text-nf-text"
          >
            {pageTitleForPath(pathname)}
          </p>
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:justify-center lg:px-6">
          <SearchTriggerButton variant="icon" className="sm:hidden" />
          <SearchTriggerButton variant="pill" className="hidden max-w-md sm:inline-flex" />
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Link
            href="/subscribe"
            aria-current={pathname === "/subscribe" ? "page" : undefined}
            className={cn(
              "mr-1 hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition sm:inline-flex",
              pathname === "/subscribe"
                ? "bg-gold text-gold-ink shadow-[0_8px_28px_rgba(212,175,55,0.4)]"
                : "border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold hover:bg-gold hover:text-gold-ink"
            )}
          >
            <Heart className="size-3.5" />
            Support
            <span className="hidden xl:inline">Nightfall</span>
          </Link>
          <KeyboardShortcuts />
          <SiteSettings />
          <AccountIconButton className="lg:hidden" />
        </div>
      </div>
    </header>
  )
}
