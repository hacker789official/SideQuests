import Stripe from "stripe"

export type SubscriptionPlan = "monthly" | "yearly"

let stripeClient: Stripe | undefined

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) throw new Error("STRIPE_NOT_CONFIGURED")
  stripeClient ??= new Stripe(secretKey)
  return stripeClient
}

export function getPriceId(plan: SubscriptionPlan) {
  return plan === "monthly"
    ? process.env.STRIPE_PRICE_MONTHLY
    : process.env.STRIPE_PRICE_YEARLY
}

export function getAppUrl() {
  const raw = process.env.SIDEQUESTS_APP_URL
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (
      url.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && url.protocol === "http:")
    )
      return null
    return url.origin
  } catch {
    return null
  }
}

export function isCheckoutPlanEnabled(plan: SubscriptionPlan) {
  return Boolean(
    process.env.STRIPE_CHECKOUT_ENABLED === "true" &&
      process.env.STRIPE_SECRET_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET &&
      getAppUrl() &&
      getPriceId(plan) &&
      (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) &&
      (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN)
  )
}

export function getCheckoutPlans() {
  return {
    monthly: isCheckoutPlanEnabled("monthly"),
    yearly: isCheckoutPlanEnabled("yearly"),
  }
}
