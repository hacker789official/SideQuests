# Nightfall — Alfred Edition · Architecture

## What this is
SideQuest rebranded as **Nightfall** (already the name in `config/site.ts`), with more features kept intact (movies/TV/anime/manga, profiles, watch parties, subtitles, friends, Replay, Stripe/Supabase-ready), a **working download**, and a UI that matches **Alfred** (`alfred-main`). Streambert is a reference for the download engine only — not the base app.

## Stack (unchanged from export)
- Web: Next.js (App Router) + React + Tailwind + shadcn/ui (`app/`, `components/`, `lib/`, `styles/`)
- Desktop: Tauri 2 shell (`desktop/src-tauri/`) loading the hosted web URL; native download commands in Rust (`downloads.rs`)
- Android: Capacitor shell (`android/`, `capacitor.config.ts`) loading the hosted web URL
- CI: `.github/workflows/build-apps.yml` builds web + Android APK + Windows/macOS/Linux Tauri bundles on tags / manual dispatch

## Design — Alfred family, taken further ("10000x cooler")
- **Design Movement**: Alfred's Material-3 "brand gold on pure black" expressive theme (`CommonTheme.kt`: primary `#D4AF37`, background/surface `#000000`, on-surface `#F5F2EB`, surfaceVariant `#16140E`, outline `#8C7228`), lifted into a cinematic streaming UI.
- **Core Principles**: pure-black canvas (artwork provides color); one gold accent used sparingly for action/selection; soft large corners (cards 20px, sheets 28px, pills); bold-tight display type; gentle emphasized motion.
- **Color Philosophy**: Nightfall tokens (`styles/tokens.css`) are re-pointed to Alfred values — bg `#000000`, surfaces `#0A0A0A/#111111/#16140E`, text `#F5F2EB`, muted `#A39E93`, gold `#D4AF37` (+ strong `#F3D27A`, ink `#000000`), error `#E05252`. Cyan is retired to a rare live/new signal only.
- **Layout Paradigm**: existing Nightfall chrome (sidebar/topbar/bottom-nav, hero stage, lanes) kept; restyled with Alfred surfaces, gold hairlines, glass sheets, and poster-forward cards. No framework change.
- **Signature Elements**: gold pill Play/Download actions; black glass sheets with gold hairline; overline kickers with gold dash; poster cards with soft media radius and lift-on-hover.
- **Interaction Philosophy**: every primary action is gold-on-black; progress is always visible (bar + fragments + speed + size); errors say what to do next.
- **Animation**: existing `--nf-ease-*` emphasized curves retained; hero crossfade + ken-burns, card lift, sheet scale-in.
- **Typography System**: Plus Jakarta Sans (existing), weights 700/800, tight tracking on display/page titles.
- **Brand Essence**: "Your next great watch starts in the dark." — cinematic, calm, premium.
- **Brand Voice**: short, confident. E.g. "Keep your favorites offline." / "Download in one tap — watch anywhere."
- **Signature Brand Color**: Alfred gold `#D4AF37` on pure black.

## Download — root causes found & fixes
Audit of `lib/downloads/*`, `components/downloads/*`, `desktop/src-tauri/src/downloads.rs` vs Streambert's `src/ipc/downloads.js`:

1. **CRITICAL (desktop always fails): Tauri arg naming mismatch.** Rust `RunDownloadArgs` fields are snake_case (`m3u8_url`, `download_path`, …) with **no** `#[serde(rename_all="camelCase")]`, but the JS bridge sends `{ args: { m3u8Url, downloadPath, … } }`. Tauri matches by serde field name → required fields missing → `run_download` rejects every call. Fix: add `#[serde(rename_all = "camelCase")]` to `RunDownloadArgs` (and verify subtitle structs already camelCase — they are).
2. **CRITICAL (web downloads vanish): store deletes finished downloads.** `saveLocalDownloads` filters out `status === "error"` **and** any entry with a `blobUrl` — i.e. every completed web download is dropped from `localStorage` on the next progress save, and errors never persist. Fix: persist completed + error metadata (strip only the blob URL itself, keep a `hasBlob`/name/size record; keep blob URL in-memory only).
3. **`get_downloads_size` contract mismatch.** Rust returns a bare `u64`; bridge expects `{ bytes }` → always 0. Fix bridge to accept a number (and object defensively).
4. **Web HLS fragility.** No retry on transient segment failures; whole-file memory concat (OOM risk on long titles, silently truncated by browser download limits); encrypted/CORS failures surface raw fetch errors. Fix: per-segment retry with backoff, clearer error mapping (CORS vs encrypted vs 404) pointing to Desktop, and a size warning for very large merges. Keep the existing highest-bandwidth variant pick + fMP4/init-map handling (already correct).
5. **Desktop UX dead-end.** Download requires manually downloading + extracting `vid-dl-cli-only` and picking two folders before anything works; web fallback is hidden when in Tauri. Fix modal copy/flow: auto-detect platform asset, one-tap release link per OS, remember folders (already), allow web-style browser download attempt inside desktop too where possible, and surface `check_downloader` reasons (`no_internal`, `no_executable`, `folder_unreadable`) as actionable steps.
6. **Cancel doesn't cancel native.** Provider `cancel()` only aborts web downloads. Fix: bridge `cancelDownload(id)` → Tauri `delete_download` kill path (add `cancel_download` command reusing kill logic) and wire provider to it.

## Platforms
- **Web (all platforms)**: hosted Next.js — works in any browser; browser HLS/MP4 download for CORS-accessible streams.
- **Windows/macOS/Linux**: Tauri desktop (`desktop/`) — `.exe/.msi`, universal `.dmg`, `.deb/.AppImage/.rpm` via existing CI matrix. Linux Tauri build verified locally where deps allow; Windows/macOS artifacts come from CI (no cross-compile for installers here).
- **Android**: Capacitor APK via CI (`assembleDebug`, plus release signing docs). Local sandbox has JDK 21 but no Android SDK — APK build is CI/local-machine; code + config are made build-ready and verified by inspection + `cap sync` where possible.
- **Release hardening**: version bump, `tauri.conf.json` bundle targets, capability origins documented, `scripts/build-apps` helper + README with exact per-OS commands.

## Data / accounts
Existing Clerk/Supabase/Stripe wiring is kept as-is (owner's own accounts/keys). No Manus DB migration: this is the owner's existing product code; importing it means keeping its framework and design tokens, restyled per brief. Secrets stay in `.env` (see `.env.example`); nothing secret is committed.
