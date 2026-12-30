// Tasa oficial BCV (USD/VES) para REME.
// Se consulta desde el servidor y se cachea; evita exponer el origen en el HTML.
import { obtenerTasaBcv } from './_lib/tasa-bcv.mjs';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.end();
  }
  try {
    const data = await obtenerTasaBcv();
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    return res.end(JSON.stringify(data));
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 503;
    return res.end(JSON.stringify({ ok: false, error: error && error.message ? error.message : 'No se pudo consultar la tasa BCV.' }));
  }
}
