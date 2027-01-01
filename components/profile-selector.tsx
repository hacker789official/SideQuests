"use client"

import React, { useEffect, useState } from "react"
import { Loader2, UserCircle2 } from "lucide-react"

import { WATCH_DATA_UPDATED } from "@/lib/cloud-account"
import { saveLocalWatchData } from "@/lib/local-watch-data"
import {
  createProfile,
  getProfileWatchData,
  listProfiles,
  rememberActiveProfile,
  selectProfile,
  syncProfileWatchData,
  type ProfileSummary,
} from "@/lib/profile-account"
import { PROFILE_CHARACTER_AVATARS } from "@/lib/profile-avatars"
import { setSyncCredentials } from "@/lib/sync-config"
import {
  getLocalWatchData,
  getWatchHistoryEnabled,
  setWatchHistoryEnabled,
} from "@/lib/watch-data"
import { useAuthSession } from "@/hooks/use-auth-session"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { ClerkSignOutButton } from "@/components/clerk-sign-out-button"
import { ProfileAvatar } from "@/components/profile-avatar"

import SyncDialog from "./sync-dialog"

export const SyncStatus = () => {
  const { user, loading: authLoading } = useAuthSession()

  const [showSyncDialog, setShowSyncDialog] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncLog, setSyncLog] = useState<string>("")
  const [historyEnabled, setHistoryEnabled] = useState(true)
  const [profiles, setProfiles] = useState<ProfileSummary[]>([])
  const [activeProfileId, setActiveProfileId] = useState("")
  const [addProfileOpen, setAddProfileOpen] = useState(false)
  const [newProfileName, setNewProfileName] = useState("")
  const [newProfileAvatar, setNewProfileAvatar] = useState("hero")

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
    if (!user) {
      setProfiles([])
      setActiveProfileId("")
      setSyncCredentials(null)
      return
    }
    // Do not let stale local credentials write until this Clerk profile is hydrated.
    setSyncCredentials(null)
    void listProfiles()
      .then((result) => {
        if (!active) return
        setProfiles(result.profiles)
        setActiveProfileId(result.activeProfileId)
        return getProfileWatchData(result.activeProfileId).then(
          async ({ data }) => {
            if (!active) return
            const localOwner = localStorage.getItem(
              "sidequestsLocalLibraryOwner"
            )
            const oldAccountKey =
              localStorage.getItem("sidequestsAccountUsername") ||
              localStorage.getItem("syncEmail")
            const ownsLocalLibrary =
              localOwner === user.clerkUserId ||
              (!localOwner &&
                oldAccountKey?.toLowerCase() === user.username.toLowerCase())
            const mergeMarker = `sidequestsLocalLibraryMerged:${user.clerkUserId}`
            const local = getLocalWatchData()
            const hasLocalLibrary =
              local.watches !== "[]" ||
              local.watchHistory !== "[]" ||
              Object.keys(local.watchProgress || {}).length > 0
            if (
              ownsLocalLibrary &&
              hasLocalLibrary &&
              !localStorage.getItem(mergeMarker)
            ) {
              const mergeList = (remoteJson: string, localJson: string) => {
                const parse = (value: string) => {
                  try {
                    const parsed = JSON.parse(value || "[]")
                    return Array.isArray(parsed) ? parsed : []
                  } catch {
                    return []
                  }
                }
                const items = [...parse(remoteJson), ...parse(localJson)]
                const unique = new Map<string, any>()
                for (const item of items) {
                  if (!item || typeof item !== "object") continue
                  const key = `${
                    item.media_type || item.mediaType || "movie"
                  }:${
                    item.id ?? item.title ?? item.name ?? JSON.stringify(item)
                  }`
                  const prior = unique.get(key)
                  unique.set(key, prior ? { ...item, ...prior } : item)
                }
                return JSON.stringify([...unique.values()])
              }
              const merged = {
                ...local,
                ...data,
                watches: mergeList(data.watches || "[]", local.watches || "[]"),
                watchHistory: mergeList(
                  data.watchHistory || "[]",
                  local.watchHistory || "[]"
                ),
                watchProgress: {
                  ...(local.watchProgress || {}),
                  ...(data.watchProgress || {}),
                },
                deletedItems: {
                  ...(local.deletedItems || {}),
                  ...(data.deletedItems || {}),
                },
                updated_at: new Date().toISOString(),
              }
              await syncProfileWatchData(merged, result.activeProfileId)
              if (!active) return
              saveLocalWatchData(merged)
              localStorage.setItem(mergeMarker, "1")
            } else {
              if (
                hasLocalLibrary &&
                !ownsLocalLibrary &&
                !localStorage.getItem("sidequestsUnclaimedLocalLibrary:v1")
              ) {
                // Keep ambiguous device-only data recoverable, but never attach it to another account.
                localStorage.setItem(
                  "sidequestsUnclaimedLocalLibrary:v1",
                  JSON.stringify(local)
                )
              }
              saveLocalWatchData(data)
            }
            localStorage.setItem(
              "sidequestsLocalLibraryOwner",
              user.clerkUserId
            )
            // Enable profile-scoped autosync only after this identity's data is active.
            setSyncCredentials({ email: user.username, pin: "" })
            rememberActiveProfile(result.activeProfileId)
            window.dispatchEvent(
              new CustomEvent(WATCH_DATA_UPDATED, {
                detail: {
                  hasNewHistory: true,
                  hasNewWatches: true,
                  hasProgressUpdate: true,
                  profileChanged: true,
                  cloudChange: true,
                },
              })
            )
          }
        )
      })
      .catch((error) => {
        if (active)
          setSyncLog(
            error instanceof Error
              ? error.message
              : "Profiles could not be loaded."
          )
      })
    return () => {
      active = false
    }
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
      window.dispatchEvent(
        new CustomEvent(WATCH_DATA_UPDATED, {
          detail: {
            hasNewHistory: true,
            hasNewWatches: true,
            hasProgressUpdate: true,
            profileChanged: true,
            cloudChange: true,
          },
        })
      )
      setSyncLog(`Switched to ${result.profile.name}.`)
    } catch (error) {
      setSyncLog(
        error instanceof Error
          ? error.message
          : "Profile switch failed; local data was kept."
      )
    } finally {
      setSyncing(false)
    }
  }

  const handleCreateProfile = async () => {
    const name = newProfileName.trim()
    if (!name) return
    try {
      setSyncing(true)
      const created = await createProfile(name, newProfileAvatar)
      const data = await getProfileWatchData(created.profile.id)
      saveLocalWatchData(data.data)
      setActiveProfileId(created.activeProfileId)
      const updated = await listProfiles()
      setProfiles(updated.profiles)
      setSyncLog(`Created ${created.profile.name}.`)
      setNewProfileName("")
      setAddProfileOpen(false)
      window.dispatchEvent(
        new CustomEvent(WATCH_DATA_UPDATED, {
          detail: {
            hasNewHistory: true,
            hasNewWatches: true,
            profileChanged: true,
            cloudChange: true,
          },
        })
      )
    } catch (error) {
      setSyncLog(
        error instanceof Error
          ? error.message
          : "Profile could not be created; local data was kept."
      )
    } finally {
      setSyncing(false)
    }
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
    <div className="space-y-4 rounded-2xl border border-gold-200/15 bg-slate-950/65 p-3 shadow-[0_12px_32px_rgba(0,0,0,0.25)] backdrop-blur-md">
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
          <ProfileAvatar
            avatarId={
              profiles.find((profile) => profile.id === activeProfileId)?.avatar
            }
            name={
              profiles.find((profile) => profile.id === activeProfileId)?.name
            }
            size="sm"
          />
          <Label
            htmlFor="sidequests-profile"
            className="shrink-0 text-xs font-semibold text-white"
          >
            Profile
          </Label>
          <select
            id="sidequests-profile"
            value={activeProfileId}
            onChange={(event) => void handleProfileChange(event.target.value)}
            disabled={syncing}
            className="min-h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-slate-900 px-2 text-xs text-white"
          >
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAddProfileOpen(true)}
            disabled={syncing || profiles.length >= 5}
            className="h-9 shrink-0 px-2 text-[11px]"
          >
            Add
          </Button>
        </div>
      )}

      {user && (
        <div className="rounded-lg border border-gold-200/10 bg-gold-950/20 p-3 text-[11px] text-gold-100/80">
          Your watchlist and history sync to your signed-in profile across
          devices.
        </div>
      )}

      <Dialog open={addProfileOpen} onOpenChange={setAddProfileOpen}>
        <DialogContent className="max-w-md border-gold-200/20 bg-slate-950 text-white">
          <DialogHeader className="text-left">
            <DialogTitle className="text-xl font-black">
              New profile
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Give this profile a name and a character avatar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <input
              value={newProfileName}
              onChange={(event) => setNewProfileName(event.target.value)}
              maxLength={32}
              autoFocus
              placeholder="Profile name"
              className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none focus:border-gold-200/60"
            />
            <div className="grid grid-cols-3 gap-2">
              {PROFILE_CHARACTER_AVATARS.map((avatar) => (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => setNewProfileAvatar(avatar.id)}
                  aria-pressed={newProfileAvatar === avatar.id}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-3 transition ${
                    newProfileAvatar === avatar.id
                      ? "border-gold-200/70 bg-gold-300/10 text-gold-100"
                      : "border-white/10 bg-white/[0.025] text-slate-300 hover:border-gold-200/35"
                  }`}
                >
                  <ProfileAvatar
                    avatarId={avatar.id}
                    name={newProfileName}
                    size="md"
                  />
                  <span className="text-[10px] font-semibold">
                    {avatar.label}
                  </span>
                </button>
              ))}
            </div>
            <Button
              onClick={() => void handleCreateProfile()}
              disabled={syncing || !newProfileName.trim()}
              className="w-full rounded-xl bg-gold-300 font-bold text-slate-950 hover:bg-gold-200"
            >
              {syncing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Create profile
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <SyncDialog open={showSyncDialog} onOpenChange={setShowSyncDialog} />
    </div>
  )
}
