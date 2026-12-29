// Verificación real en Chrome: descarga el informe en Word (.docx) y guarda
// una copia de ejemplo en salida/informe-2020.docx.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9377);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-word-'));
const DESCARGA = mkdtempSync(join(tmpdir(), 'reme-word-descarga-'));
mkdirSync(DESCARGA, { recursive: true });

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
async function evaluar(cdp, expression) {
  const r = await cdp.enviar('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('Evaluación fallida: ' + JSON.stringify(r.exceptionDetails));
  return r.result ? r.result.value : undefined;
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
  const acceso = await evaluar(cdp, `(()=>{const r=AJUSTE31.accesoInstalar({nombre:'Verificación automática',usuario:'verificacion@local',clave:'Verificacion123'}); if(r.ok) AJUSTE31.render(); return {ok:r.ok,error:r.error};})()`);
  if (!acceso.ok) throw new Error('No se pudo iniciar la verificación: ' + acceso.error);
  await evaluar(cdp, 'window.confirm = () => true; window.alert = () => {}; true');
  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="notas"]\').click(); true');
  await DORMIR(800);
  let comportamiento = null;
  try {
    comportamiento = await cdp.enviar('Page.setDownloadBehavior', { behavior:'allow', downloadPath:DESCARGA });
  } catch (e) {
    comportamiento = await cdp.enviar('Browser.setDownloadBehavior', { behavior:'allow', downloadPath:DESCARGA, eventsEnabled:true });
  }
  void comportamiento;
  const boton = await evaluar(cdp, 'document.querySelector(\'[data-accion="exportar-word"]\') ? true : false');
  if (!boton) throw new Error('No existe el botón Word en el informe.');
  await evaluar(cdp, 'document.querySelector(\'[data-accion="exportar-word"]\').click(); true');
  await DORMIR(2500);
  let archivos = [];
  for (let i = 0; i < 120; i++) {
    archivos = readdirSync(DESCARGA).filter((f) => /\.docx$/i.test(f) && !/\.crdownload$/i.test(f));
    if (archivos.length) break;
    await DORMIR(250);
  }
  if (!archivos.length) throw new Error('No se descargó ningún DOCX.');
  const ruta = join(DESCARGA, archivos[0]);
  const tam = statSync(ruta).size;
  console.log('Descargado:', archivos[0], '·', tam, 'bytes');
  if (tam < 20000) throw new Error('El DOCX descargado es demasiado pequeño.');
  const destructivo = join(RAIZ, 'salida', 'informe-2020.docx');
  copyFileSync(ruta, destructivo);
  console.log('Ejemplo guardado:', destructivo);
  const aviso = await evaluar(cdp, 'document.querySelector(".nota") ? document.querySelector(".nota").textContent : ""');
  console.log('Aviso:', aviso);
  const shot = await cdp.enviar('Page.captureScreenshot', { format:'png' });
  writeFileSync(join(RAIZ, 'pruebas', 'informe-word.png'), Buffer.from(shot.data, 'base64'));
  console.log('Captura:', join(RAIZ, 'pruebas', 'informe-word.png'));
} finally {
  if (cdp) cdp.enviar('Browser.close').catch(() => {});
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
  try { rmSync(DESCARGA, { recursive: true, force: true }); } catch (e) {}
}
