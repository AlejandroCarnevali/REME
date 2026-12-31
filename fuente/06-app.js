/* ================================================================== APLICACIÓN
   Estado, eventos, persistencia y arranque.
   ========================================================================== */

var ESTADO = null;
var MODELO = null;
var TAB = 'panel';
var UI = {aviso:null, avisoTipo:'ok', importar:false, importacion:null, bcv:null, fase:'resumen'};
var CLAVE = 'ajuste31.estado.v1';

function cargarEstado(){
  const c = cargarCartera();
  CARTERA = c;
  const ent = entidadActiva();
  return (ent && ent.estado) ? ent.estado : estadoDemo();
}

function guardarEstado(){
  guardarCartera();
}

function recargarDatosSesion(){
  CARTERA = null;
  ESTADO = cargarEstado();
  MODELO = calcular(ESTADO);
  if (typeof licenciaIniciar === 'function') licenciaIniciar();
  if (typeof ordenesRecargarSesion === 'function') ordenesRecargarSesion();
  if (typeof LICENCIA_AVISO !== 'undefined') LICENCIA_AVISO = '';
  if (typeof TAB !== 'undefined') TAB = 'panel';
}

function selectorEntidad(){
  if (!CARTERA || CARTERA.entidades.length < 2) return '';
  return '<select class="sel-entidad" data-k="sel-entidad" data-accion="entidad-activa" title="Cambiar de entidad">' +
    CARTERA.entidades.map(function(x){
      return '<option value="' + x.id + '"' + (x.id === CARTERA.activa ? ' selected' : '') + '>' +
        escapar(String(x.estado.empresa.nombre || 'Sin nombre').slice(0, 44)) + '</option>';
    }).join('') + '</select>';
}

function avisar(tipo, texto){
  UI.aviso = texto;
  UI.avisoTipo = tipo;
}

function commit(){
  if (typeof accesoPuede === 'function' && !accesoPuede('editar')) return;
  guardarEstado();
  render();
}

function aplicarSoloLectura(cont){
  if (typeof accesoPuede !== 'function' || accesoPuede('editar')) return;
  if (!cont || !cont.querySelector) return;
  try {
    const main = cont.querySelector('main[data-tab]');
    if (!main || main.getAttribute('data-tab') === 'acceso') return;
    const campos = main.querySelectorAll('input,select,textarea');
    for (let i = 0; i < campos.length; i++) campos[i].disabled = true;
    const botones = main.querySelectorAll('button[data-accion]');
    for (let i = 0; i < botones.length; i++){
      const accionBoton = botones[i].getAttribute('data-accion');
      if (ACCIONES_LECTURA.indexOf(accionBoton) < 0) botones[i].disabled = true;
    }
    if (main.insertAdjacentHTML){
      main.insertAdjacentHTML('afterbegin',
        '<div class="nota oro acceso-solo-lectura"><b>Perfil de consulta.</b> Los campos y las acciones que modifican datos están deshabilitados. Puede consultar, imprimir y exportar.</div>');
    }
  } catch (e) {}
}

/* ------------------------------------------------------------------ RENDER */

function render(){
  MODELO = calcular(ESTADO);
  const cont = (typeof document !== 'undefined') ? document.getElementById('app') : null;
  if (!cont) return MODELO;
  if (typeof sesionActiva === 'function' && !sesionActiva()){
    cont.innerHTML = vistaAcceso();
    if (typeof tasaBcvAplicarClase === 'function') tasaBcvAplicarClase();
    if (typeof accesoEnfocar === 'function') accesoEnfocar();
    return MODELO;
  }
  let k = null, pos = null;
  try {
    const a = document.activeElement;
    if (a && a.getAttribute){
      k = a.getAttribute('data-k');
      pos = a.selectionStart;
    }
  } catch (e) {}
  cont.innerHTML = plantillaApp();
  if (k){
    try {
      const el = document.querySelector('[data-k="' + k + '"]');
      if (el){
        el.focus();
        if (pos !== null && pos !== undefined && el.setSelectionRange){
          try { el.setSelectionRange(pos, pos); } catch (e2) {}
        }
      }
    } catch (e) {}
  }
  aplicarSoloLectura(cont);
  if (typeof tasaBcvAplicarClase === 'function') tasaBcvAplicarClase();
  return MODELO;
}

function plantillaApp(){
  const m = MODELO;
  const tab = TABS.filter(function(t){ return t.id === TAB; })[0] || TABS[0];
  const errs = m.alertas.filter(function(a){ return a.nivel === 'err'; }).length;
  const warns = m.alertas.filter(function(a){ return a.nivel === 'warn'; }).length;

  let nav = '';
  TABS.forEach(function(t){
    let n = '';
    if (t.id === 'alertas' && (errs || warns)){
      n = '<span class="n ' + (errs ? 'err' : 'warn') + '">' + (errs + warns) + '</span>';
    }
    nav += '<button data-accion="tab" data-tab="' + t.id + '" aria-current="' + (TAB === t.id) + '">' +
      '<span style="width:16px;text-align:center;opacity:.8">' + t.icono + '</span>' + escapar(t.nombre) + n + '</button>';
  });

  const estTxt = errs ? errs + ' error(es)' : (warns ? warns + ' advertencia(s)' : 'Sin observaciones');
  const estCls = errs ? 'err' : (warns ? 'warn' : 'ok');
  const entidad = (ESTADO.empresa.nombre || 'Entidad sin nombre');
  const licPendiente = (typeof licenciaEsMaster === 'function' && typeof licenciaActivaEntidad === 'function') &&
    !licenciaEsMaster() && !licenciaActivaEntidad(ESTADO);

  let h = '<div class="app"><aside class="lateral">' +
    '<div class="marca"><div class="logo">R</div><div><h1>REME</h1>' +
    '<small>Ajuste por inflación · Sección 31</small></div></div>' +
    '<nav class="nav">' + nav + '</nav>' +
    (typeof accesoCuentaHTML === 'function' ? accesoCuentaHTML() : '') +
    '<div class="pie">Reexpresión de estados financieros<br>' + escapar(entidad) + '<br>' +
    (m.cierre ? 'Cierre ' + fechaCorta(m.cierre) : 'Sin período') + '<br><br>© 2026 Alejandro Carnevali</div>' +
    '</aside><div class="principal">';

  h += '<header class="cabecera"><div><h2>' + escapar(tab.nombre) + '</h2>' +
    '<div class="sub">' + escapar(entidad) + (m.cierre ? ' · ejercicios ' + m.anios.join(', ') + ' · unidad de ' + fechaCorta(m.cierre) : '') + '</div></div>' +
    '<div class="acciones">' + selectorEntidad() + (licPendiente ? pill('Descarga bloqueada', 'oro') : '') + pill(estTxt, estCls) +
    '<button class="btn" data-accion="exportar-xlsx">Libro XLSX</button>' +
    '<button class="btn" data-accion="exportar-ajustado">Ajustados XLSX</button>' +
    '<button class="btn" data-accion="exportar-word">Word</button>' +
    '<button class="btn" data-accion="imprimir">Imprimir / PDF</button></div></header>';

  h += '<main class="contenido" data-tab="' + escapar(TAB) + '">';
  if (UI.aviso){
    h += '<div class="nota ' + (UI.avisoTipo === 'error' ? 'rojo' : (UI.avisoTipo === 'oro' ? 'oro' : '')) + '" style="margin-bottom:16px">' +
      escapar(UI.aviso) + ' <a href="#" data-accion="aviso-cerrar" style="float:right;font-weight:700;text-decoration:none">×</a></div>';
  }
  h += vistaActual();
  h += '</main></div></div>';
  return h;
}

function vistaActual(){
  const m = MODELO, e = ESTADO;
  switch (TAB){
    case 'panel':   return vistaPanel(e, m);
    case 'flujo':   return vistaFlujo(e, m);
    case 'cartera': return vistaCartera(e, m);
    case 'entidad': return vistaEntidad(e, m);
    case 'indices': return vistaIndices(e, m);
    case 'plan':    return vistaPlan(e, m);
    case 'fichas':  return vistaFichas(e, m);
    case 'ajuste':  return vistaAjuste(e, m);
    case 'alertas': return vistaAlertas(e, m);
    case 'notas':   return vistaNotas(e, m);
    case 'manual':  return vistaManual(e, m);
    case 'acceso':  return vistaAccesoApp(e, m);
    case 'licencias': return vistaLicencias(e, m);
    case 'datos':   return vistaDatos(e, m);
    default:        return vistaPanel(e, m);
  }
}

/* ------------------------------------------------------------- IMPORTAR SERIE */

function panelImportar(estado, m){
  return '<div class="card"><header><h3>Importar serie del índice</h3></header><div class="cuerpo">' +
    '<p class="ayuda">Pegue una línea por mes. Se aceptan los separadores punto y coma, coma o tabulación, y los valores con coma o punto decimal. ' +
    'Formato: <span class="mono">AAAA-MM;valor</span>. Los meses que ya existan se reemplazan.</p>' +
    '<div class="campo"><textarea id="imp-texto" placeholder="2016-01;100,0000&#10;2016-02;104,5000&#10;2016-03;107,8440"></textarea></div>' +
    '<p style="margin-top:12px"><button class="btn primario" data-accion="indice-importar-procesar">Procesar</button> ' +
    '<button class="btn" data-accion="indice-importar-cancelar">Cancelar</button></p>' +
    '<div class="separador"></div>' +
    '<p class="ayuda"><b>Archivo del BCV.</b> Si descargó del BCV la serie del INPC en Excel ' +
    '(<span class="mono">.xls</span>, por ejemplo <span class="mono">4_5_7.xls</span>) o tiene un <span class="mono">.xlsx</span> ' +
    'con la hoja de INPC, cárguelo aquí. Se extrae la serie mensual; el archivo no se ejecuta ni se envían sus macros.</p>' +
    '<p><button class="btn" data-accion="indice-archivo-elegir">Cargar archivo .xls/.xlsx</button></p>' +
    '<input type="file" id="imp-archivo" data-accion="indice-archivo" accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none">' +
    '</div></div>';
}

function procesarSerie(texto){
  const lineas = String(texto || '').split(/\r?\n/);
  let ok = 0, malas = 0;
  const nuevas = [];
  lineas.forEach(function(l){
    const t = l.trim();
    if (!t) return;
    const partes = t.split(/[;\t]/).length > 1 ? t.split(/[;\t]/) : t.split(/,/);
    if (partes.length < 2){ malas++; return; }
    let p = partes[0].trim().replace(/[^\d\-]/g, '');
    if (/^\d{4}-\d{1,2}$/.test(p)) p = p.slice(0, 5) + p.slice(5).padStart(2, '0');
    if (!/^\d{4}-\d{2}$/.test(p)){ malas++; return; }
    const v = parsearNumero(partes.slice(1).join('.'));
    if (!finito(v) || v <= 0){ malas++; return; }
    nuevas.push({p:p, v:v});
    ok++;
  });
  if (!ok){
    avisar('error', 'No se reconoció ninguna línea. Use el formato AAAA-MM;valor.');
    return;
  }
  const mapa = new Map();
  ESTADO.indices.forEach(function(x){ mapa.set(x.p, x.v); });
  nuevas.forEach(function(x){ mapa.set(x.p, x.v); });
  const arr = [];
  mapa.forEach(function(v, p){ arr.push({p:p, v:v}); });
  ESTADO.indices = ordenarIndices(arr);
  avisar('ok', 'Serie importada: ' + ok + ' mes(es)' + (malas ? ', ' + malas + ' línea(s) no reconocida(s).' : '.'));
}

function serieDeLibroINPC(libro){
  let mejor = { indices: [], hoja: '' };
  ((libro && libro.hojas) || []).forEach(function(h){
    let indices = [];
    try { indices = ordenarIndices(leerInpcFormato(h, [], [])); } catch (e){ indices = []; }
    if (indices.length > mejor.indices.length) mejor = { indices: indices, hoja: h.nombre || '' };
  });
  return mejor;
}

function procesarArchivoIndice(archivo){
  return (async function(){
    const nombre = archivo && archivo.name ? archivo.name : 'archivo';
    try {
      if (!archivo || typeof archivo.arrayBuffer !== 'function'){
        throw new Error('El navegador no permitió leer el archivo.');
      }
      const bytes = new Uint8Array(await archivo.arrayBuffer());
      let libro;
      if (esXLS(bytes)){
        libro = leerLibroXLS(bytes);
      } else if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4B){
        libro = await leerXLSX(bytes);
      } else {
        throw new Error('El archivo no es un XLS del BCV ni un XLSX.');
      }
      const r = serieDeLibroINPC(libro);
      if (!r.indices.length) throw new Error('No se encontró una serie mensual de INPC en el archivo.');
      const validacion = validarSerieBCV(r.indices);
      if (!validacion.ok) throw new Error(validacion.errores[0] || 'La serie no coincide con los valores oficiales del BCV.');
      UI.importar = false;
      aplicarSerieCargada(r.indices,
        'Banco Central de Venezuela (BCV) · ' + nombre + (r.hoja ? ' · ' + r.hoja : ''), validacion);
    } catch (e){
      UI.importar = false;
      indiceEstado('error', 'No se pudo leer la serie del archivo: ' + (e && e.message ? e.message : e));
      avisar('error', 'No se pudo leer la serie del archivo: ' + (e && e.message ? e.message : e));
      render();
    }
  })();
}

/* ------------------------------------------------------------------ ACCIONES */

function accion(nombre, el){
  if (!nombre) return;
  if (typeof accionAcceso === 'function' && accionAcceso(nombre, el)) return;
  if (typeof accionLicencia === 'function' && accionLicencia(nombre, el)) return;
  if (typeof accionOrdenLicencia === 'function' && accionOrdenLicencia(nombre, el)) return;
  if (typeof accionTasaBcv === 'function' && accionTasaBcv(nombre, el)) return;
  if (typeof sesionActiva === 'function' && !sesionActiva()){
    render();
    return;
  }
  if (typeof accesoPuede === 'function' && !accesoPuede('editar') && ACCIONES_LECTURA.indexOf(nombre) < 0){
    avisar('error', 'Su perfil es de solo consulta. No puede modificar datos, usuarios ni configuración.');
    render();
    return;
  }
  if (typeof licenciaAccionPermitida === 'function' && !licenciaAccionPermitida(nombre)){
    avisar('error', 'La licencia del ejercicio activo está pendiente. Active una licencia para imprimir o exportar.');
    TAB = 'licencias';
    render();
    return;
  }
  const data = function(k){ return el ? el.getAttribute('data-' + k) : null; };
  switch (nombre){
    case 'tab':
      TAB = data('tab') || 'panel';
      UI.aviso = null;
      render();
      try { if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0); } catch (e) {}
      return;
    case 'aviso-cerrar':
      UI.aviso = null; render(); return;

    /* ------------------------------------------------------------- flujo */
    case 'flujo-paso': {
      if (data('tab')) TAB = data('tab');
      UI.fase = data('paso') || 'resumen';
      render();
      try { if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo(0, 0); } catch (e) {}
      return;
    }
    case 'flujo-indices': {
      const f = MODELO.fases || calcularFases(MODELO);
      if (!f || !f.cierre1){
        avisar('error', 'El flujo necesita dos ejercicios para calcular el factor interanual.');
        render(); return;
      }
      const v1 = parsearNumero(valorCampo('flujo-idx1'));
      const v2 = parsearNumero(valorCampo('flujo-idx2'));
      if (!finito(v1) || v1 <= 0 || !finito(v2) || v2 <= 0){
        avisar('error', 'Los dos índices de cierre deben ser números mayores que cero.');
        render(); return;
      }
      ponerIndice(periodoDe(f.cierre1), v1);
      ponerIndice(periodoDe(f.cierre2), v2);
      avisar('ok', 'Índices actualizados: ' + periodoLargo(periodoDe(f.cierre1)) + ' = ' + fmt(v1, 4) +
        ' y ' + periodoLargo(periodoDe(f.cierre2)) + ' = ' + fmt(v2, 4) + '.');
      commit(); return;
    }
    case 'flujo-saldo': {
      const id = valorCampo('flujo-cuenta');
      const y = Number(data('anio'));
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c){ avisar('error', 'Seleccione una cuenta del plan.'); render(); return; }
      const valor = parsearNumero(valorCampo('flujo-valor'));
      if (!finito(valor)){ avisar('error', 'Escriba un saldo numérico para ' + c.nombre + '.'); render(); return; }
      if (ESTADO.anios.indexOf(y) < 0){ avisar('error', 'El ejercicio ' + y + ' no está en el período.'); render(); return; }
      c.saldos = c.saldos || {};
      c.saldos[y] = red(valor);
      const origen = valorCampo('flujo-origen');
      if (/^\d{4}-\d{2}$/.test(origen)) c.origen = origen;
      avisar('ok', 'Saldo de «' + c.nombre + '» en ' + y + ' guardado: ' + fmt(valor) + '.');
      commit(); return;
    }
    case 'flujo-alta-ppe': {
      const y = Number(data('anio')) || (ESTADO.anios[ESTADO.anios.length - 1] || 0);
      const nombre = valorCampo('flujo-ppe-nombre').trim() || 'Activo sin nombre';
      const fecha = valorCampo('flujo-ppe-fecha');
      const categoria = valorCampo('flujo-ppe-cat') || 'OTROS';
      const costo = parsearNumero(valorCampo('flujo-ppe-costo'));
      const vidaTxt = valorCampo('flujo-ppe-vida');
      const vida = finito(parsearNumero(vidaTxt)) ? parsearNumero(vidaTxt) : 10;
      if (!esFecha(fecha)){ avisar('error', 'La fecha de adquisición no es válida.'); render(); return; }
      if (!finito(costo) || costo <= 0){ avisar('error', 'El costo del activo debe ser mayor que cero.'); render(); return; }
      const depTxt = valorCampo('flujo-ppe-dep');
      let dep = parsearNumero(depTxt);
      if (depTxt.trim() === '' || !finito(dep)){
        const meses = Math.max(0, 12 - (Number(fecha.slice(5, 7)) - 1));
        dep = (vida > 0 && anioDe(fecha) === y) ? red(costo / vida * meses / 12) : 0;
      }
      const id = 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
      const deps = {};
      deps[y] = red(dep);
      ESTADO.ppe.push(normalizarPPE({id:id, nombre:nombre, categoria:categoria, fecha:fecha,
        costo:red(costo), vida:vida, deps:deps}, ESTADO.ppe.length));
      avisar('ok', 'Activo «' + nombre + '» agregado. Depreciación del Año ' + y + ': ' + fmt(dep) +
        '. Puede completar los años anteriores en Fichas.');
      commit(); return;
    }
    case 'flujo-baja-ppe': {
      const id = valorCampo('flujo-baja-id');
      const fecha = valorCampo('flujo-baja-fecha');
      if (!id){ avisar('error', 'Seleccione el activo que desea dar de baja.'); render(); return; }
      const a = ESTADO.ppe.filter(function(x){ return x.id === id; })[0];
      if (!a){ avisar('error', 'El activo no existe en las fichas.'); render(); return; }
      if (fecha && !esFecha(fecha)){ avisar('error', 'La fecha de baja no es válida.'); render(); return; }
      a.baja = fecha || '';
      avisar('ok', fecha ? 'Baja registrada para «' + a.nombre + '» el ' + fechaCorta(fecha) + '.' :
        'Baja retirada de «' + a.nombre + '».');
      commit(); return;
    }
    case 'flujo-baja-quitar': {
      const id = valorCampo('flujo-baja-id');
      if (!id){ avisar('error', 'Seleccione el activo cuya baja desea quitar.'); render(); return; }
      const a = ESTADO.ppe.filter(function(x){ return x.id === id; })[0];
      if (!a){ avisar('error', 'El activo no existe en las fichas.'); render(); return; }
      a.baja = '';
      avisar('ok', 'Baja retirada de «' + a.nombre + '».');
      commit(); return;
    }
    case 'flujo-pat-add': {
      const y = Number(data('anio')) || (ESTADO.anios[ESTADO.anios.length - 1] || 0);
      const tipo = valorCampo('flujo-pat-tipo') || 'OTRO';
      const concepto = valorCampo('flujo-pat-concepto').trim() || 'Movimiento de patrimonio';
      const fecha = valorCampo('flujo-pat-fecha');
      const monto = parsearNumero(valorCampo('flujo-pat-monto'));
      if (TIPOS_PAT.indexOf(tipo) < 0){ avisar('error', 'Tipo de movimiento no válido.'); render(); return; }
      if (!esFecha(fecha)){ avisar('error', 'La fecha del movimiento no es válida.'); render(); return; }
      if (!finito(monto) || monto === 0){ avisar('error', 'El monto del movimiento debe ser distinto de cero.'); render(); return; }
      const id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
      ESTADO.patrimonio.push(normalizarPat({id:id, tipo:tipo, concepto:concepto, fecha:fecha, monto:red(monto)}, ESTADO.patrimonio.length));
      avisar('ok', 'Movimiento «' + concepto + '» agregado por ' + fmt(monto) + '.');
      commit(); return;
    }
    case 'flujo-estrato': {
      const id = valorCampo('flujo-estrato-cuenta');
      const origen = valorCampo('flujo-estrato-origen');
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c){ avisar('error', 'Seleccione una cuenta no monetaria.'); render(); return; }
      if (!/^\d{4}-\d{2}$/.test(origen)){ avisar('error', 'La fecha de origen debe tener el formato AAAA-MM.'); render(); return; }
      if (c.derivada || c.rol || c.naturaleza !== 'NO_MONETARIA'){
        avisar('error', 'Solo se puede estratificar una cuenta no monetaria del estado de situación financiera.');
        render(); return;
      }
      c.origen = origen;
      c.metodo = 'ORIGEN';
      avisar('ok', 'Estrato registrado en «' + c.nombre + '» con origen ' + periodoLargo(origen) + '.');
      commit(); return;
    }
    case 'flujo-reme': {
      const v = valorCampo('flujo-reme-metodo');
      if (v !== 'SALDO' && v !== 'MONETARIO'){ avisar('error', 'Método del REME no válido.'); render(); return; }
      ESTADO.parametros.metodoREME = v;
      if (v === 'MONETARIO'){
        avisar('oro', 'Método monetario aplicado. El sistema conservará el REME por saldo como control y advertirá si el ESF no cuadra.');
      } else {
        avisar('ok', 'Método del saldo patrimonial aplicado: el REME garantiza la ecuación.');
      }
      commit(); return;
    }
    case 'flujo-xlsx': {
      try {
        const bytes = libroFasesXLSX(ESTADO, MODELO);
        const a2 = MODELO.anios.length ? MODELO.anios[MODELO.anios.length - 1] : 's-f';
        descargarBytes('Fases-REME-' + limpiarArchivo(ESTADO.empresa.nombre || 'entidad') + '-' + a2 + '.xlsx',
          bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Libro de fases descargado con A1, A2, A3, B1, B2, C1 y la correlación.');
      } catch (e){ avisar('error', 'No se pudo generar el libro de fases: ' + e.message); }
      render(); return;
    }

    case 'indice-set': {
      const p = data('p');
      const v = parsearNumero(el.value);
      const arr = ESTADO.indices.filter(function(x){ return x.p !== p; });
      if (el.value.trim() !== '' && finito(v) && v > 0) arr.push({p:p, v:v});
      ESTADO.indices = ordenarIndices(arr);
      commit();
      return;
    }
    case 'indice-add': {
      let p = null;
      if (typeof prompt === 'function') p = prompt('Mes a agregar (AAAA-MM):', '');
      if (!p) return;
      p = String(p).trim();
      if (/^\d{4}-\d{1,2}$/.test(p)) p = p.slice(0, 5) + p.slice(5).padStart(2, '0');
      if (!/^\d{4}-\d{2}$/.test(p)) { avisar('error', 'El mes debe tener el formato AAAA-MM.'); render(); return; }
      const ultimo = ESTADO.indices.length ? num(ESTADO.indices[ESTADO.indices.length - 1].v) : 100;
      ESTADO.indices = ordenarIndices(ESTADO.indices.filter(function(x){ return x.p !== p; }).concat([{p:p, v:ultimo}]));
      commit(); return;
    }
    case 'indice-importar': UI.importar = true; render(); return;
    case 'indice-importar-cancelar': UI.importar = false; render(); return;
    case 'indice-archivo-elegir': {
      if (typeof document === 'undefined') return;
      const inp = document.getElementById('imp-archivo');
      if (inp) inp.click();
      return;
    }
    case 'indice-archivo': {
      const f = el && el.files && el.files[0];
      if (!f) return;
      procesarArchivoIndice(f);
      return;
    }
    case 'indice-importar-procesar': {
      const ta = (typeof document !== 'undefined') ? document.getElementById('imp-texto') : null;
      procesarSerie(ta ? ta.value : '');
      UI.importar = false;
      commit(); return;
    }
    case 'indice-limpiar': {
      if (!confirmar('¿Vaciar toda la serie de índices? No se puede deshacer.')) return;
      ESTADO.indices = []; commit(); return;
    }

    case 'anio-add': {
      let y = null;
      if (typeof prompt === 'function') y = prompt('Ejercicio a agregar (año):', String((ESTADO.anios[ESTADO.anios.length - 1] || new Date().getFullYear()) + 1));
      const n = parseInt(y, 10);
      if (!finito(n) || n < 1900 || n > 2200) return;
      if (ESTADO.anios.indexOf(n) < 0) ESTADO.anios = ESTADO.anios.concat([n]).sort(function(a, b){ return a - b; });
      commit(); return;
    }
    case 'anio-del': {
      const y = Number(data('anio'));
      if (ESTADO.anios.length <= 1){ avisar('error', 'Debe quedar al menos un ejercicio.'); render(); return; }
      if (!confirmar('¿Quitar el ejercicio ' + y + '? Los saldos y fichas de ese año dejan de mostrarse.')) return;
      ESTADO.anios = ESTADO.anios.filter(function(x){ return x !== y; });
      commit(); return;
    }

    case 'cta-add': {
      const id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
      ESTADO.cuentas.push(normalizarCuenta({id:id, codigo:'', nombre:'Nueva cuenta', grupo:'ACTIVO', seccion:'AC',
        naturaleza:'MONETARIA', metodo:'SIN_AJUSTE', saldos:{}}, ESTADO.cuentas.length));
      avisar('ok', 'Cuenta agregada. Edite el nombre, la clasificación y los saldos.');
      commit(); return;
    }
    case 'cta-del': {
      const id = data('id');
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c) return;
      if (!confirmar('¿Eliminar la cuenta «' + c.nombre + '»?')) return;
      ESTADO.cuentas = ESTADO.cuentas.filter(function(x){ return x.id !== id; });
      commit(); return;
    }
    case 'cta-campo': {
      const id = data('id'), prop = data('prop'), v = el.value;
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c) return;
      if (prop === 'clasificacion'){
        const esER = v.indexOf('ER|') === 0;
        if (esER){
          c.rol = v.slice(3);
          c.seccion = '';
          c.grupo = (c.rol === 'INGRESO' || c.rol === 'FINANCIERO' || c.rol === 'OTRO_INGRESO') ? 'INGRESO'
            : (c.rol === 'COSTO' ? 'COSTO' : 'GASTO');
        } else {
          const partes = v.split(':');
          c.grupo = partes[0]; c.seccion = partes[1]; c.rol = '';
        }
      } else if (prop === 'naturaleza'){
        c.naturaleza = v;
        if (v === 'MONETARIA') c.metodo = 'SIN_AJUSTE';
        else if (c.metodo === 'SIN_AJUSTE') c.metodo = 'PROMEDIO';
      } else if (prop === 'metodo'){
        c.metodo = v;
        if (v !== 'SIN_AJUSTE' && c.naturaleza === 'MONETARIA') c.naturaleza = 'NO_MONETARIA';
      } else {
        c[prop] = v;
      }
      commit(); return;
    }
    case 'cta-saldo': {
      const id = data('id'), y = Number(data('anio'));
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c) return;
      c.saldos[y] = red(parsearNumero(el.value) || 0);
      commit(); return;
    }
    case 'cta-origen': {
      const id = data('id');
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c) return;
      c.origen = el.value || '';
      commit(); return;
    }
    case 'cta-flujo': {
      const id = data('id');
      const c = ESTADO.cuentas.filter(function(x){ return x.id === id; })[0];
      if (!c) return;
      c.flujo = el.value;
      commit(); return;
    }

    case 'ppe-add': {
      const id = 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
      ESTADO.ppe.push(normalizarPPE({id:id, nombre:'Nuevo activo', categoria:'EDIFICACIONES',
        fecha:(ESTADO.anios[0] || new Date().getFullYear()) + '-01-01', costo:0, vida:10, deps:{}}, ESTADO.ppe.length));
      avisar('ok', 'Activo agregado. Complete la fecha, el costo y la depreciación de cada ejercicio.');
      commit(); return;
    }
    case 'ppe-del': {
      const id = data('id');
      if (!confirmar('¿Eliminar el activo de la ficha?')) return;
      ESTADO.ppe = ESTADO.ppe.filter(function(x){ return x.id !== id; });
      commit(); return;
    }
    case 'ppe-campo': {
      const id = data('id'), prop = data('prop');
      const a = ESTADO.ppe.filter(function(x){ return x.id === id; })[0];
      if (!a) return;
      a[prop] = (prop === 'costo') ? red(parsearNumero(el.value) || 0) : el.value;
      commit(); return;
    }
    case 'ppe-dep': {
      const id = data('id'), y = Number(data('anio'));
      const a = ESTADO.ppe.filter(function(x){ return x.id === id; })[0];
      if (!a) return;
      a.deps[y] = red(parsearNumero(el.value) || 0);
      commit(); return;
    }

    case 'pat-add': {
      const id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
      ESTADO.patrimonio.push(normalizarPat({id:id, tipo:'CAPITAL', concepto:'Nuevo movimiento',
        fecha:ESTADO.empresa.cierre || hoyISO(), monto:0}, ESTADO.patrimonio.length));
      avisar('ok', 'Movimiento agregado. Indique el tipo, la fecha y el monto.');
      commit(); return;
    }
    case 'pat-del': {
      const id = data('id');
      if (!confirmar('¿Eliminar el movimiento de patrimonio?')) return;
      ESTADO.patrimonio = ESTADO.patrimonio.filter(function(x){ return x.id !== id; });
      commit(); return;
    }
    case 'pat-campo': {
      const id = data('id'), prop = data('prop');
      const mv = ESTADO.patrimonio.filter(function(x){ return x.id === id; })[0];
      if (!mv) return;
      mv[prop] = (prop === 'monto') ? red(parsearNumero(el.value) || 0) : el.value;
      commit(); return;
    }

    case 'exportar-word': {
      try {
        const bytes = libroInformeDOCX(ESTADO, MODELO);
        const nombre = 'Informe-EEFF-' + limpiarArchivo(ESTADO.empresa.nombre || 'entidad') + '-' +
          (MODELO.anios.length ? MODELO.anios[MODELO.anios.length - 1] : 's-f') + '.docx';
        descargarBytes(nombre, bytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        avisar('ok', 'Informe Word generado con portada, informe NISR 4410, estados, notas y firmas.');
      } catch (e){
        avisar('error', 'No se pudo generar el informe Word: ' + e.message);
      }
      render(); return;
    }
    case 'exportar-xlsx': {
      try {
        const bytes = libroXLSX(ESTADO, MODELO);
        const nombre = 'REME-ajuste-' + (MODELO.anios.length ? MODELO.anios[MODELO.anios.length - 1] : 's-f') + '.xlsx';
        descargarBytes(nombre, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Libro XLSX generado con los estados, los factores, el REME, el patrimonio y las alertas.');
      } catch (e){
        avisar('error', 'No se pudo generar el libro: ' + e.message);
      }
      render(); return;
    }
    case 'exportar-ajustado': {
      try {
        const bytes = libroAjustadoXLSX(ESTADO);
        const a = MODELO.anios.slice();
        const a1 = a.length >= 2 ? a[a.length - 2] : '';
        const a2 = a.length ? a[a.length - 1] : '';
        const nombre = 'Estados_Financieros_Ajustados_Inflacion_' + a1 + '_' + a2 + '.xlsx';
        descargarBytes(nombre, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Libro de estados ajustados generado (8 hojas): Resumen, ESF, ER, EFE histórico/reexpresado, EMP histórico/reexpresado, cédula de PPE, cédula de patrimonio y parámetros.');
      } catch (e){
        avisar('error', 'No se pudo generar el libro ajustado: ' + e.message);
      }
      render(); return;
    }
    case 'exportar-json': {
      try {
        const txt = JSON.stringify(ESTADO, null, 2);
        descargarBytes('reme-datos.json', utf8(txt), 'application/json');
        avisar('ok', 'Respaldo JSON descargado.');
      } catch (e){ avisar('error', 'No se pudo exportar: ' + e.message); }
      render(); return;
    }
    case 'importar-json': {
      if (typeof document === 'undefined') return;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = function(){
        const f = inp.files && inp.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = function(){
          try {
            const o = JSON.parse(String(rd.result));
            if (!o || !Array.isArray(o.cuentas)) throw new Error('El archivo no tiene un plan de cuentas válido.');
            ESTADO = normalizarEstado(o);
            avisar('ok', 'Datos importados desde ' + f.name + '.');
            commit();
          } catch (err){
            avisar('error', 'No se pudo importar: ' + err.message);
            render();
          }
        };
        rd.readAsText(f);
      };
      inp.click();
      return;
    }
    case 'reset-demo': {
      if (!confirmar('¿Restaurar el caso demostración? Se reemplaza el trabajo actual.')) return;
      ESTADO = estadoDemo();
      avisar('ok', 'Caso demostración restaurado.');
      commit(); return;
    }
    case 'vaciar': {
      if (!confirmar('¿Empezar en blanco? Se borran saldos, fichas e índices; se conserva el plan de cuentas.')) return;
      ESTADO = estadoNuevo();
      avisar('ok', 'Sistema en blanco. Cargue los índices y los saldos de la entidad.');
      commit(); return;
    }
    case 'imprimir': {
      try { if (typeof window !== 'undefined' && window.print) window.print(); } catch (e) {}
      return;
    }

    /* ---------------------------------------------------------- cartera */
    case 'entidad-activa': {
      const id = el.value;
      if (cambiarEntidad(id)) render();
      return;
    }
    case 'cartera-abrir': {
      if (cambiarEntidad(data('id'))){ TAB = 'panel'; UI.aviso = null; render(); }
      return;
    }
    case 'cartera-nueva': {
      let nom = 'Nueva entidad';
      if (typeof prompt === 'function'){
        const r = prompt('Nombre de la nueva entidad:', 'Nueva entidad');
        if (r === null) return;
        nom = String(r).trim() || 'Entidad sin nombre';
      }
      nuevaEntidad(nom);
      avisar('ok', 'Entidad creada con el plan de cuentas y la serie de índices de la entidad anterior. Cargue sus saldos.');
      commit();
      return;
    }
    case 'cartera-duplicar': {
      const nuevo = duplicarEntidad(data('id'));
      if (nuevo){ avisar('ok', 'Entidad duplicada.'); commit(); }
      return;
    }
    case 'cartera-eliminar': {
      const id = data('id');
      const f = CARTERA.entidades.filter(function(x){ return x.id === id; })[0];
      if (!f) return;
      if (!confirmar('¿Eliminar «' + (f.estado.empresa.nombre || 'entidad') + '» de la cartera? No se puede deshacer.')) return;
      if (!eliminarEntidad(id)){ avisar('error', 'Debe quedar al menos una entidad.'); commit(); return; }
      avisar('ok', 'Entidad eliminada.');
      commit();
      return;
    }
    case 'cartera-exportar': {
      const f = CARTERA.entidades.filter(function(x){ return x.id === data('id'); })[0];
      if (!f) return;
      try {
        const modelo = calcular(f.estado);
        descargarBytes('REME-' + limpiarArchivo(f.estado.empresa.nombre || 'entidad') + '-' + (modelo.anios[modelo.anios.length - 1] || '') + '.xlsx',
          libroXLSX(f.estado, modelo), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Libro de «' + (f.estado.empresa.nombre || '') + '» generado.');
      } catch (e){ avisar('error', 'No se pudo exportar: ' + e.message); }
      render();
      return;
    }
    case 'cartera-exportar-todo': {
      try {
        descargarBytes('Cartera-REME.xlsx', libroCarteraXLSX(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Cartera exportada: resumen y un estado por entidad.');
      } catch (e){ avisar('error', 'No se pudo exportar la cartera: ' + e.message); }
      render();
      return;
    }

    /* ------------------------------------------------------ carga masiva */
    case 'plantilla-descargar': {
      try {
        descargarBytes('plantilla-recoleccion-REME.xlsx', plantillaXLSX(ESTADO, {ceros:true}),
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Plantilla descargada con el formato de recolección: estados, cédula de PPE, relación de patrimonio e INPC.');
      } catch (e){ avisar('error', 'No se pudo generar la plantilla: ' + e.message); }
      render();
      return;
    }
    case 'entidad-formato': {
      try {
        descargarBytes('REME-formato-' + limpiarArchivo(ESTADO.empresa.nombre || 'entidad') + '.xlsx', plantillaXLSX(ESTADO, {conDatos:true}),
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        avisar('ok', 'Entidad exportada en el formato de recolección (se puede volver a importar).');
      } catch (e){ avisar('error', 'No se pudo exportar: ' + e.message); }
      render();
      return;
    }
    case 'carga-elegir': {
      if (typeof document === 'undefined') return;
      const inp = document.getElementById('inp-archivos');
      if (inp) inp.click();
      return;
    }
    case 'carga-archivos': {
      const lista = Array.prototype.slice.call(el.files || []);
      if (!lista.length) return;
      UI.importacion = {cargando:true, archivos:[]};
      render();
      procesarArchivos(lista, ESTADO).then(function(res){
        UI.importacion = {cargando:false, archivos:res};
        render();
      }, function(err){
        UI.importacion = {cargando:false, archivos:[{archivo:'(error de lectura)', ok:false, tipo:'—',
          errores:[err && err.message ? err.message : String(err)], avisos:[], entidades:[]}]};
        render();
      });
      return;
    }
    case 'carga-cancelar': {
      UI.importacion = null;
      render();
      return;
    }
    case 'carga-importar': {
      const imp = UI.importacion;
      if (!imp || !imp.archivos) return;
      const nuevas = [];
      imp.archivos.forEach(function(a){ (a.entidades || []).forEach(function(e){ nuevas.push(e); }); });
      if (!nuevas.length) return;
      let creadas = 0, reemplazadas = 0;
      for (let i = 0; i < nuevas.length; i++){
        const e = nuevas[i];
        const rif = String(e.empresa.rif || '').trim().toUpperCase();
        const nombre = String(e.empresa.nombre || '').trim().toUpperCase();
        let existente = null;
        if (rif) existente = CARTERA.entidades.filter(function(x){ return String(x.estado.empresa.rif || '').trim().toUpperCase() === rif; })[0];
        if (!existente && nombre) existente = CARTERA.entidades.filter(function(x){ return String(x.estado.empresa.nombre || '').trim().toUpperCase() === nombre; })[0];
        if (existente){
          if (!confirmar('Ya existe «' + (existente.estado.empresa.nombre || '') + '»' + (rif ? ' con el RIF ' + e.empresa.rif : '') + '. ¿Reemplazar sus datos?')) continue;
          existente.estado = e;
          reemplazadas++;
        } else {
          CARTERA.entidades.push({id: idEntidadNueva(), estado: e});
          creadas++;
        }
      }
      const primera = CARTERA.entidades[CARTERA.entidades.length - 1];
      if (primera) { CARTERA.activa = primera.id; ESTADO = primera.estado; }
      UI.importacion = null;
      avisar('ok', 'Carga terminada: ' + creadas + ' entidad(es) nueva(s)' + (reemplazadas ? ' y ' + reemplazadas + ' reemplazada(s)' : '') + '.');
      commit();
      return;
    }

  }
}

function limpiarArchivo(s){
  return String(s || 'entidad').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^0-9A-Za-z]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'entidad';
}

function valorCampo(id){
  if (typeof document === 'undefined') return '';
  const el = document.getElementById(id);
  return el ? String(el.value === undefined || el.value === null ? '' : el.value) : '';
}

function ponerIndice(p, v){
  const arr = ESTADO.indices.filter(function(x){ return x.p !== p; });
  arr.push({p:p, v:red(v, 4)});
  ESTADO.indices = ordenarIndices(arr);
}

function confirmar(msg){
  if (typeof confirm !== 'function') return true;
  try { return confirm(msg); } catch (e) { return true; }
}

function fijarRuta(obj, ruta, valor){
  const partes = String(ruta || '').split('.');
  if (!partes.length || !partes[0]) return;
  let o = obj;
  for (let i = 0; i < partes.length - 1; i++){
    if (!o[partes[i]] || typeof o[partes[i]] !== 'object') o[partes[i]] = {};
    o = o[partes[i]];
  }
  o[partes[partes.length - 1]] = valor;
}

function campo(el){
  if (typeof accesoPuede === 'function' && !accesoPuede('editar')){
    avisar('error', 'Su perfil es de solo consulta. No puede modificar la información.');
    render();
    return;
  }
  const tipo = el.getAttribute('data-campo');
  const ruta = el.getAttribute('data-ruta');
  if (!ruta) return;
  let v = el.value;
  if (tipo === 'num') v = parsearNumero(v);
  if (ruta === 'parametros.tolerancia'){
    v = Math.max(TOLERANCIA_CUADRE, red(num(v, TOLERANCIA_CUADRE), 2));
    if (el) el.value = String(v);
  }
  fijarRuta(ESTADO, ruta, v);
  if (ruta === 'empresa.cierre' && esFecha(v)){
    const y = anioDe(v);
    if (ESTADO.anios.indexOf(y) < 0){
      ESTADO.anios = ESTADO.anios.concat([y]).sort(function(a, b){ return a - b; });
    }
  }
  commit();
}

/* ------------------------------------------------------------------ EVENTOS */

function onClick(ev){
  let t = ev.target;
  while (t && t !== document && !(t.getAttribute && t.getAttribute('data-accion'))) t = t.parentNode;
  if (!t || t === document || !t.getAttribute) return;
  const acc = t.getAttribute('data-accion');
  if (!acc) return;
  if (t.tagName === 'A') ev.preventDefault();
  accion(acc, t);
}

function onChange(ev){
  const t = ev.target;
  if (!t || !t.getAttribute) return;
  if (t.getAttribute('data-accion')){ accion(t.getAttribute('data-accion'), t); return; }
  if (t.getAttribute('data-campo')) campo(t);
}

/* ------------------------------------------------------------------ ARRANQUE */

function init(){
  if (typeof document === 'undefined' || !document.getElementById('app')) return false;
  if (typeof accesoInit === 'function') accesoInit();
  if (typeof licenciaIniciar === 'function') licenciaIniciar();
  if (typeof tasaBcvIniciar === 'function') tasaBcvIniciar();
  ESTADO = cargarEstado();
  MODELO = calcular(ESTADO);
  if (typeof ordenesLicenciaIniciar === 'function') ordenesLicenciaIniciar();
  try {
    const q = (typeof location !== 'undefined' && location.search) ? String(location.search) : '';
    const mm = /[?&]tab=([a-z]+)/.exec(q);
    if (mm && TABS.some(function(t){ return t.id === mm[1]; })) TAB = mm[1];
    const mp = /[?&]paso=([a-z0-9]+)/.exec(q);
    if (mp && PASOS_FLUJO.some(function(p){ return p.id === mp[1]; })) UI.fase = mp[1];
  } catch (e) {}
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  if (typeof accesoTecla === 'function' && document.addEventListener){
    document.addEventListener('keydown', accesoTecla);
  }
  render();
  return true;
}
var API = {
  version: VERSION,
  init: init,
  calcular: calcular,
  calcularConPrecision: calcularConPrecision,
  estadoDemo: estadoDemo,
  estadoNuevo: estadoNuevo,
  normalizarEstado: normalizarEstado,
  libroXLSX: libroXLSX,
  libroAjustadoXLSX: libroAjustadoXLSX,
  libroInformeDOCX: libroInformeDOCX,
  datosCalculoREME: datosCalculoREME,
  crearXLSX: crearXLSX,
  crearZip: crearZip,
  crc32: crc32,
  utf8: utf8,
  fmt: fmt,
  pct: pct,
  parsearNumero: parsearNumero,
  red: red,
  num: num,
  dentroDeTolerancia: dentroDeTolerancia,
  esFecha: esFecha,
  periodoDe: periodoDe,
  fechaLarga: fechaLarga,
  mapaIndices: mapaIndices,
  ordenarIndices: ordenarIndices,
  indiceDe: indiceDe,
  promedioDeAnio: promedioDeAnio,
  factorEntre: factorEntre,
  factorPromedioAnio: factorPromedioAnio,
  inflacionAnual: inflacionAnual,
  coberturaIndices: coberturaIndices,
  accion: accion,
  campo: campo,
  render: render,
  procesarArchivos: procesarArchivos,
  plantillaXLSX: plantillaXLSX,
  hojaPorNombre: hojaPorNombre,
  entidadDesdeLibro: entidadDesdeLibro,
  entidadesDesdeMatriz: entidadesDesdeMatriz,
  leerXLSX: leerXLSX,
  leerLibroXLS: leerLibroXLS,
  esXLS: esXLS,
  serieDeLibroINPC: serieDeLibroINPC,
  validarSerieBCV: validarSerieBCV,
  procesarArchivoIndice: procesarArchivoIndice,
  leerDelimitado: leerDelimitado,
  libroCarteraXLSX: libroCarteraXLSX,
  resumenCartera: resumenCartera,
  nuevaEntidad: nuevaEntidad,
  cambiarEntidad: cambiarEntidad,
  duplicarEntidad: duplicarEntidad,
  eliminarEntidad: eliminarEntidad,
  aplicarSerieCargada: aplicarSerieCargada,
  coberturaTexto: coberturaTexto,
  getCartera: function(){ return CARTERA; },
  setCartera: function(c){
    if (typeof accesoPuede === 'function' && !accesoPuede('editar')) return null;
    CARTERA = c; const e = entidadActiva(); if (e) ESTADO = e.estado; commit(); return CARTERA;
  },
  vistaCartera: vistaCartera,
  vistaPanel: vistaPanel,
  vistaFlujo: vistaFlujo,
  vistaEntidad: vistaEntidad,
  vistaIndices: vistaIndices,
  vistaPlan: vistaPlan,
  vistaFichas: vistaFichas,
  vistaAjuste: vistaAjuste,
  vistaAlertas: vistaAlertas,
  vistaNotas: vistaNotas,
  vistaManual: vistaManual,
  vistaDatos: vistaDatos,
  calcularFases: calcularFases,
  libroFasesXLSX: libroFasesXLSX,
  estadoParaCierre: estadoParaCierre,
  PASOS_FLUJO: PASOS_FLUJO,
  setFase: function(id){ UI.fase = id || 'resumen'; return UI.fase; },
  getFase: function(){ return UI.fase; },
  generate: function(tab){
    if (typeof sesionActiva === 'function' && !sesionActiva()) return vistaAcceso();
    if (tab) TAB = tab;
    MODELO = calcular(ESTADO);
    return plantillaApp();
  },
  setEstado: function(e){
    if (typeof accesoPuede === 'function' && !accesoPuede('editar')) return null;
    ESTADO = normalizarEstado(e); commit(); return ESTADO;
  },
  getEstado: function(){ return ESTADO; },
  setTab: function(t){ TAB = t; return TAB; },
  acceso: (typeof ACCESO_API !== 'undefined' ? ACCESO_API : null),
  accesoInstalar: (typeof accesoInstalar !== 'undefined' ? accesoInstalar : null),
  accesoLogin: (typeof accesoLogin !== 'undefined' ? accesoLogin : null),
  accesoSalir: (typeof accesoSalir !== 'undefined' ? accesoSalir : null),
  accesoActual: (typeof accesoActual !== 'undefined' ? accesoActual : null),
  accesoListar: (typeof accesoListarUsuarios !== 'undefined' ? accesoListarUsuarios : null),
  accesoCrear: (typeof accesoCrearUsuario !== 'undefined' ? accesoCrearUsuario : null),
  accesoActualizar: (typeof accesoActualizarUsuario !== 'undefined' ? accesoActualizarUsuario : null),
  accesoRestablecerClave: (typeof accesoRestablecerClave !== 'undefined' ? accesoRestablecerClave : null),
  accesoCambiarClave: (typeof accesoCambiarClave !== 'undefined' ? accesoCambiarClave : null),
  accesoPuede: (typeof accesoPuede !== 'undefined' ? accesoPuede : null),
  sesionActiva: (typeof sesionActiva !== 'undefined' ? sesionActiva : null),
  accesoHash: (typeof accesoHashClave !== 'undefined' ? accesoHashClave : null),
  licencias: (typeof LICENCIAS_API !== 'undefined' ? LICENCIAS_API : null),
  licenciaIniciar: (typeof licenciaIniciar !== 'undefined' ? licenciaIniciar : null),
  licenciaActivar: (typeof licenciaActivar !== 'undefined' ? licenciaActivar : null),
  licenciaEstado: (typeof licenciaEstado !== 'undefined' ? licenciaEstado : null),
  maestroActivar: (typeof maestroActivar !== 'undefined' ? maestroActivar : null),
  licenciaVistaPermitida: (typeof licenciaVistaPermitida !== 'undefined' ? licenciaVistaPermitida : null),
  licenciaAccionPermitida: (typeof licenciaAccionPermitida !== 'undefined' ? licenciaAccionPermitida : null),
  licenciaEsMaster: (typeof licenciaEsMaster !== 'undefined' ? licenciaEsMaster : null),
  tasaBcv: (typeof TASA_BCV_API !== 'undefined' ? TASA_BCV_API : null),
  tasaBcvIniciar: (typeof tasaBcvIniciar !== 'undefined' ? tasaBcvIniciar : null),
  ordenes: (typeof LIC_ORDENES_API !== 'undefined' ? LIC_ORDENES_API : null)
};

if (typeof globalThis !== 'undefined') globalThis.AJUSTE31 = API;

if (typeof document !== 'undefined' && document.getElementById && document.getElementById('app')){
  init();
}
