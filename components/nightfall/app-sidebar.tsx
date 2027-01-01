"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Download, Heart } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  isNavActive,
  moreNav,
  primaryNav,
  type NavItem,
} from "@/components/nightfall/nav-config"
import { useSearchCommand } from "@/components/nightfall/search-command"
import { AccountProfileRow } from "@/components/nightfall/account-controls"

const secondaryLabels = new Set([
  "Trending",
  "Cartoons",
  "Collections",
  "Friends & Watch Party",
])

export function AppSidebar() {
  const pathname = usePathname() || "/"
  const { openSearch } = useSearchCommand()
  const secondary = moreNav.filter((item) => secondaryLabels.has(item.label))
  const downloadsActive = isNavActive(pathname, {
    label: "Downloads",
    href: "/downloads",
    icon: Download,
  })

  return (
    <aside
      aria-label="Primary sidebar"
      className="fixed inset-y-0 left-0 z-40 hidden w-rail flex-col border-r border-[var(--nf-line)] bg-black lg:flex xl:w-sidebar"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="flex h-16 shrink-0 items-center px-4 xl:px-5">
        <Link
          href="/"
          aria-label="Nightfall home"
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/mark.png"
            alt=""
            className="size-9 shrink-0 drop-shadow-[0_0_14px_rgba(212,175,55,0.45)]"
          />
          <span className="hidden whitespace-nowrap leading-none xl:block">
            <span className="block text-[17px] font-extrabold tracking-[-0.03em] text-nf-text">
              Nightfall
            </span>
            <span className="mt-1 block text-[9px] font-extrabold uppercase tracking-[0.32em] text-gold">
              A Batcave project
            </span>
          </span>
        </Link>
      </div>

      <nav
        aria-label="Main"
        className="nf-no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-3 xl:px-4"
      >
        {primaryNav.map((item) => (
          <SidebarItem
            key={item.label}
            item={item}
            active={isNavActive(pathname, item)}
            onSearch={openSearch}
          />
        ))}

        <div className="mx-2 my-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-[var(--nf-line)]" />
          <span className="hidden text-[9px] font-extrabold uppercase tracking-[0.28em] text-nf-faint xl:block">
            Explore
          </span>
          <span className="h-px flex-1 bg-[var(--nf-line)] xl:hidden" />
        </div>

        {secondary.map((item) => (
          <SidebarItem
            key={item.label}
            item={item}
            active={isNavActive(pathname, item)}
            onSearch={openSearch}
            compact
          />
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-[var(--nf-line)] p-3 xl:p-4">
        <Link
          href="/downloads"
          aria-current={downloadsActive ? "page" : undefined}
          className={cn(
            "flex h-11 items-center justify-center gap-2.5 rounded-xl border px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold xl:justify-start",
            downloadsActive
              ? "border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold"
              : "border-[var(--nf-line)] bg-[var(--nf-surface)] text-nf-muted hover:border-[var(--nf-gold-line)] hover:text-gold"
          )}
        >
          <Download className="size-[18px] shrink-0" />
          <span className="hidden xl:inline">Downloads</span>
          <span className="hidden text-[9px] font-extrabold uppercase tracking-[0.2em] text-gold/70 xl:inline">
            Offline
          </span>
        </Link>
        <Link
          href="/subscribe"
          aria-current={pathname === "/subscribe" ? "page" : undefined}
          className={cn(
            "flex h-11 items-center justify-center gap-2.5 rounded-xl border px-3 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold xl:justify-start",
            pathname === "/subscribe"
              ? "border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold"
              : "border-[var(--nf-line)] bg-[var(--nf-surface)] text-nf-muted hover:border-[var(--nf-gold-line)] hover:text-gold"
          )}
        >
          <Heart className="size-[18px] shrink-0 text-gold" />
          <span className="hidden xl:inline">Support Nightfall</span>
          <span className="hidden text-[9px] font-extrabold uppercase tracking-[0.2em] text-gold/70 xl:inline">
            From ₹39/mo
          </span>
        </Link>
        <AccountProfileRow />
      </div>
    </aside>
  )
}

function SidebarItem({
  item,
  active,
  onSearch,
  compact = false,
}: {
  item: NavItem
  active: boolean
  onSearch: () => void
  compact?: boolean
}) {
  const Icon = item.icon
  const classes = cn(
    "group relative flex h-11 w-full items-center justify-center gap-3 rounded-xl px-0 text-[15px] font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold xl:justify-start xl:px-3.5",
    compact ? "xl:h-10 xl:text-sm" : "",
    active
      ? "bg-[var(--nf-surface-3)] text-gold"
      : "text-nf-muted hover:bg-[var(--nf-surface-2)] hover:text-nf-text"
  )

  const content = (
    <>
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 hidden h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-gold shadow-[0_0_10px_rgba(212,175,55,0.7)] xl:block"
        />
      )}
      <Icon
        className={cn(
          "size-[20px] shrink-0 transition-transform duration-200 group-hover:scale-105",
          active ? "text-gold" : "text-nf-muted group-hover:text-nf-text"
        )}
        strokeWidth={active ? 2.4 : 2}
      />
      <span className="hidden whitespace-nowrap xl:inline">{item.label}</span>
    </>
  )

  if (item.action === "search") {
    return (
      <button
        type="button"
        onClick={onSearch}
        aria-label="Search"
        title="Search ( / )"
        className={classes}
      >
        {content}
      </button>
    )
  }

  return (
    <Link
      href={item.href!}
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={classes}
    >
      {content}
    </Link>
  )
}
