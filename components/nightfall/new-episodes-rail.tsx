"use client"

import * as React from "react"
import Link from "next/link"
import { Play } from "lucide-react"

import { getLocalWatchData } from "@/lib/watch-data"
import { MediaBackdrop } from "@/components/media-backdrop"
import { Rail } from "@/components/nightfall/rail"

type SavedItem = {
  id: number
  media_type?: "movie" | "tv"
  mediaType?: "movie" | "tv"
  title?: string | null
  name?: string | null
  backdrop_path?: string | null
  poster_path?: string | null
}

type TvDetails = {
  title?: string
  backdropPath?: string | null
  seasons?: { season_number: number; episode_count: number }[]
}

type NewEpisode = {
  id: number
  title: string
  backdrop?: string | null
  season: number
  episode: number
  href: string
}

function savedTvShows(): SavedItem[] {
  try {
    const data = getLocalWatchData()
    const watches = JSON.parse(data.watches || "[]") as SavedItem[]
    return watches.filter(
      (item) => (item.media_type || item.mediaType) === "tv"
    )
  } catch {
    return []
  }
}

function lastWatchedEpisode(tvId: number): { season: number; episode: number } | null {
  try {
    const data = getLocalWatchData()
    const raw = data.watchProgress?.[`tv_${tvId}`]
    if (raw) {
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
      if (parsed?.season && parsed?.episode) {
        return { season: Number(parsed.season), episode: Number(parsed.episode) }
      }
    }
    // Fall back to per-episode markers and pick the highest S/E.
    const markers = JSON.parse(localStorage.getItem("sidequestsTvEpisodeProgress") || "{}")
    let best: { season: number; episode: number } | null = null
    for (const key of Object.keys(markers)) {
      if (!key.startsWith(`${tvId}_`)) continue
      const [, s, e] = key.split("_").map(Number)
      if (!s || !e) continue
      if (!best || s > best.season || (s === best.season && e > best.episode)) {
        best = { season: s, episode: e }
      }
    }
    return best
  } catch {
    return null
  }
}

export function NewEpisodesRail() {
  const [episodes, setEpisodes] = React.useState<NewEpisode[]>([])
  const [hasSavedTv, setHasSavedTv] = React.useState(false)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    const shows = savedTvShows()
    setHasSavedTv(shows.length > 0)
    if (shows.length === 0) {
      setLoading(false)
      return
    }

    const load = async () => {
      const candidates = shows.slice(0, 8)
      const results = await Promise.allSettled(
        candidates.map(async (show): Promise<NewEpisode | null> => {
          const response = await fetch(`/api/tv/${show.id}`, { cache: "no-store" })
          if (!response.ok) throw new Error("tv details failed")
          const details = (await response.json()) as TvDetails
          const seasons = (details.seasons || [])
            .filter((s) => s.season_number > 0 && s.episode_count > 0)
            .sort((a, b) => a.season_number - b.season_number)
          if (seasons.length === 0) return null

          const lastSeason = seasons[seasons.length - 1]
          const watched = lastWatchedEpisode(show.id)

          // Default to the first episode of the latest season when unknown.
          const watchedSeason = watched?.season ?? lastSeason.season_number
          const watchedEpisode = watched?.episode ?? 0
          const seasonRecord =
            seasons.find((s) => s.season_number === watchedSeason) ?? lastSeason

          let nextSeason = watchedSeason
          let nextEpisode = watchedEpisode + 1

          if (nextEpisode > seasonRecord.episode_count) {
            const nextSeasonRecord = seasons.find(
              (s) => s.season_number === watchedSeason + 1
            )
            if (nextSeasonRecord) {
              nextSeason = nextSeasonRecord.season_number
              nextEpisode = 1
            } else {
              // Already at the end of the latest known season — nothing new.
              return null
            }
          }

          // If the next episode is beyond the latest season/episode, nothing new.
          if (
            nextSeason > lastSeason.season_number ||
            (nextSeason === lastSeason.season_number &&
              nextEpisode > lastSeason.episode_count)
          ) {
            return null
          }

          const title = show.name || show.title || details.title || "Series"
          return {
            id: show.id,
            title,
            backdrop: details.backdropPath ?? show.backdrop_path ?? null,
            season: nextSeason,
            episode: nextEpisode,
            href: `/tv/${show.id}?play=true&season=${nextSeason}&episode=${nextEpisode}`,
          }
        })
      )

      if (cancelled) return
      const next: NewEpisode[] = []
      for (const result of results) {
        if (result.status === "fulfilled" && result.value) {
          next.push(result.value)
        }
      }

      setEpisodes(next)
      setLoading(false)
    }

    void load()
    const refresh = () => void load()
    window.addEventListener("WATCH_DATA_UPDATED", refresh)
    return () => {
      cancelled = true
      window.removeEventListener("WATCH_DATA_UPDATED", refresh)
    }
  }, [])

  if (!hasSavedTv) return null
  if (!loading && episodes.length === 0) return null

  return (
    <Rail
      id="new-episodes"
      title="New episodes for you"
      eyebrow="From shows you saved"
      variant="wide"
      count={loading ? 4 : episodes.length}
    >
      {loading
        ? Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="nf-continue-card" aria-hidden>
              <div className="nf-continue-card__thumb nf-skeleton rounded-none" />
              <div className="space-y-2 p-3.5">
                <div className="nf-skeleton h-4 w-3/4" />
                <div className="nf-skeleton h-3 w-1/2" />
              </div>
            </div>
          ))
        : episodes.map((episode) => (
            <Link
              key={episode.id}
              href={episode.href}
              prefetch={false}
              className="nf-continue-card group block"
            >
              <div className="nf-continue-card__thumb">
                {episode.backdrop ? (
                  <MediaBackdrop image={episode.backdrop ?? undefined} alt="" size="w780" />
                ) : (
                  <div className="size-full bg-[var(--nf-surface-2)]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--nf-cyan)] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#04222a]">
                  <span className="size-1.5 rounded-full bg-[#04222a]" />
                  New episode
                </span>
                <span className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-gold text-gold-ink opacity-0 shadow-gold transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Play className="size-5 fill-current" />
                </span>
              </div>
              <div className="nf-continue-card__body">
                <h3 className="line-clamp-1 text-sm font-bold text-nf-text transition-colors group-hover:text-gold">
                  {episode.title}
                </h3>
                <p className="mt-1 text-caption font-semibold text-nf-muted">
                  Next up ·{" "}
                  <span className="tnum text-nf-text/85">
                    S{episode.season} E{episode.episode}
                  </span>
                </p>
              </div>
            </Link>
          ))}
    </Rail>
  )
}
