import { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Clapperboard } from "lucide-react"

import { tmdb } from "@/tmdb/api"
import { anilist } from "@/anilist/api"

import { MovieCard } from "@/components/movie-card"
import { TvCard } from "@/components/tv-card"
import { AnimeCard } from "@/components/anime-card"
import { Rail } from "@/components/nightfall/rail"
import {
  FeaturedHero,
  type FeaturedTitle,
} from "@/components/nightfall/featured-hero"
import { ContinueRail } from "@/components/nightfall/continue-rail"
import { NewEpisodesRail } from "@/components/nightfall/new-episodes-rail"
import { QuickGenreFilters } from "@/components/quick-genre-filters"
import { PersonalRecommendations } from "@/components/personal-recommendations"

export const metadata: Metadata = { title: "Home" }
export const revalidate = 604800

export default async function Home() {
  // Fetch every row independently so one failing provider never blanks the page.
  // Movies and TV are the headline rails; anime/manga sit below them.
  const [
    moviesResult,
    tvResult,
    popularMoviesResult,
    popularTvResult,
    animeResult,
    mangaResult,
  ] =
    await Promise.allSettled([
      tmdb.trending.movie({ time: "day", page: "1" }),
      tmdb.trending.tv({ time: "day", page: "1" }),
      tmdb.movie.list({ list: "popular", page: "1" }),
      tmdb.tv.list({ list: "popular", page: "1" }),
      anilist.browse.trending({ type: "ANIME", perPage: 14 }),
      anilist.browse.trending({ type: "MANGA", perPage: 14 }),
    ])

  const movies =
    moviesResult.status === "fulfilled" ? moviesResult.value.results ?? [] : []
  const tvShows =
    tvResult.status === "fulfilled" ? tvResult.value.results ?? [] : []
  const popularMovies =
    popularMoviesResult.status === "fulfilled"
      ? popularMoviesResult.value.results ?? []
      : []
  const popularTv =
    popularTvResult.status === "fulfilled"
      ? popularTvResult.value.results ?? []
      : []
  const anime =
    animeResult.status === "fulfilled" ? animeResult.value.Page.media ?? [] : []
  const manga =
    mangaResult.status === "fulfilled" ? mangaResult.value.Page.media ?? [] : []

  const featured: FeaturedTitle[] = [
    ...movies.slice(0, 4).map((item) => ({
      id: item.id,
      mediaType: "movie" as const,
      title: item.title,
      overview: item.overview,
      year: item.release_date ? item.release_date.slice(0, 4) : null,
      rating: item.vote_average,
      backdrop: item.backdrop_path,
    })),
    ...tvShows.slice(0, 3).map((item) => ({
      id: item.id,
      mediaType: "tv" as const,
      title: item.name,
      overview: item.overview,
      year: item.first_air_date ? item.first_air_date.slice(0, 4) : null,
      rating: item.vote_average,
      backdrop: item.backdrop_path,
    })),
  ].slice(0, 6)

  // If the movie/TV catalog is unreachable (e.g. blocked network or missing
  // key), keep the hero alive with AniList artwork instead of an empty panel.
  const stripHtml = (html?: string | null) =>
    (html || "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&[a-z#0-9]+;/gi, " ")
      .replace(/\s+/g, " ")
      .trim()

  const heroTitles: FeaturedTitle[] = featured.length
    ? featured
    : anime.slice(0, 5).map((media) => ({
        id: media.id,
        mediaType: "anime" as const,
        title: media.title.english || media.title.romaji || "Untitled",
        overview: stripHtml(media.description).slice(0, 220),
        year: media.startDate?.year ? String(media.startDate.year) : null,
        rating: media.averageScore ? media.averageScore / 10 : null,
        backdrop:
          media.bannerImage ||
          media.coverImage?.extraLarge ||
          media.coverImage?.large ||
          null,
      }))

  const trending = [
    ...movies.slice(0, 12).map((item) => ({ ...item, media_type: "movie" as const })),
    ...tvShows.slice(0, 12).map((item) => ({ ...item, media_type: "tv" as const })),
  ].slice(0, 20)

  return (
    <main className="nf-home">
      {/* 1 — Featured title */}
      <div>
        {heroTitles.length > 0 ? (
          <FeaturedHero titles={heroTitles} />
        ) : (
          <section className="sq-stage sq-stage--empty" aria-label="Featured titles">
            <div className="sq-stage__empty-copy">
              <span className="sq-stage__eyebrow">
                <Clapperboard className="size-4" /> Nightfall
              </span>
              <h1>
                Your private <em>screening room.</em>
              </h1>
              <p>
                Movies, series, anime and manga — calm, dark and focused on the
                artwork. Connect a catalog key to fill the room with titles.
              </p>
              <Link href="/movie/popular" className="sq-stage__play">
                Browse movies
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </section>
        )}
      </div>

      <div className="sq-home__lanes mt-12 sm:mt-16">
        {/* 2 — Continue watching (hidden automatically when empty) */}
        <ContinueRail />

        {/* 3 — Movies (headline rail) */}
        {popularMovies.length > 0 && (
          <Rail
            id="movies"
            title="Movies"
            eyebrow="Popular right now"
            href="/movie/popular"
            count={popularMovies.length}
          >
            {popularMovies.map((item) => (
              <MovieCard key={`pop-movie-${item.id}`} {...item} />
            ))}
          </Rail>
        )}

        {/* 4 — TV Shows (headline rail) */}
        {popularTv.length > 0 && (
          <Rail
            id="tv-shows"
            title="TV Shows"
            eyebrow="Popular right now"
            href="/tv/popular"
            count={popularTv.length}
          >
            {popularTv.map((item) => (
              <TvCard key={`pop-tv-${item.id}`} {...item} />
            ))}
          </Rail>
        )}

        {/* 5 — Trending today */}
        {trending.length > 0 && (
          <Rail
            id="trending-today"
            title="Trending today"
            eyebrow="What everyone is watching"
            href="/trending/movie"
            count={trending.length}
          >
            {trending.map((item) =>
              item.media_type === "tv" ? (
                <TvCard key={`tv-${item.id}`} {...(item as any)} />
              ) : (
                <MovieCard key={`movie-${item.id}`} {...(item as any)} />
              )
            )}
          </Rail>
        )}

        {/* 6 — New episodes from saved shows (hidden when none) */}
        <NewEpisodesRail />

        {/* 7 — Anime */}
        {anime.length > 0 && (
          <Rail
            id="anime"
            title="Anime"
            eyebrow="Trending on AniList"
            href="/anime"
            count={anime.length}
          >
            {anime.map((media) => (
              <AnimeCard key={media.id} media={media} basePath="anime" />
            ))}
          </Rail>
        )}

        {/* 8 — Manga */}
        {manga.length > 0 && (
          <Rail
            id="manga"
            title="Manga"
            eyebrow="Trending on AniList"
            href="/manga"
            count={manga.length}
          >
            {manga.map((media) => (
              <AnimeCard key={media.id} media={media} basePath="manga" />
            ))}
          </Rail>
        )}

        {/* 9 — Mood & genre rows */}
        <QuickGenreFilters />
        <PersonalRecommendations />
      </div>
    </main>
  )
}
