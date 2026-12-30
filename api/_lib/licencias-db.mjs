// REME · base de datos de órdenes de licencia.
// Usa libSQL: Turso en Vercel (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN) o un
// archivo local para desarrollo. El esquema es idempotente.
import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(aqui, '..', '..');
const DB_LOCAL = join(RAIZ, 'data', 'reme-licencias.db');

export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS license_orders (
  id                TEXT    PRIMARY KEY,
  user_id           TEXT,
  user_name         TEXT    NOT NULL DEFAULT '',
  user_email        TEXT    NOT NULL DEFAULT '',
  entity_name       TEXT    NOT NULL DEFAULT '',
  rif               TEXT    NOT NULL,
  plan_type         TEXT    NOT NULL CHECK (plan_type IN ('single_year','three_years')),
  fiscal_year_start INTEGER NOT NULL,
  fiscal_year_end   INTEGER NOT NULL,
  amount_usd        REAL    NOT NULL CHECK (amount_usd > 0),
  bcv_rate          REAL    NOT NULL CHECK (bcv_rate > 0),
  amount_ves        REAL    NOT NULL CHECK (amount_ves >= 0),
  payment_method    TEXT    NOT NULL CHECK (payment_method IN ('pago_movil','transferencia')),
  source_bank       TEXT    NOT NULL,
  reference_last6   TEXT    NOT NULL CHECK (length(reference_last6) = 6),
  payment_date      TEXT    NOT NULL,
  status            TEXT    NOT NULL CHECK (status IN ('pending_verification','approved','rejected')) DEFAULT 'pending_verification',
  rejection_reason  TEXT,
  created_at        TEXT    NOT NULL,
  verified_at       TEXT,
  verified_by       TEXT,
  UNIQUE (source_bank, reference_last6, payment_date)
);
CREATE INDEX IF NOT EXISTS idx_license_orders_status     ON license_orders(status);
CREATE INDEX IF NOT EXISTS idx_license_orders_rif        ON license_orders(rif);
CREATE INDEX IF NOT EXISTS idx_license_orders_created_at ON license_orders(created_at);
CREATE INDEX IF NOT EXISTS idx_license_orders_user       ON license_orders(user_id);
CREATE TABLE IF NOT EXISTS entitlements (
  id                   INTEGER PRIMARY KEY,
  order_id             TEXT    NOT NULL REFERENCES license_orders(id) ON DELETE CASCADE,
  user_id              TEXT,
  rif                  TEXT    NOT NULL,
  fiscal_year          INTEGER NOT NULL,
  plan_type            TEXT    NOT NULL CHECK (plan_type IN ('single_year','three_years')),
  status               TEXT    NOT NULL CHECK (status IN ('active','revoked')) DEFAULT 'active',
  includes_comparative INTEGER NOT NULL DEFAULT 1,
  created_at           TEXT    NOT NULL,
  activated_at         TEXT,
  revoked_at           TEXT,
  UNIQUE (order_id, fiscal_year)
);
CREATE INDEX IF NOT EXISTS idx_entitlements_rif_year ON entitlements(rif, fiscal_year, status);
CREATE INDEX IF NOT EXISTS idx_entitlements_order    ON entitlements(order_id);
CREATE TABLE IF NOT EXISTS trial_grants (
  id                   INTEGER PRIMARY KEY,
  user_key             TEXT    NOT NULL UNIQUE,
  user_id              TEXT,
  user_name            TEXT    NOT NULL DEFAULT '',
  user_email           TEXT    NOT NULL DEFAULT '',
  entity_name          TEXT    NOT NULL DEFAULT '',
  rif                  TEXT    NOT NULL UNIQUE,
  fiscal_year          INTEGER NOT NULL,
  status               TEXT    NOT NULL CHECK (status IN ('active','revoked')) DEFAULT 'active',
  includes_comparative INTEGER NOT NULL DEFAULT 1,
  created_at           TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trial_grants_rif ON trial_grants(rif, status);
`;

function urlLocal(destino) {
  if (destino === ':memory:') return ':memory:';
  if (/^(libsql|https?):\/\//i.test(destino)) return destino;
  return 'file:' + resolve(destino).replace(/\\/g, '/');
}

export function partirSql(texto) {
  return String(texto)
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !/^--/.test(s.replace(/\s+/g, ' ')));
}

/**
 * Abre la base de licencias. Un argumento explícito (p. ej. ':memory:') fuerza
 * una base local para pruebas; en Vercel exige TURSO_DATABASE_URL.
 */
export async function abrirDbLicencias(path = null) {
  if (!path && process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
    throw new Error('Base de licencias no configurada: falta TURSO_DATABASE_URL en Vercel (y TURSO_AUTH_TOKEN si es Turso Cloud).');
  }
  const remoto = !path && process.env.TURSO_DATABASE_URL;
  const destino = path || (remoto ? process.env.TURSO_DATABASE_URL : (process.env.REME_LICENCIAS_DB || DB_LOCAL));
  const esRemoto = /^(libsql|https?):\/\//i.test(destino);
  if (!esRemoto && destino !== ':memory:') mkdirSync(dirname(resolve(destino)), { recursive: true });

  const cliente = createClient({
    url: esRemoto ? destino : urlLocal(destino),
    ...(esRemoto && process.env.TURSO_AUTH_TOKEN ? { authToken: process.env.TURSO_AUTH_TOKEN } : {})
  });
  await cliente.batch(partirSql(ESQUEMA));
  try {
    await cliente.execute('PRAGMA foreign_keys = ON');
  } catch (e) {
    // Turso remoto puede limitar PRAGMA; las relaciones se validan en la API.
  }
  return cliente;
}

let cache = null;
export async function obtenerDbLicencias() {
  if (cache) {
    try { return await cache; } catch (e) { cache = null; throw e; }
  }
  cache = abrirDbLicencias();
  try {
    return await cache;
  } catch (e) {
    cache = null;
    throw e;
  }
}

export function reiniciarCacheDbLicencias() {
  cache = null;
}
