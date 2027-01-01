"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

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
  const utility = moreNav.filter(
    (item) => item.label === "Membership" || item.label === "Downloads"
  )

  return (
    <aside
      aria-label="Primary sidebar"
      className="fixed inset-y-0 left-0 z-40 hidden w-rail flex-col border-r border-[var(--nf-line)] bg-[var(--nf-surface)]/95 backdrop-blur-2xl lg:flex xl:w-sidebar"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {/* Brand — the bat emblem is the brightest branded object, used once. */}
      <div className="flex h-16 shrink-0 items-center gap-3 px-4 xl:px-5">
        <Link
          href="/"
          aria-label="Nightfall home"
          className="flex items-center gap-3 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/mark.png"
            alt=""
            className="size-9 shrink-0 drop-shadow-[0_0_14px_rgba(214,174,58,0.35)]"
          />
          <span className="hidden whitespace-nowrap text-[17px] font-extrabold tracking-[-0.03em] text-nf-text xl:inline">
            Nightfall
          </span>
        </Link>
      </div>

      {/* Primary navigation */}
      <nav
        aria-label="Main"
        className="nf-no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-2 xl:px-4"
      >
        {primaryNav.map((item) => (
          <SidebarItem
            key={item.label}
            item={item}
            active={isNavActive(pathname, item)}
            onSearch={openSearch}
          />
        ))}

        <div
          className="mx-2 my-3 h-px bg-[var(--nf-line)]"
          aria-hidden="true"
        />

        <p className="hidden px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.22em] text-nf-faint xl:block">
          Explore
        </p>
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

      {/* Utility links + profile pinned to the bottom */}
      <div className="shrink-0 space-y-1 border-t border-[var(--nf-line)] p-3 xl:p-4">
        <div className="flex items-center justify-center gap-1 xl:justify-start">
          {utility.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.label}
                href={item.href!}
                title={item.label}
                aria-label={item.label}
                className={cn(
                  "flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-3 text-xs font-bold text-nf-muted transition-colors hover:bg-white/[0.06] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold xl:flex-none xl:justify-start"
                )}
              >
                <Icon className="size-[18px] shrink-0" />
                <span className="hidden xl:inline">{item.label}</span>
              </Link>
            )
          })}
        </div>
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
    "group relative flex h-12 w-full items-center justify-center gap-3 rounded-full px-0 text-[15px] font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold xl:justify-start xl:px-3.5",
    compact ? "xl:h-11 xl:text-sm" : "",
    active
      ? "bg-[var(--nf-gold-soft)] text-gold"
      : "text-nf-muted hover:bg-white/[0.05] hover:text-nf-text"
  )

  const content = (
    <>
      {active && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 hidden h-6 w-1 -translate-y-1/2 rounded-r-full bg-gold xl:block"
        />
      )}
      <Icon
        className={cn(
          "size-[21px] shrink-0 transition-transform duration-200 group-hover:scale-105",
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
