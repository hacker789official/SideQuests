import { clerkMiddleware } from "@clerk/nextjs/server"
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server"
import { checkRateLimit } from "@/lib/security/rate-limiter"

function applySecurityAndRateLimit(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for")
  const realIp = request.headers.get("x-real-ip")
  const clientIp = forwardedFor
    ? forwardedFor.split(",")[0].trim()
    : realIp || "127.0.0.1"

  const rateLimit = checkRateLimit(clientIp, "public-route", {
    windowMs: 60000,
    maxRequests: 90,
  })

  if (!rateLimit.success) {
    return new NextResponse(
      JSON.stringify({
        error: "Too Many Requests",
        message: "Rate limit exceeded. Please try again later.",
        retryAfterSeconds: rateLimit.retryAfter,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(rateLimit.retryAfter),
          "X-RateLimit-Limit": String(rateLimit.limit),
          "X-RateLimit-Remaining": String(rateLimit.remaining),
          "X-RateLimit-Reset": String(rateLimit.reset),
        },
      },
    )
  }

  const response = NextResponse.next()

  response.headers.set("X-Frame-Options", "SAMEORIGIN")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
  response.headers.set("X-RateLimit-Limit", String(rateLimit.limit))
  response.headers.set("X-RateLimit-Remaining", String(rateLimit.remaining))
  response.headers.set("X-RateLimit-Reset", String(rateLimit.reset))

  return response
}

const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
)

const clerkHandler = clerkConfigured
  ? clerkMiddleware(
      async (auth, request) => {
        const response = applySecurityAndRateLimit(request as NextRequest)
        if (response.status === 429) return response

        const pathname = request.nextUrl.pathname
        const isAuthRoute = ["/sign-in", "/sign-up"].some(
          (route) => pathname === route || pathname.startsWith(`${route}/`),
        )
        const isApiRoute =
          pathname === "/api" || pathname.startsWith("/api/") ||
          pathname === "/trpc" || pathname.startsWith("/trpc/")
        const isClerkProxyRoute = pathname === "/__clerk" || pathname.startsWith("/__clerk/")

        if (!isAuthRoute && !isApiRoute && !isClerkProxyRoute) {
          const signInUrl = new URL("/sign-in", request.url)
          signInUrl.searchParams.set("redirect_url", `${pathname}${request.nextUrl.search}`)
          await auth.protect({ unauthenticatedUrl: signInUrl.toString() })
        }

        return response
      },
      {
        frontendApiProxy: {
          enabled: true,
        },
      },
    )
  : null

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (clerkHandler) return clerkHandler(request, event)

  const response = applySecurityAndRateLimit(request)
  if (response.status === 429) return response

  const pathname = request.nextUrl.pathname
  const isAuthRoute = ["/sign-in", "/sign-up"].some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )
  const isApiRoute =
    pathname === "/api" || pathname.startsWith("/api/") ||
    pathname === "/trpc" || pathname.startsWith("/trpc/")
  const isClerkProxyRoute = pathname === "/__clerk" || pathname.startsWith("/__clerk/")

  if (
    process.env.NODE_ENV === "production" &&
    !isAuthRoute &&
    !isApiRoute &&
    !isClerkProxyRoute
  ) {
    return new NextResponse("Nightfall authentication is not configured.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    })
  }

  return response
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
}
