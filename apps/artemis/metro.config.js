// @ts-check
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

/*
 * Artemis's API contract (`@ismou-workspace/artemis-contracts`) is Artemis's own package, never
 * published: it is linked from the Artemis repository beside this one. Metro watches it, and
 * resolves what it imports (zod, the platform's contracts) from this app, as any other module.
 */
const contracts = path.resolve(__dirname, '../../../artemis/contracts');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), contracts];
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Its packages from here; its own files (`./artemis-api`) from where they are.
  const fromContracts =
    context.originModulePath.startsWith(contracts + path.sep) && !moduleName.startsWith('.');
  return context.resolveRequest(
    fromContracts
      ? { ...context, originModulePath: path.join(__dirname, 'package.json') }
      : context,
    moduleName,
    platform,
  );
};

module.exports = config;
