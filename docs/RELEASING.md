# Nightfall — Releasing & Downloads

Nightfall is one web app with native shells. The hosted web app is the product; Windows/macOS/Linux/Android apps are thin shells (Tauri / Capacitor) that load it and add native file downloads.

## Two different "downloads" — don't confuse them

1. **App installers** (below): getting Nightfall onto a device.
2. **Movie/TV/anime downloads** (Netflix-style offline viewing): inside the app, open a title → **Download**. On the web this saves an `.mp4`/`.ts` file via your browser for CORS-accessible streams. On Desktop it uses the native `vid-dl-cli-only` engine (same backend as Streambert) and saves real files to your chosen folder, with subtitles alongside. Completed downloads live on the **Downloads** page shelf and survive restarts.

## Web (works everywhere today)

Deploy the Next.js app (Vercel or any Node host), set the env vars in `.env.example` (`TMDB_API_KEY`, `TMDB_READ_TOKEN`, optional Clerk/Supabase/Stripe keys), then `npm ci && npm run build && npm start`. Anyone on Windows/macOS/Linux/Android can use it in a browser, install the PWA, and download titles in-browser where the stream allows it.

## Desktop (Windows / macOS / Linux)

Prereqs: Node 20+, Rust stable, plus Tauri's OS deps (see `.github/workflows/build-apps.yml` — Linux needs `libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev libssl-dev patchelf`).

```bash
cd desktop && npm install
npx tauri build            # Windows: .exe (NSIS) + .msi · Linux: .deb/.AppImage/.rpm
npx tauri build --target universal-apple-darwin   # macOS: universal .dmg/.app
```

Point the shell at your deployment with `NIGHTFALL_APP_URL=https://your-domain` at build time, and add that exact origin to `desktop/src-tauri/capabilities/default.json` `remote.urls`.

For in-app movie downloads on Desktop, also grab the portable downloader for your OS from <https://github.com/truelockmc/vid-dl-cli-only/releases/latest> (`Windows_x64-portable`, `macOS_arm64-portable` / `macOS_x86_64-portable`, `Linux_x64-portable`), extract it, and select that folder once in the Download dialog — Nightfall remembers it.

## Android

Prereqs: Node 20+, JDK 21, Android SDK (`platforms;android-36`, `build-tools;36.0.0`).

```bash
npm ci && npx cap sync android
cd android && ./gradlew assembleDebug   # installable test APK
./gradlew assembleRelease               # signed release (configure signing in android/app/build.gradle)
```

Set `NIGHTFALL_APP_URL` before `cap sync` to point at your deployment. In-app downloads on Android use the WebView/browser download path.

## CI (easiest path)

Push a `v*` tag or run **Actions → Build Nightfall apps → Run workflow** (`.github/workflows/build-apps.yml`). It typechecks/builds the web app, builds the Android APK, and builds Windows/macOS/Linux desktop bundles, uploading them as workflow artifacts. Add repo secrets `TMDB_API_KEY`, `TMDB_READ_TOKEN` (and Clerk keys if used) for the web build.

## Versioning

Bump `version` in `package.json`, `desktop/src-tauri/tauri.conf.json` + `Cargo.toml`, and Android `versionCode`/`versionName` together, then tag `vX.Y.Z`.
