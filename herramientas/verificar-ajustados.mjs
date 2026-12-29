// Verificación real en Chrome: carga el INPC oficial, importa la plantilla
// histórica (sin INPC) y descarga el libro de estados ajustados con el botón
// «Ajustados XLSX».
// Uso: node herramientas/verificar-ajustados.mjs <historico.xlsx> [carpeta-descarga]
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9353);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-ajustados-'));
const archivo = resolve(process.argv[2] || join(RAIZ, 'pruebas', 'historicos-4hojas-2022-2024.xlsx'));
const inpc = join(RAIZ, 'pruebas', '4_5_7.xls');
const descarga = resolve(process.argv[3] || join(RAIZ, 'pruebas', 'tmp-descarga-ajustados'));
mkdirSync(descarga, { recursive: true });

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
  await cdp.enviar('DOM.enable');
  await cdp.enviar('Emulation.setDeviceMetricsOverride', { width:1600, height:1200, deviceScaleFactor:1, mobile:false });
  await cdp.enviar('Page.navigate', { url:'file:///' + join(RAIZ, 'reme.html').replace(/\\/g, '/') });
  await DORMIR(1800);
  const acceso = await evaluar(cdp, `(()=>{const r=AJUSTE31.accesoInstalar({nombre:'Verificación automática',usuario:'verificacion@local',clave:'Verificacion123'}); if(r.ok) AJUSTE31.render(); return {ok:r.ok,error:r.error};})()`);
  if (!acceso.ok) throw new Error('No se pudo iniciar la verificación: ' + acceso.error);
  await evaluar(cdp, 'window.confirm = () => true; window.alert = () => {}; true');

  const inicial = await evaluar(cdp, 'AJUSTE31.getEstado().anios.join(",")');
  console.log('Ejercicios iniciales:', inicial);

  /* Cargar el INPC oficial en la entidad activa; después la plantilla
     histórica de cuatro hojas hereda esa serie al importarse. */
  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="indices"]\').click(); true');
  await DORMIR(500);
  const docInpc = await cdp.enviar('DOM.getDocument', { depth:-1 });
  const nodoInpc = await cdp.enviar('DOM.querySelector', { nodeId:docInpc.root.nodeId, selector:'#imp-archivo' });
  if (!nodoInpc.nodeId) throw new Error('No se encontró el input de carga del INPC.');
  await cdp.enviar('DOM.setFileInputFiles', { nodeId:nodoInpc.nodeId, files:[inpc] });
  await DORMIR(1200);
  let nInd = await evaluar(cdp, 'AJUSTE31.getEstado().indices.length');
  if (nInd !== 227){
    await evaluar(cdp, 'document.getElementById("imp-archivo").dispatchEvent(new Event("change",{bubbles:true})); true');
    await DORMIR(1200);
    nInd = await evaluar(cdp, 'AJUSTE31.getEstado().indices.length');
  }
  console.log('INPC oficial cargado:', nInd, 'meses');
  if (nInd !== 227) throw new Error('El INPC oficial no quedó cargado con 227 meses.');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="cartera"]\').click(); true');
  await DORMIR(500);
  const documento = await cdp.enviar('DOM.getDocument', { depth:-1 });
  const nodo = await cdp.enviar('DOM.querySelector', { nodeId:documento.root.nodeId, selector:'#inp-archivos' });
  if (!nodo.nodeId) throw new Error('No se encontró el input de carga masiva.');
  await cdp.enviar('DOM.setFileInputFiles', { nodeId:nodo.nodeId, files:[archivo] });
  await DORMIR(1200);
  let listo = await evaluar(cdp, '!!document.querySelector(\'[data-accion="carga-importar"]\')');
  if (!listo){
    await evaluar(cdp, 'document.getElementById("inp-archivos").dispatchEvent(new Event("change",{bubbles:true})); true');
    await DORMIR(1200);
  }
  listo = await evaluar(cdp, '!!document.querySelector(\'[data-accion="carga-importar"]\')');
  if (!listo) throw new Error('La carga no llegó a la vista previa con el botón de importar.');
  await evaluar(cdp, 'document.querySelector(\'[data-accion="carga-importar"]\').click(); true');
  await DORMIR(1500);
  const anios = await evaluar(cdp, 'AJUSTE31.getEstado().anios.join(",")');
  const indicesImportados = await evaluar(cdp, 'AJUSTE31.getEstado().indices.length');
  const copiados = await evaluar(cdp, '!!AJUSTE31.getEstado().indicesCopiados');
  console.log('Ejercicios tras la importación:', anios, '· índices:', indicesImportados, '· copiados:', copiados);
  if (anios !== '2022,2023,2024') throw new Error('La entidad importada no quedó con 2022,2023,2024.');
  if (indicesImportados !== 227) throw new Error('La plantilla histórica no heredó la serie oficial de 227 meses.');
  if (!copiados) throw new Error('La importación no marcó la serie oficial como copiada.');
  const conteoAlertas = await evaluar(cdp,
    '(()=>{const m=AJUSTE31.calcular(AJUSTE31.getEstado());return {err:m.alertas.filter(a=>a.nivel==="err").length,warn:m.alertas.filter(a=>a.nivel==="warn").length,info:m.alertas.filter(a=>a.nivel==="info").length};})()');
  console.log('Alertas del histórico:', JSON.stringify(conteoAlertas));
  if (conteoAlertas.err || conteoAlertas.warn) throw new Error('El histórico no debe tener errores ni advertencias.');
  if (conteoAlertas.info < 1) throw new Error('Debe conservar las notas informativas del histórico.');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="alertas"]\').click(); true');
  await DORMIR(700);
  const alertasShot = await cdp.enviar('Page.captureScreenshot', { format:'png' });
  writeFileSync(join(RAIZ, 'pruebas', 'alertas-historicas.png'), Buffer.from(alertasShot.data, 'base64'));
  console.log('Captura de alertas históricas:', join(RAIZ, 'pruebas', 'alertas-historicas.png'));

  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="panel"]\').click(); true');
  await DORMIR(500);
  let comportamiento = null;
  try {
    comportamiento = await cdp.enviar('Page.setDownloadBehavior', { behavior:'allow', downloadPath:descarga });
  } catch (e) {
    comportamiento = await cdp.enviar('Browser.setDownloadBehavior', { behavior:'allow', downloadPath:descarga, eventsEnabled:true });
  }
  void comportamiento;
  await evaluar(cdp, 'document.querySelector(\'[data-accion="exportar-ajustado"]\').click(); true');
  await DORMIR(2500);
  let archivos = [];
  for (let i = 0; i < 80; i++) {
    archivos = readdirSync(descarga).filter((f) => /\.xlsx$/i.test(f) && !/\.crdownload$/i.test(f));
    if (archivos.length) break;
    await DORMIR(250);
  }
  if (!archivos.length) throw new Error('No se descargó ningún XLSX ajustado.');
  const ruta = join(descarga, archivos[0]);
  const tam = statSync(ruta).size;
  console.log('Descargado:', ruta, '·', tam, 'bytes');
  if (tam < 10000) throw new Error('El XLSX descargado es demasiado pequeño.');
  const aviso = await evaluar(cdp, 'document.querySelector(".nota") ? document.querySelector(".nota").textContent : ""');
  console.log('Aviso:', aviso);
  const shot = await cdp.enviar('Page.captureScreenshot', { format:'png' });
  writeFileSync(join(RAIZ, 'pruebas', 'ajustados-exportados.png'), Buffer.from(shot.data, 'base64'));
  console.log('Captura:', join(RAIZ, 'pruebas', 'ajustados-exportados.png'));
} finally {
  if (cdp) cdp.enviar('Browser.close').catch(() => {});
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}
