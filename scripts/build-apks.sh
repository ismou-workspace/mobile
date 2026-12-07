#!/usr/bin/env bash
# Builds the apps' APKs (release, arm64) into dist/: all four, or those named.
#   scripts/build-apks.sh            # drive, calendar, contacts, artemis
#   scripts/build-apks.sh calendar
set -euo pipefail
cd "$(dirname "$0")/.."

apps="${*:-drive calendar contacts artemis}"
mkdir -p dist

for app in $apps; do
  echo "== $app"
  rm -rf "apps/$app/android"
  (cd "apps/$app" && CI=1 node ../../node_modules/expo/bin/cli prebuild --platform android --no-install)
  (cd "apps/$app/android" && ./gradlew :app:assembleRelease --console=plain \
    -PreactNativeArchitectures=arm64-v8a \
    "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=768m")
  version=$(node -p "require('./apps/$app/app.json').expo.version")
  cp "apps/$app/android/app/build/outputs/apk/release/app-release.apk" "dist/ismou-$app-$version.apk"
done

ls -l dist
