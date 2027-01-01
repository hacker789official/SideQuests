# Supabase storage setup for Nightfall

Nightfall keeps its existing username/PIN authentication and HTTP-only `sidequests_session` cookie. The Supabase integration uses a server-only backend credential and verifies that cookie before profile reads or writes. It does not use Supabase Auth, and the service credential must never use a `NEXT_PUBLIC_` variable prefix.

## Configure the database

Run `supabase/migrations/202612040001_private_app_store.sql` in the Supabase SQL editor, or apply it through your normal migrations workflow. It creates `public.sidequests_app_store`, enables RLS, revokes all table privileges from `anon` and `authenticated`, and grants the legacy `service_role` only the operations the server adapter needs. No browser-facing policy is created.

## Configure the deployment environment

Set these values in the server-side environment for every Vercel environment that should persist data:

- `SUPABASE_URL`: the project URL, such as `https://<project-ref>.supabase.co`.
- `SUPABASE_SECRET_KEY`: the current Supabase secret key (`sb_secret_...`) if available. The server also supports the legacy `SUPABASE_SERVICE_ROLE_KEY` name for compatibility, but only as a server environment variable. Do not set either as `NEXT_PUBLIC_*`.

The public URL/anon or publishable key is not needed by this server-only adapter. Do not commit keys into source, `.env` examples, build logs, or chat. Keep existing Upstash configuration if it is currently serving the account/session store; the adapter prefers a complete Upstash configuration over Supabase. When Supabase is selected, the private table must already exist. A missing table or bad credential returns an explicit sync/storage error rather than claiming success or silently switching to per-instance `/tmp` storage.

## Existing data and profiles

The account store and session records are persisted as the existing server-side `sidequests:account-store:v1` document. On the first successful profile-list request, Nightfall creates a `Main` profile and copies that account's existing watch data into it. Each profile has its own watchlist, history, and progress payload. Profile list, selection, CRUD, and sync requests derive the account from the existing cookie and reject unauthenticated callers. Profile names are limited to 32 characters, and an account may have up to five profiles.

Older browser-only data remains in the current browser and is not automatically uploaded just because the user signs in. The existing explicit sync/link flow should be used to upload it; only a successful API response confirms server storage. If Supabase environment values or the SQL migration have not been configured, profile sync is unavailable and local watch data remains in the browser.
