import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"

import { setSubscription } from "@/lib/server/subscription-store"
import { getStripe, type SubscriptionPlan } from "@/lib/stripe-server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

function customerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null
) {
  return typeof customer === "string" ? customer : customer?.id || ""
}

function validUsername(value: string | null | undefined): value is string {
  return Boolean(value && /^[a-z0-9_]{3,20}$/i.test(value))
}

async function persistSubscription(
  subscription: Stripe.Subscription,
  usernameHint?: string | null
) {
  const username = subscription.metadata?.sidequests_username || usernameHint
  const planValue = subscription.metadata?.sidequests_plan
  if (
    !validUsername(username) ||
    (planValue !== "monthly" && planValue !== "yearly")
  )
    return

  const current = await getStripe().subscriptions.retrieve(subscription.id)
  const status = current.status
  const currentPeriodEnd = current.items.data.reduce<number | null>(
    (latest, item) => Math.max(latest ?? 0, item.current_period_end),
    null
  )
  await setSubscription(username, {
    stripeCustomerId: customerId(current.customer),
    stripeSubscriptionId: current.id,
    status,
    plan: planValue as SubscriptionPlan,
    currentPeriodEnd,
    cancelAtPeriodEnd: current.cancel_at_period_end,
    entitled: status === "active" || status === "trialing",
    updatedAt: Date.now(),
  })
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret || !process.env.STRIPE_SECRET_KEY)
    return NextResponse.json(
      { error: "Webhook is not configured." },
      { status: 503 }
    )

  const signature = request.headers.get("stripe-signature")
  if (!signature)
    return NextResponse.json(
      { error: "Missing Stripe signature." },
      { status: 400 }
    )

  let event: Stripe.Event
  try {
    const body = await request.text()
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret)
  } catch {
    return NextResponse.json(
      { error: "Invalid Stripe webhook signature." },
      { status: 400 }
    )
  }

  try {
    if (event.type === "checkout.session.completed") {
      const checkout = event.data.object as Stripe.Checkout.Session
      if (checkout.mode === "subscription" && checkout.subscription) {
        const id =
          typeof checkout.subscription === "string"
            ? checkout.subscription
            : checkout.subscription.id
        const subscription = await getStripe().subscriptions.retrieve(id)
        await persistSubscription(subscription, checkout.client_reference_id)
      }
    } else if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      await persistSubscription(event.data.object as Stripe.Subscription)
    }
    return NextResponse.json({ received: true })
  } catch {
    // Return a failure so Stripe retries rather than silently losing the entitlement update.
    return NextResponse.json(
      { error: "Subscription state could not be stored." },
      { status: 503 }
    )
  }
}
