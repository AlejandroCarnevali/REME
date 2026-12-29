// Tasa oficial BCV (USD/VES) para REME.
// Se consulta desde el servidor y se cachea; evita exponer el origen en el HTML.
const FUENTES = [
  {
    id: 'BCV vía DolarApi',
    url: 'https://ve.dolarapi.com/v1/dolares/oficial',
    leer: (d) => (d && (d.promedio || d.venta || d.compra)) || 0,
    fecha: (d) => (d && d.fechaActualizacion) || ''
  },
  {
    id: 'ExchangeRate-API',
    url: 'https://open.er-api.com/v6/latest/USD',
    leer: (d) => (d && d.rates && d.rates.VES) || 0,
    fecha: (d) => (d && d.time_last_update_utc) || ''
  }
];
const TTL_MS = 5 * 60 * 1000;
let cache = null;

function numeroValido(n) {
  return Number.isFinite(n) && n > 0 && n < 1e7;
}

async function consultar(url) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 8000);
  try {
    const respuesta = await fetch(url, {
      signal: control.signal,
      headers: { accept: 'application/json', 'user-agent': 'REME/1.10' }
    });
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
    return await respuesta.json();
  } finally {
    clearTimeout(timer);
  }
}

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

  if (cache && Date.now() - cache.at < TTL_MS) {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    return res.end(JSON.stringify({ ...cache.data, cacheado: true }));
  }

  let ultimoError = 'Tasa BCV no disponible.';
  for (const fuente of FUENTES) {
    try {
      const datos = await consultar(fuente.url);
      const valor = Number(fuente.leer(datos));
      if (!numeroValido(valor)) continue;
      const fecha = fuente.fecha(datos);
      const data = {
        ok: true,
        valor: Math.round(valor * 10000) / 10000,
        moneda: 'USD',
        fecha: fecha || '',
        fuente: fuente.id,
        actualizado: new Date().toISOString()
      };
      cache = { at: Date.now(), data };
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.statusCode = 200;
      return res.end(JSON.stringify({ ...data, cacheado: false }));
    } catch (error) {
      ultimoError = error && error.message ? error.message : String(error);
    }
  }

  if (cache) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.statusCode = 200;
    return res.end(JSON.stringify({ ...cache.data, cacheado: true, aviso: 'Se usa la última tasa conocida.' }));
  }

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = 503;
  return res.end(JSON.stringify({ ok: false, error: 'No se pudo consultar la tasa BCV: ' + ultimoError }));
}
