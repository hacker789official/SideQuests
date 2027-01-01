#!/usr/bin/env bash
# Nightfall — build the shell for the platform you're on.
#   ./scripts/build-apps.sh          # web check + this OS's native shell
#   ./scripts/build-apps.sh web      # web typecheck/build only
#   ./scripts/build-apps.sh desktop  # Tauri desktop only
#   ./scripts/build-apps.sh android  # Capacitor Android (debug APK) only
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-all}" in
  web) npm run typecheck && npm run build ;;
  desktop) (cd desktop && npm install && npx tauri build) ;;
  android) npm ci && npx cap sync android && (cd android && ./gradlew assembleDebug) ;;
  all)
    npm run typecheck && npm run build
    case "$(uname -s)" in
      Darwin) (cd desktop && npm install && npx tauri build --target universal-apple-darwin) ;;
      Linux)  (cd desktop && npm install && npx tauri build) ;;
      *) echo "Desktop build needs Windows/macOS/Linux with Rust+Tauri deps — see docs/RELEASING.md (or use CI)." ;;
    esac ;;
  *) echo "usage: $0 [web|desktop|android|all]"; exit 1 ;;
esac
echo "Done. Artifacts: desktop/src-tauri/target/**/bundle/* · android/app/build/outputs/apk/debug/app-debug.apk"
