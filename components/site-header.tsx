"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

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

  // Keep --nf-header-h equal to the real top bar height (legacy pages read it).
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
        "sq-site-header nf-topbar transition-[background-color,border-color] duration-300",
        scrolled
          ? "border-b border-[var(--nf-line)] bg-[color-mix(in_srgb,var(--nf-bg)_92%,transparent)] backdrop-blur-2xl"
          : "border-b border-transparent bg-[color-mix(in_srgb,var(--nf-bg)_68%,transparent)] backdrop-blur-xl"
      )}
    >
      <div className="nf-container flex h-16 items-center gap-2 sm:gap-3">
        {/* Mobile brand (the sidebar carries the brand on tablet/desktop) */}
        <Link
          href="/"
          aria-label="Nightfall home"
          className="flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/mark.png"
            alt=""
            className="size-8 drop-shadow-[0_0_12px_rgba(214,174,58,0.35)]"
          />
          <span className="hidden text-[16px] font-extrabold tracking-[-0.03em] text-nf-text min-[420px]:inline">
            Nightfall
          </span>
        </Link>

        {/* Desktop page title */}
        <div className="hidden min-w-0 shrink-0 lg:block">
          <p
            key={pathname}
            className="nf-fade-in truncate text-[15px] font-extrabold tracking-[-0.02em] text-nf-text"
          >
            {pageTitleForPath(pathname)}
          </p>
        </div>

        {/* Search */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:justify-center lg:px-6">
          <SearchTriggerButton
            variant="icon"
            className="sm:hidden"
          />
          <SearchTriggerButton
            variant="pill"
            className="hidden max-w-md sm:inline-flex"
          />
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <KeyboardShortcuts />
          <SiteSettings />
          <AccountIconButton className="lg:hidden" />
        </div>
      </div>
    </header>
  )
}
