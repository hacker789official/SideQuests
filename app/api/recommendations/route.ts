import { NextRequest, NextResponse } from "next/server"
import { tmdb } from "@/tmdb/api"

export const dynamic = "force-dynamic"
const MAX_SEEDS = 4
const MAX_RESULTS = 18
const aiUsage = new Map<string, { count: number; resetAt: number }>()

type Seed = { mediaType: "movie" | "tv"; id: number }
type Candidate = {
  id: number
  media_type: "movie" | "tv"
  genre_ids?: number[]
  release_date?: string
  first_air_date?: string
  popularity?: number
  vote_average?: number
}

function parseSeeds(raw: string): Seed[] {
  const seen = new Set<string>()
  const seeds: Seed[] = []
  for (const value of raw.split(",").slice(0, MAX_SEEDS * 2)) {
    const [mediaType, idText] = value.trim().split(":")
    const id = Number(idText)
    if (
      (mediaType !== "movie" && mediaType !== "tv") ||
      !Number.isInteger(id) ||
      id <= 0
    )
      continue
    const key = `${mediaType}:${id}`
    if (seen.has(key)) continue
    seen.add(key)
    seeds.push({ mediaType, id })
    if (seeds.length >= MAX_SEEDS) break
  }
  return seeds
}

async function getTasteSummary(seeds: Seed[]) {
  const details = await Promise.allSettled(
    seeds.map((seed) =>
      seed.mediaType === "movie"
        ? tmdb.movie.detail({ id: seed.id })
        : tmdb.tv.detail({ id: String(seed.id) })
    )
  )
  const genreCounts = new Map<string, { name: string; count: number }>()
  const decades = new Map<string, number>()
  for (const result of details) {
    if (result.status !== "fulfilled") continue
    const item = result.value as {
      genres?: { name: string }[]
      release_date?: string
      first_air_date?: string
    }
    for (const genre of item.genres || []) {
      const previous = genreCounts.get(
        String((genre as { id?: number }).id ?? genre.name)
      )
      genreCounts.set(String((genre as { id?: number }).id ?? genre.name), {
        name: genre.name,
        count: (previous?.count || 0) + 1,
      })
    }
    const year = Number(
      (item.release_date || item.first_air_date || "").slice(0, 4)
    )
    if (Number.isFinite(year) && year > 1900) {
      const decade = `${Math.floor(year / 10) * 10}s`
      decades.set(decade, (decades.get(decade) || 0) + 1)
    }
  }
  return {
    favoriteGenres: [...genreCounts.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6)
      .map(([genreId, value]) => ({ genreId, ...value })),
    eraPreferences: [...decades.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([decade, count]) => ({ decade, count })),
    watchedFormats: [...new Set(seeds.map((seed) => seed.mediaType))],
  }
}

async function rankWithOpenAI(seeds: Seed[], candidates: Candidate[]) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey || candidates.length < 4) return null
  const taste = await getTasteSummary(seeds)
  if (!taste.favoriteGenres.length) return null

  // Send only the derived taste summary and anonymous candidate features.
  // Neither watched title names/IDs nor candidate titles/IDs enter the OpenAI request.
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      max_tokens: 180,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Rank candidate indices for likely personal appeal. Use only genre, media type, era, and popularity features. Return JSON exactly as {"order":[integer indices]}. Do not invent indices.',
        },
        {
          role: "user",
          content: JSON.stringify({
            taste,
            candidates: candidates.map((candidate, index) => ({
              index,
              type: candidate.media_type,
              genres: candidate.genre_ids || [],
              decade:
                (
                  candidate.release_date ||
                  candidate.first_air_date ||
                  ""
                ).slice(0, 3) + "0s",
              popularity:
                candidate.popularity && candidate.popularity > 20
                  ? "high"
                  : "standard",
              rating:
                candidate.vote_average && candidate.vote_average >= 7
                  ? "high"
                  : "standard",
            })),
          }),
        },
      ],
    }),
  })
  if (!response.ok) return null
  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const content = payload.choices?.[0]?.message?.content
  if (!content) return null
  try {
    const order = (JSON.parse(content) as { order?: unknown }).order
    if (!Array.isArray(order)) return null
    const valid = [
      ...new Set(
        order.filter(
          (index): index is number =>
            Number.isInteger(index) &&
            Number(index) >= 0 &&
            Number(index) < candidates.length
        )
      ),
    ]
    if (valid.length < Math.min(4, candidates.length)) return null
    return [
      ...valid.map((index) => candidates[index]),
      ...candidates.filter((_, index) => !valid.includes(index)),
    ]
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  const seeds = parseSeeds(request.nextUrl.searchParams.get("seeds") || "")
  if (!seeds.length)
    return NextResponse.json({
      results: [],
      seeds: [],
      aiRanked: false,
      aiAvailable: Boolean(process.env.OPENAI_API_KEY),
    })
  const responses = await Promise.allSettled(
    seeds.map((seed) =>
      seed.mediaType === "movie"
        ? tmdb.movie.recommendations({ id: seed.id, page: "1" })
        : tmdb.tv.recommendations({ id: seed.id, page: "1" })
    )
  )
  const results = responses.flatMap((response, index) => {
    if (response.status !== "fulfilled") return []
    return response.value.results.map((item) => ({
      ...item,
      media_type: seeds[index].mediaType,
    }))
  })
  let deduped = Array.from(
    new Map(
      results.map((item) => [`${item.media_type}:${item.id}`, item])
    ).values()
  ).slice(0, MAX_RESULTS) as Candidate[]
  let aiRanked = false
  let aiRateLimited = false
  if (
    request.nextUrl.searchParams.get("ai") === "1" &&
    process.env.OPENAI_API_KEY
  ) {
    const address = (request.headers.get("x-forwarded-for") || "unknown")
      .split(",")[0]
      .trim()
      .slice(0, 80)
    const now = Date.now()
    const usage = aiUsage.get(address)
    if (usage && usage.resetAt > now && usage.count >= 8) aiRateLimited = true
    else {
      aiUsage.set(
        address,
        usage && usage.resetAt > now
          ? { count: usage.count + 1, resetAt: usage.resetAt }
          : { count: 1, resetAt: now + 60 * 60 * 1000 }
      )
    }
    try {
      if (aiRateLimited) throw new Error("AI recommendation rate limit reached")
      const ranked = await rankWithOpenAI(seeds, deduped)
      if (ranked) {
        deduped = ranked
        aiRanked = true
      }
    } catch {
      // OpenAI is optional; the TMDB order remains the reliable fallback.
    }
  }
  return NextResponse.json(
    {
      results: deduped,
      seeds: seeds.map((seed) => `${seed.mediaType}:${seed.id}`),
      aiRanked,
      aiAvailable: Boolean(process.env.OPENAI_API_KEY),
      aiRateLimited,
    },
    {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    }
  )
}
