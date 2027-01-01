"use client"

import * as React from "react"
import Link from "next/link"
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Star,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { MediaBackdrop } from "@/components/media-backdrop"
import { WatchlistButton } from "@/components/watchlist-button"

export type FeaturedTitle = {
  id: number
  mediaType: "movie" | "tv" | "anime"
  title: string
  overview?: string | null
  year?: string | null
  rating?: number | null
  backdrop?: string | null
}

const ROTATE_MS = 7500

export function FeaturedHero({ titles }: { titles: FeaturedTitle[] }) {
  const [index, setIndex] = React.useState(0)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)
  const [manualPaused, setManualPaused] = React.useState(false)
  const [reducedMotion, setReducedMotion] = React.useState(false)

  const count = titles.length
  const active = titles[Math.min(index, Math.max(0, count - 1))]

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReducedMotion(mq.matches)
    update()
    mq.addEventListener?.("change", update)
    return () => mq.removeEventListener?.("change", update)
  }, [])

  const paused = hovered || focused || manualPaused || reducedMotion || count <= 1

  React.useEffect(() => {
    if (paused || count <= 1) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count)
    }, ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [paused, count])

  // Keep index valid if the title set changes.
  React.useEffect(() => {
    if (index > count - 1) setIndex(0)
  }, [count, index])

  if (!active) return null

  const go = (next: number) => setIndex((next + count) % count)
  const playHref =
    active.mediaType === "anime"
      ? `/anime/${active.id}`
      : `/${active.mediaType}/${active.id}?play=true`
  const detailHref = `/${active.mediaType}/${active.id}`

  return (
    <div>
    <section
      className="nf-hero"
      aria-label="Featured titles"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setFocused(false)
        }
      }}
    >
      {/* Backdrop slides */}
      {titles.map((title, i) => (
        <div
          key={`${title.mediaType}-${title.id}`}
          className={cn("nf-hero__slide", i === index && "is-active")}
          aria-hidden={i !== index}
        >
          <MediaBackdrop
            image={title.backdrop ?? undefined}
            alt=""
            size="w1280"
            priority={i === 0}
            className="nf-hero__img"
          />
        </div>
      ))}
      <div className="nf-hero__shade" aria-hidden="true" />

      {/* Content */}
      <div className="nf-hero__content">
        <p className="flex items-center gap-2 text-overline text-gold">
          <span className="inline-block size-1.5 rounded-full bg-gold" />
          Featured tonight
        </p>

        <h1 className="nf-hero__title">{active.title}</h1>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption font-semibold text-nf-muted">
          {active.year ? <span className="tnum">{active.year}</span> : null}
          {active.rating && active.rating > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Star className="size-3.5 fill-gold text-gold" aria-hidden />
              <span className="tnum font-bold text-nf-text/90">
                {active.rating.toFixed(1)}
              </span>
              <span className="text-nf-faint">/ 10</span>
            </span>
          ) : null}
          <span className="rounded-full border border-[var(--nf-line)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-nf-muted">
            {active.mediaType === "movie" ? "Movie" : "Series"}
          </span>
        </div>

        {active.overview ? (
          <p className="nf-hero__desc mt-3 line-clamp-2 max-w-xl text-[15px] leading-relaxed text-nf-muted">
            {active.overview}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={playHref}
            prefetch={false}
            className="inline-flex h-12 items-center gap-2.5 rounded-full bg-gold px-7 text-[15px] font-extrabold text-gold-ink shadow-gold transition-all duration-200 hover:-translate-y-0.5 hover:bg-gold-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--nf-bg)] active:scale-[0.98]"
          >
            <Play className="size-5 fill-current" />
            Play
          </Link>
          {active.mediaType === "anime" ? (
            <Link
              href={detailHref}
              prefetch={false}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[var(--nf-line-strong)] bg-white/[0.04] px-6 text-[15px] font-bold text-nf-text backdrop-blur-md transition hover:border-[var(--nf-gold-line)] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <Info className="size-[18px]" />
              Details
            </Link>
          ) : (
            <WatchlistButton
              key={`${active.mediaType}-${active.id}`}
              tmdbid={active.id}
              mediaType={active.mediaType}
              title={active.title}
              posterPath={null}
              voteAverage={active.rating ?? 0}
              quiet
            />
          )}
        </div>
      </div>

      {/* Desktop controls */}
      <div className="absolute bottom-7 right-7 z-[3] hidden items-center gap-2.5 sm:flex">
        <div className="mr-1 flex items-center gap-1.5" role="tablist" aria-label="Choose featured title">
          {titles.map((title, i) => (
            <button
              key={`dot-${title.mediaType}-${title.id}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show ${title.title}`}
              onClick={() => setIndex(i)}
              className={cn(
                "h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold",
                i === index
                  ? "w-7 bg-gold"
                  : "w-2 bg-white/35 hover:bg-white/70"
              )}
            />
          ))}
        </div>
        <HeroIconButton label="Previous featured title" onClick={() => go(index - 1)}>
          <ChevronLeft className="size-5" />
        </HeroIconButton>
        <HeroIconButton label="Next featured title" onClick={() => go(index + 1)}>
          <ChevronRight className="size-5" />
        </HeroIconButton>
        <HeroIconButton
          label={manualPaused ? "Resume rotation" : "Pause rotation"}
          pressed={manualPaused}
          onClick={() => setManualPaused((p) => !p)}
        >
          {manualPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </HeroIconButton>
      </div>

      {/* Mobile controls (top-right, always reachable) */}
      <div className="absolute right-3 top-3 z-[3] flex items-center gap-2 sm:hidden">
        <HeroIconButton label="Previous featured title" onClick={() => go(index - 1)}>
          <ChevronLeft className="size-5" />
        </HeroIconButton>
        <HeroIconButton label="Next featured title" onClick={() => go(index + 1)}>
          <ChevronRight className="size-5" />
        </HeroIconButton>
        <HeroIconButton
          label={manualPaused ? "Resume rotation" : "Pause rotation"}
          pressed={manualPaused}
          onClick={() => setManualPaused((p) => !p)}
        >
          {manualPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </HeroIconButton>
      </div>

    </section>

      {/* Mobile dots live below the panel so they never cover the actions */}
      <div className="flex items-center justify-center gap-1.5 pt-3 sm:hidden">
        {titles.map((title, i) => (
          <button
            key={`mdot-${title.id}`}
            type="button"
            aria-label={`Show ${title.title}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === index ? "w-5 bg-gold" : "w-1.5 bg-white/30"
            )}
          />
        ))}
      </div>
    </div>
  )
}

function HeroIconButton({
  children,
  label,
  onClick,
  pressed,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
  pressed?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid size-11 place-items-center rounded-full border border-white/15 bg-black/35 text-white backdrop-blur-md transition hover:border-gold-line hover:bg-black/55 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold active:scale-95"
    >
      {children}
    </button>
  )
}
