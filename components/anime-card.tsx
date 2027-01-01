import Image from "next/image"
import Link from "next/link"
import { Play, Star } from "lucide-react"
import { AniListMedia } from "@/anilist/models/media"
import {
  formatLabel,
  mediaYear,
  preferredTitle,
  scoreToTenPoint,
} from "@/anilist/utils"

interface AnimeCardProps {
  media: AniListMedia
  basePath: "anime" | "manga"
}

export const AnimeCard: React.FC<AnimeCardProps> = ({ media, basePath }) => {
  const title = preferredTitle(media)
  const year = mediaYear(media)
  const score = scoreToTenPoint(media.averageScore)
  const image = media.coverImage.extraLarge || media.coverImage.large
  const meta = [formatLabel(media.format), year].filter(Boolean).join(" · ")

  return (
    <Link
      href={`/${basePath}/${media.id}`}
      prefetch={false}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <div className="relative aspect-poster overflow-hidden rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface-2)] shadow-card transition-all duration-300 ease-standard group-hover:-translate-y-1 group-hover:border-[var(--nf-gold-line)] group-hover:shadow-lift">
        {image ? (
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 768px) 30vw, (max-width: 1024px) 20vw, 15vw"
            className="poster-zoom size-full object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center text-xs text-nf-muted">
            No Cover
          </div>
        )}

        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        {basePath === "anime" && (
          <span
            aria-hidden
            className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 scale-75 place-items-center rounded-full bg-gold text-gold-ink opacity-0 shadow-gold transition-all duration-300 group-hover:scale-100 group-hover:opacity-100"
          >
            <Play className="size-5 translate-x-[1px] fill-current" />
          </span>
        )}

        {score !== null && (
          <span className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-md border border-[var(--nf-gold-line)] bg-black/75 px-1.5 py-0.5 text-[10px] font-extrabold text-gold backdrop-blur-sm">
            <Star className="size-3 fill-gold text-gold" aria-hidden />
            <span className="tnum">{score}</span>
          </span>
        )}
      </div>

      <div className="mt-2.5 space-y-1 px-0.5">
        <h3 className="line-clamp-1 text-[13px] font-bold leading-snug text-nf-text transition-colors duration-200 group-hover:text-gold sm:text-sm">
          {title}
        </h3>
        <p className="flex items-center gap-1.5 text-caption text-nf-muted">
          <span className="font-extrabold uppercase tracking-[0.14em] text-gold/80">
            {basePath === "anime" ? "Anime" : "Manga"}
          </span>
          {meta && (
            <>
              <span aria-hidden className="size-1 rounded-full bg-gold/70" />
              <span>{meta}</span>
            </>
          )}
        </p>
      </div>
    </Link>
  )
}
