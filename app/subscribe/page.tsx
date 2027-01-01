import type { Metadata } from "next"

import { getCheckoutPlans } from "@/lib/stripe-server"
import { SubscriptionPortal } from "@/components/subscription-portal"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Support Nightfall",
  description:
    "Watching stays free. Plus and Founder plans unlock bigger offline downloads for movies, TV, and anime — from ₹39/month, paid via UPI.",
}

type Props = { searchParams: Promise<{ checkout?: string }> }

export default async function SubscribePage({ searchParams }: Props) {
  const [{ checkout }, plans] = await Promise.all([
    searchParams,
    Promise.resolve(getCheckoutPlans()),
  ])
  return <SubscriptionPortal plans={plans} checkoutResult={checkout} />
}
