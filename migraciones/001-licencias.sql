-- REME · órdenes de licencia y derechos activados.
-- Migración idempotente para libSQL / Turso.
-- Aplicar con: node herramientas/migrar-licencias.mjs
-- o ejecutar contra Turso con el CLI: turso db shell <db> < migraciones/001-licencias.sql

BEGIN;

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

COMMIT;
