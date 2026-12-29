/* ================================================================ VISTAS I
   Panel, entidad, índices y plan de cuentas.
   ========================================================================== */

const TABS = [
  {id:'panel',   nombre:'Panel',                    icono:'◈'},
  {id:'flujo',   nombre:'Flujo de reexpresión',     icono:'⇄'},
  {id:'cartera', nombre:'Cartera y carga masiva',   icono:'▤'},
  {id:'entidad', nombre:'Entidad y período',        icono:'⌂'},
  {id:'indices', nombre:'Índices INPC',             icono:'№'},
  {id:'plan',    nombre:'Plan de cuentas',          icono:'≡'},
  {id:'fichas',  nombre:'Fichas: PPE, patrimonio y REME', icono:'⊞'},
  {id:'ajuste',  nombre:'Ajuste y estados',         icono:'∑'},
  {id:'alertas', nombre:'Alertas',                  icono:'!'},
  {id:'notas',   nombre:'Informe y notas',          icono:'¶'},
  {id:'manual',  nombre:'Manual de uso',            icono:'?'},
  {id:'datos',   nombre:'Datos y auditoría',        icono:'⚙'}
];

function pill(txt, clase){ return '<span class="pill ' + clase + '">' + escapar(txt) + '</span>'; }

function inpTexto(k, valor, ruta, clase, extra){
  return '<input class="inp ' + (clase || '') + '" data-k="' + k + '" data-campo="texto" data-ruta="' + ruta + '" value="' +
    escapar(valor === undefined || valor === null ? '' : valor) + '" ' + (extra || '') + '>';
}

function inpNumero(k, valor, accion, datos, dec, clase){
  const v = (valor === '' || valor === null || valor === undefined || !finito(Number(valor))) ? '' : Number(valor).toFixed(dec === undefined ? 2 : dec);
  return '<input class="inp ' + (clase || '') + '" data-k="' + k + '" inputmode="decimal" data-accion="' + accion + '" ' + (datos || '') +
    ' value="' + v + '">';
}

function inpFecha(k, valor, ruta, tipo){
  return '<input class="inp fecha" type="' + (tipo || 'date') + '" data-k="' + k + '" data-campo="' + (tipo === 'month' ? 'mes' : 'fecha') +
    '" data-ruta="' + ruta + '" value="' + escapar(valor || '') + '">';
}

function inpMes(k, valor, accion, datos){
  return '<input class="inp fecha" type="month" data-k="' + k + '" data-accion="' + accion + '" ' + (datos || '') +
    ' value="' + escapar(valor || '') + '">';
}

function kpi(titulo, valor, detalle, clase){
  return '<div class="kpi ' + (clase || '') + '"><div class="t">' + escapar(titulo) + '</div>' +
    '<div class="v">' + valor + '</div><div class="d">' + (detalle || '') + '</div></div>';
}

/* ------------------------------------------------------------------ PANEL */

function vistaPanel(estado, m){
  if (!m.anios || !m.anios.length){
    return '<div class="card"><header><h3>Empiece por el período</h3></header><div class="cuerpo">' +
      '<p class="ayuda">Defina el ejercicio de cierre y cargue los índices para comenzar. ' +
      'Puede usar el botón <b>Restaurar caso demostración</b> para ver el sistema funcionando con el bosquejo del libro.</p>' +
      '<p><button class="btn primario" data-accion="tab" data-tab="entidad">Ir a Entidad y período</button> ' +
      '<button class="btn" data-accion="reset-demo">Restaurar demostración</button></p></div></div>';
  }

  const r = m.resumen;
  const ult = m.esf.porAnio[r.anio];
  const er = m.er.porAnio[r.anio];
  const reme = m.reme.porAnio[r.anio];
  const estadoTxt = r.errores === 0
    ? (r.advertencias === 0 ? 'Sin observaciones' : r.advertencias + ' advertencia(s)')
    : r.errores + ' error(es)';
  const claseEstado = r.errores ? 'err' : (r.advertencias ? 'warn' : 'ok');

  let h = '<div class="kpis">';
  h += kpi('Activo reexpresado', fmt(r.totalActivoAjust, 0), 'Histórico ' + fmt(r.totalActivoHist, 0), '');
  h += kpi('Patrimonio reexpresado', fmt(r.totalPatrimonioAjust, 0), 'Histórico ' + fmt(r.totalPatrimonioHist, 0), 'oro');
  h += kpi('REME del ejercicio', fmt(reme.aplicado, 0), 'Posición monetaria neta ' + fmt(reme.nmp, 0), 'alerta');
  h += kpi('Inflación acumulada', pct(r.inflacionAcumulada), 'Serie desde ' + periodoLargo(m.cobertura.desde || ''), '');
  h += '</div>';

  h += tarjetaFlujo(m);

  h += '<div class="card"><header><h3>Estado del sistema</h3><div class="der">' +
    pill(estadoTxt, claseEstado) + '</div></header><div class="cuerpo">';
  h += '<div class="grid2">';
  h += '<div><p class="ayuda"><b>Ecuación patrimonial reexpresada</b><br>Activo ' + fmt(ult.totalActivoAjust) +
    ' − (Pasivo ' + fmt(ult.totalPasivoAjust) + ' + Patrimonio ' + fmt(ult.totalPatrimonioAjust) + ') = <b>' +
    fmt(ult.ecuacionAjust) + '</b></p>' +
    '<p class="ayuda"><b>Ecuación histórica</b> (control de los datos cargados): ' + fmt(ult.ecuacionHist) + '</p></div>';
  h += '<div><p class="ayuda"><b>Resultado del ejercicio</b><br>Histórico ' + fmt(er.hist.ejercicio) +
    '<br>Reexpresado ' + fmt(er.ajust.ejercicio) + '<br>REME reconocido ' + fmt(er.reme) + '</p></div>';
  h += '</div>';
  h += '<div class="separador"></div>';
  h += '<p class="ayuda">El sistema reexpresa los estados financieros en la unidad de medida de ' + fechaLarga(m.cierre) +
    ' aplicando la Sección 31 de la NIIF para las PYMES. Clasifique cada cuenta, documente las fichas de propiedad, planta y equipo y de patrimonio, ' +
    'y revise las alertas antes de emitir.</p>';
  h += '</div></div>';

  h += '<div class="card"><header><h3>Ruta de trabajo</h3></header><div class="cuerpo"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:12px">';
  const pasos = [
    ['1', 'Entidad y período', 'Datos de la entidad, fecha de presentación y ejercicios a reexpresar.', 'entidad', m.estado.empresa.nombre ? 'ok' : 'warn'],
    ['2', 'Índices INPC', 'Serie mensual del índice general de precios y verificación de cobertura.', 'indices', m.cobertura.faltantes.length ? 'err' : 'ok'],
    ['3', 'Plan de cuentas', 'Clasificación en monetarias y no monetarias, método y saldos históricos.', 'plan', 'ok'],
    ['4', 'Fichas', 'Detalle por activo de PPE y por movimiento del patrimonio, con sus fechas de origen.', 'fichas', m.ppe.activos.length ? 'ok' : 'warn'],
    ['5', 'Ajuste y estados', 'Factores, estados reexpresados, REME, EMP y hoja de trabajo.', 'ajuste', 'ok'],
    ['6', 'Alertas y notas', 'Verificación de acumulaciones, revelaciones de la Sección 31 y firma.', 'alertas', r.errores ? 'err' : 'ok']
  ];
  pasos.forEach(function(p){
    h += '<div style="border:1px solid var(--line);border-radius:9px;padding:11px 13px;background:#fbfdfd">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">' +
      '<span style="width:22px;height:22px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:11px;font-weight:700">' + p[0] + '</span>' +
      '<b style="font-size:12.5px">' + escapar(p[1]) + '</b>' + pill(p[4] === 'ok' ? 'ok' : (p[4] === 'err' ? 'revisar' : 'pendiente'), p[4]) + '</div>' +
      '<div class="ayuda">' + escapar(p[2]) + '</div>' +
      '<p style="margin:8px 0 0"><button class="btn mini" data-accion="tab" data-tab="' + p[3] + '">Abrir</button></p></div>';
  });
  h += '</div></div></div>';

  // Serie del índice
  const serie = ordenarIndices(estado.indices);
  if (serie.length > 1){
    const vals = serie.map(function(x){ return num(x.v); });
    const max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
    const W = 720, H = 150, pad = 8;
    let pts = [];
    for (let i = 0; i < vals.length; i++){
      const x = pad + (W - 2 * pad) * i / (vals.length - 1);
      const y = H - pad - (H - 2 * pad) * (vals[i] - min) / ((max - min) || 1);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    h += '<div class="card"><header><h3>Serie del índice de precios</h3><div class="der">' +
      pill(periodoLargo(serie[0].p) + ' → ' + periodoLargo(serie[serie.length - 1].p), 'neutro') + '</div></header>' +
      '<div class="cuerpo"><svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block">' +
      '<polyline fill="none" stroke="#12a594" stroke-width="2.2" points="' + pts.join(' ') + '"/>' +
      '<polyline fill="rgba(18,165,148,.10)" stroke="none" points="' + pts.join(' ') + ' ' + (W - pad) + ',' + (H - pad) + ' ' + pad + ',' + (H - pad) + '"/></svg>' +
      '<div class="ayuda" style="display:flex;justify-content:space-between;margin-top:4px">' +
      '<span>' + fmt(serie[0].v, 2) + '</span><span>Máximo ' + fmt(max, 2) + '</span><span>' + fmt(serie[serie.length - 1].v, 2) + '</span></div>' +
      '</div></div>';
  }

  return h;
}

/* ----------------------------------------------------------------- ENTIDAD */

function vistaEntidad(estado, m){
  const e = estado.empresa, c = estado.contador;
  let h = '<div class="card"><header><h3>Datos de la entidad</h3></header><div class="cuerpo">';
  h += '<div class="grid2">';
  h += '<div class="campo"><label>Razón social</label>' + inpTexto('emp-nombre', e.nombre, 'empresa.nombre') + '</div>';
  h += '<div class="campo"><label>RIF / NIT</label>' + inpTexto('emp-rif', e.rif, 'empresa.rif') + '</div>';
  h += '<div class="campo"><label>Registro mercantil</label>' + inpTexto('emp-registro', e.registro, 'empresa.registro') + '</div>';
  h += '<div class="campo"><label>Duración de la compañía</label>' + inpTexto('emp-duracion', e.duracion, 'empresa.duracion') + '</div>';
  h += '<div class="campo"><label>Objeto social</label>' + inpTexto('emp-objeto', e.objeto, 'empresa.objeto') + '</div>';
  h += '<div class="campo"><label>Domicilio fiscal</label>' + inpTexto('emp-domicilio', e.domicilio, 'empresa.domicilio') + '</div>';
  h += '<div class="campo"><label>País</label>' + inpTexto('emp-pais', e.pais, 'empresa.pais') + '</div>';
  h += '<div class="campo"><label>Moneda funcional</label>' + inpTexto('emp-moneda', e.moneda, 'empresa.moneda') + '</div>';
  h += '<div class="campo"><label>Fecha de presentación (cierre)</label>' + inpFecha('emp-cierre', e.cierre, 'empresa.cierre') + '</div>';
  h += '<div class="campo"><label>Nombre del índice de precios</label>' + inpTexto('emp-indice', e.indiceNombre, 'empresa.indiceNombre') + '</div>';
  h += '<div class="campo"><label>Fuente del índice</label>' + inpTexto('emp-fuente', e.indiceFuente, 'empresa.indiceFuente') + '</div>';
  h += '<div class="campo"><label>Base del índice</label>' + inpTexto('emp-base', e.indiceBase, 'empresa.indiceBase') + '</div>';
  h += '<div class="campo"><label>Ciudad del informe</label>' + inpTexto('emp-ciudad', e.ciudad, 'empresa.ciudad') + '</div>';
  h += '</div>';
  h += '<div class="campo" style="margin-top:14px"><label>Marco de preparación</label><input class="inp" value="VEN-NIF PYME · NIIF para las PYMES (versión 2015) · BA VEN-NIF vigentes" disabled><span class="pista">El informe aplica el marco VEN-NIF PYME vigente en Venezuela.</span></div>';
  h += '<div class="campo" style="margin-top:12px"><label>Usuarios previstos y usos específicos</label>' +
    '<textarea data-k="emp-fin" data-campo="texto" data-ruta="empresa.finalidad" style="min-height:64px">' + escapar(e.finalidad || '') + '</textarea>' +
    '<span class="pista">Aparece en el informe de preparación (NISR 4410).</span></div>';
  h += '</div></div>';

  h += '<div class="card"><header><h3>Ejercicios económicos</h3><div class="der">' +
    '<button class="btn mini" data-accion="anio-add">+ Agregar ejercicio</button></div></header><div class="cuerpo">';
  h += '<div class="acciones-fila" style="margin-bottom:10px">';
  estado.anios.forEach(function(y, i){
    h += '<span class="pill ' + (i === estado.anios.length - 1 ? 'ok' : 'neutro') + '">' + y +
      (i === estado.anios.length - 1 ? ' · presentación' : '') +
      ' <a href="#" data-accion="anio-del" data-anio="' + y + '" style="color:inherit;text-decoration:none;font-weight:700">×</a></span>';
  });
  h += '</div>';
  h += '<p class="ayuda">El último ejercicio es el de presentación; los anteriores se presentan como cifras comparativas reexpresadas a la misma unidad de medida. ' +
    'Agregar un ejercicio crea columnas nuevas en el plan de cuentas y en las fichas.</p>';
  h += '</div></div>';

  h += '<div class="card"><header><h3>Parámetros del cálculo</h3></header><div class="cuerpo"><div class="grid3">';
  h += '<div class="campo"><label>Método del REME</label><select data-campo="select" data-ruta="parametros.metodoREME" data-k="par-reme">' +
    '<option value="SALDO"' + (estado.parametros.metodoREME === 'SALDO' ? ' selected' : '') + '>Saldo patrimonial (cuadra los estados) — recomendado</option>' +
    '<option value="MONETARIO"' + (estado.parametros.metodoREME === 'MONETARIO' ? ' selected' : '') + '>Posición monetaria (estimación)</option>' +
    '</select><span class="pista">El método del saldo garantiza activo = pasivo + patrimonio; la estimación monetaria se conserva como referencia en la hoja de trabajo.</span></div>';
  h += '<div class="campo"><label>Tolerancia de cuadre</label>' +
    '<input class="inp" data-k="par-tol" data-campo="num" data-ruta="parametros.tolerancia" inputmode="decimal" value="' + escapar(num(estado.parametros.tolerancia, TOLERANCIA_CUADRE).toFixed(2)) + '">' +
    '<span class="pista">Diferencia máxima admitida al comparar totales (en unidades monetarias). Mínimo 0,09; se aplica a todos los cuadres.</span></div>';
  h += '<div class="campo"><label>Unidad de presentación</label><input class="inp" value="' + escapar('Unidades monetarias de ' + fechaLarga(estado.empresa.cierre)) + '" disabled>' +
    '<span class="pista">Todos los saldos se expresan en esta unidad.</span></div>';
  h += '</div></div></div>';

  h += '<div class="card"><header><h3>Contador público que suscribe</h3></header><div class="cuerpo"><div class="grid2">';
  h += '<div class="campo"><label>Apellidos</label>' + inpTexto('con-ap', c.apellidos, 'contador.apellidos') + '</div>';
  h += '<div class="campo"><label>Nombres</label>' + inpTexto('con-nom', c.nombres, 'contador.nombres') + '</div>';
  h += '<div class="campo"><label>Cédula de identidad</label>' + inpTexto('con-ced', c.cedula, 'contador.cedula') + '</div>';
  h += '<div class="campo"><label>Número CPC</label>' + inpTexto('con-cpc', c.cpc, 'contador.cpc') + '</div>';
  h += '<div class="campo"><label>Fecha del informe</label>' + inpFecha('con-fecha', c.fechaInforme, 'contador.fechaInforme') + '</div>';
  h += '</div></div></div>';
  return h;
}

/* ----------------------------------------------------------------- ÍNDICES */

function vistaIndices(estado, m){
  if (typeof UI !== 'undefined' && UI.importar) return panelImportar(estado, m);
  const mapa = mapaIndices(estado.indices);
  const anios = estado.anios.slice();
  // incluir años de la serie que no estén en el modelo
  ordenarIndices(estado.indices).forEach(function(x){
    const y = anioDe(x.p);
    if (anios.indexOf(y) < 0) anios.push(y);
  });
  ordenarIndices(estado.indices).forEach(function(x){
    if (anios.indexOf(anioDe(x.p)) < 0) anios.push(anioDe(x.p));
  });
  anios.sort(function(a, b){ return a - b; });

  let h = '<div class="kpis">';
  h += kpi('Índice al cierre', m.indiceCierre === null ? '—' : fmt(m.indiceCierre, 4), periodoLargo(periodoDe(estado.empresa.cierre)), m.indiceCierre === null ? 'alerta' : '');
  h += kpi('Inflación del ejercicio', m.factores.infl[m.anios[m.anios.length - 1]] === null ? '—' : pct(m.factores.infl[m.anios[m.anios.length - 1]]), 'Año ' + m.anios[m.anios.length - 1], '');
  h += kpi('Inflación acumulada', pct(m.inflacionAcumulada), 'Desde ' + periodoLargo(m.cobertura.desde || '—'), 'oro');
  h += kpi('Meses cargados', String(estado.indices.length), (m.cobertura.incompletos.length ? m.cobertura.incompletos.length + ' año(s) incompleto(s)' : 'Serie completa por año'), m.cobertura.incompletos.length ? 'alerta' : '');
  h += '</div>';

  h += bloqueCargaINPC();

  h += '<div class="card"><header><h3>Serie mensual del índice</h3><div class="der">' +
    '<button class="btn mini" data-accion="indice-add">+ Agregar mes</button>' +
    '<button class="btn mini" data-accion="indice-importar">Importar serie manual</button>' +
    '<button class="btn mini" data-accion="indice-limpiar">Vaciar serie</button></div></header>';
  h += '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta indices"><thead><tr><th style="width:38px">Año</th>';
  for (let i = 0; i < 12; i++) h += '<th class="num">' + MESES_CORTOS[i] + '</th>';
  h += '<th class="num" style="width:82px">Inflación</th></tr></thead><tbody>';
  anios.forEach(function(y){
    h += '<tr><td><b>' + y + '</b></td>';
    for (let mm = 1; mm <= 12; mm++){
      const p = y + '-' + String(mm).padStart(2, '0');
      const v = mapa.has(p) ? mapa.get(p) : null;
      const texto = (v === null || v === undefined) ? '' : (Math.abs(Number(v)) >= 1000 ? Number(v).toFixed(2) : Number(v).toFixed(4));
      h += '<td class="num"><input class="inp idx" data-k="idx-' + p + '" inputmode="decimal" data-accion="indice-set" data-p="' + p + '"' +
        ' title="' + (v === null || v === undefined ? 'sin valor' : p + ': ' + fmt(v, 4)) + '" value="' + texto + '"></td>';
    }
    const inf = inflacionAnual(mapa, y);
    h += '<td class="num ' + (inf === null ? 'suave' : (inf < 0 ? 'neg' : '')) + '">' + (inf === null ? '—' : pct(inf)) + '</td></tr>';
  });
  h += '</tbody></table></div></div></div>';

  h += '<div class="card"><header><h3>Cómo cargar la serie</h3></header><div class="cuerpo">' +
    '<p class="ayuda">Escriba el valor del índice en cada mes. El sistema exige que exista el índice de la fecha de presentación y, al menos, un mes de cada ejercicio; ' +
    'si faltan meses del año, el índice promedio se calcula con los disponibles y se emite una advertencia.</p>' +
    '<p class="ayuda">Para cargar la serie completa desde el archivo que publica el BCV (<span class="mono">.xls</span>, por ejemplo ' +
    '<span class="mono">4_5_7.xls</span>) use <b>Cargar archivo .xls/.xlsx</b> en la tarjeta superior. También puede usar ' +
    '<b>Importar serie manual</b> y pegar una línea por mes con el formato <span class="mono">AAAA-MM;valor</span> ' +
    '(también acepta tabulaciones o comas como separador de columnas). Ejemplo: <span class="mono">2021-01;1254,1351</span>.</p>' +
    '<p class="ayuda">La carga del archivo lee la hoja de INPC, valida las anclas oficiales y reemplaza la serie; el archivo no se ejecuta ni se envían sus macros. ' +
    'No requiere servicio local ni conexión.</p>' +
    '<div class="nota oro">La serie incluida es una <b>serie de demostración</b> construida para el caso del bosquejo. Reemplácela por el INPC oficial del país ' +
    '(en Venezuela, el publicado por el BCV) antes de usar el sistema con estados financieros reales.</div>' +
    '</div></div>';
  return h;
}

/* ------------------------------------------------------------ PLAN DE CUENTAS */

function vistaPlan(estado, m){
  const anios = estado.anios;
  let h = '<div class="card"><header><h3>Plan de cuentas y saldos históricos</h3><div class="der">' +
    '<button class="btn mini" data-accion="cta-add">+ Agregar cuenta</button>' +
    '<span class="ayuda">' + estado.cuentas.length + ' cuentas</span></div></header>';
  h += '<div class="cuerpo" style="padding-bottom:0"><p class="ayuda">Clasifique cada partida como <b>monetaria</b> (no se ajusta) o <b>no monetaria</b> ' +
    '(se ajusta por origen o por promedio). Las filas con la marca <span class="calc">calculado</span> provienen de las fichas y no se editan aquí.</p></div>';
  h += '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl fija" id="tabla-plan"><thead><tr>' +
    '<th style="width:50px">Código</th><th style="width:184px">Cuenta</th><th style="width:140px">Grupo / sección</th>' +
    '<th style="width:118px">Naturaleza</th><th style="width:130px">Método</th><th style="width:100px">Origen</th>';
  anios.forEach(function(y){ h += '<th class="num" style="width:78px">' + y + '</th>'; });
  h += '<th class="num" style="width:74px">Factor</th><th style="width:36px"></th></tr></thead><tbody>';

  const grupos = ['ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'COSTO', 'GASTO'];
  const titulos = {ACTIVO:'Activo', PASIVO:'Pasivo', PATRIMONIO:'Patrimonio', INGRESO:'Ingresos', COSTO:'Costos', GASTO:'Gastos'};

  grupos.forEach(function(g){
    const lista = estado.cuentas.filter(function(c){ return c.grupo === g; });
    if (!lista.length) return;
    h += '<tr class="grupo"><td colspan="' + (7 + anios.length) + '">' + titulos[g] + '</td></tr>';
    lista.forEach(function(c){
      const derivada = !!c.derivada;
      h += '<tr class="' + (derivada ? 'derivada' : '') + '">';
      h += '<td class="cod">' + inpTexto('cta-cod-' + c.id, c.codigo, '', 'texto chico', 'data-accion="cta-campo" data-id="' + c.id + '" data-prop="codigo" style="width:70px"') + '</td>';
      h += '<td>' + inpTexto('cta-nom-' + c.id, c.nombre, '', 'texto', 'data-accion="cta-campo" data-id="' + c.id + '" data-prop="nombre" title="' + escapar(c.nombre) + '"') +
        (derivada ? '<span class="calc">calculado</span>' : '') + '</td>';
      h += '<td><select class="inp" data-accion="cta-campo" data-id="' + c.id + '" data-prop="clasificacion" data-k="cta-sec-' + c.id + '"' + (derivada ? ' disabled' : '') + '>' +
        clasificacionOpciones(c) + '</select></td>';
      h += '<td><select class="inp" data-accion="cta-campo" data-id="' + c.id + '" data-prop="naturaleza" data-k="cta-nat-' + c.id + '">' +
        '<option value="MONETARIA"' + (c.naturaleza === 'MONETARIA' ? ' selected' : '') + '>Monetaria</option>' +
        '<option value="NO_MONETARIA"' + (c.naturaleza === 'NO_MONETARIA' ? ' selected' : '') + '>No monetaria</option></select></td>';
      h += '<td><select class="inp" data-accion="cta-campo" data-id="' + c.id + '" data-prop="metodo" data-k="cta-met-' + c.id + '">' +
        ['SIN_AJUSTE', 'ORIGEN', 'PROMEDIO'].map(function(mm){
          return '<option value="' + mm + '"' + (c.metodo === mm ? ' selected' : '') + '>' +
            (mm === 'SIN_AJUSTE' ? 'Sin ajuste' : mm === 'ORIGEN' ? 'Cierre / origen' : 'Cierre / promedio') + '</option>';
        }).join('') + '</select></td>';
      h += '<td>' + (c.metodo === 'ORIGEN' && !derivada
        ? inpMes('cta-ori-' + c.id, c.origen, 'cta-origen', 'data-id="' + c.id + '"')
        : (c.metodo === 'ORIGEN' ? '<span class="suave">fichas</span>' : '<span class="suave">—</span>')) + '</td>';
      anios.forEach(function(y){
        if (derivada){
          const v = m.valores && m.valores[y] ? m.valores[y][c.id] : null;
          h += '<td class="num suave">' + (v ? fmt(v.hist) : '—') + '</td>';
        } else {
          h += '<td class="num">' + inpNumero('cta-sal-' + c.id + '-' + y, num(c.saldos[y]), 'cta-saldo', 'data-id="' + c.id + '" data-anio="' + y + '"', 2) + '</td>';
        }
      });
      const vv = m.valores && m.valores[anios[anios.length - 1]] ? m.valores[anios[anios.length - 1]][c.id] : null;
      h += '<td class="num">' + (vv && vv.factor !== null && vv.factor !== undefined ? factorTxt(vv.factor) : '—') + '</td>';
      h += '<td class="num"><button class="btn mini peligro" data-accion="cta-del" data-id="' + c.id + '" title="Eliminar cuenta">×</button></td>';
      h += '</tr>';
    });
  });
  h += '</tbody></table></div></div></div>';

  h += '<div class="card"><header><h3>Guía de clasificación</h3></header><div class="cuerpo">' +
    '<div class="grid2"><div>' +
    '<p class="ayuda"><b>Monetarias.</b> Efectivo, inversiones redimibles en efectivo, cuentas por cobrar y por pagar, préstamos, impuestos y retenciones. ' +
    'Se presentan al saldo histórico porque ya están en moneda corriente; su tenencia genera el REME.</p>' +
    '<p class="ayuda"><b>No monetarias.</b> Inventarios, propiedad planta y equipo, inversiones a costo, prepagos, anticipos, intangibles, capital, reservas y superávit. ' +
    'Se reexpresan desde la fecha de origen (o con el índice promedio si no hay fecha individual).</p>' +
    '</div><div>' +
    '<p class="ayuda"><b>Método cierre / origen.</b> Multiplica el saldo por INPC de la fecha de presentación ÷ INPC de la fecha de origen. Úselo cuando conoce la fecha exacta de la partida.</p>' +
    '<p class="ayuda"><b>Método cierre / promedio.</b> Multiplica por INPC de presentación ÷ INPC promedio del ejercicio. Es la aproximación admitida para ingresos, costos, gastos e inventarios con alta rotación.</p>' +
    '<p class="ayuda"><b>Depreciación.</b> Se reexpresa con el factor de origen del activo, nunca con el promedio, para que la acumulación siga cuadrando.</p>' +
    '</div></div></div></div>';
  return h;
}

function seccionesOpciones(grupo, actual){
  let opciones = [];
  if (grupo === 'ACTIVO') opciones = [['AC', 'Activo corriente'], ['ANC', 'Activo no corriente']];
  else if (grupo === 'PASIVO') opciones = [['PC', 'Pasivo corriente'], ['PNC', 'Pasivo no corriente'], ['OP', 'Otros pasivos']];
  else if (grupo === 'PATRIMONIO') opciones = [['PAT', 'Patrimonio']];
  else opciones = [['', 'Resultados']];
  return opciones.map(function(o){
    return '<option value="' + o[0] + '"' + (o[0] === actual ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('');
}

function clasificacionOpciones(c){
  const valor = c.rol ? ('ER|' + c.rol) : (c.grupo + ':' + c.seccion);
  const ops = [
    ['ACTIVO:AC', 'Activo corriente'],
    ['ACTIVO:ANC', 'Activo no corriente'],
    ['PASIVO:PC', 'Pasivo corriente'],
    ['PASIVO:PNC', 'Pasivo no corriente'],
    ['PASIVO:OP', 'Otros pasivos'],
    ['PATRIMONIO:PAT', 'Patrimonio'],
    ['ER|INGRESO', 'Ingresos'],
    ['ER|COSTO', 'Costo de ventas'],
    ['ER|GASTO', 'Gastos operativos'],
    ['ER|FINANCIERO', 'Financiamiento'],
    ['ER|OTRO_INGRESO', 'Otros ingresos'],
    ['ER|OTRO_EGRESO', 'Otros egresos'],
    ['ER|ISLR', 'Impuesto sobre la renta'],
    ['ER|RESERVA', 'Apartado reserva legal']
  ];
  return ops.map(function(o){
    return '<option value="' + o[0] + '"' + (o[0] === valor ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('');
}



