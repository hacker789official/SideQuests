import { SignIn } from "@clerk/nextjs"
import { Suspense } from "react"

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4">
        <div className="rounded-2xl border border-cyan-200/20 bg-slate-950/80 p-6 text-center shadow-2xl">
          <h1 className="text-xl font-bold text-white">Sign-in is being configured</h1>
          <p className="mt-2 text-sm text-slate-300">Clerk authentication is not ready on this deployment yet. Your local watch data remains on this device.</p>
        </div>
      </main>
    )
  }
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center px-4 py-10">
      <Suspense fallback={<div className="text-sm text-slate-300">Loading sign-in…</div>}>
        <SignIn path="/sign-in" routing="path" withSignUp fallbackRedirectUrl="/" signUpFallbackRedirectUrl="/" />
      </Suspense>
    </main>
  )
}
