import {
  applyProgressUpdate,
  emitLocalDownloadProgress,
  getLocalDownloads,
  saveLocalDownloads,
  upsertLocalDownload,
} from "@/lib/downloads/store"
import {
  DOWNLOAD_PROGRESS_EVENT,
  type DownloadEntry,
  type DownloadProgressUpdate,
  type DownloaderCheck,
  type RunDownloadArgs,
  type RunDownloadResult,
} from "@/lib/downloads/types"
import { runWebDownload } from "@/lib/downloads/web-downloader"

export const isTauriRuntime = (): boolean =>
  typeof window !== "undefined" &&
  typeof (window as unknown as { __TAURI_INTERNALS__?: unknown })
    .__TAURI_INTERNALS__ !== "undefined"

const invoke = async <T>(command: string, args?: Record<string, unknown>): Promise<T> => {
  const { invoke: tauriInvoke } = await import("@tauri-apps/api/core")
  return tauriInvoke<T>(command, args)
}

export const checkDownloader = async (
  folder: string
): Promise<DownloaderCheck> => {
  if (!folder) return { exists: false, reason: "no_folder" }
  if (!isTauriRuntime()) {
    return { exists: false, reason: "no_executable" }
  }
  try {
    return await invoke<DownloaderCheck>("check_downloader", { folder })
  } catch (error) {
    return {
      exists: false,
      reason: "folder_unreadable",
      ...(error ? {} : {}),
    }
  }
}

export const runDownload = async (
  args: RunDownloadArgs
): Promise<RunDownloadResult> => {
  if (isTauriRuntime() && args.token) {
    try {
      return await invoke<RunDownloadResult>("run_download", {
        args,
      })
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }
  return runWebDownload(args)
}

export const getDownloads = async (): Promise<DownloadEntry[]> => {
  const local = getLocalDownloads()
  if (!isTauriRuntime()) return local
  try {
    const native = await invoke<DownloadEntry[]>("get_downloads")
    const nativeIds = new Set(native.map((d) => d.id))
    const webOnly = local.filter((d) => !nativeIds.has(d.id))
    return [...native, ...webOnly].sort(
      (a, b) => (b.completedAt || b.startedAt) - (a.completedAt || a.startedAt)
    )
  } catch {
    return local
  }
}

export const deleteDownload = async (
  id: string,
  filePath?: string | null
): Promise<void> => {
  if (isTauriRuntime()) {
    try {
      await invoke("delete_download", { id, filePath: filePath ?? null })
    } catch {
      // Still remove from local cache.
    }
  }
  const next = getLocalDownloads().filter((d) => d.id !== id)
  saveLocalDownloads(next)
}

export const deleteAllDownloads = async (): Promise<void> => {
  if (isTauriRuntime()) {
    try {
      await invoke("delete_all_downloads")
    } catch {
      // Still clear local cache.
    }
  }
  saveLocalDownloads([])
}

export const getDownloadsSize = async (): Promise<number> => {
  if (!isTauriRuntime()) return 0
  try {
    // Rust returns a bare u64; accept both shapes defensively.
    const result = await invoke<number | { bytes: number }>("get_downloads_size")
    if (typeof result === "number") return result || 0
    return result?.bytes || 0
  } catch {
    return 0
  }
}

/**
 * Cancel an in-flight download in whichever runtime owns it.
 * Desktop: kills the native downloader process (entry stays as a cancelled
 * error so the user sees what happened). Web: aborts the fetch workers.
 */
export const cancelDownload = async (id: string): Promise<void> => {
  if (isTauriRuntime()) {
    try {
      await invoke("cancel_download", { id })
    } catch {
      // Fall through: mark cancelled locally below via progress event handling.
    }
  }
  const { cancelWebDownload } = await import("@/lib/downloads/web-downloader")
  cancelWebDownload(id)
}

export const showInFolder = async (filePath: string): Promise<void> => {
  if (!filePath || !isTauriRuntime()) return
  await invoke("show_in_folder", { filePath })
}

export const openPath = async (filePath: string): Promise<void> => {
  if (!filePath || !isTauriRuntime()) return
  await invoke("open_path", { filePath })
}

export const fileExists = async (filePath: string): Promise<boolean> => {
  if (!filePath || !isTauriRuntime()) return false
  try {
    return await invoke<boolean>("file_exists", { filePath })
  } catch {
    return false
  }
}

export const pickFolder = async (): Promise<string | null> => {
  if (!isTauriRuntime()) return null
  try {
    return await invoke<string | null>("pick_folder")
  } catch {
    return null
  }
}

export const openExternal = async (url: string): Promise<void> => {
  if (typeof window === "undefined") return
  if (isTauriRuntime()) {
    try {
      await invoke("open_external", { url })
      return
    } catch {
      // Fall through to browser.
    }
  }
  window.open(url, "_blank", "noopener,noreferrer")
}

export const recordDownloadStarted = (entry: DownloadEntry): void => {
  upsertLocalDownload(getLocalDownloads(), entry)
  emitLocalDownloadProgress({ id: entry.id, status: entry.status })
}

export type DownloadProgressListener = (update: DownloadProgressUpdate) => void

export const subscribeToDownloadProgress = async (
  listener: DownloadProgressListener
): Promise<() => void> => {
  let unlistenTauri: (() => void) | undefined
  if (isTauriRuntime()) {
    try {
      const { listen } = await import("@tauri-apps/api/event")
      unlistenTauri = await listen<DownloadProgressUpdate>(
        "download-progress",
        (event) => {
          if (event.payload?.id) {
            applyProgressUpdate(getLocalDownloads(), event.payload)
          }
          listener(event.payload)
        }
      )
    } catch {
      // Ignore listener registration errors.
    }
  }

  const localHandler = (event: Event) => {
    const detail = (event as CustomEvent<DownloadProgressUpdate>).detail
    if (detail?.id) {
      applyProgressUpdate(getLocalDownloads(), detail)
      listener(detail)
    }
  }
  if (typeof window !== "undefined") {
    window.addEventListener(DOWNLOAD_PROGRESS_EVENT, localHandler)
  }

  return () => {
    unlistenTauri?.()
    if (typeof window !== "undefined") {
      window.removeEventListener(DOWNLOAD_PROGRESS_EVENT, localHandler)
    }
  }
}
