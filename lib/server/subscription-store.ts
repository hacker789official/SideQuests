const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const KV_TOKEN =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN

export type SubscriptionRecord = {
  stripeCustomerId: string
  stripeSubscriptionId: string
  status: string
  plan: "monthly" | "yearly"
  currentPeriodEnd: number | null
  cancelAtPeriodEnd: boolean
  entitled: boolean
  updatedAt: number
}

function keyFor(username: string) {
  if (!/^[a-z0-9_]{3,20}$/i.test(username))
    throw new Error("INVALID_ACCOUNT_ID")
  return `sidequests:subscription:v1:${username.toLowerCase()}`
}

function config() {
  if (!KV_URL || !KV_TOKEN) throw new Error("SUBSCRIPTION_STORE_UNAVAILABLE")
  return { url: KV_URL.replace(/\/$/, ""), token: KV_TOKEN }
}

export function hasSubscriptionStoreConfig() {
  return Boolean(KV_URL && KV_TOKEN)
}

export async function getSubscription(
  username: string
): Promise<SubscriptionRecord | null> {
  const { url, token } = config()
  const response = await fetch(
    `${url}/get/${encodeURIComponent(keyFor(username))}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  )
  if (!response.ok) throw new Error("SUBSCRIPTION_STORE_UNAVAILABLE")
  const payload = (await response.json()) as {
    result?: string | SubscriptionRecord | null
  }
  if (!payload.result) return null
  try {
    return typeof payload.result === "string"
      ? (JSON.parse(payload.result) as SubscriptionRecord)
      : payload.result
  } catch {
    throw new Error("SUBSCRIPTION_STORE_INVALID")
  }
}

export async function setSubscription(
  username: string,
  value: SubscriptionRecord
) {
  const { url, token } = config()
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["set", keyFor(username), JSON.stringify(value)]),
    cache: "no-store",
  })
  if (!response.ok) throw new Error("SUBSCRIPTION_STORE_UNAVAILABLE")
}
