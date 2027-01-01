"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  BadgeCheck,
  Check,
  CreditCard,
  Crown,
  Heart,
  LockKeyhole,
  Mail,
  Sparkles,
  Users,
} from "lucide-react"

import {
  CYCLE_LABEL,
  CYCLE_SUFFIX,
  FREE_PERKS,
  PAYEE,
  SEATS,
  TIERS,
  claimMailto,
  formatRupees,
  getStoredMembership,
  isValidUtr,
  priceFor,
  setStoredMembership,
  upiUri,
  type BillingCycle,
  type MembershipTier,
} from "@/lib/membership"

type PlanFlags = { monthly: boolean; yearly: boolean }
type Subscription = {
  status: string
  plan: "monthly" | "yearly"
  currentPeriodEnd: number | null
  cancelAtPeriodEnd: boolean
  entitled: boolean
}
type Props = { plans: PlanFlags; checkoutResult?: string }

type PaidTier = Exclude<MembershipTier, "FREE">

export function SubscriptionPortal({ plans, checkoutResult }: Props) {
  const [username, setUsername] = useState<string | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [busy, setBusy] = useState<"monthly" | "yearly" | null>(null)
  const [message, setMessage] = useState("")

  const [tier, setTier] = useState<PaidTier>("FOUNDER")
  const [cycle, setCycle] = useState<BillingCycle>("YEARLY")
  const [seats, setSeats] = useState(1)
  const [account, setAccount] = useState("")
  const [payerUpi, setPayerUpi] = useState("")
  const [utr, setUtr] = useState("")
  const [storedTier, setStoredTier] = useState<MembershipTier>("FREE")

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
    const stored = getStoredMembership()
    setStoredTier(stored.tier)
    return () => {
      active = false
    }
  }, [])

  const price = useMemo(() => priceFor(cycle, seats), [cycle, seats])
  const hasStripe = plans.monthly || plans.yearly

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

  function sendClaim() {
    setMessage("")
    if (!account.trim()) {
      setMessage("Add your Nightfall username or email so we can find your account.")
      return
    }
    if (!isValidUtr(utr)) {
      setMessage("Enter the 12-digit UTR from your UPI payment.")
      return
    }
    const href = claimMailto({
      account: account.trim(),
      payerUpi: payerUpi.trim(),
      utr: utr.trim(),
      tier,
      cycle,
      seatCount: seats,
    })
    setStoredMembership({ tier, cycle, seatCount: seats, updatedAt: Date.now() })
    setStoredTier(tier)
    window.location.href = href
    setMessage(
      "Your claim email is ready — hit send, attach your payment screenshot, and your plan activates on this device right away."
    )
  }

  const cycles: BillingCycle[] = ["MONTHLY", "YEARLY", "LIFETIME"]

  return (
    <main className="nf-container pb-24 pt-10 lg:pt-14">
      <section className="relative overflow-hidden rounded-[2rem] border border-[var(--nf-line)] bg-[#0a0a0a] p-6 sm:p-10 lg:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-gold/10 blur-[100px]"
        />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold">
            <Heart className="size-3.5" /> Support Nightfall
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-extrabold tracking-[-0.03em] text-nf-text sm:text-5xl lg:text-6xl">
            Watching is free.
            <br />
            <span className="text-gold">Downloads keep the lights on.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-nf-muted sm:text-lg">
            Nightfall is an independent Batcave project. Every rupee from a
            supporter plan goes to servers, fixes, and new features — and
            unlocks a bigger offline shelf for movies, episodes, and anime.
            Priced for real life, not for investors.
          </p>
          {storedTier !== "FREE" && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-200">
              <BadgeCheck className="size-4" />
              This device is on the {storedTier === "FOUNDER" ? "Founder" : "Plus"} plan.
              Thank you for supporting Nightfall.
            </p>
          )}
          {subscription?.entitled && (
            <p className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.07] p-4 text-sm text-emerald-100">
              Membership active ({subscription.plan}).
              {subscription.cancelAtPeriodEnd
                ? " It is set to end at the current period boundary."
                : ""}
            </p>
          )}
        </div>
      </section>

      <section className="mt-8 flex flex-col gap-4 rounded-3xl border border-[var(--nf-line)] bg-[#0a0a0a] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-nf-muted">
            Billing
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Billing cycle">
            {cycles.map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cycle === c}
                onClick={() => setCycle(c)}
                className={
                  cycle === c
                    ? "rounded-full bg-gold px-4 py-2 text-sm font-bold text-gold-ink shadow-[0_8px_30px_rgba(212,175,55,0.35)]"
                    : "rounded-full border border-[var(--nf-line)] px-4 py-2 text-sm font-semibold text-nf-muted transition hover:border-[var(--nf-gold-line)] hover:text-gold"
                }
              >
                {CYCLE_LABEL[c]}
                {c === "YEARLY" && (
                  <span className={cycle === c ? " ml-1.5 text-[11px] font-extrabold" : " ml-1.5 text-[11px] font-extrabold text-gold"}>
                    2 months free
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-nf-muted">
            <Users className="size-3.5" /> People covered
          </p>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Number of people">
            {SEATS.map((n) => (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={seats === n}
                onClick={() => setSeats(n)}
                className={
                  seats === n
                    ? "size-10 rounded-full bg-gold text-sm font-extrabold text-gold-ink shadow-[0_8px_30px_rgba(212,175,55,0.35)]"
                    : "size-10 rounded-full border border-[var(--nf-line)] text-sm font-bold text-nf-muted transition hover:border-[var(--nf-gold-line)] hover:text-gold"
                }
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-nf-muted">
            4+ people on Yearly/Lifetime gets a family-bundle discount.
          </p>
        </div>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-3">
        <article className="flex flex-col rounded-3xl border border-[var(--nf-line)] bg-[#0a0a0a] p-6">
          <h2 className="text-xl font-extrabold text-nf-text">Free</h2>
          <p className="mt-1 text-sm text-nf-muted">Everything you need to start</p>
          <p className="mt-5 text-4xl font-extrabold text-nf-text">
            ₹0
            <span className="ml-1 text-base font-semibold text-nf-muted">forever</span>
          </p>
          <ul className="mt-6 flex-1 space-y-3 text-sm text-nf-muted">
            {FREE_PERKS.map((perk) => (
              <li key={perk} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-gold" />
                {perk}
              </li>
            ))}
          </ul>
          <Link
            href="/"
            className="mt-8 inline-flex items-center justify-center rounded-2xl border border-[var(--nf-line)] px-4 py-3 text-sm font-bold text-nf-text transition hover:border-[var(--nf-gold-line)] hover:text-gold"
          >
            Keep watching free
          </Link>
        </article>

        {TIERS.map((t) => {
          const selected = tier === t.tier
          const p = priceFor(cycle, seats)
          return (
            <article
              key={t.tier}
              className={
                t.featured
                  ? "relative flex flex-col rounded-3xl border-2 border-gold bg-gradient-to-b from-[#16140e] to-black p-6 shadow-[0_20px_80px_rgba(212,175,55,0.18)]"
                  : "flex flex-col rounded-3xl border border-[var(--nf-line)] bg-[#0a0a0a] p-6"
              }
            >
              {t.featured && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-gold-ink">
                  <Crown className="size-3.5" /> Best value
                </span>
              )}
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-nf-text">
                {t.name}
                {t.featured && <Sparkles className="size-4 text-gold" />}
              </h2>
              <p className="mt-1 text-sm text-nf-muted">{t.tagline}</p>
              <p className="mt-5 flex flex-wrap items-baseline gap-x-2 text-4xl font-extrabold text-nf-text">
                {formatRupees(p.rupees)}
                <span className="text-base font-semibold text-nf-muted">
                  {CYCLE_SUFFIX[cycle]}
                </span>
                {p.anchor && (
                  <span className="text-lg font-semibold text-nf-muted line-through">
                    {formatRupees(p.anchor)}
                  </span>
                )}
              </p>
              <p className="mt-1 text-xs text-nf-muted">
                {CYCLE_LABEL[cycle]} · {seats} {seats === 1 ? "person" : "people"}
              </p>
              <ul className="mt-6 flex-1 space-y-3 text-sm text-nf-muted">
                {t.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-gold" />
                    {perk}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setTier(t.tier)}
                aria-pressed={selected}
                className={
                  selected
                    ? "mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-gold px-4 py-3 text-sm font-extrabold text-gold-ink shadow-[0_10px_36px_rgba(212,175,55,0.35)]"
                    : "mt-8 inline-flex items-center justify-center rounded-2xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] px-4 py-3 text-sm font-bold text-gold transition hover:bg-gold hover:text-gold-ink"
                }
              >
                {selected ? (
                  <>
                    <BadgeCheck className="size-4" /> Selected — {t.name}
                  </>
                ) : (
                  `Choose ${t.name}`
                )}
              </button>
            </article>
          )
        })}
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl border border-[var(--nf-line)] bg-[#0a0a0a] p-6 sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-nf-text">
            <CreditCard className="size-5 text-gold" /> Pay with UPI
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-nf-muted">
            {tier === "FOUNDER" ? "Founder" : "Plus"} · {CYCLE_LABEL[cycle]} ·{" "}
            {seats} {seats === 1 ? "person" : "people"} —{" "}
            <strong className="text-nf-text">{formatRupees(price.rupees)}</strong>{" "}
            {CYCLE_SUFFIX[cycle]}.
          </p>
          <a
            href={upiUri(price.rupees)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gold px-4 py-3.5 text-sm font-extrabold text-gold-ink shadow-[0_10px_36px_rgba(212,175,55,0.35)] transition hover:brightness-110"
          >
            Pay {formatRupees(price.rupees)} via UPI
          </a>
          <p className="mt-3 break-all text-center text-xs text-nf-muted">
            {PAYEE.UPI_ID} · {PAYEE.NAME}
          </p>
          <p className="mt-4 text-xs leading-relaxed text-nf-muted">
            After paying, note the 12-digit UTR from your UPI app and send the
            claim on the right — that&apos;s what activates your plan.
          </p>
          {hasStripe && (
            <div className="mt-5 border-t border-[var(--nf-line)] pt-5">
              <p className="text-sm font-bold text-nf-text">Prefer a card?</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(["monthly", "yearly"] as const).map((plan) => (
                  <button
                    key={plan}
                    type="button"
                    disabled={!plans[plan] || busy !== null || subscription?.entitled === true}
                    onClick={() => void startCheckout(plan)}
                    className="rounded-xl border border-[var(--nf-line)] px-4 py-2.5 text-sm font-semibold text-nf-text transition hover:border-[var(--nf-gold-line)] hover:text-gold disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy === plan ? "Opening checkout…" : `Card · ${plan}`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-[var(--nf-line)] bg-[#0a0a0a] p-6 sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-nf-text">
            <Mail className="size-5 text-gold" /> Send your claim
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-nf-muted">
            Tell us you paid and we&apos;ll activate{" "}
            {tier === "FOUNDER" ? "Founder" : "Plus"} on your account. Claims
            are checked by hand — usually within a day.
          </p>
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-nf-muted">
                Nightfall username or email
              </span>
              <input
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder={username || "you@example.com"}
                className="mt-1.5 w-full rounded-xl border border-[var(--nf-line)] bg-black px-3.5 py-2.5 text-sm text-nf-text placeholder:text-nf-muted/60 focus:border-[var(--nf-gold-line)] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-nf-muted">
                Your UPI ID (payer)
              </span>
              <input
                value={payerUpi}
                onChange={(e) => setPayerUpi(e.target.value)}
                placeholder="yourname@okaxis"
                className="mt-1.5 w-full rounded-xl border border-[var(--nf-line)] bg-black px-3.5 py-2.5 text-sm text-nf-text placeholder:text-nf-muted/60 focus:border-[var(--nf-gold-line)] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-nf-muted">
                UTR (12 digits)
              </span>
              <input
                value={utr}
                onChange={(e) => setUtr(e.target.value.replace(/[^\d]/g, "").slice(0, 12))}
                placeholder="e.g. 512345678901"
                inputMode="numeric"
                className="mt-1.5 w-full rounded-xl border border-[var(--nf-line)] bg-black px-3.5 py-2.5 text-sm tracking-widest text-nf-text placeholder:text-nf-muted/60 focus:border-[var(--nf-gold-line)] focus:outline-none"
              />
              {utr.length > 0 && !isValidUtr(utr) && (
                <span className="mt-1 block text-xs text-rose-300">
                  UTR must be exactly 12 digits.
                </span>
              )}
            </label>
          </div>
          <button
            type="button"
            onClick={sendClaim}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] px-4 py-3.5 text-sm font-extrabold text-gold transition hover:bg-gold hover:text-gold-ink"
          >
            <Mail className="size-4" /> Send claim email
          </button>
          <p className="mt-3 text-center text-xs text-nf-muted">
            Opens your mail app addressed to {PAYEE.EMAIL} with plan details
            filled in.
          </p>
        </div>
      </section>

      {checkoutResult === "success" && !subscription?.entitled && (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] p-4 text-sm text-gold"
        >
          Checkout returned successfully. Nightfall is waiting for the payment
          confirmation before showing membership as active.
        </p>
      )}
      {checkoutResult === "cancelled" && (
        <p role="status" className="mt-6 rounded-2xl border border-[var(--nf-line)] p-4 text-sm text-nf-muted">
          Checkout was cancelled. No subscription was started by Nightfall.
        </p>
      )}
      {message && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] p-3 text-sm text-gold"
        >
          {message}
        </p>
      )}

      <p className="mt-8 flex flex-wrap items-center justify-center gap-2 text-center text-xs text-nf-muted">
        <LockKeyhole className="size-3.5" />
        Nightfall does not host or sell films or shows. Support plans unlock
        offline downloads, themes, and badges. Questions? Email{" "}
        <a className="text-gold hover:underline" href={`mailto:${PAYEE.EMAIL}`}>
          {PAYEE.EMAIL}
        </a>{" "}
        or <Link href="/" className="text-gold hover:underline">return to discovery</Link>.
      </p>
    </main>
  )
}
