#!/usr/bin/env bash
# Builds a release-signed, INTERNET-free APK of Deadline Buddy on THIS machine (no EAS, no account needed).
#
#   scripts/build-android-apk.sh
#
# Needs: Node 20+, JDK 17 or newer (keytool + javac), Android SDK (ANDROID_HOME or ANDROID_SDK_ROOT, with platform + build-tools
# that Gradle can download/accept licences for). Output: dist/DeadlineBuddy-<version>-<versionCode>.apk
#
# Signing: the first run creates .signing/deadline-buddy-release.keystore and .signing/keystore.env (passwords, chmod 600).
# BACK THESE UP. A new keystore cannot update an app that is already installed - Android would force an uninstall (and
# uninstalling deletes the app's data, so make a Backup in the app first). Set DB_KEYSTORE_PATH / DB_KEYSTORE_PASSWORD /
# DB_KEY_ALIAS / DB_KEY_PASSWORD yourself to use an existing keystore instead.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$PWD"

die() { echo "error: $*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || die "'$1' not found. $2"; }

need node "Install Node.js 20+."
need npx "Install Node.js 20+."
need keytool "Install JDK 17 or newer (keytool ships with it) and put it on PATH."
need java "Install JDK 17 or newer."
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$SDK" ] && [ -d "$SDK" ] || die "Android SDK not found. Install Android Studio (or the command-line tools) and set ANDROID_HOME."
export ANDROID_HOME="$SDK"
[ -d node_modules/expo ] || die "node_modules is missing. Run 'npm ci' first."

# ---- keystore ---------------------------------------------------------------------------------------------------
SIGN_DIR="$ROOT/.signing"
if [ -z "${DB_KEYSTORE_PATH:-}" ]; then
  mkdir -p "$SIGN_DIR"; chmod 700 "$SIGN_DIR"
  DB_KEYSTORE_PATH="$SIGN_DIR/deadline-buddy-release.keystore"
  if [ -f "$SIGN_DIR/keystore.env" ]; then
    # shellcheck disable=SC1091
    . "$SIGN_DIR/keystore.env"
  fi
  if [ ! -f "$DB_KEYSTORE_PATH" ]; then
    DB_KEY_ALIAS="${DB_KEY_ALIAS:-deadline-buddy}"
    # PKCS12 keystores use one password for store and key.
    DB_KEYSTORE_PASSWORD="${DB_KEYSTORE_PASSWORD:-$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)}"
    DB_KEY_PASSWORD="$DB_KEYSTORE_PASSWORD"
    echo "Creating release keystore at $DB_KEYSTORE_PATH"
    keytool -genkeypair -v -storetype PKCS12 -keystore "$DB_KEYSTORE_PATH" -alias "$DB_KEY_ALIAS" \
      -keyalg RSA -keysize 2048 -validity 10000 \
      -storepass "$DB_KEYSTORE_PASSWORD" -keypass "$DB_KEY_PASSWORD" \
      -dname "CN=Deadline Buddy, O=Deadline Buddy, C=US" >/dev/null
    umask 077
    {
      echo "DB_KEY_ALIAS='$DB_KEY_ALIAS'"
      echo "DB_KEYSTORE_PASSWORD='$DB_KEYSTORE_PASSWORD'"
      echo "DB_KEY_PASSWORD='$DB_KEY_PASSWORD'"
    } > "$SIGN_DIR/keystore.env"
    chmod 600 "$SIGN_DIR/keystore.env" "$DB_KEYSTORE_PATH"
    echo "Saved passwords to .signing/keystore.env. Back up the whole .signing/ folder."
  fi
fi
export DB_KEYSTORE_PATH DB_KEYSTORE_PASSWORD DB_KEY_ALIAS DB_KEY_PASSWORD
for v in DB_KEYSTORE_PATH DB_KEYSTORE_PASSWORD DB_KEY_ALIAS DB_KEY_PASSWORD; do
  [ -n "${!v:-}" ] || die "$v is empty. Fix .signing/keystore.env or export all four DB_KEY* variables."
done
case "$DB_KEYSTORE_PATH" in /*) ;; *) die "DB_KEYSTORE_PATH must be an absolute path." ;; esac
[ -f "$DB_KEYSTORE_PATH" ] || die "Keystore not found: $DB_KEYSTORE_PATH"

# ---- generate the native project, then build --------------------------------------------------------------------
export DB_RELEASE=1
echo "Generating the Android project (expo prebuild)..."
npx expo prebuild --platform android --clean --no-install

echo "Building (gradlew assembleRelease)..."
( cd android && ./gradlew assembleRelease )

APK_SRC="android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK_SRC" ] || die "Gradle finished but $APK_SRC does not exist."
VERSION="$(node -p "require('./app.config.js')().version")"
CODE="$(node -p "require('./app.config.js')().android.versionCode")"
mkdir -p dist
APK="dist/DeadlineBuddy-${VERSION}-${CODE}.apk"
cp "$APK_SRC" "$APK"

# ---- post-checks (best effort: they need build-tools from the SDK) ----------------------------------------------
BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1 || true)"
if [ -n "$BT" ] && [ -x "$BT/apksigner" ]; then
  "$BT/apksigner" verify --print-certs "$APK" | head -3
else
  echo "note: apksigner not found, skipped signature check."
fi
if [ -n "$BT" ] && [ -x "$BT/aapt2" ]; then
  if "$BT/aapt2" dump permissions "$APK" | grep -q 'android.permission.INTERNET'; then
    die "the APK still requests android.permission.INTERNET."
  fi
  echo "ok: the APK does not request android.permission.INTERNET."
else
  echo "note: aapt2 not found, skipped the INTERNET check. Run: aapt2 dump permissions $APK"
fi

echo
echo "Built $APK ($(du -h "$APK" | cut -f1))"
echo "Install on a USB-connected phone (USB debugging on):  adb install -r $APK"
echo "Or copy the file to the phone and open it (allow 'install unknown apps' for your file manager/browser)."
