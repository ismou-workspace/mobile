// @ts-check
const { withSettingsGradle } = require('expo/config-plugins');

/*
 * On Windows, native (CMake) builds of libraries in `node_modules` exceed the 260-character path
 * limit: their object files are named after their sources' full paths. This moves every native
 * build of the app and its libraries to a short directory at the drive's root (`C:\.x\<app>\<lib>`,
 * hashed), set as each project applies the Android plugin (in settings: before any project is
 * evaluated), and has CMake hash the names of object files whose paths are long.
 * Elsewhere, nothing changes.
 */

const MARKER = '// ismou: short native builds';

const BLOCK = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  def shortName = { String name -> Integer.toString(name.hashCode() & 0xffff, 36) }
  def cxxRoot = new File(settingsDir.toPath().getRoot().toFile(), '.x/' + shortName(rootProject.name))
  gradle.beforeProject { project ->
    ['com.android.library', 'com.android.application'].each { id ->
      project.plugins.withId(id) {
        project.android.externalNativeBuild.cmake.buildStagingDirectory = new File(cxxRoot, shortName(project.name))
        // Object files named after sources deep in node_modules: CMake hashes those longer than
        // this, but only when the hashed name fits under it too (Reanimated's codegen, built by
        // the app, needs room for its hashed name: 128 left it long, past Ninja's 260).
        project.android.defaultConfig.externalNativeBuild.cmake.arguments('-DCMAKE_OBJECT_PATH_MAX=240')
      }
    }
  }
}
`;

/** @type {import('expo/config-plugins').ConfigPlugin} */
module.exports = (config) =>
  withSettingsGradle(config, (settings) => {
    if (!settings.modResults.contents.includes(MARKER)) {
      settings.modResults.contents += BLOCK;
    }
    return settings;
  });
