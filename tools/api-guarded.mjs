// Lanzador local de API Anything; falla cerrado si no puede instalar el filtro.
import { chromium } from 'playwright-core';
import { installGuard } from './browser-allowlist.mjs';

const host = process.env.API_ANYTHING_ALLOWED_HOST;
if (!host || !/^(?=.{1,253}$)[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?)+$/.test(host)) {
  throw new Error('API_ANYTHING_ALLOWED_HOST debe ser un dominio explícito en minúsculas');
}
if (process.env.API_ANYTHING_LOCAL_ONLY !== '1' || !process.env.API_ANYTHING_HOME) {
  throw new Error('Se requieren API_ANYTHING_LOCAL_ONLY=1 y API_ANYTHING_HOME');
}

const launch = chromium.launchPersistentContext.bind(chromium);
chromium.launchPersistentContext = async (profile, options) => {
  const context = await launch(profile, {
    ...options,
    serviceWorkers: 'block',
    args: [...(options.args || []), '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`],
  });
  try {
    await installGuard(context, host);
    return context;
  } catch (error) {
    await context.close();
    throw error;
  }
};
await import('./node_modules/api-anything/dist/cli.js');
