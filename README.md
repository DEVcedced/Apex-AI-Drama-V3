# APEX STREAM

APEX STREAM is a short-drama and video streaming app with a premium dark-and-gold identity and a coins-only episode unlocking model.

## Product rules

- No subscriptions or recurring memberships.
- Free content remains available.
- Premium episodes are permanently unlocked with coins.
- Coin prices are shown before redemption and enforced by Supabase RPC.
- Daily coin rewards are server-verified.
- User balances and episode ownership are stored in Supabase.

## Branding

- App name: APEX STREAM
- Tagline: Stories Worth Watching
- Web/PWA icon: `assets/apex-mark.svg`
- Splash artwork: `assets/apex-splash.svg`
- Android native adaptive launcher icon and Android 12+ splash are generated during CI by `scripts/patch-android-branding.mjs`.

## Local development

Requirements: Node.js 22+, Java 21, Android SDK.

```bash
npm ci
npm run verify:source
mkdir -p www
cp index.html auth.html apex-live.js manifest.webmanifest www/
mkdir -p www/assets
cp -R assets/. www/assets/
npm run android:build:bridge
npx cap add android
node scripts/patch-android-manifest.mjs
npx cap sync android
npm run android:brand
npm run android:repositories
cd android
./gradlew assembleDebug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## GitHub Actions

The Android workflow builds a debug APK for pushes and pull requests to `main` and the active hardening branch. The APK is uploaded as the `apex-stream-debug-apk` artifact.

The lockfile workflow generates and commits `package-lock.json`; subsequent builds use `npm ci` for reproducible JavaScript dependency installation.

## Release status

A successful CI build verifies compilation and packaging, not real-device behavior. Before release, test authentication deep links, password reset, playback, wallet balance, daily rewards, coin redemption, and permanent unlock behavior on a physical Android device.
