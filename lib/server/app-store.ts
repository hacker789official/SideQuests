import { promises as fs } from "node:fs"
import path from "node:path"

export type AccountStore = {
  accounts?: Record<string, { username: string; email: string; [key: string]: unknown }>
  sessions?: Record<string, { username: string; expiresAt: number }>
}

type Backend =
  | { kind: "upstash"; url: string; token: string }
  | { kind: "supabase"; url: string; key: string }
  | { kind: "local" }

const ACCOUNT_STORE_KEY = "sidequests:account-store:v1"
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "")
// Never read a NEXT_PUBLIC service credential. The legacy name is supported for
// Vercel projects that have not yet switched to Supabase's newer secret keys.
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
const LOCAL_ACCOUNT_PATH = path.join(process.cwd(), "data", "accounts.json")
const LOCAL_APP_STORE_PATH = path.join(process.cwd(), "data", "sidequests-app-store.json")

function backend(): Backend {
  if (KV_URL || KV_TOKEN) {
    if (!KV_URL || !KV_TOKEN) throw new Error("APP_STORE_CONFIGURATION_INCOMPLETE")
    return { kind: "upstash", url: KV_URL.replace(/\/$/, ""), token: KV_TOKEN }
  }
  if (SUPABASE_URL || SUPABASE_KEY) {
    if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("SUPABASE_STORE_CONFIGURATION_INCOMPLETE")
    return { kind: "supabase", url: SUPABASE_URL, key: SUPABASE_KEY }
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
    throw new Error("APP_STORE_UNAVAILABLE")
  }
  return { kind: "local" }
}

export function hasAccountStoreConfig(): boolean {
  return Boolean((KV_URL && KV_TOKEN) || (SUPABASE_URL && SUPABASE_KEY))
}

function parseStored<T>(value: unknown): T | null {
  if (value == null) return null
  if (typeof value === "string") return JSON.parse(value) as T
  return value as T
}

async function requestHeaders(config: Extract<Backend, { kind: "supabase" }>) {
  const headers: Record<string, string> = { apikey: config.key }
  // New sb_secret keys are not JWTs; legacy service_role keys are.
  if (!config.key.startsWith("sb_secret_")) headers.Authorization = `Bearer ${config.key}`
  return headers
}

export async function readAppValue<T>(key: string): Promise<T | null> {
  const config = backend()
  if (config.kind === "upstash") {
    const response = await fetch(`${config.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${config.token}` },
      cache: "no-store",
    })
    if (!response.ok) throw new Error("UPSTASH_STORE_UNAVAILABLE")
    const payload = (await response.json()) as { result?: unknown }
    return parseStored<T>(payload.result)
  }
  if (config.kind === "supabase") {
    const query = new URLSearchParams({ key: `eq.${key}`, select: "value", limit: "1" })
    const response = await fetch(`${config.url}/rest/v1/sidequests_app_store?${query}`, {
      headers: await requestHeaders(config),
      cache: "no-store",
    })
    if (!response.ok) throw new Error("SUPABASE_STORE_UNAVAILABLE")
    const rows = (await response.json()) as Array<{ value: T }>
    return rows[0]?.value ?? null
  }
  try {
    const all = JSON.parse(await fs.readFile(LOCAL_APP_STORE_PATH, "utf8")) as Record<string, unknown>
    return parseStored<T>(all[key])
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    throw new Error("LOCAL_APP_STORE_INVALID")
  }
}

export async function writeAppValue<T>(key: string, value: T): Promise<void> {
  const config = backend()
  const serialized = JSON.stringify(value)
  if (config.kind === "upstash") {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["set", key, serialized]),
      cache: "no-store",
    })
    if (!response.ok) throw new Error("UPSTASH_STORE_UNAVAILABLE")
    return
  }
  if (config.kind === "supabase") {
    const response = await fetch(`${config.url}/rest/v1/sidequests_app_store?on_conflict=key`, {
      method: "POST",
      headers: {
        ...(await requestHeaders(config)),
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
      cache: "no-store",
    })
    if (!response.ok) throw new Error("SUPABASE_STORE_UNAVAILABLE")
    return
  }
  let all: Record<string, unknown> = {}
  try {
    all = JSON.parse(await fs.readFile(LOCAL_APP_STORE_PATH, "utf8")) as Record<string, unknown>
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("LOCAL_APP_STORE_INVALID")
  }
  all[key] = value
  await fs.mkdir(path.dirname(LOCAL_APP_STORE_PATH), { recursive: true })
  await fs.writeFile(LOCAL_APP_STORE_PATH, JSON.stringify(all, null, 2), "utf8")
}

export async function readAccountStore(): Promise<AccountStore> {
  const config = backend()
  if (config.kind !== "local") {
    const value = await readAppValue<AccountStore>(ACCOUNT_STORE_KEY)
    return value || { accounts: {}, sessions: {} }
  }
  try {
    return JSON.parse(await fs.readFile(LOCAL_ACCOUNT_PATH, "utf8")) as AccountStore
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { accounts: {}, sessions: {} }
    throw new Error("LOCAL_ACCOUNT_STORE_INVALID")
  }
}

export async function writeAccountStore(store: AccountStore): Promise<void> {
  const config = backend()
  if (config.kind !== "local") {
    await writeAppValue(ACCOUNT_STORE_KEY, store)
    return
  }
  await fs.mkdir(path.dirname(LOCAL_ACCOUNT_PATH), { recursive: true })
  await fs.writeFile(LOCAL_ACCOUNT_PATH, JSON.stringify(store, null, 2), "utf8")
}
