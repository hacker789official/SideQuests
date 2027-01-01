import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("nf-skeleton animate-pulse rounded-media", className)}
      {...props}
    />
  )
}

export { Skeleton }
