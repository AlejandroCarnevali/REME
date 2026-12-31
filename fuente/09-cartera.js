/* ================================================================== CARTERA
   Varias entidades en un mismo equipo: alta, cambio, duplicado, eliminación,
   resumen del portafolio y exportación consolidada.
   ========================================================================== */

var CARTERA = null;
var CLAVE_CARTERA = 'ajuste31.cartera.v2';

function bcvPorDefecto(){
  return {fuente:'', actualizado:'', puntos:0, estado:''};
}

function idEntidadNueva(){
  return 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
}

function espacioPrincipal(){
  if (typeof accesoAsegurar === 'function') accesoAsegurar();
  return (typeof ACCESO !== 'undefined' && ACCESO && ACCESO.espacio) ? String(ACCESO.espacio) : '';
}
function espacioActual(){
  if (typeof accesoAsegurar === 'function') accesoAsegurar();
  const u = (typeof accesoUsuarioActual === 'function') ? accesoUsuarioActual() : null;
  return u ? String(u.workspace || '') : '';
}
function claveDeEspacio(base, espacio){
  return espacio ? base + '.' + espacio : base;
}
function carteraClave(espacio){
  return claveDeEspacio(CLAVE_CARTERA, espacio === undefined ? espacioActual() : espacio);
}
function carteraBlanca(){
  return {v:2, activa:'e1', entidades:[{id:'e1', estado:estadoNuevo()}], bcv:bcvPorDefecto()};
}
function carteraSembrarBlanca(espacio){
  if (!espacio) return;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(claveDeEspacio(CLAVE_CARTERA, espacio), JSON.stringify(carteraBlanca()));
  } catch (e) {}
}
function datosMigrarEspacio(espacio){
  if (!espacio || typeof localStorage === 'undefined') return;
  const pares = [
    'ajuste31.cartera.v2',
    'ajuste31.licencias.v1',
    'ajuste31.maestro.v1',
    'reme.licencia.orden.activa.v1',
    'reme.licencia.entitlements.v1'
  ];
  try {
    for (let i = 0; i < pares.length; i++){
      const base = pares[i], destino = claveDeEspacio(base, espacio);
      if (!localStorage.getItem(destino)){
        const raw = localStorage.getItem(base);
        if (raw) localStorage.setItem(destino, raw);
      }
    }
  } catch (e) {}
}

function cargarCartera(){
  const espacio = espacioActual();
  const principal = espacioPrincipal();
  const esPrincipal = !espacio || espacio === principal;
  const claves = espacio ? [claveDeEspacio(CLAVE_CARTERA, espacio)] : [CLAVE_CARTERA];
  for (let i = 0; i < claves.length; i++){
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(claves[i]) : null;
      if (raw){
        const c = JSON.parse(raw);
        if (c && Array.isArray(c.entidades) && c.entidades.length){
          const entidades = c.entidades.filter(function(x){ return x && x.estado; })
            .map(function(x){ return {id: String(x.id || idEntidadNueva()), estado: normalizarEstado(x.estado)}; });
          if (entidades.length){
            return {
              v:2,
              activa: entidades.some(function(x){ return x.id === c.activa; }) ? c.activa : entidades[0].id,
              entidades: entidades,
              bcv: Object.assign(bcvPorDefecto(), c.bcv || {})
            };
          }
        }
      }
    } catch (e) { /* sigue */ }
  }

  if (esPrincipal){
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem('ajuste31.estado.v1') : null;
      if (raw){
        const est = normalizarEstado(JSON.parse(raw));
        if (est && Array.isArray(est.cuentas)){
          return {v:2, activa:'e1', entidades:[{id:'e1', estado:est}], bcv: bcvPorDefecto()};
        }
      }
    } catch (e) { /* sigue */ }
  }
  return carteraBlanca();
}

function guardarCartera(){
  try {
    if (typeof accesoPuede === 'function' && !accesoPuede('editar')) return;
    if (!CARTERA) return;
    const act = entidadActiva();
    if (act && ESTADO) act.estado = ESTADO;
    if (typeof localStorage !== 'undefined'){
      const espacio = espacioActual();
      localStorage.setItem(claveDeEspacio(CLAVE_CARTERA, espacio), JSON.stringify(CARTERA));
      if (!espacio || espacio === espacioPrincipal()) localStorage.setItem(CLAVE_CARTERA, JSON.stringify(CARTERA));
    }
  } catch (e) { /* sin cuota o modo privado */ }
}

function entidadActiva(){
  if (!CARTERA) return null;
  return CARTERA.entidades.filter(function(x){ return x.id === CARTERA.activa; })[0] || null;
}

function indiceEntidad(id){
  return CARTERA.entidades.findIndex(function(x){ return x.id === id; });
}

function cambiarEntidad(id){
  const ent = CARTERA.entidades.filter(function(x){ return x.id === id; })[0];
  if (!ent) return false;
  guardarCartera();
  CARTERA.activa = id;
  ESTADO = ent.estado;
  return true;
}

function nuevaEntidad(nombre){
  const base = clonar(ESTADO);
  const e = normalizarEstado({
    v: 1,
    empresa: {
      nombre: nombre || 'Entidad sin nombre', rif: '',
      objeto: base.empresa.objeto, domicilio: base.empresa.domicilio,
      pais: base.empresa.pais, moneda: base.empresa.moneda,
      cierre: base.empresa.cierre,
      indiceNombre: base.empresa.indiceNombre, indiceFuente: base.empresa.indiceFuente, indiceBase: base.empresa.indiceBase
    },
    contador: {apellidos:'', nombres:'', cedula:'', cpc:'', fechaInforme:''},
    parametros: base.parametros,
    anios: base.anios.slice(),
    indices: (base.indices || []).map(function(x){ return {p:x.p, v:x.v}; }),
    cuentas: base.cuentas.map(function(c){
      const copia = clonar(c);
      copia.saldos = {};
      return copia;
    }),
    ppe: [], patrimonio: []
  });
  const id = idEntidadNueva();
  CARTERA.entidades.push({id: id, estado: e});
  CARTERA.activa = id;
  ESTADO = e;
  return e;
}

function duplicarEntidad(id){
  const ent = CARTERA.entidades.filter(function(x){ return x.id === id; })[0];
  if (!ent) return null;
  const copia = clonar(ent.estado);
  copia.empresa.nombre = (copia.empresa.nombre || 'Entidad') + ' (copia)';
  const nid = idEntidadNueva();
  CARTERA.entidades.push({id: nid, estado: normalizarEstado(copia)});
  return nid;
}

function eliminarEntidad(id){
  const i = indiceEntidad(id);
  if (i < 0) return false;
  if (CARTERA.entidades.length <= 1) return false;
  CARTERA.entidades.splice(i, 1);
  if (CARTERA.activa === id){
    CARTERA.activa = CARTERA.entidades[0].id;
    ESTADO = CARTERA.entidades[0].estado;
  }
  return true;
}

function resumenCartera(){
  if (!CARTERA) return [];
  return CARTERA.entidades.map(function(ent){
    const m = calcular(ent.estado);
    const r = m.resumen || {};
    return {id: ent.id, estado: ent.estado, modelo: m, resumen: r,
      activa: ent.id === CARTERA.activa,
      nombre: ent.estado.empresa.nombre || 'Sin nombre',
      rif: ent.estado.empresa.rif || '',
      cierre: ent.estado.empresa.cierre || '',
      errores: (m.alertas || []).filter(function(a){ return a.nivel === 'err'; }).length,
      advertencias: (m.alertas || []).filter(function(a){ return a.nivel === 'warn'; }).length};
  });
}

/* ------------------------------------------------------------ exportación */

function libroCarteraXLSX(){
  const filas = resumenCartera();
  const hojas = [];
  const cab = ['Entidad', 'RIF', 'Cierre', 'Ejercicios', 'Cuentas',
    'Activo histórico', 'Activo reexpresado', 'Pasivo reexpresado', 'Patrimonio reexpresado',
    'Resultado reexpresado', 'REME del ejercicio', 'REME acumulado', 'Ecuación', 'Errores', 'Advertencias'];
  const tabla = [[{v:'CARTERA DE ENTIDADES', s:4}], [], cab.map(function(c){ return {v:c, s:1}; })];
  filas.forEach(function(f){
    const r = f.resumen || {};
    tabla.push([f.nombre, f.rif, f.cierre, (f.estado.anios || []).join(', '), (f.estado.cuentas || []).length,
      {v:red(r.totalActivoHist || 0), t:'n', s:2}, {v:red(r.totalActivoAjust || 0), t:'n', s:2},
      {v:red(r.totalPasivoAjust || 0), t:'n', s:2}, {v:red(r.totalPatrimonioAjust || 0), t:'n', s:2},
      {v:red(r.resultadoAjust || 0), t:'n', s:2}, {v:red(r.reme || 0), t:'n', s:2},
      {v:red(r.remeAcumulado || 0), t:'n', s:2}, {v:red(r.ecuacion || 0), t:'n', s:2},
      f.errores, f.advertencias]);
  });
  hojas.push({nombre:'Cartera', anchos:[34, 16, 12, 20, 9, 16, 18, 18, 18, 18, 16, 16, 12, 9, 12], filas:tabla});

  filas.slice(0, 40).forEach(function(f, i){
    const m = f.modelo;
    if (!m || !m.anios || !m.anios.length) return;
    const act = m.anios[m.anios.length - 1];
    const esf = m.esf.porAnio[act];
    const er = m.er.porAnio[act];
    const cuerpo = [
      [{v:(f.nombre || '').slice(0, 31), s:4}],
      ['RIF', f.rif],
      ['Cierre', f.cierre],
      [],
      [{v:'ESTADO DE SITUACIÓN FINANCIERA', s:1}],
      ['Concepto', {v:'Histórico', s:1}, {v:'Reexpresado', s:1}]
    ];
    esf.secciones.forEach(function(s){
      s.lineas.forEach(function(l){
        cuerpo.push([l.cuenta.nombre, {v:red(l.hist), t:'n', s:2}, {v:red(l.ajust), t:'n', s:2}]);
      });
      cuerpo.push([{v:'Total ' + s.titulo.toLowerCase(), s:1}, {v:red(s.total.hist), t:'n', s:3}, {v:red(s.total.ajust), t:'n', s:3}]);
    });
    cuerpo.push([{v:'TOTAL ACTIVO', s:1}, {v:red(esf.totalActivoHist), t:'n', s:3}, {v:red(esf.totalActivoAjust), t:'n', s:3}]);
    cuerpo.push([{v:'TOTAL PASIVO Y PATRIMONIO', s:1}, {v:red(esf.totalPPHist), t:'n', s:3}, {v:red(esf.totalPPAjust), t:'n', s:3}]);
    cuerpo.push([{v:'Ecuación', s:1}, {v:red(esf.ecuacionHist), t:'n', s:3}, {v:red(esf.ecuacionAjust), t:'n', s:3}]);
    cuerpo.push([]);
    cuerpo.push([{v:'ESTADO DE RESULTADOS', s:1}]);
    cuerpo.push(['Concepto', {v:'Histórico', s:1}, {v:'Reexpresado', s:1}]);
    [['Ingresos', er.sub.ingresos], ['Costo de ventas', er.sub.costo], ['Gastos operativos', er.sub.gastos],
     ['Financiamiento', er.sub.financiero], ['Impuesto sobre la renta', er.sub.islr], ['Reserva legal', er.sub.reserva]].forEach(function(p){
      cuerpo.push([p[0], {v:red(p[1].hist), t:'n', s:2}, {v:red(p[1].ajust), t:'n', s:2}]);
    });
    cuerpo.push([{v:'Resultado Monetario del Ejercicio (REME)', s:1}, '', {v:red(er.reme), t:'n', s:3}]);
    cuerpo.push([{v:'Resultado del ejercicio', s:1}, {v:red(er.hist.ejercicio), t:'n', s:3}, {v:red(er.ajust.ejercicio), t:'n', s:3}]);
    hojas.push({nombre:('ESF ' + String(i + 1).padStart(2, '0') + ' ' + (f.nombre || '')).slice(0, 31), anchos:[52, 18, 18], filas:cuerpo});
  });
  return crearXLSX(hojas);
}

/* ------------------------------------------------------------ vista */

function vistaCartera(estado, m){
  const filas = resumenCartera();
  const totalAjust = filas.reduce(function(s, f){ return s + num((f.resumen || {}).totalActivoAjust); }, 0);
  const totalReme = filas.reduce(function(s, f){ return s + num((f.resumen || {}).reme); }, 0);
  const conError = filas.filter(function(f){ return f.errores > 0; }).length;

  let h = '<div class="kpis">';
  h += kpi('Entidades', String(filas.length), 'Una por cada RIF cargado', '');
  h += kpi('Con errores', String(conError), conError ? 'Revise las alertas antes de exportar' : 'Todas cuadran', conError ? 'alerta' : '');
  h += kpi('Activo reexpresado', fmt(totalAjust, 0), 'Suma de la cartera al cierre', 'oro');
  h += kpi('REME del ejercicio', fmt(totalReme, 0), 'Suma de las entidades', 'alerta');
  h += '</div>';

  h += bloqueCargaMasiva();

  h += '<div class="card"><header><h3>Cartera de entidades</h3><div class="der">' +
    '<button class="btn mini" data-accion="cartera-exportar-todo">Exportar cartera a XLSX</button>' +
    '<button class="btn mini" data-accion="cartera-nueva">+ Nueva entidad</button></div></header>';
  h += '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th style="min-width:220px">Entidad</th><th>RIF</th><th>Cierre</th>' +
    '<th class="num">Activo reexp.</th><th class="num">Patrimonio reexp.</th><th class="num">REME</th>' +
    '<th class="num">Ecuación</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>';
  filas.forEach(function(f){
    const r = f.resumen || {};
    h += '<tr' + (f.activa ? ' style="background:#f2faf8"' : '') + '>' +
      '<td><b>' + escapar(f.nombre) + '</b>' + (f.activa ? ' ' + pill('activa', 'ok') : '') + '</td>' +
      '<td class="suave" style="white-space:nowrap">' + escapar(f.rif || '—') + '</td>' +
      '<td class="suave" style="white-space:nowrap">' + (f.cierre ? fechaCorta(f.cierre) : '—') + '</td>' +
      '<td class="num">' + fmt(r.totalActivoAjust || 0, 0) + '</td>' +
      '<td class="num">' + fmt(r.totalPatrimonioAjust || 0, 0) + '</td>' +
      '<td class="num">' + fmt(r.reme || 0, 0) + '</td>' +
      '<td class="num">' + fmt(r.ecuacion || 0) + '</td>' +
      '<td>' + (f.errores ? pill(f.errores + ' error(es)', 'err') : (f.advertencias ? pill(f.advertencias + ' adv.', 'warn') : pill('Sin observaciones', 'ok'))) + '</td>' +
      '<td class="num" style="white-space:nowrap">' +
        '<button class="btn mini" data-accion="cartera-abrir" data-id="' + f.id + '">Abrir</button> ' +
        '<button class="btn mini" data-accion="cartera-exportar" data-id="' + f.id + '" title="Exportar esta entidad a XLSX">XLSX</button> ' +
        '<button class="btn mini" data-accion="cartera-duplicar" data-id="' + f.id + '" title="Duplicar">⧉</button> ' +
        '<button class="btn mini peligro" data-accion="cartera-eliminar" data-id="' + f.id + '" title="Eliminar">×</button>' +
      '</td></tr>';
  });
  h += '</tbody></table></div></div></div>';

  h += '<div class="nota">Cada entidad conserva su propio plan de cuentas, fichas, índices y estados. ' +
    'El cambio de entidad está en la cabecera; la cartera completa se guarda en este navegador y se puede exportar a un solo libro.</div>';
  return h;
}

function bloqueCargaMasiva(){
  const imp = UI.importacion;
  let h = '<div class="card"><header><h3>Carga masiva de estados financieros</h3><div class="der">' +
    '<button class="btn mini" data-accion="plantilla-descargar">Descargar plantilla</button>' +
    '<button class="btn mini" data-accion="entidad-formato">Exportar esta entidad al formato</button>' +
    '<button class="btn primario mini" data-accion="carga-elegir">Cargar archivos…</button></div></header><div class="cuerpo">';
  h += '<p class="ayuda">Cargue <b>un archivo por entidad</b> (formato de recolección XLSX) o <b>una matriz con una columna «rif»</b> para crear varias entidades de una vez. ' +
    'Se aceptan XLSX, CSV y TSV. El sistema lee, valida y muestra el resultado antes de crear nada.</p>';
  h += '<input type="file" id="inp-archivos" data-accion="carga-archivos" multiple accept=".xlsx,.csv,.tsv,.txt" style="display:none">';

  if (imp && imp.cargando){
    h += '<div class="nota">Leyendo y validando los archivos…</div>';
  } else if (imp && imp.archivos && imp.archivos.length){
    const listos = imp.archivos.reduce(function(s, a){ return s + (a.entidades ? a.entidades.length : 0); }, 0);
    h += '<div class="envoltura-tabla" style="margin-bottom:10px"><table class="tbl compacta"><thead><tr>' +
      '<th>Archivo</th><th>Tipo</th><th>Entidad(es)</th><th class="num">Cuentas</th><th>Ejercicios</th><th>Estado</th></tr></thead><tbody>';
    imp.archivos.forEach(function(a){
      const e0 = a.entidades && a.entidades[0];
      h += '<tr><td>' + escapar(a.archivo) + '</td><td class="suave">' + (a.tipo === 'matriz' ? 'matriz' : 'entidad') + '</td>' +
        '<td>' + (a.entidades || []).map(function(e){ return escapar((e.empresa.nombre || '') + (e.empresa.rif ? ' · ' + e.empresa.rif : '')); }).join('<br>') + '</td>' +
        '<td class="num">' + (e0 ? (e0.cuentas || []).length : 0) + '</td>' +
        '<td class="suave">' + (e0 ? (e0.anios || []).join(', ') : '—') + '</td>' +
        '<td>' + (a.ok ? pill('Listo', 'ok') : pill('Con errores', 'err')) + '</td></tr>';
      if (a.errores && a.errores.length){
        h += '<tr><td colspan="6" style="background:#fffafa"><div class="ayuda" style="color:#7a2018"><b>Errores:</b> ' +
          a.errores.slice(0, 8).map(escapar).join(' · ') + (a.errores.length > 8 ? ' …' : '') + '</div></td></tr>';
      }
      if (a.avisos && a.avisos.length){
        h += '<tr><td colspan="6" style="background:#fffdf7"><div class="ayuda"><b>Avisos:</b> ' +
          a.avisos.slice(0, 6).map(escapar).join(' · ') + '</div></td></tr>';
      }
    });
    h += '</tbody></table></div>';
    h += '<div class="acciones-fila">' +
      '<button class="btn primario" data-accion="carga-importar"' + (listos ? '' : ' disabled') + '>Importar ' + listos + ' entidad(es)</button>' +
      '<button class="btn" data-accion="carga-cancelar">Cancelar</button>' +
      '</div>';
  } else {
    h += '<div class="grid2">' +
      '<div><p class="ayuda"><b>Formato de recolección.</b> Un libro con las hojas ' +
      '<span class="mono">Estado_Situacion_Financiera</span>, <span class="mono">Estado_Resultados</span>, ' +
      '<span class="mono">Cedula_Activo_Fijo</span>, <span class="mono">Relacion_Patrimonio</span> e ' +
      '<span class="mono">INPC Base Diciembre 2007</span>; la hoja <span class="mono">Entidad</span> es opcional. ' +
      'La plantilla se descarga con los ejercicios y el plan de cuentas vigentes, lista para llenar los saldos, las fichas y la serie.</p></div>' +
      '<div><p class="ayuda"><b>Formato matriz.</b> Un CSV o XLSX con una fila por cuenta y las columnas ' +
      '<span class="mono">rif, entidad, codigo, nombre, grupo, naturaleza, 2017…2020</span>. Se crea una entidad por RIF.</p></div>' +
      '</div>';
  }
  h += '</div></div>';
  return h;
}
