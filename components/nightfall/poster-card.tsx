import * as React from "react"
import Link from "next/link"
import { Play, Star } from "lucide-react"

import { cn } from "@/lib/utils"
import { MediaPoster } from "@/components/media-poster"

export interface PosterCardProps {
  href: string
  title: string
  posterPath?: string | null
  alt?: string
  year?: string | number | null
  rating?: number | null
  badge?: React.ReactNode
  meta?: React.ReactNode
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
      className={cn("group block min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold", className)}
    >
      <div className="relative aspect-poster overflow-hidden rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface-2)] shadow-card transition-all duration-300 ease-standard group-hover:-translate-y-1 group-hover:border-[var(--nf-gold-line)] group-hover:shadow-lift">
        <MediaPoster
          image={posterPath ?? undefined}
          alt={alt || title}
          priority={priority}
          className="poster-zoom rounded-xl border-0"
        />

        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 scale-75 place-items-center rounded-full bg-gold text-gold-ink opacity-0 shadow-gold transition-all duration-300 group-hover:scale-100 group-hover:opacity-100"
        >
          <Play className="size-5 translate-x-[1px] fill-current" />
        </span>

        {safeRating !== null && (
          <span className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-md border border-[var(--nf-gold-line)] bg-black/75 px-1.5 py-0.5 text-[10px] font-extrabold text-gold backdrop-blur-sm">
            <Star className="size-3 fill-gold text-gold" aria-hidden />
            <span className="tnum">{safeRating.toFixed(1)}</span>
          </span>
        )}

        {badge ? (
          <div className="absolute left-2 top-2 z-10">{badge}</div>
        ) : null}

        {safeProgress !== null && (
          <div className="absolute inset-x-0 bottom-0 z-10 px-2 pb-2">
            <div
              className="nf-progress h-[5px] bg-black/50"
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
            {year ? <span className="tnum text-nf-muted">{year}</span> : null}
            {safeRating !== null && year ? (
              <span aria-hidden className="size-1 rounded-full bg-gold/70" />
            ) : null}
            {safeRating !== null && (
              <span className="inline-flex items-center gap-1 font-bold text-nf-text/85">
                <Star className="size-3 fill-gold text-gold" aria-hidden />
                <span className="tnum">{safeRating.toFixed(1)}</span>
                <span className="font-medium text-nf-faint">/ 10</span>
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  )
}
