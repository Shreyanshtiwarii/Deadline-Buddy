#!/usr/bin/env bash
# Builds Deadline Buddy for a physical iPhone and installs it. macOS + Xcode only.
#
#   DB_TEAM_ID=ABCDE12345 DB_IOS_BUNDLE_ID=com.yourname.deadlinebuddy scripts/build-ios-device.sh [development|ad-hoc]
#
#   DB_TEAM_ID             required. Your Apple Developer Team ID (Xcode > Settings > Accounts > select team; free "Personal Team" works).
#   DB_IOS_BUNDLE_ID       strongly recommended: a globally unique reverse-DNS id. The default com.deadlinebuddy.app is almost
#                          certainly taken, and free Apple IDs cannot register it.
#   DB_IOS_TIME_SENSITIVE  1 adds the Time Sensitive Notifications entitlement. Paid developer account only: a free
#                          Personal Team cannot sign it and the build will fail.
#   DB_DEVICE              device name or identifier (see `xcrun devicectl list devices`). Default: the first connected device.
#   DB_SKIP_INSTALL=1      build + export only.
#
# mode "development" (default): works with a free Apple ID; the app stops launching after 7 days and must be reinstalled.
# mode "ad-hoc": needs a paid Apple Developer Program account with the device's UDID registered; lasts a year.
# Output: build/ipa/*.ipa
set -euo pipefail

cd "$(dirname "$0")/.."
MODE="${1:-development}"
case "$MODE" in development|ad-hoc) ;; *) echo "usage: $0 [development|ad-hoc]" >&2; exit 2 ;; esac

die() { echo "error: $*" >&2; exit 1; }
[ "$(uname -s)" = "Darwin" ] || die "iOS builds need macOS with Xcode."
for t in xcodebuild xcrun node npx pod; do command -v "$t" >/dev/null 2>&1 || die "'$t' not found (Xcode + command line tools, Node, CocoaPods are required)."; done
[ -n "${DB_TEAM_ID:-}" ] || die "Set DB_TEAM_ID to your Apple Team ID."
[ -d node_modules/expo ] || die "node_modules is missing. Run 'npm ci' first."
if [ -z "${DB_IOS_BUNDLE_ID:-}" ]; then
  echo "warning: DB_IOS_BUNDLE_ID is not set; using com.deadlinebuddy.app. Signing will fail unless that id is yours." >&2
fi

export DB_RELEASE=1
echo "Generating the iOS project (expo prebuild + pod install)..."
npx expo prebuild --platform ios --clean

WORKSPACE="$(ls -d ios/*.xcworkspace 2>/dev/null | head -1 || true)"
[ -n "$WORKSPACE" ] || die "No .xcworkspace under ios/. Did prebuild succeed?"
SCHEME="$(basename "$WORKSPACE" .xcworkspace)"
ARCHIVE="build/${SCHEME}.xcarchive"
EXPORT_DIR="build/ipa"
rm -rf "$ARCHIVE" "$EXPORT_DIR"
mkdir -p build

# Fill the team id into a throw-away copy of the plist.
PLIST="build/ExportOptions-${MODE}.plist"
sed "s/__TEAM_ID__/${DB_TEAM_ID}/" "scripts/ios/ExportOptions-$([ "$MODE" = ad-hoc ] && echo adhoc || echo development).plist" > "$PLIST"

echo "Archiving ($SCHEME, Release)..."
xcodebuild -workspace "$WORKSPACE" -scheme "$SCHEME" -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
  DEVELOPMENT_TEAM="$DB_TEAM_ID" CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates archive

echo "Exporting .ipa ($MODE)..."
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist "$PLIST" \
  -exportPath "$EXPORT_DIR" -allowProvisioningUpdates

IPA="$(ls "$EXPORT_DIR"/*.ipa 2>/dev/null | head -1 || true)"
[ -n "$IPA" ] || die "Export finished but no .ipa was produced in $EXPORT_DIR."
echo "Built $IPA"

if [ "${DB_SKIP_INSTALL:-0}" = "1" ]; then exit 0; fi

DEVICE="${DB_DEVICE:-}"
if [ -z "$DEVICE" ]; then
  TMP="$(mktemp)"
  xcrun devicectl list devices --json-output "$TMP" >/dev/null 2>&1 || die "devicectl could not list devices (needs Xcode 15+)."
  DEVICE="$(node -e "
    const d=JSON.parse(require('fs').readFileSync('$TMP','utf8')).result.devices
      .filter(x=>x.connectionProperties?.tunnelState!=='unavailable' && x.hardwareProperties?.platform==='iOS');
    process.stdout.write(d[0]?.identifier ?? '');")"
  rm -f "$TMP"
fi
[ -n "$DEVICE" ] || die "No connected iPhone found. Plug it in, unlock it, tap Trust, enable Developer Mode (Settings > Privacy & Security), or set DB_DEVICE. The .ipa is at $IPA."

echo "Installing on $DEVICE..."
# devicectl installs an .app bundle; recent Xcode versions also take an .ipa. Try the .ipa, then the signed .app in the archive.
APP="$(ls -d "$ARCHIVE"/Products/Applications/*.app 2>/dev/null | head -1 || true)"
if ! xcrun devicectl device install app --device "$DEVICE" "$IPA"; then
  [ -n "$APP" ] || die "Install failed and no .app was found in $ARCHIVE."
  echo "Retrying with $APP..."
  xcrun devicectl device install app --device "$DEVICE" "$APP"
fi
echo "Installed. On first launch of a development-signed app: Settings > General > VPN & Device Management > trust your developer certificate."
