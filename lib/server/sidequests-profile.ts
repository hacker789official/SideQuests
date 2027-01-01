import { isProfileAvatarId, type ProfileAvatarId } from "@/lib/profile-avatars"
import { regions } from "@/lib/regions"

export type NightfallProfile = {
  name: string
  countryCode: string
  country: string
  handle: string
  avatarId: ProfileAvatarId
  completedAt: string
}

const countryByCode = new Map(
  regions.map((region) => [region.iso_3166_1, region.english_name])
)

const emptyProfile = (): NightfallProfile => ({
  name: "",
  countryCode: "",
  country: "",
  handle: "",
  avatarId: "hero",
  completedAt: "",
})

export function readNightfallProfile(metadata: unknown): NightfallProfile {
  if (!metadata || typeof metadata !== "object") return emptyProfile()
  const profile = (metadata as Record<string, unknown>).sidequestsProfile
  if (!profile || typeof profile !== "object" || Array.isArray(profile))
    return emptyProfile()
  const values = profile as Record<string, unknown>
  const avatarId = isProfileAvatarId(values.avatarId) ? values.avatarId : "hero"
  return {
    name: typeof values.name === "string" ? values.name.trim() : "",
    countryCode:
      typeof values.countryCode === "string"
        ? values.countryCode.toUpperCase()
        : "",
    country: typeof values.country === "string" ? values.country.trim() : "",
    handle:
      typeof values.handle === "string"
        ? values.handle.trim().replace(/^@/, "").toLowerCase()
        : "",
    avatarId,
    completedAt:
      typeof values.completedAt === "string" ? values.completedAt : "",
  }
}

export function isNightfallProfileComplete(
  profile: NightfallProfile
): boolean {
  return Boolean(
    profile.name &&
      profile.name.length <= 60 &&
      countryByCode.has(profile.countryCode) &&
      profile.country === countryByCode.get(profile.countryCode) &&
      /^[a-z0-9_]{3,20}$/.test(profile.handle) &&
      isProfileAvatarId(profile.avatarId)
  )
}

export function normalizeNightfallProfileInput(
  nameInput: unknown,
  countryCodeInput: unknown,
  handleInput: unknown,
  avatarIdInput: unknown
): Omit<NightfallProfile, "completedAt"> | null {
  if (
    typeof nameInput !== "string" ||
    typeof countryCodeInput !== "string" ||
    typeof handleInput !== "string" ||
    !isProfileAvatarId(avatarIdInput)
  ) {
    return null
  }
  const name = nameInput.trim().replace(/\s+/g, " ")
  const countryCode = countryCodeInput.trim().toUpperCase()
  const country = countryByCode.get(countryCode)
  const handle = handleInput.trim().replace(/^@/, "").toLowerCase()
  if (
    !name ||
    name.length > 60 ||
    /[\u0000-\u001f\u007f]/.test(name) ||
    !country ||
    !/^[a-z0-9_]{3,20}$/.test(handle)
  ) {
    return null
  }
  return { name, countryCode, country, handle, avatarId: avatarIdInput }
}
