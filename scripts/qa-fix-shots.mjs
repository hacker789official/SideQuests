/* Focused verification for QA fixes: populated hero, landscape, mobile tabs. */
import { chromium } from "@playwright/test"
import { mkdirSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, "..", "preview-shots", "fixes")
mkdirSync(OUT, { recursive: true })
const BASE = "http://127.0.0.1:3100"

async function aniList(query) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  })
  return (await res.json()).data
}
const data = await aniList(`query { Page(perPage: 6){ media(type: ANIME, sort: TRENDING_DESC){
  id title{ english romaji } coverImage{ large } bannerImage averageScore startDate{ year } } } }`)
const anime = data.Page.media
const seedHistory = anime.slice(0, 6).map((m, i) => ({
  id: 1000 + i, media_type: i % 3 === 0 ? "movie" : "tv",
  title: m.title.english || m.title.romaji, name: m.title.english || m.title.romaji,
  poster_path: m.coverImage.large, backdrop_path: m.bannerImage || m.coverImage.large,
  vote_average: 8, release_date: "2026-01-01", first_air_date: "2026-01-01",
  number_of_episodes: 24, seasons: [{ season_number: 1, episode_count: 24 }],
  lastWatched: Date.now() - i * 3600e3,
}))
const seed = {
  watchHistory: JSON.stringify(seedHistory),
  watches: "[]",
  watchProgress: JSON.stringify({ tv_1001: JSON.stringify({ season: 1, episode: 4 }) }),
  sidequestsTvEpisodeProgress: JSON.stringify({ "1001_1_1": {}, "1001_1_2": {}, "1001_1_3": {}, "1001_1_4": {} }),
  watchHistoryEnabled: "true",
}

async function waitForServer() {
  const deadline = Date.now() + 240000
  while (Date.now() < deadline) {
    try {
      const r = await fetch(BASE + "/", { signal: AbortSignal.timeout(8000) })
      if (r.ok) return
    } catch { await new Promise((r) => setTimeout(r, 2500)) }
  }
  throw new Error("server not ready")
}
await waitForServer()

const browser = await chromium.launch({ headless: true })
const jobs = [
  { name: "desktop-home", w: 1440, h: 900, route: "/", seed: false },
  { name: "phone-home", w: 390, h: 844, route: "/", seed: false, mobile: true },
  { name: "phone-land-home", w: 844, h: 390, route: "/", seed: false, mobile: true },
  { name: "phone-library-tabs", w: 390, h: 844, route: "/library", seed: true, mobile: true },
]
for (const job of jobs) {
  const ctx = await browser.newContext({
    viewport: { width: job.w, height: job.h },
    deviceScaleFactor: job.mobile ? 2 : 1,
    isMobile: !!job.mobile, hasTouch: !!job.mobile,
  })
  if (job.seed) await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v) }, seed)
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  try {
    await page.goto(BASE + job.route, { waitUntil: "domcontentloaded", timeout: 90000 })
    await page.waitForTimeout(6000)
    await page.screenshot({ path: join(OUT, `${job.name}.png`) })
    writeFileSync(join(OUT, `${job.name}.errors.json`), JSON.stringify(errors, null, 2))
    console.log("shot", job.name, errors.length ? `errors: ${errors.length}` : "")
  } catch (e) {
    console.log("FAIL", job.name, e.message)
  }
  await ctx.close()
}
await browser.close()
console.log("done")
