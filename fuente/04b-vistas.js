/* ================================================================ VISTAS II
   Fichas, ajuste, estados, alertas, notas y datos.
   ========================================================================== */

const ETIQUETA_TIPO = {
  CAPITAL:'Capital', RESERVA:'Reserva legal', SUPERAVIT:'Otras reservas / superávit',
  DIVIDENDO:'Dividendos', CONCILIACION:'Conciliación de resultados', OTRO:'Otros patrimonios'
};

function fichaRemHTML(m, anios){
  let h = '';
  h += '<div class="card"><header><h3>Ficha del Resultado Monetario del Ejercicio (REME)</h3><div class="der">' +
    pill('Calculado', 'info') + '</div></header><div class="cuerpo">' +
    '<p class="ayuda">El <b>Resultado Monetario del Ejercicio (REME)</b> se calcula automáticamente por el método del saldo patrimonial. ' +
    'No es un dato de entrada: la ficha muestra el resultado antes de REME, el REME, el resultado neto, el resultado después de la reserva legal, ' +
    'la posición monetaria neta y la estimación de control. Si cambia el método en <b>Entidad y período</b>, la ficha se recalcula.</p></div>' +
    '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th>Ejercicio</th><th class="num">Resultado antes de REME</th><th class="num">Resultado Monetario del Ejercicio (REME)</th>' +
    '<th class="num">Resultado neto</th><th class="num">Resultado después de reserva</th>' +
    '<th class="num">PMN inicial</th><th class="num">PMN final</th><th class="num">Estimación monetaria</th><th class="num">Diferencia</th>' +
    '</tr></thead><tbody>';
  anios.forEach(function(y){
    const erY = m.er.porAnio[y];
    const r = m.reme.porAnio[y];
    h += '<tr><td><b>' + y + '</b></td>' +
      '<td class="num">' + fmt(erY.ajust.sinReme) + '</td>' +
      '<td class="num"><b>' + fmt(erY.reme) + '</b></td>' +
      '<td class="num">' + fmt(erY.ajust.neto) + '</td>' +
      '<td class="num">' + fmt(erY.ajust.ejercicio) + '</td>' +
      '<td class="num">' + fmt(r.nmpPrev) + '</td>' +
      '<td class="num">' + fmt(r.nmp) + '</td>' +
      '<td class="num">' + fmt(r.analitico) + '</td>' +
      '<td class="num">' + fmt(r.diferencia) + '</td></tr>';
  });
  h += '</tbody></table></div></div></div>';
  return h;
}

function vistaFichas(estado, m){
  const anios = estado.anios;
  const act = anios[anios.length - 1];
  let h = '';

  h += '<div class="kpis">';
  h += kpi('Activos en fichas', String(estado.ppe.length), 'Costo histórico ' + fmt(m.ppe.porAnio[act] ? m.ppe.porAnio[act].costo : 0), '');
  h += kpi('PPE neto al cierre', fmt(m.ppe.porAnio[act] ? m.ppe.porAnio[act].neto : 0), 'Reexpresado ' + fmt(m.ppe.porAnio[act] ? m.ppe.porAnio[act].netoAjust : 0), 'oro');
  h += kpi('Depreciación del ejercicio', fmt(m.ppe.porAnio[act] ? m.ppe.porAnio[act].depEjercicio : 0), 'Reexpresada ' + fmt(m.ppe.porAnio[act] ? m.ppe.porAnio[act].depAjustEjercicio : 0), '');
  h += kpi('Movimientos de patrimonio', String(estado.patrimonio.length), 'Capital ' + fmt(m.patrimonio.tipos.CAPITAL.porAnio[act].hist), '');
  h += kpi('Resultado Monetario del Ejercicio (REME)', fmt(m.resumen.reme, 0), 'Acumulado ' + fmt(m.resumen.remeAcumulado, 0), 'alerta');
  h += '</div>';
  h += fichaRemHTML(m, anios);
  h += fichaCalculoREME(m, anios);

  h += '<div class="card"><header><h3>Fichas de propiedad, planta y equipo</h3><div class="der">' +
    '<button class="btn mini" data-accion="ppe-add">+ Agregar activo</button></div></header>' +
    '<div class="cuerpo" style="padding-bottom:0"><p class="ayuda">Cada activo lleva su fecha de adquisición y la depreciación de cada ejercicio. ' +
    'El sistema acumula la depreciación, verifica que no supere el costo y calcula el factor de origen del activo.</p></div>';
  h += '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th style="min-width:250px">Activo</th><th>Categoría</th><th>Adquisición</th><th class="num">Costo</th>';
  anios.forEach(function(y){ h += '<th class="num">Dep. ' + y + '</th>'; });
  h += '<th class="num">Dep. acum.</th><th class="num">Neto</th><th class="num">Factor</th><th class="num">Neto reexp.</th><th></th></tr></thead><tbody>';
  if (!estado.ppe.length){
    h += '<tr><td colspan="' + (6 + anios.length) + '" class="vacio">Sin activos. Agregue el primero para que el sistema calcule la PPE.</td></tr>';
  }
  estado.ppe.forEach(function(a){
    const reg = m.ppe.activos.filter(function(x){ return x.id === a.id; })[0];
    h += '<tr>';
    h += '<td>' + inpTexto('ppe-nom-' + a.id, a.nombre, '', 'texto', 'data-accion="ppe-campo" data-id="' + a.id + '" data-prop="nombre"') + '</td>';
    h += '<td><select class="inp" data-accion="ppe-campo" data-id="' + a.id + '" data-prop="categoria" data-k="ppe-cat-' + a.id + '">' +
      ['EDIFICACIONES', 'MAQUINARIAS', 'MOBILIARIO', 'TERRENOS', 'OTROS'].map(function(c){
        return '<option value="' + c + '"' + (a.categoria === c ? ' selected' : '') + '>' + c.charAt(0) + c.slice(1).toLowerCase() + '</option>';
      }).join('') + '</select></td>';
    h += '<td>' + inpFecha('ppe-fec-' + a.id, a.fecha, '', 'date').replace('data-campo="fecha" data-ruta=""', 'data-accion="ppe-campo" data-id="' + a.id + '" data-prop="fecha"') + '</td>';
    h += '<td class="num">' + inpNumero('ppe-cos-' + a.id, a.costo, 'ppe-campo', 'data-id="' + a.id + '" data-prop="costo"', 2) + '</td>';
    anios.forEach(function(y){
      h += '<td class="num">' + inpNumero('ppe-dep-' + a.id + '-' + y, num(a.deps[y]), 'ppe-dep', 'data-id="' + a.id + '" data-anio="' + y + '"', 2) + '</td>';
    });
    const acum = reg ? reg.depAcumPorAnio[act] : 0;
    const neto = reg ? reg.netoPorAnio[act] : 0;
    const naj = reg ? reg.netoAjustPorAnio[act] : 0;
    h += '<td class="num">' + fmt(acum) + '</td><td class="num">' + fmt(neto) + '</td>' +
      '<td class="num">' + (reg && reg.factor ? factorTxt(reg.factor) : '—') + '</td>' +
      '<td class="num"><b>' + fmt(naj) + '</b></td>' +
      '<td class="num"><button class="btn mini peligro" data-accion="ppe-del" data-id="' + a.id + '" title="Eliminar activo">×</button></td>';
    h += '</tr>';
  });
  const p = m.ppe.porAnio[act] || {costo:0, dep:0, neto:0, netoAjust:0};
  h += '<tr class="total"><td colspan="3">Total</td><td class="num">' + fmt(p.costo) + '</td>';
  anios.forEach(function(){ h += '<td></td>'; });
  h += '<td class="num">' + fmt(p.dep) + '</td><td class="num">' + fmt(p.neto) + '</td><td></td><td class="num">' + fmt(p.netoAjust) + '</td><td></td></tr>';
  h += '</tbody></table></div></div></div>';

  h += '<div class="card"><header><h3>Fichas de patrimonio</h3><div class="der">' +
    '<button class="btn mini" data-accion="pat-add">+ Agregar movimiento</button></div></header>' +
    '<div class="cuerpo" style="padding-bottom:0"><p class="ayuda">Cada aumento de capital, apartado de reserva, dividendo o superávit se documenta por separado con su fecha. ' +
    'La reserva legal se acumula aquí y debe coincidir con el apartado del estado de resultados.</p></div>';
  h += '<div class="cuerpo sin"><div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th>Tipo</th><th style="min-width:260px">Concepto</th><th>Fecha</th><th class="num">Monto</th><th class="num">Factor</th><th class="num">Reexpresado</th><th></th></tr></thead><tbody>';
  if (!estado.patrimonio.length){
    h += '<tr><td colspan="7" class="vacio">Sin movimientos de patrimonio.</td></tr>';
  }
  estado.patrimonio.forEach(function(mv){
    const reg = m.patrimonio.movimientos.filter(function(x){ return x.id === mv.id; })[0];
    h += '<tr><td><select class="inp" data-accion="pat-campo" data-id="' + mv.id + '" data-prop="tipo" data-k="pat-tip-' + mv.id + '">' +
      TIPOS_PAT.map(function(t){ return '<option value="' + t + '"' + (mv.tipo === t ? ' selected' : '') + '>' + ETIQUETA_TIPO[t] + '</option>'; }).join('') +
      '</select></td>';
    h += '<td>' + inpTexto('pat-con-' + mv.id, mv.concepto, '', 'texto', 'data-accion="pat-campo" data-id="' + mv.id + '" data-prop="concepto"') + '</td>';
    h += '<td>' + inpFecha('pat-fec-' + mv.id, mv.fecha, '', 'date').replace('data-campo="fecha" data-ruta=""', 'data-accion="pat-campo" data-id="' + mv.id + '" data-prop="fecha"') + '</td>';
    h += '<td class="num">' + inpNumero('pat-mon-' + mv.id, mv.monto, 'pat-campo', 'data-id="' + mv.id + '" data-prop="monto"', 2) + '</td>';
    h += '<td class="num">' + (reg && reg.factor ? factorTxt(reg.factor) : '—') + '</td>';
    h += '<td class="num"><b>' + fmt(reg ? reg.ajustado : 0) + '</b></td>';
    h += '<td class="num"><button class="btn mini peligro" data-accion="pat-del" data-id="' + mv.id + '" title="Eliminar">×</button></td></tr>';
  });
  h += '</tbody></table></div></div></div>';

  h += '<div class="nota">Las fichas son la fuente de verdad de la propiedad, planta y equipo y del patrimonio. ' +
    'Los saldos del plan de cuentas para esas partidas se calculan a partir de ellas; si declara un saldo distinto, el sistema emite una alerta de control. ' +
    'La ficha del REME es calculada y se alimenta del estado de resultados y del patrimonio.</div>';
  return h;
}

/* ------------------------------------------------------------------ AJUSTE */

function vistaAjuste(estado, m){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const comp = anios.length > 1 ? anios[anios.length - 2] : null;
  const r = m.resumen;
  let h = '';

  h += '<div class="kpis">';
  h += kpi('Inflación acumulada', pct(m.inflacionAcumulada), 'Índice ' + fmt(m.indiceCierre, 2), '');
  h += kpi('Ajuste del activo', fmt(r.ajusteActivo, 0), 'Activo reexpresado ' + fmt(r.totalActivoAjust, 0), 'oro');
  h += kpi('REME del ejercicio', fmt(r.reme, 0), 'Acumulado ' + fmt(r.remeAcumulado, 0), 'alerta');
  h += kpi('Resultado reexpresado', fmt(r.resultadoAjust, 0), 'Histórico ' + fmt(r.resultadoHist, 0), '');
  h += '</div>';

  h += '<div class="nota oro" style="margin-bottom:16px"><b>Vista analítica.</b> Este detalle muestra los cálculos del modelo. ' +
    'Para trabajar por fases (A1, A2, A3, B1, B2, B3 y C1) use el <b>Flujo de reexpresión</b>. ' +
    '<button class="btn mini" data-accion="tab" data-tab="flujo" style="margin-left:8px">Abrir el flujo</button></div>';

  if (!m.ok){
    h += '<div class="nota rojo">Hay ' + r.errores + ' error(es) que impiden emitir los estados. Revise la pestaña <b>Alertas</b> antes de continuar.</div>';
  }

  // Factores
  h += '<div class="card"><header><h3>Factores de reexpresión</h3><div class="der">' +
    pill('Presentación ' + fechaCorta(m.cierre), 'neutro') + '</div></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th>Ejercicio</th><th class="num">Índice de cierre</th><th class="num">Índice promedio</th>' +
    '<th class="num">Cierre / promedio del año</th><th class="num">Interanual a presentación</th><th class="num">Factor acumulado de resultados</th><th class="num">Inflación del año</th></tr></thead><tbody>';
  anios.forEach(function(y){
    const ci = indiceDe(m.mapa, finDeAnio(y));
    const pr = promedioDeAnio(m.mapa, y);
    h += '<tr><td><b>' + y + '</b>' + (y === act ? ' ' + pill('presentación', 'ok') : '') + '</td>' +
      '<td class="num">' + (ci === null ? '—' : fmt(ci, 4)) + '</td>' +
      '<td class="num">' + (pr === null ? '—' : fmt(pr, 4)) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.propio[y]) + '</td>' +
      '<td class="num">' + factorTxt(m.factores.int[y]) + '</td>' +
      '<td class="num"><b>' + factorTxt(m.factores.prom[y]) + '</b></td>' +
      '<td class="num">' + (m.factores.infl[y] === null ? '—' : pct(m.factores.infl[y])) + '</td></tr>';
  });
  h += '</tbody></table></div>' +
    '<div class="cuerpo"><p class="ayuda"><b>Factor acumulado de resultados</b> = índice de presentación ÷ índice promedio del ejercicio. ' +
    'Es igual al producto del factor interanual (presentación ÷ cierre del ejercicio) por el factor cierre/promedio propio del año.</p></div></div></div>';

  // ESF
  h += '<div class="card"><header><h3>Estado de situación financiera reexpresado</h3><div class="der">' +
    pill(estado.empresa.moneda + ' de ' + fechaCorta(m.cierre), 'info') + '</div></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl"><thead><tr><th style="min-width:250px">Cuenta</th>' +
    '<th class="num">Histórico ' + act + '</th><th class="num">Factor</th><th class="num">Ajuste</th><th class="num">Reexpresado ' + act + '</th>' +
    (comp ? '<th class="num">Reexpresado ' + comp + '</th>' : '') + '</tr></thead><tbody>';

  const esfAct = m.esf.porAnio[act];
  const esfComp = comp ? m.esf.porAnio[comp] : null;
  function lineaComp(id){
    if (!esfComp) return null;
    let out = null;
    esfComp.secciones.forEach(function(s){ s.lineas.forEach(function(l){ if (l.cuenta.id === id) out = l; }); });
    return out;
  }
  esfAct.secciones.forEach(function(s){
    const sComp = esfComp ? esfComp.secciones.filter(function(x){ return x.id === s.id; })[0] : null;
    h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">' + escapar(s.titulo) + '</td></tr>';
    s.lineas.forEach(function(l){
      const lc = lineaComp(l.cuenta.id);
      h += '<tr><td>' + escapar(l.cuenta.codigo + ' · ' + l.cuenta.nombre) +
        (l.cuenta.derivada ? ' <span class="calc">calculado</span>' : '') + '</td>' +
        '<td class="num">' + fmt(l.hist) + '</td>' +
        '<td class="num suave">' + (l.factor === null || l.factor === undefined ? '—' : factorTxt(l.factor)) + '</td>' +
        '<td class="num ' + (l.ajust - l.hist < 0 ? 'neg' : '') + '">' + fmt(l.ajust - l.hist) + '</td>' +
        '<td class="num"><b>' + fmt(l.ajust) + '</b></td>' +
        (comp ? '<td class="num suave">' + (lc ? fmt(lc.ajust) : '—') + '</td>' : '') + '</tr>';
    });
    h += '<tr class="subtotal"><td>Total ' + escapar(s.titulo.toLowerCase()) + '</td>' +
      '<td class="num">' + fmt(s.total.hist) + '</td><td></td>' +
      '<td class="num">' + fmt(s.total.ajust - s.total.hist) + '</td>' +
      '<td class="num">' + fmt(s.total.ajust) + '</td>' +
      (comp ? '<td class="num">' + (sComp ? fmt(sComp.total.ajust) : '—') + '</td>' : '') + '</tr>';
  });
  h += '<tr class="total"><td>TOTAL ACTIVO</td><td class="num">' + fmt(esfAct.totalActivoHist) + '</td><td></td>' +
    '<td class="num">' + fmt(esfAct.totalActivoAjust - esfAct.totalActivoHist) + '</td><td class="num">' + fmt(esfAct.totalActivoAjust) + '</td>' +
    (comp ? '<td class="num">' + fmt(esfComp.totalActivoAjust) + '</td>' : '') + '</tr>';
  h += '<tr class="total"><td>TOTAL PASIVO Y PATRIMONIO</td><td class="num">' + fmt(esfAct.totalPPHist) + '</td><td></td>' +
    '<td class="num">' + fmt(esfAct.totalPPAjust - esfAct.totalPPHist) + '</td><td class="num">' + fmt(esfAct.totalPPAjust) + '</td>' +
    (comp ? '<td class="num">' + fmt(esfComp.totalPPAjust) + '</td>' : '') + '</tr>';
  h += '<tr class="subtotal"><td>Ecuación patrimonial (activo − pasivo − patrimonio)</td><td class="num">' + fmt(esfAct.ecuacionHist) + '</td><td></td><td></td>' +
    '<td class="num">' + fmt(esfAct.ecuacionAjust) + '</td>' + (comp ? '<td class="num">' + fmt(esfComp.ecuacionAjust) + '</td>' : '') + '</tr>';
  h += '</tbody></table></div></div></div>';

  // ER
  const er = m.er.porAnio[act];
  const erComp = comp ? m.er.porAnio[comp] : null;
  function lineasRol(rol){ return er.lineas.filter(function(l){ return l.rol === rol; }); }
  function filaER(l, extraClase){
    const lc = erComp ? erComp.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    return '<tr class="' + (extraClase || '') + '"><td>' + escapar(l.cuenta.codigo + ' · ' + l.cuenta.nombre) +
      (l.cuenta.derivada ? ' <span class="calc">calculado</span>' : '') + '</td>' +
      '<td class="num">' + fmt(l.signo * l.hist) + '</td>' +
      '<td class="num suave">' + (l.factor === null || l.factor === undefined ? '—' : factorTxt(l.factor)) + '</td>' +
      '<td class="num">' + fmt(l.signo * (l.ajust - l.hist)) + '</td>' +
      '<td class="num"><b>' + fmt(l.signo * l.ajust) + '</b></td>' +
      (comp ? '<td class="num suave">' + (lc ? fmt(lc.signo * lc.ajust) : '—') + '</td>' : '') + '</tr>';
  }
  function filaSub(etiqueta, hh, aa, compA, clase){
    return '<tr class="' + (clase || 'subtotal') + '"><td>' + escapar(etiqueta) + '</td>' +
      '<td class="num">' + fmt(hh) + '</td><td></td><td class="num">' + fmt(aa - hh) + '</td><td class="num">' + fmt(aa) + '</td>' +
      (comp ? '<td class="num">' + fmt(compA || 0) + '</td>' : '') + '</tr>';
  }
  h += '<div class="card"><header><h3>Estado de resultados reexpresado</h3><div class="der">' +
    pill('Ejercicio terminado el ' + fechaCorta(m.cierre), 'info') + '</div></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl"><thead><tr><th style="min-width:250px">Concepto</th>' +
    '<th class="num">Histórico ' + act + '</th><th class="num">Factor</th><th class="num">Ajuste</th><th class="num">Reexpresado ' + act + '</th>' +
    (comp ? '<th class="num">Reexpresado ' + comp + '</th>' : '') + '</tr></thead><tbody>';

  h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">Ingresos</td></tr>';
  lineasRol('INGRESO').forEach(function(l){ h += filaER(l); });
  h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">Costo de ventas</td></tr>';
  lineasRol('COSTO').forEach(function(l){ h += filaER(l); });
  h += filaSub('UTILIDAD (PÉRDIDA) BRUTA', er.hist.bruto, er.ajust.bruto, erComp ? erComp.ajust.bruto : 0, 'subtotal');
  h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">Gastos operativos</td></tr>';
  lineasRol('GASTO').forEach(function(l){ h += filaER(l); });
  h += filaSub('UTILIDAD (PÉRDIDA) EN OPERACIONES', er.hist.operacional, er.ajust.operacional, erComp ? erComp.ajust.operacional : 0, 'subtotal');
  h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">(Costo) beneficio integral de financiamiento</td></tr>';
  lineasRol('FINANCIERO').forEach(function(l){ h += filaER(l); });
  h += '<tr><td><b>Resultado Monetario del Ejercicio (REME)</b></td><td class="num suave">—</td><td class="num suave">—</td>' +
    '<td class="num">' + fmt(er.reme) + '</td><td class="num"><b>' + fmt(er.reme) + '</b></td>' +
    (comp ? '<td class="num suave">' + fmt(erComp.reme) + '</td>' : '') + '</tr>';
  h += '<tr class="sec"><td colspan="' + (comp ? 6 : 5) + '">Otros ingresos y egresos</td></tr>';
  lineasRol('OTRO_INGRESO').forEach(function(l){ h += filaER(l); });
  lineasRol('OTRO_EGRESO').forEach(function(l){ h += filaER(l); });
  h += filaSub('UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R', er.hist.antesISLR, er.ajust.antesISLR, erComp ? erComp.ajust.antesISLR : 0, 'subtotal');
  lineasRol('ISLR').forEach(function(l){ h += filaER(l); });
  h += filaSub('UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO', er.hist.neto, er.ajust.neto, erComp ? erComp.ajust.neto : 0, 'subtotal');
  lineasRol('RESERVA').forEach(function(l){ h += filaER(l); });
  h += filaSub('RESULTADO DEL EJERCICIO', er.hist.ejercicio, er.ajust.ejercicio, erComp ? erComp.ajust.ejercicio : 0, 'total');
  h += '</tbody></table></div></div></div>';

  h += bloqueEFE(estado, m);

  // Posición monetaria y REME
  h += '<div class="card"><header><h3>Posición monetaria neta y REME</h3></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Ejercicio</th>' +
    '<th class="num">Posición monetaria inicial</th><th class="num">Posición monetaria final</th><th class="num">Movimiento neto</th>' +
    '<th class="num">Factor de apertura</th><th class="num">Factor promedio</th>' +
    '<th class="num">REME por saldo</th><th class="num">Estimación monetaria</th><th class="num">Diferencia de estimación</th></tr></thead><tbody>';
  anios.forEach(function(y){
    const x = m.reme.porAnio[y];
    h += '<tr><td><b>' + y + '</b></td><td class="num">' + fmt(x.nmpPrev) + '</td><td class="num">' + fmt(x.nmp) + '</td>' +
      '<td class="num">' + fmt(x.mov) + '</td><td class="num">' + (x.fInt === null ? '—' : factorTxt(x.fInt)) + '</td>' +
      '<td class="num">' + factorTxt(x.fProm) + '</td><td class="num"><b>' + fmt(x.aplicado) + '</b></td>' +
      '<td class="num suave">' + fmt(x.analitico) + '</td><td class="num suave">' + fmt(x.diferencia) + '</td></tr>';
  });
  h += '</tbody></table></div><div class="cuerpo"><p class="ayuda">' +
    'El REME aplicado se determina por el saldo patrimonial: es la diferencia entre el activo menos el pasivo reexpresados y el patrimonio explicado por capital, reservas y resultados reexpresados. ' +
    'Así se garantiza la ecuación contable. La <b>estimación monetaria</b> se calcula por separado con la posición monetaria neta; su diferencia es la aproximación por usar factores promedio para fechar los movimientos y se revela en las notas.</p>' +
    '</div></div></div>';

  // EMP
  const bloqueEmp = function(emp, titulo, etiqueta){
    if (!emp) return '';
    let s = '<div class="card"><header><h3>' + titulo + '</h3><div class="der">' +
      pill(etiqueta, 'info') + '</div></header><div class="cuerpo sin">' +
      '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th>' +
      '<th class="num">Saldo al ' + emp.anterior + '</th><th class="num">Aportes</th><th class="num">Apropiaciones</th>' +
      '<th class="num">Otras variaciones</th><th class="num">Resultado del ejercicio</th><th class="num">Saldo al ' + emp.anio + '</th></tr></thead><tbody>';
    emp.filas.forEach(function(f2){
      s += '<tr class="' + (f2.concepto === 'Total patrimonio' ? 'total' : '') + '"><td>' + escapar(f2.concepto) + '</td>' +
        '<td class="num">' + fmt(f2.inicial) + '</td><td class="num">' + fmt(f2.aportes) + '</td>' +
        '<td class="num">' + fmt(f2.otros >= 0 ? f2.otros : 0) + '</td>' +
        '<td class="num">' + fmt(f2.otros < 0 ? f2.otros : 0) + '</td>' +
        '<td class="num">' + fmt(f2.resultado) + '</td><td class="num"><b>' + fmt(f2.final) + '</b></td></tr>';
    });
    s += '</tbody></table></div></div></div>';
    return s;
  };
  if (esfAct && m.esf.emp && m.esf.emp[act]){
    h += bloqueEmp(m.esf.emp[act], 'Estado de movimientos del patrimonio ' + act + ' (reexpresado)',
      'En ' + estado.empresa.moneda + ' de ' + fechaCorta(m.cierre));
  }
  if (esfAct && m.esf.empHist && m.esf.empHist[act]){
    h += bloqueEmp(m.esf.empHist[act], 'Estado de movimientos del patrimonio ' + act + ' (histórico)',
      'Cifras históricas en ' + estado.empresa.moneda);
  }

  // Hoja de trabajo
  h += '<div class="card"><header><h3>Hoja de trabajo: factor aplicado a cada cuenta</h3></header><div class="cuerpo">' +
    '<details><summary style="cursor:pointer;font-size:12.5px;color:var(--brand);font-weight:600">Ver el detalle de factores por cuenta y ejercicio</summary>' +
    '<div class="envoltura-tabla" style="margin-top:12px"><table class="tbl compacta"><thead><tr><th>Cuenta</th><th>Clasificación</th><th>Método</th>' +
    anios.map(function(y){ return '<th class="num">Factor ' + y + '</th>'; }).join('') + '</tr></thead><tbody>';
  estado.cuentas.forEach(function(c){
    const esESF = SECCIONES.some(function(s){ return s.id === c.seccion; });
    if (!esESF && !c.rol) return;
    h += '<tr><td>' + escapar(c.codigo + ' · ' + c.nombre) + '</td>' +
      '<td>' + (c.grupo === 'INGRESO' || c.grupo === 'COSTO' || c.grupo === 'GASTO'
        ? '<span class="pill nomon">Resultado</span>'
        : (c.naturaleza === 'MONETARIA' ? '<span class="pill mon">Monetaria</span>' : '<span class="pill nomon">No monetaria</span>')) + '</td>' +
      '<td class="suave">' + (c.metodo === 'SIN_AJUSTE' ? 'Sin ajuste' : c.metodo === 'ORIGEN' ? 'Cierre / origen' + (c.origen ? ' (' + c.origen + ')' : '') : 'Cierre / promedio') + '</td>';
    anios.forEach(function(y){
      let f = null;
      if (esESF && m.valores[y][c.id]) f = m.valores[y][c.id].factor;
      else {
        const l = m.er.porAnio[y].lineas.filter(function(x){ return x.cuenta.id === c.id; })[0];
        if (l) f = l.factor;
      }
      h += '<td class="num">' + (f === null || f === undefined ? '—' : factorTxt(f)) + '</td>';
    });
    h += '</tr>';
  });
  h += '</tbody></table></div></details></div></div>';
  return h;
}

/* ----------------------------------------------------------------- ALERTAS */

function vistaAlertas(estado, m){
  const err = m.alertas.filter(function(a){ return a.nivel === 'err'; });
  const warn = m.alertas.filter(function(a){ return a.nivel === 'warn'; });
  const info = m.alertas.filter(function(a){ return a.nivel === 'info'; });
  let h = '<div class="kpis">';
  h += kpi('Errores', String(err.length), err.length ? 'Impiden emitir los estados' : 'Ninguno', err.length ? 'alerta' : '');
  h += kpi('Advertencias', String(warn.length), 'Revisar antes de firmar', 'oro');
  h += kpi('Informativas', String(info.length), 'Notas de control', '');
  h += kpi('Cuadre del ESF', fmt(m.anios.length ? m.esf.porAnio[m.anios[m.anios.length - 1]].ecuacionAjust : 0), 'Activo − pasivo − patrimonio', '');
  h += '</div>';

  if (!m.alertas.length){
    return h + '<div class="card"><div class="cuerpo"><div class="nota"><b>Sin observaciones.</b> ' +
      'Los índices cubren todos los ejercicios, el estado de situación financiera cuadra en todos los años, las acumulaciones de propiedad, planta y equipo y de patrimonio ' +
      'son consistentes con su detalle y la ecuación patrimonial se mantiene después de la reexpresión.</div></div></div>';
  }

  function bloque(lista, titulo, clase){
    if (!lista.length) return '';
    let x = '<div class="card"><header><h3>' + titulo + '</h3><div class="der">' + pill(String(lista.length), clase) + '</div></header><div class="cuerpo"><div class="lista-alertas">';
    lista.forEach(function(a){
      x += '<div class="alerta ' + a.nivel + '"><div class="top">' +
        '<span class="pill ' + (a.nivel === 'err' ? 'err' : a.nivel === 'warn' ? 'warn' : 'info') + '">' +
        (a.nivel === 'err' ? 'Error' : a.nivel === 'warn' ? 'Advertencia' : 'Informativa') + '</span>' +
        '<b>' + escapar(a.titulo) + '</b><span class="mono suave" style="margin-left:auto">' + escapar(a.codigo) + '</span></div>' +
        '<div class="det">' + escapar(a.detalle) + '</div>' +
        (a.ref ? '<div class="ref">Ir a: ' + escapar(a.ref) + '</div>' : '') + '</div>';
    });
    return x + '</div></div></div>';
  }
  h += bloque(err, 'Errores', 'err');
  h += bloque(warn, 'Advertencias', 'warn');
  h += bloque(info, 'Informativas', 'info');
  return h;
}

/* ------------------------------------------------------------------- NOTAS */

function vistaNotas(estado, m){
  // El informe completo (matriz + históricos) vive en 11-informe.js
  return vistaInforme(estado, m);
}

/* ------------------------------------------------------------------- DATOS */

function vistaDatos(estado, m){
  let h = '<div class="kpis">';
  const act = m.anios.length ? m.anios[m.anios.length - 1] : '';
  h += kpi('Cuentas', String(estado.cuentas.length), 'Plan de cuentas', '');
  h += kpi('Índices', String(estado.indices.length), 'Meses cargados', '');
  h += kpi('Fichas', String(estado.ppe.length + estado.patrimonio.length), estado.ppe.length + ' de PPE · ' + estado.patrimonio.length + ' de patrimonio', '');
  h += kpi('Ejercicios', String(estado.anios.length), act ? 'Cierre ' + act : 'Sin período', '');
  h += '</div>';

  h += '<div class="card"><header><h3>Guardar, exportar e importar</h3></header><div class="cuerpo">';
  h += '<p class="ayuda">El trabajo se guarda automáticamente en este navegador. Exporte el archivo JSON para respaldarlo o para continuar en otro equipo; ' +
    'el libro XLSX contiene los estados reexpresados, los factores, el REME, el EMP y las alertas.</p>';
  h += '<div class="acciones-fila">' +
    '<button class="btn primario" data-accion="exportar-xlsx">Descargar libro XLSX</button>' +
    '<button class="btn" data-accion="flujo-xlsx">Libro de fases XLSX</button>' +
    '<button class="btn" data-accion="exportar-json">Exportar JSON</button>' +
    '<button class="btn" data-accion="importar-json">Importar JSON</button>' +
    '<button class="btn" data-accion="imprimir">Imprimir / PDF</button>' +
    '<button class="btn" data-accion="tab" data-tab="manual">Manual de uso</button>' +
    '</div>';
  h += '<div class="separador"></div>';
  h += '<div class="acciones-fila">' +
    '<button class="btn" data-accion="reset-demo">Restaurar caso demostración</button>' +
    '<button class="btn peligro" data-accion="vaciar">Empezar en blanco (conserva el plan)</button>' +
    '</div>';
  h += '<p class="ayuda" style="margin-top:10px">Al empezar en blanco se conservan las cuentas como plantilla, pero se borran los saldos, las fichas y la serie de índices.</p>';
  h += '</div></div>';

  h += '<div class="card"><header><h3>Lista de verificación de la Sección 31</h3><div class="der">' +
    pill(m.ok ? 'Conforme' : 'Revisar', m.ok ? 'ok' : 'err') + '</div></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Requisito</th><th>Estado</th><th>Detalle</th></tr></thead><tbody>';
  const act2 = m.anios.length ? m.anios[m.anios.length - 1] : null;
  const esfAct = act2 ? m.esf.porAnio[act2] : null;
  const items = [
    ['Índice general de precios disponible para el cierre', m.indiceCierre !== null,
      m.indiceCierre !== null ? 'Nivel ' + fmt(m.indiceCierre, 2) + ' al ' + fechaCorta(m.cierre) : 'Falta el índice de la fecha de presentación'],
    ['Serie completa de los ejercicios presentados', m.cobertura.faltantes.length === 0 && m.cobertura.incompletos.length === 0,
      m.cobertura.faltantes.length ? 'Faltan años: ' + m.cobertura.faltantes.join(', ') : (m.cobertura.incompletos.length ? 'Años incompletos: ' + m.cobertura.incompletos.map(function(x){ return x.anio; }).join(', ') : 'Cobertura mensual completa')],
    ['Partidas no monetarias con fecha de origen', !m.alertas.some(function(a){ return a.codigo === 'SIN_ORIGEN' || a.codigo === 'ORIGEN_SIN_INDICE'; }),
      'Fichas de PPE y patrimonio documentadas'],
    ['Estados comparativos reexpresados', m.anios.length >= 2, m.anios.length >= 2 ? 'Ejercicios ' + m.anios.join(', ') : 'Solo hay un ejercicio'],
    ['Ecuación patrimonial después del ajuste', esfAct ? Math.abs(esfAct.ecuacionAjust) <= m.tol : false,
      esfAct ? 'Diferencia ' + fmt(esfAct.ecuacionAjust) : '—'],
    ['Ecuación patrimonial de los datos históricos', esfAct ? Math.abs(esfAct.ecuacionHist) <= m.tol : false,
      esfAct ? 'Diferencia ' + fmt(esfAct.ecuacionHist) : '—'],
    ['Resultado por posición monetaria reconocido', true, 'REME ' + fmt(m.resumen.reme) + ' en el ejercicio ' + act2],
    ['Revelaciones generadas', m.notas.length >= 5, m.notas.length + ' notas']
  ];
  items.forEach(function(it){
    h += '<tr><td>' + escapar(it[0]) + '</td><td>' + pill(it[1] ? 'Cumple' : 'Revisar', it[1] ? 'ok' : 'warn') +
      '</td><td class="suave">' + escapar(it[2]) + '</td></tr>';
  });
  h += '</tbody></table></div></div></div>';

  h += '<div class="card"><header><h3>Acerca del sistema</h3></header><div class="cuerpo">' +
    '<p class="ayuda"><b>REME · Ajuste por Inflación · Sección 31 NIIF para las PYMES</b> · versión ' + VERSION + '.<br>' +
    'Método: reexpresión de partidas no monetarias por factor de origen o promedio, reexpresión de resultados por índice promedio del ejercicio, ' +
    'resultado por posición monetaria neta y revelaciones de la Sección 31.<br>' +
    'Funciona sin servidor, sin conexión y sin librerías externas. Los datos quedan en el navegador; el respaldo es el archivo JSON.</p>' +
    '<p class="ayuda">© 2026 Alejandro Carnevali. Todos los derechos reservados.</p>' +
    '</div></div>';
  return h;
}
