// Emissor MDF-e - proxy local para a API NS
// Requisitos: Node.js 18 ou superior
// Uso: node servidor.js
// Acesse: http://localhost:3000
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const API = 'https://mdfe.ns.eti.br';
const ROTAS_PERMITIDAS = new Set([
  '/mdfe/issue',
  '/mdfe/issue/status',
  '/mdfe/get'
]);
const HTML = path.join(__dirname, 'emissor-mdfe-versao103.html');
const MAX_BODY = 5 * 1024 * 1024;

function responder(res, status, dados) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(dados));
}

async function lerCorpo(req) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    if (tamanho > MAX_BODY) {
      const erro = new Error('Corpo da requisição excede o limite de 5 MB.');
      erro.statusCode = 413;
      throw erro;
    }
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const rota = url.pathname;

  if (req.method === 'GET' && (rota === '/' || rota === '/emissor-mdfe-versao103.html')) {
    try {
      const conteudo = fs.readFileSync(HTML);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      return res.end(conteudo);
    } catch (e) {
      return responder(res, 500, { erro: 'Não foi possível abrir emissor-mdfe-versao103.html.', detalhe: e.message });
    }
  }

  if (req.method === 'GET' && rota === '/health') {
    return responder(res, 200, { ok: true, servidor: 'Emissor MDF-e', api: API });
  }

  if (req.method !== 'POST' || !ROTAS_PERMITIDAS.has(rota)) {
    return responder(res, 404, { erro: 'Rota não encontrada.' });
  }

  try {
    const corpo = await lerCorpo(req);
    if (!corpo.length) return responder(res, 400, { erro: 'O corpo da requisição está vazio.' });

    let payload;
    try {
      payload = JSON.parse(corpo.toString('utf8'));
    } catch {
      return responder(res, 400, { erro: 'O corpo enviado não é um JSON válido.' });
    }

    const token = req.headers['x-auth-token'] || payload['X-AUTH-TOKEN'];
    if (!token) return responder(res, 400, { erro: 'Token X-AUTH-TOKEN não informado.' });

    // A API NS aceita o token no header e no corpo JSON.
    payload['X-AUTH-TOKEN'] = token;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    let upstream;

    try {
      console.log(`[${new Date().toISOString()}] POST ${rota}`);
      upstream = await fetch(`${API}${rota}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-AUTH-TOKEN': token
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } catch (e) {
      const timeoutErro = e.name === 'AbortError';
      console.error(`Falha na comunicação com a API em ${rota}:`, e);
      return responder(res, 502, {
        erro: timeoutErro
          ? 'A API NS não respondeu dentro de 60 segundos.'
          : 'O servidor local não conseguiu estabelecer conexão com a API NS.',
        detalhe: e.message || String(e),
        rota
      });
    } finally {
      clearTimeout(timeout);
    }

    const texto = await upstream.text();
    console.log(`Resposta API ${rota}: HTTP ${upstream.status}`);

    // Mantém o status e o corpo originais para o navegador mostrar o retorno da API.
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    return res.end(texto);
  } catch (e) {
    console.error('Erro no servidor:', e);
    return responder(res, e.statusCode || 500, {
      erro: e.message || 'Erro interno no servidor local.'
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log('==========================================');
  console.log(' Emissor de MDF-e iniciado');
  console.log(` Acesse: http://localhost:${PORT}`);
  console.log(` Diagnóstico: http://localhost:${PORT}/health`);
  console.log(' API: https://mdfe.ns.eti.br');
  console.log('==========================================');
});

server.on('error', (e) => {
  console.error('Não foi possível iniciar o servidor:', e.message);
  if (e.code === 'EADDRINUSE') {
    console.error(`A porta ${PORT} já está em uso. Feche o outro processo ou defina PORT=3001.`);
  }
  process.exitCode = 1;
});
