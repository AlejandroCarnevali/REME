// Regenera las capturas de REME en Chrome real (headless) con el caso demostración.
// Uso: node herramientas/capturar-reme.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const CAPTURAS = join(RAIZ, 'capturas');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9351);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-capturas-'));
const VIEWPORT = { width: 1600, height: 1200 };

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--allow-file-access-from-files', '--window-size=' + VIEWPORT.width + ',' + VIEWPORT.height,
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

const VISITAS = [
  ['panel.png', (cdp) => tab(cdp, 'panel')],
  ['archivo-local.png', (cdp) => tab(cdp, 'panel')],
  ['flujo-mapa.png', (cdp) => paso(cdp, 'resumen')],
  ['flujo-a1.png', (cdp) => paso(cdp, 'a1')],
  ['flujo-a2.png', (cdp) => paso(cdp, 'a2')],
  ['flujo-a3.png', (cdp) => paso(cdp, 'a3')],
  ['flujo-b1.png', (cdp) => paso(cdp, 'b1')],
  ['flujo-b2.png', (cdp) => paso(cdp, 'b2')],
  ['flujo-b3.png', (cdp) => paso(cdp, 'b3')],
  ['flujo-c1.png', (cdp) => paso(cdp, 'c1')],
  ['flujo-corr.png', (cdp) => paso(cdp, 'corr')],
  ['cartera.png', (cdp) => tab(cdp, 'cartera')],
  ['indices-bcv.png', (cdp) => tab(cdp, 'indices')],
  ['plan.png', (cdp) => tab(cdp, 'plan')],
  ['fichas.png', (cdp) => tab(cdp, 'fichas')],
  ['ajuste.png', (cdp) => tab(cdp, 'ajuste')],
  ['calculo-reme.png', async (cdp) => {
    await tab(cdp, 'fichas');
    await cdp.enviar('Runtime.evaluate', {
      expression: `(()=>{const h=Array.from(document.querySelectorAll('.card h3')).find(x=>x.textContent.includes('Ficha de cálculo')); if(h) h.scrollIntoView({block:'start'}); return true;})()`
    });
    await DORMIR(450);
  }],
  ['alertas.png', (cdp) => tab(cdp, 'alertas')],
  ['informe.png', (cdp) => tab(cdp, 'notas')],
  ['informe-calculo-reme.png', async (cdp) => {
    await tab(cdp, 'notas');
    await cdp.enviar('Runtime.evaluate', {
      expression: `(()=>{const h=Array.from(document.querySelectorAll('.titulo-nota')).find(x=>x.textContent.includes('Cálculo del REME')); if(h) h.scrollIntoView({block:'start'}); return true;})()`
    });
    await DORMIR(450);
  }],
  ['manual.png', (cdp) => tab(cdp, 'manual')],
  ['datos.png', (cdp) => tab(cdp, 'datos')]
];

function clic(cdp, selector) {
  return cdp.enviar('Runtime.evaluate', {
    expression: `(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw new Error('No existe ${selector.replace(/'/g, "\\'")}');e.click();return true;})()`,
    returnByValue: true
  });
}

async function tab(cdp, id) {
  await clic(cdp, '[data-accion="tab"][data-tab="' + id + '"]');
  await DORMIR(550);
}

async function paso(cdp, id) {
  await clic(cdp, '[data-accion="tab"][data-tab="flujo"]');
  await DORMIR(250);
  await clic(cdp, '[data-accion="flujo-paso"][data-paso="' + id + '"]');
  await DORMIR(650);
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
  await cdp.enviar('Emulation.setDeviceMetricsOverride', {
    width: VIEWPORT.width, height: VIEWPORT.height, deviceScaleFactor: 1, mobile: false
  });
  const url = 'file:///' + join(RAIZ, 'reme.html').replace(/\\/g, '/');
  await cdp.enviar('Page.navigate', { url });
  await DORMIR(1800);
  const acceso = await cdp.enviar('Runtime.evaluate', {
    expression: `(()=>{const r=AJUSTE31.accesoInstalar({nombre:'Verificación automática',usuario:'verificacion@local',clave:'Verificacion123'}); if(r.ok) AJUSTE31.render(); return {ok:r.ok,error:r.error};})()`,
    returnByValue: true
  });
  if (!acceso.result.value.ok) throw new Error('No se pudo iniciar la verificación: ' + acceso.result.value.error);

  for (const [archivo, ir] of VISITAS) {
    await cdp.enviar('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await ir(cdp);
    const shot = await cdp.enviar('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(CAPTURAS, archivo), Buffer.from(shot.data, 'base64'));
    console.log('  capturada ' + archivo + ' · ' + VIEWPORT.width + 'x' + VIEWPORT.height);
  }
} finally {
  if (cdp) cdp.cerrar();
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}
