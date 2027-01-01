# Nightfall — Requirements

Source: Arnav's brief + three uploaded codebases (`alfred-main` = UI reference, Nightfall zip = base app [the two Nightfall zips are byte-identical], `streambert-main` = working-download reference).

## Product requirements
1. **Rebrand**: SideQuest → Nightfall everywhere user-visible (web title/config, PWA manifest, Tauri product name, Capacitor app name). Keep existing app id `net.arnavrana.sidequests` / `net.arnavrana.nightfall` so installs/data aren't orphaned — rename only what's displayed.
2. **More features kept**: movies, TV, anime, manga, trending, search, detail pages, library/watchlist, profiles, friends/chat, watch party, subtitles, Replay/Wrapped, downloads. No feature removal.
3. **Download must work**:
   - Web: HLS (master→best variant, fMP4 init segments) + direct files, with retry, progress (fragments/speed/size), subtitles alongside, cancel, and completed downloads that persist and can be re-saved/opened.
   - Desktop (Tauri): native `vid-dl-cli-only` path actually callable (fix arg contract), progress events, cancel/kill, open/reveal file, delete (incl. subtitles), size totals.
   - Clear, actionable errors for encrypted HLS, CORS-blocked hosts, missing downloader folder/executable.
4. **UI 10000x cooler, matching Alfred**: pure-black + Alfred gold (`#D4AF37`) theme from `alfred-main` CommonTheme applied across tokens, Tailwind config, hero, cards, sheets/modals, downloads page/modal, nav. Keep Nightfall layout/structure.
5. **All platforms**: web (any browser), Windows, macOS, Linux (Tauri), Android (Capacitor APK). Build instructions + CI that produce installers/APK. Verify what this sandbox can verify (web build/typecheck, Linux Tauri compile if deps present); be explicit about CI-only artifacts (Windows/macOS installers, signed Android release).

## Non-goals
- No new backend/database migration; Clerk/Supabase/Stripe stay owner-configured via env.
- No bundling of `vid-dl-cli-only` binary into installers in this pass (licensing/size per-platform); desktop flow auto-guides the user to the correct portable asset per OS. Documented as follow-up option.
- Streambert code is reference only — not merged (different framework: Electron/React-Vite vs Next.js/Tauri).

## Acceptance
- `npm run typecheck` + production web build pass (or pre-existing failures documented with evidence).
- Download store regression test: completed/error entries persist (unit test).
- Tauri Rust: `cargo check` passes for `desktop/src-tauri` on Linux (or deps-block documented).
- Preview serves the rebranded UI; `/downloads` shows new Alfred styling and working states.
- README + `docs/RELEASING.md` with per-OS build/download instructions.
