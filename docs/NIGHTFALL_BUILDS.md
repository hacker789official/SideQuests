# Building Nightfall apps
Set NIGHTFALL_APP_URL to the live site before building.

Android: `npm ci && npx cap sync android`, then build in Android Studio.

iPhone (needs a Mac with Xcode):
1. `npm install @capacitor/ios@^8 && npx cap add ios`
2. Copy `resources/ios/Assets.xcassets/*` into `ios/App/App/Assets.xcassets/`
3. In Info.plist set CFBundleDisplayName to Nightfall and allow portrait and both landscapes.

Mac/Windows (needs Rust): `cd desktop && npm install`, then `npm run build:mac-arm`,
`build:mac-intel`, `build:win-x64` or `build:win-arm`.
