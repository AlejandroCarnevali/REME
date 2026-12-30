// Servidor local de REME para probar el flujo de pagos sin Vercel.
// Uso: node herramientas/servidor-licencias.mjs
// Usa data/reme-licencias.db y muestra datos bancarios de ejemplo si faltan.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PUERTO = Number(process.env.PORT || 8788);

if (!process.env.REME_LICENCIAS_DB) process.env.REME_LICENCIAS_DB = join(RAIZ, 'data', 'reme-licencias.local.db');
if (!process.env.REME_PUBLIC_URL) process.env.REME_PUBLIC_URL = 'http://127.0.0.1:' + PUERTO;
process.env.REME_BANK_PAGO_MOVIL_BANCO ||= 'Banco de Venezuela';
process.env.REME_BANK_PAGO_MOVIL_TELEFONO ||= '04141234567';
process.env.REME_BANK_PAGO_MOVIL_CEDULA ||= 'V-12345678';
process.env.REME_BANK_PAGO_MOVIL_TITULAR ||= 'Alejandro Carnevali';
process.env.REME_BANK_TRANSFERENCIA_BANCO ||= 'Banesco';
process.env.REME_BANK_TRANSFERENCIA_CUENTA ||= '0134-0000-00-0000000000';
process.env.REME_BANK_TRANSFERENCIA_CEDULA ||= 'J-12345678-9';
process.env.REME_BANK_TRANSFERENCIA_TITULAR ||= 'REME';

const { default: manejarLicencias } = await import('../api/licencias/[...path].mjs');
const { default: manejarTasa } = await import('../api/tasa-bcv.mjs');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.md': 'text/markdown; charset=utf-8'
};

function archivoSeguro(urlPath) {
  const limpio = decodeURIComponent(String(urlPath || '/').split('?')[0]);
  const relativo = normalize(limpio.replace(/^\/+/, ''));
  if (relativo.startsWith('..') || relativo.includes('\0')) return null;
  const destino = resolve(RAIZ, relativo);
  if (!destino.startsWith(RAIZ)) return null;
  return destino;
}

const servidor = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    if (u.pathname.startsWith('/api/licencias')) return await manejarLicencias(req, res);
    if (u.pathname === '/api/tasa-bcv') return await manejarTasa(req, res);
    let ruta = u.pathname;
    if (ruta === '/master/licencias' || ruta === '/master/licencias/') ruta = '/master.html';
    if (ruta === '/') ruta = '/index.html';
    const destino = archivoSeguro(ruta);
    if (!destino || !destino.startsWith(RAIZ) || !existsSync(destino) || destino.includes(`${join(RAIZ, 'node_modules')}`)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('No encontrado');
      return;
    }
    const contenido = await readFile(destino);
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME[extname(destino).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(contenido);
  } catch (error) {
    console.error('[servidor-licencias]', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: error && error.message ? error.message : 'Error interno' }));
    } else if (!res.writableEnded) res.end();
  }
});

servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log('REME licencias local: http://127.0.0.1:' + PUERTO + '/reme.html');
  console.log('Panel master: http://127.0.0.1:' + PUERTO + '/master/licencias');
});
