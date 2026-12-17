// @ts-check
const { getDefaultConfig } = require('expo/metro-config');

/*
 * The apps' Metro config. React Query is bundled once: the app's and platform's sources and the
 * published packages' (`@ismou-workspace/*`) each resolved it through another entry of its
 * `exports` (`.cjs` or `.js`), so the bundle held two copies, and a hook of one never found the
 * `QueryClientProvider` of the other ("No QueryClient set").
 */
const SINGLE = ['@tanstack/react-query'];

/** @param {string} projectRoot the app's folder */
module.exports = function metroConfig(projectRoot) {
  const config = getDefaultConfig(projectRoot);
  const files = new Map(
    SINGLE.map((name) => [name, require.resolve(name, { paths: [projectRoot] })]),
  );
  const resolveRequest = config.resolver?.resolveRequest;
  config.resolver = {
    ...config.resolver,
    resolveRequest: (context, moduleName, platform) => {
      const filePath = files.get(moduleName);
      if (filePath) return { type: 'sourceFile', filePath };
      return (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
    },
  };
  return config;
};
