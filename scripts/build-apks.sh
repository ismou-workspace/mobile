#!/usr/bin/env bash
# Builds the apps' APKs (release, arm64) into dist/: every app in apps/, or those named.
#   scripts/build-apks.sh            # all of them
#   scripts/build-apks.sh <app>      # one
#   scripts/build-apks.sh --clean <app>   # regenerates apps/<app>/android/ from scratch first
# The generated android/ folder is kept between builds, so Gradle reuses what it already compiled.
set -euo pipefail
cd "$(dirname "$0")/.."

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

for app in $apps; do
  echo "== $app"
  if [ "$clean" -eq 1 ] || [ ! -d "apps/$app/android" ]; then
    rm -rf "apps/$app/android"
    (cd "apps/$app" && CI=1 node ../../node_modules/expo/bin/cli prebuild --platform android --no-install)
  fi
  (cd "apps/$app/android" && ./gradlew :app:assembleRelease --console=plain --build-cache --parallel \
    -PreactNativeArchitectures=arm64-v8a \
    "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=768m")
  version=$(node -p "require('./apps/$app/app.json').expo.version")
  cp "apps/$app/android/app/build/outputs/apk/release/app-release.apk" "dist/ismou-$app-$version.apk"
done

ls -l dist
