"use client"

import Link from "next/link"
import {
  ArrowUpRight,
  BookOpen,
  Clapperboard,
  Compass,
  History,
  Library,
  MessagesSquare,
  Radio,
  Smile,
  Sparkles,
  TrendingUp,
  Trophy,
  Tv,
  UsersRound,
  type LucideIcon,
} from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type SideQuestLink = {
  title: string
  description: string
  href: string
  icon: LucideIcon
}

type SideQuestChapter = {
  id: string
  tab: string
  eyebrow: string
  title: string
  description: string
  action: string
  actionHref: string
  links: SideQuestLink[]
}

const chapters: SideQuestChapter[] = [
  {
    id: "discover",
    tab: "Discover",
    eyebrow: "THE CATALOG",
    title: "One portal. A whole universe of stories.",
    description:
      "Move from tonight's movie pick to a new series, anime, manga, or cartoon without leaving your discovery hub. Browse what is trending or narrow the field by genre.",
    action: "Explore trending",
    actionHref: "/trending",
    links: [
      {
        title: "Movies",
        description: "Discover popular, current, and top-rated films.",
        href: "/movie/discover",
        icon: Clapperboard,
      },
      {
        title: "TV shows",
        description: "Find a new series and explore its seasons.",
        href: "/tv/discover",
        icon: Tv,
      },
      {
        title: "Anime",
        description: "Follow trending and highly rated anime.",
        href: "/anime",
        icon: Sparkles,
      },
      {
        title: "Manga",
        description: "Browse manga picks from the reading room.",
        href: "/manga",
        icon: BookOpen,
      },
      {
        title: "Cartoons",
        description: "Explore animation for every kind of afternoon.",
        href: "/cartoons",
        icon: Smile,
      },
      {
        title: "What is trending",
        description: "See what is finding an audience right now.",
        href: "/trending",
        icon: TrendingUp,
      },
    ],
  },
  {
    id: "library",
    tab: "Your library",
    eyebrow: "YOUR PERSONAL SHELF",
    title: "Keep your place. Pick up your story.",
    description:
      "Bring your watchlist and viewing history together. Revisit saved titles, continue where you left off, and look back on the stories that shaped your year.",
    action: "Open your library",
    actionHref: "/library",
    links: [
      {
        title: "My Library",
        description: "Return to saved titles and your personal collection.",
        href: "/library",
        icon: Library,
      },
      {
        title: "Watch history",
        description: "Find the stories you started and keep watching.",
        href: "/library",
        icon: History,
      },
      {
        title: "Year in Replay",
        description: "Revisit your year in stories and watch sessions.",
        href: "/wrapped",
        icon: Trophy,
      },
      {
        title: "Browse new picks",
        description: "Add your next favorite from the movie catalog.",
        href: "/movie/popular",
        icon: Compass,
      },
    ],
  },
  {
    id: "friends",
    tab: "With your people",
    eyebrow: "BETTER TOGETHER",
    title: "Make the next watch a shared quest.",
    description:
      "Find friends by username, chat privately, and bring a group together in a watch party. Membership details are there when you want to see what is included.",
    action: "Meet your friends",
    actionHref: "/friends",
    links: [
      {
        title: "Friends & chat",
        description: "Find people and keep the conversation going.",
        href: "/friends",
        icon: UsersRound,
      },
      {
        title: "Watch parties",
        description: "Start a shared watch from your friends hub.",
        href: "/friends",
        icon: Radio,
      },
      {
        title: "Membership",
        description: "See membership options and included benefits.",
        href: "/subscribe",
        icon: Sparkles,
      },
      {
        title: "Explore together",
        description: "Pick a trending title for your next group watch.",
        href: "/trending/movie",
        icon: MessagesSquare,
      },
    ],
  },
]

export function SideQuestsOverview() {
  return (
    <section
      className="mx-auto w-full max-w-[1380px] px-4 py-14 sm:px-6 lg:px-10 lg:py-20"
      aria-labelledby="sidequests-overview-title"
    >
      <div className="max-w-3xl">
        <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-primary">
          <span className="size-2 rounded-full bg-primary shadow-[0_0_14px_hsl(var(--primary))]" />
          SIDEQUESTS, ALL IN ONE PLACE
        </p>
        <h2
          id="sidequests-overview-title"
          className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.055em] text-foreground sm:text-4xl lg:text-5xl"
        >
          Find the story. Keep the feeling.
        </h2>
        <p className="mt-4 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          SideQuests brings discovery, your personal library, and your people
          together. Choose a chapter to see what you can do next.
        </p>
      </div>

      <Tabs defaultValue={chapters[0].id} className="mt-8">
        <TabsList
          aria-label="Explore SideQuests features"
          className="scrollbar-hidden flex h-auto w-full justify-start gap-2 overflow-x-auto rounded-none bg-transparent p-0"
        >
          {chapters.map((chapter) => (
            <TabsTrigger
              key={chapter.id}
              value={chapter.id}
              className="shrink-0 rounded-full border border-border bg-card/60 px-4 py-2.5 text-xs font-bold text-muted-foreground transition hover:border-primary/30 hover:text-foreground focus-visible:ring-primary data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none sm:px-5 sm:text-sm"
            >
              {chapter.tab}
            </TabsTrigger>
          ))}
        </TabsList>

        {chapters.map((chapter) => (
          <TabsContent key={chapter.id} value={chapter.id} className="mt-4">
            <div className="grid gap-7 rounded-3xl border border-border bg-card/70 p-5 sm:p-7 lg:grid-cols-[minmax(240px,0.75fr)_minmax(0,1.25fr)] lg:gap-10 lg:p-9">
              <div className="flex flex-col items-start">
                <p className="text-[0.65rem] font-extrabold tracking-[0.18em] text-primary">
                  {chapter.eyebrow}
                </p>
                <h3 className="mt-3 max-w-sm text-balance text-2xl font-extrabold leading-tight -tracking-wider text-foreground sm:text-3xl">
                  {chapter.title}
                </h3>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  {chapter.description}
                </p>
                <Link
                  href={chapter.actionHref}
                  prefetch={false}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {chapter.action}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {chapter.links.map(
                  ({ title, description, href, icon: Icon }) => (
                    <Link
                      key={title}
                      href={href}
                      prefetch={false}
                      className="group flex min-h-28 items-start gap-3 rounded-2xl border border-border/80 bg-background/50 p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="group-hover:bg-primary/[0.14] grid size-10 shrink-0 place-items-center rounded-xl border border-primary/20 bg-primary/[0.08] text-primary transition">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <strong className="text-sm font-bold text-foreground">
                            {title}
                          </strong>
                          <ArrowUpRight
                            className="group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100 size-4 shrink-0 text-primary opacity-65 transition"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                          {description}
                        </span>
                      </span>
                    </Link>
                  )
                )}
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  )
}
