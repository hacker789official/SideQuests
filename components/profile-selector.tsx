"use client"

import React, { useEffect, useState } from "react"
import { Loader2, UserCircle2 } from "lucide-react"

import { WATCH_DATA_UPDATED } from "@/lib/cloud-account"
import { cn } from "@/lib/utils"
import {
  getWatchHistoryEnabled,
  setWatchHistoryEnabled,
} from "@/lib/watch-data"
import { useAuthSession } from "@/hooks/use-auth-session"
import { createProfile, getProfileWatchData, listProfiles, rememberActiveProfile, selectProfile, syncProfileWatchData, type ProfileSummary } from "@/lib/profile-account"
import { saveLocalWatchData } from "@/lib/local-watch-data"
import { getLocalWatchData } from "@/lib/watch-data"
import { setSyncCredentials } from "@/lib/sync-config"
import { ClerkSignOutButton } from "@/components/clerk-sign-out-button"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

import SyncDialog from "./sync-dialog"

export const SyncStatus = () => {
  const { user, loading: authLoading } = useAuthSession()

  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncLog, setSyncLog] = useState<string>("")
  const [historyEnabled, setHistoryEnabled] = useState(true)
  const [profiles, setProfiles] = useState<ProfileSummary[]>([])
  const [activeProfileId, setActiveProfileId] = useState("")

  const updateState = () => setHistoryEnabled(getWatchHistoryEnabled())

  useEffect(() => {
    updateState()

    const handleUpdate = (e: CustomEvent) => {
      updateState()
      if (e.detail && e.detail.hasProgressUpdate) {
        setSyncLog("Cloud updates merged successfully.")
      }
    }

    window.addEventListener(WATCH_DATA_UPDATED, handleUpdate as EventListener)
    return () => {
      window.removeEventListener(
        WATCH_DATA_UPDATED,
        handleUpdate as EventListener
      )
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!user) { setProfiles([]); setActiveProfileId(""); setSyncCredentials(null); return }
    // Do not let stale local credentials write until this Clerk profile is hydrated.
    setSyncCredentials(null)
    void listProfiles().then((result) => {
      if (!active) return
      setProfiles(result.profiles)
      setActiveProfileId(result.activeProfileId)
      return getProfileWatchData(result.activeProfileId).then(async ({ data }) => {
        if (!active) return
        const localOwner = localStorage.getItem("sidequestsLocalLibraryOwner")
        const oldAccountKey = localStorage.getItem("sidequestsAccountUsername") || localStorage.getItem("syncEmail")
        const ownsLocalLibrary = localOwner === user.clerkUserId || (!localOwner && oldAccountKey?.toLowerCase() === user.username.toLowerCase())
        const mergeMarker = `sidequestsLocalLibraryMerged:${user.clerkUserId}`
        const local = getLocalWatchData()
        const hasLocalLibrary = local.watches !== "[]" || local.watchHistory !== "[]" || Object.keys(local.watchProgress || {}).length > 0
        if (ownsLocalLibrary && hasLocalLibrary && !localStorage.getItem(mergeMarker)) {
          const mergeList = (remoteJson: string, localJson: string) => {
            const parse = (value: string) => { try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed : [] } catch { return [] } }
            const items = [...parse(remoteJson), ...parse(localJson)]
            const unique = new Map<string, any>()
            for (const item of items) {
              if (!item || typeof item !== "object") continue
              const key = `${item.media_type || item.mediaType || "movie"}:${item.id ?? item.title ?? item.name ?? JSON.stringify(item)}`
              const prior = unique.get(key)
              unique.set(key, prior ? { ...item, ...prior } : item)
            }
            return JSON.stringify([...unique.values()])
          }
          const merged = {
            ...local,
            ...data,
            watches: mergeList(data.watches || "[]", local.watches || "[]"),
            watchHistory: mergeList(data.watchHistory || "[]", local.watchHistory || "[]"),
            watchProgress: { ...(local.watchProgress || {}), ...(data.watchProgress || {}) },
            deletedItems: { ...(local.deletedItems || {}), ...(data.deletedItems || {}) },
            updated_at: new Date().toISOString(),
          }
          await syncProfileWatchData(merged, result.activeProfileId)
          if (!active) return
          saveLocalWatchData(merged)
          localStorage.setItem(mergeMarker, "1")
        } else {
          if (hasLocalLibrary && !ownsLocalLibrary && !localStorage.getItem("sidequestsUnclaimedLocalLibrary:v1")) {
            // Keep ambiguous device-only data recoverable, but never attach it to another account.
            localStorage.setItem("sidequestsUnclaimedLocalLibrary:v1", JSON.stringify(local))
          }
          saveLocalWatchData(data)
        }
        localStorage.setItem("sidequestsLocalLibraryOwner", user.clerkUserId)
        // Enable profile-scoped autosync only after this identity's data is active.
        setSyncCredentials({ email: user.username, pin: "" })
        rememberActiveProfile(result.activeProfileId)
        window.dispatchEvent(new CustomEvent(WATCH_DATA_UPDATED, { detail: { hasNewHistory: true, hasNewWatches: true, hasProgressUpdate: true, profileChanged: true, cloudChange: true } }))
      })
    }).catch((error) => {
      if (active) setSyncLog(error instanceof Error ? error.message : "Profiles could not be loaded.")
    })
    return () => { active = false }
  }, [user?.username, user?.clerkUserId])

  const handleProfileChange = async (profileId: string) => {
    if (!profileId || profileId === activeProfileId) return
    try {
      setSyncing(true)
      await selectProfile(profileId)
      const result = await getProfileWatchData(profileId)
      saveLocalWatchData(result.data)
      rememberActiveProfile(profileId)
      setActiveProfileId(profileId)
      window.dispatchEvent(new CustomEvent(WATCH_DATA_UPDATED, { detail: { hasNewHistory: true, hasNewWatches: true, hasProgressUpdate: true, profileChanged: true, cloudChange: true } }))
      setSyncLog(`Switched to ${result.profile.name}.`)
    } catch (error) {
      setSyncLog(error instanceof Error ? error.message : "Profile switch failed; local data was kept.")
    } finally { setSyncing(false) }
  }

  const handleCreateProfile = async () => {
    const name = window.prompt("Name this profile")?.trim()
    if (!name) return
    try {
      setSyncing(true)
      const created = await createProfile(name)
      const data = await getProfileWatchData(created.profile.id)
      saveLocalWatchData(data.data)
      setActiveProfileId(created.activeProfileId)
      const updated = await listProfiles()
      setProfiles(updated.profiles)
      setSyncLog(`Created ${created.profile.name}.`)
      window.dispatchEvent(new CustomEvent(WATCH_DATA_UPDATED, { detail: { hasNewHistory: true, hasNewWatches: true, profileChanged: true, cloudChange: true } }))
    } catch (error) {
      setSyncLog(error instanceof Error ? error.message : "Profile could not be created; local data was kept.")
    } finally { setSyncing(false) }
  }

  const handleToggleHistory = (checked: boolean) => {
    setHistoryEnabled(checked)
    try {
      setWatchHistoryEnabled(checked)
      setSyncLog(
        checked
          ? "Watch history tracking enabled."
          : "Watch history tracking disabled."
      )
    } catch (e) {
      console.error(e)
    }
  }


  return (
    <div className="space-y-4 rounded-2xl border border-cyan-200/15 bg-slate-950/65 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.25)] backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center gap-2">
          <UserCircle2 className="size-4 text-primary" />
          <div className="space-y-0.5">
            <Label className="text-xs font-semibold text-white">Account</Label>
            <p className="max-w-[160px] truncate text-[10px] text-muted-foreground">
              {authLoading
                ? "Checking session..."
                : user
                ? user.displayName
                  ? `${user.displayName} · @${user.username}`
                  : `@${user.username}`
                : "Not signed in"}
            </p>
          </div>
        </div>
        {!authLoading &&
          (user ? (
            <ClerkSignOutButton />
          ) : (
            <Button
              size="sm"
              className="h-7 px-3 text-[11px] font-semibold"
              onClick={() => setShowSyncDialog(true)}
            >
              Sign In
            </Button>
          ))}
      </div>

      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="space-y-0.5">
          <Label
            className="cursor-pointer text-xs font-semibold text-white"
            htmlFor="track-history-switch"
          >
            Track History
          </Label>
          <p className="text-[10px] text-muted-foreground">
            Save recently watched movies & shows
          </p>
        </div>
        <Switch
          id="track-history-switch"
          checked={historyEnabled}
          onCheckedChange={handleToggleHistory}
        />
      </div>

      {user && profiles.length > 0 && (
        <div className="flex items-center gap-2 border-b border-white/5 pb-3">
          <Label htmlFor="sidequests-profile" className="shrink-0 text-xs font-semibold text-white">Profile</Label>
          <select id="sidequests-profile" value={activeProfileId} onChange={(event) => void handleProfileChange(event.target.value)} disabled={syncing} className="min-h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-slate-900 px-2 text-xs text-white">
            {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={() => void handleCreateProfile()} disabled={syncing || profiles.length >= 5} className="h-9 shrink-0 px-2 text-[11px]">Add</Button>
        </div>
      )}

      {user && (
        <div className="rounded-lg border border-cyan-200/10 bg-cyan-950/20 p-3 text-[11px] text-cyan-100/80">
          Your watchlist and history sync to your signed-in profile across devices.
        </div>
      )}

      <SyncDialog open={showSyncDialog} onOpenChange={setShowSyncDialog} />
    </div>
  )
}
