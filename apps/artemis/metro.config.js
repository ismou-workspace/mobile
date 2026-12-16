// The mascot is a sibling repository, linked into the UI package. Metro watches it, and resolves
// the packages it imports (React, React Native, the native modules) from this app, so that only
// one copy of each is ever loaded.
const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const appRoot = __dirname;
const mascotRoot = fs.realpathSync(path.resolve(appRoot, '../../../mascot'));
const config = getDefaultConfig(appRoot);
config.watchFolders = [...(config.watchFolders ?? []), mascotRoot];

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const bare = !moduleName.startsWith('.') && !path.isAbsolute(moduleName);
  const resolve = defaultResolve ?? context.resolveRequest;
  if (bare && context.originModulePath.startsWith(mascotRoot)) {
    return resolve(
      { ...context, originModulePath: path.join(appRoot, 'index.js') },
      moduleName,
      platform,
    );
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
