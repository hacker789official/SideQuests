import * as React from "react"
import Link from "next/link"
import { Star } from "lucide-react"

import { cn } from "@/lib/utils"
import { MediaPoster } from "@/components/media-poster"

export interface PosterCardProps {
  href: string
  title: string
  posterPath?: string | null
  alt?: string
  year?: string | number | null
  rating?: number | null
  /** Small overlay marker, e.g. "NEW" or an episode code. */
  badge?: React.ReactNode
  /** Optional content rendered under the title instead of the year/rating row. */
  meta?: React.ReactNode
  /** Optional progress bar (0–1) shown under the artwork. */
  progress?: number | null
  className?: string
  priority?: boolean
}

export function PosterCard({
  href,
  title,
  posterPath,
  alt,
  year,
  rating,
  badge,
  meta,
  progress,
  className,
  priority,
}: PosterCardProps) {
  const safeRating = typeof rating === "number" && rating > 0 ? rating : null
  const safeProgress =
    typeof progress === "number" && Number.isFinite(progress)
      ? Math.min(1, Math.max(0, progress))
      : null

  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={[title, year ? `(${year})` : null].filter(Boolean).join(" ")}
      className={cn("group block min-w-0", className)}
    >
      <div className="relative aspect-poster overflow-hidden rounded-media border border-[var(--nf-line)] bg-[var(--nf-surface-2)] shadow-card transition-all duration-300 ease-standard group-hover:-translate-y-1 group-hover:border-[var(--nf-line-strong)] group-hover:shadow-lift">
        <MediaPoster
          image={posterPath ?? undefined}
          alt={alt || title}
          priority={priority}
          className="poster-zoom rounded-media border-0"
        />

        {badge ? (
          <div className="absolute left-2 top-2 z-10">{badge}</div>
        ) : null}

        {safeProgress !== null && (
          <div className="absolute inset-x-0 bottom-0 z-10 px-2 pb-2">
            <div
              className="nf-progress h-[5px] bg-black/45"
              role="progressbar"
              aria-valuenow={Math.round(safeProgress * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${Math.round(safeProgress * 100)}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-1 px-0.5">
        <h3 className="line-clamp-1 text-[13px] font-bold leading-snug tracking-[-0.01em] text-nf-text transition-colors duration-200 group-hover:text-gold sm:text-sm">
          {title}
        </h3>
        {meta ?? (
          <div className="flex items-center gap-1.5 text-caption text-nf-muted">
            {safeRating !== null && (
              <span className="inline-flex items-center gap-1 font-bold text-nf-text/85">
                <Star className="size-3 fill-gold text-gold" aria-hidden />
                <span className="tnum">{safeRating.toFixed(1)}</span>
              </span>
            )}
            {safeRating !== null && year ? (
              <span aria-hidden className="text-nf-faint">
                ·
              </span>
            ) : null}
            {year ? (
              <span className="tnum text-nf-muted">{year}</span>
            ) : null}
          </div>
        )}
      </div>
    </Link>
  )
}
