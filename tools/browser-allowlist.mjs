// El navegador solo puede solicitar HTTPS al host autorizado explícitamente.
export function allowedRequest(value, host) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === host && !url.port && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function installGuard(context, host) {
  await context.route('**/*', async (route) => {
    if (allowedRequest(route.request().url(), host)) return route.fallback();
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket('**/*', (socket) => socket.close());
}
