/* ===================================================== FICHA DE CÁLCULO DEL REME
   Descomposición del Resultado Monetario del Ejercicio: método del saldo
   patrimonial (aplicado) y estimación por posición monetaria (control).
   ========================================================================== */

function datosCalculoREME(m, y){
  const esf = m.esf.porAnio[y];
  const er = m.er.porAnio[y];
  const pat = m.patrimonio.tipos;
  const r = m.reme.porAnio[y];
  const activo = esf.totalActivoAjust;
  const pasivo = esf.totalPasivoAjust;
  const neto = red(activo - pasivo);
  const capital = pat.CAPITAL.porAnio[y].ajust;
  // La reserva de apertura es el saldo de reserva del cierre anterior. El
  // movimiento del ejercicio se resta del saldo de cierre para recuperarlo.
  const reservaApertura = red(pat.RESERVA.porAnio[y].ajust - pat.RESERVA.porAnio[y].movAjust);
  const superavit = pat.SUPERAVIT.porAnio[y].ajust;
  const otrosPat = pat.OTRO.porAnio[y].ajust;
  const reApertura = m.re[y].antes;
  const resultadoAntes = er.ajust.sinReme;
  const dividendos = pat.DIVIDENDO.porAnio[y].movAjust;
  const conciliacion = pat.CONCILIACION.porAnio[y].movAjust;
  const pnExplicado = red(capital + reservaApertura + superavit + otrosPat + reApertura +
    resultadoAntes - dividendos + conciliacion);
  const remeSaldo = red(neto - pnExplicado);
  const remeEstimado = r.analitico;
  const aplicado = r.aplicado;

  let activosMonHist = 0, pasivosMonHist = 0, activosMonAjust = 0, pasivosMonAjust = 0;
  esf.secciones.forEach(function(s){
    s.lineas.forEach(function(l){
      if (l.cuenta.derivada) return;
      if (l.cuenta.naturaleza !== 'MONETARIA') return;
      if (l.cuenta.grupo === 'ACTIVO'){
        activosMonHist = red(activosMonHist + l.hist);
        activosMonAjust = red(activosMonAjust + l.ajust);
      } else if (l.cuenta.grupo === 'PASIVO'){
        pasivosMonHist = red(pasivosMonHist + l.hist);
        pasivosMonAjust = red(pasivosMonAjust + l.ajust);
      }
    });
  });
  const nmpHist = red(activosMonHist - pasivosMonHist);
  const nmpAjust = red(activosMonAjust - pasivosMonAjust);
  return {
    y: y, activo: activo, pasivo: pasivo, neto: neto,
    capital: capital, reservaApertura: reservaApertura, superavit: superavit, otrosPat: otrosPat,
    reApertura: reApertura, resultadoAntes: resultadoAntes, dividendos: dividendos, conciliacion: conciliacion,
    pnExplicado: pnExplicado, remeSaldo: remeSaldo, remeEstimado: remeEstimado, remeAplicado: aplicado,
    diferencia: r.diferencia, metodo: m.metodoREME,
    activosMonHist: activosMonHist, pasivosMonHist: pasivosMonHist,
    activosMonAjust: activosMonAjust, pasivosMonAjust: pasivosMonAjust,
    nmpHist: nmpHist, nmpAjust: nmpAjust, nmp: r.nmp, nmpPrev: r.nmpPrev, mov: r.mov,
    fInt: r.fInt, fProm: r.fProm,
    reserva: er.sub.reserva.ajust, netoResultado: er.ajust.neto, ejercicio: er.ajust.ejercicio
  };
}

function _tablaCalculoREME(datos, anios, filas){
  let h = '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
    '<th style="min-width:280px">Concepto</th>' +
    anios.map(function(y){ return '<th class="num">' + y + '</th>'; }).join('') +
    '</tr></thead><tbody>';
  filas.forEach(function(f){
    h += '<tr class="' + (f.clase || '') + '"><td>' + escapar(f.label) + '</td>' +
      anios.map(function(y){ return '<td class="num">' + f.valor(datos[y]) + '</td>'; }).join('') + '</tr>';
  });
  h += '</tbody></table></div>';
  return h;
}

function tablaCalculoREME(m, anios){
  const datos = {};
  anios.forEach(function(y){ datos[y] = datosCalculoREME(m, y); });
  const si = function(fn){ return function(d){ return fmt(fn(d)); }; };

  let h = '<p class="ayuda"><b>Fórmula del REME por saldo patrimonial.</b> ' +
    'REME = Activo reexpresado − Pasivo reexpresado − Patrimonio explicado sin REME. ' +
    'El patrimonio explicado se compone de capital, reserva de apertura, otras reservas / superávit, otros patrimonios, ' +
    'ganancias acumuladas de apertura y el resultado antes de REME, menos dividendos y más conciliaciones.</p>';
  h += _tablaCalculoREME(datos, anios, [
    { label:'Activo reexpresado', valor:si(function(d){ return d.activo; }) },
    { label:'(−) Pasivo reexpresado', valor:si(function(d){ return d.pasivo; }) },
    { label:'Activo menos pasivo', valor:si(function(d){ return d.neto; }), clase:'subtotal' },
    { label:'Capital', valor:si(function(d){ return d.capital; }) },
    { label:'Reserva de apertura', valor:si(function(d){ return d.reservaApertura; }) },
    { label:'Otras reservas / superávit', valor:si(function(d){ return d.superavit; }) },
    { label:'Otros patrimonios', valor:si(function(d){ return d.otrosPat; }) },
    { label:'Ganancias acumuladas de apertura', valor:si(function(d){ return d.reApertura; }) },
    { label:'Resultado antes de REME', valor:si(function(d){ return d.resultadoAntes; }) },
    { label:'(−) Dividendos', valor:si(function(d){ return d.dividendos; }) },
    { label:'(+) Conciliación', valor:si(function(d){ return d.conciliacion; }) },
    { label:'Patrimonio explicado sin REME', valor:si(function(d){ return d.pnExplicado; }), clase:'subtotal' },
    { label:'REME por saldo', valor:si(function(d){ return d.remeSaldo; }), clase:'total' }
  ]);

  h += '<p class="ayuda" style="margin-top:12px"><b>Fórmula de la estimación por posición monetaria.</b> ' +
    'REME estimado = −[PMN inicial × (factor de apertura − 1) + (PMN final − PMN inicial) × (factor promedio − 1)]. ' +
    'En el primer ejercicio se usa REME estimado = −PMN final × (factor promedio − 1).</p>';
  h += _tablaCalculoREME(datos, anios, [
    { label:'Activos monetarios (histórico)', valor:si(function(d){ return d.activosMonHist; }) },
    { label:'Pasivos monetarios (histórico)', valor:si(function(d){ return d.pasivosMonHist; }) },
    { label:'PMN final (histórico)', valor:si(function(d){ return d.nmp; }), clase:'subtotal' },
    { label:'PMN inicial', valor:si(function(d){ return d.nmpPrev; }) },
    { label:'Movimiento neto de la PMN', valor:si(function(d){ return d.mov; }) },
    { label:'Factor de apertura', valor:function(d){ return d.fInt === null || d.fInt === undefined ? '—' : factorTxt(d.fInt); } },
    { label:'Factor promedio', valor:function(d){ return factorTxt(d.fProm); } },
    { label:'REME estimado', valor:si(function(d){ return d.remeEstimado; }), clase:'total' },
    { label:'Diferencia con el REME por saldo', valor:si(function(d){ return d.diferencia; }) },
    { label:'Activos monetarios reexpresados', valor:si(function(d){ return d.activosMonAjust; }) },
    { label:'Pasivos monetarios reexpresados', valor:si(function(d){ return d.pasivosMonAjust; }) },
    { label:'PMN reexpresada', valor:si(function(d){ return d.nmpAjust; }), clase:'subtotal' }
  ]);

  const metodo = m.metodoREME === 'MONETARIO' ? 'posición monetaria (estimación)' : 'saldo patrimonial';
  h += '<p class="ayuda" style="margin-top:12px"><b>Método aplicado:</b> ' + escapar(metodo) + '. ' +
    'La estimación por posición monetaria se presenta como control; la diferencia con el REME por saldo se revela y no se usa para tapar descuadres.</p>';
  h += '<p class="ayuda"><b>Resultado que incorpora el REME.</b></p>';
  h += _tablaCalculoREME(datos, anios, [
    { label:'Resultado antes de REME', valor:si(function(d){ return d.resultadoAntes; }) },
    { label:'(+) REME aplicado', valor:si(function(d){ return d.remeAplicado; }) },
    { label:'Resultado neto', valor:si(function(d){ return d.netoResultado; }), clase:'subtotal' },
    { label:'(−) Reserva legal', valor:si(function(d){ return d.reserva; }) },
    { label:'Resultado del Ejercicio', valor:si(function(d){ return d.ejercicio; }), clase:'total' }
  ]);
  return h;
}

function fichaCalculoREME(m, anios){
  return '<div class="card"><header><h3>Ficha de cálculo del Resultado Monetario del Ejercicio (REME)</h3>' +
    '<div class="der">' + pill('Calculado', 'info') + '</div></header><div class="cuerpo">' +
    tablaCalculoREME(m, anios) + '</div></div>';
}
