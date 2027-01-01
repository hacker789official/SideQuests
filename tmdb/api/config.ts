

import { getTmdbApiKey, getTmdbReadToken } from "@/lib/security/config"

// Override only for local/offline QA (e.g. pointing at an unreachable local
// port so blocked-network TMDB calls fail fast). Defaults to the official API.
const baseUrl: string =
  process.env.TMDB_API_BASE?.replace(/\/$/, "") || "https://api.themoviedb.org/3"

const defaultHeaders: Record<string, string> = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${getTmdbReadToken()}`,
}

const defaultParams: Record<string, string> = {
  language: "en-US",
  api_key: getTmdbApiKey(),
}

const apiConfig: {
  baseUrl: string
  defaultHeaders: Record<string, string>
  defaultParams: Record<string, string>
} = {
  baseUrl,
  defaultHeaders,
  defaultParams,
}

export default apiConfig
