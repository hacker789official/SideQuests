"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { AdBlockNotice } from "@/components/adblock-notice"
import { GridBg } from "@/components/grid-bg"
import { MobileBottomNav } from "@/components/mobile-bottom-nav"
import { ScrollTop } from "@/components/scroll-top"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/"
  const isAuthRoute = ["/sign-in", "/sign-up"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  if (isAuthRoute) {
    return <div className="min-h-screen">{children}</div>
  }

  return (
    <div
      className="relative flex min-h-screen flex-col theme-ocean"
      data-sq-theme="ocean"
      vaul-drawer-wrapper=""
    >
      <GridBg />
      <SiteHeader />
      <AdBlockNotice />
      <div className="relative flex-1 px-0 pb-24 pt-4 lg:pb-4">{children}</div>
      <SiteFooter />
      <MobileBottomNav />
      <ScrollTop />
    </div>
  )
}
