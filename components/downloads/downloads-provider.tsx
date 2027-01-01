"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import {
  deleteAllDownloads,
  deleteDownload,
  getDownloads,
  openPath,
  recordDownloadStarted,
  showInFolder,
  subscribeToDownloadProgress,
} from "@/lib/downloads/bridge"
import {
  applyProgressUpdate,
  getLocalDownloads,
} from "@/lib/downloads/store"
import type {
  DownloadEntry,
  DownloadProgressUpdate,
} from "@/lib/downloads/types"
import { cancelWebDownload } from "@/lib/downloads/web-downloader"

interface DownloadsContextValue {
  downloads: DownloadEntry[]
  activeCount: number
  refresh: () => Promise<void>
  start: (entry: DownloadEntry) => void
  update: (progress: DownloadProgressUpdate) => void
  remove: (id: string, filePath?: string | null) => Promise<void>
  clearAll: () => Promise<void>
  cancel: (id: string) => Promise<void>
  openFile: (filePath: string) => Promise<void>
  revealFile: (filePath: string) => Promise<void>
}

const DownloadsContext = createContext<DownloadsContextValue | null>(null)

export function DownloadsProvider({ children }: { children: ReactNode }) {
  const [downloads, setDownloads] = useState<DownloadEntry[]>([])

  const refresh = useCallback(async () => {
    const list = await getDownloads()
    setDownloads(list)
  }, [])

  useEffect(() => {
    void refresh()
    let mounted = true
    let unsubscribe: (() => void) | undefined
    subscribeToDownloadProgress((update) => {
      if (!mounted) return
      setDownloads((prev) => {
        if (!prev.some((d) => d.id === update.id)) {
          const existing = getLocalDownloads().find((d) => d.id === update.id)
          if (existing) return applyProgressUpdate([existing, ...prev], update)
          return prev
        }
        return applyProgressUpdate(prev, update)
      })
    }).then((fn) => {
      if (mounted) unsubscribe = fn
      else fn()
    })
    return () => {
      mounted = false
      unsubscribe?.()
    }
  }, [refresh])

  const start = useCallback((entry: DownloadEntry) => {
    recordDownloadStarted(entry)
    setDownloads((prev) =>
      prev.some((d) => d.id === entry.id)
        ? applyProgressUpdate(prev, { id: entry.id, status: entry.status })
        : [entry, ...prev]
    )
  }, [])

  const update = useCallback((progress: DownloadProgressUpdate) => {
    setDownloads((prev) => applyProgressUpdate(prev, progress))
  }, [])

  const remove = useCallback(
    async (id: string, filePath?: string | null) => {
      if (downloads.find((d) => d.id === id)?.blobUrl) {
        URL.revokeObjectURL(downloads.find((d) => d.id === id)!.blobUrl!)
      }
      setDownloads((prev) => prev.filter((d) => d.id !== id))
      await deleteDownload(id, filePath)
    },
    [downloads]
  )

  const clearAll = useCallback(async () => {
    downloads.forEach((d) => {
      if (d.blobUrl) URL.revokeObjectURL(d.blobUrl)
    })
    setDownloads([])
    await deleteAllDownloads()
  }, [downloads])

  const cancel = useCallback(async (id: string) => {
    cancelWebDownload(id)
    update({ id, status: "error", lastMessage: "Cancelled", completedAt: Date.now() })
  }, [update])

  const openFile = useCallback(async (filePath: string) => {
    await openPath(filePath)
  }, [])

  const revealFile = useCallback(async (filePath: string) => {
    await showInFolder(filePath)
  }, [])

  const value = useMemo<DownloadsContextValue>(
    () => ({
      downloads,
      activeCount: downloads.filter((d) => d.status === "downloading").length,
      refresh,
      start,
      update,
      remove,
      clearAll,
      cancel,
      openFile,
      revealFile,
    }),
    [downloads, refresh, start, update, remove, clearAll, cancel, openFile, revealFile]
  )

  return (
    <DownloadsContext.Provider value={value}>
      {children}
    </DownloadsContext.Provider>
  )
}

export const useDownloads = (): DownloadsContextValue => {
  const ctx = useContext(DownloadsContext)
  if (!ctx) {
    throw new Error("useDownloads must be used inside DownloadsProvider")
  }
  return ctx
}
