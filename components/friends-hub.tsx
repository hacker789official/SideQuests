"use client"

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import Link from "next/link"
import {
  Check,
  Loader2,
  MessageCircle,
  Play,
  Search,
  Send,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { ProfileAvatar } from "@/components/profile-avatar"

type PublicUser = {
  id: string
  handle: string
  displayName: string
  avatarId: string
  imageUrl: string | null
  createdAt?: string
}
type SocialState = {
  friends: PublicUser[]
  incoming: PublicUser[]
  outgoing: PublicUser[]
}
type Message = { id: string; senderId: string; text: string; createdAt: string }
type WatchIntent = {
  mediaType: "movie" | "tv" | "anime"
  mediaId: number
  title: string
} | null

const emptyState: SocialState = { friends: [], incoming: [], outgoing: [] }
const errorText = async (response: Response) => {
  const payload = await response.json().catch(() => ({}))
  if (!response.ok)
    throw new Error(payload.error || "The request could not be completed.")
  return payload
}

export function FriendsHub() {
  const [state, setState] = useState<SocialState>(emptyState)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState("")
  const [foundUser, setFoundUser] = useState<PublicUser | null>(null)
  const [selectedFriendId, setSelectedFriendId] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [watchIntent, setWatchIntent] = useState<WatchIntent>(null)
  const [startingParty, setStartingParty] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const selectedFriend = useMemo(
    () =>
      state.friends.find((friend) => friend.id === selectedFriendId) || null,
    [state.friends, selectedFriendId]
  )

  const refreshState = useCallback(async () => {
    const response = await fetch("/api/social?action=state", {
      credentials: "include",
      cache: "no-store",
    })
    const payload = await errorText(response)
    setState({
      friends: payload.friends || [],
      incoming: payload.incoming || [],
      outgoing: payload.outgoing || [],
    })
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    fetch("/api/social?action=state", {
      credentials: "include",
      cache: "no-store",
    })
      .then(errorText)
      .then((payload) => {
        if (!active) return
        setState({
          friends: payload.friends || [],
          incoming: payload.incoming || [],
          outgoing: payload.outgoing || [],
        })
        setSelectedFriendId(
          (current) => current || payload.friends?.[0]?.id || ""
        )
      })
      .catch((error) => {
        if (active)
          setNotice(
            error instanceof Error
              ? error.message
              : "Friends could not be loaded."
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    const params = new URLSearchParams(window.location.search)
    const mediaId = Number(params.get("watchId"))
    const mediaType = params.get("watchType")
    const title = params.get("watchTitle") || "Selected title"
    if (
      Number.isSafeInteger(mediaId) &&
      mediaId > 0 &&
      (mediaType === "movie" || mediaType === "tv" || mediaType === "anime")
    ) {
      setWatchIntent({ mediaId, mediaType, title })
    }
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedFriendId) {
      setMessages([])
      return
    }
    let active = true
    const loadMessages = async () => {
      try {
        const response = await fetch(
          `/api/social?action=messages&with=${encodeURIComponent(
            selectedFriendId
          )}`,
          { credentials: "include", cache: "no-store" }
        )
        const payload = await errorText(response)
        if (active) setMessages(payload.messages || [])
      } catch (error) {
        if (active)
          setNotice(
            error instanceof Error ? error.message : "Chat could not be loaded."
          )
      }
    }
    void loadMessages()
    const timer = window.setInterval(() => void loadMessages(), 4000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [selectedFriendId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages])

  const searchForFriend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNotice("")
    setFoundUser(null)
    const handle = query.trim().replace(/^@/, "")
    if (handle.length < 3) {
      setNotice("Enter at least 3 characters.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch(
        `/api/social?action=search&username=${encodeURIComponent(handle)}`,
        { credentials: "include", cache: "no-store" }
      )
      const payload = await errorText(response)
      setFoundUser(payload.result || null)
      if (!payload.result)
        setNotice("No Nightfall member found with that exact username.")
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Search failed.")
    } finally {
      setBusy(false)
    }
  }

  const postAction = async (body: Record<string, unknown>) => {
    const response = await fetch("/api/social", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    return errorText(response)
  }

  const requestFriend = async () => {
    if (!foundUser) return
    setBusy(true)
    try {
      await postAction({ action: "request", username: foundUser.handle })
      setNotice(`Friend request sent to @${foundUser.handle}.`)
      setFoundUser(null)
      setQuery("")
      await refreshState()
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Request could not be sent."
      )
    } finally {
      setBusy(false)
    }
  }

  const handleRequest = async (
    action: "accept" | "decline",
    friend: PublicUser
  ) => {
    setBusy(true)
    try {
      await postAction({ action, friendId: friend.id })
      if (action === "accept") setSelectedFriendId(friend.id)
      setNotice(
        action === "accept"
          ? `You and @${friend.handle} are now friends.`
          : "Request dismissed."
      )
      await refreshState()
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Request could not be updated."
      )
    } finally {
      setBusy(false)
    }
  }

  const removeFriend = async (friend: PublicUser) => {
    setBusy(true)
    try {
      await postAction({ action: "remove", friendId: friend.id })
      setSelectedFriendId("")
      setNotice(`@${friend.handle} was removed from your friends.`)
      await refreshState()
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Friend could not be removed."
      )
    } finally {
      setBusy(false)
    }
  }

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const text = draft.trim()
    if (!selectedFriend || !text) return
    setBusy(true)
    try {
      const payload = await postAction({
        action: "message",
        friendId: selectedFriend.id,
        text,
      })
      setMessages((current) => [...current, payload.message].slice(-300))
      setDraft("")
      setNotice("")
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Message could not be sent."
      )
    } finally {
      setBusy(false)
    }
  }

  const startWatchParty = async () => {
    if (!selectedFriend || !watchIntent) return
    setStartingParty(true)
    setNotice("")
    try {
      const response = await fetch("/api/watch-party", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          friendId: selectedFriend.id,
          ...watchIntent,
        }),
      })
      const payload = await errorText(response)
      window.location.assign(payload.roomUrl)
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Watch party could not be created."
      )
    } finally {
      setStartingParty(false)
    }
  }

  const renderMessage = (message: Message) => {
    const roomPath = message.text.match(/\/watch-party\/[0-9a-f-]{36}/i)?.[0]
    const friendName = message.senderId === selectedFriend?.id
    return (
      <div
        key={message.id}
        className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 ${
          friendName
            ? "self-start border-white/10 bg-white/[0.045]"
            : "self-end border-gold-200/20 bg-gold-300/10"
        }`}
      >
        <p className="whitespace-pre-wrap break-words text-sm text-slate-100">
          {message.text}
        </p>
        {roomPath && (
          <Link
            href={roomPath}
            className="mt-2 inline-flex items-center gap-1 rounded-full bg-gold-300 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-gold-200"
          >
            <Play className="size-3" /> Open watch party
          </Link>
        )}
        <time className="mt-1 block text-[9px] text-slate-500">
          {new Date(message.createdAt).toLocaleString()}
        </time>
      </div>
    )
  }

  return (
    <main className="container min-h-[80vh] space-y-6 pb-16 pt-24 text-white">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-gold-200/75">
            Nightfall social
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
            Friends & chat
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Find people by their exact @username, accept requests, and share
            what you are watching.
          </p>
        </div>
        <Link
          href="/wrapped"
          className="text-xs font-semibold text-gold-200 hover:text-gold-100"
        >
          Your year in Replay →
        </Link>
      </header>

      {watchIntent && (
        <section className="flex flex-col gap-3 rounded-2xl border border-gold-200/20 bg-gold-300/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-200">
              Watch together
            </p>
            <p className="mt-1 font-semibold text-white">
              Invite a friend to {watchIntent.title}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Choose a friend below to create a private room and synced
              10-second start countdown.
            </p>
          </div>
          <Button
            onClick={() => void startWatchParty()}
            disabled={!selectedFriend || startingParty}
            className="rounded-full bg-gold-300 font-bold text-slate-950 hover:bg-gold-200"
          >
            <UsersRound className="mr-2 size-4" />
            {startingParty
              ? "Creating…"
              : selectedFriend
              ? `Invite @${selectedFriend.handle}`
              : "Add a friend first"}
          </Button>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <aside className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-[#0d0d12]/85 p-4 shadow-xl shadow-black/20">
            <h2 className="text-sm font-bold text-white">Find a friend</h2>
            <form
              onSubmit={(event) => void searchForFriend(event)}
              className="mt-3 flex gap-2"
            >
              <label className="flex h-11 min-w-0 flex-1 items-center rounded-xl border border-white/10 bg-black/30 px-3 focus-within:border-gold-200/50">
                <span className="mr-1 text-sm text-gold-200">@</span>
                <input
                  value={query}
                  onChange={(event) =>
                    setQuery(event.target.value.replace(/^@/, ""))
                  }
                  minLength={3}
                  maxLength={20}
                  autoComplete="off"
                  placeholder="username"
                  aria-label="Search by username"
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
                />
              </label>
              <Button
                type="submit"
                size="icon"
                aria-label="Search username"
                disabled={busy || query.trim().length < 3}
                className="size-11 shrink-0 rounded-xl bg-gold-300 text-slate-950 hover:bg-gold-200"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
              </Button>
            </form>
            {foundUser && (
              <div className="mt-3 flex items-center gap-3 rounded-xl border border-gold-200/15 bg-gold-300/[0.04] p-3">
                <ProfileAvatar
                  avatarId={foundUser.avatarId}
                  imageUrl={foundUser.imageUrl}
                  name={foundUser.displayName}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {foundUser.displayName}
                  </p>
                  <p className="text-xs text-gold-100/70">
                    @{foundUser.handle}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => void requestFriend()}
                  disabled={busy}
                  className="rounded-full bg-gold-300 text-slate-950 hover:bg-gold-200"
                >
                  <UserPlus className="mr-1 size-3.5" />
                  Add
                </Button>
              </div>
            )}
          </section>

          {state.incoming.length > 0 && (
            <section className="rounded-2xl border border-gold-200/15 bg-[#0d0d12]/85 p-4">
              <h2 className="text-sm font-bold text-white">
                Requests{" "}
                <span className="ml-1 text-gold-200">
                  {state.incoming.length}
                </span>
              </h2>
              <div className="mt-3 space-y-2">
                {state.incoming.map((friend) => (
                  <div
                    key={friend.id}
                    className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.025] p-2.5"
                  >
                    <ProfileAvatar
                      avatarId={friend.avatarId}
                      imageUrl={friend.imageUrl}
                      name={friend.displayName}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">
                        {friend.displayName}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        @{friend.handle}
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Accept request"
                      onClick={() => void handleRequest("accept", friend)}
                      className="grid size-8 place-items-center rounded-lg bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20"
                    >
                      <Check className="size-4" />
                    </button>
                    <button
                      type="button"
                      title="Decline request"
                      onClick={() => void handleRequest("decline", friend)}
                      className="grid size-8 place-items-center rounded-lg bg-white/5 text-slate-400 hover:bg-rose-400/10 hover:text-rose-200"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-white/10 bg-[#0d0d12]/85 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Your friends</h2>
              <span className="text-xs text-slate-500">
                {state.friends.length}
              </span>
            </div>
            {loading ? (
              <div className="flex items-center gap-2 py-6 text-xs text-slate-400">
                <Loader2 className="size-4 animate-spin" />
                Loading friends…
              </div>
            ) : state.friends.length === 0 ? (
              <p className="py-6 text-xs leading-5 text-slate-500">
                Search for a username and send a friend request to start
                chatting.
              </p>
            ) : (
              <div className="mt-3 space-y-1">
                {state.friends.map((friend) => (
                  <button
                    key={friend.id}
                    type="button"
                    onClick={() => setSelectedFriendId(friend.id)}
                    className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                      friend.id === selectedFriendId
                        ? "border border-gold-200/20 bg-gold-300/[0.08]"
                        : "border border-transparent hover:bg-white/[0.04]"
                    }`}
                  >
                    <ProfileAvatar
                      avatarId={friend.avatarId}
                      imageUrl={friend.imageUrl}
                      name={friend.displayName}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">
                        {friend.displayName}
                      </span>
                      <span className="block truncate text-[10px] text-slate-500">
                        @{friend.handle}
                      </span>
                    </span>
                    <MessageCircle className="size-4 text-gold-200/70" />
                  </button>
                ))}
              </div>
            )}
            {state.outgoing.length > 0 && (
              <p className="mt-3 border-t border-white/5 pt-3 text-[10px] text-slate-500">
                Pending:{" "}
                {state.outgoing.map((friend) => `@${friend.handle}`).join(", ")}
              </p>
            )}
          </section>
        </aside>

        <section className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d12]/85 shadow-xl shadow-black/20">
          {selectedFriend ? (
            <>
              <header className="flex items-center gap-3 border-b border-white/10 p-4">
                <ProfileAvatar
                  avatarId={selectedFriend.avatarId}
                  imageUrl={selectedFriend.imageUrl}
                  name={selectedFriend.displayName}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-white">
                    {selectedFriend.displayName}
                  </h2>
                  <p className="text-xs text-gold-100/70">
                    @{selectedFriend.handle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeFriend(selectedFriend)}
                  disabled={busy}
                  className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-slate-400 hover:border-rose-300/30 hover:text-rose-200"
                >
                  Remove friend
                </button>
              </header>
              <div
                className="flex flex-1 flex-col gap-2 overflow-y-auto p-4"
                aria-live="polite"
              >
                {messages.length === 0 ? (
                  <div className="m-auto max-w-sm text-center">
                    <MessageCircle className="mx-auto size-8 text-gold-200/70" />
                    <p className="mt-3 text-sm font-semibold text-white">
                      Say hello to @{selectedFriend.handle}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Messages are private to accepted friends and retained in
                      your Nightfall account.
                    </p>
                  </div>
                ) : (
                  messages.map(renderMessage)
                )}
                <div ref={bottomRef} />
              </div>
              <form
                onSubmit={(event) => void sendMessage(event)}
                className="flex gap-2 border-t border-white/10 p-3"
              >
                <label className="sr-only" htmlFor="friend-message">
                  Message
                </label>
                <input
                  id="friend-message"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={1000}
                  placeholder="Write a message…"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-gold-200/50"
                />
                <Button
                  type="submit"
                  size="icon"
                  aria-label="Send message"
                  disabled={busy || !draft.trim()}
                  className="size-11 shrink-0 rounded-xl bg-gold-300 text-slate-950 hover:bg-gold-200"
                >
                  <Send className="size-4" />
                </Button>
              </form>
            </>
          ) : (
            <div className="m-auto max-w-sm p-8 text-center">
              <UsersRound className="mx-auto size-10 text-gold-200/70" />
              <h2 className="mt-4 text-lg font-bold text-white">
                Your conversation space
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Add a friend by their exact @username. Once they accept, you can
                chat privately and invite them to a watch party.
              </p>
            </div>
          )}
        </section>
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-gold-200/15 bg-gold-300/[0.04] p-3 text-xs text-gold-100/90"
        >
          {notice}
        </p>
      )}
      <p className="text-[10px] leading-5 text-slate-600">
        Chat supports text only. Friend search is exact-handle, not a public
        member directory. Watch parties provide a shared countdown and room
        chat; external players cannot reliably sync remote pause, seek, or
        playback status.
      </p>
    </main>
  )
}
