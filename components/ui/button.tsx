import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-bold tracking-wide transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-gold text-gold-ink shadow-[0_10px_28px_-12px_rgba(214,174,58,0.65)] hover:bg-gold-strong hover:shadow-gold",
        gold: "bg-gold text-gold-ink hover:bg-gold-strong hover:shadow-gold",
        destructive:
          "bg-[hsl(var(--destructive))] text-destructive-foreground hover:brightness-110",
        outline:
          "border border-[var(--nf-line-strong)] bg-[var(--nf-surface)]/70 text-nf-text backdrop-blur-md hover:border-[var(--nf-gold-line)] hover:bg-[var(--nf-gold-soft)] hover:text-gold",
        secondary:
          "border border-[var(--nf-line)] bg-[var(--nf-surface-2)] text-nf-text hover:bg-[var(--nf-surface-3)]",
        ghost:
          "text-nf-muted hover:bg-white/[0.06] hover:text-nf-text",
        link: "text-gold underline-offset-4 hover:underline",
        /* Quiet button used for secondary hero actions */
        quiet:
          "border border-[var(--nf-line)] bg-white/[0.04] text-nf-text backdrop-blur-md hover:border-[var(--nf-line-strong)] hover:bg-white/[0.08]",
      },
      size: {
        default: "h-11 px-5 py-2",
        sm: "h-9 gap-1.5 px-4 text-[13px]",
        lg: "h-12 gap-2 px-7 text-base",
        icon: "h-11 w-11",
        "icon-sm": "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
