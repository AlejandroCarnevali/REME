/* ============================================================ TABLAS FLUJO
   Tablas de los estados por fase y de la correlación horizontal.
   ========================================================================== */

function tablaESFFase(esf, etiqueta){
  if (!esf) return '<p class="vacio">Sin estado calculado.</p>';
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:250px">Cuenta</th><th>Clase</th><th class="num">Histórico</th>' +
    '<th class="num">Factor</th><th class="num">Reexpresado · ' + escapar(etiqueta) + '</th>' +
    '</tr></thead><tbody>';
  (esf.secciones || []).forEach(function(s){
    h += '<tr class="sec"><td colspan="5">' + escapar(s.titulo) + '</td></tr>';
    (s.lineas || []).forEach(function(l){
      h += '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td><td>' + pillClaseCuenta(l.cuenta) + '</td>' +
        '<td class="num">' + fmt(l.hist) + '</td><td class="num suave">' + factorCelda(l.factor) + '</td>' +
        '<td class="num"><b>' + fmt(l.ajust) + '</b></td></tr>';
    });
    h += '<tr class="subtotal"><td>Total ' + escapar(String(s.titulo).toLowerCase()) + '</td><td></td>' +
      '<td class="num">' + fmt(s.total.hist) + '</td><td></td><td class="num">' + fmt(s.total.ajust) + '</td></tr>';
  });
  h += '<tr class="total"><td>TOTAL ACTIVO</td><td></td><td class="num">' + fmt(esf.totalActivoHist) +
    '</td><td></td><td class="num">' + fmt(esf.totalActivoAjust) + '</td></tr>';
  h += '<tr class="total"><td>TOTAL PASIVO Y PATRIMONIO</td><td></td><td class="num">' + fmt(esf.totalPPHist) +
    '</td><td></td><td class="num">' + fmt(esf.totalPPAjust) + '</td></tr>';
  h += '<tr class="subtotal"><td>Ecuación patrimonial (activo − pasivo − patrimonio)</td><td></td>' +
    '<td class="num">' + fmt(esf.ecuacionHist) + '</td><td></td><td class="num">' + fmt(esf.ecuacionAjust) + '</td></tr>';
  h += '</tbody></table></div>';
  return h;
}

function tablaERFase(er, etiqueta){
  if (!er) return '<p class="vacio">Sin estado de resultados.</p>';
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:260px">Concepto</th><th class="num">Histórico</th><th class="num">Factor</th>' +
    '<th class="num">Ajuste</th><th class="num">Reexpresado · ' + escapar(etiqueta) + '</th></tr></thead><tbody>';
  function fila(l){
    const hi = red(l.signo * l.hist), aj = red(l.signo * l.ajust);
    return '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td>' +
      '<td class="num">' + fmt(hi) + '</td><td class="num suave">' + factorCelda(l.factor) + '</td>' +
      '<td class="num ' + ((aj - hi) < 0 ? 'neg' : '') + '">' + fmt(aj - hi) + '</td>' +
      '<td class="num"><b>' + fmt(aj) + '</b></td></tr>';
  }
  function bloque(rol, titulo){
    const ls = (er.lineas || []).filter(function(l){ return l.rol === rol; });
    if (!ls.length) return;
    h += '<tr class="sec"><td colspan="5">' + escapar(titulo) + '</td></tr>';
    ls.forEach(function(l){ h += fila(l); });
  }
  function sub(titulo, hh, aa, clase){
    h += '<tr class="' + (clase || 'subtotal') + '"><td>' + escapar(titulo) + '</td>' +
      '<td class="num">' + fmt(hh) + '</td><td></td><td class="num">' + fmt(aa - hh) + '</td>' +
      '<td class="num"><b>' + fmt(aa) + '</b></td></tr>';
  }
  bloque('INGRESO', 'Ingresos');
  bloque('COSTO', 'Costo de ventas');
  sub('UTILIDAD (PÉRDIDA) BRUTA', er.hist.bruto, er.ajust.bruto);
  bloque('GASTO', 'Gastos operativos');
  sub('UTILIDAD (PÉRDIDA) EN OPERACIONES', er.hist.operacional, er.ajust.operacional);
  bloque('FINANCIERO', '(Costo) beneficio integral de financiamiento');
  h += '<tr><td><b>Resultado Monetario del Ejercicio (REME)</b></td><td class="num suave">—</td>' +
    '<td class="num suave">—</td><td class="num">' + fmt(er.reme) + '</td>' +
    '<td class="num"><b>' + fmt(er.reme) + '</b></td></tr>';
  bloque('OTRO_INGRESO', 'Otros ingresos y egresos');
  bloque('OTRO_EGRESO', '');
  sub('UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R', er.hist.antesISLR, er.ajust.antesISLR);
  bloque('ISLR', 'Impuesto sobre la renta');
  sub('UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO', er.hist.neto, er.ajust.neto);
  bloque('RESERVA', 'Apartado reserva legal');
  sub('RESULTADO DEL EJERCICIO', er.hist.ejercicio, er.ajust.ejercicio, 'total');
  h += '</tbody></table></div>';
  return h;
}

function tablaEstratos(est){
  if (!est) return '<p class="vacio">Sin estratos.</p>';
  if (!est.total){
    return '<p class="vacio" style="padding:18px">No hay capas nuevas registradas en este ejercicio. ' +
      'Agregue altas de PPE, movimientos de patrimonio o una fecha de origen a una cuenta no monetaria.</p>';
  }
  let h = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th>Tipo</th><th style="min-width:250px">Concepto</th><th>Fecha</th><th class="num">Importe</th>' +
    '<th class="num">Factor</th><th class="num">Reexpresado</th></tr></thead><tbody>';
  function grupo(titulo, lista, tipo){
    if (!lista.length) return;
    h += '<tr class="sec"><td colspan="6">' + escapar(titulo) + '</td></tr>';
    lista.forEach(function(x){
      const detalle = x.tipo === 'PPE' && x.dep ? '<div class="det">Depreciación del año ' + fmt(x.dep) + '</div>' : '';
      h += '<tr><td>' + pill(tipo, 'neutro') + '</td><td>' + escapar(x.nombre) + detalle + '</td>' +
        '<td class="suave">' + (x.fecha ? escapar(x.fecha) : 'promedio') + '</td>' +
        '<td class="num">' + fmt(x.importe) + '</td><td class="num suave">' + factorCelda(x.factor) + '</td>' +
        '<td class="num"><b>' + fmt(x.ajustado) + '</b></td></tr>';
    });
  }
  grupo('Altas de propiedad, planta y equipo', est.ppe || [], 'PPE');
  grupo('Movimientos de patrimonio', est.pat || [], 'PAT');
  grupo('Cuentas no monetarias con origen en el año', est.cuentas || [], 'CUENTA');
  grupo('Capas a índice promedio (sin fecha individual)', est.promedio || [], 'PROM');
  h += '</tbody></table></div>';
  return h;
}

function tablaArranque(b1, c1){
  if (!b1) return '<p class="vacio">Sin arranque calculado.</p>';
  const control = new Map();
  if (c1 && c1.esf){
    (c1.esf.secciones || []).forEach(function(s){
      (s.lineas || []).forEach(function(l){ control.set(l.cuenta.id, l.modelo); });
    });
  }
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:250px">Cuenta</th><th class="num">Saldo al cierre Año 1<br><span class="suave">moneda Año 1</span></th>' +
    '<th class="num">Factor</th><th class="num">Arranque Año 2<br><span class="suave">moneda Año 2</span></th>' +
    '<th class="num">Control del modelo</th><th class="num">Diferencia</th></tr></thead><tbody>';
  let maxDif = 0;
  const tolControl = Math.max(c1 && c1.tol ? num(c1.tol) : TOLERANCIA_CUADRE,
    Math.abs(num(b1.factor)) * 0.0051);
  (b1.secciones || []).forEach(function(s){
    h += '<tr class="sec"><td colspan="6">' + escapar(s.titulo) + '</td></tr>';
    (s.lineas || []).forEach(function(l){
      const ctrl = control.has(l.cuenta.id) ? control.get(l.cuenta.id) : null;
      const dif = ctrl === null ? null : red(num(l.valor2) - num(ctrl));
      if (dif !== null) maxDif = Math.max(maxDif, Math.abs(dif));
      h += '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td>' +
        '<td class="num">' + fmt(l.valor1) + '</td><td class="num suave">' + factorCelda(l.factor) + '</td>' +
        '<td class="num"><b>' + fmt(l.valor2) + '</b></td>' +
        '<td class="num suave">' + (ctrl === null ? '—' : fmt(ctrl)) + '</td>' +
        '<td class="num ' + (dif !== null && Math.abs(dif) > tolControl ? 'neg' : '') + '">' + (dif === null ? '—' : fmt(dif)) + '</td></tr>';
    });
    h += '<tr class="subtotal"><td>Total ' + escapar(String(s.titulo).toLowerCase()) + '</td>' +
      '<td class="num">' + fmt(s.total1) + '</td><td></td><td class="num">' + fmt(s.total2) + '</td><td></td><td></td></tr>';
  });
  h += '<tr class="total"><td>TOTAL ACTIVO</td><td class="num">' + fmt(b1.totalActivo1) + '</td><td></td>' +
    '<td class="num">' + fmt(b1.totalActivo2) + '</td><td></td><td></td></tr>';
  h += '<tr class="total"><td>TOTAL PASIVO Y PATRIMONIO</td><td class="num">' + fmt(b1.totalPP1) + '</td><td></td>' +
    '<td class="num">' + fmt(b1.totalPP2) + '</td><td></td><td></td></tr>';
  h += '<tr class="subtotal"><td>Ecuación del arranque</td><td class="num">' + fmt(b1.ecuacion1) + '</td><td></td>' +
    '<td class="num">' + fmt(b1.ecuacion2) + '</td><td></td><td></td></tr>';
  h += '</tbody></table></div>';
  return h + '<div style="padding:12px 16px"><p class="ayuda">Control del modelo: columna comparativa del Año 1 calculada por la reexpresión directa. ' +
    'La diferencia máxima es ' + fmt(maxDif) + ' y debe quedar dentro del redondeo a centavos.</p></div>';
}

function tablaReme(reme, esf, etiqueta){
  if (!reme) return '<p class="vacio">Sin REME calculado.</p>';
  let h = '<div class="kpis">';
  h += kpi('Posición monetaria neta', fmt(reme.nmp, 0), etiqueta + ' · activo monetario − pasivo monetario', '');
  h += kpi('REME aplicado', fmt(reme.aplicado, 0), 'Método del saldo patrimonial', 'alerta');
  h += kpi('Estimación monetaria', fmt(reme.analitico, 0), 'Control independiente', 'oro');
  h += kpi('Diferencia de estimación', fmt(reme.diferencia, 0), 'Se revela en las notas', '');
  h += '</div>';
  h += '<div class="card"><header><h3>Posición monetaria y REME · ' + escapar(etiqueta) + '</h3></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th>Ejercicio</th><th class="num">PMN inicial</th><th class="num">PMN final</th><th class="num">Movimiento neto</th>' +
    '<th class="num">Factor de apertura</th><th class="num">Factor promedio</th><th class="num">REME por saldo</th>' +
    '<th class="num">Estimación monetaria</th><th class="num">Diferencia</th></tr></thead><tbody>' +
    '<tr><td><b>' + escapar(etiqueta) + '</b></td><td class="num">' + fmt(reme.nmpPrev) + '</td>' +
    '<td class="num">' + fmt(reme.nmp) + '</td><td class="num">' + fmt(reme.mov) + '</td>' +
    '<td class="num suave">' + factorCelda(reme.fInt) + '</td><td class="num suave">' + factorCelda(reme.fProm) + '</td>' +
    '<td class="num"><b>' + fmt(reme.aplicado) + '</b></td><td class="num suave">' + fmt(reme.analitico) + '</td>' +
    '<td class="num suave">' + fmt(reme.diferencia) + '</td></tr>' +
    '</tbody></table></div></div></div>';
  h += '<div class="card"><header><h3>Cuadre patrimonial · ' + escapar(etiqueta) + '</h3></header><div class="cuerpo">' +
    '<div class="grid2"><div><table class="tbl compacta"><tbody>' +
    '<tr><td>Activo reexpresado</td><td class="num"><b>' + fmt(esf.totalActivoAjust) + '</b></td></tr>' +
    '<tr><td>Pasivo reexpresado</td><td class="num">' + fmt(esf.totalPasivoAjust) + '</td></tr>' +
    '<tr><td>Patrimonio reexpresado (incluye REME)</td><td class="num">' + fmt(esf.totalPatrimonioAjust) + '</td></tr>' +
    '<tr class="total"><td>Ecuación activo − pasivo − patrimonio</td><td class="num">' + fmt(esf.ecuacionAjust) + '</td></tr>' +
    '</tbody></table></div><div><p class="ayuda"><b>Lectura.</b> Con activos monetarios netos la inflación genera una pérdida y el REME se resta; ' +
    'con pasivos monetarios netos genera una ganancia y se suma. El REME por saldo es el que garantiza la ecuación; ' +
    'la estimación monetaria se conserva como control y su diferencia se revela.</p>' +
    '<p class="ayuda"><b>Fórmula del control.</b> Erosión = PMN inicial × (factor de apertura − 1) + movimiento × (factor promedio − 1). ' +
    'REME estimado = −erosión, llevada a la moneda de cierre.</p></div></div></div></div>';
  return h;
}

function tablaC1ESF(c1, esf2){
  if (!c1) return '<p class="vacio">Sin comparativos.</p>';
  const mapa2 = mapaLineasESF(esf2);
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:250px">Cuenta</th><th class="num">Año 1<br><span class="suave">moneda Año 1</span></th>' +
    '<th class="num">Factor</th><th class="num">Año 1<br><span class="suave">moneda Año 2</span></th>' +
    '<th class="num">Año 2</th><th class="num">Variación</th><th class="num">Var %</th></tr></thead><tbody>';
  (c1.esf.secciones || []).forEach(function(s){
    const s2 = (esf2 && esf2.secciones ? esf2.secciones : []).filter(function(x){ return x.id === s.id; })[0];
    h += '<tr class="sec"><td colspan="7">' + escapar(s.titulo) + '</td></tr>';
    (s.lineas || []).forEach(function(l){
      const ref = mapa2.get(l.cuenta.id);
      const v2 = ref ? ref.ajust : null;
      const dif = (v2 === null) ? null : red(v2 - num(l.comparativo));
      h += '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td><td class="num">' + fmt(l.valor1) + '</td>' +
        '<td class="num suave">' + factorCelda(l.factor) + '</td><td class="num"><b>' + fmt(l.comparativo) + '</b></td>' +
        '<td class="num">' + (v2 === null ? '—' : fmt(v2)) + '</td>' +
        '<td class="num ' + (dif !== null && dif < 0 ? 'neg' : '') + '">' + (dif === null ? '—' : fmt(dif)) + '</td>' +
        '<td class="num suave">' + (dif === null || !num(l.comparativo) ? '—' : pct(dif / Math.abs(num(l.comparativo)))) + '</td></tr>';
    });
    h += '<tr class="subtotal"><td>Total ' + escapar(String(s.titulo).toLowerCase()) + '</td><td class="num">' + fmt(s.total1) + '</td>' +
      '<td></td><td class="num">' + fmt(s.comparativo) + '</td><td class="num">' + (s2 ? fmt(s2.total.ajust) : '—') + '</td><td></td><td></td></tr>';
  });
  h += '<tr class="total"><td>TOTAL ACTIVO</td><td class="num">' + fmt(c1.esf.totalActivo1) + '</td><td></td>' +
    '<td class="num">' + fmt(c1.esf.totalActivo) + '</td><td class="num">' + fmt(esf2 ? esf2.totalActivoAjust : null) + '</td><td></td><td></td></tr>';
  h += '<tr class="total"><td>TOTAL PASIVO Y PATRIMONIO</td><td class="num">' + fmt(c1.esf.totalPP1) + '</td><td></td>' +
    '<td class="num">' + fmt(c1.esf.totalPP) + '</td><td class="num">' + fmt(esf2 ? esf2.totalPPAjust : null) + '</td><td></td><td></td></tr>';
  h += '<tr class="subtotal"><td>Ecuación comparativa</td><td class="num">' + fmt(c1.esf.ecuacion1) + '</td><td></td>' +
    '<td class="num">' + fmt(c1.esf.ecuacion) + '</td><td></td><td></td><td></td></tr>';
  h += '</tbody></table></div>';
  return h;
}

function tablaC1ER(c1, er2){
  if (!c1) return '<p class="vacio">Sin comparativos.</p>';
  const mapa2 = new Map();
  (er2.lineas || []).forEach(function(l){ mapa2.set(l.cuenta.id, l); });
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:260px">Concepto</th><th class="num">Año 1<br><span class="suave">moneda Año 1</span></th>' +
    '<th class="num">Factor</th><th class="num">Año 1<br><span class="suave">moneda Año 2</span></th>' +
    '<th class="num">Año 2</th><th class="num">Variación</th><th class="num">Var %</th></tr></thead><tbody>';
  function fila(l){
    const ref = mapa2.get(l.cuenta.id);
    const v2 = ref ? red(ref.signo * ref.ajust) : null;
    const dif = (v2 === null) ? null : red(v2 - num(l.comparativo));
    return '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td><td class="num">' + fmt(l.importe1) + '</td>' +
      '<td class="num suave">' + factorCelda(l.factor) + '</td><td class="num"><b>' + fmt(l.comparativo) + '</b></td>' +
      '<td class="num">' + (v2 === null ? '—' : fmt(v2)) + '</td>' +
      '<td class="num ' + (dif !== null && dif < 0 ? 'neg' : '') + '">' + (dif === null ? '—' : fmt(dif)) + '</td>' +
      '<td class="num suave">' + (dif === null || !num(l.comparativo) ? '—' : pct(dif / Math.abs(num(l.comparativo)))) + '</td></tr>';
  }
  function bloque(rol, titulo){
    const ls = (c1.er.lineas || []).filter(function(l){ return l.rol === rol; });
    if (!ls.length) return;
    h += '<tr class="sec"><td colspan="7">' + escapar(titulo) + '</td></tr>';
    ls.forEach(function(l){ h += fila(l); });
  }
  function subTitulo(clave, titulo, clase){
    const s = (c1.er.subtotales || []).filter(function(x){ return x.clave === clave; })[0];
    if (!s) return;
    const v2 = er2.ajust[clave];
    const dif = red(num(v2) - num(s.comparativo));
    h += '<tr class="' + (clase || 'subtotal') + '"><td>' + escapar(titulo) + '</td>' +
      '<td class="num">' + fmt(s.valor1) + '</td><td></td><td class="num">' + fmt(s.comparativo) + '</td>' +
      '<td class="num">' + fmt(v2) + '</td><td class="num">' + fmt(dif) + '</td>' +
      '<td class="num suave">' + (!num(s.comparativo) ? '—' : pct(dif / Math.abs(num(s.comparativo)))) + '</td></tr>';
  }
  bloque('INGRESO', 'Ingresos');
  bloque('COSTO', 'Costo de ventas');
  subTitulo('bruto', 'UTILIDAD (PÉRDIDA) BRUTA');
  bloque('GASTO', 'Gastos operativos');
  subTitulo('operacional', 'UTILIDAD (PÉRDIDA) EN OPERACIONES');
  bloque('FINANCIERO', '(Costo) beneficio integral de financiamiento');
  const reme2 = num(er2.reme);
  const remeDif = red(reme2 - num(c1.er.reme.comparativo));
  h += '<tr><td><b>Resultado Monetario del Ejercicio (REME)</b></td><td class="num">' + fmt(c1.er.reme.valor1) + '</td>' +
    '<td class="num suave">' + factorCelda(c1.er.factor) + '</td><td class="num"><b>' + fmt(c1.er.reme.comparativo) + '</b></td>' +
    '<td class="num">' + fmt(reme2) + '</td><td class="num">' + fmt(remeDif) + '</td>' +
    '<td class="num suave">' + (!num(c1.er.reme.comparativo) ? '—' : pct(remeDif / Math.abs(num(c1.er.reme.comparativo)))) + '</td></tr>';
  bloque('OTRO_INGRESO', 'Otros ingresos y egresos');
  bloque('OTRO_EGRESO', '');
  subTitulo('antesISLR', 'UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R');
  bloque('ISLR', 'Impuesto sobre la renta');
  subTitulo('neto', 'UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO');
  bloque('RESERVA', 'Apartado reserva legal');
  subTitulo('ejercicio', 'RESULTADO DEL EJERCICIO', 'total');
  h += '</tbody></table></div>';
  return h;
}

function tablaCorrESF(c){
  if (!c || !c.esf) return '<p class="vacio">Sin correlación.</p>';
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:250px">Cuenta</th><th class="num">Año 1</th><th class="num">Año 2</th>' +
    '<th class="num">Variación</th><th class="num">Var %</th></tr></thead><tbody>';
  (c.esf.secciones || []).forEach(function(s){
    h += '<tr class="sec"><td colspan="5">' + escapar(s.titulo) + '</td></tr>';
    (s.lineas || []).forEach(function(l){
      h += '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td><td class="num">' + fmt(l.valor1) + '</td>' +
        '<td class="num">' + fmt(l.valor2) + '</td>' +
        '<td class="num ' + (l.variacion < 0 ? 'neg' : '') + '">' + (l.variacion === null ? '—' : fmt(l.variacion)) + '</td>' +
        '<td class="num suave">' + (l.pct === null ? '—' : pct(l.pct)) + '</td></tr>';
    });
    h += '<tr class="subtotal"><td>Total ' + escapar(String(s.titulo).toLowerCase()) + '</td>' +
      '<td class="num">' + fmt(s.total1) + '</td><td class="num">' + fmt(s.total2) + '</td>' +
      '<td class="num">' + (s.variacion === null ? '—' : fmt(s.variacion)) + '</td>' +
      '<td class="num suave">' + (s.pct === null ? '—' : pct(s.pct)) + '</td></tr>';
  });
  h += '<tr class="total"><td>TOTAL ACTIVO</td><td class="num">' + fmt(c.esf.totalActivo1) + '</td>' +
    '<td class="num">' + fmt(c.esf.totalActivo2) + '</td><td class="num">' + fmt(c.esf.totalActivo2 - c.esf.totalActivo1) + '</td>' +
    '<td class="num suave">' + (!num(c.esf.totalActivo1) ? '—' : pct((c.esf.totalActivo2 - c.esf.totalActivo1) / Math.abs(c.esf.totalActivo1))) + '</td></tr>';
  h += '<tr class="total"><td>TOTAL PASIVO Y PATRIMONIO</td><td class="num">' + fmt(c.esf.totalPP1) + '</td>' +
    '<td class="num">' + fmt(c.esf.totalPP2) + '</td><td class="num">' + fmt(c.esf.totalPP2 - c.esf.totalPP1) + '</td>' +
    '<td class="num suave">' + (!num(c.esf.totalPP1) ? '—' : pct((c.esf.totalPP2 - c.esf.totalPP1) / Math.abs(c.esf.totalPP1))) + '</td></tr>';
  h += '</tbody></table></div>';
  return h;
}

function tablaCorrER(c){
  if (!c || !c.eri) return '<p class="vacio">Sin correlación.</p>';
  let h = '<div class="envoltura-tabla"><table class="tbl"><thead><tr>' +
    '<th style="min-width:260px">Concepto</th><th class="num">Año 1</th><th class="num">Año 2</th>' +
    '<th class="num">Variación</th><th class="num">Var %</th></tr></thead><tbody>';
  function fila(l){
    return '<tr><td>' + etiquetaCuenta(l.cuenta) + '</td><td class="num">' + fmt(l.valor1) + '</td>' +
      '<td class="num">' + fmt(l.valor2) + '</td>' +
      '<td class="num ' + (l.variacion < 0 ? 'neg' : '') + '">' + (l.variacion === null ? '—' : fmt(l.variacion)) + '</td>' +
      '<td class="num suave">' + (l.pct === null ? '—' : pct(l.pct)) + '</td></tr>';
  }
  function bloque(rol, titulo){
    const ls = (c.eri.lineas || []).filter(function(l){ return l.rol === rol; });
    if (!ls.length) return;
    h += '<tr class="sec"><td colspan="5">' + escapar(titulo) + '</td></tr>';
    ls.forEach(function(l){ h += fila(l); });
  }
  function sub(clave, titulo, clase){
    const s = (c.eri.subtotales || []).filter(function(x){ return x.clave === clave; })[0];
    if (!s) return;
    const v2 = c.eri.subtotales2 ? c.eri.subtotales2[clave] : 0;
    const dif = red(num(v2) - num(s.comparativo));
    h += '<tr class="' + (clase || 'subtotal') + '"><td>' + escapar(titulo) + '</td>' +
      '<td class="num">' + fmt(s.comparativo) + '</td><td class="num">' + fmt(v2) + '</td>' +
      '<td class="num">' + fmt(dif) + '</td><td class="num suave">' + (!num(s.comparativo) ? '—' : pct(dif / Math.abs(num(s.comparativo)))) + '</td></tr>';
  }
  bloque('INGRESO', 'Ingresos');
  bloque('COSTO', 'Costo de ventas');
  sub('bruto', 'UTILIDAD (PÉRDIDA) BRUTA');
  bloque('GASTO', 'Gastos operativos');
  sub('operacional', 'UTILIDAD (PÉRDIDA) EN OPERACIONES');
  bloque('FINANCIERO', '(Costo) beneficio integral de financiamiento');
  const reme1 = c.eri.reme ? num(c.eri.reme.comparativo) : 0;
  const reme2 = num(c.eri.reme2);
  h += '<tr><td><b>Resultado Monetario del Ejercicio (REME)</b></td><td class="num">' + fmt(reme1) + '</td>' +
    '<td class="num">' + fmt(reme2) + '</td><td class="num">' + fmt(reme2 - reme1) + '</td>' +
    '<td class="num suave">' + (!reme1 ? '—' : pct((reme2 - reme1) / Math.abs(reme1))) + '</td></tr>';
  bloque('OTRO_INGRESO', 'Otros ingresos y egresos');
  bloque('OTRO_EGRESO', '');
  sub('antesISLR', 'UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R');
  bloque('ISLR', 'Impuesto sobre la renta');
  sub('neto', 'UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO');
  bloque('RESERVA', 'Apartado reserva legal');
  sub('ejercicio', 'RESULTADO DEL EJERCICIO', 'total');
  h += '</tbody></table></div>';
  return h;
}

function tablaCorrEMP(c){
  if (!c || !c.emp || !c.emp.total) return '<p class="vacio">Sin movimiento de patrimonio.</p>';
  let h = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th style="min-width:220px">Concepto</th><th class="num">Saldo al cierre Año 1</th><th class="num">Aportes</th>' +
    '<th class="num">Apropiaciones</th><th class="num">Otras variaciones</th><th class="num">Resultado del Año 2</th>' +
    '<th class="num">Saldo al cierre Año 2</th></tr></thead><tbody>';
  (c.emp.filas || []).forEach(function(f){
    const total = f.concepto === 'Total patrimonio';
    h += '<tr class="' + (total ? 'total' : '') + '"><td>' + escapar(f.concepto) + '</td>' +
      '<td class="num">' + fmt(f.saldo1) + '</td><td class="num">' + fmt(f.aportes) + '</td>' +
      '<td class="num">' + fmt(f.otros >= 0 ? f.otros : 0) + '</td>' +
      '<td class="num">' + fmt(f.otros < 0 ? f.otros : 0) + '</td>' +
      '<td class="num">' + fmt(f.resultado) + '</td><td class="num"><b>' + fmt(f.final) + '</b></td></tr>';
  });
  h += '</tbody></table></div>';
  h += '<div class="cuerpo"><p class="ayuda">El saldo al cierre del Año 1 es el patrimonio comparativo multiplicado por el factor interanual. ' +
    'Debe coincidir con el saldo inicial del Año 2; la diferencia máxima es ' + fmt(c.emp.maxDif) + '.</p></div>';
  return h;
}

function tablaCorrEFE(c){
  if (!c || !c.efe) return '<p class="vacio">Sin flujo de efectivo.</p>';
  const a1 = c.efe.anio1, a2 = c.efe.anio2;
  function fila(txt, v1, v2, clase){
    const d = red(num(v2) - num(v1));
    return '<tr class="' + (clase || '') + '"><td>' + escapar(txt) + '</td><td class="num">' + fmt(v1) + '</td>' +
      '<td class="num">' + fmt(v2) + '</td><td class="num ' + (d < 0 ? 'neg' : '') + '">' + fmt(d) + '</td></tr>';
  }
  function buscar(lista, id){
    return (lista || []).filter(function(l){ return l.cuenta.id === id; })[0] || null;
  }
  let h = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th style="min-width:280px">Concepto</th><th class="num">Año 1 comparativo</th>' +
    '<th class="num">Año 2</th><th class="num">Variación</th></tr></thead><tbody>';
  h += '<tr class="sec"><td colspan="4">ACTIVIDADES DE OPERACIÓN</td></tr>';
  h += fila('Utilidad neta del ejercicio', a1 ? a1.utilidadNeta : 0, a2 ? a2.utilidadNeta : 0);
  h += fila('Depreciación', a1 ? a1.depreciacion : 0, a2 ? a2.depreciacion : 0);
  h += fila('Apartado para reserva legal', a1 ? a1.reserva : 0, a2 ? a2.reserva : 0);
  const idsOp = [];
  [a1, a2].forEach(function(b){
    if (!b) return;
    (b.operacionActivos || []).concat(b.operacionPasivos || []).forEach(function(l){
      if (idsOp.indexOf(l.cuenta.id) < 0) idsOp.push(l.cuenta.id);
    });
  });
  idsOp.forEach(function(id){
    const l1 = a1 ? (buscar(a1.operacionActivos, id) || buscar(a1.operacionPasivos, id)) : null;
    const l2 = a2 ? (buscar(a2.operacionActivos, id) || buscar(a2.operacionPasivos, id)) : null;
    const cuenta = (l1 && l1.cuenta) || (l2 && l2.cuenta);
    if (!cuenta) return;
    h += fila('Aumento o disminución ' + cuenta.nombre, l1 ? l1.monto : 0, l2 ? l2.monto : 0);
  });
  h += fila('Efectivo neto de actividades de operación', a1 ? a1.operacion : 0, a2 ? a2.operacion : 0, 'subtotal');
  h += '<tr class="sec"><td colspan="4">ACTIVIDADES DE INVERSIÓN</td></tr>';
  h += fila('Aumento de propiedad, planta y equipo', a1 ? -a1.adquisiciones : 0, a2 ? -a2.adquisiciones : 0);
  const idsInv = [];
  [a1, a2].forEach(function(b){
    if (!b) return;
    (b.inversionLineas || []).forEach(function(l){ if (idsInv.indexOf(l.cuenta.id) < 0) idsInv.push(l.cuenta.id); });
  });
  idsInv.forEach(function(id){
    const l1 = a1 ? buscar(a1.inversionLineas, id) : null;
    const l2 = a2 ? buscar(a2.inversionLineas, id) : null;
    const cuenta = (l1 && l1.cuenta) || (l2 && l2.cuenta);
    if (!cuenta) return;
    h += fila('Aumento o disminución ' + cuenta.nombre, l1 ? l1.monto : 0, l2 ? l2.monto : 0);
  });
  h += fila('Efectivo neto de actividades de inversión', a1 ? a1.inversion : 0, a2 ? a2.inversion : 0, 'subtotal');
  h += '<tr class="sec"><td colspan="4">ACTIVIDADES DE FINANCIACIÓN</td></tr>';
  const idsFin = [];
  [a1, a2].forEach(function(b){
    if (!b) return;
    (b.financiacionLineas || []).forEach(function(l){ if (idsFin.indexOf(l.cuenta.id) < 0) idsFin.push(l.cuenta.id); });
  });
  idsFin.forEach(function(id){
    const l1 = a1 ? buscar(a1.financiacionLineas, id) : null;
    const l2 = a2 ? buscar(a2.financiacionLineas, id) : null;
    const cuenta = (l1 && l1.cuenta) || (l2 && l2.cuenta);
    if (!cuenta) return;
    h += fila('Aumento (disminución) ' + cuenta.nombre, l1 ? l1.monto : 0, l2 ? l2.monto : 0);
  });
  if ((a1 && a1.capital) || (a2 && a2.capital)) h += fila('Aportes de capital', a1 ? a1.capital : 0, a2 ? a2.capital : 0);
  if ((a1 && a1.dividendos) || (a2 && a2.dividendos)) h += fila('Dividendos pagados', a1 ? -a1.dividendos : 0, a2 ? -a2.dividendos : 0);
  if ((a1 && a1.conciliacion) || (a2 && a2.conciliacion)) h += fila('Otras variaciones del patrimonio', a1 ? a1.conciliacion : 0, a2 ? a2.conciliacion : 0);
  h += fila('Efectivo neto de actividades de financiación', a1 ? a1.financiacion : 0, a2 ? a2.financiacion : 0, 'subtotal');
  h += fila('AUMENTO (DISMINUCIÓN) NETO DEL EFECTIVO', a1 ? a1.cambioNeto : 0, a2 ? a2.cambioNeto : 0, 'subtotal');
  h += fila('Efectivo al inicio del año', a1 ? a1.saldoInicial : 0, a2 ? a2.saldoInicial : 0);
  h += fila('Efectivo al final del año', a1 ? a1.saldoFinal : 0, a2 ? a2.saldoFinal : 0, 'total');
  h += fila('Control de cuadre (calculado − efectivo real)', a1 ? a1.diferencia : 0, a2 ? a2.diferencia : 0);
  h += '</tbody></table></div>';
  return h;
}
