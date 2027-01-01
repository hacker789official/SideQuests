"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  HardDrive,
  Loader2,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react"

import { useDownloads } from "@/components/downloads/downloads-provider"
import { DownloadModal } from "@/components/downloads/download-modal"
import { getDownloadsSize, openExternal } from "@/lib/downloads/bridge"
import { VID_DL_RELEASE_URL, type DownloadEntry } from "@/lib/downloads/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const formatStamp = (ms: number | null | undefined) => {
  if (!ms) return ""
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return ""
  }
}

type Filter = "all" | "active" | "completed" | "error"

export default function DownloadsPage() {
  const { downloads, refresh, remove, clearAll, cancel, openFile, revealFile } =
    useDownloads()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [showAdd, setShowAdd] = useState(false)
  const [totalBytes, setTotalBytes] = useState(0)

  useEffect(() => {
    void refresh()
    void getDownloadsSize().then(setTotalBytes)
  }, [refresh])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return downloads
      .filter((d) => {
        if (filter === "active" && d.status !== "downloading") return false
        if (filter === "completed" && d.status !== "completed") return false
        if (filter === "error" && d.status !== "error") return false
        if (!q) return true
        return (
          d.name.toLowerCase().includes(q) ||
          d.m3u8Url.toLowerCase().includes(q) ||
          d.lastMessage.toLowerCase().includes(q)
        )
      })
      .sort(
        (a, b) =>
          (b.completedAt || b.startedAt || 0) - (a.completedAt || a.startedAt || 0)
      )
  }, [downloads, filter, query])

  const counts = useMemo(
    () => ({
      all: downloads.length,
      active: downloads.filter((d) => d.status === "downloading").length,
      completed: downloads.filter((d) => d.status === "completed").length,
      error: downloads.filter((d) => d.status === "error").length,
    }),
    [downloads]
  )

  const handleRemove = async (entry: DownloadEntry) => {
    await remove(entry.id, entry.filePath)
    void getDownloadsSize().then(setTotalBytes)
  }

  const handleClear = async () => {
    await clearAll()
    setTotalBytes(0)
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-[var(--nf-gutter)] pb-16 pt-8 sm:pt-10">
      <header className="flex flex-col gap-5 border-b border-[var(--nf-line)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
            <Download className="size-3.5" /> NIGHTFALL DOWNLOADS
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-nf-text sm:text-[2.6rem] sm:leading-[1.05]">
            Keep your <span className="text-gold">favorites</span> offline.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-nf-muted">
            Download movies, shows and anime to watch offline — like Netflix downloads.
            Track progress, open finished files, and manage your shelf in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void openExternal(VID_DL_RELEASE_URL)}
            className="gap-2 rounded-xl border-[var(--nf-line)] bg-[var(--nf-surface)] text-xs font-semibold text-nf-text hover:border-[var(--nf-gold-line)] hover:text-gold"
          >
            <ExternalLink className="size-3.5" /> Get downloader
          </Button>
          <Button
            type="button"
            onClick={() => setShowAdd(true)}
            className="gap-2 rounded-xl bg-gold text-xs font-extrabold text-gold-ink shadow-gold hover:bg-gold-strong"
          >
            <Plus className="size-4" /> New download
          </Button>
        </div>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search downloads…"
            className="h-11 w-full rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] pl-9 pr-3 text-xs text-nf-text placeholder:text-nf-faint focus:border-[var(--nf-gold-line)] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-3 text-[11px] text-nf-muted">
          {totalBytes > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="size-3.5 text-gold" />
              {(totalBytes / 1e9).toFixed(2)} GB on disk
            </span>
          )}
          {downloads.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1.5 font-semibold text-red-300 hover:text-red-200"
            >
              <Trash2 className="size-3.5" /> Clear all
            </button>
          )}
        </div>
      </div>

      <Tabs
        value={filter}
        onValueChange={(value) => setFilter(value as Filter)}
        className="mt-5"
      >
        <TabsList className="flex w-full flex-wrap gap-1 rounded-xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-1">
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["completed", "Completed"],
              ["error", "Stopped"],
            ] as const
          ).map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="gap-2 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-nf-muted data-[state=active]:bg-[var(--nf-gold-soft)] data-[state=active]:text-gold"
            >
              {label}
              <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px]">
                {counts[value]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={filter} className="mt-5">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--nf-line-strong)] bg-[var(--nf-surface)] px-6 py-20 text-center">
              <span className="grid size-14 place-items-center rounded-2xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold">
                <Film className="size-6" />
              </span>
              <h2 className="mt-4 text-lg font-extrabold text-nf-text">
                {downloads.length === 0
                  ? "No downloads yet"
                  : "Nothing matches this view"}
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-nf-muted">
                {downloads.length === 0
                  ? "Open any title's player and hit Download, or paste a stream URL to get started."
                  : "Try a different search or filter."}
              </p>
              {downloads.length === 0 && (
                <Button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  className="mt-5 gap-2 rounded-xl bg-gold text-xs font-extrabold text-gold-ink shadow-gold hover:bg-gold-strong"
                >
                  <Plus className="size-4" /> Start a download
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[var(--nf-line)] bg-[var(--nf-surface)] p-4 transition hover:border-[var(--nf-gold-line)] sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    {entry.posterPath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://image.tmdb.org/t/p/w92${entry.posterPath}`}
                        alt=""
                        className="h-24 w-16 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="grid h-24 w-16 shrink-0 place-items-center rounded-lg border border-[var(--nf-line)] bg-[var(--nf-surface-2)] text-gold/70">
                        <Film className="size-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-extrabold text-nf-text sm:text-base">
                          {entry.name}
                        </h3>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            entry.status === "completed" &&
                              "bg-emerald-400/15 text-emerald-300",
                            entry.status === "downloading" &&
                              "bg-[var(--nf-gold-soft)] text-gold",
                            entry.status === "error" && "bg-red-400/15 text-red-300"
                          )}
                        >
                          {entry.status === "completed" ? (
                            <CheckCircle2 className="size-3" />
                          ) : entry.status === "downloading" ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <XCircle className="size-3" />
                          )}
                          {entry.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-nf-muted">
                        {entry.mediaType && (
                          <span className="uppercase tracking-wider text-nf-muted">
                            {entry.mediaType}
                            {entry.season != null &&
                              ` · S${entry.season}E${entry.episode ?? 1}`}
                          </span>
                        )}
                        {entry.size && <span>{entry.size}</span>}
                        {entry.completedAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" />
                            {formatStamp(entry.completedAt)}
                          </span>
                        )}
                        {entry.downloadPath && (
                          <span className="truncate">{entry.downloadPath}</span>
                        )}
                      </div>

                      {entry.status === "downloading" && (
                        <div className="mt-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="min-w-0 truncate text-nf-muted">
                              {entry.lastMessage}
                            </span>
                            <span className="shrink-0 font-mono font-bold text-gold">
                              {entry.progress}%
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-gold-deep via-gold to-gold-strong transition-all duration-300"
                              style={{ width: `${entry.progress}%` }}
                            />
                          </div>
                          {(entry.speed || entry.totalFragments > 0) && (
                            <div className="flex gap-3 font-mono text-[10px] text-nf-faint">
                              {entry.speed && <span>{entry.speed}</span>}
                              {entry.totalFragments > 0 && (
                                <span>
                                  {entry.completedFragments}/{entry.totalFragments}{" "}
                                  fragments
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {entry.status !== "downloading" && entry.lastMessage && (
                        <p
                          className={cn(
                            "mt-2 truncate text-[11px]",
                            entry.status === "error" ? "text-red-300/80" : "text-nf-muted"
                          )}
                          title={entry.lastMessage}
                        >
                          {entry.lastMessage}
                        </p>
                      )}

                      {entry.subtitlePaths && entry.subtitlePaths.length > 0 && (
                        <p className="mt-1 text-[10px] text-gold/80">
                          {entry.subtitlePaths.length} subtitle file(s) saved
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {entry.filePath && entry.status === "completed" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void openFile(entry.filePath!)}
                            className="gap-1.5 rounded-lg bg-[var(--nf-gold-soft)] text-xs font-bold text-gold hover:bg-[var(--nf-gold-soft)]"
                          >
                            <ExternalLink className="size-3.5" /> Open
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void revealFile(entry.filePath!)}
                            className="gap-1.5 rounded-lg border-[var(--nf-line)] bg-[var(--nf-surface-2)] text-xs text-nf-text hover:border-[var(--nf-gold-line)]"
                          >
                            <FolderOpen className="size-3.5" /> Folder
                          </Button>
                        </>
                      )}
                      {entry.blobUrl && entry.status === "completed" && (
                        <a
                          href={entry.blobUrl}
                          download={`${entry.name}.mp4`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--nf-gold-soft)] px-3 text-xs font-bold text-gold hover:brightness-125"
                        >
                          <Download className="size-3.5" /> Save again
                        </a>
                      )}
                      {entry.status === "downloading" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void cancel(entry.id)}
                          className="gap-1.5 rounded-lg border-red-400/25 bg-red-400/10 text-xs text-red-200 hover:bg-red-400/20"
                        >
                          <XCircle className="size-3.5" /> Cancel
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => void handleRemove(entry)}
                        className="size-9 text-nf-faint hover:text-red-400"
                        aria-label={`Delete ${entry.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <DownloadModal
        open={showAdd}
        onOpenChange={setShowAdd}
        mediaName="new download"
        sourceUrl=""
      />
    </main>
  )
}
