import {
  emitLocalDownloadProgress,
  createLocalDownloadId,
  getLocalDownloads,
  upsertLocalDownload,
} from "@/lib/downloads/store"
import type {
  DownloadEntry,
  DownloadProgressUpdate,
  DownloadSubtitle,
  RunDownloadArgs,
  RunDownloadResult,
} from "@/lib/downloads/types"

const controllers = new Map<string, AbortController>()

export const cancelWebDownload = (id: string): void => {
  controllers.get(id)?.abort()
  controllers.delete(id)
  emitLocalDownloadProgress({
    id,
    status: "error",
    lastMessage: "Cancelled",
    completedAt: Date.now(),
  })
}

export const isHlsUrl = (url: string): boolean => {
  try {
    return new URL(url).pathname.toLowerCase().includes(".m3u8")
  } catch {
    return url.toLowerCase().includes(".m3u8")
  }
}

const resolveUrl = (base: string, ref: string): string => {
  try {
    return new URL(ref, base).toString()
  } catch {
    return ref
  }
}

const stripAttributes = (line: string): Record<string, string> => {
  const attrs: Record<string, string> = {}
  const regex = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(line))) {
    attrs[match[1]] = match[2].replace(/^"|"$/g, "")
  }
  return attrs
}

const parsePlaylist = async (
  url: string,
  signal: AbortSignal
): Promise<string> => {
  const response = await fetch(url, { signal, credentials: "omit" }).catch((e) => {
    throw new Error(
      e instanceof TypeError
        ? "Couldn't read this playlist in the browser (CORS). Use Nightfall Desktop to download it."
        : e instanceof Error ? e.message : "Playlist request failed"
    )
  })
  if (!response.ok) {
    throw new Error(`Playlist request failed (${response.status})`)
  }
  return response.text()
}

const pickVariant = (
  masterUrl: string,
  content: string
): { url: string; isMaster: boolean } => {
  const lines = content.split(/\r?\n/).map((l) => l.trim())
  const variants: { url: string; bandwidth: number }[] = []
  let pending: { bandwidth: number } | null = null

  for (const line of lines) {
    if (line.startsWith("#EXT-X-STREAM-INF:")) {
      const attrs = stripAttributes(line)
      pending = { bandwidth: Number(attrs["BANDWIDTH"] || 0) }
    } else if (pending && line && !line.startsWith("#")) {
      variants.push({ url: resolveUrl(masterUrl, line), bandwidth: pending.bandwidth })
      pending = null
    }
  }

  if (variants.length === 0) return { url: masterUrl, isMaster: false }
  variants.sort((a, b) => b.bandwidth - a.bandwidth)
  return { url: variants[0].url, isMaster: true }
}

const parseMediaPlaylist = (
  playlistUrl: string,
  content: string
): { segments: string[]; initMap: string | null; encrypted: boolean; isFmp4: boolean } => {
  const lines = content.split(/\r?\n/).map((l) => l.trim())
  const segments: string[] = []
  let initMap: string | null = null
  let encrypted = false
  let isFmp4 = false

  for (const line of lines) {
    if (line.startsWith("#EXT-X-KEY:") && !line.includes("METHOD=NONE")) {
      encrypted = true
    } else if (line.startsWith("#EXT-X-MAP:")) {
      const attrs = stripAttributes(line)
      if (attrs["URI"]) initMap = resolveUrl(playlistUrl, attrs["URI"])
      if (
        (attrs["CONTENT-TYPE"] || "").includes("mp4") ||
        attrs["URI"]?.toLowerCase().includes(".mp4")
      ) {
        isFmp4 = true
      }
    } else if (line && !line.startsWith("#")) {
      const segmentUrl = resolveUrl(playlistUrl, line)
      segments.push(segmentUrl)
      if (segmentUrl.toLowerCase().includes(".m4s")) isFmp4 = true
    }
  }
  return { segments, initMap, encrypted, isFmp4 }
}

const friendlyFetchError = (error: unknown): Error => {
  if (error instanceof TypeError) {
    return new Error(
      "Couldn't reach the stream (blocked by CORS or network). Try Nightfall Desktop, which downloads without browser CORS limits."
    )
  }
  return error instanceof Error ? error : new Error("Download failed")
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Fetch with small retries — one flaky segment must not kill a whole movie. */
const fetchBufferWithRetry = async (
  url: string,
  signal: AbortSignal,
  attempts = 3
): Promise<Uint8Array> => {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fetchBuffer(url, signal)
    } catch (error) {
      lastError = error
      if (signal.aborted) throw error
      // 4xx (except 429) won't fix itself by retrying.
      const status = error instanceof Error ? /\((\d{3})\)/.exec(error.message)?.[1] : null
      if (status && status.startsWith("4") && status !== "429") break
      if (attempt < attempts - 1) await sleep(600 * (attempt + 1))
    }
  }
  throw friendlyFetchError(lastError)
}

const fetchBuffer = async (
  url: string,
  signal: AbortSignal,
  onProgress?: (loaded: number, total: number) => void
): Promise<Uint8Array> => {
  const response = await fetch(url, { signal, credentials: "omit" })
  if (!response.ok) throw new Error(`Request failed (${response.status}) for ${url}`)
  const total = Number(response.headers.get("content-length") || 0)
  if (!response.body || !onProgress) {
    const buf = new Uint8Array(await response.arrayBuffer())
    onProgress?.(buf.byteLength, total || buf.byteLength)
    return buf
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.byteLength
    onProgress(loaded, total || loaded)
  }
  const merged = new Uint8Array(loaded)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

const concatBuffers = (parts: Uint8Array[]): Uint8Array => {
  const total = parts.reduce((sum, p) => sum + p.byteLength, 0)
  const result = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.byteLength
  }
  return result
}

const formatBytes = (bytes: number): string => {
  if (bytes > 1e9) return `${(bytes / 1e9).toFixed(2)} GB`
  if (bytes > 1e6) return `${(bytes / 1e6).toFixed(1)} MB`
  if (bytes > 1e3) return `${(bytes / 1e3).toFixed(1)} KB`
  return `${bytes} B`
}

const safeFileName = (name: string): string =>
  name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").replace(/\s+/g, " ").trim() ||
  "nightfall-download"

const triggerBlobDownload = (blob: Blob, fileName: string): string => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.rel = "noopener"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  return url
}

const downloadSubtitles = async (
  subtitles: DownloadSubtitle[],
  videoBase: string,
  signal: AbortSignal
): Promise<string[]> => {
  const saved: string[] = []
  const counter: Record<string, number> = {}
  for (const sub of subtitles) {
    if (!sub?.url) continue
    const ext =
      /\.(vtt|srt|ass|ssa|sub|idx)(\?.*)?$/i.exec(sub.url)?.[1]?.toLowerCase() ||
      "vtt"
    const lang = (sub.lang || "unknown").replace(/[^a-z0-9_-]/gi, "")
    const count = counter[lang] ?? 0
    counter[lang] = count + 1
    const suffix = count > 0 ? `.${count}` : ""
    const fileName = `${videoBase}.${lang}${suffix}.${ext}`
    try {
      const data = await fetchBuffer(sub.url, signal)
      triggerBlobDownload(
        new Blob([data], { type: "text/plain;charset=utf-8" }),
        fileName
      )
      saved.push(fileName)
    } catch {
      // Subtitles are optional; never fail the whole download for them.
    }
  }
  return saved
}

export const buildDownloaderCommand = (
  url: string,
  name: string,
  downloadPath = "<download folder>"
): string =>
  `vid-dl-cli-only --cli "${url}" -f "mp4 (with Audio)" -r best -b 320 -n "${safeFileName(name)}" -d "${downloadPath}"`

export const buildYtDlpCommand = (url: string, name: string): string =>
  `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" --merge-output-format mp4 -o "${safeFileName(name)}.%(ext)s" "${url}"`

export const openStreamInNewTab = (url: string): void => {
  if (typeof window === "undefined") return
  window.open(url, "_blank", "noopener,noreferrer")
}

/**
 * Browser-side HLS/MP4 downloader used when Nightfall runs as a web app.
 * Downloads CORS-accessible streams directly; otherwise surfaces a clear
 * error so the UI can offer the desktop downloader / command fallback.
 */
export const runWebDownload = async (
  args: RunDownloadArgs
): Promise<RunDownloadResult> => {
  if (typeof window === "undefined") {
    return { ok: false, error: "Downloads require a browser or Nightfall desktop." }
  }

  const id = createLocalDownloadId()
  const controller = new AbortController()
  controllers.set(id, controller)

  const entry: DownloadEntry = {
    id,
    name: args.name,
    m3u8Url: args.m3u8Url,
    downloadPath: "Browser download",
    filePath: null,
    status: "downloading",
    progress: 0,
    speed: "",
    size: "",
    totalFragments: 0,
    completedFragments: 0,
    lastMessage: "Starting…",
    startedAt: Date.now(),
    completedAt: null,
    mediaId: args.mediaId ?? null,
    mediaType: args.mediaType ?? null,
    season: args.season ?? null,
    episode: args.episode ?? null,
    posterPath: args.posterPath ?? null,
    tmdbId: args.tmdbId ?? args.mediaId ?? null,
    subtitles: args.subtitles ?? [],
    subtitlePaths: [],
    blobUrl: null,
  }

  const emit = (update: Omit<DownloadProgressUpdate, "id">) => {
    emitLocalDownloadProgress({ id, ...update })
    Object.assign(entry, update)
  }

  upsertLocalDownload(getLocalDownloads(), entry)
  emitLocalDownloadProgress({ id, status: "downloading" })

  try {
    const baseName = safeFileName(args.name)
    let data: Uint8Array
    let ext = isHlsUrl(args.m3u8Url) ? "ts" : "mp4"

    if (isHlsUrl(args.m3u8Url)) {
      emit({ lastMessage: "Reading HLS playlist…" })
      const rawPlaylist = await parsePlaylist(args.m3u8Url, controller.signal)
      const variant = pickVariant(args.m3u8Url, rawPlaylist)
      const playlistText = variant.isMaster
        ? await parsePlaylist(variant.url, controller.signal)
        : rawPlaylist
      const playlist = parseMediaPlaylist(variant.url, playlistText)

      if (playlist.encrypted) {
        throw new Error(
          "This HLS stream is encrypted (AES-128). Use the Nightfall desktop app with vid-dl-cli-only to download it."
        )
      }
      if (playlist.segments.length === 0) {
        throw new Error("No media segments found in the HLS playlist.")
      }
      if (playlist.isFmp4) ext = "mp4"

      const parts: Uint8Array[] = []
      if (playlist.initMap) {
        parts.push(await fetchBufferWithRetry(playlist.initMap, controller.signal))
      }
      emit({
        totalFragments: playlist.segments.length,
        lastMessage: `HLS: ${playlist.segments.length} fragments`,
      })

      const segmentParts: (Uint8Array | null)[] = new Array(
        playlist.segments.length
      ).fill(null)
      const concurrency = Math.min(4, playlist.segments.length)
      let cursor = 0
      let completed = 0
      let loadedBytes = parts.reduce((sum, p) => sum + p.byteLength, 0)
      const worker = async () => {
        while (cursor < playlist.segments.length) {
          const index = cursor++
          const segment = await fetchBufferWithRetry(
            playlist.segments[index],
            controller.signal
          )
          segmentParts[index] = segment
          loadedBytes += segment.byteLength
          completed += 1
          emit({
            completedFragments: completed,
            progress: Math.min(99, Math.round((completed / playlist.segments.length) * 100)),
            size: formatBytes(loadedBytes),
            lastMessage: `Fragment ${completed} / ${playlist.segments.length}`,
          })
        }
      }
      await Promise.all(Array.from({ length: concurrency }, () => worker()))
      for (const segment of segmentParts) {
        if (segment) parts.push(segment)
      }
      data = concatBuffers(parts)
    } else {
      emit({ lastMessage: "Downloading file…" })
      data = await fetchBuffer(args.m3u8Url, controller.signal, (loaded, total) => {
        emit({
          progress: total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0,
          size: formatBytes(loaded),
          lastMessage: `${formatBytes(loaded)} downloaded`,
        })
      })
      const urlExt = /\.([a-z0-9]{2,5})(\?.*)?$/i.exec(args.m3u8Url)?.[1]?.toLowerCase()
      if (urlExt && ["mp4", "m4v", "webm", "mkv", "ts", "mov"].includes(urlExt)) {
        ext = urlExt
      }
    }

    const fileName = `${baseName}.${ext}`
    const blobUrl = triggerBlobDownload(
      new Blob([data], {
        type: ext === "mp4" ? "video/mp4" : ext === "webm" ? "video/webm" : "video/mp2t",
      }),
      fileName
    )

    if (args.subtitles?.length) {
      await downloadSubtitles(
        args.subtitles,
        `${baseName}`,
        controller.signal
      )
    }

    emit({
      status: "completed",
      progress: 100,
      completedAt: Date.now(),
      size: formatBytes(data.byteLength),
      blobUrl,
      lastMessage: "Completed",
    })
    return { ok: true, id }
  } catch (error) {
    const message =
      error instanceof DOMException && error.name === "AbortError"
        ? "Cancelled"
        : error instanceof Error
          ? error.message
          : "Browser download failed"
    emit({ status: "error", lastMessage: message, completedAt: Date.now() })
    return { ok: false, id, error: message }
  } finally {
    controllers.delete(id)
  }
}
