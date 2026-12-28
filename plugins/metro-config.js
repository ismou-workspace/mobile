// @ts-check
const { getDefaultConfig } = require('expo/metro-config');

/*
 * The apps' Metro config. React Query is bundled once: the app's and platform's sources and the
 * published packages' (`@ismou-workspace/*`) each resolved it through another entry of its
 * `exports` (`.cjs` or `.js`), so the bundle held two copies, and a hook of one never found the
 * `QueryClientProvider` of the other ("No QueryClient set").
 *
 * The platform's app client is bundled once too: its transport is set by the platform (`setAppTransport`)
 * on one copy, while a client package reached through a link (`artemis-contracts` during development)
 * loaded another, which kept the web transport and fetched `/api/...` with no origin ("no protocol").
 */
const SINGLE = ['@tanstack/react-query', '@ismou-workspace/app-client'];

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
