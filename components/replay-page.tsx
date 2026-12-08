"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Activity,
  Clapperboard,
  Film,
  Loader2,
  Sparkles,
  Tv,
} from "lucide-react"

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
const formatName = (type: ReplayEvent["mediaType"]) =>
  type === "tv" ? "Series" : type === "anime" ? "Anime" : "Movies"

export default function ReplayPage() {
  const [year, setYear] = useState(currentYear)
  const [data, setData] = useState<ReplayPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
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
  }, [year])

  const stats = useMemo(() => {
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
    <main className="sq-replay container min-h-[80vh] space-y-8 pb-16 pt-24 text-white">
      <section className="relative overflow-hidden rounded-[2rem] border border-cyan-200/15 bg-[#06111a] px-6 py-10 shadow-[0_25px_90px_rgba(0,0,0,.35)] sm:px-10 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(34,211,238,.20),transparent_32%),radial-gradient(circle_at_18%_100%,rgba(37,99,235,.18),transparent_36%)]"
        />
        <div className="relative max-w-3xl">
          <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-cyan-200">
            <Sparkles className="size-3.5" /> SideQuests Replay
          </p>
          <div className="mt-4 flex flex-col gap-5">
            <div>
              <h1 className="text-4xl font-black tracking-[-0.05em] sm:text-6xl">
                Your year in stories.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                A personal snapshot of the playback sessions you started on
                SideQuests.
              </p>
            </div>
            <label className="flex w-fit items-center gap-3 rounded-xl border border-cyan-200/15 bg-slate-950/70 px-3 py-2 text-xs font-semibold text-slate-300">
              <span>Replay year</span>
              <select
                aria-label="Replay year"
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                className="h-9 min-w-24 rounded-lg border border-cyan-200/20 bg-slate-950 px-3 text-sm text-white outline-none focus:border-cyan-200/60"
              >
                {Array.from(
                  { length: Math.max(1, currentYear - 2023) },
                  (_, index) => currentYear - index
                ).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      {loading ? (
        <div
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-6 text-sm text-slate-300"
          role="status"
        >
          <Loader2 className="size-4 animate-spin text-cyan-200" />
          Building your Replay…
        </div>
      ) : error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-300/20 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          {error}{" "}
          <Link
            href="/sign-in"
            className="ml-2 font-bold text-cyan-100 underline"
          >
            Sign in
          </Link>
        </p>
      ) : !data?.events.length ? (
        <section className="rounded-2xl border border-white/10 bg-white/[0.025] p-8 text-center">
          <Clapperboard className="mx-auto size-10 text-cyan-200" />
          <h2 className="mt-4 text-xl font-bold">
            Your story starts with the next play.
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
            No tracked playback starts for {year} yet. When you open a movie or
            series player—or the anime provider reports playback progress—it can
            appear here. The recap does not reconstruct older views that were
            never saved.
          </p>
          <Link
            href="/library"
            className="mt-5 inline-flex rounded-full bg-cyan-300 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-200"
          >
            Explore the library
          </Link>
        </section>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={Activity}
              label="Playback starts"
              value={stats.starts}
              caption="Player opens/progress starts"
            />
            <StatCard
              icon={Clapperboard}
              label="Different titles"
              value={stats.uniqueTitles}
              caption="Distinct tracked titles"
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
                stats.topFormat
                  ? `${stats.topFormat[1]} starts`
                  : "Not enough data yet"
              }
            />
            <StatCard
              icon={Film}
              label="Top genre"
              value={stats.topGenre?.[0] || "Variety"}
              caption={
                stats.topGenre
                  ? `${stats.topGenre[1]} tagged sessions`
                  : "Genre tags from supported sources"
              }
            />
          </section>
          <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
            <div className="rounded-2xl border border-cyan-200/15 bg-cyan-300/[0.035] p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-200">
                On repeat
              </p>
              <h2 className="mt-3 text-2xl font-black tracking-tight">
                {stats.topTitle?.title || "—"}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                {stats.topTitle
                  ? `${stats.topTitle.count} tracked starts · ${formatName(
                      stats.topTitle.type
                    )}`
                  : "Your most-opened tracked title will show up here."}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                Your busiest month
              </p>
              <h2 className="mt-3 text-2xl font-black tracking-tight">
                {stats.topMonth
                  ? new Intl.DateTimeFormat("en", { month: "long" }).format(
                      new Date(year, stats.topMonth[0], 1)
                    )
                  : "—"}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                {stats.topMonth
                  ? `${stats.topMonth[1]} starts in ${year}`
                  : "More playback sessions will reveal the pattern."}
              </p>
            </div>
          </section>
          <section className="rounded-2xl border border-white/10 bg-[#080d14]/80 p-6">
            <h2 className="text-sm font-bold">Your mix</h2>
            <div className="mt-4 space-y-3">
              {(["movie", "tv", "anime"] as const).map((type) => {
                const count = stats.kinds.get(type) || 0
                const width = stats.starts
                  ? Math.max(4, Math.round((count / stats.starts) * 100))
                  : 0
                const Icon =
                  type === "movie" ? Film : type === "tv" ? Tv : Sparkles
                return (
                  <div
                    key={type}
                    className="grid grid-cols-[88px_1fr_36px] items-center gap-3 text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-300">
                      <Icon className="size-3.5 text-cyan-200" />
                      {formatName(type)}
                    </span>
                    <div className="h-2 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-blue-400"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="text-right text-slate-400">{count}</span>
                  </div>
                )
              })}
            </div>
          </section>
        </>
      )}
      <p className="text-[10px] leading-5 text-slate-600">
        Replay counts tracked player starts, not verified completion or time
        watched. It respects the Track History setting. External player failures
        and older viewing activity are not reconstructed; the anime source must
        report progress before it is counted. Your recap is private to your
        signed-in account.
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
  icon: typeof Activity
  label: string
  value: string | number
  caption: string
}) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#080d14]/85 p-5">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
          {label}
        </p>
        <Icon className="size-4 text-cyan-200" />
      </div>
      <p className="mt-4 truncate text-3xl font-black tracking-tight text-white">
        {value}
      </p>
      <p className="mt-1 text-[11px] text-slate-500">{caption}</p>
    </article>
  )
}
