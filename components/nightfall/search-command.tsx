"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Command } from "cmdk"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import {
  BookOpen,
  Compass,
  Film,
  Loader2,
  Search,
  Tv,
  User,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { primaryNav } from "@/components/nightfall/nav-config"

type SuggestionMediaType = "movie" | "tv" | "person" | "anime" | "manga"

type Suggestion = {
  id: number | string
  mediaType: SuggestionMediaType
  title: string
  subtitle: string
  posterUrl?: string | null
  href: string
}

type SearchResponse = {
  results?: Suggestion[]
}

const CommandItem = Command.Item

const RECENTS_KEY = "nightfall:recent-searches"
const RECENTS_LIMIT = 8

type SearchContextValue = {
  open: boolean
  setOpen: (open: boolean) => void
  openSearch: () => void
}

const SearchCommandContext = React.createContext<SearchContextValue | null>(null)

export function useSearchCommand(): SearchContextValue {
  const ctx = React.useContext(SearchCommandContext)
  if (!ctx) {
    // Safe fallback so the app never crashes if a control renders outside provider.
    return { open: false, setOpen: () => {}, openSearch: () => {} }
  }
  return ctx
}

export function SearchCommandProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)

  const openSearch = React.useCallback(() => setOpen(true), [])

  // Global shortcuts: Cmd/Ctrl+K and "/" open search from anywhere.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((value) => !value)
        return
      }
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const value = React.useMemo(() => ({ open, setOpen, openSearch }), [open, openSearch])

  return (
    <SearchCommandContext.Provider value={value}>
      {children}
      <SearchCommandDialog open={open} onOpenChange={setOpen} />
    </SearchCommandContext.Provider>
  )
}

const groupMeta: Record<
  SuggestionMediaType,
  { label: string; icon: React.ElementType }
> = {
  movie: { label: "Movies", icon: Film },
  tv: { label: "TV shows", icon: Tv },
  anime: { label: "Anime", icon: Compass },
  manga: { label: "Manga", icon: BookOpen },
  person: { label: "People", icon: User },
}

const groupOrder: SuggestionMediaType[] = [
  "movie",
  "tv",
  "anime",
  "manga",
  "person",
]

function readRecents(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENTS_KEY) || "[]")
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, RECENTS_LIMIT)
      : []
  } catch {
    return []
  }
}

function saveRecent(term: string) {
  const clean = term.trim()
  if (!clean) return
  try {
    const next = [clean, ...readRecents().filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(
      0,
      RECENTS_LIMIT
    )
    localStorage.setItem(RECENTS_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable — recents are optional */
  }
}

function SearchCommandDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<Suggestion[]>([])
  const [status, setStatus] = React.useState<"idle" | "loading" | "ready" | "error">("idle")
  const [recents, setRecents] = React.useState<string[]>([])

  React.useEffect(() => {
    if (open) {
      setRecents(readRecents())
      setQuery("")
      setResults([])
      setStatus("idle")
    }
  }, [open])

  // Debounced grouped autocomplete.
  React.useEffect(() => {
    const term = query.trim()
    if (term.length < 2) {
      setResults([])
      setStatus("idle")
      return
    }
    const controller = new AbortController()
    setStatus("loading")
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/autocomplete?q=${encodeURIComponent(term)}`,
          { signal: controller.signal, cache: "no-store" }
        )
        if (!response.ok) throw new Error("search failed")
        const payload = (await response.json()) as SearchResponse
        setResults(Array.isArray(payload.results) ? payload.results : [])
        setStatus("ready")
      } catch (error) {
        if ((error as Error).name === "AbortError") return
        setResults([])
        setStatus("error")
      }
    }, 200)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const go = React.useCallback(
    (href: string, termForRecent?: string) => {
      if (termForRecent) saveRecent(termForRecent)
      onOpenChange(false)
      router.push(href)
    },
    [router, onOpenChange]
  )

  const submitAll = () => {
    const term = query.trim()
    if (!term) return
    saveRecent(term)
    onOpenChange(false)
    router.push(`/search?q=${encodeURIComponent(term)}`)
  }

  const grouped = React.useMemo(() => {
    const map = new Map<SuggestionMediaType, Suggestion[]>()
    for (const item of results) {
      const list = map.get(item.mediaType) ?? []
      list.push(item)
      map.set(item.mediaType, list)
    }
    return groupOrder
      .map((type) => ({ type, items: map.get(type) ?? [] }))
      .filter((group) => group.items.length > 0)
  }, [results])

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-label="Search Nightfall"
          className="fixed left-1/2 top-[8dvh] z-[71] flex max-h-[84dvh] w-[calc(100%-1.25rem)] max-w-2xl -translate-x-1/2 flex-col overflow-hidden rounded-sheet border border-[var(--nf-line-strong)] bg-[var(--nf-surface)] shadow-sheet data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 sm:top-[12dvh]"
        >
          <DialogPrimitive.Title className="sr-only">
            Search movies, TV, anime, manga and people
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Type to search. Use arrow keys to move and Enter to open.
          </DialogPrimitive.Description>

          <Command
            shouldFilter={false}
            className="flex min-h-0 flex-1 flex-col"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.defaultPrevented) {
                // cmdk handles item selection; if nothing is highlighted, run full search.
                const selected = document.querySelector<HTMLElement>(
                  "[cmdk-item][aria-selected='true']"
                )
                if (!selected) submitAll()
              }
            }}
          >
            <div className="flex items-center gap-3 border-b border-[var(--nf-line)] px-4">
              <Search className="size-5 shrink-0 text-gold" aria-hidden />
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder="Search movies, shows, anime, manga, people…"
                aria-label="Search"
                className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-nf-text outline-none placeholder:text-nf-faint"
              />
              {status === "loading" ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-nf-muted" />
              ) : query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-nf-muted transition-colors hover:bg-white/[0.07] hover:text-nf-text"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <kbd className="hidden shrink-0 rounded-md border border-[var(--nf-line)] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-nf-muted sm:block">
                  ESC
                </kbd>
              )}
            </div>

            <Command.List className="nf-no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {query.trim().length < 2 ? (
                <EmptyState
                  recents={recents}
                  onPickRecent={(term) => setQuery(term)}
                  onNavigate={(href) => go(href)}
                />
              ) : status === "loading" && results.length === 0 ? (
                <SearchSkeleton />
              ) : status === "error" ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-nf-text">
                    Search is temporarily unavailable
                  </p>
                  <p className="mx-auto mt-1 max-w-xs text-caption text-nf-muted">
                    Check your connection and try again. You can still browse
                    from the menu.
                  </p>
                </div>
              ) : grouped.length === 0 ? (
                <div className="px-4 py-12 text-center">
                  <p className="text-sm font-semibold text-nf-text">
                    No matches for “{query.trim()}”
                  </p>
                  <p className="mx-auto mt-1 max-w-xs text-caption text-nf-muted">
                    Try a different title, or search the full catalog.
                  </p>
                  <button
                    type="button"
                    onClick={submitAll}
                    className="mt-4 inline-flex h-10 items-center rounded-full bg-gold px-5 text-sm font-bold text-gold-ink transition hover:bg-gold-strong"
                  >
                    Search all results
                  </button>
                </div>
              ) : (
                grouped.map((group) => {
                  const Meta = groupMeta[group.type]
                  return (
                    <Command.Group
                      key={group.type}
                      heading={
                        <span className="flex items-center gap-2 px-2 pb-1 pt-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-nf-faint">
                          <Meta.icon className="size-3.5" />
                          {Meta.label}
                        </span>
                      }
                    >
                      {group.items.map((item) => (
                        <CommandItem
                          key={`${item.mediaType}-${item.id}`}
                          value={`${item.mediaType}-${item.id}-${item.title}`}
                          onSelect={() => go(item.href, query.trim())}
                          className="flex cursor-pointer items-center gap-3 rounded-card px-2 py-2 outline-none data-[selected=true]:bg-white/[0.07]"
                        >
                          <span className="relative size-11 shrink-0 overflow-hidden rounded-media border border-[var(--nf-line)] bg-surface-2">
                            {item.posterUrl ? (
                              <Image
                                src={item.posterUrl}
                                alt=""
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : (
                              <span className="grid size-full place-items-center text-nf-faint">
                                <Meta.icon className="size-4" />
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-nf-text">
                              {item.title}
                            </span>
                            <span className="block truncate text-caption text-nf-muted">
                              {item.subtitle}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full border border-[var(--nf-line)] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-nf-faint">
                            {groupMeta[item.mediaType].label}
                          </span>
                        </CommandItem>
                      ))}
                    </Command.Group>
                  )
                })
              )}
            </Command.List>

            {query.trim().length >= 2 && grouped.length > 0 && (
              <div className="flex items-center justify-between gap-3 border-t border-[var(--nf-line)] px-4 py-2.5">
                <span className="hidden items-center gap-1.5 text-[11px] text-nf-faint sm:flex">
                  <kbd className="rounded border border-[var(--nf-line)] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold">↑↓</kbd>
                  to navigate
                  <kbd className="ml-2 rounded border border-[var(--nf-line)] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold">↵</kbd>
                  to open
                </span>
                <button
                  type="button"
                  onClick={submitAll}
                  className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--nf-line-strong)] px-4 text-xs font-bold text-nf-text transition hover:border-gold-line hover:text-gold"
                >
                  <Search className="size-3.5" />
                  See all results
                </button>
              </div>
            )}
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function EmptyState({
  recents,
  onPickRecent,
  onNavigate,
}: {
  recents: string[]
  onPickRecent: (term: string) => void
  onNavigate: (href: string) => void
}) {
  return (
    <div className="p-1">
      {recents.length > 0 && (
        <Command.Group
          heading={
            <span className="px-2 pb-1 pt-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-nf-faint">
              Recent searches
            </span>
          }
        >
          {recents.map((term) => (
            <CommandItem
              key={term}
              value={`recent-${term}`}
              onSelect={() => onPickRecent(term)}
              className="flex cursor-pointer items-center gap-3 rounded-card px-2 py-2.5 text-sm font-semibold text-nf-muted outline-none data-[selected=true]:bg-white/[0.07] data-[selected=true]:text-nf-text"
            >
              <Search className="size-4 text-nf-faint" />
              <span className="truncate">{term}</span>
            </CommandItem>
          ))}
        </Command.Group>
      )}

      <Command.Group
        heading={
          <span className="px-2 pb-1 pt-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-nf-faint">
            Browse
          </span>
        }
      >
        <div className="grid grid-cols-2 gap-1.5 p-1 sm:grid-cols-4">
          {primaryNav
            .filter((item) => item.href)
            .map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item.href!)}
                  className="flex min-h-[4.25rem] flex-col items-start justify-between gap-2 rounded-card border border-[var(--nf-line)] bg-white/[0.02] p-3 text-left transition hover:border-gold-line hover:bg-gold-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <Icon className="size-4 text-gold" />
                  <span className="text-xs font-bold text-nf-text">{item.label}</span>
                </button>
              )
            })}
        </div>
      </Command.Group>
    </div>
  )
}

function SearchSkeleton() {
  return (
    <div className="space-y-1 p-1" role="status" aria-label="Searching">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-card px-2 py-2">
          <div className="nf-skeleton size-11 rounded-media" />
          <div className="flex-1 space-y-2">
            <div className="nf-skeleton h-3.5 w-2/3" />
            <div className="nf-skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

// Re-export for convenience in the top bar trigger.
export function SearchTriggerButton({
  variant = "pill",
  className,
}: {
  variant?: "pill" | "icon"
  className?: string
}) {
  const { openSearch } = useSearchCommand()
  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={openSearch}
        aria-label="Search"
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-full border border-[var(--nf-line)] bg-white/[0.04] text-nf-text transition hover:border-gold-line hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
          className
        )}
      >
        <Search className="size-5" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={openSearch}
      className={cn(
        "group flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)]/80 px-4 text-left text-sm text-nf-faint transition hover:border-[var(--nf-line-strong)] hover:bg-[var(--nf-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
        className
      )}
    >
      <Search className="size-4 shrink-0 text-gold/80 transition group-hover:text-gold" />
      <span className="min-w-0 flex-1 truncate">Search titles, anime, manga…</span>
      <kbd className="hidden shrink-0 items-center gap-0.5 rounded-md border border-[var(--nf-line)] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-nf-muted md:flex">
        <span className="text-xs">⌘</span>K
      </kbd>
    </button>
  )
}
