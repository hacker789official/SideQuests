"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  CheckCircle2,
  Clipboard,
  Download,
  ExternalLink,
  FileVideo,
  FolderOpen,
  Loader2,
  Plus,
  Settings2,
  Subtitles,
  Trash2,
  X,
} from "lucide-react"

import {
  buildDownloaderCommand,
  buildYtDlpCommand,
  cancelWebDownload,
  isHlsUrl,
  openStreamInNewTab,
} from "@/lib/downloads/web-downloader"
import {
  checkDownloader,
  isTauriRuntime,
  pickFolder,
  runDownload,
  openExternal,
} from "@/lib/downloads/bridge"
import {
  DOWNLOAD_PATH_KEY,
  DOWNLOADER_FOLDER_KEY,
  VID_DL_RELEASE_URL,
  type DownloadEntry,
  type DownloaderCheck,
  type DownloadSubtitle,
  type SubtitleSearchResult,
} from "@/lib/downloads/types"
import { useDownloads } from "@/components/downloads/downloads-provider"
import {
  entitlementsFor,
  getStoredMembership,
} from "@/lib/membership"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface DownloadModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mediaName: string
  sourceUrl?: string
  tmdbId?: number | string | null
  mediaType?: "movie" | "tv" | "anime" | null
  season?: number | null
  episode?: number | null
  posterPath?: string | null
  interceptedSubtitles?: DownloadSubtitle[]
}

const binaryHint = () => {
  if (typeof navigator === "undefined") return "Windows_x64-portable"
  const ua = navigator.userAgent.toLowerCase()
  if (ua.includes("mac")) {
    return "macOS_arm64-portable (Apple Silicon) or macOS_x86_64-portable (Intel)"
  }
  if (ua.includes("linux")) return "Linux_x64-portable"
  return "Windows_x64-portable"
}

// Stable empty default: a fresh [] per render made the open-effect below
// fire on every render, looping Radix Presence setState ("Maximum update
// depth exceeded") and crashing the page when the dialog opened.
const EMPTY_SUBTITLES: DownloadSubtitle[] = []

export function DownloadModal({
  open,
  onOpenChange,
  mediaName,
  sourceUrl = "",
  tmdbId,
  mediaType,
  season,
  episode,
  posterPath,
  interceptedSubtitles = EMPTY_SUBTITLES,
}: DownloadModalProps) {
  const { downloads, start, refresh } = useDownloads()
  const [isDesktop, setIsDesktop] = useState(false)
  const [streamUrl, setStreamUrl] = useState(sourceUrl)
  const [fileName, setFileName] = useState(mediaName)
  const [downloadPath, setDownloadPath] = useState("")
  const [downloaderFolder, setDownloaderFolder] = useState("")
  const [downloader, setDownloader] = useState<DownloaderCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showSetup, setShowSetup] = useState(false)
  const [subtitles, setSubtitles] = useState<DownloadSubtitle[]>([])
  const [newSubUrl, setNewSubUrl] = useState("")
  const [newSubLang, setNewSubLang] = useState("en")
  const [subLang, setSubLang] = useState("en")
  const [subResults, setSubResults] = useState<SubtitleSearchResult[] | null>(null)
  const [subSearching, setSubSearching] = useState(false)
  const [subSearchError, setSubSearchError] = useState<string | null>(null)

  useEffect(() => {
    setIsDesktop(isTauriRuntime())
    setDownloadPath(window.localStorage.getItem(DOWNLOAD_PATH_KEY) || "")
    setDownloaderFolder(window.localStorage.getItem(DOWNLOADER_FOLDER_KEY) || "")
  }, [])

  useEffect(() => {
    if (open) {
      setStreamUrl(sourceUrl || "")
      setFileName(mediaName || "Nightfall download")
      setError(null)
      setActiveId(null)
      setSubtitles(interceptedSubtitles)
    }
  }, [open, sourceUrl, mediaName, interceptedSubtitles])

  useEffect(() => {
    if (!isDesktop || !downloaderFolder) {
      setDownloader(null)
      return
    }
    let mounted = true
    setChecking(true)
    checkDownloader(downloaderFolder).then((result) => {
      if (!mounted) return
      setDownloader(result)
      setChecking(false)
    })
    return () => {
      mounted = false
    }
  }, [isDesktop, downloaderFolder])

  const activeDownload = useMemo(
    () => downloads.find((d) => d.id === activeId) || null,
    [downloads, activeId]
  )

  const canStartDesktop = Boolean(downloader?.token && downloadPath.trim() && streamUrl.trim())
  const canStartWeb = Boolean(
    streamUrl.trim() && (isHlsUrl(streamUrl.trim()) || /\.(mp4|m4v|webm|mkv|ts|mov)(\?|$)/i.test(streamUrl.trim()))
  )
  const canStart = isDesktop ? canStartDesktop : canStartWeb

  const handlePickDownloadFolder = async () => {
    const folder = await pickFolder()
    if (folder) {
      setDownloadPath(folder)
      window.localStorage.setItem(DOWNLOAD_PATH_KEY, folder)
      setShowSetup(false)
    }
  }

  const handlePickDownloaderFolder = async () => {
    const folder = await pickFolder()
    if (folder) {
      setDownloaderFolder(folder)
      window.localStorage.setItem(DOWNLOADER_FOLDER_KEY, folder)
    }
  }

  const addSubtitle = () => {
    const url = newSubUrl.trim()
    if (!url) return
    setSubtitles((prev) => [...prev, { url, lang: newSubLang.trim() || "en" }])
    setNewSubUrl("")
  }

  const searchSubtitles = useCallback(async () => {
    if (!tmdbId) return
    setSubSearching(true)
    setSubSearchError(null)
    setSubResults(null)
    try {
      const params = new URLSearchParams({
        tmdbId: String(tmdbId),
        mediaType: mediaType === "tv" ? "tv" : "movie",
        language: subLang.trim() || "en",
      })
      if (season != null) params.set("season", String(season))
      if (episode != null) params.set("episode", String(episode))
      const res = await fetch(`/api/subtitles/search?${params.toString()}`)
      const data = (await res.json()) as {
        ok?: boolean
        results?: SubtitleSearchResult[]
        error?: string
      }
      setSubResults(data.results || [])
      if (!data.ok) setSubSearchError(data.error || "No subtitles found")
    } catch (err) {
      setSubSearchError(err instanceof Error ? err.message : "Subtitle search failed")
      setSubResults([])
    } finally {
      setSubSearching(false)
    }
  }, [tmdbId, mediaType, season, episode, subLang])

  const addSearchResult = (result: SubtitleSearchResult) => {
    const url = `${window.location.origin}/api/subtitles/file?id=${encodeURIComponent(result.id)}`
    setSubtitles((prev) =>
      prev.some((s) => s.url === url)
        ? prev
        : [
            ...prev,
            {
              url,
              lang: result.language || subLang.trim() || "en",
              name: result.name || result.release || "Subtitle",
            },
          ]
    )
  }

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setError("Could not copy to clipboard")
    }
  }

  const handleStart = async () => {
    setError(null)
    if (!canStart) return
    // Plan gate (mirrors Alfred): Free 5 downloads, Plus 100, Founder unlimited.
    // Re-downloads of the same title don't count against the limit.
    const ent = entitlementsFor(getStoredMembership().tier)
    if (ent.downloadLimit !== null) {
      const alreadyHave =
        tmdbId != null &&
        downloads.some(
          (d) =>
            String(d.tmdbId ?? d.mediaId ?? "") === String(tmdbId) &&
            (d.season ?? null) === (season ?? null) &&
            (d.episode ?? null) === (episode ?? null)
        )
      if (!alreadyHave && downloads.length >= ent.downloadLimit) {
        setError(
          `You've used all ${ent.downloadLimit} free offline downloads on the ${ent.tier} plan. Upgrade to Plus (100 downloads) or Founder (unlimited) at /subscribe — watching stays free.`
        )
        return
      }
    }
    setStarting(true)
    try {
      const name = fileName.trim() || "Nightfall download"
      const entry: DownloadEntry = {
        id: "",
        name,
        m3u8Url: streamUrl.trim(),
        downloadPath: isDesktop ? downloadPath.trim() : "Browser download",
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
        mediaId: tmdbId ?? null,
        mediaType: mediaType ?? null,
        season: season ?? null,
        episode: episode ?? null,
        posterPath: posterPath ?? null,
        tmdbId: tmdbId ?? null,
        subtitles,
        subtitlePaths: [],
        blobUrl: null,
      }

      if (isDesktop) {
        const result = await runDownload({
          token: downloader?.token,
          m3u8Url: entry.m3u8Url,
          name,
          downloadPath: entry.downloadPath,
          mediaId: entry.mediaId,
          mediaType: entry.mediaType,
          season: entry.season,
          episode: entry.episode,
          posterPath: entry.posterPath,
          tmdbId: entry.tmdbId,
          subtitles,
        })
        if (!result.ok || !result.id) {
          throw new Error(result.error || "Could not start the download")
        }
        entry.id = result.id
        start(entry)
        setActiveId(result.id)
        void refresh()
      } else {
        const { runWebDownload } = await import("@/lib/downloads/web-downloader")
        // Web downloads get their id from runWebDownload; register placeholder via progress listener.
        const result = await runWebDownload({
          m3u8Url: entry.m3u8Url,
          name,
          downloadPath: entry.downloadPath,
          mediaId: entry.mediaId,
          mediaType: entry.mediaType,
          season: entry.season,
          episode: entry.episode,
          posterPath: entry.posterPath,
          tmdbId: entry.tmdbId,
          subtitles,
        })
        if (!result.ok || !result.id) {
          throw new Error(result.error || "Browser download failed")
        }
        setActiveId(result.id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed")
    } finally {
      setStarting(false)
    }
  }

  const fallbackCommand = useMemo(() => {
    if (!streamUrl.trim() || !fileName.trim()) return ""
    return isDesktop
      ? buildDownloaderCommand(streamUrl.trim(), fileName.trim(), downloadPath.trim() || "<download folder>")
      : buildYtDlpCommand(streamUrl.trim(), fileName.trim())
  }, [streamUrl, fileName, downloadPath, isDesktop])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-gold-500/25 bg-black p-0 text-zinc-100 shadow-2xl shadow-black/80">
        <DialogHeader className="border-b border-gold-500/20 bg-gradient-to-r from-[#16140e] via-black to-[#221c0a] px-6 py-5 pr-14">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-gold-300/80">
            <Download className="size-3.5" />
            <span>{isDesktop ? "Nightfall Desktop · Native download" : "Nightfall Web · Download"}</span>
          </div>
          <DialogTitle className="mt-1 text-lg font-semibold text-white">
            Download {mediaName || "media"}
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-400">
            {isDesktop
              ? "Uses Streambert's vid-dl-cli-only downloader with optional subtitle files."
              : "Browser downloads work with CORS-accessible HLS (.m3u8) or direct video links. Encrypted streams need the desktop app."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="nf-file-name" className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              File name
            </label>
            <input
              id="nf-file-name"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="Movie or episode title"
              className="w-full rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none focus:ring-1 focus:ring-gold-400"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="nf-stream-url" className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              Stream / embed URL
            </label>
            <textarea
              id="nf-stream-url"
              value={streamUrl}
              onChange={(e) => setStreamUrl(e.target.value)}
              placeholder="https://…/playlist.m3u8 or Nightfall embed URL"
              rows={2}
              className="w-full resize-none rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none focus:ring-1 focus:ring-gold-400"
            />
            {!isDesktop && streamUrl.trim() && !canStartWeb && (
              <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
                Browser downloads need a direct <code>.m3u8</code> or video URL. Paste the stream URL from your player, or use Nightfall Desktop to download from embed links.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
              <span>
                {isHlsUrl(streamUrl)
                  ? "HLS playlist detected"
                  : "Paste an .m3u8 or direct video URL (desktop also accepts embed URLs)."}
              </span>
              {streamUrl && (
                <button
                  type="button"
                  onClick={() => openStreamInNewTab(streamUrl)}
                  className="inline-flex items-center gap-1 text-gold-300 hover:text-gold-200"
                >
                  <ExternalLink className="size-3" /> Open stream
                </button>
              )}
            </div>
          </div>

          {isDesktop ? (
            <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <FolderOpen className="size-4 text-gold-300" /> Save folder
                </span>
                <button
                  type="button"
                  onClick={() => setShowSetup((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-300 hover:text-gold-200"
                >
                  <Settings2 className="size-3.5" /> {showSetup ? "Hide setup" : "Setup"}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  value={downloadPath}
                  onChange={(e) => {
                    setDownloadPath(e.target.value)
                    window.localStorage.setItem(DOWNLOAD_PATH_KEY, e.target.value)
                  }}
                  placeholder="C:\Users\You\Downloads"
                  className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0a0a0a] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePickDownloadFolder}
                  className="shrink-0 border-white/15 bg-white/[0.04] text-xs text-zinc-200 hover:border-gold-400/50 hover:bg-gold-400/10"
                >
                  Browse
                </Button>
              </div>

              {showSetup && (
                <div className="space-y-3 border-t border-white/10 pt-3">
                  <div>
                    <p className="text-[11px] font-semibold text-zinc-200">
                      1. Download the portable downloader
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Get <code className="text-gold-300">{binaryHint()}</code> from the vid-dl-cli-only releases, extract the folder (it must contain <code className="text-gold-300">_internal</code>), then select it below.
                    </p>
                    <button
                      type="button"
                      onClick={() => void openExternal(VID_DL_RELEASE_URL)}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 underline-offset-4 hover:underline"
                    >
                      <ExternalLink className="size-3.5" /> Download vid-dl-cli-only
                    </button>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-zinc-200">
                      2. Select the extracted downloader folder
                    </p>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        value={downloaderFolder}
                        onChange={(e) => {
                          setDownloaderFolder(e.target.value)
                          window.localStorage.setItem(DOWNLOADER_FOLDER_KEY, e.target.value)
                        }}
                        placeholder="Path to extracted vid-dl-cli-only folder"
                        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0a0a0a] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handlePickDownloaderFolder}
                        className="shrink-0 border-white/15 bg-white/[0.04] text-xs text-zinc-200 hover:border-gold-400/50 hover:bg-gold-400/10"
                      >
                        Browse
                      </Button>
                    </div>
                    <div className="mt-2 text-[11px]">
                      {checking ? (
                        <span className="inline-flex items-center gap-1.5 text-zinc-400">
                          <Loader2 className="size-3 animate-spin" /> Checking downloader…
                        </span>
                      ) : downloader?.exists ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-300">
                          <CheckCircle2 className="size-3.5" /> Downloader ready
                        </span>
                      ) : downloaderFolder ? (
                        <span className="text-amber-300">
                          Downloader not found ({downloader?.reason || "no_executable"}). Open setup to install it.
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              {!downloader?.exists && downloaderFolder && (
                <button
                  type="button"
                  onClick={() => setShowSetup(true)}
                  className="text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                >
                  Downloader setup needed →
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-gold-400/20 bg-gold-400/[0.05] px-4 py-3 text-[11px] text-gold-100/80">
              Files download straight to your browser&apos;s Downloads folder. For encrypted or CORS-blocked streams, use the Nightfall desktop app with vid-dl-cli-only.
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Subtitles className="size-3.5" /> Subtitles ({subtitles.length})
              </span>
              <span className="text-[11px] text-zinc-500">Optional · saved alongside video</span>
            </div>
            {subtitles.length > 0 && (
              <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-xl border border-white/10 bg-[#0a0a0a] p-2">
                {subtitles.map((sub, i) => (
                  <div key={`${sub.url}-${i}`} className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-gold-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                      {sub.lang || "sub"}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-zinc-300">
                      {sub.name || sub.url}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubtitles((prev) => prev.filter((_, idx) => idx !== i))}
                      className="text-zinc-500 hover:text-red-400"
                      aria-label="Remove subtitle"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {tmdbId && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={subLang}
                    onChange={(e) => setSubLang(e.target.value)}
                    placeholder="Language (en)"
                    className="w-28 rounded-lg border border-white/10 bg-[#0a0a0a] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={subSearching}
                    onClick={() => void searchSubtitles()}
                    className="gap-1.5 rounded-lg border-gold-400/30 bg-gold-400/10 text-xs font-semibold text-gold-200 hover:bg-gold-400/20"
                  >
                    {subSearching ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Subtitles className="size-3.5" />
                    )}
                    Find subtitles
                  </Button>
                  <span className="text-[10px] text-zinc-500">
                    via Wyzie / SubDL
                  </span>
                </div>
                {subSearchError && (
                  <p className="text-[11px] text-amber-300">{subSearchError}</p>
                )}
                {subResults && subResults.length > 0 && (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto pt-1">
                    {subResults.map((result) => {
                      const url = `${window.location.origin}/api/subtitles/file?id=${encodeURIComponent(result.id)}`
                      const added = subtitles.some((s) => s.url === url)
                      return (
                        <div
                          key={result.id}
                          className="flex items-center gap-2 rounded-lg bg-[#0a0a0a] px-2.5 py-1.5 text-xs"
                        >
                          <span className="rounded bg-gold-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-300">
                            {result.language || "sub"}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-zinc-300" title={result.name}>
                            {result.name}
                          </span>
                          <span className="text-[10px] text-zinc-500">{result.source}</span>
                          <button
                            type="button"
                            disabled={added}
                            onClick={() => addSearchResult(result)}
                            className="text-[11px] font-bold text-gold-300 hover:text-gold-200 disabled:text-emerald-300"
                          >
                            {added ? "Added" : "+ Add"}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <input
                value={newSubUrl}
                onChange={(e) => setNewSubUrl(e.target.value)}
                placeholder="Add .vtt / .srt subtitle URL"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0a0a0a] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-gold-400 focus:outline-none"
              />
              <input
                value={newSubLang}
                onChange={(e) => setNewSubLang(e.target.value)}
                placeholder="Lang"
                className="w-16 shrink-0 rounded-lg border border-white/10 bg-[#0a0a0a] px-2 py-2 text-center text-xs text-zinc-100 focus:border-gold-400 focus:outline-none"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={addSubtitle}
                className="size-9 shrink-0 border-white/15 bg-white/[0.04] text-zinc-200 hover:border-gold-400/50"
                aria-label="Add subtitle"
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>

          {activeDownload && (
            <div className="space-y-2 rounded-xl border border-gold-400/25 bg-gold-400/[0.06] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-semibold text-gold-100">
                  {activeDownload.status === "downloading" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : activeDownload.status === "completed" ? (
                    <CheckCircle2 className="size-3.5 text-emerald-300" />
                  ) : (
                    <FileVideo className="size-3.5 text-red-300" />
                  )}
                  {activeDownload.status === "downloading"
                    ? "Downloading…"
                    : activeDownload.status === "completed"
                      ? "Completed"
                      : "Stopped"}
                </span>
                <span className="font-mono font-bold text-gold-200">
                  {activeDownload.progress}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold-400 to-sky-300 transition-all duration-300"
                  style={{ width: `${activeDownload.progress}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                <span className="min-w-0 truncate">{activeDownload.lastMessage}</span>
                <span className="flex items-center gap-2 font-mono">
                  {activeDownload.speed && <span>{activeDownload.speed}</span>}
                  {activeDownload.size && <span>{activeDownload.size}</span>}
                  {activeDownload.totalFragments > 0 && (
                    <span>
                      {activeDownload.completedFragments}/{activeDownload.totalFragments} frag
                    </span>
                  )}
                </span>
              </div>
              {activeDownload.status === "downloading" && !isDesktop && (
                <button
                  type="button"
                  onClick={() => cancelWebDownload(activeDownload.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-300 hover:text-red-200"
                >
                  <Trash2 className="size-3" /> Cancel
                </button>
              )}
            </div>
          )}

          {fallbackCommand && (
            <details className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <summary className="cursor-pointer text-[11px] font-semibold text-zinc-400">
                Command-line fallback
              </summary>
              <div className="mt-2 flex items-start gap-2">
                <code className="min-w-0 flex-1 break-all rounded-lg bg-black/50 p-2 font-mono text-[10px] text-zinc-300">
                  {fallbackCommand}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-zinc-400 hover:text-gold-300"
                  onClick={() => void copyText(fallbackCommand, "command")}
                  aria-label="Copy command"
                >
                  <Clipboard className="size-3.5" />
                </Button>
              </div>
              {copied === "command" && (
                <p className="mt-1 text-[10px] text-emerald-300">Copied</p>
              )}
            </details>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[#0a0a0e] px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="text-xs text-zinc-300 hover:text-white"
          >
            Close
          </Button>
          <Button
            type="button"
            onClick={handleStart}
            disabled={!canStart || starting}
            className="gap-2 bg-gold-400 text-xs font-bold text-slate-950 hover:bg-gold-300"
          >
            {starting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {isDesktop ? "Start download" : "Download in browser"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
