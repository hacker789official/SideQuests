import { NextRequest, NextResponse } from "next/server"

import { tmdb } from "@/tmdb/api"
import { tmdbImage } from "@/tmdb/utils"
import { anilist } from "@/anilist/api"
import { preferredTitle, mediaYear } from "@/anilist/utils"

export const runtime = "nodejs"
export const revalidate = 300

export type SuggestionMediaType =
  | "movie"
  | "tv"
  | "person"
  | "anime"
  | "manga"

export type Suggestion = {
  id: number | string
  mediaType: SuggestionMediaType
  title: string
  subtitle: string
  posterPath?: string | null
  posterUrl?: string | null
  href: string
}

export async function GET(request: NextRequest) {
  const query =
    request.nextUrl.searchParams
      .get("q")
      ?.trim()
      .replace(/\s+/g, " ")
      .slice(0, 80) || ""

  if (query.length < 2) {
    return NextResponse.json({ results: [], groups: {} })
  }

  const [tmdbResult, animeResult, mangaResult] = await Promise.allSettled([
    tmdb.search.multi({ query, page: "1" }),
    anilist.browse.search({ type: "ANIME", query, perPage: 5 }),
    anilist.browse.search({ type: "MANGA", query, perPage: 5 }),
  ])

  const results: Suggestion[] = []

  if (tmdbResult.status === "fulfilled") {
    for (const item of tmdbResult.value.results || []) {
      if (item.media_type === "person") {
        results.push({
          id: item.id,
          mediaType: "person",
          title: item.name,
          subtitle: "Person",
          posterPath: item.profile_path,
          posterUrl: item.profile_path
            ? tmdbImage.profile(item.profile_path, "w185")
            : null,
          href: `/person/${item.id}`,
        })
      } else if (item.media_type === "movie") {
        results.push({
          id: item.id,
          mediaType: "movie",
          title: item.title,
          subtitle: `Movie${item.release_date ? ` · ${item.release_date.slice(0, 4)}` : ""}`,
          posterPath: item.poster_path,
          posterUrl: item.poster_path
            ? tmdbImage.poster(item.poster_path, "w185")
            : null,
          href: `/movie/${item.id}`,
        })
      } else if (item.media_type === "tv") {
        results.push({
          id: item.id,
          mediaType: "tv",
          title: item.name,
          subtitle: `Series${item.first_air_date ? ` · ${item.first_air_date.slice(0, 4)}` : ""}`,
          posterPath: item.poster_path,
          posterUrl: item.poster_path
            ? tmdbImage.poster(item.poster_path, "w185")
            : null,
          href: `/tv/${item.id}`,
        })
      }
    }
  }

  if (animeResult.status === "fulfilled") {
    for (const media of animeResult.value.Page.media || []) {
      results.push({
        id: media.id,
        mediaType: "anime",
        title: preferredTitle(media),
        subtitle: `Anime${mediaYear(media) ? ` · ${mediaYear(media)}` : ""}`,
        posterUrl: media.coverImage?.large || media.coverImage?.extraLarge || null,
        href: `/anime/${media.id}`,
      })
    }
  }

  if (mangaResult.status === "fulfilled") {
    for (const media of mangaResult.value.Page.media || []) {
      results.push({
        id: media.id,
        mediaType: "manga",
        title: preferredTitle(media),
        subtitle: `Manga${mediaYear(media) ? ` · ${mediaYear(media)}` : ""}`,
        posterUrl: media.coverImage?.large || media.coverImage?.extraLarge || null,
        href: `/manga/${media.id}`,
      })
    }
  }

  // Keep the flat list bounded for the legacy dropdown consumer.
  const flat = results.slice(0, 12)

  return NextResponse.json(
    { results: flat, groups: groupSuggestions(results) },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  )
}

function groupSuggestions(items: Suggestion[]) {
  const groups: Record<string, Suggestion[]> = {
    movie: [],
    tv: [],
    anime: [],
    manga: [],
    person: [],
  }
  for (const item of items) {
    groups[item.mediaType]?.push(item)
  }
  return groups
}
