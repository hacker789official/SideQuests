"use client"

import { Search } from "lucide-react"

import { useSearchCommand } from "@/components/nightfall/search-command"

export function NewSearchButton({ query }: { query?: string }) {
  const { openSearch } = useSearchCommand()
  return (
    <button
      type="button"
      onClick={openSearch}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-[var(--nf-line-strong)] bg-[var(--nf-surface)] px-5 text-sm font-bold text-nf-text transition hover:border-[var(--nf-gold-line)] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <Search className="size-4" />
      {query ? "New search" : "Search Nightfall"}
    </button>
  )
}
