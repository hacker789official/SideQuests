export const PROFILE_CHARACTER_AVATARS = [
  { id: "hero", label: "Neon Hero" },
  { id: "cat", label: "Cosmic Cat" },
  { id: "astronaut", label: "Astronaut" },
  { id: "ninja", label: "Shadow Ninja" },
  { id: "mage", label: "Star Mage" },
  { id: "ghost", label: "Friendly Ghost" },
] as const

export type ProfileCharacterAvatarId =
  (typeof PROFILE_CHARACTER_AVATARS)[number]["id"]
export type ProfileAvatarId = ProfileCharacterAvatarId | "photo"

export function isProfileAvatarId(value: unknown): value is ProfileAvatarId {
  return (
    value === "photo" ||
    PROFILE_CHARACTER_AVATARS.some((avatar) => avatar.id === value)
  )
}

export function isProfileCharacterAvatarId(
  value: unknown
): value is ProfileCharacterAvatarId {
  return PROFILE_CHARACTER_AVATARS.some((avatar) => avatar.id === value)
}
