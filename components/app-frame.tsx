"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { AdBlockNotice } from "@/components/adblock-notice"
import { DownloadsProvider } from "@/components/downloads/downloads-provider"
import { GridBg } from "@/components/grid-bg"
import { MobileBottomNav } from "@/components/nightfall/mobile-nav"
import { ScrollTop } from "@/components/scroll-top"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { AppSidebar } from "@/components/nightfall/app-sidebar"
import { SearchCommandProvider } from "@/components/nightfall/search-command"

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/"
  const isAuthRoute = ["/sign-in", "/sign-up"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (isAuthRoute) {
    return <div className="min-h-dvh bg-nf-bg">{children}</div>
  }

  return (
    <DownloadsProvider>
      <SearchCommandProvider>
        <div className="relative min-h-dvh bg-nf-bg text-nf-text">
          <GridBg />

          <a
            href="#main-content"
            className="sr-only z-[100] rounded-full bg-gold px-5 py-3 text-sm font-extrabold text-gold-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
          >
            Skip to content
          </a>

          <AppSidebar />
          <SiteHeader />

          <div className="nf-main relative z-10 flex min-h-dvh flex-col">
            <main id="main-content" className="flex-1 outline-none" tabIndex={-1}>
              {children}
            </main>
            <SiteFooter />
          </div>

          <MobileBottomNav />
          <ScrollTop />
          <AdBlockNotice />
        </div>
      </SearchCommandProvider>
    </DownloadsProvider>
  )
}
