import { NextRequest, NextResponse } from "next/server"

import type { SubtitleSearchResult } from "@/lib/downloads/types"

export const runtime = "nodejs"

const fetchWithTimeout = async (url: string, ms = 12000, headers?: HeadersInit) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "Nightfall", ...headers },
      cache: "no-store",
    })
  } finally {
    clearTimeout(timer)
  }
}

const searchWyzie = async (params: {
  tmdbId: string
  mediaType: string
  season: string | null
  episode: string | null
  language: string
}): Promise<SubtitleSearchResult[]> => {
  const query = new URLSearchParams({ id: params.tmdbId, format: "srt" })
  if (params.language) query.set("language", params.language)
  if (params.mediaType === "tv") {
    if (params.season) query.set("season", params.season)
    if (params.episode) query.set("episode", params.episode)
  }
  const apiKey = process.env.WYZIE_API_KEY
  if (apiKey) query.set("key", apiKey)
  const base = apiKey ? "https://sub.wyzie.io/search" : "https://subs.wyzie.ru/search"

  const res = await fetchWithTimeout(`${base}?${query}`)
  if (!res.ok) throw new Error(`Wyzie error ${res.status}`)
  const data = await res.json()
  return (Array.isArray(data) ? data : [])
    .filter((r: { url?: string }) => Boolean(r.url))
    .map((r: Record<string, unknown>, i: number) => {
      const rawUrl = String(r.url)
      const directUrl = rawUrl.startsWith("http")
        ? rawUrl
        : `https://subs.wyzie.ru${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`
      const lang = String(r.language || "").toLowerCase()
      const name =
        String(r.display_name || r.name || r.release_name || r.title || "") ||
        `${lang || "unknown"} subtitle #${i + 1}`
      return {
        id: `wyzie_${i}_${encodeURIComponent(directUrl)}`,
        name,
        language: lang,
        release: name,
        directUrl,
        source: "Wyzie" as const,
      }
    })
}

const searchSubdl = async (
  apiKey: string,
  params: {
    tmdbId: string
    mediaType: string
    season: string | null
    episode: string | null
    language: string
  }
): Promise<SubtitleSearchResult[]> => {
  const query = new URLSearchParams({
    api_key: apiKey,
    tmdb_id: params.tmdbId,
    type: params.mediaType === "tv" ? "tv" : "movie",
    subs_per_page: "30",
  })
  if (params.mediaType === "tv" && params.season) {
    query.set("season_number", params.season)
  }
  if (params.mediaType === "tv" && params.episode) {
    query.set("episode_number", params.episode)
  }
  if (params.language) query.set("languages", params.language.split("-")[0].toUpperCase())

  const res = await fetchWithTimeout(`https://api.subdl.com/api/v1/subtitles?${query}`)
  if (!res.ok) throw new Error(`SubDL error ${res.status}`)
  const data = await res.json()
  return (data.subtitles || []).map((s: Record<string, unknown>) => {
    const subdlPath = String(s.url || "")
    return {
      id: `subdl_${s.sd_id}_${encodeURIComponent(subdlPath)}`,
      name: String(s.name || s.release_name || "Subtitle"),
      language: String(s.lang || "").toLowerCase(),
      release: String(s.release_name || s.name || ""),
      downloads: Number(s.downloads || 0),
      subdlPath,
      source: "SubDL" as const,
    }
  })
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams
  const tmdbId = sp.get("tmdbId")?.trim()
  if (!tmdbId || !/^\d+$/.test(tmdbId)) {
    return NextResponse.json(
      { ok: false, results: [], error: "A numeric TMDB id is required" },
      { status: 400 }
    )
  }

  const params = {
    tmdbId,
    mediaType: sp.get("mediaType") === "tv" ? "tv" : "movie",
    season: sp.get("season"),
    episode: sp.get("episode"),
    language: sp.get("language")?.trim().toLowerCase() || "",
  }
  const errors: string[] = []

  const subdlKey = process.env.SUBDL_API_KEY
  if (subdlKey) {
    try {
      const results = await searchSubdl(subdlKey, params)
      if (results.length > 0) {
        return NextResponse.json({ ok: true, results })
      }
      errors.push("SubDL: no results")
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "SubDL failed")
    }
  }

  try {
    const results = await searchWyzie(params)
    if (results.length > 0) {
      return NextResponse.json({ ok: true, results })
    }
    errors.push("Wyzie: no results")
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Wyzie failed")
  }

  return NextResponse.json({
    ok: false,
    results: [],
    error: errors.join(" · ") || "No subtitles found",
  })
}
