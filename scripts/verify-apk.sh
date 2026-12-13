#!/usr/bin/env bash
# Sanity-checks an APK BEFORE you publish it.
#
#   scripts/verify-apk.sh path/to/DeadlineBuddy.apk
#
# Prints: size, sha256, versionName/versionCode, minSdk, signing certificate, permissions.
# Fails (exit 1) when: the APK is signed with the Android DEBUG key, it requests INTERNET, or the signature is invalid.
# Needs the Android SDK build-tools (ANDROID_HOME / ANDROID_SDK_ROOT) for apksigner + aapt2.
set -euo pipefail

APK="${1:-}"
[ -n "$APK" ] && [ -f "$APK" ] || { echo "usage: $0 <file.apk>" >&2; exit 1; }

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$SDK" ] && [ -d "$SDK/build-tools" ] || { echo "error: set ANDROID_HOME to your Android SDK (build-tools missing)." >&2; exit 1; }
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
FAIL=0

echo "File    : $APK ($(du -h "$APK" | cut -f1))"
if command -v sha256sum >/dev/null 2>&1; then echo "SHA-256 : $(sha256sum "$APK" | cut -d' ' -f1)"; else echo "SHA-256 : $(shasum -a 256 "$APK" | cut -d' ' -f1)"; fi

BADGING="$("$BT/aapt2" dump badging "$APK")"
echo "Package : $(echo "$BADGING" | sed -n "s/^package: name='\([^']*\)'.*/\1/p")"
echo "Version : $(echo "$BADGING" | sed -n "s/.*versionName='\([^']*\)'.*/\1/p") (code $(echo "$BADGING" | sed -n "s/.*versionCode='\([^']*\)'.*/\1/p"))"
echo "minSdk  : $(echo "$BADGING" | sed -n "s/^sdkVersion:'\([^']*\)'.*/\1/p")"

echo "--- signature"
CERTS="$("$BT/apksigner" verify --print-certs "$APK" 2>&1)" || { echo "$CERTS"; echo "FAIL: signature is not valid."; exit 1; }
echo "$CERTS" | head -3
if echo "$CERTS" | grep -qi "Android Debug"; then
  echo "FAIL: signed with the Android DEBUG key. Build with scripts/build-android-apk.sh (release keystore)."
  FAIL=1
fi

echo "--- permissions"
PERMS="$("$BT/aapt2" dump permissions "$APK" || true)"
echo "$PERMS" | grep -E "^uses-permission" || echo "(none)"
if echo "$PERMS" | grep -q "android.permission.INTERNET"; then
  echo "FAIL: requests android.permission.INTERNET (release builds must not)."
  FAIL=1
fi

echo
if [ "$FAIL" -eq 0 ]; then
  echo "OK: safe to publish. Remember: every future update must be signed with THIS same certificate."
else
  exit 1
fi
