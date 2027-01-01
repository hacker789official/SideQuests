"use client"

import * as React from "react"
import Link from "next/link"
import {
  Activity,
  BookOpen,
  Clapperboard,
  Film,
  Loader2,
  RefreshCw,
  Sparkles,
  Tv,
} from "lucide-react"

import { cn } from "@/lib/utils"

type ReplayEvent = {
  id: string
  mediaId: number
  mediaType: "movie" | "tv" | "anime"
  title: string
  genres: string[]
  startedAt: string
  timeZone?: string
}
type ReplayPayload = { year: number; events: ReplayEvent[] }

const currentYear = new Date().getFullYear()
const YEARS = Array.from(
  { length: Math.max(1, currentYear - 2023 + 1) },
  (_, index) => currentYear - index
)

const formatName = (type: ReplayEvent["mediaType"]) =>
  type === "tv" ? "Series" : type === "anime" ? "Anime" : "Movies"

export default function ReplayPage() {
  const [year, setYear] = React.useState(currentYear)
  const [data, setData] = React.useState<ReplayPayload | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState("")
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    fetch(`/api/wrapped?year=${year}`, {
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}))
        if (!response.ok)
          throw new Error(payload.error || "Replay could not be loaded.")
        return payload as ReplayPayload
      })
      .then((payload) => {
        if (active) setData(payload)
      })
      .catch((reason) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Replay could not be loaded."
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [year, reloadKey])

  const stats = React.useMemo(() => {
    const events = data?.events || []
    const unique = new Map<string, ReplayEvent>()
    const kinds = new Map<string, number>()
    const titles = new Map<
      string,
      { title: string; count: number; type: ReplayEvent["mediaType"] }
    >()
    const genres = new Map<string, number>()
    const months = new Map<number, number>()
    for (const event of events) {
      const key = `${event.mediaType}:${event.mediaId}`
      unique.set(key, event)
      kinds.set(event.mediaType, (kinds.get(event.mediaType) || 0) + 1)
      const item = titles.get(key) || {
        title: event.title,
        count: 0,
        type: event.mediaType,
      }
      item.count += 1
      titles.set(key, item)
      for (const genre of event.genres || [])
        genres.set(genre, (genres.get(genre) || 0) + 1)
      const month =
        Number(
          new Intl.DateTimeFormat("en", {
            timeZone: event.timeZone || undefined,
            month: "numeric",
          }).format(new Date(event.startedAt))
        ) - 1
      months.set(month, (months.get(month) || 0) + 1)
    }
    const topTitle = [...titles.values()].sort((a, b) => b.count - a.count)[0]
    const topGenre = [...genres.entries()].sort((a, b) => b[1] - a[1])[0]
    const topMonth = [...months.entries()].sort((a, b) => b[1] - a[1])[0]
    const topFormat = [...kinds.entries()].sort((a, b) => b[1] - a[1])[0]
    return {
      starts: events.length,
      uniqueTitles: unique.size,
      topTitle,
      topGenre,
      topMonth,
      topFormat,
      kinds,
    }
  }, [data])

  return (
    <main className="nf-container pb-20 pt-6 sm:pt-10">
      {/* Dedicated year selector row — its own space, never overlaps search. */}
      <div className="mb-8 flex flex-col gap-3 border-b border-[var(--nf-line)] pb-5 sm:mb-12 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-overline text-gold">Nightfall Replay</p>
        <div
          role="group"
          aria-label="Select Replay year"
          className="nf-no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)] p-1.5"
        >
          {YEARS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={year === option}
              onClick={() => setYear(option)}
              className={cn(
                "h-10 min-w-[3.5rem] shrink-0 rounded-full px-4 text-sm font-extrabold tabular-nums transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
                year === option
                  ? "bg-gold text-gold-ink shadow-[0_8px_22px_-10px_rgba(214,174,58,0.8)]"
                  : "text-nf-muted hover:bg-white/[0.06] hover:text-nf-text"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* Magazine cover */}
      <header className="relative mb-10 overflow-hidden rounded-sheet border border-[var(--nf-line)] bg-[var(--nf-surface)] px-6 py-12 sm:mb-14 sm:px-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 select-none text-[11rem] font-extrabold leading-none tracking-[-0.06em] text-white/[0.035] sm:text-[22rem]"
        >
          {year}
        </div>
        <div className="relative max-w-3xl">
          <p className="flex items-center gap-2 text-overline text-gold">
            <Sparkles className="size-4" />
            Year in review · {year}
          </p>
          <h1 className="mt-5 text-[clamp(2.6rem,7vw,5.5rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-nf-text">
            Your year
            <br />
            in <span className="text-gold">stories.</span>
          </h1>
          <p className="mt-5 max-w-xl text-body leading-relaxed text-nf-muted">
            A private, year-end look at the movies, series and anime you opened
            on Nightfall. Large numbers, a few favourite titles, and plenty of
            room — just like the screening room.
          </p>
        </div>
      </header>

      {loading ? (
        <ReplaySkeleton />
      ) : error ? (
        <section
          role="alert"
          className="flex flex-col items-start gap-4 rounded-card border border-[hsl(var(--destructive))]/30 bg-[hsl(var(--destructive))]/10 p-8 sm:p-10"
        >
          <h2 className="text-title text-nf-text">Replay couldn’t load</h2>
          <p className="max-w-lg text-body text-nf-muted">{error}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-gold px-6 text-sm font-extrabold text-gold-ink transition hover:bg-gold-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <RefreshCw className="size-4" />
              Try again
            </button>
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center rounded-full border border-[var(--nf-line-strong)] px-6 text-sm font-bold text-nf-text transition hover:border-gold-line hover:text-gold"
            >
              Sign in
            </Link>
          </div>
        </section>
      ) : !data?.events.length ? (
        <section className="flex min-h-[24rem] flex-col items-start justify-center gap-4 rounded-card border border-dashed border-[var(--nf-line-strong)] bg-[var(--nf-surface)]/50 p-8 sm:p-14">
          <span className="grid size-14 place-items-center rounded-card bg-[var(--nf-gold-soft)] text-gold">
            <Clapperboard className="size-7" />
          </span>
          <h2 className="text-title text-nf-text">
            Your story starts with the next play.
          </h2>
          <p className="max-w-xl text-body leading-relaxed text-nf-muted">
            No tracked playback starts for {year} yet. Open a movie or series —
            or an anime episode whose source reports progress — and it can
            appear here. Replay never reconstructs older views that were not
            saved, and it respects the Track History setting.
          </p>
          <Link
            href="/"
            className="mt-1 inline-flex h-12 items-center rounded-full bg-gold px-6 text-sm font-extrabold text-gold-ink transition hover:bg-gold-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            Find something to watch
          </Link>
        </section>
      ) : (
        <div className="space-y-10 sm:space-y-14">
          {/* Big numbers */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={Activity}
              label="Playback starts"
              value={stats.starts}
              caption="Player opens & progress starts"
            />
            <StatCard
              icon={Clapperboard}
              label="Different titles"
              value={stats.uniqueTitles}
              caption="Distinct tracked stories"
            />
            <StatCard
              icon={Sparkles}
              label="Top format"
              value={
                stats.topFormat
                  ? formatName(stats.topFormat[0] as ReplayEvent["mediaType"])
                  : "—"
              }
              caption={
                stats.topFormat ? `${stats.topFormat[1]} starts` : "Not enough data yet"
              }
            />
            <StatCard
              icon={Film}
              label="Top genre"
              value={stats.topGenre?.[0] || "Variety"}
              caption={
                stats.topGenre
                  ? `${stats.topGenre[1]} tagged sessions`
                  : "From supported sources"
              }
            />
          </section>

          {/* Editorial features */}
          <section className="grid gap-4 lg:grid-cols-2">
            <FeatureBlock
              eyebrow="On repeat"
              title={stats.topTitle?.title || "—"}
              body={
                stats.topTitle
                  ? `${stats.topTitle.count} tracked starts · ${formatName(
                      stats.topTitle.type
                    )}`
                  : "Your most-opened title will appear here."
              }
            />
            <FeatureBlock
              eyebrow="Your busiest month"
              title={
                stats.topMonth
                  ? new Intl.DateTimeFormat("en", { month: "long" }).format(
                      new Date(year, stats.topMonth[0], 1)
                    )
                  : "—"
              }
              body={
                stats.topMonth
                  ? `${stats.topMonth[1]} starts in ${year}`
                  : "More playback will reveal the pattern."
              }
            />
          </section>

          {/* Mix */}
          <section className="rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)] p-6 sm:p-9">
            <p className="text-overline text-nf-faint">The mix</p>
            <h2 className="mt-2 text-title text-nf-text">What you watched</h2>
            <div className="mt-6 space-y-4">
              {(["movie", "tv", "anime"] as const).map((type) => {
                const count = stats.kinds.get(type) || 0
                const width = stats.starts
                  ? Math.max(3, Math.round((count / stats.starts) * 100))
                  : 0
                const Icon = type === "movie" ? Film : type === "tv" ? Tv : BookOpen
                return (
                  <div
                    key={type}
                    className="grid grid-cols-[92px_1fr_40px] items-center gap-3 text-sm"
                  >
                    <span className="flex items-center gap-2 font-bold text-nf-muted">
                      <Icon className="size-4 text-gold" />
                      {formatName(type)}
                    </span>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full rounded-full bg-gold transition-[width] duration-700"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="text-right font-extrabold tabular-nums text-nf-text">
                      {count}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}

      <p className="mx-auto mt-12 max-w-3xl text-[11px] leading-6 text-nf-faint">
        Replay counts tracked player starts, not verified completion or time
        watched. It respects the Track History setting. External player failures
        and older activity are not reconstructed; the anime source must report
        progress before it is counted. Your recap is private to your signed-in
        account.
      </p>
    </main>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  caption,
}: {
  icon: React.ElementType
  label: string
  value: string | number
  caption: string
}) {
  return (
    <article className="group rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)] p-6 transition-colors hover:border-[var(--nf-gold-line)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-nf-faint">
          {label}
        </p>
        <Icon className="size-4 shrink-0 text-gold" />
      </div>
      <p className="mt-5 truncate text-[clamp(2.2rem,4vw,3.4rem)] font-extrabold leading-none tracking-[-0.03em] text-nf-text tabular-nums">
        {value}
      </p>
      <p className="mt-2.5 text-caption leading-relaxed text-nf-muted">{caption}</p>
    </article>
  )
}

function FeatureBlock({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string
  title: string
  body: string
}) {
  return (
    <article className="relative overflow-hidden rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)] p-7 sm:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -right-6 size-44 rounded-full bg-[var(--nf-gold-soft)] blur-2xl"
      />
      <p className="text-overline text-gold">{eyebrow}</p>
      <h2 className="relative mt-4 line-clamp-2 text-[clamp(1.6rem,3vw,2.4rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-nf-text">
        {title}
      </h2>
      <p className="relative mt-3 text-body text-nf-muted">{body}</p>
    </article>
  )
}

function ReplaySkeleton() {
  return (
    <div className="space-y-10" role="status" aria-label="Loading your Replay">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-card border border-[var(--nf-line)] p-6">
            <div className="nf-skeleton h-3 w-20" />
            <div className="nf-skeleton mt-5 h-12 w-24" />
            <div className="nf-skeleton mt-3 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-card border border-[var(--nf-line)] p-10">
            <div className="nf-skeleton h-3 w-24" />
            <div className="nf-skeleton mt-4 h-9 w-3/4" />
            <div className="nf-skeleton mt-3 h-4 w-1/2" />
          </div>
        ))}
      </div>
      <span className="sr-only">Building your year in review…</span>
      <Loader2 className="mx-auto size-6 animate-spin text-gold" />
    </div>
  )
}
