import { regions } from "@/lib/regions"

export type SideQuestsProfile = {
  name: string
  countryCode: string
  country: string
  completedAt: string
}

const countryByCode = new Map(
  regions.map((region) => [region.iso_3166_1, region.english_name])
)

export function readSideQuestsProfile(metadata: unknown): SideQuestsProfile {
  if (!metadata || typeof metadata !== "object") {
    return { name: "", countryCode: "", country: "", completedAt: "" }
  }
  const profile = (metadata as Record<string, unknown>).sidequestsProfile
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return { name: "", countryCode: "", country: "", completedAt: "" }
  }
  const values = profile as Record<string, unknown>
  return {
    name: typeof values.name === "string" ? values.name.trim() : "",
    countryCode:
      typeof values.countryCode === "string"
        ? values.countryCode.toUpperCase()
        : "",
    country: typeof values.country === "string" ? values.country.trim() : "",
    completedAt:
      typeof values.completedAt === "string" ? values.completedAt : "",
  }
}

export function isSideQuestsProfileComplete(
  profile: SideQuestsProfile
): boolean {
  return Boolean(
    profile.name &&
      profile.name.length <= 60 &&
      countryByCode.has(profile.countryCode) &&
      profile.country === countryByCode.get(profile.countryCode)
  )
}

export function normalizeSideQuestsProfileInput(
  nameInput: unknown,
  countryCodeInput: unknown
): Omit<SideQuestsProfile, "completedAt"> | null {
  if (typeof nameInput !== "string" || typeof countryCodeInput !== "string")
    return null
  const name = nameInput.trim().replace(/\s+/g, " ")
  const countryCode = countryCodeInput.trim().toUpperCase()
  const country = countryByCode.get(countryCode)
  if (
    !name ||
    name.length > 60 ||
    /[\u0000-\u001f\u007f]/.test(name) ||
    !country
  ) {
    return null
  }
  return { name, countryCode, country }
}
