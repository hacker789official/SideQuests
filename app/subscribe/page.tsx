import type { Metadata } from "next"

import { getCheckoutPlans } from "@/lib/stripe-server"
import { SubscriptionPortal } from "@/components/subscription-portal"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Membership",
  description: "Support Nightfall with an optional membership.",
}

type Props = { searchParams: Promise<{ checkout?: string }> }

export default async function SubscribePage({ searchParams }: Props) {
  const [{ checkout }, plans] = await Promise.all([
    searchParams,
    Promise.resolve(getCheckoutPlans()),
  ])
  return <SubscriptionPortal plans={plans} checkoutResult={checkout} />
}
