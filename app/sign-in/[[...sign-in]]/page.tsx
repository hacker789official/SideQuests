import { SignIn } from "@clerk/nextjs"
import { ShieldCheck, Sparkles } from "lucide-react"
import { Suspense } from "react"

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-2xl border border-cyan-200/30 bg-cyan-300/10 text-cyan-200 shadow-[0_0_28px_rgba(34,211,238,0.18)]">
        <Sparkles className="size-5" />
      </span>
      <span className="text-lg font-black tracking-tight text-white">
        Side<span className="text-cyan-300">Quests</span>
      </span>
    </div>
  )
}

export default function SignInPage() {
  const clerkConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
  )

  return (
    <main className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-[#04070d] px-4 py-10 text-white sm:px-8 lg:px-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 18%, rgba(34,211,238,.17), transparent 34%), radial-gradient(circle at 82% 76%, rgba(37,99,235,.13), transparent 38%), linear-gradient(180deg, #07111b 0%, #04070d 62%, #020409 100%)",
        }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-200/60 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-36 top-20 size-[26rem] rounded-full bg-cyan-300/[0.06] blur-[110px]" />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,460px)] lg:gap-20">
        <section className="hidden max-w-xl lg:block">
          <BrandMark />
          <p className="mt-14 text-xs font-bold uppercase tracking-[0.28em] text-cyan-200/75">
            Your next favorite story is waiting
          </p>
          <h1 className="mt-5 text-5xl font-black leading-[1.02] tracking-[-0.055em] text-white xl:text-6xl">
            One account.
            <br />
            <span className="bg-gradient-to-r from-cyan-200 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
              Every world.
            </span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">
            Sign in once to explore SideQuests, keep your watchlist in sync, and pick up right where your next movie, series, or anime left you.
          </p>

          <div aria-hidden="true" className="relative mt-12 h-56 max-w-lg">
            <div className="absolute left-14 top-5 h-40 w-64 -rotate-[9deg] rounded-[2rem] border border-white/10 bg-gradient-to-br from-cyan-200/20 via-slate-800/70 to-slate-950/95 shadow-2xl" />
            <div className="absolute left-28 top-1 h-44 w-72 rotate-[5deg] rounded-[2rem] border border-cyan-100/20 bg-gradient-to-br from-blue-400/20 via-slate-800/75 to-slate-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.55)]" />
            <div className="absolute bottom-3 left-4 right-8 rounded-3xl border border-white/10 bg-slate-950/75 p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-200/75">Your personal library</p>
                  <p className="mt-2 text-lg font-bold text-white">Stories worth coming back to.</p>
                </div>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-300/10 text-cyan-200">
                  <Sparkles className="size-5" />
                </span>
              </div>
            </div>
          </div>

          <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="size-4 text-cyan-300/80" />
            Your account keeps your SideQuests experience together.
          </p>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-7 lg:hidden">
            <BrandMark />
          </div>
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-cyan-200/75">Welcome to SideQuests</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">Your stories, all in one place.</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Sign in or create an account to browse and keep your saved library close.
            </p>
          </div>

          {clerkConfigured ? (
            <Suspense fallback={<div className="rounded-3xl border border-white/10 bg-slate-950/80 p-8 text-sm text-slate-300">Loading secure sign-in…</div>}>
              <SignIn
                path="/sign-in"
                routing="path"
                withSignUp
                fallbackRedirectUrl="/"
                signUpFallbackRedirectUrl="/"
                appearance={{
                  elements: {
                    rootBox: "w-full",
                    cardBox: "w-full",
                    card: "w-full border border-white/10 bg-slate-950/80 shadow-[0_26px_80px_rgba(0,0,0,0.48)] backdrop-blur-2xl",
                    headerTitle: "text-white",
                    headerSubtitle: "text-slate-400",
                    formFieldLabel: "text-slate-200",
                    formFieldInput: "border-white/10 bg-white/[0.04] text-white placeholder:text-slate-500",
                    formButtonPrimary: "bg-cyan-300 text-slate-950 hover:bg-cyan-200",
                    footerActionText: "text-slate-400",
                    footerActionLink: "text-cyan-200 hover:text-cyan-100",
                    dividerLine: "bg-white/10",
                    dividerText: "text-slate-400",
                    socialButtonsBlockButton: "border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]",
                  },
                }}
              />
            </Suspense>
          ) : (
            <div className="rounded-3xl border border-cyan-200/20 bg-slate-950/80 p-6 shadow-2xl backdrop-blur-2xl">
              <h3 className="text-lg font-bold text-white">Sign-in is being configured</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Clerk authentication is not ready on this deployment yet. Please try again later.
              </p>
            </div>
          )}
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            By continuing, you agree to use SideQuests in accordance with its site policies.
          </p>
        </section>
      </div>
    </main>
  )
}
