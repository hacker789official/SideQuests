"use client"

import { FormEvent, useEffect, useState } from "react"
import { Loader2, Sparkles } from "lucide-react"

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

const inputClassName =
  "h-11 w-full rounded-xl border border-white/10 bg-[#10161e] px-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/15"

type GateState = "inactive" | "checking" | "complete" | "form" | "error"

export function ProfileCompletionGate() {
  const { user, loading, refresh } = useAuthSession()
  const [state, setState] = useState<GateState>("inactive")
  const [name, setName] = useState("")
  const [countryCode, setCountryCode] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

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
          profile?: { name?: string; countryCode?: string }
        }
      })
      .then((payload) => {
        if (!active) return
        if (payload.complete) {
          setState("complete")
          return
        }
        setName(payload.profile?.name || "")
        setCountryCode(payload.profile?.countryCode || "")
        setState("form")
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
        setName(payload.profile?.name || "")
        setCountryCode(payload.profile?.countryCode || "")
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
        body: JSON.stringify({ name, countryCode }),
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
        className="max-h-[92svh] max-w-md overflow-y-auto rounded-3xl border border-cyan-200/20 bg-[#080c12]/[0.98] p-6 text-white shadow-[0_30px_100px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:p-8 [&>button]:hidden"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader className="space-y-3 text-left">
          <div className="flex size-11 items-center justify-center rounded-2xl border border-cyan-200/25 bg-cyan-300/10 text-cyan-100 shadow-[0_0_28px_rgba(34,211,238,.14)]">
            {state === "checking" || state === "error" ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Sparkles className="size-5" />
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-cyan-200/75">
              Your SideQuests profile
            </p>
            <DialogTitle className="mt-2 text-2xl font-black tracking-tight text-white">
              Make it yours.
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm leading-6 text-slate-300">
            Add your name and choose your country to finish setting up your
            account. Your country is based only on what you select here.
          </DialogDescription>
        </DialogHeader>

        {state === "checking" ? (
          <div
            className="flex items-center gap-3 py-5 text-sm text-slate-300"
            role="status"
          >
            <Loader2 className="size-4 animate-spin text-cyan-200" /> Checking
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
              className="mt-2 h-11 w-full rounded-xl bg-cyan-300 font-bold text-slate-950 hover:bg-cyan-200"
              disabled={saving || !name.trim() || !countryCode}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Saving
                  profile…
                </>
              ) : (
                "Continue to SideQuests"
              )}
            </Button>
            <p className="text-center text-[11px] leading-5 text-slate-500">
              This takes a moment and helps SideQuests keep your account details
              consistent across devices.
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
