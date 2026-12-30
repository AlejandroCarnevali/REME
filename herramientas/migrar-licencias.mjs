// Aplica el esquema de licencias a la base configurada.
// Usa TURSO_DATABASE_URL / TURSO_AUTH_TOKEN o REME_LICENCIAS_DB (archivo local).
import { abrirDbLicencias } from '../api/_lib/licencias-db.mjs';

try {
  const db = await abrirDbLicencias();
  const r = await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('license_orders','entitlements') ORDER BY name");
  console.log('Esquema de licencias aplicado. Tablas: ' + r.rows.map((x) => x.name).join(', '));
  db.close();
} catch (error) {
  console.error('No se pudo aplicar el esquema: ' + (error && error.message ? error.message : error));
  process.exit(1);
}
