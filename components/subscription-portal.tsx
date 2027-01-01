"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Check, CreditCard, LockKeyhole, Sparkles } from "lucide-react"

type PlanFlags = { monthly: boolean; yearly: boolean }
type Subscription = {
  status: string
  plan: "monthly" | "yearly"
  currentPeriodEnd: number | null
  cancelAtPeriodEnd: boolean
  entitled: boolean
}
type Props = { plans: PlanFlags; checkoutResult?: string }

const features = [
  "Support ongoing Nightfall development",
  "Help fund security, accessibility, and discovery improvements",
  "No film or show playback access is included",
]

export function SubscriptionPortal({ plans, checkoutResult }: Props) {
  const [username, setUsername] = useState<string | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [busy, setBusy] = useState<"monthly" | "yearly" | null>(null)
  const [message, setMessage] = useState("")

  useEffect(() => {
    let active = true
    fetch("/api/subscription", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null
        return response.json()
      })
      .then((data) => {
        if (!active || !data) return
        setUsername(data.account?.username || null)
        setSubscription(data.subscription || null)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  async function startCheckout(plan: "monthly" | "yearly") {
    setMessage("")
    if (!username) {
      setMessage(
        "Sign in using the account button in the header before starting a subscription."
      )
      return
    }
    setBusy(plan)
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ plan }),
      })
      const data = (await response.json().catch(() => ({}))) as {
        url?: string
        error?: string
      }
      if (!response.ok || !data.url) {
        setMessage(data.error || "Checkout is unavailable right now.")
        return
      }
      const checkoutUrl = new URL(data.url)
      if (
        checkoutUrl.protocol !== "https:" ||
        checkoutUrl.hostname !== "checkout.stripe.com"
      ) {
        setMessage("The secure checkout link could not be validated.")
        return
      }
      window.location.assign(checkoutUrl.toString())
    } catch {
      setMessage("Unable to connect to checkout. Please try again.")
    } finally {
      setBusy(null)
    }
  }

  const hasAnyPlan = plans.monthly || plans.yearly

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-20 sm:px-6 lg:px-8 lg:pt-24">
      <section className="relative overflow-hidden rounded-[2rem] border border-gold-200/15 bg-zinc-950/75 p-6 shadow-[0_30px_120px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:p-10 lg:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-gold-300/10 blur-[100px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-blue-500/10 blur-[100px]"
        />
        <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold-200/20 bg-gold-100/[0.06] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-gold-100">
              <Sparkles className="size-3.5" /> Nightfall Membership
            </div>
            <h1 className="max-w-2xl text-4xl font-black tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
              More discovery.
              <br />
              <span className="text-gold-200">More Nightfall.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-300 sm:text-lg">
              We are preparing an optional way to support the next chapter of
              Nightfall. Paid membership is not active yet and is separate from
              the streaming services that provide playback.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-zinc-200">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-gold-300/10 text-gold-200">
                    <Check className="size-3.5" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-xl text-xs leading-5 text-zinc-500">
              Nightfall does not host or sell access to films or shows.
              Membership pricing and renewal terms will be shown by Stripe
              before payment confirmation.
            </p>
          </div>

          <div className="relative rounded-3xl border border-white/10 bg-white/[0.045] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl sm:p-7">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-400">
                  Supporter access
                </p>
                <h2 className="mt-2 text-2xl font-bold text-white">
                  One simple membership
                </h2>
              </div>
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-gold-200/20 bg-gold-200/[0.08] text-gold-100">
                <CreditCard className="size-5" />
              </span>
            </div>
            <p className="mt-4 text-sm leading-6 text-zinc-400">
              Choose a billing cadence. The exact recurring amount and terms
              will be displayed on Stripe Checkout before you confirm.
            </p>

            {subscription?.entitled && (
              <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.07] p-4 text-sm text-emerald-100">
                Membership active ({subscription.plan}).
                {subscription.cancelAtPeriodEnd
                  ? " It is set to end at the current period boundary."
                  : ""}
              </div>
            )}

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {(["monthly", "yearly"] as const).map((plan) => {
                const enabled = plans[plan]
                return (
                  <button
                    key={plan}
                    type="button"
                    disabled={
                      !enabled ||
                      busy !== null ||
                      subscription?.entitled === true
                    }
                    onClick={() => void startCheckout(plan)}
                    className="group min-h-14 rounded-2xl border border-gold-100/20 bg-gold-100/[0.07] px-4 py-3 text-left text-sm font-semibold text-white transition hover:border-gold-100/40 hover:bg-gold-100/[0.12] disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/[0.025] disabled:text-zinc-500"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span>
                        {busy === plan
                          ? "Opening secure checkout…"
                          : `Continue with ${plan} billing`}
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-gold-200 group-disabled:text-zinc-600"
                      >
                        →
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {!hasAnyPlan && (
              <p className="mt-4 rounded-2xl border border-amber-200/15 bg-amber-200/[0.04] p-4 text-sm leading-6 text-amber-100/80">
                Membership checkout is currently in setup mode. Payments remain
                disabled until Stripe plans, signed webhooks, durable account
                storage, and an explicit launch setting are configured.
              </p>
            )}

            {checkoutResult === "success" && !subscription?.entitled && (
              <p
                role="status"
                className="mt-4 rounded-2xl border border-gold-200/20 bg-gold-200/[0.05] p-4 text-sm leading-6 text-gold-100"
              >
                Checkout returned successfully. Nightfall is waiting for
                Stripe&apos;s signed subscription update before showing
                membership as active.
              </p>
            )}
            {checkoutResult === "cancelled" && (
              <p role="status" className="mt-4 text-sm text-zinc-400">
                Checkout was cancelled. No subscription was started by
                Nightfall.
              </p>
            )}
            {message && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-rose-200/20 bg-rose-300/[0.06] p-3 text-sm text-rose-100"
              >
                {message}
              </p>
            )}
            {!username && (
              <p className="mt-4 text-xs leading-5 text-zinc-500">
                Sign in with your Nightfall account to associate a subscription
                with your profile.
              </p>
            )}
            <div className="mt-6 flex items-center gap-2 border-t border-white/[0.08] pt-5 text-xs text-zinc-500">
              <LockKeyhole className="size-3.5 shrink-0" /> Secure payment is
              hosted by Stripe. Nightfall never receives card details.
            </div>
            <p className="mt-3 text-center text-[11px] text-zinc-600">
              Questions?{" "}
              <Link
                href="/"
                className="text-gold-200/80 underline-offset-4 hover:underline"
              >
                Return to discovery
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
