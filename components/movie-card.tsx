import React from "react"
import { Movie } from "@/tmdb/models"

import { PosterCard } from "@/components/nightfall/poster-card"

export const MovieCard: React.FC<Movie> = ({
  id,
  poster_path,
  title,
  vote_average,
  release_date,
}) => {
  return (
    <PosterCard
      href={`/movie/${id}`}
      title={title}
      posterPath={poster_path}
      rating={vote_average}
      year={release_date ? release_date.slice(0, 4) : null}
    />
  )
}
