// Emite licencias y credenciales maestras firmadas para REME.
// La clave privada NO viaja en el producto ni en el repositorio.
//
// Uso:
//   node herramientas/licencias-reme.mjs licencia --rif J-12345678-9 --anio 2024
//   node herramientas/licencias-reme.mjs suscripcion --rif J-12345678-9 --anios 2022,2023,2024
//   node herramientas/licencias-reme.mjs maestro --titular "Alejandro Carnevali"
//   node herramientas/licencias-reme.mjs precio --tasa-bcv 36,50
//
// La ruta de la clave privada se puede cambiar con REME_LICENCIAS_CLAVE.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { randomBytes, sign, createPrivateKey } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CLAVE_POR_DEFECTO = join(AQUI, '..', '..', '_secretos', 'reme-licencias', 'privada.pem');
const CLAVE = process.env.REME_LICENCIAS_CLAVE || CLAVE_POR_DEFECTO;
const TASA_URL = process.env.REME_TASA_BCV_URL || 'https://reme31.vercel.app/api/tasa-bcv';
const PRECIO_USD = 40;
const PRECIO_SUSCRIPCION_USD = 90;

function uso(msg) {
  if (msg) console.error('Error: ' + msg);
  console.error(`
Uso:
  node herramientas/licencias-reme.mjs licencia --rif J-12345678-9 --anio 2024 [--tasa-bcv 36.50] [--monto-usd 40] [--titular "Cliente"] [--nota "Pago Móvil 123"]
  node herramientas/licencias-reme.mjs suscripcion --rif J-12345678-9 --anios 2022,2023,2024 [--tasa-bcv 36.50] [--titular "Cliente"]
  node herramientas/licencias-reme.mjs maestro [--titular "Alejandro Carnevali"] [--usuario cliente@empresa.com] [--usuario-id u...]
  node herramientas/licencias-reme.mjs precio [--plan 3] [--tasa-bcv 36.50] [--monto-usd 90]

Si omite --tasa-bcv, se consulta la tasa BCV vigente en el servicio de REME.
Variables opcionales:
  REME_LICENCIAS_CLAVE = ruta absoluta a la clave privada PKCS8 PEM.
  REME_TASA_BCV_URL = URL del servicio de tasa BCV (por defecto https://reme31.vercel.app/api/tasa-bcv).
`);
  process.exit(1);
}

function arg(nombre) {
  const i = process.argv.indexOf('--' + nombre);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : '';
}
function numero(valor, nombre) {
  let s = String(valor || '').trim().replace(/\s/g, '');
  if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.')
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/,/g, '');
  } else if (s.indexOf(',') >= 0) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  if (!isFinite(n) || n <= 0) uso('«' + nombre + '» debe ser un número mayor que cero.');
  return n;
}
function normalizarRif(valor) {
  const r = String(valor || '').trim().toUpperCase().replace(/\s+/g, '');
  if (r.length < 3) uso('Indique el RIF de la entidad con --rif.');
  return r;
}
function anioValido(valor) {
  const y = Number(valor);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) uso('Indique un ejercicio válido con --anio (2000-2100).');
  return y;
}
function aniosSuscripcion(valor) {
  const anios = String(valor || '').split(/[,\s;]+/).filter(Boolean).map(Number);
  if (anios.length !== 3 || anios.some((y) => !Number.isInteger(y) || y < 2000 || y > 2100)) {
    uso('Indique exactamente 3 ejercicios con --anios, por ejemplo 2022,2023,2024.');
  }
  anios.sort((a, b) => a - b);
  if (anios[1] !== anios[0] + 1 || anios[2] !== anios[1] + 1) {
    uso('La suscripción de 3 períodos requiere tres ejercicios consecutivos.');
  }
  return anios;
}
async function obtenerTasaBcv() {
  try {
    const respuesta = await fetch(TASA_URL, { headers:{ accept:'application/json' } });
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
    const datos = await respuesta.json();
    const valor = Number(datos && datos.valor);
    if (!Number.isFinite(valor) || valor <= 0 || valor >= 1e7) throw new Error('Respuesta sin tasa válida');
    return {
      valor: Math.round(valor * 10000) / 10000,
      fecha: datos.fecha ? String(datos.fecha) : '',
      fuente: datos.fuente ? String(datos.fuente) : 'BCV'
    };
  } catch (error) {
    uso('No se pudo obtener la tasa BCV automáticamente (' + (error && error.message ? error.message : error) +
      '). Indique --tasa-bcv o revise REME_TASA_BCV_URL.');
  }
}
function leerClave() {
  if (!existsSync(CLAVE)) {
    uso('No se encontró la clave privada en ' + CLAVE + '. Configure REME_LICENCIAS_CLAVE.');
  }
  return createPrivateKey(readFileSync(CLAVE));
}
function firmar(payload) {
  const bytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const firma = sign('sha256', bytes, { key: leerClave(), dsaEncoding: 'ieee-p1363' });
  return 'REME1.' + bytes.toString('hex') + '.' + firma.toString('hex');
}
function registrar(nombre, linea) {
  try {
    appendFileSync(join(dirname(CLAVE), nombre), JSON.stringify(linea) + '\n', 'utf8');
  } catch (e) { /* registro local opcional */ }
}

const orden = process.argv[2] || '';
if (orden === 'precio') {
  const tasa = arg('tasa-bcv') ? numero(arg('tasa-bcv'), 'tasa-bcv') : (await obtenerTasaBcv()).valor;
  const monto = arg('monto-usd') ? numero(arg('monto-usd'), 'monto-usd') : (arg('plan') === '3' ? PRECIO_SUSCRIPCION_USD : PRECIO_USD);
  const bolivares = Math.round(monto * tasa * 100) / 100;
  console.log('USD ' + monto.toFixed(2) + ' × Bs ' + tasa.toFixed(2) + ' = Bs ' + bolivares.toLocaleString('es-VE', { minimumFractionDigits:2, maximumFractionDigits:2 }));
  process.exit(0);
}

if (orden === 'maestro') {
  const titular = arg('titular') || 'Alejandro Carnevali';
  const payload = {
    v: 1, tipo: 'MAESTRO', titular,
    usuario: String(arg('usuario') || '').trim().toLowerCase(),
    usuarioId: String(arg('usuario-id') || '').trim(),
    emitida: new Date().toISOString().slice(0, 10),
    id: randomBytes(6).toString('hex')
  };
  const codigo = firmar(payload);
  registrar('maestro.jsonl', { fecha: new Date().toISOString(), payload, codigo });
  console.log(codigo);
  console.error('\nCredencial maestra firmada. Péguela en REME → Acceso y usuarios → Credencial de maestro. ' +
    'Si no la ata a un usuario, se vinculará a la cuenta que la active.');
  process.exit(0);
}

if (orden === 'licencia') {
  const rif = normalizarRif(arg('rif'));
  const anio = anioValido(arg('anio'));
  const automatica = !arg('tasa-bcv') ? await obtenerTasaBcv() : null;
  const tasa = automatica ? automatica.valor : numero(arg('tasa-bcv'), 'tasa-bcv');
  const monto = arg('monto-usd') ? numero(arg('monto-usd'), 'monto-usd') : PRECIO_USD;
  const bolivares = Math.round(monto * tasa * 100) / 100;
  const payload = {
    v: 1, tipo: 'LICENCIA', rif, anio,
    montoUSD: Math.round(monto * 100) / 100,
    tasaBCV: tasa, bolivares, tasaFecha: automatica ? automatica.fecha : '',
    tasaFuente: automatica ? automatica.fuente : 'Tasa indicada al emitir',
    titular: arg('titular') || '',
    nota: arg('nota') || '', emitida: new Date().toISOString().slice(0, 10),
    id: randomBytes(6).toString('hex')
  };
  const codigo = firmar(payload);
  registrar('licencias-emitidas.jsonl', { fecha: new Date().toISOString(), payload, codigo });
  console.log(codigo);
  console.error('\nLicencia ' + anio + ' · RIF ' + rif + ' · USD ' + monto.toFixed(2) +
    ' × Bs ' + tasa.toFixed(2) + ' = Bs ' + bolivares.toLocaleString('es-VE', { minimumFractionDigits:2, maximumFractionDigits:2 }));
  process.exit(0);
}

if (orden === 'suscripcion') {
  const rif = normalizarRif(arg('rif'));
  const anios = aniosSuscripcion(arg('anios'));
  const automatica = !arg('tasa-bcv') ? await obtenerTasaBcv() : null;
  const tasa = automatica ? automatica.valor : numero(arg('tasa-bcv'), 'tasa-bcv');
  const monto = arg('monto-usd') ? numero(arg('monto-usd'), 'monto-usd') : PRECIO_SUSCRIPCION_USD;
  if (monto < PRECIO_SUSCRIPCION_USD) uso('La suscripción de 3 períodos tiene un mínimo de USD ' + PRECIO_SUSCRIPCION_USD + '.');
  const bolivares = Math.round(monto * tasa * 100) / 100;
  const payload = {
    v: 1, tipo: 'SUSCRIPCION', rif, anios, anio: anios[2],
    montoUSD: Math.round(monto * 100) / 100,
    tasaBCV: tasa, bolivares, tasaFecha: automatica ? automatica.fecha : '',
    tasaFuente: automatica ? automatica.fuente : 'Tasa indicada al emitir',
    titular: arg('titular') || '',
    nota: arg('nota') || '', emitida: new Date().toISOString().slice(0, 10),
    id: randomBytes(6).toString('hex')
  };
  const codigo = firmar(payload);
  registrar('licencias-emitidas.jsonl', { fecha: new Date().toISOString(), payload, codigo });
  console.log(codigo);
  console.error('\nSuscripción 3 períodos ' + anios.join(', ') + ' · RIF ' + rif + ' · USD ' + monto.toFixed(2) +
    ' × Bs ' + tasa.toFixed(2) + ' = Bs ' + bolivares.toLocaleString('es-VE', { minimumFractionDigits:2, maximumFractionDigits:2 }));
  process.exit(0);
}

uso('Indique una orden: licencia, suscripcion, maestro o precio.');
