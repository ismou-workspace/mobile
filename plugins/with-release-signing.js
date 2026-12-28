// @ts-check
const { withAppBuildGradle } = require('expo/config-plugins');

/*
 * Signs release builds with the key named by the environment, when there is one: the keystore and its
 * passwords stay outside the repository and are never written in the generated project. Without
 * ISMOU_KEYSTORE the template's debug key signs, for test builds only (`scripts/build-apks.sh`
 * refuses `RELEASE=1` then). Every app takes the same key: Android shares the account between them
 * only then.
 */

const MARKER = '// ismou: release signing';

const BLOCK = `
${MARKER}
if (System.getenv('ISMOU_KEYSTORE')) {
  android {
    signingConfigs {
      ismou {
        storeFile file(System.getenv('ISMOU_KEYSTORE'))
        storePassword System.getenv('ISMOU_KEYSTORE_PASSWORD')
        keyAlias System.getenv('ISMOU_KEY_ALIAS')
        keyPassword System.getenv('ISMOU_KEY_PASSWORD')
      }
    }
    buildTypes {
      release {
        signingConfig signingConfigs.ismou
      }
    }
  }
}
`;

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withAppBuildGradle(config, (gradle) => {
    if (!gradle.modResults.contents.includes(MARKER)) {
      gradle.modResults.contents += BLOCK;
    }
    return gradle;
  });
