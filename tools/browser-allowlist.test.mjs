import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedRequest, installGuard } from './browser-allowlist.mjs';

test('solo permite HTTPS al host autorizado en el puerto estándar', () => {
  for (const url of ['https://example.com/', 'https://example.com/a?x=1'])
    assert.equal(allowedRequest(url, 'example.com'), true);
  for (const url of ['http://example.com/', 'https://example.com:444/', 'https://evil.example.com/', 'https://example.com.evil.test/', 'file:///tmp/a', 'https://user@example.com/'])
    assert.equal(allowedRequest(url, 'example.com'), false);
});

test('el navegador bloquea una navegación a un host ajeno', { skip: !process.env.TEST_CHROMIUM }, async () => {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM, headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await installGuard(context, 'example.com');
    const page = await context.newPage();
    await assert.rejects(page.goto('https://forbidden.invalid/'), /ERR_BLOCKED_BY_CLIENT/);
    await context.close();
  } finally {
    await browser.close();
  }
});

test('instala el filtro antes de devolver el contexto y cierra WebSockets', async () => {
  let requestHandler, socketHandler;
  const context = {
    async route(pattern, handler) { assert.equal(pattern, '**/*'); requestHandler = handler; },
    async routeWebSocket(pattern, handler) { assert.equal(pattern, '**/*'); socketHandler = handler; },
  };
  await installGuard(context, 'example.com');
  for (const [url, expected] of [['https://example.com/', 'continue'], ['https://other.test/', 'abort']]) {
    let result;
    await requestHandler({ request: () => ({ url: () => url }), fallback: () => { result = 'continue'; }, abort: () => { result = 'abort'; } });
    assert.equal(result, expected);
  }
  let closed = false;
  socketHandler({ close() { closed = true; } });
  assert.equal(closed, true);
});
