import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus:outline-none focus:ring-2 focus:ring-gold focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-gold text-gold-ink",
        secondary:
          "border-[var(--nf-line)] bg-[var(--nf-surface-2)] text-nf-muted",
        destructive:
          "border-transparent bg-[hsl(var(--destructive))] text-destructive-foreground",
        outline: "border-[var(--nf-line-strong)] text-nf-text",
        /* Rare cyan signal: live / new */
        signal:
          "border-transparent bg-[var(--nf-cyan)] text-[#04222a] normal-case tracking-normal",
        goldSoft:
          "border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] text-gold",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
