// Captura y revisa la landing de REME en escritorio y móvil con Chrome real.
// Uso: node herramientas/visual-landing.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const PRUEBAS = join(RAIZ, 'pruebas');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9352);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-landing-'));
const VISTAS = [
  { id: 'escritorio', width: 1440, height: 1000, mobile: false },
  { id: 'movil', width: 390, height: 844, mobile: true }
];
mkdirSync(PRUEBAS, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--allow-file-access-from-files', '--window-size=1440,1000',
  '--remote-debugging-port=' + PUERTO, '--user-data-dir=' + PERFIL, 'about:blank'
], { stdio: 'ignore' });

async function esperarJson(url, intentos = 100) {
  for (let i = 0; i < intentos; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch (e) {}
    await DORMIR(150);
  }
  throw new Error('CDP no respondió');
}

function conectar(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const pendientes = new Map();
    let id = 0;
    const errores = [];
    ws.addEventListener('open', () => resolve({ enviar, cerrar, errores }));
    ws.addEventListener('error', (e) => reject(new Error('WebSocket: ' + e.message)));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pendientes.has(msg.id)) {
        const { ok, fallo } = pendientes.get(msg.id);
        pendientes.delete(msg.id);
        if (msg.error) fallo(new Error(msg.error.message)); else ok(msg.result);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        errores.push((msg.params.exceptionDetails.exception || {}).description || 'excepción');
      }
    });
    function enviar(method, params) {
      const mio = ++id;
      return new Promise((ok, fallo) => {
        pendientes.set(mio, { ok, fallo });
        ws.send(JSON.stringify({ id: mio, method, params: params || {} }));
      });
    }
    function cerrar() { ws.close(); }
  });
}

let cdp = null;
let fallos = 0;
try {
  await esperarJson('http://127.0.0.1:' + PUERTO + '/json/version');
  const destinos = await esperarJson('http://127.0.0.1:' + PUERTO + '/json');
  const pagina = destinos.find((d) => d.type === 'page');
  if (!pagina) throw new Error('No hay página de Chrome');
  cdp = await conectar(pagina.webSocketDebuggerUrl);
  await cdp.enviar('Runtime.enable');
  await cdp.enviar('Page.enable');
  const url = 'file:///' + join(RAIZ, 'index.html').replace(/\\/g, '/');
  await cdp.enviar('Page.navigate', { url });
  await DORMIR(1500);

  for (const v of VISTAS) {
    await cdp.enviar('Emulation.setDeviceMetricsOverride', {
      width: v.width, height: v.height, deviceScaleFactor: 1, mobile: v.mobile
    });
    await cdp.enviar('Runtime.evaluate', { expression: `document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,document.body.scrollHeight)` });
    await DORMIR(900);
    await cdp.enviar('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await DORMIR(300);
    const estado = await cdp.enviar('Runtime.evaluate', {
      expression: `JSON.stringify((()=>{const imgs=[...document.images].map(i=>({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0,w:i.naturalWidth,h:i.naturalHeight}));const off=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>window.innerWidth+1&&getComputedStyle(e).position!=='fixed';}).map(e=>e.tagName.toLowerCase()+'.'+String(e.className||'').split(' ')[0]).slice(0,8);return {innerWidth:window.innerWidth,scrollWidth:document.documentElement.scrollWidth,imgs:imgs,off:off};})())`,
      returnByValue: true
    });
    const info = JSON.parse(estado.result.value);
    const faltan = info.imgs.filter((i) => !i.ok);
    console.log('viewport ' + v.id + ': ' + info.innerWidth + ' px, scrollWidth ' + info.scrollWidth);
    if (info.scrollWidth > info.innerWidth + 1) { fallos++; console.log('  FALLA desborde horizontal: ' + info.off.join(', ')); }
    if (faltan.length) { fallos++; console.log('  FALLA imágenes sin cargar: ' + faltan.map((i) => i.src).join(', ')); }
    if (!faltan.length) console.log('  imágenes cargadas: ' + info.imgs.length);
    const shot = await cdp.enviar('Page.captureScreenshot', { format: 'png' });
    const archivo = join(PRUEBAS, 'landing-' + v.id + '.png');
    writeFileSync(archivo, Buffer.from(shot.data, 'base64'));
    console.log('  ' + archivo);
    const alto = await cdp.enviar('Runtime.evaluate', { expression: 'document.body.scrollHeight', returnByValue: true });
    await cdp.enviar('Runtime.evaluate', {
      expression: `(()=>{const s=document.createElement('style');s.id='captura-larga';s.textContent='header.nav{position:static!important}.wa-flotante{display:none!important}';document.head.appendChild(s);})()`
    });
    await DORMIR(250);
    const completa = await cdp.enviar('Page.captureScreenshot', {
      format: 'png', clip: { x: 0, y: 0, width: v.width, height: alto.result.value, scale: 1 }, captureBeyondViewport: true
    });
    const archivoCompleto = join(PRUEBAS, 'landing-' + v.id + '-completa.png');
    writeFileSync(archivoCompleto, Buffer.from(completa.data, 'base64'));
    console.log('  ' + archivoCompleto + ' · ' + alto.result.value + ' px de alto');
    await cdp.enviar('Runtime.evaluate', { expression: `document.getElementById('captura-larga').remove()` });
  }
  if (cdp.errores.length) { fallos++; console.log('Errores de consola: ' + cdp.errores.join(' | ')); }
} finally {
  if (cdp) cdp.cerrar();
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}
process.exit(fallos ? 1 : 0);
