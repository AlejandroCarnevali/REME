/* ================================================================== ÓRDENES DE LICENCIA
   Flujo de pago: orden pending_verification → Telegram → panel master → aprobación
   → entitlements activos. La app consulta el estado y desbloquea sin recargar.
   ========================================================================== */

var LIC_ORDEN_CLAVE = 'reme.licencia.orden.activa.v1';
var LIC_ORDEN_ENT_CLAVE = 'reme.licencia.entitlements.v1';
var LIC_ORDEN_CONFIG = null;
var LIC_ORDEN_ACTIVA = null;
var LIC_ORDEN_ENTITLEMENTS = [];
var LIC_ORDEN_PLAN = 'single_year';
var LIC_ORDEN_ANIO = 0;
var LIC_ORDEN_TIMER = null;
var LIC_ORDEN_INICIADO = false;
var LIC_ORDEN_EN_CURSO = false;
var LIC_ORDEN_ERROR_CONFIG = '';

function licenciasApiBase(){
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) return location.origin + '/api/licencias';
  return 'https://reme31.vercel.app/api/licencias';
}
function licenciasWebBase(){
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) return location.origin;
  return 'https://reme31.vercel.app';
}
function rifOrden(valor){
  return String(valor === undefined || valor === null ? '' : valor).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function fechaHoyInput(){
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fechaBonita(valor){
  const s = String(valor || '');
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return m[3] + '/' + m[2] + '/' + m[1];
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toLocaleDateString('es-VE');
  return s || '—';
}
function montoBsOrden(usd, tasa){
  const u = Number(usd), t = Number(tasa);
  if (!isFinite(u) || !isFinite(t) || t <= 0) return 0;
  return Math.round(u * t * 100) / 100;
}
function tasaOrdenActual(){
  if (LIC_ORDEN_CONFIG && LIC_ORDEN_CONFIG.tasa && Number(LIC_ORDEN_CONFIG.tasa.valor) > 0) return LIC_ORDEN_CONFIG.tasa;
  if (typeof TASA_BCV !== 'undefined' && TASA_BCV && Number(TASA_BCV.valor) > 0) {
    return { valor:TASA_BCV.valor, fecha:TASA_BCV.fecha, fuente:TASA_BCV.fuente };
  }
  return null;
}
function anioOrdenActual(){
  const activo = Number(licenciaAnioEntidad(ESTADO)) || 0;
  const elegido = Number(LIC_ORDEN_ANIO) || 0;
  const anio = elegido >= 2000 && elegido <= 2100 ? elegido : activo;
  return anio >= 2000 && anio <= 2100 ? anio : 0;
}
function planOrdenActual(){
  const anio = anioOrdenActual();
  if (LIC_ORDEN_PLAN === 'trial') return { id:'trial', usd:0, anios:[anio], label:'Prueba gratuita 1 ejercicio económico comparativo' };
  if (LIC_ORDEN_PLAN === 'three_years') return { id:'three_years', usd:90, anios:[anio, anio + 1, anio + 2], label:'Pack 3 ejercicios consecutivos' };
  return { id:'single_year', usd:40, anios:[anio], label:'Ejercicio ' + (anio || '—') };
}
function apiLicencias(ruta, opciones){
  if (typeof fetch !== 'function') return Promise.reject(new Error('Este navegador no permite consultar el servicio de licencias.'));
  const o = opciones || {};
  const headers = { accept:'application/json' };
  if (o.body !== undefined) headers['content-type'] = 'application/json';
  return fetch(licenciasApiBase() + ruta, {
    method:o.method || 'GET', headers,
    body:o.body === undefined ? undefined : JSON.stringify(o.body),
    cache:'no-store'
  }).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(d){
      if (!r.ok) {
        const err = new Error((d && d.error) || ('No se pudo completar la operación (HTTP ' + r.status + ').'));
        err.status = r.status;
        err.codigo = d && d.codigo;
        throw err;
      }
      return d;
    });
  });
}
function ordenClave(base){
  return (typeof claveDeEspacio === 'function') ? claveDeEspacio(base, (typeof espacioActual === 'function') ? espacioActual() : '') : base;
}
function ordenLeerActiva(){
  try {
    const raw = localStorage.getItem(ordenClave(LIC_ORDEN_CLAVE));
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && d.id ? d : null;
  } catch (e) { return null; }
}
function ordenGuardarActiva(){
  try {
    if (LIC_ORDEN_ACTIVA) localStorage.setItem(ordenClave(LIC_ORDEN_CLAVE), JSON.stringify(LIC_ORDEN_ACTIVA));
    else localStorage.removeItem(ordenClave(LIC_ORDEN_CLAVE));
  } catch (e) {}
}
function ordenCargarEntitlementsCache(){
  try {
    const raw = localStorage.getItem(ordenClave(LIC_ORDEN_ENT_CLAVE));
    const lista = raw ? JSON.parse(raw) : [];
    LIC_ORDEN_ENTITLEMENTS = Array.isArray(lista) ? lista.filter(function(x){ return x && x.rif && x.fiscal_year; }) : [];
  } catch (e) { LIC_ORDEN_ENTITLEMENTS = []; }
}
function ordenGuardarEntitlements(){
  try { localStorage.setItem(ordenClave(LIC_ORDEN_ENT_CLAVE), JSON.stringify(LIC_ORDEN_ENTITLEMENTS.slice(0, 300))); } catch (e) {}
}
function ordenPuedeRenderizar(){
  return !(typeof sesionActiva === 'function' && !sesionActiva());
}
function ordenCargarConfig(){
  return apiLicencias('/config').then(function(d){
    LIC_ORDEN_CONFIG = d;
    LIC_ORDEN_ERROR_CONFIG = '';
    if (d && d.tasa && Number(d.tasa.valor) > 0 && typeof TASA_BCV !== 'undefined' && (!TASA_BCV.valor)) {
      TASA_BCV = { valor:d.tasa.valor, fecha:d.tasa.fecha || '', fuente:d.tasa.fuente || 'BCV', actualizado:d.tasa.actualizado || new Date().toISOString() };
      if (typeof tasaBcvGuardar === 'function') tasaBcvGuardar();
    }
    try { if (ordenPuedeRenderizar() && typeof render === 'function') render(); } catch (e2) {}
  }).catch(function(error){
    LIC_ORDEN_ERROR_CONFIG = error && error.message ? error.message : 'No se pudo cargar la configuración de pago.';
    try { if (ordenPuedeRenderizar() && typeof render === 'function') render(); } catch (e2) {}
  });
}
function ordenCargarEntitlements(){
  const rif = ESTADO && ESTADO.empresa ? rifOrden(ESTADO.empresa.rif) : '';
  if (!rif) return Promise.resolve();
  return apiLicencias('/entitlements?rif=' + encodeURIComponent(rif)).then(function(d){
    const nuevos = Array.isArray(d.entitlements) ? d.entitlements : [];
    LIC_ORDEN_ENTITLEMENTS = LIC_ORDEN_ENTITLEMENTS.filter(function(x){ return x.rif !== rif; }).concat(nuevos);
    ordenGuardarEntitlements();
    try { if (ordenPuedeRenderizar() && typeof render === 'function') render(); } catch (e) {}
  }).catch(function(){});
}
function remotoActivo(estado){
  if (!estado || !estado.empresa) return null;
  const rif = rifOrden(estado.empresa.rif);
  const anio = licenciaAnioEntidad(estado);
  if (!rif || !anio) return null;
  for (let i = 0; i < LIC_ORDEN_ENTITLEMENTS.length; i++){
    const e = LIC_ORDEN_ENTITLEMENTS[i];
    if (e.status === 'active' && e.rif === rif && Number(e.fiscal_year) === anio) {
      const anios = LIC_ORDEN_ENTITLEMENTS.filter(function(x){
        return x.order_id === e.order_id && x.status === 'active';
      }).map(function(x){ return Number(x.fiscal_year); }).sort(function(a, b){ return a - b; });
      return {
        tipo:'REMOTA', remota:true, rif:rif, anio:anio, anios:anios.length ? anios : [anio],
        order_id:e.order_id, plan_type:e.plan_type, montoUSD:e.plan_type === 'trial' ? 0 : (e.plan_type === 'three_years' ? 90 : 40),
        emitida:e.activated_at || e.created_at || ''
      };
    }
  }
  return null;
}
function ordenEntitlementsAgregar(lista){
  (lista || []).forEach(function(e){
    if (!e || !e.order_id || !e.rif || !e.fiscal_year) return;
    LIC_ORDEN_ENTITLEMENTS = LIC_ORDEN_ENTITLEMENTS.filter(function(x){
      return !(x.order_id === e.order_id && Number(x.fiscal_year) === Number(e.fiscal_year));
    });
    if (e.status === 'active') LIC_ORDEN_ENTITLEMENTS.push(e);
  });
  ordenGuardarEntitlements();
}
function ordenAplicarEstado(d){
  if (!d || !d.order) return;
  LIC_ORDEN_ACTIVA = d.order;
  ordenGuardarActiva();
  if (d.order.status === 'approved') {
    ordenEntitlementsAgregar(d.entitlements || []);
    ordenDetenerPoll();
    LICENCIA_AVISO = 'Pago verificado. La licencia quedó activa para ' +
      ((d.entitlements || []).map(function(e){ return e.fiscal_year; }).join(', ') || d.order.fiscal_year_start) + '.';
    LICENCIA_AVISO_TIPO = 'ok';
  } else if (d.order.status === 'rejected') {
    ordenDetenerPoll();
    LICENCIA_AVISO = 'Pago rechazado: ' + (d.order.rejection_reason || 'el master no confirmó el comprobante.');
    LICENCIA_AVISO_TIPO = 'error';
  }
  try { if (ordenPuedeRenderizar() && typeof render === 'function') render(); } catch (e) {}
}
function ordenDetenerPoll(){
  if (LIC_ORDEN_TIMER){ clearInterval(LIC_ORDEN_TIMER); LIC_ORDEN_TIMER = null; }
}
function ordenProgramarPoll(){
  ordenDetenerPoll();
  if (typeof setInterval !== 'function') return;
  LIC_ORDEN_TIMER = setInterval(function(){
    if (!LIC_ORDEN_ACTIVA || LIC_ORDEN_ACTIVA.status !== 'pending_verification') { ordenDetenerPoll(); return; }
    ordenConsultarActiva();
  }, 10000);
}
function ordenConsultarActiva(){
  const id = LIC_ORDEN_ACTIVA && LIC_ORDEN_ACTIVA.id;
  if (!id || LIC_ORDEN_EN_CURSO) return Promise.resolve();
  LIC_ORDEN_EN_CURSO = true;
  return apiLicencias('/orden?id=' + encodeURIComponent(id)).then(function(d){
    LIC_ORDEN_EN_CURSO = false;
    ordenAplicarEstado(d);
  }).catch(function(){
    LIC_ORDEN_EN_CURSO = false;
  });
}
function ordenIniciarPollSiPendiente(){
  if (LIC_ORDEN_ACTIVA && LIC_ORDEN_ACTIVA.status === 'pending_verification'){
    ordenProgramarPoll();
    ordenConsultarActiva();
  }
}
function ordenesLicenciaIniciar(){
  if (LIC_ORDEN_INICIADO) return;
  LIC_ORDEN_INICIADO = true;
  ordenCargarEntitlementsCache();
  LIC_ORDEN_ACTIVA = ordenLeerActiva();
  if (typeof fetch !== 'function') return;
  ordenCargarConfig();
  ordenCargarEntitlements();
  ordenIniciarPollSiPendiente();
}
function ordenesRecargarSesion(){
  ordenDetenerPoll();
  LIC_ORDEN_ACTIVA = ordenLeerActiva();
  ordenCargarEntitlementsCache();
  LIC_ORDEN_PLAN = 'single_year';
  LIC_ORDEN_ANIO = 0;
  LICENCIA_AVISO = '';
  if (typeof fetch === 'function'){
    ordenCargarEntitlements();
    ordenIniciarPollSiPendiente();
  }
}
function ordenEnviarReporte(){
  if (LIC_ORDEN_EN_CURSO) return Promise.resolve();
  const u = (typeof accesoActual === 'function') ? accesoActual() : null;
  const emp = (ESTADO && ESTADO.empresa) || {};
  const rif = rifOrden(emp.rif);
  const anio = anioOrdenActual();
  if (!rif){ LICENCIA_AVISO = 'Cargue primero el RIF de la entidad en Entidad y período.'; LICENCIA_AVISO_TIPO = 'error'; render(); return Promise.resolve(); }
  if (!anio){ LICENCIA_AVISO = 'Cargue al menos un ejercicio antes de reportar el pago.'; LICENCIA_AVISO_TIPO = 'error'; render(); return Promise.resolve(); }
  const metodo = (typeof accesoValor === 'function' ? accesoValor('ord-metodo') : 'pago_movil') || 'pago_movil';
  const banco = typeof accesoValor === 'function' ? accesoValor('ord-banco') : '';
  const referencia = typeof accesoValor === 'function' ? accesoValor('ord-referencia') : '';
  const fecha = (typeof accesoValor === 'function' ? accesoValor('ord-fecha') : '') || fechaHoyInput();
  const plan = planOrdenActual();
  LIC_ORDEN_EN_CURSO = true;
  LICENCIA_AVISO = '';
  return apiLicencias('/ordenes', {
    method:'POST',
    body:{
      rif, entity_name:emp.nombre || '', plan_type:plan.id, fiscal_year_start:anio,
      payment_method:metodo, source_bank:banco, reference_last6:referencia, payment_date:fecha,
      user_id:u ? u.id : null, user_name:u && typeof accesoNombreCompleto === 'function' ? accesoNombreCompleto(u) : '',
      user_email:u ? u.usuario : ''
    }
  }).then(function(d){
    LIC_ORDEN_EN_CURSO = false;
    if (!d || !d.order) throw new Error('El servicio no devolvió la orden.');
    LIC_ORDEN_ACTIVA = d.order;
    ordenGuardarActiva();
    LICENCIA_AVISO = '';
    ordenProgramarPoll();
    render();
  }).catch(function(error){
    LIC_ORDEN_EN_CURSO = false;
    LICENCIA_AVISO = error && error.message ? error.message : 'No se pudo reportar el pago.';
    LICENCIA_AVISO_TIPO = 'error';
    render();
  });
}
function ordenSolicitarPrueba(){
  if (LIC_ORDEN_EN_CURSO) return Promise.resolve();
  const u = (typeof accesoActual === 'function') ? accesoActual() : null;
  const emp = (ESTADO && ESTADO.empresa) || {};
  const rif = rifOrden(emp.rif);
  const anio = anioOrdenActual();
  if (!rif || !anio) {
    LICENCIA_AVISO = 'Cargue el RIF y al menos un ejercicio antes de activar la prueba gratuita.';
    LICENCIA_AVISO_TIPO = 'error';
    render();
    return Promise.resolve();
  }
  if (!u) {
    LICENCIA_AVISO = 'Inicie sesión para activar la prueba gratuita 1 ejercicio económico comparativo.';
    LICENCIA_AVISO_TIPO = 'error';
    render();
    return Promise.resolve();
  }
  LIC_ORDEN_EN_CURSO = true;
  LICENCIA_AVISO = '';
  return apiLicencias('/prueba', {
    method:'POST',
    body:{
      rif, fiscal_year:anio, entity_name:emp.nombre || '',
      user_id:u.id || null, user_name:(typeof accesoNombreCompleto === 'function') ? accesoNombreCompleto(u) : '',
      user_email:u.usuario || ''
    }
  }).then(function(){
    LIC_ORDEN_EN_CURSO = false;
    LICENCIA_AVISO = 'Prueba gratuita 1 ejercicio económico comparativo activada para el ejercicio ' + anio + '.';
    LICENCIA_AVISO_TIPO = 'ok';
    return ordenCargarEntitlements();
  }).then(function(){
    LIC_ORDEN_EN_CURSO = false;
    render();
  }).catch(function(error){
    LIC_ORDEN_EN_CURSO = false;
    LICENCIA_AVISO = error && error.message ? error.message : 'No se pudo activar la prueba gratuita.';
    LICENCIA_AVISO_TIPO = 'error';
    render();
  });
}
function ordenCopiar(texto){
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(String(texto || '')).then(function(){
      LICENCIA_AVISO = 'Dato copiado al portapapeles.'; LICENCIA_AVISO_TIPO = 'ok'; render();
    }).catch(function(){});
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = String(texto || ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    LICENCIA_AVISO = 'Dato copiado al portapapeles.'; LICENCIA_AVISO_TIPO = 'ok'; render();
  } catch (e) {}
  return Promise.resolve();
}
function ordenBotonCopiar(valor){
  return '<button class="btn mini" type="button" data-accion="orden-copiar" data-texto="' + escapar(valor) + '">Copiar</button>';
}
function ordenFilaDato(etiqueta, valor){
  return '<div class="ord-dato"><span>' + escapar(etiqueta) + '</span><b>' + escapar(valor || '—') + '</b>' + (valor ? ordenBotonCopiar(valor) : '') + '</div>';
}
function ordenBancosHTML(plan, tasa){
  const bancos = LIC_ORDEN_CONFIG && LIC_ORDEN_CONFIG.bancos;
  const monto = tasa ? montoBsOrden(plan.usd, tasa.valor) : 0;
  const montoTxt = monto ? 'Bs ' + fmt(monto) : 'Tasa pendiente';
  let h = '<div class="ord-bancos">';
  const pm = bancos && bancos.pago_movil || {};
  const tr = bancos && bancos.transferencia || {};
  h += '<div class="ord-banco-card"><h4>Pago Móvil</h4>' +
    ordenFilaDato('Banco', pm.banco || '') + ordenFilaDato('Teléfono', pm.telefono || '') +
    ordenFilaDato('Cédula/RIF', pm.cedula || '') + ordenFilaDato('Titular', pm.titular || '') +
    ordenFilaDato('Monto exacto en Bs.', montoTxt) + '</div>';
  h += '<div class="ord-banco-card"><h4>Transferencia</h4>' +
    ordenFilaDato('Banco', tr.banco || '') + ordenFilaDato('Cuenta', tr.cuenta || '') +
    ordenFilaDato('Cédula/RIF', tr.cedula || '') + ordenFilaDato('Titular', tr.titular || '') +
    ordenFilaDato('Monto exacto en Bs.', montoTxt) + '</div>';
  h += '</div>';
  if (!pm.banco && !tr.banco) {
    h += '<div class="nota oro">Los datos bancarios aún no están configurados en el servidor. El administrador debe cargar las variables REME_BANK_*.</div>';
  }
  return h;
}
function ordenTarjetaPlan(plan, tasa, seleccionado){
  const es3 = plan.id === 'three_years';
  const esPrueba = plan.id === 'trial';
  const monto = tasa && plan.usd > 0 ? montoBsOrden(plan.usd, tasa.valor) : 0;
  const anios = es3 ? (plan.anios[0] + '–' + plan.anios[2]) : String(plan.anios[0] || '—');
  const tag = esPrueba ? 'PRUEBA GRATUITA' : (es3 ? 'AHORRAS USD 30.00' : 'UN EJERCICIO');
  const titulo = esPrueba ? 'Prueba gratuita 1 ejercicio económico comparativo' : (es3 ? 'Pack 3 ejercicios consecutivos' : 'Ejercicio ' + anios);
  const detalle = esPrueba
    ? 'Cubre el ejercicio ' + anios + ' y su comparativo inmediato. Una vez por usuario y RIF.'
    : (es3 ? 'Cubre ' + anios + ' (3 consecutivos) y su comparativo inmediato.' : 'Cubre ' + anios + ' y el comparativo inmediato');
  return '<button type="button" class="ord-plan' + (seleccionado ? ' sel' : '') + '" data-accion="orden-plan" data-plan="' + plan.id + '">' +
    '<span class="ord-plan-tag">' + escapar(tag) + '</span>' +
    '<strong>' + escapar(titulo) + '</strong>' +
    '<em>' + escapar(detalle) + '</em>' +
    '<b>' + (esPrueba ? 'GRATIS' : 'USD ' + Number(plan.usd).toFixed(2)) + '</b>' +
    (esPrueba ? '<small>Sin pago · activación inmediata</small>' : (monto ? '<small>≈ Bs ' + fmt(monto) + ' a la tasa actual</small>' : '<small>Tasa BCV pendiente</small>')) +
    '</button>';
}
function ordenEstadoHTML(e){
  const o = LIC_ORDEN_ACTIVA;
  const plan = o.plan_type === 'three_years' ? 'Pack 3 ejercicios' : 'Ejercicio único';
  if (o.status === 'approved') {
    return '<div class="card"><header><h3>Pago aprobado</h3><div class="der">' + pill('Licencia activa', 'ok') + '</div></header><div class="cuerpo">' +
      '<p><b>La orden ' + escapar(o.id) + ' fue aprobada.</b></p>' +
      '<p class="ayuda">El ejercicio ' + escapar(o.fiscal_year_start + '–' + o.fiscal_year_end) + ' quedó habilitado. Ya puede descargar, imprimir y exportar.</p>' +
      '<p><button class="btn" type="button" data-accion="orden-nueva">Realizar otra compra</button></p></div></div>';
  }
  const pendiente = o.status === 'pending_verification';
  let h = '<div class="card"><header><h3>' + (pendiente ? 'Verificando tu pago…' : 'Pago rechazado') + '</h3><div class="der">' +
    (pendiente ? pill('Pendiente', 'oro') : pill('Rechazado', 'err')) + '</div></header><div class="cuerpo">';
  if (pendiente) {
    h += '<p class="ayuda">El master está revisando el comprobante. Esta pantalla se actualiza automáticamente cada 10 segundos; no hace falta recargar.</p>';
  } else {
    h += '<div class="nota rojo"><b>Motivo:</b> ' + escapar(o.rejection_reason || 'El pago no fue confirmado.') + '</div>' +
      '<p class="ayuda">Corrija los datos del pago y envíelo de nuevo. Debe usar una referencia de comprobante distinta.</p>' +
      '<p><button class="btn primario" type="button" data-accion="orden-corregir">Corregir y reenviar</button></p>';
  }
  h += '<div class="ord-resumen"><div><span>Orden</span><b class="mono">' + escapar(o.id) + '</b></div>' +
    '<div><span>RIF</span><b>' + escapar(o.rif) + '</b></div>' +
    '<div><span>Plan</span><b>' + escapar(plan) + '</b></div>' +
    '<div><span>Ejercicios</span><b>' + escapar(o.fiscal_year_start + '–' + o.fiscal_year_end) + '</b></div>' +
    '<div><span>Método</span><b>' + escapar(o.payment_method === 'pago_movil' ? 'Pago Móvil' : 'Transferencia') + '</b></div>' +
    '<div><span>Banco emisor</span><b>' + escapar(o.source_bank) + '</b></div>' +
    '<div><span>Últimos 6</span><b class="mono">' + escapar(o.reference_last6) + '</b></div>' +
    '<div><span>Fecha de pago</span><b>' + escapar(fechaBonita(o.payment_date)) + '</b></div>' +
    '<div><span>Monto USD</span><b>USD ' + Number(o.amount_usd).toFixed(2) + '</b></div>' +
    '<div><span>Tasa BCV congelada</span><b>Bs ' + fmt(Number(o.bcv_rate)) + '</b></div>' +
    '<div><span>Monto exacto Bs</span><b>Bs ' + fmt(Number(o.amount_ves)) + '</b></div>' +
    '</div>';
  if (pendiente) {
    h += '<p><button class="btn" type="button" data-accion="orden-refrescar">Actualizar estado ahora</button></p>';
  }
  h += '</div></div>';
  return h;
}
function vistaOrdenPagoHTML(estado){
  const e = estado || ESTADO || {};
  const emp = e.empresa || {};
  const rif = rifOrden(emp.rif);
  const anio = anioOrdenActual();
  if (LIC_ORDEN_ACTIVA && (LIC_ORDEN_ACTIVA.status === 'pending_verification' || LIC_ORDEN_ACTIVA.status === 'approved' || LIC_ORDEN_ACTIVA.status === 'rejected')) {
    return ordenEstadoHTML(e);
  }
  if (!rif) {
    return '<div class="card"><header><h3>Pago de licencia</h3><div class="der">' + pill('Falta el RIF', 'err') + '</div></header><div class="cuerpo">' +
      '<div class="nota oro">Antes de iniciar el pago debe cargar el <b>RIF de la entidad</b> en Entidad y período. Sin RIF no se puede emitir la orden.</div>' +
      '<p><button class="btn" type="button" data-accion="tab" data-tab="entidad">Ir a Entidad y período</button></p></div></div>';
  }
  if (!anio) {
    return '<div class="card"><header><h3>Pago de licencia</h3><div class="der">' + pill('Falta el ejercicio', 'err') + '</div></header><div class="cuerpo">' +
      '<div class="nota oro">Cargue al menos un ejercicio para generar la orden de pago.</div></div></div>';
  }
  if (!LIC_ORDEN_CONFIG) {
    return '<div class="card"><header><h3>Pago de licencia</h3><div class="der">' + pill('Cargando', 'info') + '</div></header><div class="cuerpo">' +
      (LIC_ORDEN_ERROR_CONFIG ? '<div class="nota rojo">' + escapar(LIC_ORDEN_ERROR_CONFIG) + '</div>' :
        '<p class="ayuda">Cargando datos bancarios y tasa BCV…</p>') +
      '<p><button class="btn" type="button" data-accion="orden-recargar-config">Reintentar</button></p></div></div>';
  }
  const tasa = tasaOrdenActual();
  const plan = planOrdenActual();
  const monto = tasa && plan.usd > 0 ? montoBsOrden(plan.usd, tasa.valor) : 0;
  let h = '<div class="card"><header><h3>Pago de licencia</h3><div class="der">' + pill('RIF ' + rif, 'info') + '</div></header><div class="cuerpo">';
  h += '<p class="ayuda">Elija el plan y el ejercicio que necesita. No está limitado al ejercicio de presentación: puede comprar el pack de tres ejercicios consecutivos desde el año que indique.</p>';
  h += '<div class="ord-anio-campo"><label for="ord-anio">' +
    (plan.id === 'three_years' ? 'Primer ejercicio del pack (3 consecutivos)' : 'Ejercicio') + '</label>' +
    '<input id="ord-anio" class="inp" type="number" min="2000" max="2100" step="1" value="' + escapar(String(anio)) + '" data-k="ord-anio" data-accion="orden-anio">' +
    '<button class="btn mini" type="button" data-accion="orden-aplicar-anio">Aplicar año</button>' +
    (plan.id === 'three_years' ? '<small>El pack cubre ' + escapar(plan.anios[0] + '–' + plan.anios[2]) + '.</small>' : '') +
    '</div>';
  h += '<div class="ord-planes">' +
    ordenTarjetaPlan({ id:'single_year', usd:40, anios:[anio], label:'Ejercicio' }, tasa, LIC_ORDEN_PLAN === 'single_year') +
    ordenTarjetaPlan({ id:'three_years', usd:90, anios:[anio, anio + 1, anio + 2], label:'Pack 3 ejercicios' }, tasa, LIC_ORDEN_PLAN === 'three_years') +
    ordenTarjetaPlan({ id:'trial', usd:0, anios:[anio], label:'Prueba gratuita' }, tasa, LIC_ORDEN_PLAN === 'trial') +
    '</div>';
  if (plan.id === 'trial') {
    h += '<div class="nota ok"><b>Prueba gratuita 1 ejercicio económico comparativo.</b> Cubre el ejercicio ' + escapar(String(anio)) + ' y su comparativo inmediato. Es una sola vez por usuario y RIF, no requiere pago y se activa de inmediato.</div>' +
      '<p><button class="btn primario" type="button" data-accion="orden-prueba">Activar mi año de prueba</button></p>' +
      '<p class="ayuda">Si esta cuenta o este RIF ya usaron la prueba gratuita, el sistema lo indicará y podrá comprar una licencia.</p>';
    h += '</div></div>';
    return h;
  }
  if (tasa) {
    h += '<div class="ord-tasa"><span>1 USD = Bs ' + fmt(Number(tasa.valor)) + '</span><small>BCV · ' + escapar(fechaBonita(tasa.fecha)) + (tasa.fuente ? ' · ' + escapar(tasa.fuente) : '') + '</small></div>';
    h += '<p><b>Total a pagar: USD ' + Number(plan.usd).toFixed(2) + ' = Bs ' + fmt(monto) + '</b></p>';
  } else {
    h += '<div class="nota oro">No se pudo consultar la tasa BCV. Actualice la tasa BCV o intente de nuevo antes de pagar.</div>';
  }
  h += '<h4 class="ord-sub">Datos para el pago</h4>' + ordenBancosHTML(plan, tasa);
  h += '<h4 class="ord-sub">Reportar el pago</h4>' +
    '<div class="ord-form">' +
      '<div class="campo"><label for="ord-metodo">Método</label><select id="ord-metodo" class="inp"><option value="pago_movil">Pago Móvil</option><option value="transferencia">Transferencia</option></select></div>' +
      '<div class="campo"><label for="ord-banco">Banco emisor</label><input id="ord-banco" class="inp" maxlength="120" autocomplete="off" placeholder="Ej.: Banesco"></div>' +
      '<div class="campo"><label for="ord-referencia">Últimos 6 dígitos de la referencia</label><input id="ord-referencia" class="inp" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Ej.: 123456"></div>' +
      '<div class="campo"><label for="ord-fecha">Fecha de pago</label><input id="ord-fecha" class="inp" type="date" value="' + fechaHoyInput() + '"></div>' +
      '<p style="grid-column:1/-1"><button class="btn primario" type="button" data-accion="orden-enviar">Enviar reporte de pago</button></p>' +
    '</div>';
  h += '<p class="ayuda">Al enviar, la orden queda en <b>verificación</b> y el master recibe una alerta en Telegram. La pantalla se actualizará sola cuando sea aprobada o rechazada.</p>';
  h += '</div></div>';
  return h;
}
function accionOrdenLicencia(nombre, el){
  if (nombre === 'orden-plan') {
    const p = el ? el.getAttribute('data-plan') : 'single_year';
    LIC_ORDEN_PLAN = (p === 'three_years' || p === 'trial') ? p : 'single_year';
    render();
    return true;
  }
  if (nombre === 'orden-anio') {
    const n = Number(el ? el.value : 0);
    if (n >= 2000 && n <= 2100) LIC_ORDEN_ANIO = n;
    render();
    return true;
  }
  if (nombre === 'orden-aplicar-anio') {
    const campo = (typeof document !== 'undefined') ? document.getElementById('ord-anio') : null;
    const n = Number(campo ? campo.value : 0);
    if (n >= 2000 && n <= 2100) {
      LIC_ORDEN_ANIO = n;
      render();
    }
    return true;
  }
  if (nombre === 'orden-prueba') { ordenSolicitarPrueba(); return true; }
  if (nombre === 'orden-recargar-config') { ordenCargarConfig(); return true; }
  if (nombre === 'orden-copiar') {
    ordenCopiar(el ? el.getAttribute('data-texto') : '');
    return true;
  }
  if (nombre === 'orden-enviar') { ordenEnviarReporte(); return true; }
  if (nombre === 'orden-refrescar') { ordenConsultarActiva(); return true; }
  if (nombre === 'orden-corregir') {
    const o = LIC_ORDEN_ACTIVA;
    if (o) {
      LIC_ORDEN_PLAN = o.plan_type === 'three_years' ? 'three_years' : 'single_year';
      LIC_ORDEN_ANIO = Number(o.fiscal_year_start) || 0;
    }
    LIC_ORDEN_ACTIVA = null;
    ordenGuardarActiva();
    LICENCIA_AVISO = '';
    render();
    return true;
  }
  if (nombre === 'orden-nueva') {
    LIC_ORDEN_ACTIVA = null;
    ordenGuardarActiva();
    LIC_ORDEN_PLAN = 'single_year';
    LIC_ORDEN_ANIO = 0;
    LICENCIA_AVISO = '';
    render();
    return true;
  }
  if (nombre === 'orden-abrir-master') {
    return true;
  }
  return false;
}

var LIC_ORDENES_API = {
  iniciar: ordenesLicenciaIniciar,
  config: ordenCargarConfig,
  entitlements: ordenCargarEntitlements,
  activo: function(){ return LIC_ORDEN_ACTIVA; },
  remotoActivo: remotoActivo,
  enviar: ordenEnviarReporte,
  consultar: ordenConsultarActiva,
  baseApi: licenciasApiBase
};
