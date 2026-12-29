/* ================================================================== INFORME
   Documento completo con la estructura de la matriz: portada, contenido,
   informe de preparación (NISR 4410), estados, notas 1 a 6 (con los estados
   históricos en la Nota 5) y firmas.
   ========================================================================== */

function mesAnio(f){
  if (!esFecha(f)) return '';
  const p = f.split('-').map(Number);
  return MESES[p[1] - 1] + ' de ' + p[0];
}

function numeroNota(n){ return '4.' + n; }

/* Marco venezolano vigente y categorías de presentación de la matriz. */
const MARCO_VEN_NIF_PYME = 'los Principios de Contabilidad Generalmente Aceptados en la República Bolivariana de Venezuela para pequeñas y medianas entidades (VEN-NIF PYME), que incorporan la NIIF para las PYMES (versión 2015) y los Boletines de Aplicación (BA VEN-NIF) vigentes';
const BA_VEN_NIF = [
  'BA VEN-NIF N° 0: Acuerdo Marco para la Adopción de las Normas Internacionales de Información Financiera, versión 5, marzo 2011.',
  'BA VEN-NIF N° 2: Criterios para el Reconocimiento de la Inflación en los Estados Financieros Preparados de Acuerdo con VEN-NIF, versión 4, noviembre 2018.',
  'BA VEN-NIF N° 4: Determinación de la Fecha de Autorización de los Estados Financieros para su Publicación, versión 1, marzo 2011.',
  'BA VEN-NIF N° 5: Criterio para la Presentación del Resultado Integral Total de acuerdo con VEN-NIF, versión 2, febrero 2016.',
  'BA VEN-NIF N° 6: Criterios para la Aplicación en Venezuela de los VEN-NIF PYME, versión 1, marzo 2011.',
  'BA VEN-NIF N° 7: Utilización de la Revaluación como Costo Atribuido en el Estado de Situación Financiera de Apertura, versión 0, enero 2011.',
  'BA VEN-NIF N° 8: Principios de Contabilidad Generalmente Aceptados en Venezuela VEN-NIF, versión 7, febrero 2020.',
  'BA VEN-NIF N° 9: Tratamiento Contable del Régimen de Prestaciones Sociales y la Indemnización por Terminación de la Relación de Trabajo, versión 0, julio 2013.',
  'BA VEN-NIF N° 10: Tratamiento Alternativo para el Reconocimiento y Medición del Efecto de las Posibles Variaciones en la Tasa de Cambio de los Pasivos denominados en Moneda Extranjera, versión 0, febrero 2016.',
  'BA VEN-NIF N° 11: Reconocimiento del Impuesto Diferido Pasivo Originado por la Supresión del Sistema de Ajuste por Inflación Fiscal en Venezuela, versión 0, marzo 2017.',
  'BA VEN-NIF N° 12: Tenencia de Criptoactivos Propios, versión 0, febrero 2020.'
];
const NOTA_CAT = {
  EFECTIVO:'4.1', DEUDORES:'4.2', INVENTARIO:'4.3', PPE:'4.4', OTROS_ACTIVOS:'4.5',
  ACREEDORES:'4.6', ISLR_CORRIENTE:'4.7', OTRAS_FISCALES:'4.8', LABORALES:'4.9',
  CAPITAL:'4.10', GANANCIAS:'4.11', RESERVAS:'4.12',
  INGRESOS:'4.13', COSTO:'4.14', GASTO_DISTRIBUCION:'4.15', GASTO_ADMIN:'4.16',
  REME:'4.17', ISLR:'4.18', OTROS:'4.19', RESERVA:'4.20'
};
const CAT_ESF = {
  EFECTIVO:'Efectivo y Equivalentes de Efectivo',
  DEUDORES:'Deudores Comerciales y Otras Cuentas por Cobrar',
  INVENTARIO:'Inventarios',
  PPE:'Propiedades, Planta y Equipo',
  OTROS_ACTIVOS:'Otros Activos',
  ACREEDORES:'Acreedores Comerciales y Otras Cuentas por Pagar',
  ISLR_CORRIENTE:'I.S.L.R. Corriente',
  OTRAS_FISCALES:'Otras Obligaciones Fiscales',
  LABORALES:'Obligaciones Laborales',
  CAPITAL:'Capital Social',
  GANANCIAS:'Ganancias Acumuladas',
  RESERVAS:'Reservas'
};
const CAT_ER = {
  INGRESOS:'Ingresos de Actividades Ordinarias',
  COSTO:'Costo de Ventas',
  GASTO_DISTRIBUCION:'Gastos de Distribución',
  GASTO_ADMIN:'Gastos de Administración',
  REME:'Resultado Monetario',
  ISLR:'Impuesto a las Ganancias',
  OTROS:'Otros Ingresos y Egresos',
  RESERVA:'Apartado para Reserva Legal'
};
const ORDEN_ESF = ['EFECTIVO','DEUDORES','INVENTARIO','OTROS_ACTIVOS','PPE',
  'ACREEDORES','ISLR_CORRIENTE','OTRAS_FISCALES','LABORALES','CAPITAL','GANANCIAS','RESERVAS'];
const TITULO_SECCION = {
  AC:'Activos Corrientes', ANC:'Activos No Corrientes',
  PC:'Pasivos Corrientes', PNC:'Pasivos No Corrientes',
  OP:'Otros Pasivos', PAT:'Patrimonio'
};

function categoriaESF(c){
  const n = normClave(c.nombre || '');
  if (claseFlujo(c) === 'EFECTIVO') return 'EFECTIVO';
  if (c.grupo === 'ACTIVO'){
    if (/inventario/.test(n)) return 'INVENTARIO';
    if (c.derivada === 'PPE' || /propiedad|planta|equipo|edificacion|maquinaria|mobiliario|terreno|construccion|vehiculo/.test(n)) return 'PPE';
    if (/porcobrar|deudor|cliente|retencion.*cobrar|efecto.*cobrar/.test(n)) return 'DEUDORES';
    return 'OTROS_ACTIVOS';
  }
  if (c.grupo === 'PASIVO'){
    if (/prestacion|laboral|sueldo|nomina/.test(n)) return 'LABORALES';
    if (/impuestosporpagar|islr|impuestosobrelarenta/.test(n)) return 'ISLR_CORRIENTE';
    if (/impuesto|retencion|contribucion|iva|fiscal/.test(n)) return 'OTRAS_FISCALES';
    return 'ACREEDORES';
  }
  if (c.grupo === 'PATRIMONIO'){
    if (c.derivada === 'RE' || /utilidad|perdida|ganancia|resultado/.test(n)) return 'GANANCIAS';
    if (c.tipoPatrimonio === 'RESERVA' || c.tipoPatrimonio === 'SUPERAVIT' || c.tipoPatrimonio === 'OTRO' || /reserva/.test(n)) return 'RESERVAS';
    return 'CAPITAL';
  }
  return 'OTROS_ACTIVOS';
}

function esGastoDistribucion(c){
  return /distribuci/.test(normClave(c.nombre || ''));
}

function categoriaERLinea(l){
  if (l.rol === 'INGRESO') return 'INGRESOS';
  if (l.rol === 'COSTO') return 'COSTO';
  if (l.rol === 'GASTO') return esGastoDistribucion(l.cuenta) ? 'GASTO_DISTRIBUCION' : 'GASTO_ADMIN';
  if (l.rol === 'ISLR') return 'ISLR';
  if (l.rol === 'RESERVA') return 'RESERVA';
  return 'OTROS';
}

function filaEstado(etiqueta, nota, actual, anterior, opciones){
  opciones = opciones || {};
  const clase = opciones.clase || '';
  return '<tr class="' + clase + '">' +
    '<td class="num" style="width:46px;color:var(--muted)">' + (nota || '') + '</td>' +
    '<td>' + (opciones.sangria ? '<span style="display:inline-block;width:' + opciones.sangria + 'px"></span>' : '') + escapar(etiqueta) + '</td>' +
    '<td class="num">' + fmt(actual) + '</td>' +
    '<td class="num">' + fmt(anterior) + '</td></tr>';
}

function tablaEstado(cabeceras, filas, anchoCuenta){
  let h = '<div class="envoltura-tabla"><table class="tbl estados-informe">';
  h += '<thead><tr><th class="num" style="width:46px">Nota</th><th style="min-width:' + (anchoCuenta || 240) + 'px">' + escapar(cabeceras[0]) + '</th>' +
    '<th class="num">' + escapar(cabeceras[1]) + '</th><th class="num">' + escapar(cabeceras[2]) + '</th></tr></thead><tbody>';
  h += filas.join('');
  h += '</tbody></table></div>';
  return h;
}

function cabeceraDocumento(titulo, estado, m, subtitulo, unidad){
  const e = estado.empresa;
  return '<div class="doc-titulo">' + escapar(e.nombre || 'Entidad') + '</div>' +
    '<div class="doc-sub">' + escapar(titulo) + '</div>' +
    '<div class="doc-fecha">' + escapar(subtitulo || ('Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre))) + '</div>' +
    '<div class="doc-unidad">' + escapar(unidad || ('Cifras expresadas en ' + (e.moneda || 'Bs.') + ' corrientes de ' + mesAnio(m.cierre))) + '</div>' +
    '<div class="doc-linea"></div>';
}

function pieDocumento(){
  return '<div class="doc-pie">Las notas que se acompañan forman parte integral de los estados financieros.</div>';
}

/* ------------------------------------------------------------ estados */

function tablaESFInforme(estado, m, modo, titulo, subtitulo, mapa){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const esf = m.esf.porAnio[act];
  const esfPrev = prev ? m.esf.porAnio[prev] : null;
  mapa = mapa || {};
  const valor = function(l, cual){ return modo === 'hist' ? l.hist : l.ajust; };
  const valorPrev = function(id){
    if (!esfPrev) return 0;
    let out = 0;
    esfPrev.secciones.forEach(function(s){ s.lineas.forEach(function(l){ if (l.cuenta.id === id) out = modo === 'hist' ? l.hist : l.ajust; }); });
    return out;
  };
  const filas = [];
  esf.secciones.forEach(function(s){
    const num = mapa[s.id] || '';
    filas.push('<tr class="sec"><td colspan="4">' + escapar(s.titulo.toUpperCase()) + '</td></tr>');
    s.lineas.forEach(function(l){
      const v = valor(l);
      const vp = valorPrev(l.cuenta.id);
      if (Math.abs(v) < 0.005 && Math.abs(vp) < 0.005) return;
      filas.push(filaEstado(l.cuenta.nombre, num, v, vp));
    });
    const sPrev = esfPrev ? esfPrev.secciones.filter(function(x){ return x.id === s.id; })[0] : null;
    filas.push(filaEstado('Total ' + s.titulo.toLowerCase(), num,
      modo === 'hist' ? s.total.hist : s.total.ajust,
      sPrev ? (modo === 'hist' ? sPrev.total.hist : sPrev.total.ajust) : 0, {clase:'subtotal'}));
  });
  filas.push(filaEstado('TOTAL ACTIVO', '', modo === 'hist' ? esf.totalActivoHist : esf.totalActivoAjust,
    esfPrev ? (modo === 'hist' ? esfPrev.totalActivoHist : esfPrev.totalActivoAjust) : 0, {clase:'total'}));
  filas.push(filaEstado('TOTAL PASIVO Y PATRIMONIO', '', modo === 'hist' ? esf.totalPPHist : esf.totalPPAjust,
    esfPrev ? (modo === 'hist' ? esfPrev.totalPPHist : esfPrev.totalPPAjust) : 0, {clase:'total'}));
  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo) +
    tablaEstado(['Concepto', act, prev || '—'], filas) + pieDocumento() + '</div>';
}

function tablaERInforme(estado, m, modo, titulo, subtitulo, mapa){
  const anios = m.anios;
  mapa = mapa || {};
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const er = m.er.porAnio[act];
  const erPrev = prev ? m.er.porAnio[prev] : null;
  const g = function(x){ return modo === 'hist' ? x.hist : x.ajust; };
  const gp = function(x){ return erPrev ? (modo === 'hist' ? x.hist : x.ajust) : 0; };
  const filas = [];
  const nota = 1;
  ['INGRESO', 'COSTO', 'GASTO'].forEach(function(rol){
    const lineas = er.lineas.filter(function(l){ return l.rol === rol; });
    if (!lineas.length) return;
    lineas.forEach(function(l){
      const v = modo === 'hist' ? l.hist : l.ajust;
      const lp = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
      const vp = lp ? (modo === 'hist' ? lp.hist : lp.ajust) : 0;
      filas.push(filaEstado(l.cuenta.nombre, '', l.signo * v, l.signo * vp));
    });
    if (rol === 'INGRESO') filas.push(filaEstado('Total ingresos de actividades ordinarias', mapa.INGRESO || '', g(er.sub.ingresos), gp(erPrev ? erPrev.sub.ingresos : {hist:0,ajust:0}), {clase:'subtotal'}));
    if (rol === 'COSTO') filas.push(filaEstado('Total costo de ventas', mapa.COSTO || '', -g(er.sub.costo), -gp(erPrev ? erPrev.sub.costo : {hist:0,ajust:0}), {clase:'subtotal'}));
    if (rol === 'GASTO') filas.push(filaEstado('Total gastos operativos', mapa.GASTO || '', -g(er.sub.gastos), -gp(erPrev ? erPrev.sub.gastos : {hist:0,ajust:0}), {clase:'subtotal'}));
  });
  filas.push(filaEstado('GANANCIA (PÉRDIDA) BRUTA', '', modo === 'hist' ? er.hist.bruto : er.ajust.bruto,
    erPrev ? (modo === 'hist' ? erPrev.hist.bruto : erPrev.ajust.bruto) : 0, {clase:'subtotal'}));
  filas.push(filaEstado('GANANCIA (PÉRDIDA) EN OPERACIONES', '', modo === 'hist' ? er.hist.operacional : er.ajust.operacional,
    erPrev ? (modo === 'hist' ? erPrev.hist.operacional : erPrev.ajust.operacional) : 0, {clase:'subtotal'}));
  er.lineas.filter(function(l){ return l.rol === 'FINANCIERO'; }).forEach(function(l){
    const lp = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(filaEstado(l.cuenta.nombre, '', l.signo * (modo === 'hist' ? l.hist : l.ajust), lp ? l.signo * (modo === 'hist' ? lp.hist : lp.ajust) : 0));
  });
  filas.push(filaEstado('Resultado Monetario del Ejercicio (REME)', '', er.reme,
    erPrev ? erPrev.reme : 0));
  filas.push(filaEstado('RESULTADO ANTES DEL IMPUESTO A LAS GANANCIAS', '', modo === 'hist' ? er.hist.antesISLR : er.ajust.antesISLR,
    erPrev ? (modo === 'hist' ? erPrev.hist.antesISLR : erPrev.ajust.antesISLR) : 0, {clase:'subtotal'}));
  er.lineas.filter(function(l){ return l.rol === 'OTRO_INGRESO' || l.rol === 'OTRO_EGRESO'; }).forEach(function(l){
    const lp = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(filaEstado(l.cuenta.nombre, '', l.signo * (modo === 'hist' ? l.hist : l.ajust), lp ? l.signo * (modo === 'hist' ? lp.hist : lp.ajust) : 0));
  });
  er.lineas.filter(function(l){ return l.rol === 'ISLR'; }).forEach(function(l){
    const lp = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(filaEstado(l.cuenta.nombre, mapa.ISLR || '', l.signo * (modo === 'hist' ? l.hist : l.ajust), lp ? l.signo * (modo === 'hist' ? lp.hist : lp.ajust) : 0));
  });
  filas.push(filaEstado('RESULTADO DEL EJERCICIO', '', modo === 'hist' ? er.hist.neto : er.ajust.neto,
    erPrev ? (modo === 'hist' ? erPrev.hist.neto : erPrev.ajust.neto) : 0, {clase:'subtotal'}));
  er.lineas.filter(function(l){ return l.rol === 'RESERVA'; }).forEach(function(l){
    const lp = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(filaEstado(l.cuenta.nombre, '', l.signo * (modo === 'hist' ? l.hist : l.ajust), lp ? l.signo * (modo === 'hist' ? lp.hist : lp.ajust) : 0));
  });
  filas.push(filaEstado('RESULTADO DESPUÉS DEL APARTADO A LA RESERVA LEGAL', '', modo === 'hist' ? er.hist.ejercicio : er.ajust.ejercicio,
    erPrev ? (modo === 'hist' ? erPrev.hist.ejercicio : erPrev.ajust.ejercicio) : 0, {clase:'total'}));
  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo) +
    tablaEstado(['Concepto', act, prev || '—'], filas) + pieDocumento() + '</div>';
}

function tablaEFEInforme(estado, m, modo, titulo, subtitulo){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const b = m.efe.porAnio[act][modo];
  const bPrev = prev ? m.efe.porAnio[prev][modo] : null;
  const filas = [];
  const sub = function(txt){ return '<tr class="sec"><td colspan="4">' + escapar(txt) + '</td></tr>'; };
  const fila = function(txt, a, p, clase, nota){
    return filaEstado(txt, nota || '', a, p, {clase:clase});
  };

  filas.push(sub('FLUJOS DE EFECTIVO DE ACTIVIDADES DE OPERACIÓN'));
  filas.push(fila('Utilidad neta del ejercicio', b.utilidadNeta, bPrev ? bPrev.utilidadNeta : 0));
  filas.push(fila('Ajustes por ingresos y gastos que no requirieron el uso de efectivo:', '', '', 'subtotal'));
  filas.push(fila('Depreciación', b.depreciacion, bPrev ? bPrev.depreciacion : 0));
  filas.push(fila('Apartado para reserva legal', b.reserva, bPrev ? bPrev.reserva : 0));
  filas.push(sub('Cambios netos en activos y pasivos operacionales'));
  b.operacionActivos.forEach(function(l){
    const lp = bPrev ? bPrev.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0));
  });
  b.operacionPasivos.forEach(function(l){
    const lp = bPrev ? bPrev.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0));
  });
  filas.push(fila('Efectivo neto (utilizado en) las actividades de operación', b.operacion, bPrev ? bPrev.operacion : 0, 'subtotal'));

  filas.push(sub('FLUJOS DE EFECTIVO DE ACTIVIDADES DE INVERSIÓN'));
  filas.push(fila('Aumento de propiedad, planta y equipo', -b.adquisiciones, bPrev ? -bPrev.adquisiciones : 0));
  b.inversionLineas.forEach(function(l){
    const lp = bPrev ? bPrev.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0));
  });
  filas.push(fila('Efectivo neto (utilizado en) las actividades de inversión', b.inversion, bPrev ? bPrev.inversion : 0, 'subtotal'));

  filas.push(sub('FLUJOS DE EFECTIVO DE ACTIVIDADES DE FINANCIACIÓN'));
  b.financiacionLineas.forEach(function(l){
    const lp = bPrev ? bPrev.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    filas.push(fila('Aumento (disminución) ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0));
  });
  if (b.capital) filas.push(fila('Aportes de capital', b.capital, bPrev ? bPrev.capital : 0));
  if (b.dividendos) filas.push(fila('Dividendos pagados', -b.dividendos, bPrev ? -bPrev.dividendos : 0));
  if (b.conciliacion) filas.push(fila('Otras variaciones del patrimonio', b.conciliacion, bPrev ? bPrev.conciliacion : 0));
  filas.push(fila('Efectivo neto (utilizado en) las actividades de financiación', b.financiacion, bPrev ? bPrev.financiacion : 0, 'subtotal'));

  filas.push(fila('AUMENTO (DISMINUCIÓN) NETO DEL EFECTIVO Y EQUIVALENTES', b.cambioNeto, bPrev ? bPrev.cambioNeto : 0, 'subtotal'));
  filas.push(fila('Efectivo y equivalentes de efectivo al inicio del año', b.saldoInicial, bPrev ? bPrev.saldoInicial : 0));
  filas.push(fila('EFECTIVO Y EQUIVALENTES DE EFECTIVO AL FINAL DEL AÑO', b.saldoFinal, bPrev ? bPrev.saldoFinal : 0, 'total'));

  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo) +
    tablaEstado(['Concepto', act, prev || '—'], filas) + pieDocumento() + '</div>';
}

function tablaECPInforme(estado, m, modo, titulo, subtitulo){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const emp = m.esf.emp[act];
  if (!emp) return '';
  const pat = m.patrimonio.tipos;
  const cual = modo === 'hist' ? 'ajust' : 'ajust';
  const filas = [];
  const cap0 = pat.CAPITAL.porAnio[prev] ? pat.CAPITAL.porAnio[prev][modo === 'hist' ? 'hist' : 'ajust'] : 0;
  const res0 = pat.RESERVA.porAnio[prev] ? pat.RESERVA.porAnio[prev][modo === 'hist' ? 'hist' : 'ajust'] : 0;
  const sup0 = pat.SUPERAVIT.porAnio[prev] ? pat.SUPERAVIT.porAnio[prev][modo === 'hist' ? 'hist' : 'ajust'] : 0;
  const otr0 = pat.OTRO.porAnio[prev] ? pat.OTRO.porAnio[prev][modo === 'hist' ? 'hist' : 'ajust'] : 0;
  const re0 = m.re[prev] ? (modo === 'hist' ? m.re[prev].hist : m.re[prev].ajust) : 0;
  const cap1 = pat.CAPITAL.porAnio[act][modo === 'hist' ? 'hist' : 'ajust'];
  const res1 = pat.RESERVA.porAnio[act][modo === 'hist' ? 'hist' : 'ajust'];
  const sup1 = pat.SUPERAVIT.porAnio[act][modo === 'hist' ? 'hist' : 'ajust'];
  const otr1 = pat.OTRO.porAnio[act][modo === 'hist' ? 'hist' : 'ajust'];
  const re1 = m.re[act][modo === 'hist' ? 'hist' : 'ajust'];
  const er = m.er.porAnio[act][modo === 'hist' ? 'hist' : 'ajust'];

  const filasHtml = [];
  filasHtml.push('<tr class="subtotal"><td>Saldo al ' + (prev || '—') + '</td><td class="num">' + fmt(cap0) + '</td><td class="num">' + fmt(res0 + sup0 + otr0) + '</td><td class="num">' + fmt(re0) + '</td><td class="num">' + fmt(cap0 + res0 + sup0 + otr0 + re0) + '</td></tr>');
  filasHtml.push('<tr><td>Aportes de capital</td><td class="num">' + fmt(cap1 - cap0) + '</td><td class="num">—</td><td class="num">—</td><td class="num">' + fmt(cap1 - cap0) + '</td></tr>');
  filasHtml.push('<tr><td>Resultado del ejercicio</td><td class="num">—</td><td class="num">' + fmt(res1 - res0) + '</td><td class="num">' + fmt(er.ejercicio) + '</td><td class="num">' + fmt(er.ejercicio + (res1 - res0)) + '</td></tr>');
  const otros = ((sup1 + otr1) - (sup0 + otr0)) + (re1 - re0 - er.ejercicio) - (res1 - res0);
  if (Math.abs(otros) > 0.004) filasHtml.push('<tr><td>Otras variaciones</td><td class="num">—</td><td class="num">—</td><td class="num">' + fmt(otros) + '</td><td class="num">' + fmt(otros) + '</td></tr>');
  filasHtml.push('<tr class="total"><td>Saldo al ' + act + '</td><td class="num">' + fmt(cap1) + '</td><td class="num">' + fmt(res1 + sup1 + otr1) + '</td><td class="num">' + fmt(re1) + '</td><td class="num">' + fmt(cap1 + res1 + sup1 + otr1 + re1) + '</td></tr>');

  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo) +
    '<div class="envoltura-tabla"><table class="tbl estados-informe"><thead><tr><th>Concepto</th>' +
    '<th class="num">Capital social</th><th class="num">Reservas</th><th class="num">Ganancias acumuladas</th><th class="num">Total</th></tr></thead><tbody>' +
    filasHtml.join('') + '</tbody></table></div>' + pieDocumento() + '</div>';
}

/* ------------------------------------------------------------ notas */

function gruposNota4(estado, m, act, prev){
  const grupos = [];
  const esf = m.esf.porAnio[act];
  const esfPrev = prev ? m.esf.porAnio[prev] : null;
  esf.secciones.forEach(function(s){
    const lineas = [];
    s.lineas.forEach(function(l){
      let lp = 0;
      if (esfPrev) esfPrev.secciones.forEach(function(s2){ s2.lineas.forEach(function(l2){ if (l2.cuenta.id === l.cuenta.id) lp = l2.ajust; }); });
      if (Math.abs(l.ajust) < 0.005 && Math.abs(lp) < 0.005) return;
      lineas.push({nombre: l.cuenta.nombre, actual: l.ajust, anterior: lp});
    });
    if (lineas.length) grupos.push({clave: s.id, titulo: s.titulo, lineas: lineas, intro: 'Los saldos de ' + s.titulo.toLowerCase() + ' que se muestran en el Estado de Situación Financiera al 31 de diciembre, se resumen a continuación:'});
  });
  const er = m.er.porAnio[act];
  const erPrev = prev ? m.er.porAnio[prev] : null;
  [['INGRESO', 'Ingresos de actividades ordinarias'], ['COSTO', 'Costo de ventas'], ['GASTO', 'Gastos operativos'],
   ['FINANCIERO', 'Resultado financiero'], ['ISLR', 'Impuesto a las ganancias'], ['RESERVA', 'Apartado para reserva legal']].forEach(function(par){
    const lineas = [];
    er.lineas.filter(function(l){ return l.rol === par[0]; }).forEach(function(l){
      let lp = 0;
      if (erPrev){ const x = erPrev.lineas.filter(function(y){ return y.cuenta.id === l.cuenta.id; })[0]; if (x) lp = x.ajust; }
      lineas.push({nombre: l.cuenta.nombre, actual: l.signo * l.ajust, anterior: l.signo * lp});
    });
    if (lineas.length) grupos.push({clave: par[0], titulo: par[1], lineas: lineas, intro: 'Los saldos de ' + par[1].toLowerCase() + ' que se muestran en el Estado de Resultados Integrales del período, se resumen a continuación:'});
  });
  return grupos;
}

function notasInforme(estado, m, grupos, mapa){
  mapa = mapa || {};
  const e = estado.empresa;
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  let h = '';

  // Nota 1
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 1. Constitución y operación</div>' +
    '<p>' + escapar(e.nombre || 'La entidad') + ', RIF ' + escapar(e.rif || '—') + ', tiene su domicilio en ' + escapar(e.domicilio || '—') + '.</p>' +
    '<p><b>Objeto social:</b> ' + escapar(e.objeto || '—') + '</p>' +
    '<p><b>Cierre fiscal:</b> 31 de diciembre de cada año. Los estados financieros se presentan comparativamente con el ejercicio anterior.</p>' +
    '<p><b>Marco de preparación:</b> ' + escapar(e.marco || 'Principios de Contabilidad Generalmente Aceptados en Venezuela (VEN-NIF PYME), que incorporan la NIIF para las PYMES.') + '</p>' +
    '</div>';

  // Nota 2
  let factores = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Ejercicio</th><th class="num">INPC promedio</th><th class="num">INPC de cierre</th><th class="num">Factor promedio</th><th class="num">Factor interanual</th><th class="num">Inflación del año</th></tr></thead><tbody>';
  anios.forEach(function(y){
    factores += '<tr><td><b>' + y + '</b></td><td class="num">' + fmt(promedioDeAnio(m.mapa, y), 2) + '</td>' +
      '<td class="num">' + fmt(indiceDe(m.mapa, finDeAnio(y)), 2) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.prom[y]) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.int[y]) + '</td>' +
      '<td class="num">' + (m.factores.infl[y] === null ? '—' : pct(m.factores.infl[y])) + '</td></tr>';
  });
  factores += '</tbody></table></div>';

  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 2. Bases de elaboración y políticas contables</div>' +
    '<p><b>a. Bases de elaboración.</b> Los estados financieros han sido preparados de acuerdo con ' + escapar(e.marco || 'los VEN-NIF PYME') + '. La entidad califica como PYMES y aplica la NIIF para las PYMES, incluida la Sección 31 «Hiperinflación».</p>' +
    '<p><b>b. Uso de estimaciones.</b> La preparación de los estados financieros requiere estimaciones y supuestos que afectan los importes reportados de activos, pasivos, ingresos y gastos. Los juicios significativos se indican en los apartados siguientes.</p>' +
    '<p><b>c. Reconocimiento de los efectos de la inflación.</b> Los estados financieros han sido reexpresados por efecto de la inflación. El propósito es actualizar los estados de bolívares históricos a moneda de poder adquisitivo similar, eliminando la distorsión que produce la inflación. El procedimiento aplicado consiste en multiplicar cada partida por el factor resultante de dividir el INPC al ' + fechaLarga(m.cierre) + ' entre el INPC de la fecha de origen de la partida. Los INPC son emitidos por el Banco Central de Venezuela y publicados mensualmente.</p>' +
    '<p><b>Activos no monetarios.</b> Se actualizan por el factor INPC de presentación ÷ INPC de la fecha de adquisición u origen.</p>' +
    '<p><b>Activos y pasivos monetarios y resultado por posición monetaria.</b> Por su naturaleza están presentados en poder adquisitivo al ' + fechaLarga(m.cierre) + '. La ganancia o pérdida por posición monetaria neta se incluye en el resultado del período.</p>' +
    '<p><b>Patrimonio.</b> Capital social, reservas y ganancias acumuladas se actualizan por el factor desde su fecha de origen hasta el ' + fechaLarga(m.cierre) + '.</p>' +
    '<p><b>Resultados.</b> Los rubros del estado de resultados se actualizan por el factor INPC de presentación ÷ INPC promedio del ejercicio (o de la fecha de origen cuando se conoce).</p>' +
    '<p><b>Factores aplicados.</b></p>' + factores +
    '<p><b>d. Moneda funcional y de presentación.</b> Los estados financieros se presentan en ' + escapar(e.moneda || 'bolívares') + ', moneda funcional y de presentación de la entidad.</p>' +
    '<p><b>e. Efectivo y equivalentes.</b> Incluyen caja y bancos. Para el estado de flujos de efectivo se consideran equivalentes las inversiones altamente líquidas con vencimiento original inferior a tres meses.</p>' +
    '<p><b>f. Deudores comerciales.</b> Se reconocen al valor de la contraprestación y se revisan al cierre para determinar si existe evidencia de deterioro.</p>' +
    '<p><b>g. Inventarios.</b> Se miden al costo o al valor neto de realización, el menor, utilizando costo promedio.</p>' +
    '<p><b>h. Propiedades, planta y equipo.</b> Se miden al costo menos la depreciación acumulada y las pérdidas por deterioro. La depreciación se calcula por el método de línea recta según la vida útil de cada activo documentada en las fichas.</p>' +
    '<p><b>i. Acreedores comerciales.</b> Son obligaciones basadas en condiciones de crédito normales y no causan intereses.</p>' +
    '</div>';

  // Nota 3
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 3. Corrección de errores y adopción</div>' +
    '<p>Los estados financieros del ejercicio finalizado el ' + fechaLarga(m.cierre) + ' cumplen con ' + escapar(e.marco || 'los VEN-NIF PYME') + '.</p>' +
    '<p>De conformidad con la Sección 10, los errores se corrigen contra las ganancias acumuladas de forma retroactiva, como si el error nunca se hubiese cometido.</p>' +
    '<p>La entidad reconoce el efecto de la inflación sobre la información financiera mediante la reexpresión de los estados financieros. El detalle del cálculo se presenta en la Nota 2 y en la hoja de trabajo de factores del sistema.</p>' +
    '</div>';

  // Nota 4
  let nota4 = '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 4. Información de respaldo para las partidas presentadas</div>';
  grupos.forEach(function(g){
    const num = mapa[g.clave] || '';
    nota4 += '<div class="titulo-nota">' + num + ' ' + escapar(g.titulo) + '</div><p>' + escapar(g.intro) + '</p>';
    nota4 += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">' + act + '</th><th class="num">' + (prev || '—') + '</th></tr></thead><tbody>';
    g.lineas.forEach(function(l){ nota4 += '<tr><td>' + escapar(l.nombre) + '</td><td class="num">' + fmt(l.actual) + '</td><td class="num">' + fmt(l.anterior) + '</td></tr>'; });
    const total = g.lineas.reduce(function(s, l){ return s + l.actual; }, 0);
    nota4 += '<tr class="subtotal"><td>Total</td><td class="num">' + fmt(total) + '</td><td class="num">' + fmt(g.lineas.reduce(function(s, l){ return s + l.anterior; }, 0)) + '</td></tr>';
    nota4 += '</tbody></table></div>';
  });
  nota4 += '</div>';
  h += nota4;

  // Nota 5: históricos
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 5. Otra información a revelar</div>' +
    '<p>A continuación se presentan, para fines de información adicional, los estados financieros en <b>bolívares históricos</b>, los cuales constituyen la base para la preparación de los estados financieros en bolívares corrientes.</p>' +
    '</div>';
  h += tablaESFInforme(estado, m, 'hist', 'ESTADOS DE SITUACIÓN FINANCIERA', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras expresadas en bolívares históricos');
  h += tablaERInforme(estado, m, 'hist', 'ESTADOS DE RESULTADOS INTEGRALES', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras expresadas en bolívares históricos');
  h += tablaEFEInforme(estado, m, 'hist', 'ESTADOS DE FLUJOS DE EFECTIVO', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras expresadas en bolívares históricos');
  h += tablaECPInforme(estado, m, 'hist', 'ESTADOS DE CAMBIOS EN EL PATRIMONIO', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras expresadas en bolívares históricos');

  // Nota 6: anexos
  let anexo = '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 6. Anexos a los estados financieros</div>' +
    '<p><b>Anexo A. Propiedades, planta y equipo.</b> Detalle de cada activo, su fecha de adquisición, costo, depreciación acumulada y valor neto, en bolívares corrientes al ' + fechaLarga(m.cierre) + '.</p>';
  anexo += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Activo</th><th>Adquisición</th><th class="num">Costo</th><th class="num">Dep. acumulada</th><th class="num">Neto</th><th class="num">Factor</th><th class="num">Neto reexpresado</th></tr></thead><tbody>';
  m.ppe.activos.forEach(function(a){
    anexo += '<tr><td>' + escapar(a.ficha.nombre) + '</td><td>' + fechaCorta(a.ficha.fecha) + '</td>' +
      '<td class="num">' + fmt(a.costo) + '</td><td class="num">' + fmt(a.depAcumPorAnio[act]) + '</td>' +
      '<td class="num">' + fmt(a.netoPorAnio[act]) + '</td><td class="num">' + factorTxt(a.factor) + '</td>' +
      '<td class="num">' + fmt(a.netoAjustPorAnio[act]) + '</td></tr>';
  });
  const p = m.ppe.porAnio[act];
  anexo += '<tr class="total"><td colspan="2">Total</td><td class="num">' + fmt(p.costo) + '</td><td class="num">' + fmt(p.dep) + '</td><td class="num">' + fmt(p.neto) + '</td><td></td><td class="num">' + fmt(p.netoAjust) + '</td></tr>';
  anexo += '</tbody></table></div>';
  anexo += '<p><b>Anexo B. Vidas útiles.</b> ' + escapar(m.ppe.activos.slice(0, 12).map(function(a){ return a.ficha.nombre + ' (' + (a.ficha.vida || 0) + ' años)'; }).join('; ')) + '.</p>';
  anexo += '</div>';
  h += anexo;

  return h;
}

/* ============================================================ MATRIZ GLOBAL
   Presentación resumida de los estados y notas con la estructura de la
   matriz: categorías de dos dígitos, Nota 3 de corrección de errores y
   Nota 4 de respaldo. Las cifras se toman del mismo modelo ya cuadrado.
   ========================================================================== */

function totalesCategoriasESF(esf){
  const out = {};
  if (!esf) return out;
  esf.secciones.forEach(function(s){
    s.lineas.forEach(function(l){
      const cat = categoriaESF(l.cuenta);
      if (!cat) return;
      if (!out[cat]) out[cat] = {hist:0, ajust:0, secciones:{}};
      out[cat].hist = red(out[cat].hist + l.hist);
      out[cat].ajust = red(out[cat].ajust + l.ajust);
      if (!out[cat].secciones[s.id]) out[cat].secciones[s.id] = {hist:0, ajust:0};
      out[cat].secciones[s.id].hist = red(out[cat].secciones[s.id].hist + l.hist);
      out[cat].secciones[s.id].ajust = red(out[cat].secciones[s.id].ajust + l.ajust);
    });
  });
  return out;
}

function sumaGastoER(er, modo, distribucion){
  if (!er) return 0;
  return er.lineas.reduce(function(s, l){
    if (l.rol !== 'GASTO') return s;
    if (esGastoDistribucion(l.cuenta) !== distribucion) return s;
    return red(s + (l.signo || 1) * (modo === 'hist' ? l.hist : l.ajust));
  }, 0);
}

function lineasER(er, modo){
  if (!er) return [];
  const s = er.sub || {};
  const val = function(x){ return x ? (modo === 'hist' ? x.hist : x.ajust) : 0; };
  const dist = sumaGastoER(er, modo, true);
  const admin = sumaGastoER(er, modo, false);
  const reme = modo === 'hist' ? 0 : (er.reme || 0);
  const obj = er[modo] || {};
  const filas = [];
  const add = function(k, label, v, opts){
    opts = opts || {};
    filas.push(Object.assign({k:k, label:label, v:v}, opts));
  };
  add('INGRESOS', 'Ingresos de Actividades Ordinarias', val(s.ingresos));
  add('COSTO', 'Costo de Ventas', val(s.costo));
  add('BRUTO', 'Ganancia (Pérdida) Bruta', obj.bruto, {clase:'subtotal'});
  add('GASTO_DISTRIBUCION', 'Gastos de Distribución', dist);
  add('GASTO_ADMIN', 'Gastos de Administración', admin);
  add('TOTAL_GASTOS', 'Total Gastos Operativos', val(s.gastos), {clase:'subtotal'});
  add('OPERACIONAL', 'Ganancia (Pérdida) en Operaciones', obj.operacional, {clase:'subtotal'});
  add('FINANCIERO', 'Beneficio Integral de Financiamiento Neto', val(s.financiero), {optional:true});
  add('REME', 'Resultado Monetario del Ejercicio (REME)', reme, {optional: modo === 'hist'});
  add('OTRO_INGRESO', 'Otros Ingresos', val(s.otrosIngresos), {optional:true});
  add('OTRO_EGRESO', 'Otros Egresos', -val(s.otrosEgresos), {optional:true});
  add('ANTES', 'Resultado Antes de Impuesto a las Ganancias', obj.antesISLR, {clase:'subtotal'});
  add('ISLR', 'Impuestos a las Ganancias', val(s.islr));
  add('RESERVA', 'Reserva Legal', val(s.reserva));
  add('RESULTADO', 'Resultado del Ejercicio', obj.ejercicio, {clase:'total'});
  return filas;
}

function tablaESFMatriz(estado, m, modo, titulo, subtitulo, mapa){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const esf = m.esf.porAnio[act];
  const esfPrev = prev ? m.esf.porAnio[prev] : null;
  const cats = totalesCategoriasESF(esf);
  const catsPrev = totalesCategoriasESF(esfPrev);
  const filas = [];
  const tot = function(key){
    const campo = modo === 'hist' ? 'Hist' : 'Ajust';
    return {
      a: esf[key + campo],
      p: esfPrev ? esfPrev[key + campo] : 0
    };
  };
  esf.secciones.forEach(function(s, i){
    const sPrev = esfPrev ? esfPrev.secciones.filter(function(x){ return x.id === s.id; })[0] : null;
    filas.push('<tr class="sec"><td colspan="4">' + escapar((TITULO_SECCION[s.id] || s.titulo).toUpperCase()) + '</td></tr>');
    ORDEN_ESF.forEach(function(cat){
      const sec = cats[cat] ? cats[cat].secciones[s.id] : null;
      const secPrev = catsPrev[cat] ? catsPrev[cat].secciones[s.id] : null;
      const a = sec ? sec[modo] : 0;
      const p = secPrev ? secPrev[modo] : 0;
      if (Math.abs(a) <= 0.004 && Math.abs(p) <= 0.004) return;
      filas.push(filaEstado(CAT_ESF[cat], mapa ? mapa[cat] : '', a, p));
    });
    filas.push(filaEstado('Total ' + (TITULO_SECCION[s.id] || s.titulo), '', s.total[modo], sPrev ? sPrev.total[modo] : 0, {clase:'subtotal'}));
    const siguiente = esf.secciones[i + 1];
    if (s.grupo === 'ACTIVO' && (!siguiente || siguiente.grupo !== 'ACTIVO')){
      const ta = tot('totalActivo');
      filas.push(filaEstado('TOTAL ACTIVOS', '', ta.a, ta.p, {clase:'total'}));
    }
  });
  const tp = tot('totalPasivo'), tn = tot('totalPatrimonio'), tpp = tot('totalPP');
  filas.push(filaEstado('TOTAL PASIVO', '', tp.a, tp.p, {clase:'total'}));
  filas.push(filaEstado('TOTAL PATRIMONIO', '', tn.a, tn.p, {clase:'total'}));
  filas.push(filaEstado('TOTAL PASIVO Y PATRIMONIO', '', tpp.a, tpp.p, {clase:'total'}));
  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo, modo === 'hist' ? 'Cifras expresadas en ' + (estado.empresa.moneda || 'Bs.') + ' históricos' : undefined) +
    tablaEstado(['Concepto', act, prev || '—'], filas) + pieDocumento() + '</div>';
}

function tablaERMatriz(estado, m, modo, titulo, subtitulo, mapa){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const er = m.er.porAnio[act];
  const erPrev = prev ? m.er.porAnio[prev] : null;
  const filas = [];
  const actRows = lineasER(er, modo);
  const prevRows = erPrev ? lineasER(erPrev, modo) : [];
  actRows.forEach(function(r, i){
    const pr = prevRows[i] || {v:0};
    if (r.optional && Math.abs(r.v) <= 0.004 && Math.abs(pr.v) <= 0.004) return;
    const notaKey = (r.k === 'FINANCIERO' || r.k === 'OTRO_INGRESO' || r.k === 'OTRO_EGRESO') ? 'OTROS' : r.k;
    filas.push(filaEstado(r.label, mapa && notaKey && mapa[notaKey] ? mapa[notaKey] : '', r.v, pr.v, {clase:r.clase || ''}));
  });
  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo, modo === 'hist' ? 'Cifras expresadas en ' + (estado.empresa.moneda || 'Bs.') + ' históricos' : undefined) +
    tablaEstado(['Concepto', act, prev || '—'], filas) + pieDocumento() + '</div>';
}

/* ------------------------------------------------------------ EFE resumido */

function filaEFEMatriz(etiqueta, actual, anterior, clase, sangria){
  return '<tr class="' + (clase || '') + '"><td>' + (sangria ? '<span style="display:inline-block;width:' + sangria + 'px"></span>' : '') + escapar(etiqueta) + '</td>' +
    '<td class="num">' + fmt(actual) + '</td><td class="num">' + fmt(anterior) + '</td></tr>';
}

function sumaEFE(lineas, cat){
  if (!lineas) return 0;
  return lineas.reduce(function(s, l){ return categoriaESF(l.cuenta) === cat ? red(s + l.monto) : s; }, 0);
}

function tablaEFEMatriz(estado, m, modo, titulo, subtitulo){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const b = m.efe.porAnio[act][modo];
  const bp = prev ? m.efe.porAnio[prev][modo] : null;
  const filas = [];
  const sec = function(txt){ filas.push('<tr class="sec"><td colspan="3">' + escapar(txt) + '</td></tr>'); };
  const fila = function(txt, actual, anterior, clase, sangria){ filas.push(filaEFEMatriz(txt, actual, anterior, clase, sangria)); };
  sec('FLUJOS DE EFECTIVO DE ACTIVIDADES DE OPERACIÓN:');
  fila('Utilidad Neta', b.utilidadNeta, bp ? bp.utilidadNeta : 0);
  filas.push('<tr><td colspan="3"><b>Ajustes por ingresos y gastos que no requirieron el uso de efectivo:</b></td></tr>');
  fila('Depreciación', b.depreciacion, bp ? bp.depreciacion : 0, '', 14);
  fila('Apartado para Reserva Legal', b.reserva, bp ? bp.reserva : 0, '', 14);
  sec('Cambios Netos en Activos y Pasivos Operacionales:');
  const cats = ['DEUDORES','INVENTARIO','OTROS_ACTIVOS','ACREEDORES','ISLR_CORRIENTE','OTRAS_FISCALES','LABORALES'];
  const etiquetas = {
    DEUDORES:'Aumento o Disminución Deudores Comerciales y Otras Cuentas por Cobrar',
    INVENTARIO:'Aumento o Disminución Inventarios',
    OTROS_ACTIVOS:'Aumento o Disminución Otros Activos',
    ACREEDORES:'Aumento o Disminución Acreedores Comerciales y Otras Cuentas por Pagar',
    ISLR_CORRIENTE:'Aumento o Disminución ISLR Corriente',
    OTRAS_FISCALES:'Aumento o Disminución Otras Obligaciones Fiscales',
    LABORALES:'Aumento o Disminución Obligaciones Laborales'
  };
  cats.forEach(function(cat){
    const a = sumaEFE(b.operacionActivos, cat) + sumaEFE(b.operacionPasivos, cat);
    const p = bp ? (sumaEFE(bp.operacionActivos, cat) + sumaEFE(bp.operacionPasivos, cat)) : 0;
    if (Math.abs(a) <= 0.004 && Math.abs(p) <= 0.004) return;
    fila(etiquetas[cat], a, p, '', 14);
  });
  fila('Efectivo neto (utilizado en) las actividades de operación', b.operacion, bp ? bp.operacion : 0, 'subtotal');
  sec('FLUJOS DE EFECTIVO DE ACTIVIDADES DE INVERSIÓN:');
  fila('Aumento de Propiedad, Planta y Equipo', -b.adquisiciones, bp ? -bp.adquisiciones : 0, '', 14);
  const otrosInv = b.inversionLineas.reduce(function(s, l){ return red(s + l.monto); }, 0);
  const otrosInvP = bp ? bp.inversionLineas.reduce(function(s, l){ return red(s + l.monto); }, 0) : 0;
  if (Math.abs(otrosInv) > 0.004 || Math.abs(otrosInvP) > 0.004)
    fila('Aumento o Disminución Otros Activos de Inversión', otrosInv, otrosInvP, '', 14);
  fila('Efectivo neto (utilizado en) las actividades de inversión', b.inversion, bp ? bp.inversion : 0, 'subtotal');
  const finLineas = b.financiacionLineas.reduce(function(s, l){ return red(s + l.monto); }, 0);
  const finLineasP = bp ? bp.financiacionLineas.reduce(function(s, l){ return red(s + l.monto); }, 0) : 0;
  if (Math.abs(b.financiacion) > 0.004 || (bp && Math.abs(bp.financiacion) > 0.004) || Math.abs(finLineas) > 0.004 || Math.abs(finLineasP) > 0.004 || b.capital || b.dividendos || b.conciliacion){
    sec('FLUJOS DE EFECTIVO DE ACTIVIDADES DE FINANCIACIÓN:');
    if (Math.abs(finLineas) > 0.004 || Math.abs(finLineasP) > 0.004)
      fila('Aumento (Disminución) de Financiamiento', finLineas, finLineasP, '', 14);
    if (b.capital || (bp && bp.capital))
      fila('Aportes de Capital', b.capital, bp ? bp.capital : 0, '', 14);
    if (b.dividendos || (bp && bp.dividendos))
      fila('Dividendos Pagados', -b.dividendos, bp ? -bp.dividendos : 0, '', 14);
    if (b.conciliacion || (bp && bp.conciliacion))
      fila('Otras Variaciones del Patrimonio', b.conciliacion, bp ? bp.conciliacion : 0, '', 14);
    fila('Efectivo neto (utilizado en) las actividades de financiación', b.financiacion, bp ? bp.financiacion : 0, 'subtotal');
  }
  fila('Aumento (Disminución) Neto del Efectivo y Equivalentes', b.cambioNeto, bp ? bp.cambioNeto : 0, 'subtotal');
  fila('Efectivo y Equivalentes al Inicio del Año', b.saldoInicial, bp ? bp.saldoInicial : 0);
  fila('Efectivo y Equivalentes al Final del Año', b.saldoFinal, bp ? bp.saldoFinal : 0, 'total');
  let h = '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo, modo === 'hist' ? 'Cifras expresadas en ' + (estado.empresa.moneda || 'Bs.') + ' históricos' : undefined) +
    '<div class="envoltura-tabla"><table class="tbl estados-informe"><thead><tr><th style="min-width:360px">Concepto</th>' +
    '<th class="num">' + act + '</th><th class="num">' + (prev || '—') + '</th></tr></thead><tbody>' + filas.join('') + '</tbody></table></div>';
  if (Math.abs(b.diferencia) > m.tol) {
    h += '<p class="ayuda" style="color:var(--danger)"><b>Control:</b> la variación calculada no coincide con la variación del efectivo. Diferencia: ' + fmt(b.diferencia) + '.</p>';
  }
  h += pieDocumento() + '</div>';
  return h;
}

/* ------------------------------------------------------------ ECP por bloques */

function bloqueECP(estado, m, y, modo){
  const emp = (modo === 'hist' ? m.esf.empHist : m.esf.emp)[y];
  if (!emp) return '';
  const erAnio = m.er.porAnio[y];
  const er = erAnio[modo];
  const filaEmp = function(nombre){ return emp.filas.filter(function(f){ return f.concepto === nombre; })[0] || {inicial:0, aportes:0, otros:0, resultado:0, final:0}; };
  const cap = filaEmp('Capital social');
  const res = filaEmp('Reserva legal');
  const sup = filaEmp('Otras reservas de capital');
  const otro = filaEmp('Otros patrimonios');
  const gan = filaEmp('Resultados acumulados');
  const total = filaEmp('Total patrimonio');
  const reservaLegal = erAnio.sub && erAnio.sub.reserva ? (modo === 'hist' ? erAnio.sub.reserva.hist : erAnio.sub.reserva.ajust) : 0;
  const resCambio = red(res.aportes + res.otros + sup.aportes + sup.otros + otro.aportes + otro.otros);
  const otroCambio = red(gan.aportes + gan.otros);
  const capCambio = cap.aportes;
  const totalCambio = red(total.final - total.inicial);
  const filas = [];
  const mov = function(n){ return Math.abs(n) <= 0.004 ? '—' : fmt(n); };
  filas.push('<tr class="total"><td>Saldos al ' + emp.anterior + '</td><td class="num">' + fmt(cap.inicial) + '</td><td class="num">' + fmt(gan.inicial) + '</td><td class="num">' + fmt(res.inicial + sup.inicial + otro.inicial) + '</td><td class="num">' + fmt(total.inicial) + '</td></tr>');
  filas.push('<tr class="sec"><td colspan="5">Cambios en el Patrimonio del Período</td></tr>');
  filas.push('<tr><td>Resultado del Ejercicio</td><td class="num">—</td><td class="num">' + mov(er.ejercicio) + '</td><td class="num">—</td><td class="num">' + mov(er.ejercicio) + '</td></tr>');
  filas.push('<tr><td>Utilidades no Distribuidas Otros Períodos</td><td class="num">—</td><td class="num">' + mov(otroCambio) + '</td><td class="num">—</td><td class="num">' + mov(otroCambio) + '</td></tr>');
  filas.push('<tr><td>Reservas</td><td class="num">—</td><td class="num">—</td><td class="num">' + mov(resCambio) + '</td><td class="num">' + mov(resCambio) + '</td></tr>');
  filas.push('<tr><td>Corrección de Errores</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td></tr>');
  filas.push('<tr><td>Aumento de Capital</td><td class="num">' + mov(capCambio) + '</td><td class="num">—</td><td class="num">—</td><td class="num">' + mov(capCambio) + '</td></tr>');
  const residual = red(totalCambio - (er.ejercicio + resCambio + capCambio + otroCambio));
  if (Math.abs(residual) > 0.004)
    filas.push('<tr><td>Otras Variaciones</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">' + fmt(residual) + '</td></tr>');
  filas.push('<tr class="subtotal"><td>Total de Cambios en el Patrimonio</td><td class="num">' + mov(capCambio) + '</td><td class="num">' + mov(gan.final - gan.inicial) + '</td><td class="num">' + mov(resCambio) + '</td><td class="num">' + mov(totalCambio) + '</td></tr>');
  filas.push('<tr class="total"><td>Saldos al ' + y + '</td><td class="num">' + fmt(cap.final) + '</td><td class="num">' + fmt(gan.final) + '</td><td class="num">' + fmt(res.final + sup.final + otro.final) + '</td><td class="num">' + fmt(total.final) + '</td></tr>');
  return '<div class="bloque-ecp"><div class="doc-sub">Ejercicio ' + y + '</div>' +
    '<div class="envoltura-tabla"><table class="tbl estados-informe"><thead><tr><th style="min-width:220px">Concepto</th>' +
    '<th class="num">Capital Social</th><th class="num">Ganancias (Pérdidas) Acumuladas</th><th class="num">Reservas</th><th class="num">Total Patrimonio</th></tr></thead><tbody>' +
    filas.join('') + '</tbody></table></div></div>';
}

function tablaECPMatriz(estado, m, modo, titulo, subtitulo){
  const anios = m.anios.slice();
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const act = anios[anios.length - 1];
  const bloques = [];
  if (prev && (modo === 'hist' ? m.esf.empHist[prev] : m.esf.emp[prev])) bloques.push(bloqueECP(estado, m, prev, modo));
  if ((modo === 'hist' ? m.esf.empHist[act] : m.esf.emp[act])) bloques.push(bloqueECP(estado, m, act, modo));
  if (!bloques.length) return '';
  return '<div class="documento salto">' + cabeceraDocumento(titulo, estado, m, subtitulo, modo === 'hist' ? 'Cifras expresadas en ' + (estado.empresa.moneda || 'Bs.') + ' históricos' : undefined) +
    bloques.join('') + pieDocumento() + '</div>';
}

/* ------------------------------------------------------------ Corrección de errores */

function tablaCorreccionESF(estado, m, y, etiqueta){
  const esf = m.esf.porAnio[y];
  const cats = totalesCategoriasESF(esf);
  const filas = [];
  const add = function(label, hist, ajust){
    filas.push('<tr><td>' + escapar(label) + '</td><td class="num">' + fmt(hist) + '</td><td class="num">' + fmt(ajust - hist) + '</td><td class="num">' + fmt(ajust) + '</td></tr>');
  };
  const addCat = function(cat){
    if (!cats[cat]) return;
    add(CAT_ESF[cat], cats[cat].hist, cats[cat].ajust);
  };
  ['EFECTIVO','DEUDORES','OTROS_ACTIVOS','INVENTARIO','PPE'].forEach(addCat);
  add('Activos Totales', esf.totalActivoHist, esf.totalActivoAjust);
  ['ACREEDORES','ISLR_CORRIENTE','OTRAS_FISCALES','LABORALES'].forEach(addCat);
  add('Pasivos Totales', esf.totalPasivoHist, esf.totalPasivoAjust);
  ['CAPITAL','GANANCIAS','RESERVAS'].forEach(addCat);
  add('Patrimonio Total', esf.totalPatrimonioHist, esf.totalPatrimonioAjust);
  add('Total Pasivo y Patrimonio', esf.totalPPHist, esf.totalPPAjust);
  return '<div class="bloque-correccion"><div class="doc-sub">' + escapar(etiqueta) + '</div>' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">Histórico</th><th class="num">Corrección</th><th class="num">Reexpresado</th></tr></thead><tbody>' +
    filas.join('') + '</tbody></table></div></div>';
}

function tablaCorreccionER(estado, m, y, etiqueta){
  const er = m.er.porAnio[y];
  const h = lineasER(er, 'hist');
  const a = lineasER(er, 'ajust');
  const filas = [];
  a.forEach(function(r, i){
    const hr = h[i] || {v:0};
    const hist = hr.v;
    const ajust = r.v;
    if (r.optional && Math.abs(hist) <= 0.004 && Math.abs(ajust) <= 0.004) return;
    filas.push('<tr><td>' + escapar(r.label) + '</td><td class="num">' + fmt(hist) + '</td><td class="num">' + fmt(ajust - hist) + '</td><td class="num">' + fmt(ajust) + '</td></tr>');
  });
  return '<div class="bloque-correccion"><div class="doc-sub">' + escapar(etiqueta) + '</div>' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">Histórico</th><th class="num">Corrección</th><th class="num">Reexpresado</th></tr></thead><tbody>' +
    filas.join('') + '</tbody></table></div></div>';
}

/* ------------------------------------------------------------ Nota 4 con categorías */

function gruposNota4Matriz(estado, m, act, prev){
  const esf = m.esf.porAnio[act];
  const esfPrev = prev ? m.esf.porAnio[prev] : null;
  const er = m.er.porAnio[act];
  const erPrev = prev ? m.er.porAnio[prev] : null;
  const datos = {};
  const agregar = function(cat, nombre, actual, anterior, campo, idCuenta){
    if (!datos[cat]) datos[cat] = {lineas:[], cuentas:[]};
    datos[cat].lineas.push({nombre:nombre, actual:actual, anterior:anterior});
    if (idCuenta && datos[cat].cuentas.indexOf(idCuenta) < 0) datos[cat].cuentas.push(idCuenta);
  };
  esf.secciones.forEach(function(s){
    s.lineas.forEach(function(l){
      const cat = categoriaESF(l.cuenta); if (!cat) return;
      const catPrev = esfPrev ? esfPrev.secciones.filter(function(x){ return x.id === s.id; })[0] : null;
      const lPrev = catPrev ? catPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
      const anterior = lPrev ? lPrev.ajust : 0;
      if (Math.abs(l.ajust) <= 0.004 && Math.abs(anterior) <= 0.004) return;
      agregar(cat, l.cuenta.nombre, l.ajust, anterior, 'esf', l.cuenta.id);
    });
  });
  er.lineas.forEach(function(l){
    const cat = categoriaERLinea(l);
    const lPrev = erPrev ? erPrev.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const actual = (l.signo || 1) * l.ajust;
    const anterior = lPrev ? (lPrev.signo || 1) * lPrev.ajust : 0;
    if (Math.abs(actual) <= 0.004 && Math.abs(anterior) <= 0.004) return;
    agregar(cat, l.cuenta.nombre, actual, anterior, 'er', l.cuenta.id);
  });
  // REME
  const ra = m.reme.porAnio[act], rp = prev ? m.reme.porAnio[prev] : null;
  datos.REME = {lineas: [
    {nombre:'Resultado antes de REME', actual:er.ajust.sinReme, anterior:erPrev ? erPrev.ajust.sinReme : 0},
    {nombre:'Resultado Monetario del Ejercicio (REME)', actual:ra.aplicado, anterior:rp ? rp.aplicado : 0},
    {nombre:'Resultado neto', actual:er.ajust.neto, anterior:erPrev ? erPrev.ajust.neto : 0},
    {nombre:'Resultado después de reserva', actual:er.ajust.ejercicio, anterior:erPrev ? erPrev.ajust.ejercicio : 0},
    {nombre:'Posición monetaria neta al inicio', actual:ra.nmpPrev, anterior:rp ? rp.nmpPrev : 0},
    {nombre:'Posición monetaria neta al cierre', actual:ra.nmp, anterior:rp ? rp.nmp : 0},
    {nombre:'Movimiento neto', actual:ra.mov, anterior:rp ? rp.mov : 0},
    {nombre:'Estimación monetaria', actual:ra.analitico, anterior:rp ? rp.analitico : 0},
    {nombre:'Diferencia de estimación', actual:ra.diferencia, anterior:rp ? rp.diferencia : 0}
  ], cuentas: []};
  const titulos = Object.assign({}, CAT_ESF, CAT_ER);
  const orden = ['EFECTIVO','DEUDORES','INVENTARIO','PPE','OTROS_ACTIVOS','ACREEDORES','ISLR_CORRIENTE','OTRAS_FISCALES','LABORALES','CAPITAL','GANANCIAS','RESERVAS','INGRESOS','COSTO','GASTO_DISTRIBUCION','GASTO_ADMIN','REME','ISLR','OTROS','RESERVA'];
  const groups = [];
  orden.forEach(function(cat){
    if (!datos[cat] || !datos[cat].lineas.length) return;
    const intro = cat === 'REME'
      ? 'El Resultado Monetario del Ejercicio (REME) que se muestra en el Estado de Resultados Integral se resume a continuación (método del saldo patrimonial o de posición monetaria, según la configuración):'
      : (/^(INGRESOS|COSTO|GASTO_DISTRIBUCION|GASTO_ADMIN|ISLR|OTROS|RESERVA)$/.test(cat)
        ? 'Los saldos de ' + (titulos[cat] || cat).toLowerCase() + ' que se muestran en el Estado de Resultados Integral se resumen a continuación:'
        : 'Los saldos de ' + (titulos[cat] || cat).toLowerCase() + ' que se muestran en el Estado de Situación Financiera al ' + fechaLarga(m.cierre) + ' se resumen a continuación:');
    groups.push({
      clave:cat, titulo:titulos[cat] || cat, numero:NOTA_CAT[cat] || '', intro:intro,
      lineas:datos[cat].lineas, cuentas:datos[cat].cuentas,
      sinTotal:cat === 'REME' || cat === 'OTROS'
    });
  });
  return groups;
}

function notasInformeMatriz(estado, m, grupos, mapa){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const e = estado.empresa;
  let h = '';
  const fechaCierre = fechaLarga(m.cierre);
  const cierreTexto = m.cierre && m.cierre.slice(5) === '12-31' ? '31 de diciembre de cada año' : fechaCierre;

  // Nota 1
  const registro = e.registro ? ('La entidad se encuentra inscrita en ' + escapar(e.registro) + '.') : 'No se suministraron los datos de inscripción en el Registro Mercantil.';
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 1. Constitución y Operación</div>' +
    '<p>' + escapar(e.nombre || 'La entidad') + ', RIF ' + escapar(e.rif || '—') + ', tiene su domicilio en ' + escapar(e.domicilio || '—') + '. ' + registro + '</p>' +
    '<p><b>Objeto social:</b> ' + escapar(e.objeto || '—') + '</p>' +
    '<p><b>Duración:</b> ' + escapar(e.duracion || 'No indicada') + '</p>' +
    '<p><b>Cierre fiscal:</b> ' + escapar(cierreTexto) + '. Los estados financieros se presentan comparativamente con el ejercicio anterior.</p>' +
    '<p><b>Marco de preparación:</b> ' + escapar(MARCO_VEN_NIF_PYME) + '.</p>' +
    '</div>';

  // Nota 2
  let factores = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Ejercicio</th><th class="num">INPC promedio</th><th class="num">INPC de cierre</th><th class="num">Factor promedio</th><th class="num">Factor interanual</th><th class="num">Inflación del año</th></tr></thead><tbody>';
  anios.forEach(function(y){
    factores += '<tr><td><b>' + y + '</b></td><td class="num">' + fmt(promedioDeAnio(m.mapa, y), 2) + '</td>' +
      '<td class="num">' + fmt(indiceDe(m.mapa, finDeAnio(y)), 2) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.prom[y]) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.int[y]) + '</td>' +
      '<td class="num">' + (m.factores.infl[y] === null ? '—' : pct(m.factores.infl[y])) + '</td></tr>';
  });
  factores += '</tbody></table></div>';
  const listaBA = '<ul class="lista-ba">' + BA_VEN_NIF.map(function(x){ return '<li>' + escapar(x) + '</li>'; }).join('') + '</ul>';
  const vidas = {};
  (m.ppe.activos || []).forEach(function(a){
    const cat = a.ficha.categoria || a.categoria || 'Otros';
    if (!vidas[cat]) vidas[cat] = {};
    if (a.ficha.vida) vidas[cat][a.ficha.vida] = true;
  });
  let tablaVidas = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Grupo de activos</th><th class="num">Vida útil (años)</th></tr></thead><tbody>';
  Object.keys(vidas).forEach(function(cat){
    const v = Object.keys(vidas[cat]).map(Number).sort(function(a, b){ return a - b; });
    tablaVidas += '<tr><td>' + escapar(cat) + '</td><td class="num">' + (v.length ? v.join(' y ') : 'No se deprecia') + '</td></tr>';
  });
  tablaVidas += '</tbody></table></div>';
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 2. Bases de Elaboración y Políticas Contables</div>' +
    '<p><b>a. Bases de elaboración.</b> Los estados financieros de ' + escapar(e.nombre || 'la entidad') + ' han sido preparados de acuerdo con los Principios de Contabilidad Generalmente Aceptados en Venezuela (VEN-NIF PYME), los cuales incorporan la NIIF para las PYMES (versión 2015) emitida por el Consejo de Normas Internacionales de Información Financiera (IASB) y adoptada por la Federación de Colegios de Contadores Públicos de Venezuela, así como los BA VEN-NIF vigentes. La entidad califica como una pequeña y mediana entidad (PYME) de acuerdo con el BA VEN-NIF N° 6 y aplica los VEN-NIF PYME, de uso obligatorio para las PYMES, a partir del 1 de enero de 2011; los períodos comparativos se presentan en la misma unidad de medida.</p>' +
    '<p><b>Boletines de Aplicación vigentes.</b> Los VEN-NIF PYME se encuentran conformados por la NIIF para las PYMES (versión 2015) y los siguientes BA VEN-NIF:</p>' + listaBA +
    '<p><b>b. Uso de estimaciones.</b> La preparación de los estados financieros requiere estimaciones y supuestos que afectan los importes reportados de activos, pasivos, ingresos y gastos. Los juicios significativos se indican en los apartados siguientes.</p>' +
    '<p><b>c. Reconocimiento de los efectos de la inflación.</b> Los estados financieros han sido reexpresados por efecto de la inflación, con el propósito de actualizar los estados en bolívares históricos a una moneda de poder adquisitivo similar y eliminar la distorsión que produce la inflación. El procedimiento aplicado consiste en multiplicar cada partida por el factor resultante de dividir el INPC al ' + fechaCierre + ' entre el INPC de la fecha de origen de la partida. Los INPC (año base 2007 = 100) son emitidos por el Banco Central de Venezuela y publicados mensualmente. El costo histórico reexpresado se compara con el importe recuperable y se reconoce el menor.</p>' +
    '<p><b>Activos no monetarios.</b> Se actualizan por el factor INPC de presentación ÷ INPC de la fecha de adquisición u origen.</p>' +
    '<p><b>Activos y pasivos monetarios y resultado por posición monetaria.</b> Por su naturaleza están presentados en poder adquisitivo al ' + fechaCierre + '. La ganancia o pérdida por posición monetaria neta se incluye en el resultado del período.</p>' +
    '<p><b>Patrimonio.</b> Capital social, reservas y ganancias acumuladas se actualizan por el factor desde su fecha de origen hasta el ' + fechaCierre + '.</p>' +
    '<p><b>Resultados.</b> Los rubros del estado de resultados se actualizan por el factor INPC de presentación ÷ INPC promedio del ejercicio (o de la fecha de origen cuando se conoce).</p>' +
    '<p><b>Factores aplicados.</b></p>' + factores +
    '<p><b>d. Moneda funcional y de presentación.</b> Los estados financieros se presentan en ' + escapar(e.moneda || 'bolívares') + ', moneda funcional y de presentación de la entidad.</p>' +
    '<p><b>e. Riesgos asociados con la entidad.</b> La entidad está expuesta a los riesgos de inflación, variación del tipo de cambio -cuando no existe mercado oficial de divisas-, crédito, liquidez, tasa de interés y riesgo tributario. La administración evalúa estos riesgos y procura mitigarlos mediante la gestión de precios, de las condiciones de crédito y de las disponibilidades de efectivo.</p>' +
    '<p><b>f. Reconocimiento de ingresos.</b> Los ingresos de actividades ordinarias se reconocen en el momento en que se transfieren los bienes o se prestan los servicios, por el importe de la contraprestación recibida o por recibir, cuando es probable que la entidad reciba los beneficios económicos y el importe pueda medirse confiablemente.</p>' +
    '<p><b>g. Impuesto sobre las ganancias.</b> El gasto por impuesto sobre la renta se reconoce en el resultado del período y comprende el impuesto corriente. El impuesto diferido, cuando corresponde, se reconoce de acuerdo con la Sección 29 de la NIIF para las PYMES. La entidad no ha reconocido impuesto diferido en estos estados financieros, conforme se explica en la Nota 3.</p>' +
    '<p><b>h. Efectivo y equivalentes.</b> Incluyen caja y bancos. Para el estado de flujos de efectivo se consideran equivalentes las inversiones altamente líquidas con vencimiento original inferior a tres meses.</p>' +
    '<p><b>i. Deudores comerciales y otras cuentas por cobrar.</b> Se reconocen al valor de la contraprestación y se revisan al cierre para determinar si existe evidencia de deterioro. Las cuentas por cobrar con vencimiento superior a doce meses se presentan como no corrientes.</p>' +
    '<p><b>j. Inventarios.</b> Se miden al costo o al valor neto de realización, el menor, utilizando el método de costo promedio ponderado. El costo de los inventarios comprende los costos de adquisición y los costos incurridos para su transformación y traslado.</p>' +
    '<p><b>k. Propiedades, planta y equipo.</b> Se miden al costo menos la depreciación acumulada y las pérdidas por deterioro. La depreciación se calcula por el método de línea recta según la vida útil de cada activo. Las vidas útiles utilizadas son las siguientes:</p>' + tablaVidas +
    '<p>La depreciación del ejercicio y la depreciación acumulada se reexpresan con el factor de origen del activo que las genera.</p>' +
    '<p><b>l. Deterioro en el valor de los activos.</b> Al cierre de cada ejercicio la entidad revisa el importe en libros de sus activos para determinar si existe algún indicio de deterioro. Si existe, se estima el importe recuperable y se reconoce el menor entre el importe en libros y el importe recuperable.</p>' +
    '<p><b>m. Acreedores comerciales y otras cuentas por pagar.</b> Se reconocen por el importe de la contraprestación y son obligaciones basadas en condiciones de crédito normales; las que no causan intereses se reconocen por el importe nominal. Los saldos con vencimiento superior a doce meses se presentan como no corrientes.</p>' +
    '</div>';

  // Nota 3
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 3. Corrección de Errores VEN-NIF PYME</div>' +
    '<div class="titulo-nota">3.1 Bases de la corrección de errores</div>' +
    '<p>Los estados financieros del ejercicio finalizado el ' + fechaCierre + ' cumplen con los VEN-NIF PYME. La corrección de errores VEN-NIF PYME ha derivado en algunos cambios en las políticas contables de la entidad comparadas con aquellas utilizadas al aplicar los VEN-PCGA.</p>' +
    '<p>De conformidad con lo dispuesto en la Sección 10 de los VEN-NIF PYME, los errores se corrigen contra las ganancias acumuladas de forma retroactiva al tener conocimiento de ellos, como si el error nunca se hubiese cometido. Los períodos comparativos se presentan en la misma unidad de medida.</p>' +
    '<p>Los VEN-NIF PYME requieren el reconocimiento de: (i) el efecto de la inflación sobre la información financiera y (ii) los impuestos diferidos. La entidad aplica la Sección 31 «Hiperinflación» y el BA VEN-NIF N° 2, por lo que reconoce el efecto de la inflación en los estados financieros. La entidad no ha reconocido impuesto diferido conforme a la Sección 29; su efecto no se cuantifica en este informe.</p>' +
    '<p>Las tablas siguientes presentan el efecto de la corrección sobre los resultados y sobre el patrimonio, preparadas a partir de los registros y de los índices INPC suministrados. La columna «Corrección» corresponde al efecto de la reexpresión y de los ajustes VEN-NIF necesarios para pasar de la base histórica a la base reexpresada.</p>' +
    '<div class="titulo-nota">3.2 Corrección de errores sobre los resultados</div>' +
    (prev ? tablaCorreccionER(estado, m, prev, 'Ejercicio ' + prev) : '') +
    tablaCorreccionER(estado, m, act, 'Ejercicio ' + act) +
    '<div class="titulo-nota">3.3 Corrección de errores sobre el patrimonio</div>' +
    (prev ? tablaCorreccionESF(estado, m, prev, 'Saldos al inicio del ejercicio ' + act) : '') +
    tablaCorreccionESF(estado, m, act, 'Saldos al cierre del ejercicio ' + act) +
    '</div>';

  // Nota 4
  let nota4 = '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 4. Información de Respaldo para las Partidas Presentadas en los Estados Financieros</div>';
  grupos.forEach(function(g){
    nota4 += '<div class="titulo-nota">' + g.numero + ' ' + escapar(g.titulo) + '</div><p>' + escapar(g.intro) + '</p>';
    nota4 += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">' + act + '</th><th class="num">' + (prev || '—') + '</th></tr></thead><tbody>';
    g.lineas.forEach(function(l){ nota4 += '<tr><td>' + escapar(l.nombre) + '</td><td class="num">' + fmt(l.actual) + '</td><td class="num">' + fmt(l.anterior) + '</td></tr>'; });
    if (!g.sinTotal) {
      const total = g.lineas.reduce(function(s, l){ return s + l.actual; }, 0);
      const totalPrev = g.lineas.reduce(function(s, l){ return s + l.anterior; }, 0);
      nota4 += '<tr class="subtotal"><td>Total</td><td class="num">' + fmt(total) + '</td><td class="num">' + fmt(totalPrev) + '</td></tr>';
    }
    nota4 += '</tbody></table></div>';
    if (g.clave === 'REME') {
      nota4 += '<div class="titulo-nota">Cálculo del REME</div>' + tablaCalculoREME(m, [act, prev].filter(Boolean));
    }
  });
  nota4 += '</div>';
  h += nota4;

  // Nota 5
  h += '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 5. Otra Información a Revelar</div>' +
    '<p>A continuación se presentan, para fines de información adicional, los estados financieros en <b>bolívares históricos</b>, los cuales constituyen la base para la preparación de los estados financieros en bolívares corrientes.</p>' +
    '</div>';
  h += tablaESFMatriz(estado, m, 'hist', 'ESTADOS DE SITUACIÓN FINANCIERA', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras en bolívares históricos', null);
  h += tablaERMatriz(estado, m, 'hist', 'ESTADOS DE RESULTADOS INTEGRALES', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras en bolívares históricos', null);
  h += tablaEFEMatriz(estado, m, 'hist', 'ESTADOS DE FLUJOS DE EFECTIVO', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras en bolívares históricos');
  h += tablaECPMatriz(estado, m, 'hist', 'ESTADOS DE CAMBIOS EN EL PATRIMONIO', 'Para los ejercicios económicos finalizados el ' + fechaLarga(m.cierre) + (prev ? ' y el ' + fechaLarga(finDeAnio(prev)) : '') + ' — Cifras en bolívares históricos');

  // Nota 6
  let anexo = '<div class="documento salto">' + cabeceraDocumento('NOTAS A LOS ESTADOS FINANCIEROS', estado, m) +
    '<div class="titulo-nota">Nota 6. Anexos a los Estados Financieros</div>' +
    '<p><b>Anexo A. Propiedades, planta y equipo.</b> Detalle de cada activo, su fecha de adquisición, costo, depreciación acumulada y valor neto, en bolívares corrientes al ' + fechaCierre + '.</p>';
  anexo += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Activo</th><th>Adquisición</th><th class="num">Costo</th><th class="num">Dep. acumulada</th><th class="num">Neto</th><th class="num">Factor</th><th class="num">Neto reexpresado</th></tr></thead><tbody>';
  m.ppe.activos.forEach(function(a){
    anexo += '<tr><td>' + escapar(a.ficha.nombre) + '</td><td>' + fechaCorta(a.ficha.fecha) + '</td>' +
      '<td class="num">' + fmt(a.costo) + '</td><td class="num">' + fmt(a.depAcumPorAnio[act]) + '</td>' +
      '<td class="num">' + fmt(a.netoPorAnio[act]) + '</td><td class="num">' + factorTxt(a.factor) + '</td>' +
      '<td class="num">' + fmt(a.netoAjustPorAnio[act]) + '</td></tr>';
  });
  const p = m.ppe.porAnio[act];
  anexo += '<tr class="total"><td colspan="2">Total</td><td class="num">' + fmt(p.costo) + '</td><td class="num">' + fmt(p.dep) + '</td><td class="num">' + fmt(p.neto) + '</td><td></td><td class="num">' + fmt(p.netoAjust) + '</td></tr>';
  anexo += '</tbody></table></div>';
  anexo += '<p><b>Anexo B. Vidas útiles.</b> ' + escapar(m.ppe.activos.slice(0, 12).map(function(a){ return a.ficha.nombre + ' (' + (a.ficha.vida || 0) + ' años)'; }).join('; ')) + '.</p>';
  anexo += '</div>';
  h += anexo;

  return h;
}

/* ------------------------------------------------------------ vista */

function bloqueEFE(estado, m){
  const anios = m.anios;
  if (!anios.length) return '';
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const b = m.efe.porAnio[act].ajust;
  const bp = prev ? m.efe.porAnio[prev].ajust : null;
  const bh = m.efe.porAnio[act].hist;
  const bhp = prev ? m.efe.porAnio[prev].hist : null;
  const fila = function(txt, a, p, clase, sangria, hh, hp){
    return '<tr class="' + (clase || '') + '"><td>' + (sangria ? '<span style="display:inline-block;width:' + sangria + 'px"></span>' : '') + escapar(txt) + '</td>' +
      '<td class="num">' + fmt(a) + '</td><td class="num">' + fmt(p) + '</td>' +
      '<td class="num suave">' + fmt(hh || 0) + '</td><td class="num suave">' + fmt(hp || 0) + '</td></tr>';
  };
  let h = '<div class="card"><header><h3>Estado de flujos de efectivo (método indirecto)</h3><div class="der">' +
    pill('Cuadre ' + fmt(b.diferencia), Math.abs(b.diferencia) <= m.tol ? 'ok' : 'err') +
    '</div></header><div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta">' +
    '<thead><tr><th>Concepto</th><th class="num">Reexpresado ' + act + '</th><th class="num">Reexpresado ' + (prev || '—') + '</th>' +
    '<th class="num">Histórico ' + act + '</th><th class="num">Histórico ' + (prev || '—') + '</th></tr></thead><tbody>';
  h += '<tr class="sec"><td colspan="5">Actividades de operación</td></tr>';
  h += fila('Utilidad neta del ejercicio', b.utilidadNeta, bp ? bp.utilidadNeta : 0, '', 0, bh.utilidadNeta, bhp ? bhp.utilidadNeta : 0);
  h += fila('Depreciación', b.depreciacion, bp ? bp.depreciacion : 0, '', 12, bh.depreciacion, bhp ? bhp.depreciacion : 0);
  h += fila('Apartado para reserva legal', b.reserva, bp ? bp.reserva : 0, '', 12, bh.reserva, bhp ? bhp.reserva : 0);
  b.operacionActivos.forEach(function(l){
    const lp = bp ? bp.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = bh.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = bhp ? bhp.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    h += fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, '', 12,
      lh ? lh.monto : 0, lhp ? lhp.monto : 0);
  });
  b.operacionPasivos.forEach(function(l){
    const lp = bp ? bp.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = bh.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = bhp ? bhp.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    h += fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, '', 12,
      lh ? lh.monto : 0, lhp ? lhp.monto : 0);
  });
  h += fila('Efectivo neto de actividades de operación', b.operacion, bp ? bp.operacion : 0, 'subtotal', 0,
    bh.operacion, bhp ? bhp.operacion : 0);
  h += '<tr class="sec"><td colspan="5">Actividades de inversión</td></tr>';
  h += fila('Aumento de propiedad, planta y equipo', -b.adquisiciones, bp ? -bp.adquisiciones : 0, '', 12,
    -bh.adquisiciones, bhp ? -bhp.adquisiciones : 0);
  b.inversionLineas.forEach(function(l){
    const lp = bp ? bp.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = bh.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = bhp ? bhp.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    h += fila('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, '', 12,
      lh ? lh.monto : 0, lhp ? lhp.monto : 0);
  });
  h += fila('Efectivo neto de actividades de inversión', b.inversion, bp ? bp.inversion : 0, 'subtotal', 0,
    bh.inversion, bhp ? bhp.inversion : 0);
  h += '<tr class="sec"><td colspan="5">Actividades de financiación</td></tr>';
  b.financiacionLineas.forEach(function(l){
    const lp = bp ? bp.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = bh.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = bhp ? bhp.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    h += fila('Aumento (disminución) ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, '', 12,
      lh ? lh.monto : 0, lhp ? lhp.monto : 0);
  });
  if (b.capital) h += fila('Aportes de capital', b.capital, bp ? bp.capital : 0, '', 12,
    bh.capital, bhp ? bhp.capital : 0);
  if (b.dividendos) h += fila('Dividendos pagados', -b.dividendos, bp ? -bp.dividendos : 0, '', 12,
    -bh.dividendos, bhp ? -bhp.dividendos : 0);
  if (b.conciliacion) h += fila('Otras variaciones del patrimonio', b.conciliacion, bp ? bp.conciliacion : 0, '', 12,
    bh.conciliacion, bhp ? bhp.conciliacion : 0);
  h += fila('Efectivo neto de actividades de financiación', b.financiacion, bp ? bp.financiacion : 0, 'subtotal', 0,
    bh.financiacion, bhp ? bhp.financiacion : 0);
  h += fila('Aumento (disminución) neto del efectivo', b.cambioNeto, bp ? bp.cambioNeto : 0, 'subtotal', 0,
    bh.cambioNeto, bhp ? bhp.cambioNeto : 0);
  h += fila('Efectivo al inicio del año', b.saldoInicial, bp ? bp.saldoInicial : 0, '', 0,
    bh.saldoInicial, bhp ? bhp.saldoInicial : 0);
  h += fila('Efectivo al final del año', b.saldoFinal, bp ? bp.saldoFinal : 0, 'total', 0,
    bh.saldoFinal, bhp ? bhp.saldoFinal : 0);
  h += '</tbody></table></div>';
  h += '<div class="cuerpo"><p class="ayuda">El flujo se arma con el resultado reexpresado (que incluye el REME), la depreciación, el apartado a la reserva, los cambios en el capital de trabajo y las adquisiciones de PPE por su costo reexpresado. ' +
    'El <b>cuadre</b> compara la variación calculada con la variación real del efectivo entre el cierre anterior y el actual: ' + fmt(b.diferencia) + '.</p>' +
    (Math.abs(b.diferencia) > m.tol
      ? '<p class="ayuda" style="color:var(--danger)"><b>Revise la clasificación:</b> alguna cuenta no está en efectivo, operación, inversión o financiación, o falta una ficha de PPE.</p>'
      : '') +
    '</div>';
  h += '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12px;color:var(--brand);font-weight:600">Clasificación de las cuentas para el flujo de efectivo</summary>';
  h += '<div class="envoltura-tabla" style="margin-top:10px"><table class="tbl compacta"><thead><tr><th>Cuenta</th><th style="width:180px">Clasificación</th></tr></thead><tbody>';
  estado.cuentas.forEach(function(c){
    const tieneSeccion = SECCIONES.some(function(s){ return s.id === c.seccion; });
    if (!tieneSeccion) return;
    if (c.derivada === 'PPE' || c.derivada === 'RE' || c.derivada === 'PAT') return;
    const clase = claseFlujo(c);
    h += '<tr><td>' + escapar(c.codigo + ' · ' + c.nombre) + '</td><td>' +
      '<select class="inp" data-accion="cta-flujo" data-id="' + c.id + '" data-k="flujo-' + c.id + '">' +
      [['EFECTIVO', 'Efectivo y equivalentes'], ['OPERACION', 'Operación'], ['INVERSION', 'Inversión'], ['FINANCIACION', 'Financiación']].map(function(o){
        return '<option value="' + o[0] + '"' + (clase === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></td></tr>';
  });
  h += '</tbody></table></div></details>';
  h += '</div></div>';
  return h;
}

function vistaInforme(estado, m){
  const anios = m.anios;
  if (!anios.length) return '<div class="card"><div class="cuerpo">Defina el período para generar el informe.</div></div>';
  const act = anios[anios.length - 1];
  const prev = anios.length > 1 ? anios[anios.length - 2] : null;
  const e = estado.empresa;
  const c = estado.contador;
  const marco = MARCO_VEN_NIF_PYME;
  const moneda = e.moneda || 'Bs.';
  const periodo = 'Al ' + fechaLarga(m.cierre) + (prev ? ' y al ' + fechaLarga(finDeAnio(prev)) : '');
  const usuario = e.finalidad || ('tramitar ante el Registro Mercantil el acta de asamblea relacionada con la aprobación de los estados financieros del ejercicio económico del 01 de enero de ' + act + ' al ' + fechaLarga(m.cierre) + '.');
  const lugar = e.ciudad || (String(e.domicilio || '').split(',')[0] || '');
  const fechaInforme = c.fechaInforme ? fechaLarga(c.fechaInforme) : fechaLarga(m.cierre);

  let h = '<div class="card no-print"><header><h3>Informe de estados financieros</h3><div class="der">' +
    '<button class="btn mini" data-accion="imprimir">Imprimir / PDF</button>' +
    '<button class="btn mini" data-accion="exportar-word">Word</button>' +
    '<button class="btn mini" data-accion="exportar-xlsx">Libro XLSX</button>' +
    '<button class="btn mini" data-accion="tab" data-tab="entidad">Datos del informe</button>' +
    '</div></header><div class="cuerpo"><p class="ayuda">Este documento sigue la matriz Global: portada, contenido, informe de preparación (NISR 4410), estados resumidos por categorías, notas 1 a 6 (Nota 3 de corrección de errores, Nota 4 de respaldo por categorías y Nota 5 con los estados en bolívares históricos) y firmas. Se prepara con VEN-NIF PYME, NIIF para las PYMES (versión 2015) y los BA VEN-NIF vigentes.</p></div></div>';

  // Portada
  h += '<div class="documento portada salto">' +
    '<div class="portada-entidad">' + escapar(e.nombre || 'Entidad') + '</div>' +
    '<div class="portada-titulo">Estados Financieros</div>' +
    '<div class="portada-periodo">Al ' + fechaLarga(m.cierre) + (prev ? ' y al ' + fechaLarga(finDeAnio(prev)) : '') + '</div>' +
    '<div class="portada-sep"></div>' +
    '<div class="portada-informe">Informe de Preparación del Contador<br>Público Independiente</div>' +
    '<div class="portada-pie">' + escapar(lugar) + (lugar ? ', ' : '') + fechaInforme + '</div>' +
    '</div>';

  // Contenido
  const contenido = [
    ['Informe de preparación del contador público independiente', null],
    ['Estado de Situación Financiera', null],
    ['Estado de Resultados Integrales', null],
    ['Estado de Flujos de Efectivo', null],
    ['Estado de Cambios en el Patrimonio', null],
    ['Notas a los Estados Financieros', null],
    ['Nota 1', 'Constitución y Operación'],
    ['Nota 2', 'Bases de Elaboración y Políticas Contables'],
    ['Nota 3', 'Corrección de Errores VEN-NIF PYME'],
    ['Nota 4', 'Información de Respaldo para las Partidas Presentadas en los Estados Financieros'],
    ['Nota 5', 'Otra Información a Revelar (estados en bolívares históricos)'],
    ['Nota 6', 'Anexos a los Estados Financieros']
  ];
  let indice = '<div class="documento salto"><div class="doc-titulo">Contenido</div><div class="doc-linea"></div><div class="envoltura-tabla"><table class="tbl">';
  contenido.forEach(function(x){
    if (!x[1]) indice += '<tr><td colspan="2" style="font-weight:600">' + escapar(x[0]) + '</td></tr>';
    else indice += '<tr><td style="width:80px;color:var(--muted)">' + escapar(x[0]) + '</td><td>' + escapar(x[1]) + '</td></tr>';
  });
  indice += '</table></div></div>';
  h += indice;

  // Informe de preparación
  h += '<div class="documento salto">' +
    '<div class="doc-titulo">INFORME DE PREPARACIÓN DE ESTADOS FINANCIEROS DEL CONTADOR PÚBLICO INDEPENDIENTE</div>' +
    '<div class="doc-linea"></div>' +
    '<p>A los Accionistas y Junta Directiva de<br><b>' + escapar(e.nombre || '') + '</b></p>' +
    '<p>Sobre la base de la información proporcionada por la administración he preparado, de acuerdo con la Norma Internacional de Servicios Relacionados 4410 (NISR 4410), Trabajos para Compilar Información Financiera, los Estados Financieros adjuntos de la empresa ' + escapar(e.nombre || '') + ', que comprenden el Estado de Situación Financiera ' + periodo + ', el Estado de Resultados Integrales, el Estado de Cambios en el Patrimonio y el Estado de Flujos de Efectivo que le son relativos por el año terminado en esa fecha, comparativos con el año anterior, y un resumen de las políticas contables significativas y otras notas aclaratorias.</p>' +
    '<p>No he auditado ni revisado estos estados financieros y consecuentemente, no expreso ninguna opinión sobre los mismos.</p>' +
    '<p>El marco conceptual para informes financieros identificado, que sirvió de base para la preparación de los Estados Financieros que se anexan, fueron ' + escapar(marco) + ', incluida la Sección 31 «Hiperinflación».</p>' +
    '<p><b>USUARIOS PREVISTOS Y USOS ESPECÍFICOS</b></p>' +
    '<p>Este informe está dirigido únicamente para ' + escapar(usuario) + '</p>' +
    '<div style="margin-top:34px;text-align:center;width:320px">' +
    '<div style="border-top:1px solid #333;padding-top:6px;font-size:12px">' +
    'Lcdo. ' + escapar(((c.nombres || '') + ' ' + (c.apellidos || '')).trim() || '____________________') + '<br>' +
    'C.I. ' + escapar(c.cedula || '____________') + '<br>' +
    'C.P.C. ' + escapar(c.cpc || '____________') + '</div></div>' +
    '<p style="margin-top:26px">' + escapar(lugar) + (lugar ? ', ' : '') + fechaInforme + '.</p>' +
    '</div>';

  // Estados
  const grupos = gruposNota4Matriz(estado, m, act, prev);
  h += tablaESFMatriz(estado, m, 'ajust', 'ESTADOS DE SITUACIÓN FINANCIERA', periodo, NOTA_CAT);
  h += tablaERMatriz(estado, m, 'ajust', 'ESTADOS DE RESULTADOS INTEGRALES', periodo, NOTA_CAT);
  h += tablaEFEMatriz(estado, m, 'ajust', 'ESTADOS DE FLUJOS DE EFECTIVO', periodo);
  h += tablaECPMatriz(estado, m, 'ajust', 'ESTADOS DE CAMBIOS EN EL PATRIMONIO', periodo);

  // Notas
  h += notasInformeMatriz(estado, m, grupos, NOTA_CAT);

  // Firmas finales
  h += '<div class="documento salto"><div class="doc-titulo">Firmas</div><div class="doc-linea"></div>' +
    '<div class="firma-doble">' +
    '<div><div class="linea-firma"></div>' + escapar((c.nombres || '') + ' ' + (c.apellidos || '')) + '<br>Contador Público Colegiado<br>C.I. ' + escapar(c.cedula || '') + ' · C.P.C. ' + escapar(c.cpc || '') + '</div>' +
    '<div><div class="linea-firma"></div>' + escapar(e.nombre || '') + '<br>RIF ' + escapar(e.rif || '') + '<br>Representante Legal</div>' +
    '</div></div>';

  h += '<div class="nota no-print" style="margin-top:16px">El informe se imprime en tamaño carta. La Nota 3 presenta la corrección de errores de la matriz, la Nota 4 el respaldo por categorías y la Nota 5 los estados en bolívares históricos.</div>';
  return h;
}
