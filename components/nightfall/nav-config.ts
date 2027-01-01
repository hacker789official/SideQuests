import {
  BookOpen,
  Clapperboard,
  Compass,
  Home,
  Library,
  Search,
  TrendingUp,
  Trophy,
  Tv,
  Users,
  LayoutGrid,
  Download,
  Sparkles,
  Heart,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  label: string
  href?: string
  icon: LucideIcon
  /** Opens the global command search instead of navigating. */
  action?: "search"
  /** Extra path prefixes that should highlight this item. */
  match?: string[]
  description?: string
}

/** The eight destinations from the Nightfall brief, in order. */
export const primaryNav: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Movies", href: "/movie", icon: Clapperboard },
  { label: "TV", href: "/tv", icon: Tv },
  { label: "Anime", href: "/anime", icon: Compass },
  { label: "Manga", href: "/manga", icon: BookOpen },
  { label: "Library", href: "/library", icon: Library },
  { label: "Replay", href: "/wrapped", icon: Trophy },
  { label: "Search", icon: Search, action: "search" },
]

/** Items reachable from the phone "More" sheet and sidebar overflow. */
export const moreNav: NavItem[] = [
  { label: "Trending", href: "/trending/movie", icon: TrendingUp },
  { label: "Cartoons", href: "/cartoons", icon: Sparkles },
  { label: "Collections", href: "/collections", icon: LayoutGrid },
  { label: "Friends & Watch Party", href: "/friends", icon: Users },
  { label: "Support Nightfall", href: "/subscribe", icon: Heart },
  { label: "Downloads", href: "/downloads", icon: Download },
]

/** The four destinations shown directly in the phone bottom bar + More. */
export const bottomNav: NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Movies", href: "/movie", icon: Clapperboard },
  { label: "TV", href: "/tv", icon: Tv },
  { label: "Library", href: "/library", icon: Library },
]

export function isNavActive(pathname: string, item: NavItem): boolean {
  if (!item.href) return false
  if (item.href === "/") return pathname === "/"
  const prefixes = [item.href, ...(item.match ?? [])]
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

/** Human page title for the thin top bar. */
export function pageTitleForPath(pathname: string): string {
  if (pathname === "/") return "Home"
  if (pathname.startsWith("/movie/")) return "Movie"
  if (pathname.startsWith("/tv/")) return "Series"
  if (pathname.startsWith("/anime/")) return "Anime"
  if (pathname.startsWith("/manga/")) return "Manga"
  if (pathname.startsWith("/movie")) return "Movies"
  if (pathname.startsWith("/tv")) return "TV Shows"
  if (pathname.startsWith("/anime")) return "Anime"
  if (pathname.startsWith("/manga")) return "Manga"
  if (pathname.startsWith("/library")) return "Library"
  if (pathname.startsWith("/wrapped")) return "Replay"
  if (pathname.startsWith("/search")) return "Search"
  if (pathname.startsWith("/trending")) return "Trending"
  if (pathname.startsWith("/cartoons")) return "Cartoons"
  if (pathname.startsWith("/collections")) return "Collections"
  if (pathname.startsWith("/friends")) return "Friends"
  if (pathname.startsWith("/downloads")) return "Downloads"
  if (pathname.startsWith("/subscribe")) return "Support Nightfall"
  return "Nightfall"
}
