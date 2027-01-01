import { redirect } from "next/navigation"
import { tmdb } from "@/tmdb/api"
import { anilist } from "@/anilist/api"
import { ExternalLink, SearchX } from "lucide-react"

import { searchManga } from "@/lib/mangadex-api"
import { searchMangaYi } from "@/lib/mangayi-api"
import { ListPagination } from "@/components/list-pagination"
import { MangaDexSearchCard } from "@/components/mangadex-search-card"
import { SearchResultCard } from "@/components/search-result-card"
import { AnimeCard } from "@/components/anime-card"
import { NewSearchButton } from "@/components/nightfall/new-search-button"

export const revalidate = 86400

interface SearchProps {
  searchParams: Promise<{
    q?: string
    page?: string
  }>
}

export async function generateMetadata({ searchParams }: SearchProps) {
  const resolvedSearchParams = await searchParams
  const query = resolvedSearchParams.q?.trim() || ""
  return {
    title: query ? `Search: ${query}` : "Search Nightfall",
  }
}

export default async function Search({ searchParams }: SearchProps) {
  const resolvedSearchParams = await searchParams
  const query = resolvedSearchParams.q?.trim() || ""
  if (!query) return redirect("/")

  const page = Math.max(1, Number(resolvedSearchParams.page || "1") || 1)
  const [tmdbResponse, animeResponse, mangaDexResponse, mangaYiResponse] =
    await Promise.allSettled([
      tmdb.search.multi({ query, page: String(page) }),
      anilist.browse.search({ type: "ANIME", query, perPage: 12 }),
      searchManga(query, page, 12),
      searchMangaYi(query, 1),
    ])

  const tmdbResults =
    tmdbResponse.status === "fulfilled" ? tmdbResponse.value : null
  const animeResults =
    animeResponse.status === "fulfilled" ? animeResponse.value.Page.media ?? [] : []
  const mangaDexResults =
    mangaDexResponse.status === "fulfilled" ? mangaDexResponse.value : null
  const mangaYiResults =
    mangaYiResponse.status === "fulfilled"
      ? mangaYiResponse.value.results.slice(0, 12)
      : []

  const tmdbAll = tmdbResults?.results ?? []
  const movies = tmdbAll.filter((r) => r.media_type === "movie")
  const tv = tmdbAll.filter((r) => r.media_type === "tv")
  const people = tmdbAll.filter((r) => r.media_type === "person")
  const mangaDex = mangaDexResults?.data ?? []

  const hasResults = Boolean(
    movies.length ||
      tv.length ||
      people.length ||
      animeResults.length ||
      mangaDex.length ||
      mangaYiResults.length
  )

  return (
    <div className="sq-list-page">
      <div className="nf-container space-y-12 pb-16">
        <header className="sq-route-intro !mb-0">
          <p className="sq-route-kicker">Search</p>
          <h1 className="max-w-4xl">
            Results for <span className="text-gold">“{query}”</span>
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <NewSearchButton query={query} />
            <div className="flex flex-wrap gap-2 text-caption font-bold">
              <CountChip label="Movies" count={movies.length} />
              <CountChip label="TV" count={tv.length} />
              <CountChip label="Anime" count={animeResults.length} />
              <CountChip label="Manga" count={mangaDex.length + mangaYiResults.length} />
              <CountChip label="People" count={people.length} />
            </div>
          </div>
        </header>

        {!hasResults && (
          <div className="flex min-h-[22rem] flex-col items-start justify-center gap-4 rounded-card border border-dashed border-[var(--nf-line-strong)] bg-[var(--nf-surface)]/50 p-8 sm:p-12">
            <span className="grid size-14 place-items-center rounded-card bg-[var(--nf-gold-soft)] text-gold">
              <SearchX className="size-7" />
            </span>
            <h2 className="text-title text-nf-text">No matches for “{query}”</h2>
            <p className="max-w-md text-body text-nf-muted">
              Check the spelling, try a shorter title, or search for an actor,
              director, or the original name. You can also browse by category.
            </p>
            <div className="mt-1 flex flex-wrap gap-3">
              <NewSearchButton />
              <a
                href="/movie/popular"
                className="inline-flex h-12 items-center rounded-full bg-gold px-6 text-sm font-extrabold text-gold-ink transition hover:bg-gold-strong"
              >
                Browse movies
              </a>
            </div>
          </div>
        )}

        {movies.length > 0 && (
          <ResultGroup eyebrow="Movies" title="Movies">
            <div className="grid-list">
              {movies.map((result) => (
                <SearchResultCard key={`movie-${result.id}`} media={result} />
              ))}
            </div>
          </ResultGroup>
        )}

        {tv.length > 0 && (
          <ResultGroup eyebrow="Series" title="TV shows">
            <div className="grid-list">
              {tv.map((result) => (
                <SearchResultCard key={`tv-${result.id}`} media={result} />
              ))}
            </div>
          </ResultGroup>
        )}

        {animeResults.length > 0 && (
          <ResultGroup eyebrow="AniList" title="Anime">
            <div className="grid-list">
              {animeResults.map((media) => (
                <AnimeCard key={`anime-${media.id}`} media={media} basePath="anime" />
              ))}
            </div>
          </ResultGroup>
        )}

        {(mangaDex.length > 0 || mangaYiResults.length > 0) && (
          <ResultGroup eyebrow="Manga" title="Manga & chapters">
            {mangaDex.length > 0 && (
              <div className="grid-list">
                {mangaDex.map((manga) => (
                  <MangaDexSearchCard key={manga.id} manga={manga} />
                ))}
              </div>
            )}
            {mangaYiResults.length > 0 && (
              <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {mangaYiResults.map((result) => (
                  <a
                    key={`${result.id}-${result.chapter}`}
                    href={result.readerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)]/70 p-3.5 transition hover:border-[var(--nf-gold-line)] hover:bg-[var(--nf-gold-soft)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-nf-text">
                        {result.title}
                      </span>
                      <span className="text-caption text-nf-muted">
                        Chapter {result.chapter || "latest"} · MangaYi
                      </span>
                    </span>
                    <ExternalLink className="size-4 shrink-0 text-gold" />
                  </a>
                ))}
              </div>
            )}
          </ResultGroup>
        )}

        {people.length > 0 && (
          <ResultGroup eyebrow="Cast & crew" title="People">
            <div className="grid-list">
              {people.map((result) => (
                <SearchResultCard key={`person-${result.id}`} media={result} />
              ))}
            </div>
          </ResultGroup>
        )}

        {tmdbResults && tmdbResults.total_pages > 1 && (
          <ListPagination
            currentPage={tmdbResults.page}
            totalPages={tmdbResults.total_pages}
          />
        )}
      </div>
    </div>
  )
}

function CountChip({ label, count }: { label: string; count: number }) {
  if (!count) return null
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)]/70 px-3 py-1.5 text-nf-muted">
      {label}
      <span className="font-extrabold tabular-nums text-gold">{count}</span>
    </span>
  )
}

function ResultGroup({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-5" aria-labelledby={`group-${title}`}>
      <div>
        <p className="text-overline text-gold">{eyebrow}</p>
        <h2
          id={`group-${title}`}
          className="mt-1.5 text-title text-nf-text sm:text-[1.5rem]"
        >
          {title}
        </h2>
      </div>
      {children}
    </section>
  )
}
