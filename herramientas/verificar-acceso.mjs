// Verificación real en Chrome del acceso local, los roles y el piso de
// tolerancia 0,09. Uso: node herramientas/verificar-acceso.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const CHROME = process.env.CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PUERTO = Number(process.env.REME_CDP_PUERTO || 9762);
const DORMIR = (ms) => new Promise((r) => setTimeout(r, ms));
const PERFIL = mkdtempSync(join(tmpdir(), 'reme-acceso-'));
const ADMIN = { nombre:'Administradora de Prueba', usuario:'admin@prueba.local', clave:'Prueba12345' };
let fallos = 0;

function comprobar(cond, mensaje) {
  if (!cond) {
    fallos += 1;
    console.log('  FALLA  ' + mensaje);
  } else {
    console.log('  OK     ' + mensaje);
  }
}

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--allow-file-access-from-files', '--window-size=1600,1000',
  '--remote-debugging-port=' + PUERTO, '--user-data-dir=' + PERFIL, 'about:blank'
], { stdio: 'ignore' });

async function esperarJson(url, intentos = 120) {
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
    ws.addEventListener('open', () => resolve({ enviar, cerrar: () => ws.close() }));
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
async function captura(cdp, nombre) {
  const shot = await cdp.enviar('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(RAIZ, 'pruebas', nombre), Buffer.from(shot.data, 'base64'));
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
  await cdp.enviar('Emulation.setDeviceMetricsOverride', { width:1600, height:1000, deviceScaleFactor:1, mobile:false });
  await cdp.enviar('Page.navigate', { url:'file:///' + join(RAIZ, 'reme.html').replace(/\\/g, '/') });
  await DORMIR(1800);

  comprobar(await evaluar(cdp, 'document.querySelector("#setup-nombre") !== null'), 'El primer uso muestra la creación de la cuenta administradora');
  comprobar(await evaluar(cdp, 'AJUSTE31.sesionActiva() === false'), 'Sin sesión el sistema está bloqueado');
  await captura(cdp, 'acceso-login.png');

  await evaluar(cdp, `(()=>{
    document.getElementById('setup-nombre').value = ${JSON.stringify(ADMIN.nombre)};
    document.getElementById('setup-usuario').value = ${JSON.stringify(ADMIN.usuario)};
    document.getElementById('setup-clave').value = ${JSON.stringify(ADMIN.clave)};
    document.getElementById('setup-clave2').value = ${JSON.stringify(ADMIN.clave)};
    document.querySelector('[data-accion="acceso-instalar"]').click();
    return true;
  })()`);
  await DORMIR(1800);
  comprobar(await evaluar(cdp, 'AJUSTE31.sesionActiva() === true && AJUSTE31.accesoActual().maestro === false'), 'La cuenta administradora se crea y abre sesión, sin master automático');
  comprobar(await evaluar(cdp, 'document.querySelector(\'main[data-tab="panel"]\') !== null'), 'Se muestra la aplicación al crear la cuenta');
  comprobar(await evaluar(cdp, 'document.querySelector(".acceso-cuenta") && document.querySelector(".acceso-cuenta").textContent.includes("Administradora de Prueba")'), 'El lateral muestra el usuario conectado');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="acceso"]\').click(); true');
  await DORMIR(500);
  comprobar(await evaluar(cdp, 'document.querySelector("#nu-usuario") !== null'), 'El administrador ve el formulario de usuarios');

  await evaluar(cdp, `(()=>{
    document.getElementById('nu-nombre').value = 'Consulta de Prueba';
    document.getElementById('nu-usuario').value = 'consulta@prueba.local';
    document.getElementById('nu-rol').value = 'lector';
    document.getElementById('nu-clave').value = 'Consulta1234';
    document.querySelector('[data-accion="acceso-crear"]').click();
    return true;
  })()`);
  await DORMIR(1600);
  comprobar(await evaluar(cdp, 'AJUSTE31.accesoListar().length === 2'), 'Se crea un segundo usuario desde la interfaz');
  await captura(cdp, 'acceso-usuarios.png');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="acceso-salir"]\').click(); true');
  await DORMIR(400);
  comprobar(await evaluar(cdp, 'document.querySelector("#login-usuario") !== null'), 'Al salir vuelve la pantalla de ingreso');

  await evaluar(cdp, `(()=>{
    document.getElementById('login-usuario').value = 'consulta@prueba.local';
    document.getElementById('login-clave').value = 'Consulta1234';
    document.querySelector('[data-accion="acceso-login"]').click();
    return true;
  })()`);
  await DORMIR(1500);
  comprobar(await evaluar(cdp, 'AJUSTE31.sesionActiva() === true && AJUSTE31.accesoActual().rol === "lector"'), 'El usuario de consulta puede ingresar');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="entidad"]\').click(); true');
  await DORMIR(400);
  comprobar(await evaluar(cdp, '!!document.querySelector(\'input[data-ruta="empresa.nombre"]\') && document.querySelector(\'input[data-ruta="empresa.nombre"]\').disabled === true'), 'El perfil de consulta tiene los campos deshabilitados');

  await evaluar(cdp, 'document.querySelector(\'[data-accion="acceso-salir"]\').click(); true');
  await DORMIR(400);
  await evaluar(cdp, `(()=>{
    document.getElementById('login-usuario').value = ${JSON.stringify(ADMIN.usuario)};
    document.getElementById('login-clave').value = ${JSON.stringify(ADMIN.clave)};
    document.querySelector('[data-accion="acceso-login"]').click();
    return true;
  })()`);
  await DORMIR(1500);
  await evaluar(cdp, 'document.querySelector(\'[data-accion="tab"][data-tab="entidad"]\').click(); true');
  await DORMIR(400);
  const tolerancia = await evaluar(cdp, 'document.querySelector(\'input[data-ruta="parametros.tolerancia"]\').value');
  comprobar(tolerancia === '0.09', 'La interfaz muestra la tolerancia de cuadre en 0,09 (valor ' + tolerancia + ')');
} catch (e) {
  fallos += 1;
  console.log('  FALLA  ' + (e && e.message ? e.message : e));
} finally {
  if (cdp) cdp.cerrar();
  chrome.kill();
  try { rmSync(PERFIL, { recursive: true, force: true }); } catch (e) {}
}

if (fallos) {
  console.log('\nResultado: ' + fallos + ' fallo(s) en la verificación de acceso.');
  process.exit(1);
}
console.log('\nResultado: verificación de acceso correcta.');
