export type DownloadStatus = "downloading" | "completed" | "error"

export interface DownloadSubtitle {
  url: string
  lang?: string
  name?: string
  file_id?: string | number | null
}

export interface DownloadSubtitlePath {
  lang: string
  path: string
  file_id?: string | number | null
}

export interface DownloadEntry {
  id: string
  name: string
  m3u8Url: string
  downloadPath: string
  filePath: string | null
  status: DownloadStatus
  progress: number
  speed: string
  size: string
  totalFragments: number
  completedFragments: number
  lastMessage: string
  startedAt: number
  completedAt: number | null
  mediaId?: number | string | null
  mediaType?: "movie" | "tv" | "anime" | null
  season?: number | null
  episode?: number | null
  posterPath?: string | null
  tmdbId?: number | string | null
  subtitles?: DownloadSubtitle[]
  subtitlePaths?: DownloadSubtitlePath[]
  logPath?: string | null
  /** Web-only: blob URL for the downloaded file so it can be saved/re-downloaded */
  blobUrl?: string | null
}

export interface DownloadProgressUpdate {
  id: string
  name?: string
  status?: DownloadStatus
  progress?: number
  speed?: string
  size?: string
  totalFragments?: number
  completedFragments?: number
  lastMessage?: string
  filePath?: string | null
  completedAt?: number | null
  logPath?: string | null
  subtitlePaths?: DownloadSubtitlePath[]
  /** Web-only: blob URL for the downloaded file */
  blobUrl?: string | null
}

export interface SubtitleSearchResult {
  id: string
  name: string
  language: string
  source: "Wyzie" | "SubDL"
  release?: string
  downloads?: number
  directUrl?: string
  subdlPath?: string
}

export interface DownloaderCheck {
  exists: boolean
  token?: string
  reason?:
    | "no_folder"
    | "folder_permission"
    | "folder_unreadable"
    | "no_internal"
    | "no_executable"
}

export interface RunDownloadArgs {
  token?: string
  m3u8Url: string
  name: string
  downloadPath: string
  mediaId?: number | string | null
  mediaType?: "movie" | "tv" | "anime" | null
  season?: number | null
  episode?: number | null
  posterPath?: string | null
  tmdbId?: number | string | null
  subtitles?: DownloadSubtitle[]
}

export interface RunDownloadResult {
  ok: boolean
  id?: string
  error?: string
}

export const DOWNLOAD_PATH_KEY = "nightfall_download_path"
export const DOWNLOADER_FOLDER_KEY = "nightfall_downloader_folder"
export const DOWNLOADS_STORAGE_KEY = "nightfall_downloads"
export const DOWNLOAD_PROGRESS_EVENT = "nightfall-download-progress"
export const VID_DL_RELEASE_URL =
  "https://github.com/truelockmc/vid-dl-cli-only/releases/latest"
