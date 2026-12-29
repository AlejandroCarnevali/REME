// Regenera los PDF de ejemplo de REME con Chrome real y el caso demostración.
// Uso: node herramientas/generar-pdfs.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const SALIDA = join(RAIZ, 'salida');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9353);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-pdfs-'));

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--allow-file-access-from-files', '--window-size=1400,1000',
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
    ws.addEventListener('open', () => resolve({ enviar, cerrar }));
    ws.addEventListener('error', (e) => reject(new Error('WebSocket: ' + e.message)));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pendientes.has(msg.id)) {
        const { ok, fallo } = pendientes.get(msg.id);
        pendientes.delete(msg.id);
        if (msg.error) fallo(new Error(msg.error.message)); else ok(msg.result);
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

const PDFS = [
  { archivo: 'estados-reexpresados-2020.pdf', tab: 'ajuste' },
  { archivo: 'informe-2020.pdf', tab: 'notas' },
  { archivo: 'manual-uso.pdf', tab: 'manual' }
];

async function irATab(cdp, tab) {
  await cdp.enviar('Runtime.evaluate', {
    expression: `(()=>{const e=document.querySelector('[data-accion="tab"][data-tab="${tab}"]');if(!e)throw new Error('No existe la pestaña ${tab}');e.click();return true;})()`,
    returnByValue: true
  });
  await DORMIR(800);
}

let cdp = null;
try {
  await esperarJson('http://127.0.0.1:' + PUERTO + '/json/version');
  const destinos = await esperarJson('http://127.0.0.1:' + PUERTO + '/json');
  const pagina = destinos.find((d) => d.type === 'page');
  if (!pagina) throw new Error('No hay página de Chrome');
  cdp = await conectar(pagina.webSocketDebuggerUrl);
  await cdp.enviar('Runtime.enable');
  await cdp.enviar('Page.enable');
  await cdp.enviar('Page.navigate', { url: 'file:///' + join(RAIZ, 'reme.html').replace(/\\/g, '/') });
  await DORMIR(1800);
  const acceso = await cdp.enviar('Runtime.evaluate', {
    expression: `(()=>{const r=AJUSTE31.accesoInstalar({nombre:'Verificación automática',usuario:'verificacion@local',clave:'Verificacion123'}); if(r.ok) AJUSTE31.render(); return {ok:r.ok,error:r.error};})()`,
    returnByValue: true
  });
  if (!acceso.result.value.ok) throw new Error('No se pudo iniciar la verificación: ' + acceso.result.value.error);

  for (const p of PDFS) {
    await irATab(cdp, p.tab);
    const pdf = await cdp.enviar('Page.printToPDF', {
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: false
    });
    const ruta = join(SALIDA, p.archivo);
    writeFileSync(ruta, Buffer.from(pdf.data, 'base64'));
    const kb = (statSync(ruta).size / 1024).toFixed(0);
    console.log('  ' + p.archivo + ' · ' + kb + ' KB');
  }
} finally {
  if (cdp) cdp.cerrar();
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}
