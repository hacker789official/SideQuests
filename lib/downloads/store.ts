import {
  DOWNLOADS_STORAGE_KEY,
  DOWNLOAD_PROGRESS_EVENT,
  type DownloadEntry,
  type DownloadProgressUpdate,
} from "@/lib/downloads/types"

const keyFor = (d: Partial<DownloadEntry>): string =>
  d.tmdbId && d.mediaType
    ? `${d.tmdbId}|${d.mediaType}|${d.season ?? ""}|${d.episode ?? ""}`
    : d.id || d.name || d.m3u8Url || ""

export const getLocalDownloads = (): DownloadEntry[] => {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(DOWNLOADS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as DownloadEntry[]
    if (!Array.isArray(parsed)) return []
    return dedupeDownloads(parsed)
  } catch {
    return []
  }
}

export const dedupeDownloads = (list: DownloadEntry[]): DownloadEntry[] => {
  const seen = new Map<string, DownloadEntry>()
  const sorted = [...list].sort(
    (a, b) => (b.completedAt || b.startedAt || 0) - (a.completedAt || a.startedAt || 0)
  )
  for (const entry of sorted) {
    const key = keyFor(entry)
    if (!seen.has(key)) seen.set(key, entry)
  }
  return [...seen.values()]
}

export const saveLocalDownloads = (list: DownloadEntry[]): void => {
  if (typeof window === "undefined") return
  try {
    // Persist finished downloads (completed + error) so the library survives
    // reloads — Netflix-style "Downloaded" shelf. Blob URLs are session-only,
    // so strip the URL itself but keep the entry; an in-flight download found
    // on next load is shown as interrupted (re-downloadable), not stuck.
    const toSave = list.slice(0, 100).map((d) =>
      d.status === "downloading"
        ? {
            ...d,
            status: "error" as const,
            blobUrl: null,
            lastMessage: d.lastMessage || "Interrupted — tap Download again",
          }
        : { ...d, blobUrl: null }
    )
    window.localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(toSave))
  } catch {
    // Storage quota or private mode; keep in-memory state.
  }
}

export const upsertLocalDownload = (
  list: DownloadEntry[],
  entry: DownloadEntry
): DownloadEntry[] => {
  const idx = list.findIndex((d) => d.id === entry.id)
  const next =
    idx === -1 ? [entry, ...list] : list.map((d, i) => (i === idx ? entry : d))
  saveLocalDownloads(next)
  return next
}

export const applyProgressUpdate = (
  list: DownloadEntry[],
  update: DownloadProgressUpdate
): DownloadEntry[] => {
  const idx = list.findIndex((d) => d.id === update.id)
  if (idx === -1) return list
  const next = list.map((d, i) =>
    i === idx ? ({ ...d, ...update } as DownloadEntry) : d
  )
  saveLocalDownloads(next)
  return next
}

export const emitLocalDownloadProgress = (
  update: DownloadProgressUpdate
): void => {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(DOWNLOAD_PROGRESS_EVENT, { detail: update })
  )
}

export const createLocalDownloadId = (): string => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `nf_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}
