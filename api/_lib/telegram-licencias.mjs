// Notificación de pagos REME al chat del master.
const TELEGRAM_API = 'https://api.telegram.org';

function escaparHtml(valor) {
  return String(valor === undefined || valor === null ? '' : valor)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fechaCorta(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
}

export function mensajeTelegramPedido(order, baseUrl) {
  const plan = order.plan_type === 'three_years'
    ? 'Pack 3 ejercicios ' + order.fiscal_year_start + '–' + order.fiscal_year_end
    : 'Ejercicio ' + order.fiscal_year_start;
  const metodo = order.payment_method === 'pago_movil' ? 'Pago Móvil' : 'Transferencia';
  const urlBase = String(baseUrl || 'https://reme31.vercel.app').replace(/\/+$/, '');
  const enlace = urlBase + '/master/licencias?order=' + encodeURIComponent(order.id);
  const lineas = [
    '🚨 <b>Nuevo pago reportado en REME</b>',
    '',
    '<b>Entidad:</b> ' + escaparHtml(order.entity_name || '—'),
    '<b>RIF:</b> ' + escaparHtml(order.rif),
    '<b>Plan:</b> ' + escaparHtml(plan),
    '<b>Método:</b> ' + escaparHtml(metodo),
    '<b>Banco emisor:</b> ' + escaparHtml(order.source_bank),
    '<b>Referencia:</b> ' + escaparHtml(order.reference_last6) + ' (últimos 6)',
    '<b>Fecha de pago:</b> ' + escaparHtml(fechaCorta(order.payment_date)),
    '<b>Monto USD:</b> USD ' + Number(order.amount_usd || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    '<b>Tasa BCV:</b> Bs ' + Number(order.bcv_rate || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    '<b>Monto exacto Bs:</b> Bs ' + Number(order.amount_ves || 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  ];
  if (order.user_name || order.user_email) {
    lineas.push('<b>Cliente:</b> ' + escaparHtml([order.user_name, order.user_email].filter(Boolean).join(' · ')));
  }
  lineas.push('<b>Orden:</b> <code>' + escaparHtml(order.id) + '</code>');
  lineas.push('<a href="' + escaparHtml(enlace) + '">Revisar y aprobar esta orden</a>');
  return lineas.join('\n');
}

export async function enviarTelegram(texto, opciones = {}) {
  const env = opciones.env || process.env;
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  const chat = String(env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
  if (!token || !chat) return { ok: false, omitido: true, error: 'Faltan TELEGRAM_BOT_TOKEN o TELEGRAM_ADMIN_CHAT_ID.' };
  const fetchImpl = opciones.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') return { ok: false, error: 'No hay fetch para enviar a Telegram.' };
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), 10000);
  try {
    const respuesta = await fetchImpl(TELEGRAM_API + '/bot' + token + '/sendMessage', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: texto,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: control.signal
    });
    if (!respuesta.ok) {
      const detalle = await respuesta.text().catch(() => '');
      return { ok: false, error: 'Telegram HTTP ' + respuesta.status + (detalle ? ': ' + detalle.slice(0, 300) : '') };
    }
    const cuerpo = await respuesta.json().catch(() => null);
    return { ok: true, message_id: cuerpo && cuerpo.result ? cuerpo.result.message_id : null };
  } catch (error) {
    return { ok: false, error: error && error.message ? error.message : 'No se pudo enviar a Telegram.' };
  } finally {
    clearTimeout(timer);
  }
}

export async function notificarTelegram(order, opciones = {}) {
  const env = opciones.env || process.env;
  const urlBase = String(env.REME_PUBLIC_URL || 'https://reme31.vercel.app').replace(/\/+$/, '');
  return enviarTelegram(mensajeTelegramPedido(order, urlBase), opciones);
}

export async function probarTelegram(opciones = {}) {
  const env = opciones.env || process.env;
  const urlBase = String(env.REME_PUBLIC_URL || 'https://reme31.vercel.app').replace(/\/+$/, '');
  const texto = '✅ <b>Prueba de conexión REME</b>\n\nEl bot de Telegram ya está conectado al panel Master.\n' +
    '<a href="' + escaparHtml(urlBase + '/master/licencias') + '">Abrir panel Master</a>';
  return enviarTelegram(texto, opciones);
}
