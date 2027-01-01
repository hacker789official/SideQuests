"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Shuffle } from "lucide-react"

export type ShuffleChoice = { id: number; mediaType: "movie" | "tv" }
export function SideQuestShuffle({
  choices,
  featuredMovieId,
}: {
  choices: ShuffleChoice[]
  featuredMovieId?: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  if (!choices.length) return null
  const shuffle = () => {
    const pool = choices.filter(
      (item) => !(item.mediaType === "movie" && item.id === featuredMovieId)
    )
    const item = (pool.length ? pool : choices)[
      Math.floor(Math.random() * (pool.length || choices.length))
    ]
    startTransition(() => router.push(`/${item.mediaType}/${item.id}`))
  }
  return (
    <button
      type="button"
      className="sq-glass-action"
      onClick={shuffle}
      disabled={pending}
      aria-label="Surprise me with a trending movie or series"
    >
      <Shuffle aria-hidden="true" className="size-4" />
      <span>{pending ? "Opening your pick…" : "Surprise me"}</span>
    </button>
  )
}
