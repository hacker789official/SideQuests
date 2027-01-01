/* Visual QA: capture Nightfall at the four required viewports.
   Seeds local watch history/library with real AniList artwork so the
   Continue/Library surfaces have content even when the TMDB API is blocked.
   Output: preview-shots/*.png + preview-shots/report.json
   Run: node scripts/qa-screenshots.mjs [baseUrl]
*/
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, "..", "preview-shots")
mkdirSync(OUT, { recursive: true })
const BASE = process.argv[2] || "http://127.0.0.1:3100"

async function aniList(query, variables) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  })
  const json = await res.json()
  return json.data
}

const data = await aniList(`
  query {
    anime: Page(perPage: 8) { media(type: ANIME, sort: TRENDING_DESC) {
      id title { english romaji } bannerImage coverImage { large extraLarge }
      averageScore startDate { year }
    } }
    manga: Page(perPage: 6) { media(type: MANGA, sort: TRENDING_DESC) {
      id title { english romaji } coverImage { large }
    } }
  }`)

const anime = data.anime.media
const manga = data.manga.media
const art = (m) => m.bannerImage || m.coverImage?.extraLarge || m.coverImage?.large
const poster = (m) => m.coverImage?.large || m.coverImage?.extraLarge

// Build localStorage seed (TMDB-shaped entries with absolute artwork URLs).
const history = anime.slice(0, 6).map((m, i) => ({
  id: 1000 + i,
  media_type: i % 3 === 0 ? "movie" : "tv",
  title: m.title.english || m.title.romaji,
  name: m.title.english || m.title.romaji,
  poster_path: poster(m),
  backdrop_path: art(m),
  vote_average: Math.round((m.averageScore || 80) / 10) / 10 + 1,
  release_date: `${m.startDate?.year || 2024}-01-01`,
  first_air_date: `${m.startDate?.year || 2024}-01-01`,
  number_of_episodes: 24,
  seasons: [{ season_number: 1, episode_count: 24 }],
  lastWatched: Date.now() - i * 3600_000,
}))
const watches = anime.slice(2, 7).map((m, i) => ({
  id: 2000 + i,
  media_type: i % 2 ? "tv" : "movie",
  title: m.title.english || m.title.romaji,
  name: m.title.english || m.title.romaji,
  poster_path: poster(m),
  vote_average: 8,
  addedAt: Date.now() - i * 86400_000,
}))
const watchProgress = {}
history.forEach((h, i) => {
  if (h.media_type === "tv")
    watchProgress[`tv_${h.id}`] = JSON.stringify({ season: 1, episode: 3 + i, lastWatched: Date.now() })
})
const tvEpisodeProgress = {}
history
  .filter((h) => h.media_type === "tv")
  .forEach((h) => {
    for (let e = 1; e <= 4; e++)
      tvEpisodeProgress[`${h.id}_1_${e}`] = { tvId: h.id, season: 1, episode: e, updatedAt: new Date().toISOString() }
  })

const seed = {
  watchHistory: JSON.stringify(history),
  watches: JSON.stringify(watches),
  watchProgress: JSON.stringify(watchProgress),
  sidequestsTvEpisodeProgress: JSON.stringify(tvEpisodeProgress),
  watchHistoryEnabled: "true",
}

const VIEWPORTS = [
  { name: "desktop-1440x900", width: 1440, height: 900, mobile: false },
  { name: "tablet-1024x768", width: 1024, height: 768, mobile: false, touch: true },
  { name: "phone-390x844", width: 390, height: 844, mobile: true },
  { name: "phone-land-844x390", width: 844, height: 390, mobile: true },
]

const ROUTES = [
  { name: "home", path: "/" },
  { name: "library", path: "/library" },
  { name: "replay", path: "/wrapped" },
  { name: "search", path: "/search?q=hero" },
  { name: "anime-detail", path: `/anime/${anime[0].id}` },
]

// Wait for the dev/prod server to accept requests before launching.
async function waitForServer() {
  const deadline = Date.now() + 240_000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE + "/library", { signal: AbortSignal.timeout(8000) })
      if (res.ok || res.status === 503) return true
    } catch {
      await new Promise((r) => setTimeout(r, 2500))
    }
  }
  return false
}
const up = await waitForServer()
if (!up) {
  console.error("Server did not become ready at", BASE)
  process.exit(1)
}

const browser = await chromium.launch({ headless: true })
const report = { base: BASE, shots: [], errors: {} }

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.mobile ? 2 : 1,
    isMobile: !!vp.mobile,
    hasTouch: !!(vp.mobile || vp.touch),
  })
  await context.addInitScript((s) => {
    try {
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    } catch {}
  }, seed)

  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`))
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 300)}`)
  })

  for (const route of ROUTES) {
    const file = `${vp.name}--${route.name}.png`
    try {
      await page.goto(BASE + route.path, { waitUntil: "domcontentloaded", timeout: 60000 })
      await page.waitForTimeout(3200)
      await page.screenshot({ path: join(OUT, file), fullPage: false })
      report.shots.push(file)
      if (route.name === "home" && vp.name.startsWith("desktop")) {
        await page.screenshot({ path: join(OUT, `${vp.name}--home-full.png`), fullPage: true })
      }
      if (route.name === "library" && vp.name.startsWith("phone-390")) {
        // open the More sheet on phones
        const more = page.getByRole("button", { name: /more sections/i })
        if (await more.count()) {
          await more.first().click()
          await page.waitForTimeout(900)
          await page.screenshot({ path: join(OUT, `${vp.name}--more-sheet.png`) })
          await page.keyboard.press("Escape")
        }
      }
      if (route.name === "home" && vp.name.startsWith("desktop")) {
        // open the command palette
        await page.keyboard.press("Control+k")
        await page.waitForTimeout(900)
        await page.screenshot({ path: join(OUT, `${vp.name}--search-palette.png`) })
        await page.keyboard.press("Escape")
      }
    } catch (e) {
      errors.push(`route ${route.name}: ${e.message}`)
    }
    report.errors[`${vp.name}/${route.name}`] = errors.slice(0, 8)
  }
  await context.close()
}

await browser.close()
writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2))
console.log(`Captured ${report.shots.length} screenshots to ${OUT}`)
