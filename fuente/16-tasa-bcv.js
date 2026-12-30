/* ================================================================== TASA BCV
   Consulta la tasa oficial USD/VES desde el servicio de REME y conserva la
   última conocida. El archivo sigue funcionando sin conexión: si la consulta
   falla se usa la tasa guardada y, si no hay tasa, se pide cargarla.
   ========================================================================== */

var CLAVE_TASA_BCV = 'ajuste31.tasa-bcv.v1';
var TASA_BCV_URL = 'https://reme31.vercel.app/api/tasa-bcv';
var TASA_BCV = { valor:0, fecha:'', fuente:'', actualizado:'' };
var TASA_BCV_EN_CURSO = false;

function tasaBcvNormalizar(d){
  if (!d || typeof d !== 'object') return null;
  const valor = Number(d.valor);
  if (!isFinite(valor) || valor <= 0 || valor >= 1e7) return null;
  return {
    valor: Math.round(valor * 10000) / 10000,
    fecha: d.fecha ? String(d.fecha) : '',
    fuente: d.fuente ? String(d.fuente) : 'BCV',
    actualizado: d.actualizado ? String(d.actualizado) : new Date().toISOString()
  };
}
function tasaBcvCargar(){
  try {
    const local = accesoAlmacenLocal();
    if (!local) return;
    const raw = local.getItem(CLAVE_TASA_BCV);
    if (!raw) return;
    const d = tasaBcvNormalizar(JSON.parse(raw));
    if (d) TASA_BCV = d;
  } catch (e) {}
}
function tasaBcvGuardar(){
  try {
    const local = accesoAlmacenLocal();
    if (local) local.setItem(CLAVE_TASA_BCV, JSON.stringify(TASA_BCV));
  } catch (e) {}
}
function tasaBcvActualizar(silencioso){
  if (TASA_BCV_EN_CURSO) return Promise.resolve({ok:false, error:'Ya se está consultando la tasa BCV.'});
  if (typeof fetch !== 'function') {
    return Promise.resolve({ok:false, error:'Este navegador no permite consultar la tasa BCV.'});
  }
  TASA_BCV_EN_CURSO = true;
  let control = null, timer = null;
  try {
    if (typeof AbortController === 'function') {
      control = new AbortController();
      timer = setTimeout(function(){ control.abort(); }, 9000);
    }
  } catch (e) {}
  const url = TASA_BCV_URL + (TASA_BCV_URL.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
  return fetch(url, { cache:'no-store', signal: control ? control.signal : undefined })
    .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function(d){
      const tasa = tasaBcvNormalizar(d);
      if (!tasa) throw new Error('La respuesta de la tasa BCV no es válida.');
      TASA_BCV = tasa;
      tasaBcvGuardar();
      TASA_BCV_EN_CURSO = false;
      if (timer) clearTimeout(timer);
      if (!silencioso) {
        LICENCIA_AVISO = 'Tasa BCV actualizada: Bs ' + fmt(TASA_BCV.valor) + ' por USD.';
        LICENCIA_AVISO_TIPO = 'ok';
      }
      try { if (typeof render === 'function') render(); } catch (e2) {}
      return {ok:true, tasa:TASA_BCV};
    })
    .catch(function(error){
      TASA_BCV_EN_CURSO = false;
      if (timer) clearTimeout(timer);
      if (!silencioso) {
        LICENCIA_AVISO = 'No se pudo consultar la tasa BCV: ' + (error && error.message ? error.message : 'sin conexión') +
          '. Se conserva la última tasa conocida.';
        LICENCIA_AVISO_TIPO = 'error';
        try { if (typeof render === 'function') render(); } catch (e2) {}
      }
      return {ok:false, error:error && error.message ? error.message : 'Sin conexión'};
    });
}
function tasaBcvIniciar(){
  tasaBcvCargar();
  if (typeof fetch === 'function') {
    try {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        tasaBcvActualizar(true);
      }
    } catch (e) {}
  }
  return true;
}
function tasaBcvEstablecer(valor){
  const u = accesoActual();
  if (!u || !(u.maestro || u.rol === 'admin')){
    return {ok:false, error:'Solo un administrador o el master puede cargar la tasa BCV manualmente.'};
  }
  let texto = String(valor === undefined || valor === null ? '' : valor).trim().replace(/\s/g, '');
  if (texto.indexOf(',') >= 0 && texto.indexOf('.') >= 0) {
    texto = texto.lastIndexOf(',') > texto.lastIndexOf('.')
      ? texto.replace(/\./g, '').replace(',', '.')
      : texto.replace(/,/g, '');
  } else if (texto.indexOf(',') >= 0) {
    texto = texto.replace(',', '.');
  }
  const n = Number(texto);
  if (!isFinite(n) || n <= 0 || n >= 1e7) return {ok:false, error:'Escriba una tasa BCV válida.'};
  TASA_BCV = {
    valor: Math.round(n * 10000) / 10000,
    fecha: new Date().toISOString().slice(0, 10),
    fuente: 'Carga manual',
    actualizado: new Date().toISOString()
  };
  tasaBcvGuardar();
  return {ok:true, tasa:TASA_BCV};
}
function tasaBcvPrecioBs(usd){
  const u = Number(usd);
  return TASA_BCV.valor > 0 && isFinite(u) ? Math.round(u * TASA_BCV.valor * 100) / 100 : 0;
}
function tasaBcvHTML(){
  const admin = accesoPuede('usuarios');
  const tasa = TASA_BCV;
  let h = '<div class="card"><header><h3>Tasa BCV del día</h3><div class="der">' +
    (tasa.valor > 0 ? pill('Bs ' + fmt(tasa.valor), 'ok') : pill('Sin actualizar', 'oro')) +
    '</div></header><div class="cuerpo">';
  if (tasa.valor > 0){
    h += '<p><b>1 USD = Bs ' + fmt(tasa.valor) + '</b></p>';
    const fechaTasa = (typeof fechaBonita === 'function') ? fechaBonita(tasa.fecha) : String(tasa.fecha || '').slice(0, 10);
    h += '<p class="ayuda">Fuente: ' + escapar(tasa.fuente || 'BCV') +
      (fechaTasa ? ' · ' + escapar(fechaTasa) : '') + '.</p>';
    h += '<p><b>Licencia anual: USD ' + LICENCIA_PRECIO_USD.toFixed(2) + ' = Bs ' +
      fmt(tasaBcvPrecioBs(LICENCIA_PRECIO_USD)) + '</b> a la tasa mostrada.</p>';
    h += '<p><b>Suscripción 3 períodos: USD ' + LICENCIA_PRECIO_SUSCRIPCION_USD.toFixed(2) + ' = Bs ' +
      fmt(tasaBcvPrecioBs(LICENCIA_PRECIO_SUSCRIPCION_USD)) + '</b> a la tasa mostrada.</p>';
  } else {
    h += '<p><b>No hay una tasa BCV guardada.</b></p>' +
      '<p class="ayuda">Pulse <b>Actualizar tasa BCV</b> para consultar el servicio. Si trabaja sin conexión, ' +
      'el administrador puede cargar la tasa manualmente.</p>';
  }
  h += '<p><button class="btn" data-accion="tasa-bcv-actualizar">Actualizar tasa BCV</button></p>';
  if (admin){
    h += '<div class="campo"><label for="tasa-bcv-manual">Tasa manual (Bs por USD)</label>' +
      '<input id="tasa-bcv-manual" class="inp" inputmode="decimal" autocomplete="off" placeholder="Ej.: 36,50"></div>' +
      '<p><button class="btn" data-accion="tasa-bcv-manual">Guardar tasa manual</button></p>';
  }
  h += '<p class="ayuda">La tasa se consulta al abrir el sistema y se conserva para trabajar sin conexión. ' +
    'El código de licencia que emite el administrador guarda la tasa y los bolívares del momento del pago.</p>';
  h += '</div></div>';
  return h;
}
function accionTasaBcv(nombre, el){
  if (nombre === 'tasa-bcv-actualizar'){
    tasaBcvActualizar(false);
    return true;
  }
  if (nombre === 'tasa-bcv-manual'){
    const r = tasaBcvEstablecer(accesoValor('tasa-bcv-manual'));
    LICENCIA_AVISO = r.ok ? 'Tasa BCV guardada: Bs ' + fmt(r.tasa.valor) + ' por USD.' : r.error;
    LICENCIA_AVISO_TIPO = r.ok ? 'ok' : 'error';
    render();
    return true;
  }
  return false;
}
function tasaBcvAplicarClase(){
  try {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    const activa = typeof sesionActiva === 'function' && sesionActiva();
    const licenciada = !activa || (typeof licenciaEsMaster === 'function' && licenciaEsMaster()) ||
      (typeof licenciaActivaEntidad === 'function' && !!licenciaActivaEntidad(ESTADO));
    document.body.classList.toggle('sin-licencia', !!activa && !licenciada);
  } catch (e) {}
}

var TASA_BCV_API = {
  iniciar: tasaBcvIniciar,
  actualizar: tasaBcvActualizar,
  establecer: tasaBcvEstablecer,
  cargar: tasaBcvCargar,
  leer: function(){ return {valor:TASA_BCV.valor, fecha:TASA_BCV.fecha, fuente:TASA_BCV.fuente,
    actualizado:TASA_BCV.actualizado}; },
  precioBs: tasaBcvPrecioBs,
  vista: tasaBcvHTML
};
