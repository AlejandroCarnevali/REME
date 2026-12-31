/* ================================================================== LICENCIAS
   Licencias de REME por entidad/RIF y ejercicio, firmadas offline con ECDSA
   P-256. El producto solo contiene la clave pública: las licencias y la
   credencial maestra se emiten con la clave privada que conserva el autor.
   ========================================================================== */

var CLAVE_LICENCIAS = 'ajuste31.licencias.v1';
var CLAVE_MAESTRO_FIRMADO = 'ajuste31.maestro.v1';
var LICENCIA_CLAVE_PUBLICA = '4af7b9742f55df65b54dbe08e7f97d605d42e3ad95724a17362166977bd1f6b7b769094ac53bc4eef4d4e2fcb593c9b50046e12479fbec5a427056b97c6faf78';
var LICENCIA_PRECIO_USD = 40;
var LICENCIA_PRECIO_SUSCRIPCION_USD = 90;
var LICENCIAS = [];
var LICENCIAS_INVALIDAS = 0;
var MAESTRO_FIRMADO = null;
var LICENCIA_AVISO = '';
var LICENCIA_AVISO_TIPO = 'error';
function licenciaClave(base){
  return (typeof claveDeEspacio === 'function') ? claveDeEspacio(base, (typeof espacioActual === 'function') ? espacioActual() : '') : base;
}
var LICENCIA_ACCIONES_SALIDA = ['exportar-xlsx', 'exportar-ajustado', 'exportar-word', 'flujo-xlsx',
  'imprimir', 'cartera-exportar', 'cartera-exportar-todo'];

var LICENCIA_CURVA = {
  p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
  a: BigInt('0xffffffff00000001000000000000000000000000fffffffffffffffffffffffc'),
  b: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
  n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
  gx: BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
  gy: BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')
};

function licenciaMod(a, m){ a %= m; return a < 0n ? a + m : a; }
function licenciaInv(a, m){
  let t = 0n, newt = 1n, r = m, newr = licenciaMod(a, m);
  while (newr !== 0n){
    const q = r / newr;
    const tt = t - q * newt; t = newt; newt = tt;
    const rr = r - q * newr; r = newr; newr = rr;
  }
  if (r !== 1n) return null;
  return t < 0n ? t + m : t;
}
function licenciaPuntoSuma(P, Q){
  if (!P) return Q;
  if (!Q) return P;
  const c = LICENCIA_CURVA;
  let lam;
  if (P.x === Q.x){
    if (licenciaMod(P.y + Q.y, c.p) === 0n) return null;
    const inv = licenciaInv(licenciaMod(2n * P.y, c.p), c.p);
    if (inv === null) return null;
    lam = licenciaMod((3n * P.x * P.x + c.a) * inv, c.p);
  } else {
    const inv = licenciaInv(licenciaMod(Q.x - P.x, c.p), c.p);
    if (inv === null) return null;
    lam = licenciaMod((Q.y - P.y) * inv, c.p);
  }
  const x3 = licenciaMod(lam * lam - P.x - Q.x, c.p);
  const y3 = licenciaMod(lam * (P.x - x3) - P.y, c.p);
  return {x:x3, y:y3};
}
function licenciaPuntoMul(k, P){
  let R = null, Q = P;
  while (k > 0n){
    if (k & 1n) R = licenciaPuntoSuma(R, Q);
    Q = licenciaPuntoSuma(Q, Q);
    k >>= 1n;
  }
  return R;
}
function licenciaBytesABig(bytes, desde, hasta){
  let s = '';
  for (let i = desde; i < hasta; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  return BigInt('0x' + (s || '0'));
}
function licenciaVerificarFirma(payloadHex, firmaHex, publicaHex){
  try {
    if (!/^[0-9a-f]+$/i.test(payloadHex) || (payloadHex.length % 2)) return false;
    if (!/^[0-9a-f]{128}$/i.test(firmaHex)) return false;
    const pub = String(publicaHex || LICENCIA_CLAVE_PUBLICA);
    if (!/^[0-9a-f]{128}$/i.test(pub)) return false;
    const c = LICENCIA_CURVA;
    const x = BigInt('0x' + pub.slice(0, 64));
    const y = BigInt('0x' + pub.slice(64, 128));
    if (x >= c.p || y >= c.p) return false;
    if (licenciaMod(y * y, c.p) !== licenciaMod(x * x * x + c.a * x + c.b, c.p)) return false;
    const bytes = accesoDeHex(payloadHex);
    const firma = accesoDeHex(firmaHex);
    const r = licenciaBytesABig(firma, 0, 32);
    const s = licenciaBytesABig(firma, 32, 64);
    if (r <= 0n || r >= c.n || s <= 0n || s >= c.n) return false;
    const hash = accesoSha256(bytes);
    const z = licenciaBytesABig(hash, 0, 32);
    const w = licenciaInv(s, c.n);
    if (w === null) return false;
    const u1 = licenciaMod(z * w, c.n);
    const u2 = licenciaMod(r * w, c.n);
    const G = {x:c.gx, y:c.gy};
    const Q = {x:x, y:y};
    const R = licenciaPuntoSuma(licenciaPuntoMul(u1, G), licenciaPuntoMul(u2, Q));
    if (!R) return false;
    return licenciaMod(R.x, c.n) === r;
  } catch (e) { return false; }
}
function licenciaRif(valor){
  return String(valor === undefined || valor === null ? '' : valor).trim().toUpperCase().replace(/\s+/g, '');
}
function licenciaAnioEntidad(estado){
  if (!estado) return 0;
  if (estado.anios && estado.anios.length) return Number(estado.anios[estado.anios.length - 1]);
  const cierra = estado.empresa && estado.empresa.cierre ? String(estado.empresa.cierre) : '';
  return /^\d{4}/.test(cierra) ? Number(cierra.slice(0, 4)) : 0;
}
function licenciaDecodificar(codigo){
  try {
    const texto = String(codigo === undefined || codigo === null ? '' : codigo).trim();
    if (!texto || texto.length > 20000) return {ok:false, error:'Código de licencia vacío o demasiado largo.'};
    const partes = texto.split('.');
    if (partes.length !== 3 || partes[0] !== 'REME1') return {ok:false, error:'El formato del código no es de REME.'};
    const payloadHex = partes[1], firmaHex = partes[2];
    if (!/^[0-9a-f]+$/i.test(payloadHex) || (payloadHex.length % 2) || !/^[0-9a-f]{128}$/i.test(firmaHex)){
      return {ok:false, error:'El código está incompleto o fue alterado.'};
    }
    if (!licenciaVerificarFirma(payloadHex, firmaHex, LICENCIA_CLAVE_PUBLICA)){
      return {ok:false, error:'La firma de la licencia no es válida.'};
    }
    const bytes = accesoDeHex(payloadHex);
    let payload;
    try { payload = JSON.parse(new TextDecoder('utf-8').decode(bytes)); }
    catch (e) { return {ok:false, error:'El contenido de la licencia no se puede leer.'}; }
    if (!payload || payload.v !== 1 || (payload.tipo !== 'LICENCIA' && payload.tipo !== 'SUSCRIPCION' && payload.tipo !== 'MAESTRO')){
      return {ok:false, error:'El código no corresponde a una licencia de esta versión.'};
    }
    if (payload.tipo === 'LICENCIA'){
      if (!licenciaRif(payload.rif) || !Number.isInteger(Number(payload.anio)) || Number(payload.anio) < 2000 || Number(payload.anio) > 2100){
        return {ok:false, error:'La licencia no identifica un RIF y un ejercicio válidos.'};
      }
      if (!isFinite(Number(payload.montoUSD)) || Number(payload.montoUSD) < LICENCIA_PRECIO_USD){
        return {ok:false, error:'La licencia no acredita el monto mínimo de USD ' + LICENCIA_PRECIO_USD + '.'};
      }
    }
    if (payload.tipo === 'SUSCRIPCION'){
      if (!licenciaRif(payload.rif) || !Array.isArray(payload.anios) || payload.anios.length !== 3){
        return {ok:false, error:'La suscripción debe identificar un RIF y exactamente 3 ejercicios.'};
      }
      const anios = payload.anios.map(function(x){ return Number(x); });
      if (anios.some(function(y){ return !Number.isInteger(y) || y < 2000 || y > 2100; }) ||
          anios[0] > anios[1] || anios[1] > anios[2] ||
          anios[1] !== anios[0] + 1 || anios[2] !== anios[1] + 1){
        return {ok:false, error:'La suscripción solo cubre 3 ejercicios consecutivos.'};
      }
      if (!isFinite(Number(payload.montoUSD)) || Number(payload.montoUSD) < LICENCIA_PRECIO_SUSCRIPCION_USD){
        return {ok:false, error:'La suscripción no acredita el monto mínimo de USD ' + LICENCIA_PRECIO_SUSCRIPCION_USD + '.'};
      }
      payload.anios = anios;
      payload.anio = anios[2];
    }
    payload.rif = payload.rif ? licenciaRif(payload.rif) : '';
    payload.anio = payload.anio ? Number(payload.anio) : 0;
    return {ok:true, payload:payload, payloadHex:payloadHex, firmaHex:firmaHex};
  } catch (e) {
    return {ok:false, error:'No se pudo verificar el código.'};
  }
}

/* ------------------------------------------------------------- almacén */

function licenciaLeerCodigos(){
  try {
    const local = accesoAlmacenLocal();
    if (!local) return [];
    const raw = local.getItem(licenciaClave(CLAVE_LICENCIAS));
    if (!raw) return [];
    const lista = JSON.parse(raw);
    return Array.isArray(lista) ? lista.filter(function(x){ return typeof x === 'string'; }) : [];
  } catch (e) { return []; }
}
function licenciaGuardarCodigos(codigos){
  try {
    const local = accesoAlmacenLocal();
    if (local) local.setItem(licenciaClave(CLAVE_LICENCIAS), JSON.stringify(codigos));
  } catch (e) {}
}
function licenciaLeerMaestro(){
  try {
    const local = accesoAlmacenLocal();
    if (!local) return {estado:null, invalido:false};
    const raw = local.getItem(licenciaClave(CLAVE_MAESTRO_FIRMADO));
    if (!raw) return {estado:null, invalido:false};
    const store = JSON.parse(raw);
    if (!store || typeof store.code !== 'string' || !store.usuarioId) return {estado:null, invalido:true};
    const v = licenciaDecodificar(store.code);
    if (!v.ok || v.payload.tipo !== 'MAESTRO') return {estado:null, invalido:true};
    const u = (ACCESO ? ACCESO.usuarios : []).filter(function(x){ return x.id === store.usuarioId; })[0];
    if (!u) return {estado:null, invalido:true};
    if (v.payload.usuarioId && v.payload.usuarioId !== u.id) return {estado:null, invalido:true};
    if (v.payload.usuario && licenciaRif(v.payload.usuario) !== licenciaRif(u.usuario)) return {estado:null, invalido:true};
    return {estado:{payload:v.payload, code:store.code, usuarioId:u.id, usuario:u.usuario,
      titular:v.payload.titular || u.nombre || 'Alejandro Carnevali'}, invalido:false};
  } catch (e) { return {estado:null, invalido:true}; }
}
function licenciaCargarLista(codigos){
  LICENCIAS = [];
  LICENCIAS_INVALIDAS = 0;
  (codigos || []).forEach(function(codigo){
    const v = licenciaDecodificar(codigo);
    if (v.ok && (v.payload.tipo === 'LICENCIA' || v.payload.tipo === 'SUSCRIPCION')){
      if (!LICENCIAS.some(function(x){ return x.codigo === codigo; })){
        LICENCIAS.push({codigo:codigo, payload:v.payload});
      }
    } else {
      LICENCIAS_INVALIDAS += 1;
    }
  });
}
function licenciaIniciar(){
  const codigos = licenciaLeerCodigos();
  licenciaCargarLista(codigos);
  // Se conservan solo los códigos válidos.
  licenciaGuardarCodigos(LICENCIAS.map(function(x){ return x.codigo; }));
  const m = licenciaLeerMaestro();
  MAESTRO_FIRMADO = m.estado;
  if (m.invalido) {
    try { const local = accesoAlmacenLocal(); if (local) local.removeItem(licenciaClave(CLAVE_MAESTRO_FIRMADO)); } catch (e) {}
  }
  if (typeof accesoAplicarMaestroFirmado === 'function'){
    accesoAplicarMaestroFirmado(MAESTRO_FIRMADO ? MAESTRO_FIRMADO.usuarioId : null);
  }
  return true;
}

/* ------------------------------------------------------------ consulta */

function licenciaEsMaster(){
  const u = accesoActual();
  return !!(u && u.maestro);
}
function licenciaActivaEntidad(estado){
  if (!estado) return null;
  if (typeof remotoActivo === 'function'){
    const remota = remotoActivo(estado);
    if (remota) return remota;
  }
  const rif = licenciaRif(estado.empresa ? estado.empresa.rif : '');
  const anio = licenciaAnioEntidad(estado);
  if (!rif || !anio) return null;
  let anual = null, suscripcion = null;
  for (let i = 0; i < LICENCIAS.length; i++){
    const p = LICENCIAS[i].payload;
    if (p.rif !== rif) continue;
    if (p.tipo === 'SUSCRIPCION' && p.anios && p.anios.indexOf(anio) >= 0) suscripcion = p;
    else if (p.tipo === 'LICENCIA' && Number(p.anio) === anio) anual = p;
  }
  return suscripcion || anual;
}
function licenciaVistaPermitida(tab){
  // La consulta y el ajuste son visibles sin licencia. El pago se exige al
  // descargar, imprimir o exportar el resultado.
  return true;
}
function licenciaAccionPermitida(nombre){
  if (licenciaEsMaster() || licenciaActivaEntidad(ESTADO)) return true;
  return LICENCIA_ACCIONES_SALIDA.indexOf(nombre) < 0;
}
function licenciaEstado(){
  const activa = licenciaActivaEntidad(ESTADO);
  return {
    master: licenciaEsMaster(),
    maestro: MAESTRO_FIRMADO ? {titular:MAESTRO_FIRMADO.titular, usuario:MAESTRO_FIRMADO.usuario,
      usuarioId:MAESTRO_FIRMADO.usuarioId} : null,
    activa: activa,
    rif: ESTADO && ESTADO.empresa ? licenciaRif(ESTADO.empresa.rif) : '',
    anio: licenciaAnioEntidad(ESTADO),
    precioUSD: LICENCIA_PRECIO_USD,
    licencias: LICENCIAS.map(function(x){ return x.payload; }),
    invalidas: LICENCIAS_INVALIDAS
  };
}

/* ------------------------------------------------------------- activación */

function licenciaActivar(codigo){
  if (!sesionActiva()) return {ok:false, error:'Inicie sesión para activar una licencia.'};
  const v = licenciaDecodificar(codigo);
  if (!v.ok) return {ok:false, error:v.error};
  if (v.payload.tipo !== 'LICENCIA' && v.payload.tipo !== 'SUSCRIPCION'){
    return {ok:false, error:'Ese código es una credencial maestra, no una licencia.'};
  }
  const code = String(codigo).trim();
  const codigos = licenciaLeerCodigos();
  if (codigos.indexOf(code) < 0) codigos.push(code);
  licenciaGuardarCodigos(codigos);
  licenciaCargarLista(codigos);
  return {ok:true, payload:v.payload};
}
function maestroActivar(codigo){
  if (!accesoPuede('usuarios')) return {ok:false, error:'Solo un administrador puede activar la credencial maestra.'};
  const v = licenciaDecodificar(codigo);
  if (!v.ok) return {ok:false, error:v.error};
  if (v.payload.tipo !== 'MAESTRO') return {ok:false, error:'Ese código es una licencia, no una credencial maestra.'};
  const u = accesoUsuarioActual();
  if (!u) return {ok:false, error:'No hay una sesión activa.'};
  if (v.payload.usuarioId && v.payload.usuarioId !== u.id) return {ok:false, error:'La credencial maestra está emitida para otra cuenta.'};
  if (v.payload.usuario && licenciaRif(v.payload.usuario) !== licenciaRif(u.usuario)) return {ok:false, error:'La credencial maestra está emitida para otro usuario.'};
  const store = {code:String(codigo).trim(), usuarioId:u.id, usuario:u.usuario};
  try {
    const local = accesoAlmacenLocal();
    if (!local) return {ok:false, error:'Este navegador no permite guardar la credencial maestra.'};
    local.setItem(licenciaClave(CLAVE_MAESTRO_FIRMADO), JSON.stringify(store));
  } catch (e) { return {ok:false, error:'No se pudo guardar la credencial maestra.'}; }
  MAESTRO_FIRMADO = {payload:v.payload, code:store.code, usuarioId:u.id, usuario:u.usuario,
    titular:v.payload.titular || u.nombre || 'Alejandro Carnevali'};
  accesoAplicarMaestroFirmado(u.id);
  return {ok:true, maestro:MAESTRO_FIRMADO};
}

/* --------------------------------------------------------------- interfaz */

function licenciaAvisoHTML(){
  if (!LICENCIA_AVISO) return '';
  return '<div class="nota ' + (LICENCIA_AVISO_TIPO === 'ok' ? 'ok' : (LICENCIA_AVISO_TIPO === 'oro' ? 'oro' : 'rojo')) +
    '" style="margin-bottom:14px">' + escapar(LICENCIA_AVISO) + '</div>';
}
function licenciaPrecioHTML(){
  let tasa = '';
  if (typeof TASA_BCV !== 'undefined' && TASA_BCV.valor > 0){
    tasa = ' Tasa BCV actual: Bs ' + fmt(TASA_BCV.valor) + ' por USD' +
      (TASA_BCV.fecha ? ' (' + escapar(TASA_BCV.fecha) + ')' : '') + '.';
  }
  return '<p class="ayuda"><b>Precio:</b> USD ' + LICENCIA_PRECIO_USD.toFixed(2) +
    ' anual por entidad/RIF, o <b>USD ' + LICENCIA_PRECIO_SUSCRIPCION_USD.toFixed(2) +
    ' por suscripción de 3 ejercicios consecutivos</b> para el mismo RIF. Los comparativos inmediatos van incluidos.' + tasa +
    ' El pago en bolívares se calcula a la tasa BCV acordada al emitir la licencia.</p>';
  // Nota: la suscripción se emite con el RIF y los tres años ya fijados en la firma.
}
function licenciaFormularioActivacion(){
  return '<div class="campo"><label for="lic-codigo">Código de licencia o suscripción firmado</label>' +
    '<textarea id="lic-codigo" class="inp" spellcheck="false" placeholder="REME1.…"></textarea>' +
    '</div><p><button class="btn primario" data-accion="licencia-activar">Activar licencia</button></p>';
}
function vistaLicencias(estado, m){
  const e = estado || ESTADO || {};
  const emp = e.empresa || {};
  const rif = licenciaRif(emp.rif);
  const anio = licenciaAnioEntidad(e);
  const activa = licenciaActivaEntidad(e);
  const master = licenciaEsMaster();
  const admin = accesoPuede('usuarios');
  let h = '<div class="kpis">';
  h += kpi('Ejercicio', anio ? String(anio) : '—', 'Presentación de ' + escapar(emp.nombre || 'la entidad'), '');
  h += kpi('RIF', rif || '—', 'La licencia se ata a este RIF', '');
  h += kpi('Anual', 'USD ' + LICENCIA_PRECIO_USD.toFixed(2), 'Un entidad/RIF y ejercicio', 'oro');
  h += kpi('3 períodos', 'USD ' + LICENCIA_PRECIO_SUSCRIPCION_USD.toFixed(2), 'Mismo RIF, 3 ejercicios consecutivos', 'oro');
  h += kpi('Estado', master ? 'Master firmado' : (activa ? 'Licencia activa' : 'Licencia pendiente'), master ? 'Acceso total sin pago' : (activa ? 'Ejercicio habilitado' : 'Descarga e impresión bloqueadas'), master || activa ? '' : 'alerta');
  h += '</div>';

  h += licenciaAvisoHTML();

  h += '<div class="card"><header><h3>Licencia de la entidad activa</h3><div class="der">' +
    (master ? pill('Master firmado', 'oro') : (activa ? pill('Activa', 'ok') : pill('Pendiente', 'err'))) +
    '</div></header><div class="cuerpo">';
  if (master){
    h += '<p class="ayuda">Su cuenta tiene la <b>credencial maestra firmada</b> de ' + escapar(MAESTRO_FIRMADO ? MAESTRO_FIRMADO.titular : 'Alejandro Carnevali') +
      '. No paga licencias y su sesión se conserva abierta en este equipo.</p>';
  } else if (activa){
    if (activa.remota){
      const esPrueba = activa.plan_type === 'trial';
      h += '<p><b>' + (esPrueba
        ? 'Prueba gratuita 1 ejercicio económico comparativo · ejercicio ' + escapar(String(activa.anio))
        : 'Licencia activa por orden aprobada · ejercicios ' + escapar((activa.anios || [activa.anio]).join(', '))) +
        ' · RIF ' + escapar(activa.rif) + '</b> habilitada.</p>' +
        '<p class="ayuda">' + (esPrueba
          ? 'La prueba gratuita 1 ejercicio económico comparativo ya está activa para este RIF y ejercicio. La descarga, impresión y exportación quedan habilitadas.'
          : 'El pago de la orden ' + escapar(activa.order_id || '') + ' fue verificado. La descarga, impresión y exportación de este ejercicio quedan habilitadas.') + '</p>';
    } else {
      const esSuscripcion = activa.tipo === 'SUSCRIPCION';
      h += '<p><b>' + (esSuscripcion
        ? 'Suscripción 3 períodos · ejercicios ' + escapar((activa.anios || []).join(', '))
        : 'Ejercicio ' + escapar(String(activa.anio))) + ' · RIF ' + escapar(activa.rif) + '</b> habilitado.</p>' +
        '<p class="ayuda">Licencia emitida el ' + escapar(activa.emitida || '—') +
        ' por USD ' + Number(activa.montoUSD).toFixed(2) +
        (Number(activa.tasaBCV) > 0 ? ' y Bs ' + fmt(Number(activa.bolivares) || 0) + ' a tasa BCV ' + fmt(Number(activa.tasaBCV) || 0) +
          (activa.tasaFecha ? ' (' + escapar((typeof fechaBonita === 'function') ? fechaBonita(activa.tasaFecha) : activa.tasaFecha) + ')' : '') +
          (activa.tasaFuente ? ' · ' + escapar(activa.tasaFuente) : '') : '') +
        (esSuscripcion
          ? '. La suscripción queda atada a este RIF y a esos tres ejercicios consecutivos; no sirve para presentar otro ejercicio ni otra empresa. El comparativo inmediato de cada ejercicio va incluido.</p>'
          : '. El comparativo del ejercicio anterior queda incluido.</p>');
    }
  } else {
    h += '<p><b>La licencia del ejercicio ' + (anio || '—') + ' para el RIF ' + (rif || '—') + ' está pendiente.</b></p>' +
      '<p class="ayuda">Puede ver el ajuste, las notas y los estados sin pagar, y cargar o corregir la información. ' +
      'Para descargar, imprimir o exportar el resultado de este ejercicio se necesita una licencia anual ' +
      'o una suscripción de 3 ejercicios consecutivos para este mismo RIF.</p>' +
      licenciaPrecioHTML() +
      '<p class="ayuda">Después del pago, reporte el comprobante en el formulario de esta pantalla. ' +
      'El master verificará el pago y activará automáticamente el ejercicio o los tres ejercicios.</p>';
  }
  h += '</div></div>';

  if (typeof vistaOrdenPagoHTML === 'function') h += vistaOrdenPagoHTML(e);
  if (typeof tasaBcvHTML === 'function') h += tasaBcvHTML();

  h += '<details class="card"><summary style="cursor:pointer;padding:14px 18px;font-weight:700;color:var(--brand)">¿Tienes un código manual de soporte?</summary>' +
    '<div class="cuerpo"><p class="ayuda">Use un código REME1 firmado para activar una licencia anual o una suscripción de 3 períodos sin pasar por la verificación de pago.</p>' +
    licenciaFormularioActivacion() + '</div></details>';

  h += '<div class="card"><header><h3>Licencias guardadas</h3><div class="der">' + pill(String(LICENCIAS.length), 'info') + '</div></header><div class="cuerpo sin">';
  if (!LICENCIAS.length){
    h += '<div class="cuerpo"><p class="ayuda">Todavía no hay licencias activadas en este navegador.</p></div>';
  } else {
    h += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Tipo</th><th>Período</th><th>RIF</th><th class="num">USD</th><th class="num">Tasa BCV</th><th class="num">Bs</th><th>Emitida</th></tr></thead><tbody>';
    LICENCIAS.slice().sort(function(a, b){ return Number(b.payload.anio) - Number(a.payload.anio); }).forEach(function(x){
      const p = x.payload;
      h += '<tr><td>' + (p.tipo === 'SUSCRIPCION' ? '3 períodos' : 'Anual') + '</td>' +
        '<td>' + (p.tipo === 'SUSCRIPCION' && p.anios ? escapar(p.anios.join('–')) : escapar(String(p.anio))) + '</td>' +
        '<td class="mono">' + escapar(p.rif) + '</td>' +
        '<td class="num">' + fmt(Number(p.montoUSD) || 0) + '</td><td class="num">' + fmt(Number(p.tasaBCV) || 0) + '</td>' +
        '<td class="num">' + fmt(Number(p.bolivares) || 0) + '</td><td class="suave">' + escapar(p.emitida || '—') + '</td></tr>';
    });
    h += '</tbody></table></div>';
  }
  h += '</div></div>';

  if (typeof LIC_ORDEN_ENTITLEMENTS !== 'undefined' && LIC_ORDEN_ENTITLEMENTS.length){
    h += '<div class="card"><header><h3>Derechos en línea</h3><div class="der">' + pill(String(LIC_ORDEN_ENTITLEMENTS.length), 'info') + '</div></header><div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>RIF</th><th>Ejercicio</th><th>Plan</th><th>Origen</th><th>Estado</th></tr></thead><tbody>';
    LIC_ORDEN_ENTITLEMENTS.slice().sort(function(a, b){ return Number(b.fiscal_year) - Number(a.fiscal_year); }).forEach(function(x){
      const esPrueba = x.plan_type === 'trial';
      h += '<tr><td class="mono">' + escapar(x.rif) + '</td><td>' + escapar(String(x.fiscal_year)) + '</td>' +
        '<td>' + (esPrueba ? 'Prueba gratuita 1 ejercicio económico comparativo' : (x.plan_type === 'three_years' ? 'Pack 3 ejercicios' : 'Ejercicio único')) + '</td>' +
        '<td>' + (esPrueba ? 'Prueba' : 'Pago aprobado') + '</td><td>' + pill('Activo', 'ok') + '</td></tr>';
    });
    h += '</tbody></table></div></div></div>';
  }

  if (admin && !master){
    h += '<div class="card"><header><h3>Credencial de maestro</h3><div class="der">' + pill('Solo el autor', 'oro') + '</div></header><div class="cuerpo">';
    h += '<p class="ayuda">La cuenta <b>master</b> no se hereda del primer usuario: se activa con una credencial firmada por Alejandro Carnevali. ' +
      'Al activarla, esta cuenta queda exenta de pagar licencias y su sesión se conserva abierta. El resto de los administradores paga por cada entidad y ejercicio.</p>';
    h += '<div class="campo"><label for="master-codigo">Credencial maestra firmada</label>' +
      '<textarea id="master-codigo" class="inp" spellcheck="false" placeholder="REME1.…"></textarea></div>' +
      '<p><button class="btn primario" data-accion="maestro-activar">Activar credencial maestra</button></p>';
    h += '</div></div>';
  } else if (master){
    const web = (typeof licenciasWebBase === 'function') ? licenciasWebBase() : 'https://reme31.vercel.app';
    h += '<div class="card"><header><h3>Credencial de maestro</h3><div class="der">' + pill('Activa', 'ok') + '</div></header><div class="cuerpo">' +
      '<p class="ayuda">Esta cuenta es el <b>master firmado</b>. No paga licencias y su sesión se conserva abierta en este equipo.</p>' +
      '<p><a class="btn primario" href="' + escapar(web) + '/master/licencias" target="_blank" rel="noopener">Abrir panel Master de licencias</a></p></div></div>';
  }
  return h;
}
function vistaBloqueoLicencia(){
  const e = ESTADO || {};
  const emp = e.empresa || {};
  const rif = licenciaRif(emp.rif);
  const anio = licenciaAnioEntidad(e);
  let h = '<div class="card"><header><h3>Licencia requerida</h3><div class="der">' + pill('Ejercicio ' + (anio || '—'), 'err') + '</div></header><div class="cuerpo">';
  h += licenciaAvisoHTML();
  h += '<p><b>Para ajustar, consultar los estados o imprimir el ejercicio ' + (anio || '—') +
    (rif ? ' del RIF ' + escapar(rif) : '') + ' se necesita su licencia.</b></p>';
  if (!rif) h += '<p class="nota oro">Primero cargue el RIF de la entidad en <b>Entidad y período</b>.</p>';
  h += '<p class="ayuda">El precio es <b>USD ' + LICENCIA_PRECIO_USD.toFixed(2) + '</b> por entidad/RIF y ejercicio. ' +
    'El comparativo del ejercicio anterior va incluido. El pago en bolívares se calcula a la tasa BCV concertada al emitir la licencia.</p>';
  h += '<p class="ayuda">Puede seguir cargando y corrigiendo datos en Entidad, Índices, Plan, Fichas y Cartera. ' +
    'Cuando tenga el código firmado, péguelo aquí o en <b>Licencias</b>.</p>';
  h += '<div class="separador"></div>' + licenciaFormularioActivacion();
  h += '<p><button class="btn" data-accion="tab" data-tab="licencias">Ir a Licencias</button></p>';
  h += '</div></div>';
  return h;
}

function accionLicencia(nombre, el){
  if (nombre === 'licencia-activar'){
    const r = licenciaActivar(accesoValor('lic-codigo'));
    LICENCIA_AVISO = r.ok ? 'Licencia ' + r.payload.anio + ' · ' + r.payload.rif + ' activada.' : r.error;
    LICENCIA_AVISO_TIPO = r.ok ? 'ok' : 'error';
    render();
    return true;
  }
  if (nombre === 'maestro-activar'){
    const r = maestroActivar(accesoValor('master-codigo'));
    LICENCIA_AVISO = r.ok ? 'Credencial maestra activada. Esta cuenta queda exenta de licencias y con sesión persistente.' : r.error;
    LICENCIA_AVISO_TIPO = r.ok ? 'ok' : 'error';
    render();
    return true;
  }
  return false;
}

if (typeof TABS !== 'undefined' && !TABS.some(function(t){ return t.id === 'licencias'; })){
  TABS.push({id:'licencias', nombre:'Licencias', icono:'$'});
}

var LICENCIAS_API = {
  iniciar: licenciaIniciar,
  activar: licenciaActivar,
  activarMaestro: maestroActivar,
  estado: licenciaEstado,
  activaEntidad: licenciaActivaEntidad,
  vistaPermitida: licenciaVistaPermitida,
  accionPermitida: licenciaAccionPermitida,
  esMaster: licenciaEsMaster,
  decodificar: licenciaDecodificar,
  verificarFirma: licenciaVerificarFirma,
  vista: vistaLicencias,
  bloqueo: vistaBloqueoLicencia,
  precioUSD: LICENCIA_PRECIO_USD,
  precioSuscripcionUSD: LICENCIA_PRECIO_SUSCRIPCION_USD,
  clavePublica: LICENCIA_CLAVE_PUBLICA
};
