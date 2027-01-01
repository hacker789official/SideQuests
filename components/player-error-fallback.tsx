"use client"

import React from "react"
import { AlertTriangle, WifiOff, RefreshCw, Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

interface PlayerErrorFallbackProps {
  isOffline: boolean
  isRetrying?: boolean
  sourceName?: string
  onRetry: () => void
}

export const PlayerErrorFallback: React.FC<PlayerErrorFallbackProps> = ({
  isOffline,
  isRetrying = false,
  sourceName = "player",
  onRetry,
}) => {
  return (
    <div
      role="alert"
      className="absolute inset-0 z-30 flex select-none flex-col items-center justify-center overflow-y-auto bg-[#07070a]/95 p-6 text-center backdrop-blur-md animate-in fade-in duration-200 sm:p-8"
    >
      <div className="flex w-full max-w-md flex-col items-center space-y-5">
        <div className="relative flex items-center justify-center">
          <div
            className={cn(
              "absolute inset-0 animate-pulse rounded-full blur-2xl",
              isOffline ? "bg-[var(--nf-gold)]/15" : "bg-[hsl(var(--destructive))]/15"
            )}
          />
          <div
            className={cn(
              "relative grid size-16 place-items-center rounded-card border sm:size-[4.5rem]",
              isOffline
                ? "border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold"
                : "border-[hsl(var(--destructive))]/30 bg-[hsl(var(--destructive))]/10 text-[hsl(var(--destructive))]"
            )}
          >
            {isOffline ? (
              <WifiOff className="size-8" />
            ) : (
              <AlertTriangle className="size-8" />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-extrabold tracking-tight text-nf-text sm:text-xl">
            {isOffline
              ? "You’re offline"
              : `${sourceName} isn’t responding`}
          </h3>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-nf-muted">
            {isOffline
              ? "Check your connection, then retry. Your place and settings are kept on this device."
              : "The source didn’t return a stream in time. Retry this source, or switch to another source from the picker below."}
          </p>
        </div>

        <button
          type="button"
          disabled={isRetrying}
          onClick={onRetry}
          className={cn(
            "inline-flex h-12 items-center gap-2.5 rounded-full px-7 text-sm font-extrabold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--nf-bg)]",
            isRetrying
              ? "cursor-wait bg-[var(--nf-surface-2)] text-nf-muted"
              : "bg-gold text-gold-ink shadow-gold hover:bg-gold-strong active:scale-[0.98]"
          )}
        >
          {isRetrying ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          <span>{isRetrying ? "Retrying…" : "Retry source"}</span>
        </button>

        {!isOffline && (
          <p className="max-w-xs text-[11px] leading-relaxed text-nf-faint">
            If retrying doesn’t help, use the source picker below the player to
            try another provider.
          </p>
        )}
      </div>
    </div>
  )
}
