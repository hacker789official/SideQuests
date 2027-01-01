"use client"

import { useState } from "react"
import { Film, X } from "lucide-react"

export function HeroTrailerPreview({ trailerKey }: { trailerKey?: string }) {
  const [playing, setPlaying] = useState(false)
  const safeKey =
    trailerKey && /^[A-Za-z0-9_-]{6,20}$/.test(trailerKey)
      ? trailerKey
      : undefined
  if (!safeKey) return null
  const src = `https://www.youtube-nocookie.com/embed/${safeKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${safeKey}&playsinline=1&rel=0`
  return (
    <>
      <button
        type="button"
        className="sq-glass-action"
        onClick={() => setPlaying((value) => !value)}
        aria-label={
          playing ? "Stop trailer preview" : "Play muted trailer preview"
        }
        aria-pressed={playing}
      >
        {playing ? (
          <X aria-hidden="true" className="size-4" />
        ) : (
          <Film aria-hidden="true" className="size-4" />
        )}
        <span>{playing ? "Stop preview" : "Preview trailer"}</span>
      </button>
      {playing && (
        <div className="sq-stage__video-frame" aria-hidden="true">
          <iframe
            className="sq-stage__video"
            src={src}
            title="Muted cinematic trailer preview"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            tabIndex={-1}
          />
        </div>
      )}
    </>
  )
}
