#!/usr/bin/env bash
# Local, signed Android release build (Play Store .aab).
#
#   cd fitX-frontend && ./scripts/build-android-release.sh
#
# Guards against the usual mistakes: wrong Java, an un-bumped versionCode, an
# AAB signed with the debug key or a different key than the one Play expects.
# Output: build-output/fitx-<version>-<versionCode>.aab
set -euo pipefail
cd "$(dirname "$0")/.."

LAST_LIVE_VERSION_CODE="${LAST_LIVE_VERSION_CODE:-19}"   # update after each Play release
CREDENTIALS="${CREDENTIALS_FILE:-credentials.json}"
OUT_DIR="build-output"

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
die() { printf '\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }

say "1/8 Java"
if [[ -z "${JAVA_HOME:-}" ]]; then
  for c in "$HOME/.sdkman/candidates/java/17"*/ "/Library/Java/JavaVirtualMachines/"*17*/Contents/Home; do
    [[ -x "$c/bin/javac" ]] && { export JAVA_HOME="${c%/}"; break; }
  done
fi
[[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/javac" ]] || die "JDK 17 not found. Install it (e.g. 'sdk install java 17.0.12-oracle') or set JAVA_HOME."
JV="$("$JAVA_HOME/bin/javac" -version 2>&1 | awk '{print $2}' | cut -d. -f1)"
[[ "$JV" == "17" ]] || die "JAVA_HOME is JDK $JV; use JDK 17 (Android Studio's bundled Java 25 breaks the native build)."
echo "JDK 17 at $JAVA_HOME"
[[ -n "${ANDROID_HOME:-}" && -d "$ANDROID_HOME" ]] || die "ANDROID_HOME is not set / missing."

say "2/8 Versions"
VERSION="$(node -p "require('./app.json').expo.android.version || require('./app.json').expo.version")"
CODE="$(node -p "require('./app.json').expo.android.versionCode")"
echo "version $VERSION, versionCode $CODE (last live: $LAST_LIVE_VERSION_CODE)"
(( CODE > LAST_LIVE_VERSION_CODE )) || die "versionCode $CODE must be greater than the live $LAST_LIVE_VERSION_CODE. Bump expo.android.versionCode in app.json."

say "3/8 Production environment (from eas.json)"
# EXPO_PUBLIC_* values are baked into the JS bundle at build time. Your local .env points at a dev
# server (e.g. http://192.168.x.x:8000), so the production profile's values MUST win.
eval "$(node -e '
  const env = (require("./eas.json").build.production || {}).env || {};
  for (const [k, v] of Object.entries(env)) console.log("export " + k + "=" + JSON.stringify(String(v)));
')"
[[ -n "${EXPO_PUBLIC_BACKEND_URL:-}" ]] || die "eas.json build.production.env has no EXPO_PUBLIC_BACKEND_URL."
[[ "$EXPO_PUBLIC_BACKEND_URL" == https://* ]] || die "production backend URL must be https (got $EXPO_PUBLIC_BACKEND_URL)."
echo "backend URL baked into the app: $EXPO_PUBLIC_BACKEND_URL"

say "4/8 Signing credentials"
[[ -f "$CREDENTIALS" ]] || die "$CREDENTIALS not found."
CRED_ABS="$(node -p "require('path').resolve('$CREDENTIALS')")"
export FITX_UPLOAD_STORE_FILE="$(node -p "const c=require('$CRED_ABS'); require('path').resolve(require('path').dirname('$CRED_ABS'), c.android.keystore.keystorePath)")"
export FITX_UPLOAD_STORE_PASSWORD="$(node -p "require('$CRED_ABS').android.keystore.keystorePassword")"
export FITX_UPLOAD_KEY_ALIAS="$(node -p "require('$CRED_ABS').android.keystore.keyAlias")"
export FITX_UPLOAD_KEY_PASSWORD="$(node -p "require('$CRED_ABS').android.keystore.keyPassword")"
[[ -f "$FITX_UPLOAD_STORE_FILE" ]] || die "keystore not found at $FITX_UPLOAD_STORE_FILE"
EXPECTED="$("$JAVA_HOME/bin/keytool" -list -v -keystore "$FITX_UPLOAD_STORE_FILE" -alias "$FITX_UPLOAD_KEY_ALIAS" \
  -storepass "$FITX_UPLOAD_STORE_PASSWORD" 2>/dev/null | awk '/SHA1:/{print $2; exit}')"
[[ -n "$EXPECTED" ]] || die "could not read the keystore (wrong password/alias?)"
echo "upload key SHA-1: $EXPECTED"
echo "  -> compare with Play Console > Setup > App signing > 'Upload key certificate' (must match for updates)"

say "5/8 Install + type-check"
pnpm install --frozen-lockfile
npx tsc --noEmit -p .

say "6/8 Generate the Android project"
npx expo prebuild -p android --clean --no-install

say "7/8 Build the release bundle (10-20 min)"
# GRADLE_ARGS lets you limit ABIs for a quick test, e.g. GRADLE_ARGS="-PreactNativeArchitectures=arm64-v8a"
( cd android && ./gradlew :app:bundleRelease --console=plain ${GRADLE_ARGS:-} )
AAB="android/app/build/outputs/bundle/release/app-release.aab"
[[ -f "$AAB" ]] || die "bundle not produced"

say "8/8 Verify the bundle"
# (macOS's `strings` can't read a pipe, so use grep -a on the extracted JS bundle.)
JSBUNDLE="$(mktemp)"; trap 'rm -f "$JSBUNDLE"' EXIT
unzip -p "$AAB" base/assets/index.android.bundle > "$JSBUNDLE"
grep -aqF "$EXPO_PUBLIC_BACKEND_URL" "$JSBUNDLE" || die "the production backend URL is NOT inside the bundle. Do not upload it."
# The value in your local .env (a dev server) must not have leaked in, and no private-network address may be present.
# (Plain localhost is fine: React Native embeds http://localhost:8081 itself.)
DEV_URL="$(grep -E '^EXPO_PUBLIC_BACKEND_URL=' .env 2>/dev/null | cut -d= -f2- | tr -d '"' || true)"
if [[ -n "$DEV_URL" && "$DEV_URL" != "$EXPO_PUBLIC_BACKEND_URL" ]] && grep -aqF "$DEV_URL" "$JSBUNDLE"; then
  die "your dev server URL ($DEV_URL) is inside the bundle. Do not upload it."
fi
if grep -aqE "https?://(192\\.168\\.[0-9]+\\.[0-9]+|10\\.0\\.2\\.2)" "$JSBUNDLE"; then
  die "a private-network (dev) address is inside the bundle. Do not upload it."
fi
echo "backend URL check OK (production URL present, no dev addresses)"
ACTUAL="$("$JAVA_HOME/bin/keytool" -printcert -jarfile "$AAB" 2>/dev/null | awk '/SHA1:/{print $2; exit}')"
echo "bundle signed with SHA-1: $ACTUAL"
[[ "$ACTUAL" == "$EXPECTED" ]] || die "bundle is NOT signed with the upload key (got '$ACTUAL', expected '$EXPECTED'). Do not upload it."
mkdir -p "$OUT_DIR"
OUT="$OUT_DIR/fitx-$VERSION-$CODE.aab"
cp "$AAB" "$OUT"
printf '\n\033[32mOK\033[0m  %s  (%s MB)\n' "$OUT" "$(du -m "$OUT" | cut -f1)"
shasum -a 256 "$OUT"
echo "Upload this file in Play Console. Then set LAST_LIVE_VERSION_CODE=$CODE in this script."
