"use client"

import { FormEvent, useEffect, useRef, useState } from "react"
import { useUser } from "@clerk/nextjs"
import { ImagePlus, Loader2, Sparkles } from "lucide-react"

import {
  PROFILE_CHARACTER_AVATARS,
  type ProfileAvatarId,
} from "@/lib/profile-avatars"
import { regions } from "@/lib/regions"
import { useAuthSession } from "@/hooks/use-auth-session"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ProfileAvatar } from "@/components/profile-avatar"

const inputClassName =
  "h-11 w-full rounded-xl border border-white/10 bg-[#14141b] px-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-gold-300/60 focus:ring-2 focus:ring-gold-300/15"

type GateState = "inactive" | "checking" | "complete" | "form" | "error"
type SavedProfile = {
  name?: string
  countryCode?: string
  handle?: string
  avatarId?: ProfileAvatarId
}

export function ProfileCompletionGate() {
  const { user, loading, refresh } = useAuthSession()
  const { user: clerkUser } = useUser()
  const [state, setState] = useState<GateState>("inactive")
  const [name, setName] = useState("")
  const [countryCode, setCountryCode] = useState("")
  const [handle, setHandle] = useState("")
  const [avatarId, setAvatarId] = useState<ProfileAvatarId>("hero")
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const applyProfile = (profile?: SavedProfile) => {
    setName(profile?.name || "")
    setCountryCode(profile?.countryCode || "")
    setHandle(profile?.handle || "")
    setAvatarId(profile?.avatarId || "hero")
  }

  useEffect(() => {
    let active = true
    if (loading || !user) {
      setState("inactive")
      return () => {
        active = false
      }
    }
    setState("checking")
    setError("")
    fetch("/api/account/profile", { cache: "no-store", credentials: "include" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}))
        if (!response.ok)
          throw new Error(payload.error || "Profile check failed.")
        return payload as {
          complete?: boolean
          profile?: SavedProfile
          imageUrl?: string | null
        }
      })
      .then((payload) => {
        if (!active) return
        setImageUrl(payload.imageUrl || user.imageUrl || null)
        applyProfile(payload.profile)
        setState(payload.complete ? "complete" : "form")
      })
      .catch((reason) => {
        if (!active) return
        setError(
          reason instanceof Error
            ? reason.message
            : "Your profile could not be checked."
        )
        setState("error")
      })
    return () => {
      active = false
    }
  }, [loading, user?.clerkUserId])

  useEffect(() => {
    const openEditor = async () => {
      if (!user || loading) return
      setError("")
      try {
        const response = await fetch("/api/account/profile", {
          cache: "no-store",
          credentials: "include",
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok)
          throw new Error(payload.error || "Profile could not be loaded.")
        applyProfile(payload.profile)
        setImageUrl(payload.imageUrl || user.imageUrl || null)
        setState("form")
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Profile could not be loaded."
        )
        setState("error")
      }
    }
    window.addEventListener("SIDEQUESTS_EDIT_PROFILE", openEditor)
    return () =>
      window.removeEventListener("SIDEQUESTS_EDIT_PROFILE", openEditor)
  }, [loading, user])

  const checkProfile = async () => {
    setState("checking")
    setError("")
    try {
      const response = await fetch("/api/account/profile", {
        cache: "no-store",
        credentials: "include",
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok)
        throw new Error(payload.error || "Profile check failed.")
      if (payload.complete) setState("complete")
      else {
        applyProfile(payload.profile)
        setImageUrl(payload.imageUrl || user?.imageUrl || null)
        setState("form")
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Your profile could not be checked."
      )
      setState("error")
    }
  }

  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (
      !/^image\/(jpeg|png|webp)$/.test(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG, or WebP photo smaller than 2 MB.")
      return
    }
    setUploading(true)
    setError("")
    try {
      const form = new FormData()
      form.append("file", file)
      const response = await fetch("/api/account/profile-image", {
        method: "POST",
        credentials: "include",
        body: form,
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || "Photo upload failed.")
      setImageUrl(payload.imageUrl || null)
      setAvatarId("photo")
      await clerkUser?.reload()
      await refresh()
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Photo upload failed. Please try again."
      )
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      const response = await fetch("/api/account/profile", {
        method: "POST",
        cache: "no-store",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, countryCode, handle, avatarId }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok)
        throw new Error(payload.error || "Profile could not be saved.")
      setState("complete")
      await refresh()
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Profile could not be saved. Please try again."
      )
    } finally {
      setSaving(false)
    }
  }

  const open = Boolean(
    user && !loading && state !== "inactive" && state !== "complete"
  )
  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent
        className="max-h-[92svh] max-w-lg overflow-y-auto rounded-3xl border border-gold-200/20 bg-[#0d0d12]/[0.98] p-6 text-white shadow-[0_30px_100px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-8 [&>button]:hidden"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="space-y-3 text-left">
          <div className="flex size-11 items-center justify-center rounded-2xl border border-gold-200/25 bg-gold-300/10 text-gold-100 shadow-[0_0_28px_rgba(34,211,238,.14)]">
            {state === "checking" || state === "error" ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Sparkles className="size-5" />
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-gold-200/75">
              Your Nightfall profile
            </p>
            <DialogTitle className="mt-2 text-2xl font-black tracking-tight text-white">
              Make it yours.
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm leading-6 text-slate-300">
            Choose your public @username, country, and a profile look. You can
            use one of the character avatars or upload your own photo.
          </DialogDescription>
        </DialogHeader>

        {state === "checking" ? (
          <div
            className="flex items-center gap-3 py-5 text-sm text-slate-300"
            role="status"
          >
            <Loader2 className="size-4 animate-spin text-gold-200" /> Checking
            your profile…
          </div>
        ) : state === "error" ? (
          <div className="space-y-4 pt-2">
            <p
              className="rounded-xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100"
              role="alert"
            >
              {error}
            </p>
            <Button
              type="button"
              className="w-full"
              onClick={() => void checkProfile()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <form
            className="mt-2 space-y-4"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <div className="space-y-2">
              <label
                htmlFor="sidequests-profile-name"
                className="text-xs font-semibold text-slate-200"
              >
                Your name
              </label>
              <input
                id="sidequests-profile-name"
                autoComplete="name"
                autoFocus
                maxLength={60}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="How should we address you?"
                className={inputClassName}
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="sidequests-profile-handle"
                className="text-xs font-semibold text-slate-200"
              >
                Username
              </label>
              <div className="flex h-11 items-center rounded-xl border border-white/10 bg-[#14141b] px-3 focus-within:border-gold-300/60 focus-within:ring-2 focus-within:ring-gold-300/15">
                <span className="mr-1 text-sm text-gold-200">@</span>
                <input
                  id="sidequests-profile-handle"
                  autoComplete="username"
                  minLength={3}
                  maxLength={20}
                  pattern="[A-Za-z0-9_]{3,20}"
                  required
                  value={handle}
                  onChange={(event) =>
                    setHandle(
                      event.target.value.toLowerCase().replace(/^@/, "")
                    )
                  }
                  placeholder="yourname"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Friends can find you by this exact handle. Use 3–20 letters,
                numbers, or underscores.
              </p>
            </div>
            <div className="space-y-2">
              <label
                htmlFor="sidequests-profile-country"
                className="text-xs font-semibold text-slate-200"
              >
                Country
              </label>
              <select
                id="sidequests-profile-country"
                required
                value={countryCode}
                onChange={(event) => setCountryCode(event.target.value)}
                className={inputClassName}
              >
                <option value="" disabled className="bg-slate-950">
                  Choose your country
                </option>
                {regions.map((region) => (
                  <option
                    key={region.iso_3166_1}
                    value={region.iso_3166_1}
                    className="bg-slate-950"
                  >
                    {region.english_name}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-200">
                Profile picture
              </legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {PROFILE_CHARACTER_AVATARS.map((avatar) => (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => setAvatarId(avatar.id)}
                    aria-pressed={avatarId === avatar.id}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                      avatarId === avatar.id
                        ? "border-gold-200/70 bg-gold-300/10 text-gold-100"
                        : "border-white/10 bg-white/[0.025] text-slate-300 hover:border-gold-200/35"
                    }`}
                  >
                    <ProfileAvatar avatarId={avatar.id} name={name} size="md" />
                    <span className="text-[9px] font-semibold leading-tight">
                      {avatar.label}
                    </span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <ProfileAvatar
                  avatarId="photo"
                  imageUrl={imageUrl}
                  name={name}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white">
                    Use your own photo
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    JPEG, PNG, or WebP · up to 2 MB
                  </p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => void handlePhoto(event)}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="h-9 rounded-lg border-gold-200/20 bg-gold-300/[0.06] text-xs text-gold-100 hover:bg-gold-300/10"
                >
                  {uploading ? (
                    <Loader2 className="mr-2 size-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="mr-2 size-3.5" />
                  )}
                  {uploading ? "Uploading…" : "Upload photo"}
                </Button>
              </div>
            </fieldset>

            {error && (
              <p
                className="rounded-xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100"
                role="alert"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="mt-2 h-11 w-full rounded-xl bg-gold-300 font-bold text-slate-950 hover:bg-gold-200"
              disabled={
                saving ||
                uploading ||
                !name.trim() ||
                !countryCode ||
                handle.trim().length < 3
              }
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Saving
                  profile…
                </>
              ) : (
                "Continue to Nightfall"
              )}
            </Button>
            <p className="text-center text-[11px] leading-5 text-slate-500">
              Your country is based only on what you select. Your @username is
              shared only when someone searches for it.
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
