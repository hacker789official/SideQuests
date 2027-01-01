/**
 * Nightfall membership — mirrors Alfred's support model (Free / Plus /
 * Founder tiers, Monthly / Yearly / Lifetime cycles, 1–6 seats, UPI +
 * emailed claim) with Nightfall's own cheaper prices and video perks.
 * Watching stays free; offline downloads are the paid perk.
 */

export type MembershipTier = "FREE" | "PLUS" | "FOUNDER"
export type BillingCycle = "MONTHLY" | "YEARLY" | "LIFETIME"

export interface TierPrice {
  rupees: number
  /** Strikethrough anchor shown when a seat bundle discount applies. */
  anchor: number | null
}

export const SEATS = [1, 2, 3, 4, 5, 6] as const

// Cheaper than Alfred (₹49–₹299/mo) on purpose: affordable first.
const MONTHLY = [39, 79, 119, 159, 199, 249]
const YEARLY = [399, 799, 1199, 1599, 1999, 2499] // ~2 months free
const LIFETIME = [2999, 5499, 7999, 9999, 12499, 14999]

export function priceFor(
  cycle: BillingCycle,
  seatCount: number
): TierPrice {
  const seats = Math.min(6, Math.max(1, Math.round(seatCount) || 1))
  const table =
    cycle === "MONTHLY" ? MONTHLY : cycle === "YEARLY" ? YEARLY : LIFETIME
  const rupees = table[seats - 1]
  // Family bundles (4+ seats, non-monthly) show a struck-through anchor.
  const anchor = cycle !== "MONTHLY" && seats >= 4 ? rupees + 600 : null
  return { rupees, anchor }
}

export const CYCLE_LABEL: Record<BillingCycle, string> = {
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
  LIFETIME: "Lifetime",
}

export const CYCLE_SUFFIX: Record<BillingCycle, string> = {
  MONTHLY: "/month",
  YEARLY: "/year",
  LIFETIME: "once",
}

export interface TierInfo {
  tier: Exclude<MembershipTier, "FREE">
  name: string
  tagline: string
  downloadLimit: number | null
  perks: string[]
  featured?: boolean
}

export const TIERS: TierInfo[] = [
  {
    tier: "PLUS",
    name: "Plus",
    tagline: "For your personal offline shelf",
    downloadLimit: 100,
    perks: [
      "100 offline downloads (movies, episodes & anime)",
      "HD 1080p downloads where available",
      "Plus badge on your profile",
      "Extra colour themes for the app",
      "Watch offline on web, desktop & Android",
    ],
  },
  {
    tier: "FOUNDER",
    name: "Founder",
    tagline: "Unlimited, forever — and you keep Nightfall alive",
    downloadLimit: null,
    perks: [
      "Unlimited offline downloads",
      "4K downloads where available + batch season downloads",
      "Founder badge on your profile",
      "All themes, including founder-only gold",
      "Priority support — you jump the queue",
      "Name in the credits & early access to new features",
    ],
    featured: true,
  },
]

export const FREE_PERKS: string[] = [
  "Watch everything — streaming stays free",
  "5 offline downloads to try it out",
  "Personal library, history & watch parties",
]

export interface Entitlements {
  tier: MembershipTier
  downloadLimit: number | null
  maxQuality: "SD" | "HD" | "UHD"
  batchSeasonDownloads: boolean
  themes: boolean
  prioritySupport: boolean
}

export function entitlementsFor(tier: MembershipTier): Entitlements {
  switch (tier) {
    case "FOUNDER":
      return {
        tier,
        downloadLimit: null,
        maxQuality: "UHD",
        batchSeasonDownloads: true,
        themes: true,
        prioritySupport: true,
      }
    case "PLUS":
      return {
        tier,
        downloadLimit: 100,
        maxQuality: "HD",
        batchSeasonDownloads: false,
        themes: true,
        prioritySupport: false,
      }
    default:
      return {
        tier: "FREE",
        downloadLimit: 5,
        maxQuality: "SD",
        batchSeasonDownloads: false,
        themes: false,
        prioritySupport: false,
      }
  }
}

export const PAYEE = {
  UPI_ID: "coolboy25.arnav@fam",
  NAME: "Arnav Amit Rana",
  EMAIL: "arnavrana.dev@gmail.com",
} as const

export function upiUri(rupees: number): string {
  return `upi://pay?pa=${PAYEE.UPI_ID}&pn=${encodeURIComponent(
    PAYEE.NAME
  )}&cu=INR&am=${rupees}`
}

const utrPattern = /^\d{12}$/
export function isValidUtr(value: string): boolean {
  return utrPattern.test(value.trim())
}

export interface PaymentClaim {
  account: string
  payerUpi: string
  utr: string
  tier: Exclude<MembershipTier, "FREE">
  cycle: BillingCycle
  seatCount: number
}

export function claimText(claim: PaymentClaim): string {
  const price = priceFor(claim.cycle, claim.seatCount).rupees
  return (
    `Account(s): ${claim.account.trim()}\n` +
    `Paid from UPI ID: ${claim.payerUpi.trim()}\n` +
    `UTR: ${claim.utr.trim()}\n` +
    `Plan: ${claim.tier} ${claim.cycle} ${claim.seatCount}P\n` +
    `Amount: Rs ${price}\n\n` +
    `Attach your payment screenshot.`
  )
}

export function claimMailto(claim: PaymentClaim): string {
  const body = encodeURIComponent(claimText(claim))
  return `mailto:${PAYEE.EMAIL}?subject=${encodeURIComponent(
    "Nightfall payment claim"
  )}&body=${body}`
}

/* ------------------------------------------------------------------ */
/* Local entitlement storage (mirrors Alfred's on-device licence).    */
/* Until a server issues signed licences, the claim email is checked  */
/* by hand and the plan is stored on-device after payment.            */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "nightfall.membership.v1"

export interface StoredMembership {
  tier: MembershipTier
  cycle: BillingCycle
  seatCount: number
  updatedAt: number
}

export function getStoredMembership(): StoredMembership {
  if (typeof window === "undefined")
    return { tier: "FREE", cycle: "MONTHLY", seatCount: 1, updatedAt: 0 }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { tier: "FREE", cycle: "MONTHLY", seatCount: 1, updatedAt: 0 }
    const parsed = JSON.parse(raw) as StoredMembership
    if (!parsed || typeof parsed !== "object") throw new Error("bad")
    const tier: MembershipTier =
      parsed.tier === "PLUS" || parsed.tier === "FOUNDER" ? parsed.tier : "FREE"
    const cycle: BillingCycle =
      parsed.cycle === "YEARLY" || parsed.cycle === "LIFETIME"
        ? parsed.cycle
        : "MONTHLY"
    const seatCount = Math.min(6, Math.max(1, Number(parsed.seatCount) || 1))
    return { tier, cycle, seatCount, updatedAt: Number(parsed.updatedAt) || 0 }
  } catch {
    return { tier: "FREE", cycle: "MONTHLY", seatCount: 1, updatedAt: 0 }
  }
}

export function setStoredMembership(m: StoredMembership): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(m))
  } catch {
    // private mode — entitlement simply won't persist
  }
}

/** Count of distinct titles the user has downloaded (any status). */
export function canStartDownload(
  tier: MembershipTier,
  downloadedCount: number
): boolean {
  const limit = entitlementsFor(tier).downloadLimit
  return limit === null || downloadedCount < limit
}

export function formatRupees(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`
}
