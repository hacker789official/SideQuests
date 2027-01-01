"use client"

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  Check,
  Loader2,
  MessageCircle,
  Play,
  Send,
  UsersRound,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { MediaWatchDialog } from "@/components/media-watch-dialog"
import { ProfileAvatar } from "@/components/profile-avatar"

type Member = {
  id: string
  handle: string
  displayName: string
  avatarId: string
  imageUrl: string | null
}
type RoomMessage = {
  id: string
  senderId: string
  text: string
  createdAt: string
}
type Party = {
  id: string
  title: string
  mediaId: number
  mediaType: "movie" | "tv" | "anime"
  hostId: string
  participants: string[]
  status: "waiting" | "countdown" | "ended"
  startAt: string | null
  readyIds: string[]
  messages: RoomMessage[]
}
type RoomPayload = { room: Party; members: Member[]; currentUserId: string }

const readPayload = async (response: Response) => {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || "Watch party unavailable.")
  return payload
}

export function WatchPartyRoom({ roomId }: { roomId: string }) {
  const [payload, setPayload] = useState<RoomPayload | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [playerOpen, setPlayerOpen] = useState(false)
  const room = payload?.room
  const currentUserId = payload?.currentUserId || ""
  const friend = useMemo(
    () =>
      payload?.members.find((member) => member.id !== currentUserId) || null,
    [payload, currentUserId]
  )

  const loadRoom = useCallback(async () => {
    const response = await fetch(
      `/api/watch-party?id=${encodeURIComponent(roomId)}`,
      { credentials: "include", cache: "no-store" }
    )
    const result = await readPayload(response)
    setPayload(result)
  }, [roomId])

  useEffect(() => {
    let active = true
    setLoading(true)
    const load = async () => {
      try {
        const response = await fetch(
          `/api/watch-party?id=${encodeURIComponent(roomId)}`,
          { credentials: "include", cache: "no-store" }
        )
        const result = await readPayload(response)
        if (active) setPayload(result)
        if (active) setError("")
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "Watch party unavailable."
          )
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [roomId])

  useEffect(() => {
    if (!room?.startAt || room.status !== "countdown") {
      setSecondsLeft(0)
      return
    }
    const update = () =>
      setSecondsLeft(
        Math.max(
          0,
          Math.ceil((Date.parse(room.startAt as string) - Date.now()) / 1000)
        )
      )
    update()
    const timer = window.setInterval(update, 500)
    return () => window.clearInterval(timer)
  }, [room?.startAt, room?.status])

  const post = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true)
    try {
      const response = await fetch("/api/watch-party", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, roomId, ...extra }),
      })
      const result = await readPayload(response)
      if (result.room) setPayload(result)
      else await loadRoom()
      setError("")
      return result
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Watch-party action failed."
      )
      return null
    } finally {
      setBusy(false)
    }
  }

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    const result = await post("message", { text })
    if (result) setMessage("")
  }

  if (loading)
    return (
      <main className="container min-h-[70vh] pt-28 text-white">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="size-4 animate-spin text-gold-200" />
          Opening your private room…
        </div>
      </main>
    )
  if (!room)
    return (
      <main className="container min-h-[70vh] space-y-4 pt-28 text-white">
        <h1 className="text-3xl font-black">Watch party unavailable</h1>
        <p role="alert" className="text-sm text-rose-200">
          {error || "This room could not be found."}
        </p>
        <Link href="/friends" className="text-sm font-semibold text-gold-200">
          Return to Friends
        </Link>
      </main>
    )

  const bothReady = room.participants.every((id) => room.readyIds.includes(id))
  const canOpenPlayer = room.status === "countdown" && secondsLeft === 0

  return (
    <main className="container min-h-[80vh] space-y-6 pb-16 pt-24 text-white">
      <header className="flex flex-col gap-4 rounded-[2rem] border border-gold-200/15 bg-[#0d0d12] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-gold-200">
            <UsersRound className="size-3.5" />
            Private watch party
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight">
            {room.title}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {room.mediaType === "tv"
              ? "Series"
              : room.mediaType === "anime"
              ? "Anime"
              : "Movie"}{" "}
            · Invite-only room for accepted friends
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {payload?.members.map((member) => (
            <div
              key={member.id}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-2"
            >
              <ProfileAvatar
                avatarId={member.avatarId}
                imageUrl={member.imageUrl}
                name={member.displayName}
                size="sm"
              />
              <span className="text-xs font-semibold">
                @{member.handle || "member"}
              </span>
              {room.readyIds.includes(member.id) && (
                <Check className="size-3.5 text-emerald-300" />
              )}
            </div>
          ))}
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100"
        >
          {error}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0d12]/85 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
                Shared start
              </p>
              <h2 className="mt-2 text-xl font-bold">
                {room.status === "ended"
                  ? "Party ended"
                  : room.status === "countdown"
                  ? secondsLeft > 0
                    ? `Starting in ${secondsLeft}`
                    : "It’s time to start"
                  : bothReady
                  ? "Both of you are ready"
                  : "Waiting for both friends"}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                The countdown coordinates when to press play. It does not
                control the external player.
              </p>
            </div>
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-gold-200/20 bg-gold-300/10 text-gold-100">
              <Play className="size-6 fill-current" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!room.readyIds.includes(currentUserId) && (
              <Button
                onClick={() => void post("ready")}
                disabled={busy || room.status === "ended"}
                className="rounded-full bg-gold-300 font-bold text-slate-950 hover:bg-gold-200"
              >
                I’m ready
              </Button>
            )}
            {room.hostId === currentUserId && (
              <Button
                onClick={() => void post("start")}
                disabled={busy || !bothReady || room.status === "ended"}
                variant="outline"
                className="rounded-full border-gold-200/25 text-gold-100 hover:bg-gold-300/10"
              >
                Start 10-second countdown
              </Button>
            )}
            {room.mediaType === "anime" ? (
              <Link
                aria-disabled={!canOpenPlayer}
                tabIndex={canOpenPlayer ? 0 : -1}
                href={`/anime/${room.mediaId}#anime-player`}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex h-10 items-center rounded-full bg-white px-4 text-sm font-bold text-slate-950 hover:bg-slate-200 ${
                  canOpenPlayer ? "" : "pointer-events-none opacity-50"
                }`}
              >
                <Play className="mr-2 size-4 fill-current" />
                {canOpenPlayer
                  ? "Open anime player"
                  : "Player unlocks after countdown"}
              </Link>
            ) : (
              <Button
                onClick={() => setPlayerOpen(true)}
                disabled={!canOpenPlayer}
                className="rounded-full bg-white text-slate-950 hover:bg-slate-200"
              >
                <Play className="mr-2 size-4 fill-current" />
                {canOpenPlayer
                  ? "Open player"
                  : "Player unlocks after countdown"}
              </Button>
            )}
          </div>
          <div className="rounded-xl border border-amber-200/15 bg-amber-300/[0.04] p-3 text-xs leading-5 text-amber-100/80">
            Nightfall embeds an external provider here. Provider restrictions
            mean remote pause, seek, and playback status cannot be reliably
            synchronized; use the countdown and room chat to stay together.
          </div>
          {room.mediaType !== "anime" && (
            <MediaWatchDialog
              tmdbid={room.mediaId}
              mediaType={room.mediaType}
              open={playerOpen}
              onOpenChange={setPlayerOpen}
              showTrigger={false}
            />
          )}
        </section>

        <section className="flex min-h-[430px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d12]/85">
          <header className="flex items-center gap-2 border-b border-white/10 p-4">
            <MessageCircle className="size-4 text-gold-200" />
            <div>
              <h2 className="text-sm font-bold">Room chat</h2>
              <p className="text-[10px] text-slate-500">
                Only the two invited friends can see this.
              </p>
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
            {room.messages.length === 0 ? (
              <p className="m-auto max-w-xs text-center text-xs leading-5 text-slate-500">
                Say hi while you get ready. This room chat is separate from your
                direct messages.
              </p>
            ) : (
              room.messages.map((item) => (
                <div
                  key={item.id}
                  className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                    item.senderId === currentUserId
                      ? "self-end border border-gold-200/15 bg-gold-300/10"
                      : "self-start border border-white/10 bg-white/[0.04]"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{item.text}</p>
                  <time className="mt-1 block text-[9px] text-slate-500">
                    {new Date(item.createdAt).toLocaleTimeString()}
                  </time>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(event) => void sendMessage(event)}
            className="flex gap-2 border-t border-white/10 p-3"
          >
            <label htmlFor="party-chat" className="sr-only">
              Room message
            </label>
            <input
              id="party-chat"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              placeholder="Message the room…"
              className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-200/50"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Send room message"
              disabled={busy || !message.trim()}
              className="size-10 rounded-xl bg-gold-300 text-slate-950 hover:bg-gold-200"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </section>
      </div>
      <Link
        href="/friends"
        className="inline-flex text-xs font-semibold text-gold-200 hover:text-gold-100"
      >
        ← Back to Friends & chat
      </Link>
    </main>
  )
}
