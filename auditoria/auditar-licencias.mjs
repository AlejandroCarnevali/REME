// Auditoría del backend de licencias REME: schema, órdenes, Telegram, entitlements y panel master.
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { crearManejador } from '../api/licencias/[...path].mjs';
import { abrirDbLicencias } from '../api/_lib/licencias-db.mjs';
import { reiniciarCacheTasaBcv } from '../api/_lib/tasa-bcv.mjs';

const pruebas = [];
const afirmar = (ok, mensaje) => { if (!ok) throw new Error(mensaje || 'Comprobación fallida'); };
const igual = (a, b, mensaje) => { if (a !== b) throw new Error((mensaje || 'Valor incorrecto') + ': esperado ' + b + ', obtenido ' + a); };
const prueba = async (nombre, fn) => {
  try { await fn(); pruebas.push({ nombre, ok: true }); console.log('  OK     ' + nombre); }
  catch (error) { pruebas.push({ nombre, ok: false, error }); console.log('  FALLA  ' + nombre + '\n         ' + (error && error.message ? error.message : error)); }
};

const par = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = par.publicKey.export({ format: 'jwk' });
const publicaHex = Buffer.from(jwk.x, 'base64url').toString('hex') + Buffer.from(jwk.y, 'base64url').toString('hex');
process.env.REME_LICENSE_PUBLIC_KEY = publicaHex;
function firmar(payload) {
  const bytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const firma = sign('sha256', bytes, { key: par.privateKey, dsaEncoding: 'ieee-p1363' });
  return 'REME1.' + bytes.toString('hex') + '.' + firma.toString('hex');
}
const master = firmar({ v: 1, tipo: 'MAESTRO', titular: 'Auditoría', id: 'm-audit', emitida: '2026-12-30' });

const llamadas = [];
const fetchPrueba = async (url, opciones = {}) => {
  llamadas.push({ url: String(url), opciones });
  if (String(url).includes('dolarapi.com')) {
    return { ok: true, json: async () => ({ promedio: 950.65, fechaActualizacion: '2026-12-30T00:00:00-04:00' }) };
  }
  if (String(url).includes('api.telegram.org')) {
    return { ok: true, json: async () => ({ ok: true, result: { message_id: 42 } }) };
  }
  return { ok: false, status: 404, json: async () => ({}) };
};

const env = {
  TELEGRAM_BOT_TOKEN: '123456:TEST',
  TELEGRAM_ADMIN_CHAT_ID: '-1001234567890',
  REME_PUBLIC_URL: 'https://reme31.vercel.app',
  REME_BANK_PAGO_MOVIL_BANCO: 'Banco de Venezuela',
  REME_BANK_PAGO_MOVIL_TELEFONO: '04141234567',
  REME_BANK_PAGO_MOVIL_CEDULA: 'V-12345678',
  REME_BANK_PAGO_MOVIL_TITULAR: 'Alejandro Carnevali',
  REME_BANK_TRANSFERENCIA_BANCO: 'Banesco',
  REME_BANK_TRANSFERENCIA_CUENTA: '0134-0000-00-0000000000',
  REME_BANK_TRANSFERENCIA_CEDULA: 'J-12345678-9',
  REME_BANK_TRANSFERENCIA_TITULAR: 'REME'
};

const db = await abrirDbLicencias(':memory:');
reiniciarCacheTasaBcv();
const manejar = crearManejador({ db, fetchImpl: fetchPrueba, env });

function peticion(method, url, body, headers = {}) {
  const texto = body === undefined ? '' : JSON.stringify(body);
  return {
    method,
    url,
    headers: { 'content-type': 'application/json', ...headers },
    async *[Symbol.asyncIterator]() {
      if (texto) yield Buffer.from(texto, 'utf8');
    }
  };
}
async function llamar(method, url, body, headers) {
  const res = {
    statusCode: 0,
    headers: {},
    body: '',
    writableEnded: false,
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v; },
    end(x) { this.body = x === undefined || x === null ? '' : String(x); this.writableEnded = true; }
  };
  await manejar(peticion(method, url, body, headers), res);
  let datos = null;
  try { datos = JSON.parse(res.body); } catch (e) {}
  return { status: res.statusCode, body: res.body, datos };
}

const RIF = 'j-12345678-9';
const RIF_NORM = 'J123456789';
let orden1 = null;
let orden3 = null;
let ordenRechazo = null;

await prueba('La migración crea license_orders, entitlements y trial_grants', async () => {
  const r = await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('license_orders','entitlements','trial_grants') ORDER BY name");
  igual(r.rows.map((x) => x.name).join(','), 'entitlements,license_orders,trial_grants', 'Tablas');
  const idx = await db.execute("PRAGMA index_list('license_orders')");
  afirmar(idx.rows.some((x) => String(x.unique) === '1'), 'Debe existir un índice único');
});

await prueba('La configuración devuelve planes, banco de Pago Móvil, transferencia y tasa', async () => {
  const r = await llamar('GET', '/api/licencias/config');
  igual(r.status, 200, 'HTTP');
  afirmar(r.datos.planes.some((p) => p.id === 'single_year' && p.amountUSD === 40), 'Plan anual');
  afirmar(r.datos.planes.some((p) => p.id === 'three_years' && p.amountUSD === 90), 'Plan de 3 años');
  afirmar(r.datos.prueba && r.datos.prueba.amountUSD === 0 && r.datos.prueba.years === 1, 'Prueba gratuita 1 ejercicio económico comparativo');
  igual(r.datos.bancos.pago_movil.banco, 'Banco de Venezuela', 'Banco Pago Móvil');
  igual(r.datos.bancos.transferencia.cuenta, '0134-0000-00-0000000000', 'Cuenta transferencia');
  igual(r.datos.tasa.valor, 950.65, 'Tasa BCV');
});

await prueba('El panel master rechaza una petición sin credencial', async () => {
  const r = await llamar('GET', '/api/licencias/admin/orders');
  igual(r.status, 401, 'HTTP');
});

await prueba('Crear orden anual congela tasa, monto en Bs y dispara Telegram', async () => {
  llamadas.length = 0;
  const r = await llamar('POST', '/api/licencias/ordenes', {
    rif: RIF, entity_name: 'Empresa Prueba, C.A.', plan_type: 'single_year', fiscal_year_start: 2024,
    payment_method: 'pago_movil', source_bank: 'banco de venezuela', reference_last6: '001234',
    payment_date: '2026-12-30', user_id: 'u-local', user_name: 'Juan Pérez', user_email: 'juan@empresa.com'
  });
  igual(r.status, 201, 'HTTP');
  orden1 = r.datos.order;
  igual(orden1.rif, RIF_NORM, 'RIF normalizado');
  igual(orden1.plan_type, 'single_year', 'Plan');
  igual(orden1.fiscal_year_start, 2024, 'Inicio');
  igual(orden1.fiscal_year_end, 2024, 'Fin');
  igual(orden1.amount_usd, 40, 'USD');
  igual(orden1.bcv_rate, 950.65, 'Tasa congelada');
  igual(orden1.amount_ves, 38026, 'Bs');
  igual(orden1.status, 'pending_verification', 'Estado');
  igual(orden1.source_bank, 'BANCO DE VENEZUELA', 'Banco normalizado');
  const tg = llamadas.find((x) => x.url.includes('api.telegram.org'));
  afirmar(tg, 'Debe llamar a Telegram');
  const cuerpo = JSON.parse(tg.opciones.body);
  igual(cuerpo.chat_id, '-1001234567890', 'Chat');
  afirmar(cuerpo.text.includes('Nuevo pago reportado en REME'), 'Alerta');
  afirmar(cuerpo.text.includes(RIF_NORM), 'RIF en mensaje');
  afirmar(cuerpo.text.includes('Pago Móvil'), 'Método');
  afirmar(cuerpo.text.includes('001234'), 'Referencia');
  afirmar(cuerpo.text.includes('USD 40'), 'Monto USD');
  afirmar(cuerpo.text.includes('950,65'), 'Tasa');
  afirmar(cuerpo.text.includes('/master/licencias?order=' + orden1.id), 'Enlace al panel');
});

await prueba('El mismo comprobante no se puede reportar dos veces', async () => {
  const r = await llamar('POST', '/api/licencias/ordenes', {
    rif: RIF, plan_type: 'single_year', fiscal_year_start: 2024,
    payment_method: 'pago_movil', source_bank: 'BANCO DE VENEZUELA', reference_last6: '001234',
    payment_date: '2026-12-30'
  });
  igual(r.status, 409, 'HTTP');
  igual(r.datos.codigo, 'COMPROBANTE_DUPLICADO', 'Código');
});

await prueba('Crear orden de 3 ejercicios consecutivos por USD 90', async () => {
  const r = await llamar('POST', '/api/licencias/ordenes', {
    rif: RIF, entity_name: 'Empresa Prueba, C.A.', plan_type: 'three_years', fiscal_year_start: 2024,
    payment_method: 'transferencia', source_bank: 'Banesco', reference_last6: '998877',
    payment_date: '2026-12-30'
  });
  igual(r.status, 201, 'HTTP');
  orden3 = r.datos.order;
  igual(orden3.fiscal_year_start, 2024, 'Inicio');
  igual(orden3.fiscal_year_end, 2026, 'Fin');
  igual(orden3.amount_usd, 90, 'USD');
  igual(orden3.amount_ves, 85558.5, 'Bs');
});

await prueba('La consulta de la orden pendiente no muestra derechos aún', async () => {
  const r = await llamar('GET', '/api/licencias/ordenes/' + orden1.id);
  igual(r.status, 200, 'HTTP');
  igual(r.datos.order.status, 'pending_verification', 'Estado');
  igual(r.datos.entitlements.length, 0, 'Sin entitlements');
});

await prueba('Aprobar exige credencial maestra firmada', async () => {
  const r = await llamar('POST', '/api/licencias/admin/orders/' + orden1.id + '/approve');
  igual(r.status, 401, 'HTTP');
});

await prueba('Aprobar activa el ejercicio único y los 3 ejercicios', async () => {
  const r1 = await llamar('POST', '/api/licencias/admin/orders/' + orden1.id + '/approve', {}, { Authorization: 'Bearer ' + master });
  igual(r1.status, 200, 'HTTP anual');
  igual(r1.datos.order.status, 'approved', 'Estado anual');
  igual(r1.datos.order.verified_by, 'master:m-audit', 'Verificador');
  igual(r1.datos.entitlements.length, 1, 'Un entitlement');
  igual(r1.datos.entitlements[0].fiscal_year, 2024, 'Año anual');
  const r3 = await llamar('POST', '/api/licencias/admin/orders/' + orden3.id + '/approve', {}, { Authorization: 'Bearer ' + master });
  igual(r3.status, 200, 'HTTP pack');
  igual(r3.datos.entitlements.length, 3, 'Tres entitlements');
  igual(r3.datos.entitlements.map((e) => e.fiscal_year).join(','), '2024,2025,2026', 'Años del pack');
  afirmar(r3.datos.entitlements.every((e) => e.status === 'active' && e.includes_comparative), 'Estado y comparativos');
});

await prueba('El pack de 3 ejercicios puede empezar en cualquier año (2022–2024)', async () => {
  const r = await llamar('POST', '/api/licencias/ordenes', {
    rif: 'J-22222222-2', plan_type: 'three_years', fiscal_year_start: 2022,
    payment_method: 'transferencia', source_bank: 'Mercantil', reference_last6: '554433',
    payment_date: '2026-12-30'
  });
  igual(r.status, 201, 'Creación');
  igual(r.datos.order.fiscal_year_start, 2022, 'Inicio elegido');
  igual(r.datos.order.fiscal_year_end, 2024, 'Fin calculado');
  const a = await llamar('POST', '/api/licencias/admin/orders/' + r.datos.order.id + '/approve', {}, { Authorization: 'Bearer ' + master });
  igual(a.status, 200, 'Aprobación');
  igual(a.datos.entitlements.map((e) => e.fiscal_year).join(','), '2022,2023,2024', 'Años del pack elegido');
});

await prueba('La prueba gratuita 1 ejercicio económico comparativo se activa una sola vez por usuario y RIF', async () => {
  const r = await llamar('POST', '/api/licencias/prueba', {
    rif: 'J-11111111-1', fiscal_year: 2023, user_id: 'u-prueba', user_email: 'Prueba@Empresa.com',
    user_name: 'Usuario Prueba', entity_name: 'Empresa Prueba'
  });
  igual(r.status, 201, 'Activación de prueba');
  afirmar(r.datos.prueba && r.datos.prueba.rif === 'J111111111', 'RIF de la prueba');
  igual(r.datos.entitlements[0].plan_type, 'trial', 'Plan de prueba');
  igual(r.datos.entitlements[0].fiscal_year, 2023, 'Año de prueba');
  const e = await llamar('GET', '/api/licencias/entitlements?rif=' + encodeURIComponent('J-11111111-1') + '&anio=2023');
  igual(e.status, 200, 'Consulta');
  afirmar(e.datos.entitlements.some((x) => x.plan_type === 'trial' && x.fiscal_year === 2023), 'Derecho de prueba visible');
  const mismoUsuario = await llamar('POST', '/api/licencias/prueba', {
    rif: 'J-33333333-3', fiscal_year: 2023, user_email: 'prueba@empresa.com'
  });
  igual(mismoUsuario.status, 409, 'Mismo usuario, otro RIF');
  igual(mismoUsuario.datos.codigo, 'PRUEBA_USADA', 'Código de prueba usada');
  const otroUsuario = await llamar('POST', '/api/licencias/prueba', {
    rif: 'J-11111111-1', fiscal_year: 2024, user_email: 'otro@empresa.com'
  });
  igual(otroUsuario.status, 409, 'Otro usuario, mismo RIF');
  const otroAnio = await llamar('POST', '/api/licencias/prueba', {
    rif: 'J-11111111-1', fiscal_year: 2024, user_email: 'prueba@empresa.com'
  });
  igual(otroAnio.status, 409, 'Mismo usuario y RIF, otro año');
});

await prueba('El master puede listar las pruebas gratuitas y solo con credencial', async () => {
  const sin = await llamar('GET', '/api/licencias/admin/trials');
  igual(sin.status, 401, 'Sin credencial');
  const r = await llamar('GET', '/api/licencias/admin/trials', undefined, { Authorization: 'Bearer ' + master });
  igual(r.status, 200, 'Con credencial');
  afirmar(r.datos.trials.length === 1, 'Una prueba listada');
  igual(r.datos.trials[0].fiscal_year, 2023, 'Año listado');
  igual(r.datos.trials[0].rif, 'J111111111', 'RIF listado');
});

await prueba('Los derechos activos se consultan por RIF y año', async () => {
  const r = await llamar('GET', '/api/licencias/entitlements?rif=' + encodeURIComponent(RIF) + '&anio=2025');
  igual(r.status, 200, 'HTTP');
  igual(r.datos.entitlements.length, 1, 'Derecho 2025');
  igual(r.datos.entitlements[0].fiscal_year, 2025, 'Año');
  const fuera = await llamar('GET', '/api/licencias/entitlements?rif=' + encodeURIComponent(RIF) + '&anio=2030');
  igual(fuera.datos.entitlements.length, 0, 'Año fuera');
  const otra = await llamar('GET', '/api/licencias/entitlements?rif=J-99999999-9&anio=2024');
  igual(otra.datos.entitlements.length, 0, 'Otro RIF');
});

await prueba('Rechazar guarda el motivo y el cliente lo consulta', async () => {
  const r = await llamar('POST', '/api/licencias/ordenes', {
    rif: RIF, plan_type: 'single_year', fiscal_year_start: 2024,
    payment_method: 'pago_movil', source_bank: 'Bancamiga', reference_last6: '111222',
    payment_date: '2026-12-30'
  });
  igual(r.status, 201, 'Creación');
  ordenRechazo = r.datos.order;
  const rr = await llamar('POST', '/api/licencias/admin/orders/' + ordenRechazo.id + '/reject',
    { rejection_reason: 'Referencia no encontrada' }, { Authorization: 'Bearer ' + master });
  igual(rr.status, 200, 'Rechazo');
  igual(rr.datos.order.status, 'rejected', 'Estado');
  igual(rr.datos.order.rejection_reason, 'Referencia no encontrada', 'Motivo');
  const estado = await llamar('GET', '/api/licencias/ordenes/' + ordenRechazo.id);
  igual(estado.datos.order.rejection_reason, 'Referencia no encontrada', 'Motivo visible');
  const reap = await llamar('POST', '/api/licencias/admin/orders/' + ordenRechazo.id + '/approve', {}, { Authorization: 'Bearer ' + master });
  igual(reap.status, 409, 'No se aprueba una rechazada');
});

await prueba('Un maestro falso no puede aprobar', async () => {
  const falso = firmar({ v: 1, tipo: 'MAESTRO', titular: 'Falso', id: 'falso' });
  const alterado = falso.slice(0, -2) + (falso.slice(-2) === '00' ? 'ff' : '00');
  const r = await llamar('GET', '/api/licencias/admin/orders', undefined, { Authorization: 'Bearer ' + alterado });
  igual(r.status, 401, 'HTTP');
});

await prueba('El listado master filtra por estado', async () => {
  const r = await llamar('GET', '/api/licencias/admin/orders?status=approved', undefined, { Authorization: 'Bearer ' + master });
  igual(r.status, 200, 'HTTP');
  afirmar(r.datos.orders.length >= 2, 'Debe listar aprobadas');
  afirmar(r.datos.orders.every((o) => o.status === 'approved'), 'Solo aprobadas');
});

await prueba('El master puede enviar un mensaje de prueba a Telegram', async () => {
  const sin = await llamar('POST', '/api/licencias/admin/telegram-test', {});
  igual(sin.status, 401, 'Sin credencial');
  llamadas.length = 0;
  const r = await llamar('POST', '/api/licencias/admin/telegram-test', {}, { Authorization: 'Bearer ' + master });
  igual(r.status, 200, 'Con credencial');
  afirmar(r.datos.ok && r.datos.message_id === 42, 'Respuesta de Telegram');
  const tg = llamadas.find((x) => x.url.includes('api.telegram.org'));
  afirmar(tg, 'Debe llamar a Telegram');
  const cuerpo = JSON.parse(tg.opciones.body);
  afirmar(cuerpo.text.includes('Prueba de conexión REME'), 'Mensaje de prueba');
  afirmar(cuerpo.text.includes('/master/licencias'), 'Enlace al panel');
});

await prueba('Las rutas alias de un solo segmento funcionan (necesarias en Vercel)', async () => {
  const o = await llamar('GET', '/api/licencias/orden?id=' + orden1.id);
  igual(o.status, 200, 'GET /orden');
  igual(o.datos.order.id, orden1.id, 'Orden por query');
  const sin = await llamar('GET', '/api/licencias/admin-orders');
  igual(sin.status, 401, 'Admin-orders sin credencial');
  const lista = await llamar('GET', '/api/licencias/admin-orders?status=approved', undefined, { Authorization: 'Bearer ' + master });
  igual(lista.status, 200, 'GET /admin-orders');
  const pruebas = await llamar('GET', '/api/licencias/admin-trials', undefined, { Authorization: 'Bearer ' + master });
  igual(pruebas.status, 200, 'GET /admin-trials');
  const aprobar = await llamar('POST', '/api/licencias/admin-approve?id=' + orden1.id, {}, { Authorization: 'Bearer ' + master });
  igual(aprobar.status, 200, 'POST /admin-approve');
  const rechazar = await llamar('POST', '/api/licencias/admin-reject?id=' + ordenRechazo.id, { rejection_reason: 'Motivo alias' }, { Authorization: 'Bearer ' + master });
  igual(rechazar.status, 200, 'POST /admin-reject');
  const telegram = await llamar('POST', '/api/licencias/admin-telegram-test', {}, { Authorization: 'Bearer ' + master });
  igual(telegram.status, 200, 'POST /admin-telegram-test');
});

await prueba('El panel master y la ruta /master/licencias están publicados', () => {
  const panel = readFileSync(new URL('../master.html', import.meta.url), 'utf8');
  afirmar(panel.includes('Aprobar y Activar'), 'Botón Aprobar y Activar');
  afirmar(panel.includes('Rechazar'), 'Botón Rechazar');
  afirmar(panel.includes('/admin-orders'), 'Consumo de la API master');
  afirmar(panel.includes('/admin-trials'), 'Listado de pruebas gratuitas en el panel');
  afirmar(panel.includes('Probar Telegram'), 'Botón de prueba de Telegram');
  afirmar(panel.includes('/master/licencias'), 'Ruta del panel');
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  afirmar(vercel.rewrites.some((r) => r.source === '/master/licencias' && r.destination === '/master.html'), 'Rewrite de /master/licencias');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  afirmar(pkg.dependencies && pkg.dependencies['@libsql/client'], 'Dependencia libSQL');
});

const fallos = pruebas.filter((p) => !p.ok).length;
console.log('\n==========================================================================');
console.log('Resultado: ' + (pruebas.length - fallos) + '/' + pruebas.length + ' pruebas correctas' + (fallos ? ' — ' + fallos + ' FALLOS' : ''));
console.log('==========================================================================');
process.exit(fallos ? 1 : 0);
