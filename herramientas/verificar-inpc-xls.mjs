// Verificación real en Chrome: carga el .xls del BCV desde la interfaz.
// Uso: node herramientas/verificar-inpc-xls.mjs <archivo.xls> [captura.png]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9352);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-inpc-'));
const archivo = resolve(process.argv[2] || join(RAIZ, 'pruebas', '4_5_7.xls'));
const captura = process.argv[3] || join(RAIZ, 'pruebas', 'inpc-xls-cargado.png');

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--allow-file-access-from-files', '--window-size=1600,1200',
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
    ws.addEventListener('open', () => resolve({ enviar }));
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
  });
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
  await cdp.enviar('DOM.enable');
  await cdp.enviar('Emulation.setDeviceMetricsOverride', { width:1600, height:1200, deviceScaleFactor:1, mobile:false });
  await cdp.enviar('Page.navigate', { url:'file:///' + join(RAIZ, 'reme.html').replace(/\\/g, '/') });
  await DORMIR(1800);
  const acceso = await cdp.enviar('Runtime.evaluate', {
    expression: `(()=>{const r=AJUSTE31.accesoInstalar({nombre:'Verificación automática',usuario:'verificacion@local',clave:'Verificacion123'}); if(r.ok) AJUSTE31.render(); return {ok:r.ok,error:r.error};})()`,
    returnByValue: true
  });
  if (!acceso.result.value.ok) throw new Error('No se pudo iniciar la verificación: ' + acceso.result.value.error);

  const inicial = await cdp.enviar('Runtime.evaluate', { expression:'AJUSTE31.getEstado().indices.length', returnByValue:true });
  console.log('Índices iniciales:', inicial.result.value);
  await cdp.enviar('Runtime.evaluate', { expression:'document.querySelector(\'[data-accion="tab"][data-tab="indices"]\').click()' });
  await DORMIR(450);
  const panel = await cdp.enviar('Page.captureScreenshot', { format:'png' });
  writeFileSync(join(RAIZ, 'pruebas', 'inpc-importar-xls.png'), Buffer.from(panel.data, 'base64'));
  console.log('Captura de la tarjeta de archivo:', join(RAIZ, 'pruebas', 'inpc-importar-xls.png'));
  const documento = await cdp.enviar('DOM.getDocument', { depth:-1 });
  const nodo = await cdp.enviar('DOM.querySelector', { nodeId:documento.root.nodeId, selector:'#imp-archivo' });
  if (!nodo.nodeId) throw new Error('No se encontró el input de archivo del panel de importación.');
  await cdp.enviar('DOM.setFileInputFiles', { nodeId:nodo.nodeId, files:[archivo] });
  await DORMIR(900);
  const despues = await cdp.enviar('Runtime.evaluate', { expression:'AJUSTE31.getEstado().indices.length', returnByValue:true });
  if (despues.result.value === inicial.result.value){
    // Algunos navegadores no disparan change al fijar archivos por CDP.
    await cdp.enviar('Runtime.evaluate', { expression:'document.getElementById("imp-archivo").dispatchEvent(new Event("change",{bubbles:true}))' });
    await DORMIR(900);
  }
  const final = await cdp.enviar('Runtime.evaluate', {
    expression:'(()=>{const e=AJUSTE31.getEstado(); const m=AJUSTE31.calcular(e); return {n:e.indices.length, first:e.indices[0]&&e.indices[0].p, last:e.indices[e.indices.length-1]&&e.indices[e.indices.length-1].p, errores:m.alertas.filter(a=>a.nivel==="err").map(a=>a.codigo+":"+a.titulo), avisos:m.alertas.filter(a=>a.nivel==="warn").map(a=>a.codigo)};})()',
    returnByValue:true
  });
  console.log('Después de cargar:', JSON.stringify(final.result.value));
  const shot = await cdp.enviar('Page.captureScreenshot', { format:'png' });
  writeFileSync(captura, Buffer.from(shot.data, 'base64'));
  console.log('Captura:', captura);
  if (final.result.value.n !== 227) throw new Error('La serie no quedó con 227 meses.');
} finally {
  if (cdp) cdp.enviar('Browser.close').catch(() => {});
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}
