import { Suspense } from "react"
import { SignIn } from "@clerk/nextjs"
import { Clapperboard, ShieldCheck, Sparkles } from "lucide-react"

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-2xl border border-gold-200/30 bg-gold-300/10 text-gold-200 shadow-[0_0_28px_rgba(34,211,238,0.18)]">
        <Clapperboard className="size-5" />
      </span>
      <span className="text-lg font-black tracking-tight text-white">
        Nightfall
      </span>
    </div>
  )
}

const worlds = [
  {
    label: "MOVIES",
    art: "radial-gradient(circle at 48% 32%, rgba(251,191,36,.88), transparent 17%), radial-gradient(ellipse at 52% 72%, rgba(249,115,22,.68), transparent 31%), linear-gradient(145deg, #42220f 0%, #17121b 52%, #08111c 100%)",
    shape:
      "left-[26%] top-[26%] h-36 w-36 rounded-full border border-amber-100/30 bg-amber-300/10",
  },
  {
    label: "SERIES",
    art: "radial-gradient(circle at 52% 35%, rgba(34,211,238,.75), transparent 19%), radial-gradient(ellipse at 50% 78%, rgba(37,99,235,.6), transparent 34%), linear-gradient(145deg, #102945 0%, #111827 55%, #101019 100%)",
    shape:
      "left-[38%] top-[30%] h-32 w-32 rotate-12 rounded-[36%] border border-gold-100/25 bg-gold-300/10",
  },
  {
    label: "ANIME",
    art: "radial-gradient(circle at 54% 34%, rgba(244,114,182,.76), transparent 18%), radial-gradient(ellipse at 46% 70%, rgba(139,92,246,.68), transparent 36%), linear-gradient(145deg, #351a40 0%, #191326 55%, #080c17 100%)",
    shape:
      "left-[29%] top-[29%] h-40 w-40 rounded-[42%] border border-fuchsia-100/25 bg-fuchsia-300/10",
  },
  {
    label: "CARTOONS",
    art: "radial-gradient(circle at 48% 34%, rgba(163,230,53,.78), transparent 18%), radial-gradient(ellipse at 52% 75%, rgba(34,211,238,.62), transparent 34%), linear-gradient(145deg, #193521 0%, #101d26 55%, #0a0d16 100%)",
    shape:
      "left-[32%] top-[27%] h-36 w-36 rotate-[-12deg] rounded-[32%] border border-lime-100/25 bg-lime-300/10",
  },
]

export default function SignInPage() {
  const clerkConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY
  )

  return (
    <main className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#040609] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 12% 45%, rgba(6,182,212,.16), transparent 32%), radial-gradient(circle at 83% 20%, rgba(37,99,235,.12), transparent 30%), linear-gradient(180deg, #090d13 0%, #040609 72%, #020304 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-[14%] top-[-9%] -z-20 hidden h-[118%] w-[76%] grid-cols-4 gap-4 opacity-80 lg:grid"
        style={{ transform: "rotate(-7deg) scale(1.06)" }}
      >
        {worlds.map((world) => (
          <div
            key={world.label}
            className="relative mt-[-7rem] h-[118%] overflow-hidden rounded-[2rem] border border-white/[0.08] shadow-[0_30px_100px_rgba(0,0,0,.55)]"
            style={{ backgroundImage: world.art }}
          >
            <span className={`absolute ${world.shape} blur-[1px]`} />
            <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#030508] via-[#030508]/45 to-transparent" />
            <span className="absolute bottom-8 left-6 text-[10px] font-black tracking-[0.32em] text-white/70">
              {world.label}
            </span>
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,#040609_0%,rgba(4,6,9,.96)_34%,rgba(4,6,9,.72)_68%,rgba(4,6,9,.62)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-gold-200/50 to-transparent"
      />

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <BrandMark />
        <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-300 backdrop-blur-xl sm:flex">
          <ShieldCheck className="size-4 text-gold-200" />
          One secure account for your Nightfall library
        </div>
      </header>

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-8 px-5 pb-10 pt-2 sm:px-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)] lg:gap-14 lg:px-12 lg:pb-14">
        <section className="order-2 max-w-2xl lg:order-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-100/15 bg-gold-200/[0.06] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-gold-100/85">
            <Sparkles className="size-3.5" />
            Your next watch starts here
          </div>
          <h1 className="mt-5 max-w-2xl text-[clamp(3rem,6.2vw,5.7rem)] font-black leading-[0.96] tracking-[-0.065em] text-white">
            Find your next
            <br />
            <span className="bg-gradient-to-r from-gold-100 via-gold-300 to-blue-400 bg-clip-text text-transparent">
              favorite story.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
            Movies, series, anime, and cartoons—together in one place. Sign in
            to keep your watchlist close and pick up where you left off.
          </p>
          <div className="mt-7 flex flex-wrap gap-2">
            {["Movies", "Series", "Anime", "Cartoons"].map((category) => (
              <span
                key={category}
                className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1.5 text-xs font-medium text-slate-200/90 backdrop-blur-sm"
              >
                {category}
              </span>
            ))}
          </div>
          <div className="mt-8 hidden items-center gap-3 text-xs text-slate-400 sm:flex">
            <span className="flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-gold-100">
              <Clapperboard className="size-4" />
            </span>
            <span>One sign-in. Your saved library stays with you.</span>
          </div>
        </section>

        <section className="order-1 mx-auto w-full max-w-[430px] lg:order-2">
          <div className="mb-4 px-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-gold-200/75">
              Member access
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome to Nightfall.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Sign in or create an account to start browsing.
            </p>
          </div>

          {clerkConfigured ? (
            <Suspense
              fallback={
                <div className="rounded-3xl border border-white/10 bg-[#090c11]/90 p-8 text-sm text-slate-300 shadow-2xl backdrop-blur-2xl">
                  Loading secure sign-in…
                </div>
              }
            >
              <SignIn
                path="/sign-in"
                routing="path"
                withSignUp
                fallbackRedirectUrl="/"
                signUpFallbackRedirectUrl="/"
                appearance={{
                  variables: {
                    colorPrimary: "#e5c55e",
                    colorBackground: "#090c11",
                  },
                  elements: {
                    rootBox: "w-full",
                    cardBox: "w-full",
                    card: "w-full border border-white/10 bg-[#090c11]/90 shadow-[0_26px_80px_rgba(0,0,0,0.48)] backdrop-blur-2xl",
                    headerTitle: "text-white",
                    headerSubtitle: "text-slate-400",
                    formFieldLabel: "text-slate-200",
                    formFieldInput:
                      "!border-white/15 !bg-[#11161d] !text-white opacity-100 placeholder:text-slate-500 focus:!border-gold-200/70 focus:!ring-2 focus:!ring-gold-200/20",
                    otpCodeField: "gap-2",
                    otpCodeFieldInput:
                      "!h-12 !w-11 !rounded-xl !border !border-gold-100/35 !bg-[#14141b] !text-center !text-xl !font-bold !text-white !opacity-100 caret-gold-200 shadow-none focus:!border-gold-200 focus:!bg-[#14141b] focus:!text-white focus:!opacity-100 focus:!ring-2 focus:!ring-gold-200/30",
                    formButtonPrimary:
                      "bg-gold-300 text-slate-950 hover:bg-gold-200",
                    footerActionText: "text-slate-400",
                    footerActionLink: "text-gold-200 hover:text-gold-100",
                    dividerLine: "bg-white/10",
                    dividerText: "text-slate-400",
                    socialButtonsBlockButton:
                      "border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]",
                  },
                }}
              />
            </Suspense>
          ) : (
            <div className="rounded-3xl border border-gold-200/20 bg-[#090c11]/90 p-6 shadow-2xl backdrop-blur-2xl">
              <h3 className="text-lg font-bold text-white">
                Sign-in is being configured
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Clerk authentication is not ready on this deployment yet. Please
                try again later.
              </p>
            </div>
          )}
          <p className="mt-4 text-center text-xs leading-5 text-slate-500">
            Your Nightfall account keeps your saved library in sync.
          </p>
        </section>
      </div>

      <footer className="relative z-10 flex flex-col gap-2 border-t border-white/[0.06] px-5 py-4 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <span>Nightfall · Your screen, your next story.</span>
        <span>
          By continuing, you agree to use Nightfall in accordance with its site
          policies.
        </span>
      </footer>
    </main>
  )
}
