"use client"

import * as React from "react"
import Link from "next/link"
import {
  Bookmark,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Loader2,
  Play,
  Trash2,
  Tv,
  Film,
  Cloud,
} from "lucide-react"

import { getLocalWatchData, removeLocalWatchHistory } from "@/lib/local-watch-data"
import { removeFromWatchlist } from "@/lib/watch-data"
import { useAuthSession } from "@/hooks/use-auth-session"
import { cn } from "@/lib/utils"
import { MediaPoster } from "@/components/media-poster"
import { PosterCard } from "@/components/nightfall/poster-card"
import SyncDialog from "@/components/sync-dialog"

type MediaType = "movie" | "tv"

type Entry = {
  key: string
  id: number
  type: MediaType
  title: string
  poster: string | null
  year: string
  rating: number
  lastAt: number
  progress: number | null
  episode: string | null
  finished: boolean
  resumeHref: string
  detailHref: string
  inHistory: boolean
  inSaved: boolean
}

type TabKey = "watching" | "saved" | "finished" | "history"
type SortKey = "recent" | "title" | "year" | "rating"
type ViewKey = "grid" | "list"

const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
  { key: "watching", label: "Watching", icon: Play },
  { key: "saved", label: "Saved", icon: Bookmark },
  { key: "finished", label: "Finished", icon: CheckCircle2 },
  { key: "history", label: "History", icon: Clock },
]

function yearOf(item: any): string {
  const date = item.release_date || item.first_air_date
  return date ? String(date).slice(0, 4) : ""
}

function episodeMarkers(tvId: number): number {
  try {
    const map = JSON.parse(localStorage.getItem("sidequestsTvEpisodeProgress") || "{}")
    return Object.keys(map).filter((k) => k.startsWith(`${tvId}_`)).length
  } catch {
    return 0
  }
}

function buildEntries(): { history: Entry[]; saved: Entry[] } {
  const data = getLocalWatchData()

  let historyRaw: any[] = []
  let savedRaw: any[] = []
  try {
    historyRaw = JSON.parse(data.watchHistory || "[]")
  } catch {
    historyRaw = []
  }
  try {
    savedRaw = JSON.parse(data.watches || "[]")
  } catch {
    savedRaw = []
  }

  const progressMap = data.watchProgress || {}

  const history: Entry[] = historyRaw.map((item) => {
    const type: MediaType = item.media_type || item.mediaType || "movie"
    const id = Number(item.id)
    const title = item.title || item.name || "Untitled"
    const stored = (() => {
      try {
        const raw = progressMap[`${type}_${id}`]
        return raw ? (typeof raw === "string" ? JSON.parse(raw) : raw) : null
      } catch {
        return null
      }
    })()

    const totalEpisodes =
      item.number_of_episodes ||
      (Array.isArray(item.seasons)
        ? item.seasons
            .filter((s: any) => s.season_number > 0)
            .reduce((sum: number, s: any) => sum + (s.episode_count || 0), 0)
        : 0)
    const markers = type === "tv" ? episodeMarkers(id) : 0
    const progress =
      type === "tv" && totalEpisodes > 0 && markers > 0
        ? Math.min(0.99, markers / totalEpisodes)
        : null
    const episode =
      type === "tv" && stored?.season && stored?.episode
        ? `S${stored.season} · E${stored.episode}`
        : null
    const explicitFinished = Boolean(item.finished || item.completed || item.watched)
    const finished = explicitFinished || (progress !== null && progress >= 0.95)
    const lastAt =
      item.lastWatched || item.last_watched || item.watchedAt || item.watched_at || 0

    return {
      key: `h_${type}_${id}`,
      id,
      type,
      title,
      poster: item.poster_path ?? null,
      year: yearOf(item),
      rating: Number(item.vote_average || 0),
      lastAt,
      progress,
      episode,
      finished,
      resumeHref: `/${type}/${id}?from=history&autoplay=true`,
      detailHref: `/${type}/${id}`,
      inHistory: true,
      inSaved: false,
    }
  })

  const saved: Entry[] = savedRaw.map((item) => {
    const type: MediaType = item.media_type || item.mediaType || "movie"
    const id = Number(item.id)
    const title = item.title || item.name || "Untitled"
    return {
      key: `s_${type}_${id}`,
      id,
      type,
      title,
      poster: item.poster_path ?? null,
      year: yearOf(item),
      rating: Number(item.vote_average || 0),
      lastAt: item.addedAt || 0,
      progress: null,
      episode: null,
      finished: false,
      resumeHref: `/${type}/${id}`,
      detailHref: `/${type}/${id}`,
      inHistory: false,
      inSaved: true,
    }
  })

  return { history, saved }
}

export function LibraryView() {
  const { user } = useAuthSession()
  const [tab, setTab] = React.useState<TabKey>("watching")
  const [sort, setSort] = React.useState<SortKey>("recent")
  const [view, setView] = React.useState<ViewKey>("grid")
  const [history, setHistory] = React.useState<Entry[]>([])
  const [saved, setSaved] = React.useState<Entry[]>([])
  const [loading, setLoading] = React.useState(true)
  const [syncOpen, setSyncOpen] = React.useState(false)

  const load = React.useCallback(() => {
    const { history: h, saved: s } = buildEntries()
    setHistory(h)
    setSaved(s)
    setLoading(false)
  }, [])

  React.useEffect(() => {
    load()
    try {
      const savedView = localStorage.getItem("nightfall:library-view")
      if (savedView === "list" || savedView === "grid") setView(savedView)
    } catch {
      /* ignore */
    }
    window.addEventListener("WATCH_DATA_UPDATED", load)
    return () => window.removeEventListener("WATCH_DATA_UPDATED", load)
  }, [load])

  const changeView = (next: ViewKey) => {
    setView(next)
    try {
      localStorage.setItem("nightfall:library-view", next)
    } catch {
      /* ignore */
    }
  }

  const watching = history.filter((e) => !e.finished)
  const finished = history.filter((e) => e.finished)

  const counts: Record<TabKey, number> = {
    watching: watching.length,
    saved: saved.length,
    finished: finished.length,
    history: history.length,
  }

  const source: Entry[] =
    tab === "watching"
      ? watching
      : tab === "saved"
      ? saved
      : tab === "finished"
      ? finished
      : history

  const entries = React.useMemo(() => {
    const list = [...source]
    switch (sort) {
      case "title":
        return list.sort((a, b) => a.title.localeCompare(b.title))
      case "year":
        return list.sort((a, b) => (b.year || "0").localeCompare(a.year || "0"))
      case "rating":
        return list.sort((a, b) => b.rating - a.rating)
      default:
        return list.sort((a, b) => b.lastAt - a.lastAt)
    }
  }, [source, sort])

  const removeEntry = async (entry: Entry) => {
    if (entry.inHistory) removeLocalWatchHistory(entry.id, entry.type)
    if (entry.inSaved) await removeFromWatchlist(entry.id, entry.type)
    window.setTimeout(load, 120)
  }

  return (
    <div className="nf-container py-6 sm:py-10">
      {/* Header */}
      <header className="flex flex-col gap-5 border-b border-[var(--nf-line)] pb-7 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="mb-2 flex items-center gap-2 text-overline text-gold">
            <Bookmark className="size-3.5" /> Your library
          </p>
          <h1 className="text-page font-extrabold tracking-[-0.03em] text-nf-text">
            Everything you kept, in one quiet place.
          </h1>
          <p className="mt-3 text-body text-nf-muted">
            Continue a title, revisit what you saved, or clear your history.
            Your data stays on this device unless you turn on sync.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSyncOpen(true)}
          className="inline-flex h-12 shrink-0 items-center gap-3 self-start rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)] px-4 text-left transition hover:border-[var(--nf-gold-line)] md:self-auto"
        >
          <span
            className={cn(
              "size-2.5 rounded-full",
              user ? "bg-[var(--nf-success)]" : "bg-nf-faint"
            )}
          />
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-nf-text">
              {user ? "Synced profile" : "Sync & account"}
            </span>
            <span className="block max-w-[180px] truncate text-caption text-nf-muted">
              {user ? user.email || user.displayName : "This device only"}
            </span>
          </span>
          <Cloud className="size-4 text-gold" />
        </button>
      </header>

      {/* Controls */}
      <div className="flex flex-col gap-3 py-6 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Library sections"
          className="grid w-full grid-cols-4 gap-1 rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)] p-1 sm:flex sm:w-auto sm:max-w-full sm:overflow-x-auto"
        >
          {TABS.map((tabDef) => {
            const Icon = tabDef.icon
            const active = tab === tabDef.key
            return (
              <button
                key={tabDef.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setTab(tabDef.key)}
                className={cn(
                  "flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1 text-[11px] font-extrabold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:shrink-0 sm:gap-2 sm:px-4 sm:text-[13px] [&>svg]:hidden sm:[&>svg]:block",
                  active
                    ? "bg-gold text-gold-ink shadow-[0_8px_22px_-10px_rgba(214,174,58,0.7)]"
                    : "text-nf-muted hover:bg-white/[0.05] hover:text-nf-text"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{tabDef.label}</span>
                <span
                  className={cn(
                    "grid min-w-4 shrink-0 place-items-center rounded-full px-1 text-[9px] font-extrabold tabular-nums sm:min-w-5 sm:px-1.5 sm:text-[10px]",
                    active ? "bg-gold-ink/15 text-gold-ink" : "bg-white/[0.07] text-nf-muted"
                  )}
                >
                  {counts[tabDef.key]}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex h-11 items-center gap-2 rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)] px-4">
            <span className="text-caption font-bold uppercase tracking-wider text-nf-faint">
              Sort
            </span>
            <select
              aria-label="Sort library"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="h-full bg-transparent text-[13px] font-bold text-nf-text outline-none [&>option]:bg-[var(--nf-surface)]"
            >
              <option value="recent">Recent</option>
              <option value="title">Title A–Z</option>
              <option value="year">Newest year</option>
              <option value="rating">Highest rated</option>
            </select>
          </label>

          <div className="flex h-11 items-center rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)] p-1">
            <ViewButton active={view === "grid"} onClick={() => changeView("grid")} label="Grid view">
              <LayoutGrid className="size-4" />
            </ViewButton>
            <ViewButton active={view === "list"} onClick={() => changeView("list")} label="List view">
              <List className="size-4" />
            </ViewButton>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LibrarySkeleton view={view} />
      ) : entries.length === 0 ? (
        <LibraryEmpty tab={tab} />
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
          {entries.map((entry) => (
            <div key={entry.key} className="relative">
              <PosterCard
                href={tab === "saved" ? entry.detailHref : entry.resumeHref}
                title={entry.title}
                posterPath={entry.poster}
                year={entry.year}
                rating={entry.rating}
                progress={tab === "saved" ? null : entry.progress}
                badge={
                  entry.episode ? (
                    <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-extrabold text-gold backdrop-blur-sm tnum">
                      {entry.episode}
                    </span>
                  ) : null
                }
              />
              <RemoveButton
                onClick={() => void removeEntry(entry)}
                label={`Remove ${entry.title}`}
                className="absolute right-1.5 top-1.5 z-20"
              />
            </div>
          ))}
        </div>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <LibraryListRow
              key={entry.key}
              entry={entry}
              showProgress={tab !== "saved"}
              onRemove={() => void removeEntry(entry)}
            />
          ))}
        </ul>
      )}

      <SyncDialog open={syncOpen} onOpenChange={setSyncOpen} />
    </div>
  )
}

function ViewButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
        active ? "bg-gold text-gold-ink" : "text-nf-muted hover:text-nf-text"
      )}
    >
      {children}
    </button>
  )
}

function RemoveButton({
  onClick,
  label,
  className,
}: {
  onClick: () => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title="Remove"
      className={cn(
        "grid size-10 place-items-center rounded-full border border-white/10 bg-black/60 text-white/85 backdrop-blur-md transition hover:border-[hsl(var(--destructive))]/60 hover:bg-[hsl(var(--destructive))]/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
        className
      )}
    >
      <Trash2 className="size-4" />
    </button>
  )
}

function LibraryListRow({
  entry,
  showProgress,
  onRemove,
}: {
  entry: Entry
  showProgress: boolean
  onRemove: () => void
}) {
  const Icon = entry.type === "tv" ? Tv : Film
  return (
    <li className="group flex items-center gap-3 rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)]/70 p-2.5 transition-colors hover:border-[var(--nf-line-strong)] hover:bg-[var(--nf-surface)] sm:gap-4 sm:p-3">
      <Link
        href={entry.resumeHref}
        className="relative h-[76px] w-[52px] shrink-0 overflow-hidden rounded-media border border-[var(--nf-line)] bg-[var(--nf-surface-2)] sm:h-[88px] sm:w-[60px]"
        aria-label={`Open ${entry.title}`}
      >
        {entry.poster ? (
          <MediaPoster image={entry.poster} alt="" className="border-0" />
        ) : (
          <span className="grid size-full place-items-center text-nf-faint">
            <Icon className="size-5" />
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <Link href={entry.detailHref} className="block">
          <h3 className="truncate text-sm font-extrabold text-nf-text transition-colors group-hover:text-gold sm:text-[15px]">
            {entry.title}
          </h3>
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-nf-muted">
          <span className="inline-flex items-center gap-1 uppercase tracking-wider">
            <Icon className="size-3" />
            {entry.type === "tv" ? "Series" : "Movie"}
          </span>
          {entry.year && <span className="tnum">{entry.year}</span>}
          {entry.rating > 0 && (
            <span className="tnum font-bold text-nf-text/75">★ {entry.rating.toFixed(1)}</span>
          )}
          {entry.episode && (
            <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-bold text-gold tnum">
              {entry.episode}
            </span>
          )}
        </p>
        {showProgress && entry.progress !== null && (
          <div className="mt-2 flex items-center gap-2">
            <div className="nf-progress h-1 max-w-[220px]">
              <span style={{ width: `${Math.round(entry.progress * 100)}%` }} />
            </div>
            <span className="text-[10px] font-bold tabular-nums text-nf-faint">
              {Math.round(entry.progress * 100)}%
            </span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Link
          href={entry.resumeHref}
          aria-label={`Play ${entry.title}`}
          className="grid size-11 place-items-center rounded-full bg-gold text-gold-ink transition hover:bg-gold-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <Play className="size-5 fill-current" />
        </Link>
        <RemoveButton onClick={onRemove} label={`Remove ${entry.title}`} className="static" />
      </div>
    </li>
  )
}

function LibrarySkeleton({ view }: { view: ViewKey }) {
  if (view === "list") {
    return (
      <ul className="space-y-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <li key={i} className="flex items-center gap-4 rounded-card border border-[var(--nf-line)] p-3">
            <div className="nf-skeleton h-[88px] w-[60px] shrink-0 rounded-media" />
            <div className="flex-1 space-y-2">
              <div className="nf-skeleton h-4 w-1/2" />
              <div className="nf-skeleton h-3 w-1/3" />
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i}>
          <div className="nf-skeleton aspect-poster w-full rounded-media" />
          <div className="mt-2.5 space-y-1.5 px-0.5">
            <div className="nf-skeleton h-3.5 w-4/5" />
            <div className="nf-skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

function LibraryEmpty({ tab }: { tab: TabKey }) {
  const config: Record<
    TabKey,
    { icon: React.ElementType; title: string; body: string; cta: string; href: string }
  > = {
    watching: {
      icon: Play,
      title: "Nothing in progress yet",
      body: "Open a movie or series and it will appear here, ready to resume with your episode place kept.",
      cta: "Find something to watch",
      href: "/movie/popular",
    },
    saved: {
      icon: Bookmark,
      title: "Your saved list is empty",
      body: "Save titles with the bookmark on any poster or detail page and they will wait for you here.",
      cta: "Browse movies",
      href: "/movie/popular",
    },
    finished: {
      icon: CheckCircle2,
      title: "No finished titles yet",
      body: "When you reach the end of a series or complete tracked episodes, finished titles are collected here.",
      cta: "Continue a story",
      href: "/library",
    },
    history: {
      icon: Clock,
      title: "No watch history",
      body: "Titles you open are recorded on this device so you can find your way back. Start with something good.",
      cta: "Explore trending",
      href: "/trending/movie",
    },
  }
  const { icon: Icon, title, body, cta, href } = config[tab]
  return (
    <div className="flex min-h-[22rem] flex-col items-start justify-center gap-4 rounded-card border border-dashed border-[var(--nf-line-strong)] bg-[var(--nf-surface)]/50 p-8 sm:p-12">
      <span className="grid size-14 place-items-center rounded-card bg-[var(--nf-gold-soft)] text-gold">
        <Icon className="size-7" />
      </span>
      <h2 className="text-title text-nf-text">{title}</h2>
      <p className="max-w-md text-body text-nf-muted">{body}</p>
      <Link
        href={href}
        className="mt-1 inline-flex h-12 items-center gap-2 rounded-full bg-gold px-6 text-sm font-extrabold text-gold-ink transition hover:bg-gold-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        {cta}
      </Link>
    </div>
  )
}

// Re-export the loader icon for potential route-level loading UIs.
export { Loader2 }
