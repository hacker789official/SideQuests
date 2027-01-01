"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Keyboard } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type Shortcut = { keys: string[]; label: string }

const SHORTCUTS: Shortcut[] = [
  { keys: ["/", "Ctrl K"], label: "Open quick search" },
  { keys: ["G", "H"], label: "Go to Home" },
  { keys: ["G", "M"], label: "Go to Movies" },
  { keys: ["G", "T"], label: "Go to TV shows" },
  { keys: ["G", "A"], label: "Go to Anime" },
  { keys: ["G", "C"], label: "Go to Manga (comics)" },
  { keys: ["G", "L"], label: "Go to Library" },
  { keys: ["G", "R"], label: "Go to Replay" },
  { keys: ["?"], label: "Show keyboard shortcuts" },
  { keys: ["Esc"], label: "Close dialog or panel" },
]

const GO_MAP: Record<string, string> = {
  h: "/",
  m: "/movie",
  t: "/tv",
  a: "/anime",
  c: "/manga",
  l: "/library",
  r: "/wrapped",
  s: "/search",
}

export function KeyboardShortcuts() {
  const router = useRouter()
  const [helpOpen, setHelpOpen] = React.useState(false)
  const pendingGo = React.useRef(false)
  const goTimer = React.useRef<number | null>(null)

  React.useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null
      if (!el) return false
      return (
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT" ||
        el.isContentEditable
      )
    }

    const onKeyDown = (event: KeyboardEvent) => {
      // Never hijack keys while the help dialog is open.
      if (helpOpen) return

      if (event.key === "?" && !isTypingTarget(event.target)) {
        event.preventDefault()
        setHelpOpen(true)
        return
      }

      if (isTypingTarget(event.target)) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const key = event.key.toLowerCase()

      if (pendingGo.current) {
        const destination = GO_MAP[key]
        pendingGo.current = false
        if (goTimer.current) window.clearTimeout(goTimer.current)
        if (destination) {
          event.preventDefault()
          router.push(destination)
        }
        return
      }

      if (key === "g") {
        pendingGo.current = true
        if (goTimer.current) window.clearTimeout(goTimer.current)
        goTimer.current = window.setTimeout(() => {
          pendingGo.current = false
        }, 900)
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      if (goTimer.current) window.clearTimeout(goTimer.current)
    }
  }, [router, helpOpen])

  return (
    <>
      <button
        type="button"
        onClick={() => setHelpOpen(true)}
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts (?)"
        className="hidden size-10 items-center justify-center rounded-full text-nf-muted transition-colors hover:bg-white/[0.06] hover:text-nf-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:inline-flex"
      >
        <Keyboard className="size-[18px]" />
      </button>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-title">
              <Keyboard className="size-5 text-gold" />
              Keyboard shortcuts
            </DialogTitle>
            <DialogDescription>
              Move through Nightfall without a mouse.
            </DialogDescription>
          </DialogHeader>
          <ul className="divide-y divide-[var(--nf-line)]">
            {SHORTCUTS.map((shortcut) => (
              <li
                key={shortcut.label}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <span className="text-sm text-nf-muted">{shortcut.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcut.keys.map((key) => (
                    <kbd
                      key={key}
                      className="min-w-7 rounded-md border border-[var(--nf-line-strong)] bg-white/[0.05] px-1.5 py-1 text-center text-[11px] font-extrabold text-nf-text"
                    >
                      {key}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
