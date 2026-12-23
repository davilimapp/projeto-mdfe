import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/mdfe.mjs';

const request = (path, body, headers = {}) => new Request('https://example.test' + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body
});

test('diagnóstico e rotas', async () => {
  assert.equal((await handler(new Request('https://example.test/health'))).status, 200);
  assert.equal((await handler(new Request('https://example.test/mdfe/issue'))).status, 405);
  assert.equal((await handler(request('/outra', '{}'))).status, 404);
});

test('validação do corpo e token', async () => {
  assert.equal((await handler(request('/mdfe/issue', '{'))).status, 400);
  assert.equal((await handler(request('/mdfe/issue', 'null'))).status, 400);
  assert.equal((await handler(request('/mdfe/issue', '{}'))).status, 400);
});

test('encaminha a solicitação e preserva a resposta', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://mdfe.ns.eti.br/mdfe/issue/status');
      assert.equal(options.headers['X-AUTH-TOKEN'], 'teste');
      assert.equal(JSON.parse(options.body)['X-AUTH-TOKEN'], 'teste');
      return new Response('{"status":"ok"}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    const response = await handler(request('/mdfe/issue/status', '{}', { 'X-AUTH-TOKEN': 'teste' }));
    assert.deepEqual(await response.json(), { status: 'ok' });
  } finally {
    globalThis.fetch = original;
  }
});
