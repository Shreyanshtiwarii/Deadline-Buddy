# Publishing the app through the download website

One repo, two things: the **Android app** (repo root) and the **download website** (`website/`, Vite + React).

```
APK   -> GitHub Release (file hosting)          built by you once, later by GitHub Actions
Site  -> Vercel (Root Directory = website)      shows the newest version + size by itself
Count -> Supabase (downloads table + increment_downloads() RPC)
```

No separate backend is needed. The app itself stays offline: the release build has no INTERNET permission, so it cannot
check for updates by itself. Users update by downloading the new APK from the website and installing it over the old one
(their data stays).

---------------------------------------------------------------------------------------------------------------------

## A. First release (you already have an APK)

1. **Check the APK before publishing**
   ```bash
   export ANDROID_HOME="$HOME/Android/Sdk"            # your SDK path
   scripts/verify-apk.sh path/to/your.apk
   ```
   It must say `OK`. It fails if the APK is signed with the Android **debug** key or asks for INTERNET. Note the
   signing certificate it prints: **every future update must be signed with the same key**, otherwise Android refuses to
   install it over the old version.
   - Built with `scripts/build-android-apk.sh`: the key is in `.signing/` (back up that whole folder, outside the repo).
   - Built with EAS: the key is managed by EAS (`eas credentials` can download it). Keep using that same key.
2. **Install it on your phone and run the device checklist** in `docs/DEPLOYMENT_CHECKLIST.md` (alarm rings with the
   screen off, still armed after a reboot, backup + restore work).
3. **Create the GitHub repo and push the code** (`.signing/`, `*.apk`, `.env` are already git-ignored).
4. **GitHub > Releases > Draft a new release**: tag `v1.0.0`, attach the file renamed to exactly **`DeadlineBuddy.apk`**,
   publish. The permanent link is
   `https://github.com/<user>/<repo>/releases/latest/download/DeadlineBuddy.apk`
5. **Supabase counter (once):** SQL Editor > run the SQL from `website/README.md` ("Supabase Setup"). Then copy the
   Project URL and anon key (Project Settings > API).
6. **Vercel:** Add New > Project > import the repo. **Root Directory: `website`**. Framework: Vite. Environment variables:
   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase project URL |
   | `VITE_SUPABASE_ANON_KEY` | Supabase anon key |
   | `VITE_GITHUB_REPO` | `<user>/<repo>` (site reads the newest version + APK size, and builds the download link) |
   | `VITE_APK_URL` | optional; only if the APK lives somewhere other than this repo's Releases |
7. Deploy, open the site on a phone in Chrome, tap Download > Confirm: the APK downloads at once and the counter goes +1.
8. Put your name and links in the footer (`website/src/sections/Footer.tsx`) and real screenshots in
   `website/public/screens/` (then update the paths in `website/src/lib/content.ts`).

---------------------------------------------------------------------------------------------------------------------

## B. Releasing an update (the normal flow)

```bash
node scripts/bump-version.js patch        # or minor / major / 1.4.2
git add -A && git commit -m "Release v1.0.1"
git tag v1.0.1 && git push && git push origin v1.0.1
```

`bump-version.js` changes `expo.version`, **increases `android.versionCode` and `ios.buildNumber`** and updates
`package.json` + `package-lock.json` together. Android only installs an APK over an older one when `versionCode` is higher.

Pushing the tag starts **GitHub Actions** (`.github/workflows/release-apk.yml`): it runs `npm run check`, builds the
signed INTERNET-free APK, runs `scripts/verify-apk.sh`, renames it to `DeadlineBuddy.apk` and publishes the Release.
A minute later the website shows the new version and size, and the Download button serves the new APK. Nothing to
redeploy.

### One-time GitHub Actions setup
GitHub repo > Settings > Secrets and variables > Actions > New repository secret:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 .signing/deadline-buddy-release.keystore` (macOS: `base64 -i file`) |
| `ANDROID_KEYSTORE_PASSWORD` | `DB_KEYSTORE_PASSWORD` from `.signing/keystore.env` |
| `ANDROID_KEY_ALIAS` | `DB_KEY_ALIAS` (default `deadline-buddy`) |
| `ANDROID_KEY_PASSWORD` | `DB_KEY_PASSWORD` (same as the keystore password) |

If you prefer to build by hand, skip Actions: run `scripts/build-android-apk.sh`, `scripts/verify-apk.sh dist/*.apk`,
rename to `DeadlineBuddy.apk` and attach it to a new GitHub Release with the same tag.

**Not verified here:** the workflow itself (it needs GitHub) and `./gradlew assembleRelease` (needs the Android SDK).
Run the first release by hand (section A), then try the workflow with a patch release and watch the Actions log.

---------------------------------------------------------------------------------------------------------------------

## C. What users do to update
Open the website again > Download > install over the old app. Data stays. Before updating they can export a backup in
Settings > Backup Data (the site's FAQ says so).

## D. Safety rules
- Never commit `.signing/`, `*.keystore`, `*.apk`, `.env` (all in `.gitignore`).
- Lose the keystore = nobody can update in place; they must uninstall (which deletes their data). Back it up twice.
- GitHub shows a download count per Release asset too; Supabase holds the website's own counter.
