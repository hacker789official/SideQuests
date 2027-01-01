import * as React from "react"

import { cn } from "@/lib/utils"

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-card border border-[var(--nf-line)] bg-[var(--nf-surface)]/80 px-4 py-2 text-sm text-nf-text transition-colors duration-200 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-nf-faint focus-visible:border-[var(--nf-gold-line)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
