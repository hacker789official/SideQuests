import type { WatchData } from "@/lib/cloud-account"

export type ProfileSummary = {
  id: string
  name: string
  avatar: string
  createdAt: string
}
type ProfileList = { profiles: ProfileSummary[]; activeProfileId: string }
const ACTIVE_PROFILE_KEY = "sidequestsActiveProfileId"

const request = async <T>(
  input: RequestInfo,
  init?: RequestInit
): Promise<T> => {
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || "Profile request failed.")
  return payload as T
}

export const listProfiles = async (): Promise<ProfileList> => {
  const result = await request<ProfileList>("/api/profiles")
  if (typeof window !== "undefined")
    localStorage.setItem(ACTIVE_PROFILE_KEY, result.activeProfileId)
  return result
}
export const createProfile = (name: string, avatar = "hero") =>
  request<{ profile: ProfileSummary; activeProfileId: string }>(
    "/api/profiles",
    { method: "POST", body: JSON.stringify({ action: "create", name, avatar }) }
  )
export const selectProfile = async (profileId: string) => {
  return request<{ activeProfileId: string }>("/api/profiles", {
    method: "POST",
    body: JSON.stringify({ action: "select", profileId }),
  })
}
export const rememberActiveProfile = (profileId: string) => {
  if (typeof window !== "undefined")
    localStorage.setItem(ACTIVE_PROFILE_KEY, profileId)
}
export const deleteProfile = (profileId: string) =>
  request<ProfileList>("/api/profiles", {
    method: "POST",
    body: JSON.stringify({ action: "delete", profileId }),
  })
export const getProfileWatchData = async (profileId?: string) => {
  const result = await request<{ profile: ProfileSummary; data: WatchData }>(
    `/api/profiles?action=data${
      profileId ? `&profileId=${encodeURIComponent(profileId)}` : ""
    }`
  )
  if (!profileId) rememberActiveProfile(result.profile.id)
  return result
}
export const syncProfileWatchData = async (
  data: WatchData,
  profileId?: string
) =>
  request<{ data: WatchData; syncedAt: string; profileId: string }>(
    "/api/profiles",
    {
      method: "POST",
      body: JSON.stringify({
        action: "sync",
        profileId:
          profileId ||
          (typeof window !== "undefined"
            ? localStorage.getItem(ACTIVE_PROFILE_KEY)
            : null),
        data,
      }),
    }
  )
