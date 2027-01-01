import Link from "next/link"
import { ArrowRight } from "lucide-react"

const filters = [
  { label: "Action", href: "/movie/discover?with_genres=28" },
  { label: "Comedy", href: "/movie/discover?with_genres=35" },
  { label: "Drama", href: "/tv/discover?with_genres=18" },
  { label: "Sci-Fi", href: "/movie/discover?with_genres=878" },
  { label: "Horror", href: "/movie/discover?with_genres=27" },
  { label: "Animation", href: "/cartoons" },
  { label: "Anime", href: "/anime" },
  { label: "Manga", href: "/manga" },
  { label: "Hindi cartoons", href: "/cartoons?lang=hi" },
  { label: "English cartoons", href: "/cartoons?lang=en" },
]

export function QuickGenreFilters() {
  return (
    <section
      className="nf-rail"
      aria-labelledby="quick-filters-title"
    >
      <div className="mb-3 flex items-end justify-between gap-4 px-[var(--nf-gutter)] sm:mb-4">
        <div>
          <p className="mb-1 text-overline text-nf-faint">
            In the mood for something
          </p>
          <h2 id="quick-filters-title" className="text-title text-nf-text">
            Browse by mood or genre
          </h2>
        </div>
        <Link
          href="/movie/discover"
          prefetch={false}
          className="group/link hidden items-center gap-1.5 rounded-full px-2 py-1 text-caption font-bold uppercase tracking-[0.14em] text-nf-muted transition-colors hover:text-gold sm:inline-flex"
        >
          Discover
          <ArrowRight className="size-3.5 transition-transform group-hover/link:translate-x-0.5" />
        </Link>
      </div>

      <div className="nf-no-scrollbar flex gap-2 overflow-x-auto px-[var(--nf-gutter)] pb-1">
        {filters.map((filter) => (
          <Link
            key={filter.label}
            href={filter.href}
            prefetch={false}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-[var(--nf-line)] bg-[var(--nf-surface)]/70 px-4 text-[13px] font-bold text-nf-muted transition-all duration-200 hover:border-[var(--nf-gold-line)] hover:bg-[var(--nf-gold-soft)] hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold active:scale-95"
          >
            {filter.label}
          </Link>
        ))}
      </div>
    </section>
  )
}
