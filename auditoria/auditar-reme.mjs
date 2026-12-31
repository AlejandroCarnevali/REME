// Auditoría de REME · ajuste por inflación (Sección 31 NIIF para las PYMES).
// Extrae el <script> del archivo único, lo ejecuta en un contexto aislado con un
// DOM mínimo y comprueba: estructura, motor de cálculo, alertas, vistas, acciones,
// exportación XLSX (ZIP + CRC) y cuadre de los estados.
//
// Ejecutar:  node auditoria/auditar-reme.mjs

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { generateKeyPairSync, pbkdf2Sync, sign } from 'node:crypto';
import tasaBcvHandler from '../api/tasa-bcv.mjs';

const aqui = dirname(fileURLToPath(import.meta.url));
const RUTA = join(aqui, '..', 'reme.html');
const SALIDA = join(aqui, '..', 'salida');

const pruebas = [];
let fallos = 0;
let cola = Promise.resolve();

function prueba(nombre, fn) {
  const entrada = { nombre, ok: true };
  pruebas.push(entrada);
  const ejecutar = async () => {
    try { await fn(); } catch (err) { entrada.ok = false; entrada.error = err.message; fallos += 1; }
  };
  if (fn.constructor && fn.constructor.name === 'AsyncFunction') {
    cola = cola.then(ejecutar);
  } else {
    try { fn(); } catch (err) { entrada.ok = false; entrada.error = err.message; fallos += 1; }
  }
}
function afirmar(cond, mensaje) {
  if (!cond) throw new Error(mensaje);
}
function igual(actual, esperado, mensaje) {
  if (actual !== esperado) throw new Error(mensaje + ' — esperado ' + JSON.stringify(esperado) + ', obtenido ' + JSON.stringify(actual));
}
function igualNum(actual, esperado, mensaje, eps) {
  eps = eps === undefined ? 0.005 : eps;
  if (typeof actual !== 'number' || !isFinite(actual)) throw new Error(mensaje + ' — no es un número: ' + actual);
  if (Math.abs(actual - esperado) > eps) throw new Error(mensaje + ' — esperado ' + esperado + ', obtenido ' + actual);
}
function contiene(texto, aguja, mensaje) {
  if (String(texto).indexOf(aguja) < 0) throw new Error(mensaje + ' — no contiene «' + aguja + '»');
}
function noContiene(texto, aguja, mensaje) {
  if (String(texto).indexOf(aguja) >= 0) throw new Error(mensaje + ' — no debería contener «' + aguja + '»');
}

/* ------------------------------------------------------------- estructura */

const html = readFileSync(RUTA, 'utf8');

prueba('El archivo es un HTML completo', () => {
  afirmar(/^<!doctype html>/i.test(html.trim()), 'No empieza con <!doctype html>');
  afirmar(/<\/html>\s*$/.test(html.trim()), 'No cierra </html>');
  afirmar(html.length > 100000, 'El archivo es demasiado pequeño: ' + html.length);
});

prueba('Tiene un solo bloque de script y solo consulta los servicios propios de REME', () => {
  const bloques = html.match(/<script[\s\S]*?<\/script>/g) || [];
  igual(bloques.length, 1, 'Cantidad de bloques <script>');
  afirmar(bloques[0].indexOf('src=') < 0, 'El script carga un archivo externo');
  noContiene(html, '<link', 'No debe haber hojas de estilo externas');
  noContiene(html, 'XMLHttpRequest', 'No debe usar XMLHttpRequest');
  noContiene(html, 'import(', 'No debe usar import()');
  noContiene(html, '127.0.0.1', 'No debe apuntar a un servicio local');
  const urls = html.match(/https:\/\/[^\s"'<>]+/g) || [];
  const ajenas = urls.filter((u) => !u.startsWith('https://reme31.vercel.app/') && u !== 'https://reme31.vercel.app');
  igual(ajenas.length, 0, 'Solo los servicios propios de REME pueden salir del archivo: ' + ajenas.join(', '));
  contiene(html, 'https://reme31.vercel.app/api/tasa-bcv', 'Endpoint de tasa BCV');
  contiene(html, '/api/licencias', 'API de órdenes de licencia');
  contiene(html, 'fetch(url', 'Consulta de servicios de REME');
});

prueba('El servicio de tasa BCV consulta fuentes oficiales, cachea y responde con CORS', async () => {
  const original = globalThis.fetch;
  const llamadas = [];
  globalThis.fetch = async (url) => {
    llamadas.push(String(url));
    return { ok:true, json:async () => ({ promedio:36.5, fechaActualizacion:'2026-12-29T18:00:00-04:00' }) };
  };
  try {
    const cabeceras = {};
    let cuerpo = '';
    const res = {
      statusCode:0,
      setHeader(k, v){ cabeceras[String(k).toLowerCase()] = v; },
      end(x){ cuerpo = x ? String(x) : ''; }
    };
    await tasaBcvHandler({ method:'GET' }, res);
    igual(res.statusCode, 200, 'Debe responder 200');
    igual(cabeceras['access-control-allow-origin'], '*', 'CORS');
    const datos = JSON.parse(cuerpo);
    afirmar(datos.ok && datos.valor === 36.5, 'Debe devolver 36,5');
    afirmar(datos.fuente && datos.fecha, 'Debe informar fuente y fecha');
    afirmar(llamadas.some(u => u.indexOf('ve.dolarapi.com') >= 0), 'Debe consultar la fuente BCV');
  } finally {
    globalThis.fetch = original;
  }
});

prueba('Tiene metadatos, estilos y estilos de impresión', () => {
  contiene(html, '<meta charset="utf-8">', 'Charset');
  contiene(html, 'name="viewport"', 'Viewport');
  contiene(html, '<title>REME', 'Título de marca');
  contiene(html, '@media print', 'Estilos de impresión');
  contiene(html, 'Alejandro Carnevali', 'Crédito del autor');
  contiene(html, 'Sección 31', 'Referencia normativa');
});

const bloque = /<script>([\s\S]*?)<\/script>/.exec(html);
afirmar(bloque, 'No se encontró el bloque <script>');
let codigo = bloque[1];

// La auditoría usa un par de claves efímero: sustituye la clave pública de
// producción solo en el código que ejecuta el arnés. Así prueba la firma,
// las licencias y la credencial maestra sin incluir la clave privada real.
const parPrueba = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const clavePrivadaPrueba = parPrueba.privateKey;
const jwkPrueba = parPrueba.publicKey.export({ format: 'jwk' });
const publicaPrueba = Buffer.from(jwkPrueba.x, 'base64url').toString('hex') +
  Buffer.from(jwkPrueba.y, 'base64url').toString('hex');
const marcaPublica = /var LICENCIA_CLAVE_PUBLICA = '[0-9a-f]{128}';/;
afirmar(marcaPublica.test(codigo), 'No se encontró la clave pública de licencias en el código');
codigo = codigo.replace(marcaPublica, "var LICENCIA_CLAVE_PUBLICA = '" + publicaPrueba + "';");

function firmarPrueba(payload) {
  const bytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const firma = sign('sha256', bytes, { key: clavePrivadaPrueba, dsaEncoding: 'ieee-p1363' });
  return 'REME1.' + bytes.toString('hex') + '.' + firma.toString('hex');
}

/* ------------------------------------------------------------- contexto */

function crearElemento(tag, id) {
  return {
    id: id || '', tagName: (tag || 'DIV').toUpperCase(), innerHTML: '', textContent: '', value: '',
    files: [], style: {}, dataset: {}, children: [], checked: false,
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    appendChild(){}, remove(){}, click(){}, focus(){}, addEventListener(){},
    querySelector(){ return null; }, querySelectorAll(){ return []; }
  };
}

const registro = new Map();
const app = crearElemento('div', 'app');
registro.set('app', app);
const impTexto = crearElemento('textarea', 'imp-texto');
registro.set('imp-texto', impTexto);

const almacen = new Map();
const documentStub = {
  activeElement: null,
  getElementById(id) { return registro.get(id) || null; },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(t) { return crearElemento(t); },
  addEventListener(){},
  body: { appendChild(){} },
  documentElement: crearElemento('html')
};

const sandbox = {
  console, Math, Date, JSON, Number, String, Boolean, Array, Object, Map, Set,
  parseFloat, parseInt, isNaN, isFinite, Intl, RegExp, Error, TypeError,
  TextEncoder, TextDecoder,
  setTimeout: (f) => { try { f(); } catch (e) {} return 0; },
  clearTimeout: () => {},
  document: documentStub,
  localStorage: {
    getItem(k) { return almacen.has(k) ? almacen.get(k) : null; },
    setItem(k, v) { almacen.set(k, String(v)); },
    removeItem(k) { almacen.delete(k); }
  },
  location: { href: 'file:///reme.html', hash: '' },
  navigator: { userAgent: 'auditoria' },
  prompt: () => null,
  confirm: () => true,
  alert: () => {},
  Blob: (typeof Blob !== 'undefined' ? Blob : undefined),
  Response: (typeof Response !== 'undefined' ? Response : undefined),
  DecompressionStream: (typeof DecompressionStream !== 'undefined' ? DecompressionStream : undefined),
  URL: { createObjectURL: () => 'blob:e', revokeObjectURL: () => {} },
  FileReader: class FileReader { readAsText(){} }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;

prueba('El script arranca en un contexto aislado sin lanzar errores', () => {
  vm.createContext(sandbox);
  vm.runInContext(codigo, sandbox, { filename: 'reme.html' });
  afirmar(sandbox.AJUSTE31, 'No se expuso AJUSTE31');
});

const A = sandbox.AJUSTE31;
const E = A.estadoDemo();
const VISTAS = ['panel', 'flujo', 'cartera', 'entidad', 'indices', 'plan', 'fichas', 'ajuste', 'alertas', 'notas', 'manual', 'datos', 'acceso', 'licencias'];
const ADMIN_USUARIO = 'admin@auditoria.local';
const ADMIN_CLAVE = 'Auditoria123';

prueba('El arranque pinta la interfaz', () => {
  afirmar(app.innerHTML.length > 800, 'La interfaz quedó vacía');
  contiene(app.innerHTML, 'REME', 'Cabecera');
  contiene(app.innerHTML, 'Ajuste por inflación', 'Subtítulo');
  contiene(app.innerHTML, 'Sección 31', 'Norma');
});

prueba('Sin sesión se muestra el ingreso y no los datos del sistema', () => {
  contiene(app.innerHTML, 'Cree la cuenta administradora', 'Pantalla de primer uso');
  noContiene(app.innerHTML, 'Cartera de entidades', 'No debe exponer la aplicación');
  igual(A.sesionActiva(), false, 'No debe haber sesión');
});

prueba('El primer acceso crea una cuenta administradora, no un master automático', () => {
  const r = A.accesoInstalar({ nombre: 'Administrador de Auditoría', usuario: ADMIN_USUARIO, clave: ADMIN_CLAVE });
  afirmar(r.ok, 'No se pudo crear la cuenta administradora: ' + r.error);
  igual(A.sesionActiva(), true, 'La sesión debe quedar abierta');
  igual(A.accesoActual().maestro, false, 'El primer usuario no debe ser master automático');
  igual(A.accesoActual().rol, 'admin', 'Debe ser administrador');
  igual(A.accesoPuede('usuarios'), true, 'Debe poder administrar usuarios');
  const limpia = A.getCartera();
  igual(limpia.entidades.length, 1, 'El primer usuario debe tener una sola entidad');
  igual(limpia.entidades[0].estado.empresa.nombre, '', 'La cartera del primer usuario debe estar limpia');
  A.setCartera({v:2, activa:'e1', entidades:[{id:'e1', estado:A.estadoDemo()}], bcv:{}});
  A.render();
  contiene(app.innerHTML, 'Acceso y usuarios', 'Debe mostrar el menú de acceso');
});

prueba('Sin licencia se puede ver el ajuste pero no descargar ni imprimir', () => {
  contiene(A.generate('notas'), 'ESTADOS DE SITUACIÓN FINANCIERA', 'El informe debe verse sin licencia');
  noContiene(A.generate('notas'), 'Licencia requerida', 'La vista no debe quedar bloqueada');
  igual(A.licenciaVistaPermitida('notas'), true, 'Ver el resultado no requiere licencia');
  igual(A.licenciaAccionPermitida('imprimir'), false, 'La impresión debe estar bloqueada');
  igual(A.licenciaAccionPermitida('exportar-xlsx'), false, 'La exportación debe estar bloqueada');
  igual(A.licenciaAccionPermitida('exportar-word'), false, 'El Word debe estar bloqueado');
  igual(A.licenciaAccionPermitida('plantilla-descargar'), true, 'La plantilla debe descargarse gratis');
  contiene(A.generate('entidad'), 'Tolerancia de cuadre', 'La carga de datos debe seguir disponible');
});

prueba('Una licencia firmada habilita la descarga del ejercicio por RIF y año', () => {
  const est = A.getEstado();
  const rif = est.empresa.rif;
  const anio = est.anios[est.anios.length - 1];
  const licencia = firmarPrueba({ v:1, tipo:'LICENCIA', rif, anio, montoUSD:40, tasaBCV:36.5,
    bolivares:1460, titular:'Auditoría', emitida:'2026-12-29', id:'lic-test' });
  const r = A.licenciaActivar(licencia);
  afirmar(r.ok, 'No se pudo activar la licencia: ' + r.error);
  afirmar(A.licenciaEstado().activa, 'La licencia activa debe reconocerse');
  contiene(A.generate('notas'), 'ESTADOS DE SITUACIÓN FINANCIERA', 'El informe debe verse');
  igual(A.licenciaAccionPermitida('imprimir'), true, 'La impresión debe quedar habilitada');
  igual(A.licenciaAccionPermitida('exportar-xlsx'), true, 'La exportación debe quedar habilitada');
  const alterada = licencia.slice(0, -2) + (licencia.slice(-2) === '00' ? 'ff' : '00');
  afirmar(!A.licenciaActivar(alterada).ok, 'Una licencia alterada debe rechazarse');
});

prueba('Una suscripción de 3 períodos queda atada al RIF y a esos años', () => {
  const est = A.getEstado();
  const rif = est.empresa.rif;
  const anios = est.anios.slice(-3);
  const sub = firmarPrueba({ v:1, tipo:'SUSCRIPCION', rif, anios, anio:anios[2], montoUSD:90,
    tasaBCV:36.5, bolivares:3285, titular:'Auditoría suscripción', emitida:'2026-12-30', id:'sub-test' });
  const r = A.licenciaActivar(sub);
  afirmar(r.ok, 'No se pudo activar la suscripción: ' + r.error);
  const activa = A.licenciaEstado().activa;
  igual(activa.tipo, 'SUSCRIPCION', 'Debe quedar activa la suscripción');
  igual(activa.anios.join(','), anios.join(','), 'Años de la suscripción');
  const h = A.generate('licencias');
  contiene(h, 'Suscripción 3 períodos', 'La interfaz debe mostrar la suscripción');
  contiene(h, anios.join(', '), 'La interfaz debe listar los tres años');
  const fuera = JSON.parse(JSON.stringify(est));
  fuera.anios = [anios[0] + 1, anios[1] + 1, anios[2] + 1];
  fuera.empresa.cierre = (anios[2] + 1) + '-12-31';
  igual(A.licencias.activaEntidad(fuera), null, 'No debe habilitar un ejercicio fuera de los 3 años');
  const otraEmpresa = JSON.parse(JSON.stringify(est));
  otraEmpresa.empresa.rif = 'J-99999999-9';
  igual(A.licencias.activaEntidad(otraEmpresa), null, 'No debe habilitar otra empresa');
  const mal = firmarPrueba({ v:1, tipo:'SUSCRIPCION', rif, anios:[anios[0], anios[1], anios[2] + 1],
    montoUSD:90, emitida:'2026-12-30', id:'sub-mal' });
  afirmar(!A.licenciaActivar(mal).ok, 'La suscripción con años no consecutivos debe rechazarse');
});

prueba('La credencial maestra firmada convierte la cuenta en master', () => {
  const credencial = firmarPrueba({ v:1, tipo:'MAESTRO', titular:'Alejandro Carnevali',
    emitida:'2026-12-29', id:'master-test' });
  const r = A.maestroActivar(credencial);
  afirmar(r.ok, 'No se pudo activar la credencial maestra: ' + r.error);
  igual(A.accesoActual().maestro, true, 'La cuenta debe ser master');
  igual(A.licenciaEsMaster(), true, 'El master firmado debe quedar exento');
  igual(A.licenciaVistaPermitida('notas'), true, 'El master debe ver cualquier ejercicio');
});

prueba('La tasa BCV se guarda y alimenta el precio de la licencia', () => {
  const r = A.tasaBcv.establecer('36,50');
  afirmar(r.ok, 'No se pudo guardar la tasa: ' + r.error);
  igualNum(A.tasaBcv.leer().valor, 36.5, 'Tasa guardada');
  igualNum(A.tasaBcv.precioBs(40), 1460, 'USD 40 a 36,50');
  const h = A.generate('licencias');
  contiene(h, 'Tasa BCV del día', 'Debe mostrarse la tarjeta de tasa');
  contiene(h, '1.460,00', 'Debe mostrar el precio en bolívares');
});

prueba('Las contraseñas se guardan con PBKDF2-HMAC-SHA256 y no en texto plano', () => {
  const raw = almacen.get('ajuste31.acceso.v1');
  afirmar(raw, 'No se guardó el registro de acceso');
  noContiene(raw, ADMIN_CLAVE, 'La contraseña no debe quedar en texto plano');
  const datos = JSON.parse(raw);
  const u = datos.usuarios.filter(x => x.usuario === ADMIN_USUARIO)[0];
  afirmar(u, 'No se encontró la cuenta principal guardada');
  const partes = u.clave.split('$');
  igual(partes[0], 'pbkdf2', 'Algoritmo');
  igual(Number(partes[1]), 12000, 'Iteraciones');
  const esperado = pbkdf2Sync(ADMIN_CLAVE, Buffer.from(partes[2], 'hex'), Number(partes[1]), 32, 'sha256').toString('hex');
  igual(partes[3], esperado, 'Hash PBKDF2 verificable con Node');
});

prueba('PBKDF2 coincide con el vector estándar de PBKDF2-HMAC-SHA256', () => {
  igual(A.accesoHash('password', '73616c74', 1), 'pbkdf2$1$73616c74$120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b', 'Vector PBKDF2');
  igual(A.accesoHash('password', '73616c74', 2), 'pbkdf2$2$73616c74$ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43', 'Vector PBKDF2 con 2 iteraciones');
});

prueba('El acceso rechaza la clave incorrecta y acepta la correcta', () => {
  A.accesoSalir();
  afirmar(!A.sesionActiva(), 'No debe quedar sesión');
  contiene(A.generate('panel'), 'Ingrese a REME', 'Debe pedir ingreso');
  const malo = A.accesoLogin(ADMIN_USUARIO, 'ClaveEquivocada9');
  afirmar(!malo.ok, 'Debe rechazar la clave incorrecta');
  afirmar(!A.sesionActiva(), 'No debe abrir sesión');
  const bueno = A.accesoLogin(ADMIN_USUARIO, ADMIN_CLAVE);
  afirmar(bueno.ok, 'Debe aceptar la clave correcta: ' + bueno.error);
  igual(A.sesionActiva(), true, 'Debe abrir sesión');
});

prueba('Se crean usuarios con roles distintos y sin duplicados', () => {
  const contador = A.accesoCrear({ nombre: 'Contador de Auditoría', usuario: 'contador@auditoria.local', rol: 'contador', clave: 'Contador123' });
  const lector = A.accesoCrear({ nombre: 'Consulta de Auditoría', usuario: 'lector@auditoria.local', rol: 'lector', clave: 'Lector1234' });
  afirmar(contador.ok, 'Contador: ' + contador.error);
  afirmar(lector.ok, 'Lector: ' + lector.error);
  const repetido = A.accesoCrear({ nombre: 'Otro', usuario: 'CONTADOR@auditoria.local', rol: 'lector', clave: 'Otra12345' });
  afirmar(!repetido.ok, 'Debe rechazar el usuario duplicado');
  const debil = A.accesoCrear({ nombre: 'Débil', usuario: 'debil@auditoria.local', rol: 'lector', clave: 'corta' });
  afirmar(!debil.ok, 'Debe rechazar una contraseña débil');
  igual(A.accesoListar().length, 3, 'Tres usuarios registrados');
  afirmar(A.accesoListar().every(u => !('clave' in u) && !('sal' in u)), 'No debe exponer hashes ni sales');
});

prueba('Los usuarios nuevos no heredan la cartera, licencias ni pedidos del administrador', () => {
  A.accesoSalir();
  const ingreso = A.accesoLogin('contador@auditoria.local', 'Contador123');
  afirmar(ingreso.ok, 'No se pudo entrar como contador: ' + ingreso.error);
  const c = A.getCartera();
  igual(c.entidades.length, 1, 'Una entidad inicial');
  igual(c.entidades[0].estado.empresa.nombre, '', 'La cartera del contador debe estar limpia');
  noContiene(JSON.stringify(c), 'Comercializadora Andina', 'No debe heredar la cartera del administrador');
  igual(A.licenciaEstado().licencias.length, 0, 'No debe heredar licencias');
  igual(A.licenciaEsMaster(), false, 'No debe heredar el master');
  afirmar(A.ordenes && A.ordenes.activo() === null, 'No debe heredar un pedido activo');
  A.accesoSalir();
  const admin = A.accesoLogin(ADMIN_USUARIO, ADMIN_CLAVE);
  afirmar(admin.ok, 'No se pudo volver al administrador: ' + admin.error);
  contiene(JSON.stringify(A.getCartera()), 'Comercializadora Andina', 'La cartera del administrador debe conservarse');
  afirmar(A.licenciaEsMaster(), 'El master del administrador debe conservarse');
});

prueba('El registro público crea una cuenta Contador y no la convierte en master', () => {
  A.accesoSalir();
  const correoMalo = A.acceso.registrar({ nombre:'Cliente', apellidos:'Prueba', usuario:'cliente.local',
    clave:'Cliente123', clave2:'Cliente123' });
  afirmar(!correoMalo.ok, 'Debe rechazar un correo inválido');
  const sinApellidos = A.acceso.registrar({ nombre:'Cliente', apellidos:'', usuario:'cliente@auditoria.local',
    clave:'Cliente123', clave2:'Cliente123' });
  afirmar(!sinApellidos.ok, 'Debe exigir apellidos');
  const r = A.acceso.registrar({ nombre:'Cliente', apellidos:'Prueba', usuario:'cliente@auditoria.local',
    clave:'Cliente123', clave2:'Cliente123' });
  afirmar(r.ok, 'No se pudo registrar el cliente: ' + r.error);
  igual(A.sesionActiva(), true, 'El registro debe iniciar sesión');
  igual(A.accesoActual().rol, 'contador', 'Rol del cliente');
  igual(A.accesoActual().apellidos, 'Prueba', 'Apellidos guardados');
  igual(A.accesoActual().maestro, false, 'El registro no puede ser master');
  igual(A.accesoPuede('usuarios'), false, 'El registro no administra usuarios');
  const propia = A.getCartera();
  igual(propia.entidades.length, 1, 'Una entidad inicial para el registro');
  igual(propia.entidades[0].estado.empresa.nombre, '', 'La cartera del registro debe estar limpia');
  noContiene(JSON.stringify(propia), 'Comercializadora Andina', 'El registro no debe ver empresas del administrador');
  igual(A.licenciaEstado().licencias.length, 0, 'El registro no debe heredar licencias');
  afirmar(A.ordenes && A.ordenes.activo() === null, 'El registro no debe heredar pedidos');
  A.accesoSalir();
  const admin = A.accesoLogin(ADMIN_USUARIO, ADMIN_CLAVE);
  afirmar(admin.ok, 'No se pudo volver a la cuenta administradora: ' + admin.error);
  contiene(JSON.stringify(A.getCartera()), 'Comercializadora Andina', 'La cartera del administrador debe conservarse');
});

prueba('El perfil de consulta no puede editar ni administrar usuarios', () => {
  A.accesoSalir();
  const ingreso = A.accesoLogin('lector@auditoria.local', 'Lector1234');
  afirmar(ingreso.ok, 'Ingreso de consulta: ' + ingreso.error);
  igual(A.accesoPuede('editar'), false, 'Consulta no edita');
  igual(A.accesoPuede('usuarios'), false, 'Consulta no administra usuarios');
  const antes = JSON.stringify(A.getEstado());
  A.campo(fakeEl({ 'data-campo': 'texto', 'data-ruta': 'empresa.nombre' }, 'Cambio no permitido'));
  igual(JSON.stringify(A.getEstado()), antes, 'Un cambio de campo debe quedar bloqueado');
  A.accion('reset-demo', fakeEl({}));
  igual(JSON.stringify(A.getEstado()), antes, 'Una acción de edición debe quedar bloqueada');
  A.accesoSalir();
  const admin = A.accesoLogin(ADMIN_USUARIO, ADMIN_CLAVE);
  afirmar(admin.ok, 'Debe volver a entrar el administrador: ' + admin.error);
});

prueba('La cuenta principal no se desactiva, no cambia de rol y no pierde su clave', () => {
  const yo = A.accesoActual();
  afirmar(yo.maestro, 'La sesión debe ser la cuenta principal');
  afirmar(!A.accesoActualizar(yo.id, { activo: false }).ok, 'No debe desactivarse la cuenta principal');
  afirmar(!A.accesoActualizar(yo.id, { rol: 'lector' }).ok, 'No debe cambiar el rol de la cuenta principal');
  afirmar(!A.accesoRestablecerClave(yo.id, 'OtraClave123').ok, 'No debe restablecerse la clave de la cuenta principal');
  igual(A.accesoActual().rol, 'admin', 'Debe seguir administrador');
});

prueba('La sesión de la cuenta principal es persistente y no caduca', () => {
  const raw = almacen.get('ajuste31.sesion.maestra.v1');
  afirmar(raw, 'La sesión maestra debe guardarse en localStorage');
  const s = JSON.parse(raw);
  igual(s.maestra, true, 'La sesión debe marcarse como maestra');
  igual(Number(s.expira), 0, 'La sesión maestra no debe caducar');
  A.acceso.iniciar();
  A.licenciaIniciar();
  igual(A.sesionActiva(), true, 'Debe restaurarse la sesión maestra');
  igual(A.accesoActual().maestro, true, 'Debe seguir siendo la cuenta principal');
});

prueba('La tolerancia de cuadre tiene piso 0,09', () => {
  const e2 = A.normalizarEstado({ parametros: { tolerancia: 0.01 } });
  igualNum(e2.parametros.tolerancia, 0.09, 'Tolerancia mínima');
  igualNum(A.calcular(e2).tol, 0.09, 'Tolerancia aplicada al cálculo');
  contiene(A.generate('entidad'), 'Mínimo 0,09', 'La interfaz debe explicar el mínimo');
});

prueba('Un descuadre de 0,08 se tolera y uno de 0,10 alerta', () => {
  let e2 = A.estadoDemo();
  const caja = e2.cuentas.filter(c => c.codigo === '1101')[0];
  caja.saldos[2020] = caja.saldos[2020] + 0.08;
  let r = A.calcular(e2);
  afirmar(!r.alertas.some(a => a.codigo === 'ESF_DESCUADRE'), '0,08 debe quedar dentro de la tolerancia');
  caja.saldos[2020] = caja.saldos[2020] + 0.02;
  r = A.calcular(e2);
  afirmar(r.alertas.some(a => a.codigo === 'ESF_DESCUADRE'), '0,10 debe emitir ESF_DESCUADRE');
});

prueba('La tolerancia de 0,09 acepta una diferencia de 0,02 en el EFE y rechaza 0,10', () => {
  igual(A.dentroDeTolerancia(0.02, 0.09), true, '0,02 debe quedar dentro de la tolerancia');
  igual(A.dentroDeTolerancia(-0.02, 0.09), true, 'El signo no altera la tolerancia');
  igual(A.dentroDeTolerancia(0.09, 0.09), true, 'El límite exacto de 0,09 se acepta');
  igual(A.dentroDeTolerancia(0.10, 0.09), false, '0,10 debe quedar fuera de la tolerancia');
});

prueba('El lateral del menú tiene relieve 4D', () => {
  contiene(html, '--lateral-4d-fondo', 'Fondo 4D del lateral');
  contiene(html, '--placa-4d-sombra-activa', 'Sombra activa de las placas');
  contiene(html, 'box-shadow:var(--lateral-4d-sombra)', 'Sombra apilada del lateral');
  contiene(html, '.lateral::before', 'Bisel interior');
  contiene(html, 'border-radius:0 20px 20px 0', 'Borde redondeado del lateral');
  contiene(html, '.lateral .nav button[aria-current="true"]', 'Estado activo del menú');
  contiene(html, '@media (prefers-reduced-motion:reduce)', 'Movimiento reducido');
  noContiene(html, 'text-shadow', 'Sin sombra en el texto del menú');
});

/* ------------------------------------------------------- utilidades */

prueba('Redondeo a dos decimales con signo', () => {
  igualNum(A.red(1.2345, 2), 1.23, 'red 1,2345');
  igualNum(A.red(-1.235, 2), -1.24, 'red -1,235');
  igualNum(A.red(0, 2), 0, 'red 0');
  igualNum(A.red(1234.5678, 2), 1234.57, 'red 1234,5678');
});

prueba('Lectura de números en formato local e internacional', () => {
  igualNum(A.parsearNumero('1.234,56'), 1234.56, 'formato es-VE');
  igualNum(A.parsearNumero('1234.56'), 1234.56, 'formato internacional');
  igualNum(A.parsearNumero('1,234.56'), 1234.56, 'formato en-US');
  igualNum(A.parsearNumero('1.234'), 1234, 'miles con punto');
  igualNum(A.parsearNumero('-987,65'), -987.65, 'negativo');
  afirmar(isNaN(A.parsearNumero('')), 'Vacío debe ser NaN');
  afirmar(isNaN(A.parsearNumero('abc')), 'Texto debe ser NaN');
});

prueba('Formato de presentación', () => {
  igual(A.fmt(1234.5), '1.234,50', 'fmt');
  igual(A.fmt(0), '0,00', 'fmt cero');
  igual(A.pct(0.1154), '11,54 %', 'pct');
});

prueba('Validación de fechas', () => {
  igual(A.esFecha('2020-02-29'), true, 'bisiesto válido');
  igual(A.esFecha('2019-02-29'), false, 'bisiesto inválido');
  igual(A.esFecha('2020-13-01'), false, 'mes inválido');
  igual(A.esFecha('2020-1-1'), false, 'formato incompleto');
});

/* ------------------------------------------------------- índices */

prueba('Cálculo de factores de índice', () => {
  const mapa = A.mapaIndices([{ p: '2019-12', v: 100 }, { p: '2020-01', v: 100 }, { p: '2020-06', v: 150 }, { p: '2020-12', v: 200 }]);
  igualNum(A.factorEntre(mapa, '2020-12-31', '2020-01-15'), 2, 'factor de origen');
  igualNum(A.factorEntre(mapa, '2020-12-31', '2020-06-01'), 200 / 150, 'factor de origen intermedio');
  const prom = A.promedioDeAnio(mapa, 2020);
  igualNum(prom, 150, 'promedio anual');
  igualNum(A.factorPromedioAnio(mapa, '2020-12-31', 2020), 200 / 150, 'factor promedio');
  igualNum(A.inflacionAnual(mapa, 2020), 200 / 100 - 1, 'inflación anual');
});

prueba('Cobertura de la serie de índices', () => {
  const mapa = A.mapaIndices([{ p: '2020-01', v: 100 }, { p: '2020-12', v: 200 }]);
  const cob = A.coberturaIndices(mapa, [2020, 2021]);
  igual(cob.faltantes.length, 1, 'un año sin datos');
  igual(cob.faltantes[0], 2021, 'año faltante');
  igual(cob.incompletos.length, 1, 'un año incompleto');
  igual(cob.incompletos[0].meses, 2, 'meses presentes');
});

/* --------------------------------------------------- modelo del bosquejo */

const m = A.calcular(E);

prueba('El modelo del bosquejo se calcula sin alertas', () => {
  igual(m.alertas.length, 0, 'alertas: ' + m.alertas.map(a => a.codigo).join(','));
  igual(m.ok, true, 'ok');
});

prueba('Los ejercicios y el cierre son los del bosquejo', () => {
  igual(m.anios.join(','), '2017,2018,2019,2020', 'años');
  igual(m.cierre, '2020-12-31', 'cierre');
  igualNum(m.indiceCierre, 1254.1351, 'índice de cierre', 0.0001);
});

prueba('El estado de situación financiera histórico cuadra con el libro', () => {
  const esperado = { 2017: 37903.12, 2018: 51962.19, 2019: 75639.86, 2020: 107984.63 };
  for (const y of m.anios) {
    igualNum(m.esf.porAnio[y].totalActivoHist, esperado[y], 'activo histórico ' + y);
    igualNum(m.esf.porAnio[y].ecuacionHist, 0, 'ecuación histórica ' + y);
  }
});

prueba('El pasivo y el patrimonio históricos cuadran con el libro', () => {
  igualNum(m.esf.porAnio[2020].totalPasivoHist, 7144, 'pasivo 2020');
  igualNum(m.esf.porAnio[2020].totalPatrimonioHist, 100840.63, 'patrimonio 2020');
  igualNum(m.re[2020].hist, 75240.63, 'utilidades acumuladas 2020');
  igualNum(m.re[2017].hist, 18719.12, 'utilidades acumuladas 2017');
});

prueba('El estado de resultados histórico coincide con el libro', () => {
  igualNum(m.er.porAnio[2017].hist.ejercicio, 18719.12, 'resultado 2017');
  igualNum(m.er.porAnio[2018].hist.ejercicio, 13059.07, 'resultado 2018');
  igualNum(m.er.porAnio[2019].hist.ejercicio, 17700.67, 'resultado 2019');
  igualNum(m.er.porAnio[2020].hist.ejercicio, 25761.77, 'resultado 2020');
  igualNum(m.er.porAnio[2017].hist.bruto, 21321.35, 'utilidad bruta 2017');
  igualNum(m.er.porAnio[2020].sub.costo.hist, 73992.03, 'costo de ventas 2020');
});

prueba('La depreciación histórica suma las fichas de PPE', () => {
  igualNum(m.ppe.porAnio[2017].depEjercicio, 248.88, 'depreciación 2017');
  igualNum(m.ppe.porAnio[2018].depEjercicio, 394.93, 'depreciación 2018');
  igualNum(m.ppe.porAnio[2019].depEjercicio, 414.93, 'depreciación 2019');
  igualNum(m.ppe.porAnio[2020].depEjercicio, 900.23, 'depreciación 2020');
  igualNum(m.ppe.porAnio[2020].neto, 39976.03, 'PPE neto 2020');
  igualNum(m.ppe.porAnio[2020].dep, 1958.97, 'depreciación acumulada 2020');
});

prueba('La ecuación patrimonial se mantiene después de la reexpresión', () => {
  for (const y of m.anios) {
    igualNum(m.esf.porAnio[y].ecuacionAjust, 0, 'ecuación reexpresada ' + y);
    igualNum(m.esf.porAnio[y].totalActivoAjust, m.esf.porAnio[y].totalPPAjust, 'activo = pasivo + patrimonio ' + y);
  }
});

prueba('El activo y el patrimonio reexpresados son coherentes', () => {
  igualNum(m.resumen.totalActivoAjust, 212638.19, 'activo reexpresado 2020');
  igualNum(m.resumen.totalPatrimonioAjust, 205494.19, 'patrimonio reexpresado 2020');
  igualNum(m.resumen.ajusteActivo, 104653.56, 'ajuste del activo');
  igualNum(m.reme.porAnio[2020].aplicado, -34340.02, 'REME 2020');
  igualNum(m.resumen.remeAcumulado, m.anios.reduce((s, y) => s + m.reme.porAnio[y].aplicado, 0), 'REME acumulado');
});

prueba('El capital se reexpresa desde la fecha de cada aporte', () => {
  const idx = (p) => E.indices.filter(x => x.p === p)[0].v;
  const esperado = 14200 * (idx('2020-12') / idx('2017-05')) + 4300 * (idx('2020-12') / idx('2019-07')) + 6500 * (idx('2020-12') / idx('2020-02'));
  igualNum(m.patrimonio.tipos.CAPITAL.porAnio[2020].ajust, esperado, 'capital reexpresado 2020', 0.02);
  igualNum(m.patrimonio.tipos.CAPITAL.porAnio[2018].hist, 14200, 'capital histórico 2018');
  igualNum(m.patrimonio.tipos.RESERVA.porAnio[2020].hist, 600, 'reserva acumulada 2020');
});

prueba('Los resultados se reexpresan con el factor de cierre a promedio', () => {
  const y = 2020;
  const f = m.factores.prom[y];
  const er = m.er.porAnio[y];
  igualNum(er.sub.ingresos.ajust, 109566.23 * f, 'ingresos reexpresados', 0.05);
  igualNum(er.lineas.filter(l => l.cuenta.codigo === '6101')[0].ajust, 4698 * f, 'gasto de distribución', 0.02);
  const dep = er.lineas.filter(l => l.rol === 'GASTO' && l.cuenta.derivada === 'DEPRECIACION')[0];
  afirmar(dep.factor > f * 2, 'La depreciación debe usar el factor de origen del activo, no el promedio');
});

prueba('El resultado reexpresado del ejercicio se explica con el REME', () => {
  const y = 2020;
  const er = m.er.porAnio[y];
  igualNum(er.ajust.ejercicio, er.ajust.sinReme + er.reme - er.sub.reserva.ajust, 'resultado = antes del REME + REME − reserva', 0.02);
  igualNum(m.re[y].ajust, m.re[m.anios[m.anios.indexOf(y) - 1]].ajust + er.ajust.ejercicio + 0 - 0, 'acumulación de resultados', 0.02);
});

prueba('Las cifras comparativas se reexpresan a la unidad de cierre', () => {
  igualNum(m.esf.porAnio[2019].totalActivoAjust, 212831.40, 'activo 2019 reexpresado');
  igualNum(m.esf.porAnio[2018].totalActivoAjust, 221529.68, 'activo 2018 reexpresado');
  afirmar(m.esf.porAnio[2019].totalActivoAjust > m.esf.porAnio[2019].totalActivoHist * 2, 'El activo comparativo debe crecer con la reexpresión');
});

prueba('El estado de movimientos del patrimonio cierra en el total del ESF', () => {
  const emp = m.esf.emp[2020];
  igualNum(emp.total.final, m.esf.porAnio[2020].totalPatrimonioAjust, 'cierre del EMP');
  igualNum(emp.total.inicial, m.esf.porAnio[2019].totalPatrimonioAjust, 'apertura del EMP');
  igualNum(emp.total.final - emp.total.inicial, emp.total.aportes + emp.total.otros + emp.total.resultado, 'variaciones del EMP', 0.02);
});

prueba('El REME analítico se calcula y queda como referencia', () => {
  const r = m.reme.porAnio[2020];
  afirmar(isFinite(r.analitico), 'REME analítico no es número');
  afirmar(Math.abs(r.analitico) > 0, 'REME analítico no debería ser cero');
  igualNum(r.diferencia, r.saldo - r.analitico, 'diferencia de estimación', 0.005);
});

prueba('Las notas incluyen las revelaciones de la Sección 31', () => {
  const texto = m.notas.map(n => n.titulo + ' ' + n.parrafos.join(' ')).join(' ');
  contiene(texto, 'Sección 31', 'norma');
  contiene(texto, 'hiperinflacionaria', 'calificación de la economía');
  contiene(texto, 'INPC', 'índice');
  contiene(texto, 'posición monetaria neta', 'REME');
  contiene(texto, 'cifras comparativas', 'comparativos');
  afirmar(m.notas.length >= 7, 'Notas insuficientes: ' + m.notas.length);
});

/* ------------------------------------------------ caso sintético exacto */

function estadoSimple(extra) {
  const base = {
    empresa: { nombre: 'Prueba exacta', cierre: '2020-12-31', moneda: 'Bs.' },
    anios: [2020],
    indices: [{ p: '2019-12', v: 100 }, { p: '2020-01', v: 100 }, { p: '2020-12', v: 200 }],
    cuentas: [
      { id: 'c1', codigo: '1', nombre: 'Caja', grupo: 'ACTIVO', seccion: 'AC', naturaleza: 'MONETARIA', metodo: 'SIN_AJUSTE', saldos: { 2020: 1000 } },
      { id: 'c2', codigo: '2', nombre: 'Inventario', grupo: 'ACTIVO', seccion: 'AC', naturaleza: 'NO_MONETARIA', metodo: 'PROMEDIO', saldos: { 2020: 300 } },
      { id: 'c3', codigo: '3', nombre: 'Capital', grupo: 'PATRIMONIO', seccion: 'PAT', naturaleza: 'NO_MONETARIA', metodo: 'ORIGEN', derivada: 'PAT', tipoPatrimonio: 'CAPITAL' },
      { id: 'c7', codigo: '7', nombre: 'Resultados acumulados', grupo: 'PATRIMONIO', seccion: 'PAT', naturaleza: 'NO_MONETARIA', derivada: 'RE' },
      { id: 'c4', codigo: '4', nombre: 'Ingresos', grupo: 'INGRESO', rol: 'INGRESO', signo: 1, saldos: { 2020: 500 } },
      { id: 'c5', codigo: '5', nombre: 'Costo', grupo: 'COSTO', rol: 'COSTO', signo: 1, saldos: { 2020: 200 } }
    ],
    ppe: [],
    patrimonio: [{ id: 'm1', tipo: 'CAPITAL', concepto: 'Aporte', fecha: '2020-01-15', monto: 1000 }],
    parametros: { tolerancia: 0.01, metodoREME: 'SALDO' }
  };
  return Object.assign(base, extra || {});
}

prueba('Caso exacto: activo, capital, resultado y REME con factores conocidos', () => {
  const r = A.calcular(estadoSimple());
  igual(r.alertas.filter(a => a.nivel === 'err').length, 0, 'sin errores: ' + r.alertas.map(a => a.codigo).join(','));
  const esf = r.esf.porAnio[2020];
  igualNum(esf.totalActivoHist, 1300, 'activo histórico');
  igualNum(esf.totalActivoAjust, 1400, 'activo reexpresado (1000 + 300×4/3)');
  igualNum(r.patrimonio.tipos.CAPITAL.porAnio[2020].ajust, 2000, 'capital 1000×2');
  igualNum(r.er.porAnio[2020].ajust.sinReme, 400, 'resultado antes del REME (300×4/3)');
  igualNum(r.reme.porAnio[2020].aplicado, -1000, 'REME = 1400 − 2000 − 400');
  igualNum(r.re[2020].ajust, -600, 'resultados acumulados');
  igualNum(esf.ecuacionAjust, 0, 'ecuación');
  igualNum(esf.totalPatrimonioAjust, 1400, 'patrimonio reexpresado');
});

prueba('Caso exacto: la estimación monetaria cambia de signo con pasivo neto', () => {
  const e2 = estadoSimple();
  const cta = (id) => e2.cuentas.filter(c => c.id === id)[0];
  cta('c1').saldos[2020] = 200;   // caja 200
  cta('c2').saldos[2020] = 300;   // inventario 300
  cta('c4').saldos[2020] = 0;     // ingresos 0
  cta('c5').saldos[2020] = 0;     // costo 0
  e2.patrimonio[0].monto = 200;   // capital 200 para que el histórico cuadre
  e2.cuentas.push({ id: 'c6', codigo: '6', nombre: 'Proveedores', grupo: 'PASIVO', seccion: 'PC', naturaleza: 'MONETARIA', metodo: 'SIN_AJUSTE', saldos: { 2020: 300 } });
  const r = A.calcular(e2);
  igualNum(r.esf.porAnio[2020].ecuacionHist, 0, 'cuadre histórico');
  igualNum(r.reme.porAnio[2020].nmp, -100, 'posición monetaria neta = 200 − 300');
  afirmar(r.reme.porAnio[2020].analitico > 0, 'La estimación monetaria debe ser ganancia con pasivo neto: ' + r.reme.porAnio[2020].analitico);
  igualNum(r.esf.porAnio[2020].ecuacionAjust, 0, 'ecuación');
});

prueba('En el caso demostración el signo del REME sigue la posición monetaria', () => {
  for (const y of m.anios) {
    afirmar(m.reme.porAnio[y].nmp > 0, 'El caso tiene activos monetarios netos en ' + y);
    afirmar(m.reme.porAnio[y].aplicado < 0, 'Con activos monetarios netos el REME debe restarse en ' + y);
  }
});

/* ------------------------------------------------------------- alertas */

function conAlerta(estado, codigo) {
  const r = A.calcular(estado);
  return r.alertas.some(a => a.codigo === codigo);
}

prueba('Alerta: sin índices cargados', () => {
  const e2 = A.estadoDemo();
  e2.indices = [];
  afirmar(conAlerta(e2, 'SIN_INDICES'), 'No emitió SIN_INDICES');
});

prueba('Alerta: falta el índice de la fecha de presentación', () => {
  const e2 = A.estadoDemo();
  e2.indices = e2.indices.filter(x => x.p !== '2020-12');
  afirmar(conAlerta(e2, 'CIERRE_SIN_INDICE'), 'No emitió CIERRE_SIN_INDICE');
});

prueba('Alerta: ejercicio sin índices', () => {
  const e2 = A.estadoDemo();
  e2.indices = e2.indices.filter(x => x.p.indexOf('2018-') !== 0);
  afirmar(conAlerta(e2, 'INDICE_ANIO_FALTANTE'), 'No emitió INDICE_ANIO_FALTANTE');
});

prueba('Alerta: índice no positivo y serie decreciente', () => {
  const e2 = A.estadoDemo();
  e2.indices = e2.indices.map(x => x.p === '2019-06' ? { p: x.p, v: 0 } : x);
  afirmar(conAlerta(e2, 'INDICE_INVALIDO'), 'No emitió INDICE_INVALIDO');
  const e3 = A.estadoDemo();
  e3.indices = e3.indices.map(x => x.p === '2019-06' ? { p: x.p, v: 1 } : x);
  afirmar(conAlerta(e3, 'INDICE_DECRECIENTE'), 'No emitió INDICE_DECRECIENTE');
});

prueba('Alerta: estado de situación financiera descuadrado', () => {
  const e2 = A.estadoDemo();
  const caja = e2.cuentas.filter(c => c.codigo === '1101')[0];
  caja.saldos[2020] = 999999;
  afirmar(conAlerta(e2, 'ESF_DESCUADRE'), 'No emitió ESF_DESCUADRE');
});

prueba('Alerta: depreciación acumulada mayor que el costo', () => {
  const e2 = A.estadoDemo();
  e2.ppe[0].deps[2020] = 50000;
  afirmar(conAlerta(e2, 'PPE_DEP_MAYOR'), 'No emitió PPE_DEP_MAYOR');
});

prueba('Alerta: activo sin fecha y activo con fecha futura', () => {
  const e2 = A.estadoDemo();
  e2.ppe[0].fecha = '';
  afirmar(conAlerta(e2, 'PPE_SIN_FECHA'), 'No emitió PPE_SIN_FECHA');
  const e3 = A.estadoDemo();
  e3.ppe[0].fecha = '2025-01-01';
  afirmar(conAlerta(e3, 'PPE_FUTURO'), 'No emitió PPE_FUTURO');
});

prueba('Alerta: depreciación negativa', () => {
  const e2 = A.estadoDemo();
  e2.ppe[0].deps[2019] = -10;
  afirmar(conAlerta(e2, 'PPE_DEP_NEGATIVA'), 'No emitió PPE_DEP_NEGATIVA');
});

prueba('Alerta: cuenta no monetaria sin fecha de origen', () => {
  const e2 = A.estadoDemo();
  e2.cuentas.filter(c => c.codigo === '1301')[0].origen = '';
  afirmar(conAlerta(e2, 'SIN_ORIGEN'), 'No emitió SIN_ORIGEN');
});

prueba('Alerta: partida monetaria con método de ajuste', () => {
  const e2 = A.estadoDemo();
  e2.cuentas.filter(c => c.codigo === '1101')[0].metodo = 'PROMEDIO';
  afirmar(conAlerta(e2, 'CLASIFICACION'), 'No emitió CLASIFICACION');
});

prueba('Alerta: movimiento de patrimonio posterior al cierre', () => {
  const e2 = A.estadoDemo();
  e2.patrimonio.push({ id: 'zz', tipo: 'CAPITAL', concepto: 'Futuro', fecha: '2021-06-01', monto: 100 });
  afirmar(conAlerta(e2, 'PAT_FUTURO'), 'No emitió PAT_FUTURO');
});

prueba('Alerta: un solo ejercicio, sin comparativo', () => {
  const e2 = A.estadoDemo();
  e2.anios = [2020];
  afirmar(conAlerta(e2, 'COMPARATIVO'), 'No emitió COMPARATIVO');
});

prueba('Alerta: el método monetario descuadra y se advierte', () => {
  const e2 = A.estadoDemo();
  e2.parametros.metodoREME = 'MONETARIO';
  const r = A.calcular(e2);
  afirmar(r.alertas.some(a => a.codigo === 'REME_MONETARIO'), 'No emitió REME_MONETARIO');
  afirmar(Math.abs(r.esf.porAnio[2020].ecuacionAjust) > 0.01, 'Con el método monetario el ESF debe mostrar el descuadre');
});

prueba('Alerta: control de saldo declarado contra el detalle', () => {
  const e2 = A.estadoDemo();
  const c = e2.cuentas.filter(x => x.codigo === '1201')[0];
  c.saldos = { 2020: 12345 };
  afirmar(conAlerta(e2, 'CONTROL_PPE'), 'No emitió CONTROL_PPE');
});

prueba('Sin alertas falsas al quitar y reponer un índice', () => {
  const e2 = A.estadoDemo();
  const serie = e2.indices.slice();
  e2.indices = e2.indices.filter(x => x.p !== '2020-12');
  afirmar(A.calcular(e2).alertas.length > 0, 'Debe alertar');
  e2.indices = serie;
  igual(A.calcular(e2).alertas.length, 0, 'Al reponer el índice deben desaparecer las alertas');
});

/* ------------------------------------------------------------- acciones */

function fakeEl(attrs, value) {
  return {
    tagName: 'INPUT',
    value: value === undefined ? '' : String(value),
    getAttribute(n) { return attrs[n] === undefined ? null : String(attrs[n]); }
  };
}

prueba('Acción: editar un índice recalcula los factores', () => {
  A.setEstado(A.estadoDemo());
  A.accion('indice-set', fakeEl({ 'data-p': '2020-12' }, '2000'));
  const e2 = A.getEstado();
  igualNum(e2.indices.filter(x => x.p === '2020-12')[0].v, 2000, 'índice modificado');
  igualNum(A.calcular(e2).indiceCierre, 2000, 'índice de cierre recalculado');
});

prueba('Acción: vaciar un índice lo elimina de la serie', () => {
  A.setEstado(A.estadoDemo());
  A.accion('indice-set', fakeEl({ 'data-p': '2019-03' }, ''));
  igual(A.getEstado().indices.filter(x => x.p === '2019-03').length, 0, 'mes eliminado');
});

prueba('Acción: editar un saldo del plan', () => {
  A.setEstado(A.estadoDemo());
  A.accion('cta-saldo', fakeEl({ 'data-id': 'c1101', 'data-anio': '2020' }, '7777,77'));
  igualNum(A.getEstado().cuentas.filter(c => c.id === 'c1101')[0].saldos[2020], 7777.77, 'saldo');
});

prueba('Acción: editar la depreciación de una ficha', () => {
  A.setEstado(A.estadoDemo());
  A.accion('ppe-dep', fakeEl({ 'data-id': 'a1', 'data-anio': '2020' }, '400'));
  igualNum(A.getEstado().ppe.filter(a => a.id === 'a1')[0].deps[2020], 400, 'depreciación');
  igualNum(A.calcular(A.getEstado()).ppe.porAnio[2020].depEjercicio, 966.9, 'total de depreciación recalculado', 0.01);
});

prueba('Acción: agregar y eliminar una cuenta', () => {
  A.setEstado(A.estadoDemo());
  const antes = A.getEstado().cuentas.length;
  A.accion('cta-add', fakeEl({}));
  igual(A.getEstado().cuentas.length, antes + 1, 'cuenta agregada');
  const nueva = A.getEstado().cuentas[A.getEstado().cuentas.length - 1];
  A.accion('cta-del', fakeEl({ 'data-id': nueva.id }));
  igual(A.getEstado().cuentas.length, antes, 'cuenta eliminada');
});

prueba('Acción: agregar un activo y un movimiento de patrimonio', () => {
  A.setEstado(A.estadoDemo());
  const na = A.getEstado().ppe.length, np = A.getEstado().patrimonio.length;
  A.accion('ppe-add', fakeEl({}));
  A.accion('pat-add', fakeEl({}));
  igual(A.getEstado().ppe.length, na + 1, 'activo agregado');
  igual(A.getEstado().patrimonio.length, np + 1, 'movimiento agregado');
});

prueba('Acción: cambiar la clasificación de una cuenta', () => {
  A.setEstado(A.estadoDemo());
  A.accion('cta-campo', fakeEl({ 'data-id': 'c1101', 'data-prop': 'clasificacion' }, 'PASIVO:PC'));
  const c = A.getEstado().cuentas.filter(x => x.id === 'c1101')[0];
  igual(c.grupo, 'PASIVO', 'grupo');
  igual(c.seccion, 'PC', 'sección');
});

prueba('Acción: importar la serie de índices desde texto', () => {
  A.setEstado(A.estadoDemo());
  impTexto.value = '2021-01;1300,5\n2021-02;1350,25\nlínea mala';
  A.accion('indice-importar-procesar', fakeEl({}));
  const e2 = A.getEstado();
  igualNum(e2.indices.filter(x => x.p === '2021-01')[0].v, 1300.5, 'enero 2021');
  igualNum(e2.indices.filter(x => x.p === '2021-02')[0].v, 1350.25, 'febrero 2021');
  igual(e2.indices.length, E.indices.length + 2, 'cantidad de meses');
});

prueba('Acción: agregar un ejercicio', () => {
  A.setEstado(A.estadoDemo());
  sandbox.prompt = () => '2021';
  A.accion('anio-add', fakeEl({}));
  afirmar(A.getEstado().anios.indexOf(2021) >= 0, 'No se agregó 2021');
  sandbox.prompt = () => null;
});

prueba('Acción: restaurar la demostración', () => {
  A.accion('reset-demo', fakeEl({}));
  igual(A.getEstado().anios.join(','), '2017,2018,2019,2020', 'años restaurados');
  igual(A.getEstado().indices.length, E.indices.length, 'índices restaurados');
});

prueba('Persistencia en localStorage', () => {
  A.setEstado(A.estadoDemo());
  A.accion('cta-saldo', fakeEl({ 'data-id': 'c1101', 'data-anio': '2020' }, '123'));
  const espacio = A.accesoActual() ? A.accesoActual().workspace : '';
  const guardado = JSON.parse(almacen.get('ajuste31.cartera.v2.' + espacio));
  const activa = guardado.entidades.filter(e => e.id === guardado.activa)[0];
  igualNum(activa.estado.cuentas.filter(c => c.id === 'c1101')[0].saldos[2020], 123, 'saldo guardado');
});

prueba('Acción: editar campos de la entidad y del contador', () => {
  A.setEstado(A.estadoDemo());
  A.campo(fakeEl({ 'data-campo': 'texto', 'data-ruta': 'empresa.nombre' }, 'Nueva Entidad, C.A.'));
  igual(A.getEstado().empresa.nombre, 'Nueva Entidad, C.A.', 'nombre de la entidad');
  A.campo(fakeEl({ 'data-campo': 'texto', 'data-ruta': 'contador.nombres' }, 'Ana'));
  igual(A.getEstado().contador.nombres, 'Ana', 'nombre del contador');
  A.campo(fakeEl({ 'data-campo': 'texto', 'data-ruta': 'empresa.cierre' }, '2021-12-31'));
  igual(A.getEstado().empresa.cierre, '2021-12-31', 'cierre');
  afirmar(A.getEstado().anios.indexOf(2021) >= 0, 'El cambio de cierre debe agregar el ejercicio');
});

prueba('Acción: quitar un ejercicio', () => {
  A.setEstado(A.estadoDemo());
  A.accion('anio-del', fakeEl({ 'data-anio': '2017' }));
  afirmar(A.getEstado().anios.indexOf(2017) < 0, 'No se quitó 2017');
  igual(A.getEstado().anios.length, 3, 'quedan tres ejercicios');
});

prueba('Acción: descargar el libro XLSX desde la interfaz', () => {
  A.setEstado(A.estadoDemo());
  A.accion('exportar-xlsx', fakeEl({}));
  contiene(A.generate('panel'), 'Libro XLSX generado', 'aviso de exportación');
});

prueba('Acción: descargar los estados ajustados desde la interfaz', () => {
  A.setEstado(A.estadoDemo());
  contiene(A.generate('panel'), 'data-accion="exportar-ajustado"', 'botón de estados ajustados');
  A.accion('exportar-ajustado', fakeEl({}));
  contiene(A.generate('panel'), 'Libro de estados ajustados generado', 'aviso de exportación ajustada');
});

prueba('Acción: empezar en blanco conserva el plan y no rompe ninguna vista', () => {
  A.accion('vaciar', fakeEl({}));
  const e2 = A.getEstado();
  igual(e2.indices.length, 0, 'sin índices');
  igual(e2.ppe.length, 0, 'sin activos');
  igual(e2.patrimonio.length, 0, 'sin patrimonio');
  afirmar(e2.cuentas.length > 30, 'Debe conservar el plan de cuentas');
  for (const t of VISTAS) {
    const h = A.generate(t);
    afirmar(typeof h === 'string' && h.length > 300, 'Vista ' + t + ' en blanco');
    noContiene(h, 'undefined', 'Vista ' + t + ' en blanco');
  }
  A.setEstado(A.estadoDemo());
});

prueba('Acción: restaurar la demostración devuelve los indicadores', () => {
  A.accion('reset-demo', fakeEl({}));
  const r = A.calcular(A.getEstado());
  igualNum(r.resumen.totalActivoAjust, 212638.19, 'activo reexpresado');
  igual(r.alertas.length, 0, 'sin alertas');
});

/* --------------------------------------------------------------- vistas */

prueba('Todas las vistas se generan sin errores ni valores rotos', () => {
  A.setEstado(A.estadoDemo());
  for (const t of VISTAS) {
    const h = A.generate(t);
    afirmar(typeof h === 'string' && h.length > 1500, 'Vista ' + t + ' demasiado corta');
    noContiene(h, 'undefined', 'Vista ' + t);
    noContiene(h, 'NaN', 'Vista ' + t);
    noContiene(h, '[object Object]', 'Vista ' + t);
  }
});

prueba('El panel muestra los indicadores del caso', () => {
  const h = A.generate('panel');
  contiene(h, 'Activo reexpresado', 'KPI');
  contiene(h, 'REME del ejercicio', 'KPI');
  contiene(h, 'Sin observaciones', 'estado');
  contiene(h, 'Comercializadora Andina', 'entidad');
});

prueba('La vista de estados muestra ESF, ER, REME y patrimonio', () => {
  const h = A.generate('ajuste');
  contiene(h, 'Estado de situación financiera reexpresado', 'ESF');
  contiene(h, 'Estado de resultados reexpresado', 'ER');
  contiene(h, 'Posición monetaria neta y REME', 'REME');
  contiene(h, 'Estado de movimientos del patrimonio', 'EMP');
  contiene(h, 'Factores de reexpresión', 'factores');
  contiene(h, '212.638,19', 'activo reexpresado');
});

prueba('La vista de índices muestra la serie y la inflación', () => {
  const h = A.generate('indices');
  contiene(h, 'Serie mensual del índice', 'título');
  contiene(h, '2016', 'primer año');
  contiene(h, '2020', 'último año');
  contiene(h, 'Inflación', 'columna');
});

prueba('La vista del plan muestra las cuentas y su clasificación', () => {
  const h = A.generate('plan');
  contiene(h, 'Plan de cuentas y saldos históricos', 'título');
  contiene(h, 'Efectivo en Caja y Bancos', 'cuenta');
  contiene(h, 'calculado', 'marca de cuenta derivada');
  contiene(h, 'No monetaria', 'clasificación');
});

prueba('El informe sigue la estructura de la matriz y trae los históricos', () => {
  const h = A.generate('notas');
  contiene(h, 'INFORME DE PREPARACIÓN DE ESTADOS FINANCIEROS', 'informe del contador');
  contiene(h, 'NISR 4410', 'norma del servicio relacionado');
  contiene(h, 'ESTADOS DE SITUACIÓN FINANCIERA', 'ESF');
  contiene(h, 'ESTADOS DE RESULTADOS INTEGRALES', 'ER');
  contiene(h, 'ESTADOS DE FLUJOS DE EFECTIVO', 'EFE');
  contiene(h, 'ESTADOS DE CAMBIOS EN EL PATRIMONIO', 'ECP');
  contiene(h, 'NOTAS A LOS ESTADOS FINANCIEROS', 'notas');
  contiene(h, 'Nota 1', 'nota de constitución');
  contiene(h, 'Nota 2', 'nota de políticas');
  contiene(h, 'Nota 4', 'nota de respaldo');
  contiene(h, 'bolívares históricos', 'estados históricos');
  contiene(h, 'Nota 5', 'nota de otra información');
  contiene(h, 'Nota 6', 'anexos');
  contiene(h, 'Representante Legal', 'firma del representante');
  contiene(h, 'C.P.C.', 'firma del contador');
  contiene(h, 'Contenido', 'índice');
  contiene(h, '212.638,19', 'cifra reexpresada del caso');
  contiene(h, '107.984,63', 'cifra histórica del caso');
});

prueba('El ESF comparativo totaliza los activos en el ajustado y en el histórico', () => {
  const h = A.generate('notas');
  const bloques = h.match(/Total Activos No Corrientes[\s\S]{0,1200}>TOTAL ACTIVOS<\/td>/g) || [];
  afirmar(bloques.length >= 2, 'Debe aparecer TOTAL ACTIVOS después de los activos no corrientes en ambos comparativos');
});

prueba('El informe aplica VEN-NIF PYME, NIIF para las PYMES 2015 y los BA VEN-NIF vigentes', () => {
  const h = A.generate('notas');
  contiene(h, 'NIIF para las PYMES (versión 2015)', 'versión de la NIIF para las PYMES');
  contiene(h, 'BA VEN-NIF N° 0', 'BA VEN-NIF N° 0');
  contiene(h, 'BA VEN-NIF N° 2', 'BA VEN-NIF N° 2');
  contiene(h, 'BA VEN-NIF N° 6', 'BA VEN-NIF N° 6');
  contiene(h, 'BA VEN-NIF N° 12', 'BA VEN-NIF N° 12');
  contiene(h, 'Sección 10', 'corrección de errores');
  contiene(h, 'Sección 29', 'impuesto diferido');
  contiene(h, 'Sección 31', 'hiperinflación');
  contiene(h, 'Nota 3. Corrección de Errores VEN-NIF PYME', 'nota 3 de la matriz');
  contiene(h, 'Corrección de Errores VEN-NIF PYME', 'título de corrección');
});

prueba('El informe presenta las categorías de la matriz, sus respaldos y la corrección de errores', () => {
  const h = A.generate('notas');
  contiene(h, '4.1 Efectivo y Equivalentes de Efectivo', 'Nota 4.1');
  contiene(h, '4.4 Propiedades, Planta y Equipo', 'Nota 4.4');
  contiene(h, '4.5 Otros Activos', 'Nota 4.5');
  contiene(h, '4.7 I.S.L.R. Corriente', 'Nota 4.7');
  contiene(h, '4.17 Resultado Monetario', 'Nota 4.17');
  contiene(h, '4.19 Otros Ingresos y Egresos', 'Nota 4.19');
  contiene(h, '4.20 Apartado para Reserva Legal', 'Nota 4.20');
  contiene(h, '3.2 Corrección de errores sobre los resultados', 'corrección de resultados');
  contiene(h, '3.3 Corrección de errores sobre el patrimonio', 'corrección del patrimonio');
  contiene(h, 'Capital Social', 'columna de capital del ECP');
  contiene(h, 'Ganancias (Pérdidas) Acumuladas', 'columna de ganancias del ECP');
  contiene(h, 'Saldos al', 'saldos iniciales y finales del ECP');
  contiene(h, 'Aportes de Capital', 'financiación del EFE');
  contiene(h, 'Resultado Monetario del Ejercicio (REME)', 'resultado monetario del ejercicio');
});

prueba('La ficha del REME y la descarga en Word están disponibles', () => {
  const f = A.generate('fichas');
  contiene(f, 'Ficha del Resultado Monetario del Ejercicio (REME)', 'ficha REME');
  contiene(f, 'Resultado antes de REME', 'resultado antes de REME');
  contiene(f, 'Resultado después de reserva', 'resultado después de la reserva');
  const h = A.generate('notas');
  contiene(h, 'data-accion="exportar-word"', 'botón de Word');
  afirmar(typeof A.libroInformeDOCX === 'function', 'Falta la exportación a Word en la interfaz.');
});

prueba('La ficha de cálculo del REME concilia con el modelo y se muestra en sistema e informe', () => {
  const m = A.calcular(A.getEstado());
  m.anios.forEach(function(y){
    const d = A.datosCalculoREME(m, y);
    igualNum(d.remeSaldo, m.reme.porAnio[y].saldo, 'REME por saldo patrimonial ' + y);
    igualNum(d.remeEstimado, m.reme.porAnio[y].analitico, 'REME estimado por posición monetaria ' + y);
    igualNum(d.remeAplicado, m.reme.porAnio[y].aplicado, 'REME aplicado ' + y);
    igualNum(d.pnExplicado + d.remeSaldo, d.neto, 'cuadre del patrimonio explicado ' + y);
    igualNum(d.nmpHist, d.nmp, 'PMN histórica contra cuentas monetarias ' + y);
  });
  const f = A.generate('fichas');
  contiene(f, 'Ficha de cálculo del Resultado Monetario del Ejercicio (REME)', 'ficha de cálculo REME');
  contiene(f, 'Patrimonio explicado sin REME', 'patrimonio explicado');
  contiene(f, 'Factor de apertura', 'factor de apertura');
  const h = A.generate('notas');
  contiene(h, 'Cálculo del REME', 'cálculo del REME en el informe');
  contiene(h, 'REME por saldo', 'REME por saldo en el informe');
});

prueba('La vista de alertas resume los controles', () => {
  const h = A.generate('alertas');
  contiene(h, 'Errores', 'KPI');
  contiene(h, 'Sin observaciones', 'estado limpio');
});

prueba('Con datos incompletos las vistas siguen funcionando', () => {
  const vacio = A.normalizarEstado({ empresa: { cierre: '2021-12-31', nombre: 'X' }, anios: [2021], indices: [], cuentas: [], ppe: [], patrimonio: [] });
  A.setEstado(vacio);
  for (const t of VISTAS) {
    const h = A.generate(t);
    afirmar(typeof h === 'string' && h.length > 300, 'Vista ' + t + ' vacía falló');
    noContiene(h, 'undefined', 'Vista ' + t + ' vacía');
  }
  A.setEstado(A.estadoDemo());
});

/* ---------------------------------------------------------------- XLSX */

function leerZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  afirmar(eocd >= 0, 'No se encontró el fin del directorio central');
  const total = buf.readUInt16LE(eocd + 10);
  const cdOff = buf.readUInt32LE(eocd + 16);
  const entradas = [];
  let p = cdOff;
  for (let i = 0; i < total; i++) {
    igual(buf.readUInt32LE(p), 0x02014b50, 'Firma del directorio central');
    const crc = buf.readUInt32LE(p + 16);
    const comp = buf.readUInt32LE(p + 20);
    const uncomp = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const nombre = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    igual(buf.readUInt32LE(localOff), 0x04034b50, 'Firma del encabezado local de ' + nombre);
    const lnameLen = buf.readUInt16LE(localOff + 26);
    const lextra = buf.readUInt16LE(localOff + 28);
    const dataOff = localOff + 30 + lnameLen + lextra;
    const datos = buf.slice(dataOff, dataOff + comp);
    entradas.push({ nombre, crc, comp, uncomp, datos });
    p += 46 + nameLen + extra + comment;
  }
  return entradas;
}

const modeloDemo = A.calcular(A.estadoDemo());
let libro = null;

prueba('El libro XLSX se genera como ZIP válido', () => {
  libro = A.libroXLSX(A.estadoDemo(), modeloDemo);
  afirmar(libro && libro.length > 20000, 'Libro demasiado pequeño: ' + (libro && libro.length));
  igual(libro[0], 0x50, 'Firma P');
  igual(libro[1], 0x4B, 'Firma K');
});

prueba('El ZIP contiene las diez hojas y los archivos de estructura', () => {
  const entradas = leerZip(Buffer.from(libro));
  const nombres = entradas.map(e => e.nombre);
  for (const n of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml']) {
    afirmar(nombres.indexOf(n) >= 0, 'Falta ' + n);
  }
  const hojas = nombres.filter(n => n.indexOf('xl/worksheets/sheet') === 0);
  igual(hojas.length, 10, 'Cantidad de hojas');
});

prueba('Cada entrada del ZIP tiene CRC coherente y tamaño correcto', () => {
  const entradas = leerZip(Buffer.from(libro));
  for (const e of entradas) {
    igual(A.crc32(e.datos), e.crc, 'CRC de ' + e.nombre);
    igual(e.datos.length, e.uncomp, 'Tamaño de ' + e.nombre);
  }
});

prueba('Los XML de las hojas están completos y bien formados', () => {
  const entradas = leerZip(Buffer.from(libro));
  for (const e of entradas.filter(x => x.nombre.indexOf('xl/worksheets/') === 0)) {
    const xml = e.datos.toString('utf8');
    afirmar(xml.indexOf('<?xml') === 0, e.nombre + ' sin declaración XML');
    afirmar(xml.indexOf('<sheetData>') > 0, e.nombre + ' sin sheetData');
    afirmar(/<\/sheetData><\/worksheet>$/.test(xml), e.nombre + ' sin cierre');
    const filasAbre = (xml.match(/<row /g) || []).length;
    const filasCierra = (xml.match(/<\/row>/g) || []).length;
    igual(filasAbre, filasCierra, 'Filas desbalanceadas en ' + e.nombre);
    afirmar(xml.indexOf('&') < 0 || !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(xml), e.nombre + ' con & sin escapar');
  }
});

prueba('El libro declara las diez hojas con nombres válidos', () => {
  const entradas = leerZip(Buffer.from(libro));
  const wb = entradas.filter(e => e.nombre === 'xl/workbook.xml')[0].datos.toString('utf8');
  const nombres = [...wb.matchAll(/<sheet name="([^"]+)"/g)].map(x => x[1]);
  igual(nombres.length, 10, 'Hojas declaradas');
  for (const n of nombres) {
    afirmar(n.length <= 31, 'Nombre de hoja demasiado largo: ' + n);
    afirmar(!/[\\\/\?\*\[\]:]/.test(n), 'Nombre de hoja con caracteres inválidos: ' + n);
  }
  const esperadas = ['Resumen', 'Factores', 'ESF', 'ER', 'EFE', 'Patrimonio', 'REME', 'Plan', 'Alertas', 'Notas'];
  for (const n of esperadas) afirmar(nombres.indexOf(n) >= 0, 'Falta la hoja ' + n);
});

prueba('El libro contiene los estados y las cifras del caso', () => {
  const entradas = leerZip(Buffer.from(libro));
  const todo = entradas.filter(e => e.nombre.indexOf('xl/worksheets/') === 0).map(e => e.datos.toString('utf8')).join(' ');
  contiene(todo, 'ESTADO DE SITUACIÓN FINANCIERA', 'ESF');
  contiene(todo, 'ESTADO DE RESULTADOS', 'ER');
  contiene(todo, 'Resultado Monetario del Ejercicio', 'REME');
  contiene(todo, '212638.19', 'activo reexpresado');
  contiene(todo, '75240.63', 'utilidades acumuladas');
  contiene(todo, 'Sin observaciones', 'alertas');
});

prueba('El libro se escribe en disco como evidencia', () => {
  if (!existsSync(SALIDA)) mkdirSync(SALIDA, { recursive: true });
  writeFileSync(join(SALIDA, 'caso-demostracion.xlsx'), Buffer.from(libro));
  afirmar(existsSync(join(SALIDA, 'caso-demostracion.xlsx')), 'No se escribió el archivo');
});

prueba('El ZIP no usa compresión (método almacenado)', () => {
  const buf = Buffer.from(libro);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < total; i++) {
    igual(buf.readUInt16LE(p + 10), 0, 'Método de compresión');
    const nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32);
    p += 46 + nameLen + extra + comment;
  }
});

/* --------------------------------------------------- flujo de efectivo */

prueba('El estado de flujos de efectivo cuadra con el efectivo en todos los años', () => {
  for (const y of m.anios) {
    const e = m.efe.porAnio[y];
    for (const modo of ['hist', 'ajust']) {
      const b = e[modo];
      igualNum(b.operacion + b.inversion + b.financiacion, b.cambioNeto, 'suma de actividades ' + modo + ' ' + y, 0.02);
      igualNum(b.saldoInicial + b.cambioNeto, b.saldoFinal, 'variación contra efectivo ' + modo + ' ' + y, 0.02);
      igualNum(b.diferencia, 0, 'diferencia de cuadre ' + modo + ' ' + y, 0.02);
    }
  }
});

prueba('El saldo final del flujo es el efectivo del estado de situación financiera', () => {
  const act = m.anios[m.anios.length - 1];
  const seccion = m.esf.porAnio[act].secciones.filter(s => s.id === 'AC')[0];
  const caja = seccion.lineas.filter(l => /efectivo/i.test(l.cuenta.nombre)).reduce((s, l) => s + l.ajust, 0);
  igualNum(m.efe.porAnio[act].ajust.saldoFinal, caja, 'efectivo final del flujo');
  igualNum(m.efe.porAnio[act].hist.saldoFinal, 5409.6, 'efectivo histórico final');
});

prueba('El flujo del caso tiene las tres actividades y las líneas de la matriz', () => {
  const b = m.efe.porAnio[2020].ajust;
  afirmar(b.operacionActivos.length >= 3, 'cambios de activos operativos');
  afirmar(b.operacionPasivos.length >= 3, 'cambios de pasivos operativos');
  afirmar(b.adquisiciones > 0, 'adquisiciones de PPE');
  afirmar(b.financiacionLineas.length >= 1, 'líneas de financiación');
  contiene(A.generate('ajuste'), 'Estado de flujos de efectivo', 'tarjeta en la pantalla de estados');
});

prueba('Alerta: el flujo avisa si no queda ninguna cuenta de efectivo', () => {
  const e2 = A.estadoDemo();
  e2.cuentas.forEach(c => { if (c.codigo === '1101') c.flujo = 'OPERACION'; });
  const r = A.calcular(e2);
  afirmar(r.alertas.some(a => a.codigo === 'EFE_SIN_EFECTIVO'), 'Debe alertar EFE_SIN_EFECTIVO: ' + r.alertas.map(a => a.codigo).join(','));
});

prueba('Alerta: el flujo detecta inversiones anteriores al período modelado', () => {
  const e2 = A.estadoDemo();
  e2.ppe.push({ id: 'a0', nombre: 'Activo anterior al período', categoria: 'EDIFICACIONES', fecha: '2016-01-01',
    costo: 100000, vida: 30, deps: { 2017: 3333.33, 2018: 3333.33, 2019: 3333.33, 2020: 3333.33 } });
  const r = A.calcular(e2);
  afirmar(r.alertas.some(a => a.codigo === 'EFE_DESCUADRE'), 'Debe alertar EFE_DESCUADRE: ' + r.alertas.map(a => a.codigo).join(','));
});

prueba('El libro incluye la hoja del flujo de efectivo', () => {
  const entradas = leerZip(Buffer.from(libro));
  const wb = entradas.filter(e => e.nombre === 'xl/workbook.xml')[0].datos.toString('utf8');
  contiene(wb, 'name="EFE"', 'hoja declarada');
  const hojas = entradas.filter(e => e.nombre.indexOf('xl/worksheets/') === 0).map(e => e.datos.toString('utf8')).join(' ');
  contiene(hojas, 'ESTADO DE FLUJOS DE EFECTIVO', 'título en el libro');
  contiene(hojas, 'AUMENTO (DISMINUCIÓN) NETO DEL EFECTIVO', 'línea de cierre');
});

/* ------------------------------------------------------ carga masiva */

function archivoDesdeBytes(bytes, nombre) {
  return {
    name: nombre,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
}

function rezipConDeflate(bytesLibro) {
  const entradas = leerZip(Buffer.from(bytesLibro));
  const partes = [];
  const central = [];
  let offset = 0;
  for (const e of entradas) {
    const datos = Buffer.from(e.datos);
    const comp = zlib.deflateRawSync(datos);
    const nombre = Buffer.from(e.nombre, 'utf8');
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(e.crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(datos.length, 22);
    lh.writeUInt16LE(nombre.length, 26); lh.writeUInt16LE(0, 28);
    partes.push(lh, nombre, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(e.crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(datos.length, 24);
    ch.writeUInt16LE(nombre.length, 28); ch.writeUInt16LE(0, 30); ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34); ch.writeUInt16LE(0, 36); ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([ch, nombre]));
    offset += 30 + nombre.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(central.length, 8); fin.writeUInt16LE(central.length, 10);
  fin.writeUInt32LE(cd.length, 12); fin.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...partes, cd, fin]));
}

prueba('Plantilla XLSX: ida y vuelta completa del caso', async () => {
  const demo = A.estadoDemo();
  const bytes = A.plantillaXLSX(demo, { conDatos: true });
  afirmar(bytes.length > 6000, 'Plantilla demasiado pequeña: ' + bytes.length);
  const libro = await A.leerXLSX(bytes);
  igual(libro.hojas.length, 6, 'Hojas de la plantilla');
  igual(libro.hojas.map(h => h.nombre).join(','), 'Estado_Situacion_Financiera,Estado_Resultados,Cedula_Activo_Fijo,Relacion_Patrimonio,INPC Base Diciembre 2007,Entidad', 'Nombres de hoja');
  const r = A.entidadDesdeLibro(libro, 'demo.xlsx');
  afirmar(r.ok, 'Importación falló: ' + (r.errores || []).join(' · '));
  igual(r.estado.empresa.nombre, demo.empresa.nombre, 'Razón social');
  igual(r.estado.empresa.cierre, '2020-12-31', 'Cierre');
  igual(r.estado.anios.join(','), '2017,2018,2019,2020', 'Ejercicios');
  igual(r.estado.cuentas.length, demo.cuentas.length, 'Cuentas');
  igualNum(r.estado.cuentas.filter(c => c.codigo === '1101')[0].saldos[2020], 5409.6, 'Saldo de caja');
  igual(r.estado.cuentas.filter(c => c.codigo === '1201')[0].derivada, 'PPE', 'Cuenta derivada de PPE');
  igual(r.estado.ppe.length, 11, 'Fichas de PPE');
  igual(r.estado.patrimonio.length, 7, 'Movimientos de patrimonio');
  igual(r.estado.indices.length, 60, 'Índices');
  const m2 = A.calcular(r.estado);
  igualNum(m2.resumen.totalActivoAjust, 212638.19, 'Activo reexpresado tras ida y vuelta');
  igual(m2.alertas.length, 0, 'Alertas tras ida y vuelta: ' + m2.alertas.map(a => a.codigo).join(','));
});

prueba('Plantilla en blanco: se importa con saldos en cero y aviso', async () => {
  const bytes = A.plantillaXLSX(A.estadoDemo(), { ceros: true });
  const r = A.entidadDesdeLibro(await A.leerXLSX(bytes), 'vacia.xlsx');
  afirmar(r.ok, 'Importación falló: ' + (r.errores || []).join(' · '));
  igualNum(r.estado.cuentas[0].saldos[2020], 0, 'Saldo en cero');
  afirmar(r.avisos.some(a => /cero/i.test(a)), 'Debe avisar que todas las cuentas están en cero');
});

prueba('Formato financiero: importa el libro de recolección 2022-2024', async () => {
  const bytes = readFileSync(join(aqui, '..', 'pruebas', 'formato-recoleccion-2022-2024.xlsx'));
  const libro = await A.leerXLSX(new Uint8Array(bytes));
  const r = A.entidadDesdeLibro(libro, 'formato-recoleccion-2022-2024.xlsx');
  afirmar(r.ok, 'No se pudo importar el libro de recolección: ' + (r.errores || []).join(' · '));
  igual(r.formato, 'financiero', 'Formato detectado');
  igual(r.estado.anios.join(','), '2022,2023,2024', 'Ejercicios del libro');
  igual(r.estado.cuentas.length, 55, 'Cuentas del libro');
  igual(r.estado.ppe.length, 11, 'Fichas de PPE del libro');
  igual(r.estado.patrimonio.length, 7, 'Movimientos de patrimonio del libro');
  igual(r.estado.resultadosPrevios.length, 1, 'Resultados previos al primer ejercicio');
  igualNum(r.estado.ppe.filter(a => /Local comercial ubicado/.test(a.nombre))[0].depAcumInicial, 222.22, 'Depreciación acumulada de apertura');
  const m = A.calcular(r.estado);
  igualNum(m.esf.porAnio[2024].totalActivoHist, 107984.63, 'Activo histórico 2024');
  igualNum(m.esf.porAnio[2024].ecuacionHist, 0, 'Ecuación histórica 2024');
  igualNum(m.esf.porAnio[2022].ecuacionHist, 0, 'Ecuación histórica 2022');
});

prueba('Estados ajustados: la plantilla histórica sin INPC y la serie oficial reproducen el libro ajustado 2023-2024', async () => {
  const histPath = join(aqui, '..', 'pruebas', 'historicos-4hojas-2022-2024.xlsx');
  const activoPath = join(aqui, '..', 'pruebas', 'historicos-2022-2024.xlsx');
  const objPath = join(aqui, '..', 'pruebas', 'ajustados-2023-2024.xlsx');
  const histLibro = await A.leerXLSX(new Uint8Array(readFileSync(histPath)));
  afirmar(histLibro.hojas.length === 4 && !histLibro.hojas.some(function(h){ return /inpc/i.test(h.nombre); }),
    'La plantilla histórica debe tener cuatro hojas y no incluir INPC');
  const r = A.entidadDesdeLibro(histLibro, 'historicos-4hojas-2022-2024.xlsx');
  afirmar(r.ok, 'No se pudo importar el histórico: ' + (r.errores || []).join(' · '));
  igual(r.estado.indices.length, 0, 'La plantilla histórica no trae INPC');
  afirmar((r.avisos || []).some(function(a){ return /INPC/i.test(a); }), 'Debe avisar que falta el INPC');

  /* La serie oficial ya cargada en la entidad activa se conserva al importar
     la plantilla que solo trae los estados históricos. */
  const activoLibro = await A.leerXLSX(new Uint8Array(readFileSync(activoPath)));
  const activo = A.entidadDesdeLibro(activoLibro, 'historicos-2022-2024.xlsx').estado;
  igual(activo.indices.length, 227, 'Serie oficial de la entidad activa');
  const bytes4 = readFileSync(histPath);
  const archivo4 = {
    name: 'historicos-4hojas-2022-2024.xlsx',
    arrayBuffer: async () => bytes4.buffer.slice(bytes4.byteOffset, bytes4.byteOffset + bytes4.byteLength)
  };
  const imp = await A.procesarArchivos([archivo4], activo);
  afirmar(imp.length === 1 && imp[0].ok, 'No se pudo importar la plantilla: ' + (imp[0] ? (imp[0].errores || []).join(' · ') : 'sin resultado'));
  const ent = imp[0].entidades[0];
  afirmar(ent.indicesCopiados, 'La importación debe conservar la serie oficial de la entidad activa');
  igual(ent.indices.length, 227, 'Serie copiada a la entidad importada');
  const impDemo = await A.procesarArchivos([archivo4], A.estadoDemo());
  const entDemo = impDemo[0].entidades[0];
  igual(entDemo.indices.length, 0, 'La serie de demostración no debe copiarse al histórico');
  afirmar(!entDemo.indicesCopiados, 'La plantilla no debe heredar la serie simulada');
  const buscar = function(nombre){
    return ent.ppe.filter(function(a){ return a.nombre === nombre; })[0];
  };
  igual(buscar('Parcela 25-25 Zona Industrial').fecha, '2021-05-01', 'Fecha estandarizada de la parcela');
  igual(buscar('Local comercial ubicado en Mérida').fecha, '2021-05-01', 'Fecha estandarizada del local');
  igual(buscar('Laptop Dell 20-36').fecha, '2023-02-01', 'Fecha estandarizada de la laptop');
  const invIni = ent.cuentas.filter(function(c){ return c.derivada === 'INV_INICIAL'; })[0];
  afirmar(invIni, 'El inventario inicial debe quedar marcado como derivado INV_INICIAL');

  const m = A.calcularConPrecision(ent, 10);
  igualNum(m.esf.porAnio[2022].ecuacionAjust, 0, 'Ecuación ajustada 2022', 1e-6);
  igualNum(m.esf.porAnio[2023].totalActivoAjust, 507702.609299616, 'Activo ajustado 2023', 1e-6);
  igualNum(m.esf.porAnio[2024].totalActivoAjust, 506020.5610196361, 'Activo ajustado 2024', 1e-6);
  igualNum(m.esf.porAnio[2024].totalPatrimonioAjust, 498876.5610196361, 'Patrimonio ajustado 2024', 1e-6);
  igualNum(m.er.porAnio[2023].ajust.neto, -87287.89300853365, 'Resultado neto ajustado 2023', 1e-6);
  igualNum(m.er.porAnio[2024].reme, -26997.74332203292, 'REME 2024', 1e-6);
  igualNum(m.er.porAnio[2024].ajust.neto, -7499.949724190643, 'Resultado neto ajustado 2024', 1e-6);
  afirmar(m.fases && m.fases.fase1, 'Debe existir el Año 1 del flujo');
  igualNum(m.fases.fase1.er.ajust.sinReme, 1345.910928288118, 'Utilidad antes de REME del Año 1', 1e-6);
  igualNum(m.fases.fase1.er.reme, -60340.79477695431, 'REME del Año 1', 1e-6);
  igualNum(m.fases.fase1.er.ajust.neto, -58994.88384866619, 'Resultado neto del Año 1', 1e-6);

  /* EFE y EMP: los mismos cuadres en histórico y en reexpresado. */
  afirmar(m.esf.empHist && m.esf.empHist[2023] && m.esf.empHist[2024], 'Debe existir el EMP histórico');
  igualNum(m.esf.empHist[2023].total.final, 68428.86, 'EMP histórico 2023', 1e-6);
  igualNum(m.esf.empHist[2024].total.final, 100840.63, 'EMP histórico 2024', 1e-6);
  igualNum(m.esf.emp[2023].total.final, m.esf.porAnio[2023].totalPatrimonioAjust, 'EMP ajustado 2023 vs ESF', 1e-6);
  igualNum(m.esf.emp[2024].total.final, m.esf.porAnio[2024].totalPatrimonioAjust, 'EMP ajustado 2024 vs ESF', 1e-6);
  afirmar(Math.abs(m.efe.porAnio[2023].hist.diferencia) <= 0.02, 'EFE histórico 2023 debe cuadrar');
  afirmar(Math.abs(m.efe.porAnio[2024].hist.diferencia) <= 0.02, 'EFE histórico 2024 debe cuadrar');
  afirmar(Math.abs(m.efe.porAnio[2023].ajust.diferencia) <= 0.02, 'EFE ajustado 2023 debe cuadrar');
  afirmar(Math.abs(m.efe.porAnio[2024].ajust.diferencia) <= 0.02, 'EFE ajustado 2024 debe cuadrar');
  afirmar(Math.abs(m.fases.fase1.efe.ajust.diferencia) <= 0.02, 'EFE ajustado del Año 1 debe cuadrar');
  afirmar(!m.alertas.some(function(a){ return a.codigo === 'EFE_DESCUADRE' || a.codigo === 'EFE_DESCUADRE_HIST'; }),
    'El primer ejercicio sin saldos iniciales no debe quedar como error de flujo');
  afirmar(m.alertas.some(function(a){ return a.codigo === 'EFE_SIN_APERTURA' && a.nivel === 'info'; }),
    'Debe informar que el EFE de 2022 no se presenta por falta de 2021');
  afirmar(!m.alertas.some(function(a){ return a.codigo === 'CONTROL_PATRIMONIO' || a.codigo === 'CONTROL_RESULTADOS'; }),
    'La suma del patrimonio coincide; no debe quedar alerta de control de patrimonio');
  afirmar(m.alertas.some(function(a){ return a.codigo === 'RECLASIFICACION_PATRIMONIO' && a.nivel === 'info'; }),
    'La diferencia de 50 entre Reserva y Resultados debe quedar como reclasificación informativa');

  const generado = await A.leerXLSX(A.libroAjustadoXLSX(ent));
  const objetivo = await A.leerXLSX(new Uint8Array(readFileSync(objPath)));
  igual(generado.hojas.length, 8, 'Hojas del libro ajustado');
  const nombresGenerados = generado.hojas.map(function(h){ return h.nombre; });
  const nombresObjetivo = objetivo.hojas.map(function(h){ return h.nombre; });
  nombresObjetivo.forEach(function(nombre){
    afirmar(nombresGenerados.indexOf(nombre) >= 0, 'Falta la hoja del objetivo ' + nombre);
  });
  ['EFE_Historico_Ajustado', 'EMP_Historico_Ajustado'].forEach(function(nombre){
    afirmar(nombresGenerados.indexOf(nombre) >= 0, 'Falta la hoja nueva ' + nombre);
  });
  const letra = function(n){
    let s = '';
    n += 1;
    while (n > 0){ const q = (n - 1) % 26; s = String.fromCharCode(65 + q) + s; n = Math.floor((n - 1) / 26); }
    return s;
  };
  const utiles = function(hoja){
    const out = [];
    hoja.filas.forEach(function(f, i){
      if (f && f.some(function(x){ return x !== null && x !== undefined && x !== ''; })){
        out.push({fila: f, num: (hoja.rowNums && hoja.rowNums[i]) || (i + 1)});
      }
    });
    return out;
  };
  const diferencias = [];
  let comparadas = 0;
  objetivo.hojas.forEach(function(th){
    const gh = generado.hojas.filter(function(h){ return h.nombre === th.nombre; })[0];
    afirmar(gh, 'No se encontró la hoja generada ' + th.nombre);
    const tf = utiles(th), gf = utiles(gh);
    afirmar(tf.length === gf.length, 'Filas útiles distintas en ' + th.nombre + ': ' + tf.length + ' vs ' + gf.length);
    tf.forEach(function(reg, ri){
      const gFila = (gf[ri] && gf[ri].fila) || [];
      (reg.fila || []).forEach(function(v, ci){
        if (v === null || v === undefined || v === '') return;
        const coord = letra(ci) + reg.num;
        if (th.formulas && th.formulas[coord]) return;
        const gv = gFila[ci];
        const celda = th.nombre + '!' + coord;
        if (typeof v === 'number'){
          comparadas++;
          if (typeof gv !== 'number' || Math.abs(gv - v) > 1e-6){
            diferencias.push(celda + ' esperado ' + v + ', obtenido ' + gv);
          }
        } else if (typeof v === 'string'){
          comparadas++;
          if (gv !== v) diferencias.push(celda + ' esperado «' + v + '», obtenido «' + gv + '»');
        }
      });
    });
  });
  afirmar(comparadas > 450, 'Se esperaban más de 450 celdas comparadas, fueron ' + comparadas);
  let comparadasFormula = 0;
  objetivo.hojas.forEach(function(th){
    const gh = generado.hojas.filter(function(h){ return h.nombre === th.nombre; })[0];
    afirmar(gh, 'No se encontró la hoja generada ' + th.nombre + ' para comparar fórmulas');
    const tfm = th.formulas || {}, gfm = gh.formulas || {};
    Object.keys(tfm).forEach(function(coord){
      comparadasFormula++;
      const a = String(tfm[coord]).replace(/\s+/g, '');
      const b = (gfm[coord] === undefined) ? '' : String(gfm[coord]).replace(/\s+/g, '');
      if (a !== b){
        diferencias.push(th.nombre + '!' + coord + ' fórmula esperada «' + tfm[coord] + '», obtenida «' + (gfm[coord] || '') + '»');
      }
    });
  });
  afirmar(comparadasFormula > 150, 'Se esperaban más de 150 fórmulas comparadas, fueron ' + comparadasFormula);
  afirmar(diferencias.length === 0, 'Diferencias contra el libro ajustado: ' + diferencias.slice(0, 5).join(' · '));
});

prueba('XLS del BCV: la aplicación carga la serie de INPC', async () => {
  const bytes = readFileSync(join(aqui, '..', 'pruebas', '4_5_7.xls'));
  A.setCartera({ v: 2, activa: 'e1', entidades: [{ id: 'e1', estado: A.estadoDemo() }], bcv: {} });
  const archivo = {
    name: '4_5_7.xls',
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
  await A.procesarArchivoIndice(archivo);
  const e = A.getEstado();
  igual(e.indices.length, 227, 'Puntos del XLS del BCV');
  igual(e.indices[0].p, '2007-12', 'Primer periodo del XLS');
  igual(e.indices[e.indices.length - 1].p, '2026-10', 'Último periodo del XLS');
  igualNum(e.indices.filter(x => x.p === '2026-10')[0].v, 733714624268083.5, 'INPC de octubre de 2026');
  igualNum(e.indices.filter(x => x.p === '2016-12')[0].v, 8826.9, 'Ancla de diciembre de 2016');
  const v = A.validarSerieBCV(e.indices);
  afirmar(v.ok, 'La serie local debe validar: ' + v.errores.join(' · '));
  igual(v.anclas.filter(a => a.ok).length, 3, 'Tres anclas locales verificadas');
  contiene(A.getCartera().bcv.fuente || '', '4_5_7.xls', 'Fuente registrada');
  contiene(A.generate('indices'), 'Serie cargada', 'Aviso de serie cargada');
  contiene(A.generate('indices'), '4_5_7.xls', 'Archivo informado en la tarjeta');
  contiene(A.generate('indices'), 'Cargar archivo .xls/.xlsx', 'Botón de archivo');
});

prueba('XLSX comprimido con deflate se lee igual', async () => {
  const bytes = A.plantillaXLSX(A.estadoDemo(), { conDatos: true });
  const comprimido = rezipConDeflate(bytes);
  const libro = await A.leerXLSX(comprimido);
  igual(libro.hojas.length, 6, 'Hojas del libro comprimido');
  const r = A.entidadDesdeLibro(libro, 'comprimido.xlsx');
  afirmar(r.ok, 'No se pudo importar el libro comprimido: ' + (r.errores || []).join(' · '));
  igualNum(r.estado.cuentas.filter(c => c.codigo === '1103')[0].saldos[2019], 9868, 'Saldo del libro comprimido');
});

const CSV_MATRIZ = [
  'rif;entidad;codigo;nombre;grupo;naturaleza;2019;2020',
  'J-1;Alfa, C.A.;1101;Caja;ACTIVO;MONETARIA;100;200',
  'J-1;Alfa, C.A.;3101;Capital;PATRIMONIO;NO_MONETARIA;100;200',
  'J-2;Beta, C.A.;1101;Caja;ACTIVO;MONETARIA;50;90',
  'J-2;Beta, C.A.;3101;Capital;PATRIMONIO;NO_MONETARIA;50;90'
].join('\n');

prueba('Matriz CSV: varias entidades separadas por RIF', () => {
  const r = A.entidadesDesdeMatriz(A.leerDelimitado(CSV_MATRIZ), 'matriz.csv');
  afirmar(r.ok, 'No se pudo leer la matriz: ' + (r.errores || []).join(' · '));
  igual(r.entidades.length, 2, 'Entidades de la matriz');
  const alfa = r.entidades.filter(e => e.empresa.rif === 'J-1')[0];
  igual(alfa.empresa.nombre, 'Alfa, C.A.', 'Nombre con coma entre comillas');
  igual(alfa.cuentas.length, 2, 'Cuentas de Alfa');
  igual(alfa.anios.join(','), '2019,2020', 'Ejercicios de la matriz');
  igualNum(alfa.cuentas.filter(c => c.codigo === '1101')[0].saldos[2020], 200, 'Saldo 2020');
});

prueba('Matriz con BOM y tabulaciones', () => {
  const txt = '\uFEFFrif\tentidad\tcodigo\tnombre\tgrupo\t2019\t2020\nJ-9\tGamma\t1101\tCaja\tACTIVO\t10\t20\nJ-9\tGamma\t3101\tCapital\tPATRIMONIO\t10\t20';
  const r = A.entidadesDesdeMatriz(A.leerDelimitado(txt), 'm.tsv');
  afirmar(r.ok, 'No se pudo leer la matriz con BOM');
  igual(r.entidades.length, 1, 'Una entidad');
  igual(r.entidades[0].cuentas.length, 2, 'Dos cuentas');
});

prueba('Archivo no reconocido: error claro y sin entidades', async () => {
  const fake = { name: 'raro.xlsx', arrayBuffer: async () => new Uint8Array([1, 2, 3, 4, 5]).buffer };
  const res = await A.procesarArchivos([fake], A.estadoDemo());
  igual(res.length, 1, 'Un resultado');
  igual(res[0].ok, false, 'Debe fallar');
  afirmar(res[0].errores.length > 0, 'Debe explicar el error');
  igual(res[0].entidades.length, 0, 'No debe crear entidades');
});

prueba('procesarArchivos: un XLSX y un CSV en la misma carga', async () => {
  const demo = A.estadoDemo();
  const xlsx = A.plantillaXLSX(demo, { conDatos: true });
  const res = await A.procesarArchivos([
    archivoDesdeBytes(xlsx, 'empresa.xlsx'),
    { name: 'matriz.csv', text: async () => CSV_MATRIZ }
  ], demo);
  igual(res.length, 2, 'Dos archivos procesados');
  afirmar(res[0].ok && res[1].ok, 'Ambos deben quedar listos: ' + JSON.stringify(res.map(x => x.errores)));
  igual(res[0].entidades.length, 1, 'Una entidad del XLSX');
  igual(res[1].entidades.length, 2, 'Dos entidades del CSV');
  const total = res.reduce((s, x) => s + x.entidades.length, 0);
  igual(total, 3, 'Total de entidades listas');
});

prueba('Carga masiva desde la interfaz: previsualizar e importar', async () => {
  A.setCartera({ v: 2, activa: 'e1', entidades: [{ id: 'e1', estado: A.estadoDemo() }], bcv: {} });
  A.setTab('cartera');
  A.accion('carga-archivos', { files: [{ name: 'matriz.csv', text: async () => CSV_MATRIZ }], value: '' });
  await new Promise(r => setTimeout(r, 120));
  const vista = A.generate('cartera');
  contiene(vista, 'matriz.csv', 'Archivo en la previsualización');
  contiene(vista, 'Importar 2 entidad(es)', 'Conteo de entidades listas');
  A.accion('carga-importar', fakeEl({}));
  igual(A.getCartera().entidades.length, 3, 'Entidades tras importar');
  contiene(A.generate('cartera'), 'Carga terminada', 'Aviso de cierre');
});

prueba('Cartera: nueva, cambiar, duplicar y eliminar', () => {
  A.setCartera({ v: 2, activa: 'e1', entidades: [{ id: 'e1', estado: A.estadoDemo() }], bcv: {} });
  igual(A.getCartera().entidades.length, 1, 'Una entidad inicial');
  A.nuevaEntidad('Beta');
  igual(A.getCartera().entidades.length, 2, 'Entidad creada');
  const idBeta = A.getCartera().activa;
  afirmar(idBeta !== 'e1', 'La nueva debe quedar activa');
  afirmar(A.getEstado().empresa.nombre === 'Beta', 'El estado activo debe ser la nueva');
  igual(A.getEstado().cuentas.length, A.estadoDemo().cuentas.length, 'Hereda el plan de cuentas');
  igualNum(A.getEstado().indices.length, A.estadoDemo().indices.length, 'Hereda la serie de índices');
  A.cambiarEntidad('e1');
  igual(A.getEstado().empresa.nombre, A.estadoDemo().empresa.nombre, 'Vuelve a la primera');
  A.duplicarEntidad('e1');
  igual(A.getCartera().entidades.length, 3, 'Duplicada');
  A.eliminarEntidad(idBeta);
  igual(A.getCartera().entidades.length, 2, 'Eliminada');
});

prueba('Cartera: no se puede quedar sin entidades', () => {
  A.setCartera({ v: 2, activa: 'e1', entidades: [{ id: 'e1', estado: A.estadoDemo() }], bcv: {} });
  igual(A.eliminarEntidad('e1'), false, 'Debe negarse a eliminar la única');
});

prueba('Cartera: libro consolidado con resumen y estados', () => {
  A.setCartera({ v: 2, activa: 'e1', entidades: [
    { id: 'e1', estado: A.estadoDemo() },
    { id: 'e2', estado: A.estadoDemo() }
  ], bcv: {} });
  const bytes = A.libroCarteraXLSX();
  const entradas = leerZip(Buffer.from(bytes));
  const wb = entradas.filter(e => e.nombre === 'xl/workbook.xml')[0].datos.toString('utf8');
  contiene(wb, 'name="Cartera"', 'Hoja de resumen');
  contiene(wb, 'ESF 01', 'Estado de la primera entidad');
  contiene(wb, 'ESF 02', 'Estado de la segunda entidad');
  const cartera = entradas.filter(e => e.nombre === 'xl/worksheets/sheet1.xml')[0].datos.toString('utf8');
  contiene(cartera, 'CARTERA DE ENTIDADES', 'Título del resumen');
});

/* ---------------------------------------------------------------- INPC */

prueba('La API local del INPC fue retirada; solo queda la consulta de tasa BCV', () => {
  afirmar(!existsSync(join(aqui, '..', 'servidor')), 'No debe existir reme/servidor');
  afirmar(!existsSync(join(aqui, '..', 'abrir-servicio.cmd')), 'No debe existir reme/abrir-servicio.cmd');
  noContiene(html, '127.0.0.1', 'La aplicación no debe apuntar a un servicio local');
  contiene(html, 'https://reme31.vercel.app/api/tasa-bcv', 'La tasa BCV usa el servicio propio');
});

prueba('Índices: la tarjeta de carga desde archivo reemplaza al servicio BCV', () => {
  A.setEstado(A.estadoDemo());
  const h = A.generate('indices');
  contiene(h, 'Cargar el INPC desde archivo', 'Tarjeta de carga desde archivo');
  contiene(h, 'Cargar archivo .xls/.xlsx', 'Botón de carga del archivo');
  contiene(h, 'data-accion="indice-archivo-elegir"', 'Acción del botón de archivo');
  contiene(h, 'id="imp-archivo"', 'Input de archivo disponible');
  noContiene(h, 'Actualizar el INPC desde el BCV', 'No debe quedar la tarjeta del servicio BCV');
  noContiene(h, 'Probar servicio', 'No debe quedar el botón de salud del servicio');
  noContiene(h, '127.0.0.1:4179', 'No debe quedar la dirección del servicio');
  noContiene(h, 'servidor-bcv.mjs', 'No debe pedirse iniciar un servicio');
});

prueba('INPC: cobertura de la serie en la entidad', () => {
  A.setEstado(A.estadoDemo());
  contiene(A.coberturaTexto(), 'completa', 'Cobertura completa');
  A.setEstado(A.estadoNuevo());
  contiene(A.coberturaTexto(), 'sin serie', 'Sin serie');
});

/* --------------------------------------------------------------- informe */

await cola;

/* ------------------------------------------------ flujo de tres fases */

function campoForm(id, valor){
  const el = registro.get(id) || crearElemento('input', id);
  el.value = valor;
  registro.set(id, el);
  return el;
}

function demoFases(){
  A.setEstado(A.estadoDemo());
  A.setFase('resumen');
  return A.calcular(A.getEstado()).fases;
}

prueba('El flujo identifica el Año 1, el Año 2 y el factor interanual', () => {
  const f = demoFases();
  igual(f.a1, 2019, 'Año 1');
  igual(f.a2, 2020, 'Año 2');
  igualNum(f.indice1, 838.032, 'INPC cierre Año 1', 0.0001);
  igualNum(f.indice2, 1254.1351, 'INPC cierre Año 2', 0.0001);
  igualNum(f.factorInteranual, 1254.1351 / 838.032, 'factor interanual', 1e-10);
  igual(f.ok, true, 'flujo operativo');
});

prueba('La Fase 1 prepara el Año 1 en su propia moneda de cierre', () => {
  const f = demoFases();
  igualNum(f.fase1.esf.totalActivoAjust, 142217.15, 'activo Año 1');
  igualNum(f.fase1.esf.ecuacionAjust, 0, 'ecuación Año 1');
  igualNum(f.fase1.reme.aplicado, -29880.97, 'REME Año 1');
  igualNum(f.fase1.er.ajust.ejercicio, -8294.57, 'resultado Año 1');
  igualNum(f.fase1.esf.totalActivoHist, 75639.86, 'histórico conservado');
});

prueba('El arranque del Año 2 aplica el factor a todas las líneas del ESF', () => {
  const f = demoFases();
  const b1 = f.fase2.b1;
  igualNum(b1.totalActivo2, 212831.40, 'activo de arranque');
  igualNum(b1.ecuacion2, 0, 'ecuación del arranque');
  let lineas = 0;
  b1.secciones.forEach(s => s.lineas.forEach(l => {
    lineas++;
    igualNum(l.valor2, l.valor1 * b1.factor, 'línea ' + l.cuenta.nombre, 0.02);
  }));
  afirmar(lineas > 30, 'Debe recorrer todas las líneas del ESF: ' + lineas);
});

prueba('El arranque B1 coincide con los comparativos C1', () => {
  const f = demoFases();
  igualNum(f.fase2.b1.totalActivo2, f.fase3.c1.esf.totalActivo, 'B1 = C1', 0.01);
  igualNum(f.fase2.b1.totalPatrimonio2, f.fase3.c1.esf.totalPatrimonio, 'patrimonio B1 = C1', 0.01);
});

prueba('La Fase 3 multiplica todas las líneas del Año 1 por el factor interanual', () => {
  const f = demoFases();
  const c1 = f.fase3.c1;
  afirmar(c1.esf.lineas > 30, 'Líneas comparadas del ESF');
  afirmar(c1.er.lineasContadas > 10, 'Líneas comparadas del ERI');
  afirmar(c1.esf.maxDif <= 0.05, 'Diferencia máxima del ESF: ' + c1.esf.maxDif);
  afirmar(c1.er.maxDif <= 0.05, 'Diferencia máxima del ERI: ' + c1.er.maxDif);
  igualNum(c1.esf.totalActivo, 212831.40, 'activo comparativo', 0.01);
  igualNum(c1.er.subtotales[4].comparativo, -12413.02, 'resultado comparativo', 0.05);
  afirmar(Math.abs(c1.er.difResultado) <= 0.05, 'Diferencia del resultado: ' + c1.er.difResultado);
});

prueba('El procesamiento del Año 2 registra los nuevos estratos', () => {
  const f = demoFases();
  const b2 = f.fase2.b2;
  igual(b2.altas.length, 3, 'Altas de PPE del Año 2');
  igual(b2.estratos.pat.length, 2, 'Movimientos de patrimonio del Año 2');
  igual(b2.estratos.promedio.length, 4, 'Capas a índice promedio');
  igual(b2.estratos.total, 9, 'Total de capas del Año 2');
  igualNum(b2.altas.reduce((s, a) => s + a.costoAjustado, 0), 28231.96, 'Altas reexpresadas', 0.05);
});

prueba('El procesamiento del Año 2 cierra la PPE y el patrimonio', () => {
  const f = demoFases();
  const b2 = f.fase2.b2;
  afirmar(b2.ppe.ok, 'PPE no cierra: ' + b2.ppe.diferencia);
  igualNum(b2.ppe.apertura, 97835.88, 'apertura PPE', 0.02);
  igualNum(b2.ppe.cierre, 122746.31, 'cierre PPE', 0.02);
  igualNum(b2.ppe.depreciacion, 3321.54, 'depreciación reexpresada', 0.02);
  afirmar(b2.patrimonio.ok, 'Patrimonio no cierra: ' + b2.patrimonio.diferencia);
  igualNum(b2.patrimonio.final, 205494.19, 'patrimonio final', 0.02);
  igualNum(b2.patrimonio.final, f.fase2.esf.totalPatrimonioAjust, 'patrimonio contra ESF', 0.02);
});

prueba('El REME del Año 2 es el aplicado al resultado', () => {
  const f = demoFases();
  igualNum(f.fase2.reme.aplicado, -34340.02, 'REME Año 2');
  igualNum(f.fase2.er.reme, f.fase2.reme.aplicado, 'REME en el ERI', 0.005);
  igualNum(f.fase2.esf.ecuacionAjust, 0, 'ESF Año 2 cuadrado');
  igualNum(f.fase2.esf.totalActivoAjust, 212638.19, 'activo Año 2');
});

prueba('La correlación horizontal articula los cuatro estados', () => {
  const f = demoFases();
  afirmar(f.correlacion, 'Sin correlación');
  afirmar(f.correlacion.ok, 'Controles en rojo: ' + f.correlacion.chequeos.filter(c => !c.ok).map(c => c.nombre).join(' · '));
  afirmar(f.correlacion.chequeos.length >= 12, 'Controles insuficientes: ' + f.correlacion.chequeos.length);
  afirmar(f.correlacion.esf.secciones.length >= 5, 'Secciones del ESF comparativo');
  afirmar(f.correlacion.eri.lineas.length > 10, 'Líneas del ERI comparativo');
  afirmar(f.correlacion.emp.filas.length >= 5, 'Filas del EMP comparativo');
  afirmar(f.correlacion.efe.anio2, 'EFE del Año 2');
});

prueba('La vista del flujo muestra las tres fases y el factor interanual', () => {
  A.setEstado(A.estadoDemo());
  A.setFase('resumen');
  const h = A.generate('flujo');
  contiene(h, 'FASE 1', 'Fase 1');
  contiene(h, 'FASE 2', 'Fase 2');
  contiene(h, 'FASE 3', 'Fase 3');
  contiene(h, 'Factor interanual', 'Factor');
  contiene(h, 'Correlación horizontal', 'Correlación');
  contiene(h, '142.217', 'Activo del Año 1');
  contiene(h, 'Abrir correlación horizontal', 'Acceso a la correlación');
});

prueba('Los ocho pasos del flujo se pintan sin valores rotos', () => {
  A.setEstado(A.estadoDemo());
  const pasos = ['a1','a2','a3','b1','b2','b3','c1','corr'];
  for (const p of pasos){
    A.setFase(p);
    const h = A.generate('flujo');
    afirmar(typeof h === 'string' && h.length > 2000, 'Paso ' + p + ' demasiado corto');
    noContiene(h, 'undefined', 'Paso ' + p);
    noContiene(h, 'NaN', 'Paso ' + p);
    noContiene(h, '[object Object]', 'Paso ' + p);
  }
  A.setFase('resumen');
});

prueba('La Fase 1 muestra la depreciación por origen y no los gastos totales', () => {
  A.setEstado(A.estadoDemo());
  A.setFase('a2');
  const h = A.generate('flujo');
  contiene(h, 'Depreciación reexpresada', 'KPI de depreciación');
  contiene(h, '1.865', 'Depreciación reexpresada del Año 1');
  A.setFase('resumen');
});

prueba('La navegación abre el flujo, sus pasos y el manual', () => {
  A.setEstado(A.estadoDemo());
  A.accion('tab', fakeEl({ 'data-tab': 'flujo' }));
  contiene(A.generate(), 'FASE 1', 'La pestaña de flujo');
  A.accion('flujo-paso', fakeEl({ 'data-paso': 'a1', 'data-tab': 'flujo' }));
  contiene(A.generate(), 'Estado de situación financiera reexpresado', 'Paso A1');
  A.accion('tab', fakeEl({ 'data-tab': 'manual' }));
  contiene(A.generate(), 'MANUAL DE USO', 'Manual');
  A.accion('tab', fakeEl({ 'data-tab': 'panel' }));
  contiene(A.generate(), 'Flujo de reexpresión por fases', 'Vuelta al panel');
});

prueba('Formulario: fijar los índices de cierre del flujo', () => {
  A.setEstado(A.estadoDemo());
  campoForm('flujo-idx1', '900');
  campoForm('flujo-idx2', '1350');
  A.accion('flujo-indices', fakeEl({}));
  const e2 = A.getEstado();
  igualNum(e2.indices.filter(x => x.p === '2019-12')[0].v, 900, 'cierre Año 1');
  igualNum(e2.indices.filter(x => x.p === '2020-12')[0].v, 1350, 'cierre Año 2');
  igualNum(A.calcular(e2).fases.factorInteranual, 1.5, 'factor recalculado', 1e-9);
  contiene(A.generate('flujo'), 'Índices actualizados', 'Aviso');
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: captura rápida de saldo del Año 1', () => {
  A.setEstado(A.estadoDemo());
  campoForm('flujo-cuenta', 'c1101');
  campoForm('flujo-valor', '5.000,50');
  campoForm('flujo-origen', '');
  A.accion('flujo-saldo', fakeEl({ 'data-anio': '2019' }));
  igualNum(A.getEstado().cuentas.filter(c => c.id === 'c1101')[0].saldos[2019], 5000.5, 'saldo guardado');
  contiene(A.generate('flujo'), 'guardado', 'Aviso de guardado');
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: alta de PPE con depreciación sugerida', () => {
  A.setEstado(A.estadoDemo());
  const antes = A.getEstado().ppe.length;
  campoForm('flujo-ppe-nombre', 'Equipo de prueba');
  campoForm('flujo-ppe-fecha', '2020-07-01');
  campoForm('flujo-ppe-cat', 'MAQUINARIAS');
  campoForm('flujo-ppe-costo', '1200');
  campoForm('flujo-ppe-vida', '10');
  campoForm('flujo-ppe-dep', '');
  A.accion('flujo-alta-ppe', fakeEl({ 'data-anio': '2020' }));
  const e2 = A.getEstado();
  igual(e2.ppe.length, antes + 1, 'Activo agregado');
  const nuevo = e2.ppe[e2.ppe.length - 1];
  igual(nuevo.nombre, 'Equipo de prueba', 'Nombre');
  igualNum(nuevo.deps[2020], 60, 'Depreciación sugerida de 6 meses', 0.01);
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: baja de PPE y roll-forward del Año 2', () => {
  A.setEstado(A.estadoDemo());
  const est = A.getEstado();
  est.ppe.push({ id: 'zbaja', nombre: 'Activo de baja', categoria: 'MAQUINARIAS', fecha: '2019-01-01',
    costo: 1000, vida: 10, deps: { 2020: 100 } });
  A.setEstado(est);
  campoForm('flujo-baja-id', 'zbaja');
  campoForm('flujo-baja-fecha', '2020-12-31');
  A.accion('flujo-baja-ppe', fakeEl({}));
  const modelo = A.calcular(A.getEstado());
  const f = modelo.fases;
  igual(f.fase2.b2.bajas.length, 1, 'Baja registrada');
  afirmar(f.fase2.b2.ppe.ok, 'La PPE debe cerrar con la baja: ' + f.fase2.b2.ppe.diferencia);
  const reg = modelo.ppe.activos.filter(a => a.id === 'zbaja')[0];
  igualNum(reg.netoPorAnio[2020], 0, 'El activo dado de baja no queda en el cierre');
  A.accion('flujo-baja-quitar', fakeEl({}));
  igual(A.getEstado().ppe.filter(a => a.id === 'zbaja')[0].baja, '', 'La baja se puede retirar');
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: movimiento de patrimonio del Año 2', () => {
  A.setEstado(A.estadoDemo());
  const antes = A.getEstado().patrimonio.length;
  campoForm('flujo-pat-tipo', 'CAPITAL');
  campoForm('flujo-pat-concepto', 'Aporte de prueba');
  campoForm('flujo-pat-fecha', '2020-08-01');
  campoForm('flujo-pat-monto', '2500');
  A.accion('flujo-pat-add', fakeEl({ 'data-anio': '2020' }));
  igual(A.getEstado().patrimonio.length, antes + 1, 'Movimiento agregado');
  igual(A.getEstado().patrimonio[A.getEstado().patrimonio.length - 1].concepto, 'Aporte de prueba', 'Concepto');
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: nuevo estrato no monetario del Año 2', () => {
  A.setEstado(A.estadoDemo());
  campoForm('flujo-estrato-cuenta', 'c1306');
  campoForm('flujo-estrato-origen', '2020-04');
  A.accion('flujo-estrato', fakeEl({}));
  const c = A.getEstado().cuentas.filter(x => x.id === 'c1306')[0];
  igual(c.origen, '2020-04', 'Origen');
  igual(c.metodo, 'ORIGEN', 'Método');
  const f = A.calcular(A.getEstado()).fases;
  afirmar(f.fase2.b2.estratos.cuentas.some(x => /Otros Activos No Corrientes/.test(x.nombre)), 'El estrato debe aparecer en B2');
  A.setEstado(A.estadoDemo());
});

prueba('Formulario: método del REME y alerta del método monetario', () => {
  A.setEstado(A.estadoDemo());
  campoForm('flujo-reme-metodo', 'MONETARIO');
  A.accion('flujo-reme', fakeEl({}));
  igual(A.getEstado().parametros.metodoREME, 'MONETARIO', 'Método aplicado');
  const r = A.calcular(A.getEstado());
  afirmar(r.alertas.some(a => a.codigo === 'REME_MONETARIO'), 'Debe alertar REME_MONETARIO');
  campoForm('flujo-reme-metodo', 'SALDO');
  A.accion('flujo-reme', fakeEl({}));
  igual(A.getEstado().parametros.metodoREME, 'SALDO', 'Método restituido');
  A.setEstado(A.estadoDemo());
});

prueba('El libro de fases es un ZIP válido con las ocho hojas', () => {
  const modelo = A.calcular(A.estadoDemo());
  const bytes = A.libroFasesXLSX(A.estadoDemo(), modelo);
  afirmar(bytes && bytes.length > 40000, 'Libro demasiado pequeño: ' + (bytes && bytes.length));
  const entradas = leerZip(Buffer.from(bytes));
  const hojas = entradas.filter(e => e.nombre.indexOf('xl/worksheets/sheet') === 0);
  igual(hojas.length, 8, 'Cantidad de hojas de fases');
  const wb = entradas.filter(e => e.nombre === 'xl/workbook.xml')[0].datos.toString('utf8');
  for (const n of ['Resumen de fases', 'A1 ESF', 'A1 ERI', 'A1 REME', 'B1 Arranque', 'B2 Procesamiento', 'C1 Comparativos', 'Correlación']){
    contiene(wb, 'name="' + n + '"', 'Hoja ' + n);
  }
  for (const e of entradas){
    igual(A.crc32(e.datos), e.crc, 'CRC de ' + e.nombre);
    igual(e.datos.length, e.uncomp, 'Tamaño de ' + e.nombre);
  }
  const todo = hojas.map(e => e.datos.toString('utf8')).join(' ');
  contiene(todo, 'FASE 1', 'Fase 1 en el libro');
  contiene(todo, 'FASE 2', 'Fase 2 en el libro');
  contiene(todo, 'FASE 3', 'Fase 3 en el libro');
  contiene(todo, 'CORRELACIÓN', 'Correlación en el libro');
  contiene(todo, '212831.4', 'Arranque en el libro');
  if (!existsSync(SALIDA)) mkdirSync(SALIDA, { recursive: true });
  writeFileSync(join(SALIDA, 'fases-demostracion.xlsx'), Buffer.from(bytes));
  afirmar(existsSync(join(SALIDA, 'fases-demostracion.xlsx')), 'No se escribió el libro de fases');
});

prueba('El manual integrado se genera con todas sus secciones', () => {
  A.setEstado(A.estadoDemo());
  const h = A.generate('manual');
  contiene(h, 'MANUAL DE USO', 'Portada');
  contiene(h, 'Flujo de tres fases', 'Arquitectura');
  contiene(h, 'Formularios de trabajo', 'Formularios');
  contiene(h, 'Cómo leer los resultados', 'Resultados');
  contiene(h, 'Glosario', 'Glosario');
  contiene(h, 'Límites y criterio profesional', 'Límites');
  noContiene(h, 'undefined', 'Manual');
  noContiene(h, 'https://', 'Sin enlaces externos');
});

prueba('El archivo MANUAL.md existe y documenta el flujo', () => {
  const ruta = join(aqui, '..', 'MANUAL.md');
  afirmar(existsSync(ruta), 'No existe MANUAL.md');
  const md = readFileSync(ruta, 'utf8');
  afirmar(md.length > 8000, 'MANUAL.md demasiado corto: ' + md.length);
  for (const s of ['Flujo de tres fases', 'A1', 'B1', 'C1', 'Formularios', 'Glosario', 'Límites']){
    contiene(md, s, 'MANUAL.md debe contener ' + s);
  }
});

prueba('El panel ofrece el flujo y el estado de las fases', () => {
  A.setEstado(A.estadoDemo());
  const h = A.generate('panel');
  contiene(h, 'Flujo de reexpresión por fases', 'Tarjeta del flujo');
  contiene(h, 'Abrir el flujo guiado', 'Acceso');
  contiene(h, 'Factor interanual', 'Factor');
  noContiene(h, 'undefined', 'Panel');
});

prueba('El flujo alerta cuando falta el ejercicio comparativo', () => {
  const e2 = A.estadoDemo();
  e2.anios = [2020];
  const f = A.calcular(e2).fases;
  igual(f.a1, null, 'Sin Año 1');
  afirmar(f.alertas.some(a => a.codigo === 'FASE_SIN_COMPARATIVO'), 'Debe alertar FASE_SIN_COMPARATIVO');
  igual(f.ok, false, 'Flujo no operativo');
});

prueba('El flujo alerta cuando falta el índice de cierre del Año 1', () => {
  const e2 = A.estadoDemo();
  e2.indices = e2.indices.filter(x => x.p !== '2019-12');
  const f = A.calcular(e2).fases;
  afirmar(f.alertas.some(a => a.codigo === 'FASE_INDICE_A1'), 'Debe alertar FASE_INDICE_A1');
});

prueba('El flujo detecta ejercicios no consecutivos', () => {
  const e2 = A.estadoDemo();
  e2.anios = [2018, 2020];
  e2.empresa.cierre = '2020-12-31';
  const f = A.calcular(e2).fases;
  afirmar(f.alertas.some(a => a.codigo === 'FASE_ANIOS_NO_CONSECUTIVOS'), 'Debe alertar FASE_ANIOS_NO_CONSECUTIVOS');
});

prueba('El flujo se pinta con datos incompletos sin romper la interfaz', () => {
  const vacio = A.normalizarEstado({ empresa: { cierre: '2021-12-31', nombre: 'X' }, anios: [2021], indices: [], cuentas: [], ppe: [], patrimonio: [] });
  A.setEstado(vacio);
  for (const p of ['resumen', 'a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'c1', 'corr']){
    A.setFase(p);
    const h = A.generate('flujo');
    afirmar(typeof h === 'string' && h.length > 300, 'Paso ' + p + ' vacío');
    noContiene(h, 'undefined', 'Paso ' + p + ' vacío');
    noContiene(h, 'NaN', 'Paso ' + p + ' vacío');
  }
  A.setFase('resumen');
  A.setEstado(A.estadoDemo());
});

const ancho = '='.repeat(74);
console.log(ancho);
console.log('AUDITORÍA · REME — AJUSTE POR INFLACIÓN · SECCIÓN 31 NIIF PARA LAS PYMES');
console.log(ancho);
for (const p of pruebas) {
  console.log((p.ok ? '  OK   ' : '  FALLA') + '  ' + p.nombre + (p.ok ? '' : '\n          ' + p.error));
}
console.log(ancho);
console.log('Resultado: ' + (pruebas.length - fallos) + '/' + pruebas.length + ' pruebas correctas' + (fallos ? ' — ' + fallos + ' FALLOS' : ''));
console.log(ancho);
process.exit(fallos ? 1 : 0);







