"use client"

import { useEffect, useState } from "react"
import {
  MovieWithMediaType,
  PersonWithMediaType,
  TvShowWithMediaType,
} from "@/tmdb/models"

import { getDirectSearchPlayEnabled } from "@/lib/watch-data"
import { PosterCard } from "@/components/nightfall/poster-card"

interface SearchResultCardProps {
  media: MovieWithMediaType | TvShowWithMediaType | PersonWithMediaType
}

const typeLabel: Record<string, string> = {
  movie: "Movie",
  tv: "Series",
  person: "Person",
}

export const SearchResultCard: React.FC<SearchResultCardProps> = ({ media }) => {
  const { media_type, id } = media
  const [directPlay, setDirectPlay] = useState(false)

  const isPerson = media_type === "person"
  const isMovie = media_type === "movie"

  useEffect(() => {
    setDirectPlay(!isPerson && getDirectSearchPlayEnabled())
  }, [isPerson])

  const href = directPlay
    ? `/${media_type}/${id}?play=true`
    : `/${media_type}/${id}`

  const title = isPerson
    ? media.name
    : isMovie
    ? media.title
    : (media as TvShowWithMediaType).name

  const poster = isPerson
    ? media.profile_path
    : (media as MovieWithMediaType | TvShowWithMediaType).poster_path

  const year = isPerson
    ? media.known_for_department || "Person"
    : isMovie
    ? media.release_date
      ? media.release_date.slice(0, 4)
      : ""
    : (media as TvShowWithMediaType).first_air_date
    ? (media as TvShowWithMediaType).first_air_date.slice(0, 4)
    : ""

  const rating = isPerson ? null : media.vote_average

  return (
    <PosterCard
      href={href}
      title={title}
      posterPath={poster}
      year={year}
      rating={rating}
      badge={
        <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-gold backdrop-blur-sm">
          {typeLabel[media_type] ?? media_type}
        </span>
      }
    />
  )
}
