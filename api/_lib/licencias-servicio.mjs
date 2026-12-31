// REME · reglas de negocio de órdenes de licencia y entitlements.
import { randomUUID } from 'node:crypto';
import { obtenerTasaBcv } from './tasa-bcv.mjs';
import { notificarTelegram } from './telegram-licencias.mjs';

export const PLANES = {
  single_year: { id: 'single_year', amountUSD: 40, years: 1, label: 'Ejercicio' },
  three_years: { id: 'three_years', amountUSD: 90, years: 3, label: 'Pack 3 ejercicios consecutivos' }
};
export const METODOS = { pago_movil: 'Pago Móvil', transferencia: 'Transferencia' };
export const ESTADOS = ['pending_verification', 'approved', 'rejected'];
export const PRUEBA = { id: 'trial', amountUSD: 0, years: 1, label: 'Prueba gratuita 1 ejercicio económico comparativo' };

export class ErrorLicencia extends Error {
  constructor(mensaje, status = 400, codigo = null) {
    super(mensaje);
    this.name = 'ErrorLicencia';
    this.status = status;
    this.codigo = codigo;
  }
}

export function normalizarRif(valor) {
  return String(valor === undefined || valor === null ? '' : valor).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
export function normalizarBanco(valor) {
  return String(valor === undefined || valor === null ? '' : valor).trim().replace(/\s+/g, ' ').toUpperCase();
}
function texto(valor, max = 160) {
  return String(valor === undefined || valor === null ? '' : valor).trim().slice(0, max);
}
function hoyISO() {
  return new Date().toISOString().slice(0, 10);
}
function fechaValida(valor) {
  const s = String(valor || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function esErrorUnico(error) {
  const codigo = String(error && error.code || '');
  const mensaje = String(error && error.message || '');
  return /SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY|UNIQUE/i.test(codigo + ' ' + mensaje);
}
function numero2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function configBancos(env = process.env) {
  return {
    pago_movil: {
      banco: texto(env.REME_BANK_PAGO_MOVIL_BANCO, 120),
      telefono: texto(env.REME_BANK_PAGO_MOVIL_TELEFONO, 80),
      cedula: texto(env.REME_BANK_PAGO_MOVIL_CEDULA, 40),
      titular: texto(env.REME_BANK_PAGO_MOVIL_TITULAR, 160)
    },
    transferencia: {
      banco: texto(env.REME_BANK_TRANSFERENCIA_BANCO, 120),
      cuenta: texto(env.REME_BANK_TRANSFERENCIA_CUENTA, 80),
      cedula: texto(env.REME_BANK_TRANSFERENCIA_CEDULA, 40),
      titular: texto(env.REME_BANK_TRANSFERENCIA_TITULAR, 160)
    }
  };
}

export function configPublica(env = process.env) {
  return {
    planes: Object.values(PLANES).map((p) => ({
      id: p.id, label: p.label, amountUSD: p.amountUSD, years: p.years,
      ahorroUSD: p.id === 'three_years' ? 30 : 0
    })),
    bancos: configBancos(env),
    estados: ESTADOS,
    moneda: 'USD',
    prueba: { id: PRUEBA.id, label: PRUEBA.label, amountUSD: 0, years: 1 }
  };
}

export async function configuracionCompleta(opciones = {}) {
  const env = opciones.env || process.env;
  const base = configPublica(env);
  try {
    const tasa = await obtenerTasaBcv({ fetchImpl: opciones.fetchImpl });
    return { ...base, tasa };
  } catch (error) {
    return { ...base, tasa: null, avisoTasa: error && error.message ? error.message : 'Tasa BCV no disponible.' };
  }
}

function mapearOrden(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    user_id: fila.user_id || null,
    user_name: fila.user_name || '',
    user_email: fila.user_email || '',
    entity_name: fila.entity_name || '',
    rif: fila.rif,
    plan_type: fila.plan_type,
    fiscal_year_start: Number(fila.fiscal_year_start),
    fiscal_year_end: Number(fila.fiscal_year_end),
    amount_usd: Number(fila.amount_usd),
    bcv_rate: Number(fila.bcv_rate),
    amount_ves: Number(fila.amount_ves),
    payment_method: fila.payment_method,
    source_bank: fila.source_bank,
    reference_last6: fila.reference_last6,
    payment_date: fila.payment_date,
    status: fila.status,
    rejection_reason: fila.rejection_reason || null,
    created_at: fila.created_at,
    verified_at: fila.verified_at || null,
    verified_by: fila.verified_by || null
  };
}
function mapearEntitlement(fila) {
  return {
    id: Number(fila.id),
    order_id: fila.order_id,
    user_id: fila.user_id || null,
    rif: fila.rif,
    fiscal_year: Number(fila.fiscal_year),
    plan_type: fila.plan_type,
    status: fila.status,
    includes_comparative: Number(fila.includes_comparative) === 1,
    created_at: fila.created_at,
    activated_at: fila.activated_at || null,
    revoked_at: fila.revoked_at || null
  };
}
function mapearPrueba(fila) {
  if (!fila) return null;
  return {
    id: Number(fila.id),
    user_key: fila.user_key,
    user_id: fila.user_id || null,
    user_name: fila.user_name || '',
    user_email: fila.user_email || '',
    entity_name: fila.entity_name || '',
    rif: fila.rif,
    fiscal_year: Number(fila.fiscal_year),
    status: fila.status,
    includes_comparative: Number(fila.includes_comparative) === 1,
    created_at: fila.created_at
  };
}
function entitlementDePrueba(fila) {
  return {
    id: 'trial-' + fila.id,
    order_id: 'trial:' + fila.id,
    user_id: fila.user_id || null,
    rif: fila.rif,
    fiscal_year: Number(fila.fiscal_year),
    plan_type: 'trial',
    status: fila.status,
    includes_comparative: Number(fila.includes_comparative) === 1,
    created_at: fila.created_at,
    activated_at: fila.created_at,
    revoked_at: null
  };
}

export async function crearOrden(db, datos, opciones = {}) {
  const env = opciones.env || process.env;
  const fetchImpl = opciones.fetchImpl || globalThis.fetch;
  datos = datos || {};
  const rif = normalizarRif(datos.rif);
  if (!rif) throw new ErrorLicencia('El RIF es obligatorio.');
  if (rif.length < 3 || rif.length > 20) throw new ErrorLicencia('El RIF no tiene un formato válido.');
  const plan = PLANES[datos.plan_type];
  if (!plan) throw new ErrorLicencia('Seleccione un plan válido.');
  const inicio = Number(datos.fiscal_year_start);
  if (!Number.isInteger(inicio) || inicio < 2000 || inicio > 2100) {
    throw new ErrorLicencia('Indique el ejercicio fiscal de inicio.');
  }
  const fin = inicio + plan.years - 1;
  const metodo = String(datos.payment_method || '');
  if (!METODOS[metodo]) throw new ErrorLicencia('Seleccione el método de pago.');
  const banco = normalizarBanco(datos.source_bank);
  if (!banco) throw new ErrorLicencia('Indique el banco emisor.');
  if (banco.length > 120) throw new ErrorLicencia('El banco emisor es demasiado largo.');
  const digitos = String(datos.reference_last6 || '').replace(/\D/g, '');
  if (digitos.length < 6) throw new ErrorLicencia('Indique los últimos 6 dígitos de la referencia.');
  const referencia = digitos.slice(-6);
  const fecha = String(datos.payment_date || hoyISO()).trim();
  if (!fechaValida(fecha)) throw new ErrorLicencia('Indique una fecha de pago válida.');
  if (fecha > hoyISO()) throw new ErrorLicencia('La fecha de pago no puede ser futura.');

  let tasa;
  try {
    tasa = await obtenerTasaBcv({ fetchImpl });
  } catch (error) {
    throw new ErrorLicencia('No se pudo obtener la tasa BCV para congelar la orden. Intente nuevamente.', 503);
  }
  const bcvRate = Number(tasa.valor);
  if (!Number.isFinite(bcvRate) || bcvRate <= 0) throw new ErrorLicencia('La tasa BCV recibida no es válida.', 503);
  const amountUSD = plan.amountUSD;
  const amountVES = numero2(amountUSD * bcvRate);
  const id = randomUUID();
  const ahora = new Date().toISOString();
  const order = {
    id,
    user_id: texto(datos.user_id, 120) || null,
    user_name: texto(datos.user_name, 160),
    user_email: texto(datos.user_email, 160),
    entity_name: texto(datos.entity_name, 200),
    rif,
    plan_type: plan.id,
    fiscal_year_start: inicio,
    fiscal_year_end: fin,
    amount_usd: amountUSD,
    bcv_rate: bcvRate,
    amount_ves: amountVES,
    payment_method: metodo,
    source_bank: banco,
    reference_last6: referencia,
    payment_date: fecha,
    status: 'pending_verification',
    rejection_reason: null,
    created_at: ahora,
    verified_at: null,
    verified_by: null
  };
  try {
    await db.execute({
      sql: `INSERT INTO license_orders
        (id,user_id,user_name,user_email,entity_name,rif,plan_type,fiscal_year_start,fiscal_year_end,
         amount_usd,bcv_rate,amount_ves,payment_method,source_bank,reference_last6,payment_date,status,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending_verification',?)`,
      args: [order.id, order.user_id, order.user_name, order.user_email, order.entity_name,
        order.rif, order.plan_type, order.fiscal_year_start, order.fiscal_year_end,
        order.amount_usd, order.bcv_rate, order.amount_ves, order.payment_method,
        order.source_bank, order.reference_last6, order.payment_date, order.created_at]
    });
  } catch (error) {
    if (esErrorUnico(error)) {
      throw new ErrorLicencia('Ya existe una orden con ese banco, referencia y fecha de pago.', 409, 'COMPROBANTE_DUPLICADO');
    }
    throw error;
  }

  let telegram = { ok: false, omitido: true };
  try {
    telegram = await notificarTelegram(order, { fetchImpl, env });
  } catch (error) {
    telegram = { ok: false, error: error && error.message ? error.message : 'Error de Telegram' };
  }
  return { order, telegram };
}

export async function obtenerOrden(db, id) {
  const r = await db.execute({ sql: 'SELECT * FROM license_orders WHERE id = ?', args: [String(id)] });
  return mapearOrden(r.rows[0] || null);
}

export async function listarOrdenes(db, filtros = {}) {
  const status = filtros.status ? String(filtros.status) : '';
  if (status && !ESTADOS.includes(status)) throw new ErrorLicencia('Estado de orden no válido.');
  const r = status
    ? await db.execute({ sql: 'SELECT * FROM license_orders WHERE status = ? ORDER BY created_at DESC, id DESC', args: [status] })
    : await db.execute('SELECT * FROM license_orders ORDER BY created_at DESC, id DESC');
  return r.rows.map(mapearOrden);
}

export async function listarEntitlements(db, filtros = {}) {
  const rif = normalizarRif(filtros.rif);
  if (!rif) throw new ErrorLicencia('Indique el RIF para consultar los derechos.');
  const anio = filtros.anio === undefined || filtros.anio === null || filtros.anio === '' ? null : Number(filtros.anio);
  if (anio !== null && (!Number.isInteger(anio) || anio < 2000 || anio > 2100)) {
    throw new ErrorLicencia('El ejercicio no es válido.');
  }
  const r = anio === null
    ? await db.execute({ sql: "SELECT * FROM entitlements WHERE rif = ? AND status = 'active' ORDER BY fiscal_year, id", args: [rif] })
    : await db.execute({ sql: "SELECT * FROM entitlements WHERE rif = ? AND fiscal_year = ? AND status = 'active' ORDER BY id", args: [rif, anio] });
  const t = anio === null
    ? await db.execute({ sql: "SELECT * FROM trial_grants WHERE rif = ? AND status = 'active' ORDER BY fiscal_year, id", args: [rif] })
    : await db.execute({ sql: "SELECT * FROM trial_grants WHERE rif = ? AND fiscal_year = ? AND status = 'active' ORDER BY id", args: [rif, anio] });
  return r.rows.map(mapearEntitlement).concat(t.rows.map(entitlementDePrueba));
}

export async function crearPrueba(db, datos) {
  datos = datos || {};
  const rif = normalizarRif(datos.rif);
  if (!rif) throw new ErrorLicencia('El RIF es obligatorio.');
  if (rif.length < 3 || rif.length > 20) throw new ErrorLicencia('El RIF no tiene un formato válido.');
  const anio = Number(datos.fiscal_year || datos.fiscal_year_start);
  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
    throw new ErrorLicencia('Indique el ejercicio fiscal de la prueba gratuita.');
  }
  const email = texto(datos.user_email, 160).toLowerCase();
  const userId = texto(datos.user_id, 120);
  const userKey = email || userId;
  if (!userKey) {
    throw new ErrorLicencia('Inicie sesión con su correo para activar la prueba gratuita 1 ejercicio económico comparativo.', 401, 'SESION_REQUERIDA');
  }
  const existente = await db.execute({
    sql: 'SELECT * FROM trial_grants WHERE user_key = ? OR rif = ? LIMIT 1',
    args: [userKey, rif]
  });
  if (existente.rows[0]) {
    const fila = existente.rows[0];
    const motivo = fila.rif === rif
      ? 'La prueba gratuita 1 ejercicio económico comparativo ya fue utilizada para este RIF.'
      : 'Esta cuenta ya utilizó su prueba gratuita 1 ejercicio económico comparativo.';
    throw new ErrorLicencia(motivo, 409, 'PRUEBA_USADA');
  }
  const ahora = new Date().toISOString();
  try {
    await db.execute({
      sql: `INSERT INTO trial_grants
        (user_key,user_id,user_name,user_email,entity_name,rif,fiscal_year,status,includes_comparative,created_at)
        VALUES (?,?,?,?,?,?,?,'active',1,?)`,
      args: [userKey, userId || null, texto(datos.user_name, 160), email, texto(datos.entity_name, 200), rif, anio, ahora]
    });
  } catch (error) {
    if (esErrorUnico(error)) {
      throw new ErrorLicencia('La prueba gratuita 1 ejercicio económico comparativo ya fue utilizada para este usuario o RIF.', 409, 'PRUEBA_USADA');
    }
    throw error;
  }
  const r = await db.execute({ sql: 'SELECT * FROM trial_grants WHERE user_key = ?', args: [userKey] });
  const prueba = mapearPrueba(r.rows[0] || null);
  return { prueba, entitlements: [entitlementDePrueba(r.rows[0])] };
}

export async function listarPruebas(db, filtros = {}) {
  const rif = normalizarRif(filtros.rif);
  const r = rif
    ? await db.execute({ sql: 'SELECT * FROM trial_grants WHERE rif = ? ORDER BY created_at DESC, id DESC', args: [rif] })
    : await db.execute('SELECT * FROM trial_grants ORDER BY created_at DESC, id DESC');
  return r.rows.map(mapearPrueba);
}

async function entitlementsDeOrden(db, orderId) {
  const r = await db.execute({ sql: 'SELECT * FROM entitlements WHERE order_id = ? ORDER BY fiscal_year', args: [orderId] });
  return r.rows.map(mapearEntitlement);
}

export async function aprobarOrden(db, id, maestro) {
  const order = await obtenerOrden(db, id);
  if (!order) throw new ErrorLicencia('La orden no existe.', 404);
  if (order.status === 'rejected') {
    throw new ErrorLicencia('La orden fue rechazada; el cliente debe reenviar un comprobante.', 409);
  }
  if (order.status === 'approved') {
    return { order, entitlements: await entitlementsDeOrden(db, order.id) };
  }
  const ahora = new Date().toISOString();
  const verificador = 'master:' + String(maestro && (maestro.id || maestro.titular) || 'reme');
  const years = [];
  for (let y = order.fiscal_year_start; y <= order.fiscal_year_end; y++) years.push(y);
  const sentencias = [{
    sql: "UPDATE license_orders SET status='approved', rejection_reason=NULL, verified_at=?, verified_by=? WHERE id=? AND status='pending_verification'",
    args: [ahora, verificador, order.id]
  }];
  for (const year of years) {
    sentencias.push({
      sql: `INSERT INTO entitlements (order_id,user_id,rif,fiscal_year,plan_type,status,includes_comparative,created_at,activated_at)
            VALUES (?,?,?,?,?,'active',1,?,?)
            ON CONFLICT(order_id, fiscal_year) DO UPDATE SET status='active', activated_at=excluded.activated_at, revoked_at=NULL`,
      args: [order.id, order.user_id, order.rif, year, order.plan_type, ahora, ahora]
    });
  }
  await db.batch(sentencias);
  const actualizada = await obtenerOrden(db, order.id);
  return { order: actualizada, entitlements: await entitlementsDeOrden(db, order.id) };
}

export async function rechazarOrden(db, id, motivo, maestro) {
  const order = await obtenerOrden(db, id);
  if (!order) throw new ErrorLicencia('La orden no existe.', 404);
  if (order.status === 'approved') throw new ErrorLicencia('Una orden aprobada no se puede rechazar.', 409);
  const razon = texto(motivo, 300);
  if (!razon) throw new ErrorLicencia('Indique el motivo del rechazo.');
  const ahora = new Date().toISOString();
  const verificador = 'master:' + String(maestro && (maestro.id || maestro.titular) || 'reme');
  await db.execute({
    sql: "UPDATE license_orders SET status='rejected', rejection_reason=?, verified_at=?, verified_by=? WHERE id=?",
    args: [razon, ahora, verificador, order.id]
  });
  return { order: await obtenerOrden(db, order.id), entitlements: await entitlementsDeOrden(db, order.id) };
}
