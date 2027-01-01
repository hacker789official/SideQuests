"use client"

import * as React from "react"
import Link from "next/link"
import { Play, X } from "lucide-react"

import { getLocalWatchData, removeLocalWatchHistory } from "@/lib/local-watch-data"
import { cn } from "@/lib/utils"
import { MediaBackdrop } from "@/components/media-backdrop"
import { MediaPoster } from "@/components/media-poster"
import { Rail } from "@/components/nightfall/rail"

type HistoryItem = {
  id: number
  media_type?: "movie" | "tv"
  title?: string
  name?: string
  backdrop_path?: string | null
  poster_path?: string | null
  vote_average?: number
  number_of_episodes?: number
  seasons?: { season_number: number; episode_count: number }[]
  lastWatched?: number
  last_watched?: number
  watchedAt?: number
  watched_at?: number
}

type StoredProgress = { season?: number; episode?: number; lastWatched?: number }

function readHistory(): HistoryItem[] {
  try {
    const raw = getLocalWatchData().watchHistory
    const parsed = JSON.parse(raw || "[]") as HistoryItem[]
    const seen = new Set<string>()
    const unique: HistoryItem[] = []
    for (const item of Array.isArray(parsed) ? parsed : []) {
      const type = item.media_type || "movie"
      const key = `${type}_${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      unique.push(item)
    }
    return unique
      .sort((a, b) => {
        const at = (x: HistoryItem) =>
          x.lastWatched || x.last_watched || x.watchedAt || x.watched_at || 0
        return at(b) - at(a)
      })
      .slice(0, 12)
  } catch {
    return []
  }
}

function readProgressMap(): Record<string, StoredProgress> {
  try {
    return getLocalWatchData().watchProgress as Record<string, StoredProgress>
  } catch {
    return {}
  }
}

function readEpisodeMarkers(tvId: number): number {
  try {
    const raw = localStorage.getItem("sidequestsTvEpisodeProgress")
    const map = JSON.parse(raw || "{}") as Record<string, unknown>
    return Object.keys(map).filter((key) => key.startsWith(`${tvId}_`)).length
  } catch {
    return 0
  }
}

export function ContinueRail() {
  const [items, setItems] = React.useState<HistoryItem[]>([])
  const [progressMap, setProgressMap] = React.useState<Record<string, StoredProgress>>({})
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    const load = () => {
      setItems(readHistory())
      setProgressMap(readProgressMap())
      setReady(true)
    }
    load()
    window.addEventListener("WATCH_DATA_UPDATED", load)
    window.addEventListener("storage", load)
    return () => {
      window.removeEventListener("WATCH_DATA_UPDATED", load)
      window.removeEventListener("storage", load)
    }
  }, [])

  // Avoid a flash of the rail before localStorage is read.
  if (!ready || items.length === 0) return null

  return (
    <Rail
      id="continue"
      title="Continue watching"
      eyebrow="Pick up where you left off"
      variant="wide"
      count={items.length}
    >
      {items.map((item) => (
        <ContinueCard
          key={`${item.media_type || "movie"}_${item.id}`}
          item={item}
          progress={progressMap[`${item.media_type || "movie"}_${item.id}`]}
        />
      ))}
    </Rail>
  )
}

function ContinueCard({
  item,
  progress,
}: {
  item: HistoryItem
  progress?: StoredProgress
}) {
  const type = item.media_type || "movie"
  const title = item.title || item.name || "Untitled"
  const href = `/${type}/${item.id}?from=history&autoplay=true`

  const season = progress?.season
  const episode = progress?.episode
  const markers = type === "tv" ? readEpisodeMarkers(item.id) : 0
  const totalEpisodes =
    item.number_of_episodes ||
    (Array.isArray(item.seasons)
      ? item.seasons
          .filter((s) => s.season_number > 0)
          .reduce((sum, s) => sum + (s.episode_count || 0), 0)
      : 0)
  const fraction =
    type === "tv" && totalEpisodes > 0 && markers > 0
      ? Math.min(0.97, markers / totalEpisodes)
      : null

  const remove = () => {
    removeLocalWatchHistory(item.id, type)
    window.dispatchEvent(new Event("WATCH_DATA_UPDATED"))
  }

  return (
    <article className="nf-continue-card group">
      <Link href={href} prefetch={false} className="block focus-visible:outline-none">
        <div className="nf-continue-card__thumb">
          {item.backdrop_path ? (
            <MediaBackdrop image={item.backdrop_path ?? undefined} alt="" size="w780" />
          ) : (
            <MediaPoster image={item.poster_path ?? undefined} alt="" size="w342" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10" />
          <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold text-gold-ink opacity-0 shadow-gold transition-all duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
            <Play className="size-5 fill-current" />
          </span>
          {fraction !== null && (
            <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2">
              <div
                className="nf-progress h-[5px] bg-white/25"
                role="progressbar"
                aria-valuenow={Math.round(fraction * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${title} progress`}
              >
                <span style={{ width: `${Math.round(fraction * 100)}%` }} />
              </div>
            </div>
          )}
        </div>
        <div className="nf-continue-card__body">
          <h3 className="line-clamp-1 text-sm font-bold text-nf-text transition-colors group-hover:text-gold">
            {title}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-caption text-nf-muted">
            {type === "tv" && season && episode ? (
              <>
                <span className="tnum font-bold text-nf-text/80">
                  S{season} · E{episode}
                </span>
                <span aria-hidden className="text-nf-faint">
                  ·
                </span>
                <span>Resume episode</span>
              </>
            ) : (
              <span>{type === "tv" ? "Resume series" : "Resume movie"}</span>
            )}
          </p>
        </div>
      </Link>
      <button
        type="button"
        onClick={remove}
        aria-label={`Remove ${title} from Continue watching`}
        title="Remove"
        className={cn(
          "absolute right-2 top-2 z-20 grid size-10 place-items-center rounded-full bg-black/55 text-white/85 backdrop-blur-sm transition hover:bg-black/80 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        )}
      >
        <X className="size-4" />
      </button>
    </article>
  )
}
