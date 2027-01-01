import {
  Cat,
  Ghost,
  Rocket,
  Shield,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react"

import {
  PROFILE_CHARACTER_AVATARS,
  type ProfileAvatarId,
  type ProfileCharacterAvatarId,
} from "@/lib/profile-avatars"
import { cn } from "@/lib/utils"

const avatarIcons: Record<ProfileCharacterAvatarId, LucideIcon> = {
  hero: Star,
  cat: Cat,
  astronaut: Rocket,
  ninja: Shield,
  mage: Sparkles,
  ghost: Ghost,
}

const avatarThemes: Record<ProfileCharacterAvatarId, string> = {
  hero: "from-gold-300/35 to-blue-600/40 text-gold-100",
  cat: "from-fuchsia-300/35 to-violet-700/45 text-fuchsia-100",
  astronaut: "from-sky-300/35 to-indigo-700/45 text-sky-100",
  ninja: "from-slate-300/20 to-slate-700/60 text-slate-100",
  mage: "from-violet-300/35 to-indigo-700/45 text-violet-100",
  ghost: "from-emerald-300/30 to-gold-700/45 text-emerald-100",
}

const sizeClasses = {
  sm: "size-8 [&_svg]:size-4",
  md: "size-11 [&_svg]:size-5",
  lg: "size-16 [&_svg]:size-7",
} as const

export function ProfileAvatar({
  avatarId,
  imageUrl,
  name,
  size = "md",
  className,
}: {
  avatarId?: ProfileAvatarId | string | null
  imageUrl?: string | null
  name?: string
  size?: keyof typeof sizeClasses
  className?: string
}) {
  if (avatarId === "photo" && imageUrl) {
    return (
      <span
        className={cn(
          "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-gold-200/30 bg-slate-900",
          sizeClasses[size],
          className
        )}
      >
        <img
          src={imageUrl}
          alt={name ? `${name}'s profile photo` : "Profile photo"}
          className="size-full object-cover"
          referrerPolicy="no-referrer"
        />
      </span>
    )
  }

  const id = PROFILE_CHARACTER_AVATARS.some((item) => item.id === avatarId)
    ? (avatarId as ProfileCharacterAvatarId)
    : "hero"
  const Icon = avatarIcons[id]
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border border-white/15 bg-gradient-to-br shadow-[0_0_22px_rgba(34,211,238,0.1)]",
        avatarThemes[id],
        sizeClasses[size],
        className
      )}
      aria-label={
        PROFILE_CHARACTER_AVATARS.find((item) => item.id === id)?.label
      }
    >
      <Icon aria-hidden="true" />
    </span>
  )
}
