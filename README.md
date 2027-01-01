<div align="center">
  <img src="https://raw.githubusercontent.com/hacker789official/Nightfall/master/public/images/sidequests-neon-glow.jpg" alt="Nightfall cyan neon visual" width="100%" />
  <h1>Nightfall</h1>
  <p><strong>Your next great watch starts with a side quest.</strong></p>
  <p>A cinematic, cyan-lit discovery experience for movies, series, and anime — with a personal library that remembers where you left off.</p>
  <p>
    <a href="https://sidequestsofficial.vercel.app">Open Nightfall</a>
    ·
    <a href="https://github.com/hacker789official/Nightfall/issues">Report an issue</a>
  </p>
  <p>
    <img alt="Next.js" src="https://img.shields.io/badge/Next.js-App%20Router-000000?logo=nextdotjs&logoColor=white" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-React-3178C6?logo=typescript&logoColor=white" />
    <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind%20CSS-styled-06B6D4?logo=tailwindcss&logoColor=white" />
    <img alt="Clerk" src="https://img.shields.io/badge/Auth-Clerk-6C47FF?logo=clerk&logoColor=white" />
  </p>
</div>

---

## Discover what to watch next

Nightfall brings movies, television, and anime into one focused, mobile-friendly place. Browse what is popular, explore titles and episodes, then keep your watchlist and progress close at hand.

### Highlights

- **Find your next favorite** — browse and search a broad catalog of films, shows, and anime.
- **Explore the details** — open title pages, cast information, seasons, and episodes.
- **Keep your place** — track recent watches and resume from your library.
- **Make it yours** — organize a watchlist and choose profiles under your account.
- **A cinematic interface** — cyan glass accents, responsive layouts, and atmospheric hero treatments.
- **Account-backed sync** — Clerk handles sign-in; Supabase stores account and profile data when configured.

> Nightfall uses TMDB and AniList data sources. Their names and marks belong to their respective owners; this project is not affiliated with or endorsed by either service.

## Built with

| Layer | Technologies |
| --- | --- |
| Web app | Next.js App Router, React, TypeScript |
| Interface | Tailwind CSS, Radix UI, Lucide |
| Identity | Clerk |
| Durable profile storage | Supabase REST API, server-only credentials |
| Catalog data | TMDB, AniList GraphQL |
| Testing | Playwright |

## Run locally

### Requirements

- Node.js 20 or newer
- A TMDB API key or read token for catalog requests
- Clerk and Supabase credentials for account sign-in and cross-device profiles

### Install and start

```bash
git clone https://github.com/hacker789official/Nightfall.git
cd Nightfall
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Create `.env.local` with the variables you have configured. Keep secret values server-side and never commit the file:

```dotenv
# Catalog access (use a valid TMDB credential)
TMDB_API_KEY=
TMDB_READ_TOKEN=

# Clerk authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# Durable server-side profile storage
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=

# Optional personalization
OPENAI_API_KEY=
```

`NEXT_PUBLIC_SUPABASE_URL` is also accepted in place of `SUPABASE_URL`; a server-side Supabase secret/service-role key is required for durable profile storage. Do not prefix server secrets with `NEXT_PUBLIC_`. Stripe checkout is intentionally disabled.

To initialize Supabase, apply [`supabase/migrations/202612040001_private_app_store.sql`](./supabase/migrations/202612040001_private_app_store.sql) in the Supabase SQL editor and follow [`SUPABASE_SETUP.md`](./SUPABASE_SETUP.md).

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Check TypeScript types |
| `npm run build` | Create a production build |
| `npm run test:e2e` | Run the Playwright end-to-end suite |

A valid TMDB credential is needed for build-time catalog requests. Without one, data-backed routes may fail during prerendering.

## Contributing

Issues and focused pull requests are welcome. For larger changes, open an issue first so the scope and expected behavior can be discussed. Please do not include credentials, private account data, or other secrets in issues or commits.
