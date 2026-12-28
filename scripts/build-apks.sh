#!/usr/bin/env bash
# Builds the apps' APKs (release, arm64) into dist/: every app in apps/, or those named.
#   scripts/build-apks.sh            # all of them
#   scripts/build-apks.sh <app>      # one
#   scripts/build-apks.sh --clean <app>   # regenerates apps/<app>/android/ from scratch first
# One after the other: the apps share the native modules' build folders, so side by side they corrupt each other.
# Test builds skip R8 and resource shrinking (the slowest steps, minutes each): RELEASE=1 turns them back on,
# and is what a build to publish must use. It is signed with the release key, which lives outside the
# repository and is named by ISMOU_KEYSTORE (the keystore's absolute path), ISMOU_KEYSTORE_PASSWORD,
# ISMOU_KEY_ALIAS and ISMOU_KEY_PASSWORD.
# The generated android/ folder is kept between builds, so Gradle reuses what it already compiled.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "${RELEASE:-0}" = 1 ]; then
  for name in ISMOU_KEYSTORE ISMOU_KEYSTORE_PASSWORD ISMOU_KEY_ALIAS ISMOU_KEY_PASSWORD; do
    if [ -z "${!name:-}" ]; then
      echo "RELEASE=1 needs the release key: $name is not set." >&2
      exit 1
    fi
  done
  if [ ! -f "$ISMOU_KEYSTORE" ]; then
    echo "RELEASE=1 needs the release key: ISMOU_KEYSTORE is no file." >&2
    exit 1
  fi
fi

clean=0
if [ "${1:-}" = "--clean" ]; then
  clean=1
  shift
fi

if [ $# -gt 0 ]; then
  apps="$*"
else
  apps=$(find apps -mindepth 1 -maxdepth 1 -type d -exec basename {} \; 2>/dev/null || true)
fi
if [ -z "$apps" ]; then
  echo "No app in apps/." >&2
  exit 1
fi
mkdir -p dist
minify=false
[ "${RELEASE:-0}" = 1 ] && minify=true

build_app() {
  app=$1
  # A project generated before the signing plugin would sign with the debug key: it is made again.
  if [ "$clean" -eq 1 ] || ! grep -qs "ismou: release signing" "apps/$app/android/app/build.gradle"; then
    rm -rf "apps/$app/android"
    (cd "apps/$app" && CI=1 node ../../node_modules/expo/bin/cli prebuild --platform android --no-install)
  fi
  # lintVital only re-checks what the typecheck and the tests already did.
  # The bundle is always redone: Gradle only watches the app's folder, not the packages it bundles.
  (cd "apps/$app/android" && ./gradlew :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease \
    --console=plain --build-cache --parallel \
    -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease \
    -Pandroid.enableMinifyInReleaseBuilds="$minify" -Pandroid.enableShrinkResourcesInReleaseBuilds="$minify" \
    -PreactNativeArchitectures=arm64-v8a \
    "-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g")
  version=$(node -p "require('./apps/$app/app.json').expo.version")
  cp "apps/$app/android/app/build/outputs/apk/release/app-release.apk" "dist/ismou-$app-$version.apk"
}

for app in $apps; do
  echo "== $app"
  build_app "$app"
done

ls -l dist
