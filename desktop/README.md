# Nightfall Desktop — Downloads

Nightfall Desktop adds native stream downloads using the portable `vid-dl-cli-only` downloader (the same backend used by Streambert), plus optional subtitle files saved alongside the video.

## How it works

1. Open any movie/TV title in Nightfall and click **Download** in the player header, or open **Downloads** from the header / menu and click **New download**.
2. Paste an `.m3u8` playlist URL or a supported embed URL (vid-dl-cli-only / yt-dlp handles many embed hosts).
3. Configure two folders (saved locally in `localStorage`):
   - **Save folder** — where finished videos and subtitle files go.
   - **Downloader folder** — the extracted `vid-dl-cli-only` folder containing `_internal` and the executable.
4. Click **Start download**. Progress (fragments, speed, size, status) streams from Rust to the web UI via Tauri events and appears in `/downloads`.

Download history is stored in the Tauri app data directory (`downloads.json`) and deduplicated per title/season/episode. On app exit, in-flight downloads are cancelled and temporary partial files are cleaned up.

### Optional subtitle lookup

The **Find subtitles** button queries `/api/subtitles/search` (Wyzie, plus SubDL when `SUBDL_API_KEY` is set) and downloads the chosen subtitle through `/api/subtitles/file` (including ZIP extraction for SubDL). Set `SUBDL_API_KEY` and/or `WYZIE_API_KEY` in the web app's environment for reliable results; direct `.vtt`/`.srt` URLs can also be added manually in the modal.

## Installing the downloader

Get the portable build for your OS from https://github.com/truelockmc/vid-dl-cli-only/releases/latest:

- Windows: `Windows_x64-portable`
- macOS: `macOS_arm64-portable` (Apple Silicon) or `macOS_x86_64-portable` (Intel)
- Linux: `Linux_x64-portable`

Extract the archive and select the extracted folder in the download modal. `check_downloader` verifies the folder has `_internal` plus an executable, then returns a one-time token so the frontend can never invoke an arbitrary binary path.

## Web fallback

On the hosted web app, **Download in browser** fetches CORS-accessible HLS playlists (selecting the highest-bandwidth variant) or direct video URLs, optionally downloads `.vtt`/`.srt` subtitles, and triggers a normal browser file download. AES-128 encrypted HLS streams and CORS-blocked hosts are not available in the browser; the modal shows a copyable `yt-dlp` command and points to Nightfall Desktop.

## Remote capability security

Nightfall Desktop loads the hosted web app in its main window, so Tauri 2 requires an explicit `remote` capability for IPC commands. `src-tauri/capabilities/default.json` grants the download commands only to the configured origins:

- `https://sidequests-arnavarana789-9179s-projects.vercel.app`
- `https://sidequestsofficial.vercel.app`
- `http://localhost:3000` / `http://127.0.0.1:3000`

If you deploy Nightfall to a different origin, add that exact origin to `capabilities/default.json` (or set `NIGHTFALL_APP_URL` at compile time and update the capability) before shipping the desktop build.
