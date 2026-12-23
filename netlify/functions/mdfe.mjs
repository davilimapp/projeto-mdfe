const API = 'https://mdfe.ns.eti.br';
const ROUTES = new Set(['/mdfe/issue', '/mdfe/issue/status', '/mdfe/get']);
const MAX_BODY = 5 * 1024 * 1024;

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export default async function handler(request) {
  const route = new URL(request.url).pathname;
  if (route === '/health' && request.method === 'GET') {
    return json(200, { ok: true, servidor: 'Emissor MDF-e' });
  }
  if (!ROUTES.has(route)) return json(404, { erro: 'Rota não encontrada.' });
  if (request.method !== 'POST') return json(405, { erro: 'Método não permitido.' });

  let payload;
  try {
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY) return json(413, { erro: 'Limite de 5 MB excedido.' });
    payload = JSON.parse(new TextDecoder().decode(body));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error();
  } catch {
    return json(400, { erro: 'Informe um objeto JSON válido.' });
  }
  const token = request.headers.get('x-auth-token') || payload['X-AUTH-TOKEN'];
  if (typeof token !== 'string' || !token.trim()) return json(400, { erro: 'Token X-AUTH-TOKEN não informado.' });
  payload['X-AUTH-TOKEN'] = token;

  try {
    const upstream = await fetch(API + route, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-AUTH-TOKEN': token },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000)
    });
    const body = await upstream.text();
    return new Response(body || null, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store' }
    });
  } catch {
    return json(502, { erro: 'Não foi possível obter resposta da API NS. Consulte o status antes de repetir uma emissão.' });
  }
}

export const config = { path: ['/mdfe/issue', '/mdfe/issue/status', '/mdfe/get', '/health'] };
