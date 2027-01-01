"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, MoveUpRight } from "lucide-react"

import { cn } from "@/lib/utils"

interface RailProps {
  title: string
  eyebrow?: string
  /** "See all" destination. */
  href?: string
  actionLabel?: string
  children: React.ReactNode
  className?: string
  /** Wider cards (Continue / episodes). */
  variant?: "poster" | "wide"
  /** Hide the whole rail if it has no children. */
  count?: number
  id?: string
}

export function Rail({
  title,
  eyebrow,
  href,
  actionLabel = "See all",
  children,
  className,
  variant = "poster",
  count,
  id,
}: RailProps) {
  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const [canPrev, setCanPrev] = React.useState(false)
  const [canNext, setCanNext] = React.useState(false)

  const update = React.useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    setCanPrev(el.scrollLeft > 8)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
  }, [])

  React.useEffect(() => {
    update()
    const el = viewportRef.current
    if (!el) return
    el.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      observer.disconnect()
    }
  }, [update, count])

  const scrollBy = (direction: 1 | -1) => {
    const el = viewportRef.current
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollBy({
      left: direction * Math.round(el.clientWidth * 0.82),
      behavior: reduce ? "auto" : "smooth",
    })
  }

  if (count === 0) return null

  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn("nf-rail group/rail", className)}
    >
      <div className="mb-3 flex items-end justify-between gap-4 px-[var(--nf-gutter)] sm:mb-4">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-1 text-overline text-nf-faint">{eyebrow}</p>
          ) : null}
          <h2
            id={id ? `${id}-title` : undefined}
            className="truncate text-title text-nf-text"
          >
            {title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {href ? (
            <Link
              href={href}
              prefetch={false}
              className="group/link hidden items-center gap-1.5 rounded-full px-2 py-1 text-caption font-bold uppercase tracking-[0.14em] text-nf-muted transition-colors hover:text-gold sm:inline-flex"
            >
              {actionLabel}
              <MoveUpRight className="size-3.5 transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5" />
            </Link>
          ) : null}
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              disabled={!canPrev}
              aria-label={`Scroll ${title} backward`}
              className="nf-rail-arrow"
            >
              <ArrowLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollBy(1)}
              disabled={!canNext}
              aria-label={`Scroll ${title} forward`}
              className="nf-rail-arrow"
            >
              <ArrowRight className="size-5" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={viewportRef}
        data-variant={variant}
        className="nf-rail-viewport px-[var(--nf-gutter)]"
        tabIndex={0}
        role="region"
        aria-label={`${title} row, scrollable`}
      >
        {children}
      </div>
    </section>
  )
}
