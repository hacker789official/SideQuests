import React from "react"
import { TvShow } from "@/tmdb/models"

import { PosterCard } from "@/components/nightfall/poster-card"

export const TvCard: React.FC<TvShow> = ({
  id,
  poster_path,
  name,
  vote_average,
  first_air_date,
}) => {
  return (
    <PosterCard
      href={`/tv/${id}`}
      title={name}
      posterPath={poster_path}
      rating={vote_average}
      year={first_air_date ? first_air_date.slice(0, 4) : null}
    />
  )
}
