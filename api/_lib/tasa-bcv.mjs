// Tasa oficial BCV (USD/VES) compartida por el endpoint público y las órdenes.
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

async function consultar(url, fetchImpl) {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 8000);
  try {
    const respuesta = await fetchImpl(url, {
      signal: control.signal,
      headers: { accept: 'application/json', 'user-agent': 'REME/1.13' }
    });
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
    return await respuesta.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function obtenerTasaBcv(opciones = {}) {
  const fetchImpl = opciones.fetchImpl || globalThis.fetch;
  const ttl = opciones.ttlMs === undefined ? TTL_MS : opciones.ttlMs;
  const ahora = Date.now();
  if (cache && ahora - cache.at < ttl) return { ...cache.data, cacheado: true };
  if (typeof fetchImpl !== 'function') throw new Error('Este entorno no permite consultar la tasa BCV.');

  let ultimoError = 'Tasa BCV no disponible.';
  for (const fuente of FUENTES) {
    try {
      const datos = await consultar(fuente.url, fetchImpl);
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
      cache = { at: ahora, data };
      return { ...data, cacheado: false };
    } catch (error) {
      ultimoError = error && error.message ? error.message : String(error);
    }
  }
  if (cache) return { ...cache.data, cacheado: true, aviso: 'Se usa la última tasa conocida.' };
  throw new Error('No se pudo consultar la tasa BCV: ' + ultimoError);
}

export function reiniciarCacheTasaBcv() {
  cache = null;
}
