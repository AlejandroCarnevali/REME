// REME · API de licencias: configuración, órdenes, entitlements y panel master.
// Ruta pública /api/licencias/*. Las rutas /admin/* exigen la credencial maestra
// firmada (Authorization: Bearer REME1...).
import {
  configuracionCompleta, crearOrden, obtenerOrden, listarOrdenes,
  listarEntitlements, crearPrueba, listarPruebas, aprobarOrden, rechazarOrden,
  ErrorLicencia
} from '../_lib/licencias-servicio.mjs';
import { ErrorAutorizacion, exigirMaestro, verificarCredencialMaestra } from '../_lib/licencias-auth.mjs';
import { obtenerDbLicencias } from '../_lib/licencias-db.mjs';
import { probarTelegram } from '../_lib/telegram-licencias.mjs';

const MAX_CUERPO = 64 * 1024;

function cabeceras(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Master-Token');
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}
function json(res, status, datos) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(datos));
}
async function leerJson(req) {
  const largo = Number(req.headers && (req.headers['content-length'] || req.headers['Content-Length']) || 0);
  if (largo > MAX_CUERPO) throw new ErrorLicencia('La petición es demasiado grande.', 413);
  const trozos = [];
  let total = 0;
  for await (const t of req) {
    total += t.length;
    if (total > MAX_CUERPO) throw new ErrorLicencia('La petición es demasiado grande.', 413);
    trozos.push(t);
  }
  const texto = Buffer.concat(trozos).toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!texto) return {};
  try {
    const d = JSON.parse(texto);
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('No es un objeto');
    return d;
  } catch (error) {
    throw new ErrorLicencia('El cuerpo de la petición no es JSON válido.');
  }
}

function partes(req) {
  const url = new URL(req.url || '/', 'http://localhost');
  const prefijo = '/api/licencias';
  let p = url.pathname;
  if (p.startsWith(prefijo)) p = p.slice(prefijo.length);
  p = p.replace(/\/+$/, '') || '/';
  return {
    ruta: p,
    segmentos: p.split('/').filter(Boolean).map((x) => decodeURIComponent(x)),
    query: url.searchParams
  };
}

function idRuta(segmentos, inicio) {
  const id = segmentos[inicio];
  if (!id) throw new ErrorLicencia('Falta el identificador de la orden.', 400);
  return id;
}

function errorHttp(error) {
  if (error instanceof ErrorLicencia) return { status: error.status, mensaje: error.message, codigo: error.codigo || null };
  if (error instanceof ErrorAutorizacion) return { status: error.status, mensaje: error.message, codigo: 'NO_AUTORIZADO' };
  const codigo = String(error && error.code || '');
  const mensaje = String(error && error.message || '');
  if (/SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY|UNIQUE/i.test(codigo + ' ' + mensaje)) {
    return { status: 409, mensaje: 'Ese comprobante ya fue reportado.', codigo: 'COMPROBANTE_DUPLICADO' };
  }
  if (/no configurada|TURSO_DATABASE_URL/i.test(mensaje)) {
    return { status: 503, mensaje: 'El sistema de pagos aún no está configurado. Agregue la base de datos de licencias en Vercel.', codigo: 'DB_NO_CONFIGURADA' };
  }
  return { status: 500, mensaje: 'Error interno del servicio de licencias.', codigo: null };
}

export function crearManejador(opciones = {}) {
  const env = opciones.env || process.env;
  const fetchImpl = opciones.fetchImpl || globalThis.fetch;
  return async function manejar(req, res) {
    cabeceras(res);
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      return res.end();
    }
    try {
      const { ruta, segmentos, query } = partes(req);
      const metodo = String(req.method || 'GET').toUpperCase();

      if (metodo === 'GET' && ruta === '/config') {
        return json(res, 200, { ok: true, ...(await configuracionCompleta({ fetchImpl, env })) });
      }
      if (metodo === 'GET' && ruta === '/salud') {
        return json(res, 200, { ok: true, servicio: 'REME licencias', version: '1.0.0' });
      }
      if (metodo === 'POST' && ruta === '/verificar-maestro') {
        const datos = await leerJson(req);
        const v = verificarCredencialMaestra(datos.token || '', process.env.REME_LICENSE_PUBLIC_KEY || null);
        return json(res, v.ok ? 200 : 401, { ok: v.ok, maestro: v.ok ? { titular: v.payload.titular || '', id: v.payload.id || '' } : null, error: v.ok ? null : v.error });
      }
      if (metodo === 'POST' && (ruta === '/admin/telegram-test' || ruta === '/admin-telegram-test')) {
        exigirMaestro(req);
        const r = await probarTelegram({ env, fetchImpl });
        return json(res, r.ok ? 200 : 502, { ok: r.ok, message_id: r.message_id || null, omitido: !!r.omitido, error: r.error || null });
      }
      const db = opciones.db || await obtenerDbLicencias();
      if (metodo === 'GET' && ruta === '/entitlements') {
        const entitlements = await listarEntitlements(db, { rif: query.get('rif'), anio: query.get('anio') });
        return json(res, 200, { ok: true, entitlements });
      }
      if (metodo === 'POST' && ruta === '/ordenes') {
        const datos = await leerJson(req);
        const r = await crearOrden(db, datos, { fetchImpl, env });
        return json(res, 201, { ok: true, order: r.order, notificacion: r.telegram });
      }
      if (metodo === 'POST' && ruta === '/prueba') {
        const datos = await leerJson(req);
        const r = await crearPrueba(db, datos);
        return json(res, 201, { ok: true, ...r });
      }
      if (metodo === 'GET' && ruta === '/orden') {
        const id = query.get('id');
        if (!id) throw new ErrorLicencia('Falta el identificador de la orden.');
        const order = await obtenerOrden(db, id);
        if (!order) throw new ErrorLicencia('La orden no existe.', 404);
        let entitlements = [];
        if (order.status === 'approved') {
          const er = await db.execute({ sql: 'SELECT * FROM entitlements WHERE order_id = ? ORDER BY fiscal_year', args: [order.id] });
          entitlements = er.rows.map((f) => ({
            id: Number(f.id), order_id: f.order_id, user_id: f.user_id || null, rif: f.rif,
            fiscal_year: Number(f.fiscal_year), plan_type: f.plan_type, status: f.status,
            includes_comparative: Number(f.includes_comparative) === 1,
            created_at: f.created_at, activated_at: f.activated_at || null, revoked_at: f.revoked_at || null
          }));
        }
        return json(res, 200, { ok: true, order, entitlements });
      }
      if (metodo === 'GET' && segmentos.length === 2 && segmentos[0] === 'ordenes') {
        const order = await obtenerOrden(db, segmentos[1]);
        if (!order) throw new ErrorLicencia('La orden no existe.', 404);
        let entitlements = [];
        if (order.status === 'approved') {
          const er = await db.execute({ sql: 'SELECT * FROM entitlements WHERE order_id = ? ORDER BY fiscal_year', args: [order.id] });
          entitlements = er.rows.map((f) => ({
            id: Number(f.id), order_id: f.order_id, user_id: f.user_id || null, rif: f.rif,
            fiscal_year: Number(f.fiscal_year), plan_type: f.plan_type, status: f.status,
            includes_comparative: Number(f.includes_comparative) === 1,
            created_at: f.created_at, activated_at: f.activated_at || null, revoked_at: f.revoked_at || null
          }));
        }
        return json(res, 200, { ok: true, order, entitlements });
      }
      if (metodo === 'GET' && (ruta === '/admin/orders' || ruta === '/admin-orders')) {
        exigirMaestro(req);
        const status = query.get('status') || '';
        const orders = await listarOrdenes(db, { status });
        return json(res, 200, { ok: true, orders });
      }
      if (metodo === 'GET' && (ruta === '/admin/trials' || ruta === '/admin-trials')) {
        exigirMaestro(req);
        const trials = await listarPruebas(db, { rif: query.get('rif') });
        return json(res, 200, { ok: true, trials });
      }
      if (metodo === 'POST' && ruta === '/admin-approve') {
        const maestro = exigirMaestro(req);
        const id = query.get('id');
        if (!id) throw new ErrorLicencia('Falta el identificador de la orden.');
        const r = await aprobarOrden(db, id, maestro);
        return json(res, 200, { ok: true, ...r });
      }
      if (metodo === 'POST' && ruta === '/admin-reject') {
        const maestro = exigirMaestro(req);
        const id = query.get('id');
        if (!id) throw new ErrorLicencia('Falta el identificador de la orden.');
        const datos = await leerJson(req);
        const r = await rechazarOrden(db, id, datos.rejection_reason || datos.motivo, maestro);
        return json(res, 200, { ok: true, ...r });
      }
      if (metodo === 'POST' && segmentos.length === 4 && segmentos[0] === 'admin' && segmentos[1] === 'orders' && segmentos[3] === 'approve') {
        const maestro = exigirMaestro(req);
        const r = await aprobarOrden(db, segmentos[2], maestro);
        return json(res, 200, { ok: true, ...r });
      }
      if (metodo === 'POST' && segmentos.length === 4 && segmentos[0] === 'admin' && segmentos[1] === 'orders' && segmentos[3] === 'reject') {
        const maestro = exigirMaestro(req);
        const datos = await leerJson(req);
        const r = await rechazarOrden(db, segmentos[2], datos.rejection_reason || datos.motivo, maestro);
        return json(res, 200, { ok: true, ...r });
      }
      throw new ErrorLicencia('Ruta no encontrada.', 404);
    } catch (error) {
      if (!(error instanceof ErrorLicencia) && !(error instanceof ErrorAutorizacion)) {
        console.error('[reme-licencias]', error);
      }
      const e = errorHttp(error);
      if (!res.writableEnded) json(res, e.status, { ok: false, error: e.mensaje, codigo: e.codigo });
    }
  };
}

export default crearManejador();
