/* ============================================================ LIBRO DE FASES
   Exportación XLSX del flujo: resumen, A1, A2, A3, B1, B2, C1 y correlación.
   ========================================================================== */

function libroFasesXLSX(estado, m){
  const f = (m && m.fases) ? m.fases : calcularFases(m);
  const e = (m && m.estado ? m.estado.empresa : (estado.empresa || {}));
  const T = function(v, s){ return {v:v, s:s === undefined ? 0 : s}; };
  const B = function(v){ return {v:v, s:1}; };
  const N = function(v){ return {v:red(v), t:'n', s:2}; };
  const NB = function(v){ return {v:red(v), t:'n', s:3}; };
  const NV = function(v){ return (v === null || v === undefined || !isFinite(Number(v))) ? T('—') : N(v); };
  const hojas = [];

  /* 1. Resumen */
  const filasR = [
    [T('FLUJO DE REEXPRESIÓN POR FASES — SECCIÓN 31 NIIF PARA LAS PYMES', 4)],
    [T(e.nombre || 'Entidad')],
    [T('RIF: ' + (e.rif || '—'))],
    [T('Año 1: ' + (f.a1 || '—') + ' · moneda de cierre ' + (f.cierre1 ? fechaCorta(f.cierre1) : '—') + ' · INPC ' + fmt(f.indice1, 4))],
    [T('Año 2: ' + (f.a2 || '—') + ' · moneda de cierre ' + (f.cierre2 ? fechaCorta(f.cierre2) : '—') + ' · INPC ' + fmt(f.indice2, 4))],
    [T('Factor interanual: ' + factorTxt(f.factorInteranual) + ' = INPC cierre Año 2 ÷ INPC cierre Año 1')],
    [],
    [B('Paso'), B('Título'), B('Estado'), B('Detalle')]
  ];
  PASOS_FLUJO.forEach(function(p){
    const x = f.pasos && f.pasos[p.id] ? f.pasos[p.id] : {estado:'pendiente', detalle:''};
    filasR.push([T(p.codigo + ' · ' + p.titulo), T(p.detalle), T(x.estado), T(x.detalle || '')]);
  });
  filasR.push([]);
  filasR.push([B('Indicador'), B('Año 1'), B('Año 2'), B('Comparativo Año 1 en Año 2')]);
  filasR.push([T('Activo'), NV(f.resumen.activo1), NV(f.resumen.activo2), NV(f.resumen.activoComparativo)]);
  filasR.push([T('Patrimonio'), NV(f.resumen.patrimonio1), NV(f.resumen.patrimonio2), NV(f.correlacion ? f.correlacion.esf.totalPatrimonio1 : null)]);
  filasR.push([T('Resultado del ejercicio'), NV(f.resumen.resultado1), NV(f.resumen.resultado2), NV(f.fase3 ? f.fase3.c1.er.subtotales[4].comparativo : null)]);
  filasR.push([T('REME'), NV(f.resumen.reme1), NV(f.resumen.reme2), NV(f.fase3 ? f.fase3.c1.er.reme.comparativo : null)]);
  filasR.push([]);
  filasR.push([B('Verificación de articulación'), B('Resultado'), B('Detalle')]);
  (f.correlacion ? f.correlacion.chequeos : []).forEach(function(c){
    filasR.push([T(c.nombre), T(c.ok ? 'Cumple' : 'Revisar'), T(c.detalle)]);
  });
  hojas.push({nombre:'Resumen de fases', anchos:[46, 44, 12, 44], filas:filasR});

  /* 2. A1 ESF */
  const filasA1 = [[T('FASE 1 · A1 · ESTADO DE SITUACIÓN FINANCIERA DEL AÑO 1', 4)],
    [T(e.nombre || '')],
    [T(f.fase1 ? 'Cifras en ' + (e.moneda || 'Bs.') + ' de ' + fechaCorta(f.cierre1) : 'Sin Año 1 calculado')], []];
  if (f.fase1 && f.fase1.esf){
    filasA1.push([B('Cuenta'), B('Clase'), B('Histórico'), B('Factor'), B('Reexpresado')]);
    (f.fase1.esf.secciones || []).forEach(function(s){
      filasA1.push([B(s.titulo.toUpperCase())]);
      (s.lineas || []).forEach(function(l){
        filasA1.push([T(l.cuenta.codigo + ' · ' + l.cuenta.nombre),
          T(l.cuenta.rol ? 'Resultado' : (l.cuenta.naturaleza === 'MONETARIA' ? 'Monetaria' : 'No monetaria')),
          N(l.hist), l.factor === null ? T('—') : N(l.factor), N(l.ajust)]);
      });
      filasA1.push([B('Total ' + s.titulo.toLowerCase()), T(''), NB(s.total.hist), T(''), NB(s.total.ajust)]);
    });
    filasA1.push([B('TOTAL ACTIVO'), T(''), NB(f.fase1.esf.totalActivoHist), T(''), NB(f.fase1.esf.totalActivoAjust)]);
    filasA1.push([B('TOTAL PASIVO Y PATRIMONIO'), T(''), NB(f.fase1.esf.totalPPHist), T(''), NB(f.fase1.esf.totalPPAjust)]);
    filasA1.push([B('Ecuación patrimonial'), T(''), N(f.fase1.esf.ecuacionHist), T(''), N(f.fase1.esf.ecuacionAjust)]);
  } else filasA1.push([T('Falta el índice de cierre del Año 1 o el período comparativo.')]);
  hojas.push({nombre:'A1 ESF', anchos:[52, 18, 18, 12, 20], filas:filasA1});

  /* 3. A1 ERI */
  const filasA2 = [[T('FASE 1 · A2 · ESTADO DEL RESULTADO INTEGRAL DEL AÑO 1', 4)],
    [T(e.nombre || '')], [T('Cifras en ' + (e.moneda || 'Bs.') + ' de ' + (f.cierre1 ? fechaCorta(f.cierre1) : '—'))], []];
  if (f.fase1 && f.fase1.er){
    filasA2.push([B('Concepto'), B('Histórico'), B('Factor'), B('Reexpresado')]);
    f.fase1.er.lineas.forEach(function(l){
      filasA2.push([T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.signo * l.hist),
        l.factor === null ? T('—') : N(l.factor), N(l.signo * l.ajust)]);
    });
    const er = f.fase1.er;
    [['UTILIDAD (PÉRDIDA) BRUTA', er.hist.bruto, er.ajust.bruto],
     ['UTILIDAD (PÉRDIDA) EN OPERACIONES', er.hist.operacional, er.ajust.operacional],
     ['UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R', er.hist.antesISLR, er.ajust.antesISLR],
     ['UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO', er.hist.neto, er.ajust.neto],
     ['RESULTADO DEL EJERCICIO', er.hist.ejercicio, er.ajust.ejercicio]].forEach(function(x){
      filasA2.push([B(x[0]), NB(x[1]), T(''), NB(x[2])]);
    });
    filasA2.push([T('Resultado por posición monetaria neta (REME)'), T('—'), T('—'), N(er.reme)]);
  } else filasA2.push([T('Sin estado de resultados del Año 1.')]);
  hojas.push({nombre:'A1 ERI', anchos:[54, 18, 12, 20], filas:filasA2});

  /* 4. A1 REME */
  const filasA3 = [[T('FASE 1 · A3 · POSICIÓN MONETARIA Y REME DEL AÑO 1', 4)], []];
  if (f.fase1 && f.fase1.reme){
    const r = f.fase1.reme;
    filasA3.push([B('Concepto'), B('Valor')]);
    filasA3.push([T('PMN inicial'), N(r.nmpPrev)]);
    filasA3.push([T('PMN final'), N(r.nmp)]);
    filasA3.push([T('Movimiento neto'), N(r.mov)]);
    filasA3.push([T('Factor de apertura'), NV(r.fInt)]);
    filasA3.push([T('Factor promedio'), NV(r.fProm)]);
    filasA3.push([T('REME por saldo'), NB(r.aplicado)]);
    filasA3.push([T('Estimación monetaria'), N(r.analitico)]);
    filasA3.push([T('Diferencia de estimación'), N(r.diferencia)]);
    filasA3.push([]);
    filasA3.push([T('Ecuación patrimonial del Año 1'), N(f.fase1.esf.ecuacionAjust)]);
    filasA3.push([T('Activo reexpresado'), N(f.fase1.esf.totalActivoAjust)]);
    filasA3.push([T('Pasivo reexpresado'), N(f.fase1.esf.totalPasivoAjust)]);
    filasA3.push([T('Patrimonio reexpresado'), N(f.fase1.esf.totalPatrimonioAjust)]);
  } else filasA3.push([T('Sin REME del Año 1.')]);
  hojas.push({nombre:'A1 REME', anchos:[46, 22], filas:filasA3});

  /* 5. B1 Arranque */
  const filasB1 = [[T('FASE 2 · B1 · ARRANQUE DE SALDOS DEL AÑO 2', 4)],
    [T('ESF del Año 1 × factor interanual ' + factorTxt(f.factorInteranual))], []];
  if (f.fase2 && f.fase2.b1){
    filasB1.push([B('Cuenta'), B('Saldo al cierre Año 1'), B('Factor'), B('Arranque Año 2'), B('Control del modelo'), B('Diferencia')]);
    const control = new Map();
    if (f.fase3 && f.fase3.c1){
      f.fase3.c1.esf.secciones.forEach(function(s){ s.lineas.forEach(function(l){ control.set(l.cuenta.id, l.modelo); }); });
    }
    f.fase2.b1.secciones.forEach(function(s){
      filasB1.push([B(s.titulo.toUpperCase())]);
      s.lineas.forEach(function(l){
        const ctrl = control.has(l.cuenta.id) ? control.get(l.cuenta.id) : null;
        filasB1.push([T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.valor1), NV(l.factor), N(l.valor2),
          NV(ctrl), ctrl === null ? T('—') : N(num(l.valor2) - num(ctrl))]);
      });
      filasB1.push([B('Total ' + s.titulo.toLowerCase()), NB(s.total1), T(''), NB(s.total2), T(''), T('')]);
    });
    filasB1.push([B('TOTAL ACTIVO'), NB(f.fase2.b1.totalActivo1), T(''), NB(f.fase2.b1.totalActivo2), T(''), T('')]);
    filasB1.push([B('TOTAL PASIVO Y PATRIMONIO'), NB(f.fase2.b1.totalPP1), T(''), NB(f.fase2.b1.totalPP2), T(''), T('')]);
    filasB1.push([B('Ecuación del arranque'), N(f.fase2.b1.ecuacion1), T(''), N(f.fase2.b1.ecuacion2), T(''), T('')]);
  } else filasB1.push([T('Sin factor interanual o sin ESF del Año 1.')]);
  hojas.push({nombre:'B1 Arranque', anchos:[52, 20, 12, 20, 20, 14], filas:filasB1});

  /* 6. B2 Procesamiento */
  const filasB2 = [[T('FASE 2 · B2 · PROCESAMIENTO DEL AÑO 2', 4)], []];
  if (f.fase2 && f.fase2.b2){
    const b2 = f.fase2.b2;
    filasB2.push([B('ALTAS DE PROPIEDAD, PLANTA Y EQUIPO'), B('Fecha'), B('Costo'), B('Factor'), B('Reexpresado')]);
    b2.altas.forEach(function(a){ filasB2.push([T(a.nombre), T(a.fecha), N(a.costo), NV(a.factor), N(a.costoAjustado)]); });
    if (!b2.altas.length) filasB2.push([T('Sin altas en el Año 2.')]);
    filasB2.push([]);
    filasB2.push([B('BAJAS'), B('Fecha'), B('Neto anterior'), B('Depreciación'), B('Importe de la baja')]);
    b2.bajas.forEach(function(a){ filasB2.push([T(a.nombre), T(a.fecha), N(a.netoAnterior), N(a.depEjercicio), N(a.importe)]); });
    if (!b2.bajas.length) filasB2.push([T('Sin bajas en el Año 2.')]);
    filasB2.push([]);
    filasB2.push([B('NUEVOS ESTRATOS'), B('Fecha'), B('Importe'), B('Factor'), B('Reexpresado')]);
    [].concat(b2.estratos.ppe, b2.estratos.pat, b2.estratos.cuentas, b2.estratos.promedio).forEach(function(x){
      filasB2.push([T(x.nombre), T(x.fecha || 'promedio'), N(x.importe), NV(x.factor), N(x.ajustado)]);
    });
    filasB2.push([]);
    filasB2.push([B('ROLL-FORWARD DE PPE'), B('Importe')]);
    filasB2.push([T('Saldo de arranque'), N(b2.ppe.apertura)]);
    filasB2.push([T('(+) Altas'), N(b2.ppe.altas)]);
    filasB2.push([T('(−) Bajas'), N(b2.ppe.bajas)]);
    filasB2.push([T('(−) Depreciación reexpresada'), N(b2.ppe.depreciacion)]);
    filasB2.push([B('Saldo calculado'), NB(b2.ppe.apertura + b2.ppe.altas - b2.ppe.bajas - b2.ppe.depreciacion)]);
    filasB2.push([T('Saldo según ESF'), N(b2.ppe.cierre)]);
    filasB2.push([B('Diferencia'), NB(b2.ppe.diferencia)]);
    filasB2.push([]);
    filasB2.push([B('ROLL-FORWARD DEL PATRIMONIO'), B('Importe')]);
    filasB2.push([T('Saldo al cierre del Año 1'), N(b2.patrimonio.inicial)]);
    filasB2.push([T('(+) Aportes'), N(b2.patrimonio.aportes)]);
    filasB2.push([T('(+/−) Otras variaciones'), N(b2.patrimonio.otros)]);
    filasB2.push([T('(+/−) Resultado del ejercicio'), N(b2.patrimonio.resultado)]);
    filasB2.push([B('Saldo calculado'), NB(b2.patrimonio.inicial + b2.patrimonio.aportes + b2.patrimonio.otros + b2.patrimonio.resultado)]);
    filasB2.push([T('Saldo según ESF'), N(b2.patrimonio.final)]);
    filasB2.push([B('Diferencia'), NB(b2.patrimonio.diferencia)]);
  } else filasB2.push([T('Sin procesamiento del Año 2.')]);
  hojas.push({nombre:'B2 Procesamiento', anchos:[50, 14, 18, 12, 20], filas:filasB2});

  /* 7. C1 Comparativos */
  const filasC1 = [[T('FASE 3 · C1 · COMPARATIVOS DEL AÑO 1 EN MONEDA DEL AÑO 2', 4)],
    [T('Todas las líneas del Año 1 × ' + factorTxt(f.factorInteranual))], []];
  if (f.fase3 && f.fase3.c1){
    filasC1.push([B('ESF'), B('Año 1 moneda Año 1'), B('Factor'), B('Año 1 moneda Año 2'), B('Año 2'), B('Variación')]);
    const esf2 = mapaLineasESF(f.fase2 ? f.fase2.esf : null);
    f.fase3.c1.esf.secciones.forEach(function(s){
      filasC1.push([B(s.titulo.toUpperCase())]);
      s.lineas.forEach(function(l){
        const ref = esf2.get(l.cuenta.id);
        const v2 = ref ? ref.ajust : null;
        filasC1.push([T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.valor1), NV(l.factor), N(l.comparativo),
          NV(v2), v2 === null ? T('—') : N(num(v2) - num(l.comparativo))]);
      });
    });
    filasC1.push([B('TOTAL ACTIVO'), NB(f.fase3.c1.esf.totalActivo1), T(''), NB(f.fase3.c1.esf.totalActivo),
      f.fase2 ? NB(f.fase2.esf.totalActivoAjust) : T('—'), T('')]);
    filasC1.push([]);
    filasC1.push([B('ERI'), B('Año 1 moneda Año 1'), B('Factor'), B('Año 1 moneda Año 2'), B('Año 2'), B('Variación')]);
    const er2 = new Map();
    if (f.fase2 && f.fase2.er) f.fase2.er.lineas.forEach(function(l){ er2.set(l.cuenta.id, l); });
    f.fase3.c1.er.lineas.forEach(function(l){
      const ref = er2.get(l.cuenta.id);
      const v2 = ref ? ref.signo * ref.ajust : null;
      filasC1.push([T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.importe1), NV(l.factor), N(l.comparativo),
        NV(v2), v2 === null ? T('—') : N(num(v2) - num(l.comparativo))]);
    });
    f.fase3.c1.er.subtotales.forEach(function(s){
      const v2 = f.fase2 && f.fase2.er ? f.fase2.er.ajust[s.clave] : null;
      filasC1.push([B(s.titulo), NB(s.valor1), T(''), NB(s.comparativo), NV(v2), v2 === null ? T('—') : N(num(v2) - num(s.comparativo))]);
    });
    filasC1.push([]);
    filasC1.push([B('Verificación de C1'), B('Resultado')]);
    f.fase3.c1.chequeos.forEach(function(c){ filasC1.push([T(c.nombre), T(c.ok ? 'Cumple' : 'Revisar'), T(c.detalle)]); });
  } else filasC1.push([T('Sin comparativos: falta el ESF del Año 1 o el factor interanual.')]);
  hojas.push({nombre:'C1 Comparativos', anchos:[52, 20, 12, 20, 20, 16], filas:filasC1});

  /* 8. Correlación */
  const filasC = [[T('CORRELACIÓN HORIZONTAL DE LOS CUATRO ESTADOS', 4)], []];
  if (f.correlacion){
    filasC.push([B('Verificación'), B('Resultado'), B('Detalle')]);
    f.correlacion.chequeos.forEach(function(c){ filasC.push([T(c.nombre), T(c.ok ? 'Cumple' : 'Revisar'), T(c.detalle)]); });
    filasC.push([]);
    filasC.push([B('ESF'), B('Año 1'), B('Año 2'), B('Variación')]);
    f.correlacion.esf.secciones.forEach(function(s){
      filasC.push([B(s.titulo.toUpperCase())]);
      s.lineas.forEach(function(l){
        filasC.push([T(l.cuenta.nombre), N(l.valor1), NV(l.valor2), l.variacion === null ? T('—') : N(l.variacion)]);
      });
    });
    filasC.push([B('TOTAL ACTIVO'), NB(f.correlacion.esf.totalActivo1), NB(f.correlacion.esf.totalActivo2),
      NB(f.correlacion.esf.totalActivo2 - f.correlacion.esf.totalActivo1)]);
    filasC.push([]);
    filasC.push([B('ERI'), B('Año 1'), B('Año 2'), B('Variación')]);
    f.correlacion.eri.lineas.forEach(function(l){
      filasC.push([T(l.cuenta.nombre), N(l.valor1), NV(l.valor2), l.variacion === null ? T('—') : N(l.variacion)]);
    });
    filasC.push([B('RESULTADO DEL EJERCICIO'), NB(f.correlacion.eri.resultado1), NB(f.correlacion.eri.resultado2),
      NB(f.correlacion.eri.resultado2 - f.correlacion.eri.resultado1)]);
    filasC.push([]);
    filasC.push([B('EMP'), B('Saldo al cierre Año 1'), B('Aportes'), B('Otras variaciones'), B('Resultado Año 2'), B('Saldo al cierre Año 2')]);
    f.correlacion.emp.filas.forEach(function(x){
      filasC.push([T(x.concepto), N(x.saldo1), N(x.aportes), N(x.otros), N(x.resultado), N(x.final)]);
    });
    filasC.push([]);
    filasC.push([B('EFE'), B('Año 1'), B('Año 2')]);
    if (f.correlacion.efe.anio1){
      filasC.push([T('Efectivo neto de operación'), N(f.correlacion.efe.anio1.operacion), N(f.correlacion.efe.anio2 ? f.correlacion.efe.anio2.operacion : 0)]);
      filasC.push([T('Efectivo neto de inversión'), N(f.correlacion.efe.anio1.inversion), N(f.correlacion.efe.anio2 ? f.correlacion.efe.anio2.inversion : 0)]);
      filasC.push([T('Efectivo neto de financiación'), N(f.correlacion.efe.anio1.financiacion), N(f.correlacion.efe.anio2 ? f.correlacion.efe.anio2.financiacion : 0)]);
      filasC.push([B('Variación neta del efectivo'), NB(f.correlacion.efe.anio1.cambioNeto), NB(f.correlacion.efe.anio2 ? f.correlacion.efe.anio2.cambioNeto : 0)]);
      filasC.push([T('Efectivo al final'), N(f.correlacion.efe.anio1.saldoFinal), N(f.correlacion.efe.anio2 ? f.correlacion.efe.anio2.saldoFinal : 0)]);
    }
  } else filasC.push([T('Sin correlación: faltan fases.')]);
  hojas.push({nombre:'Correlación', anchos:[52, 20, 20, 20, 20, 20], filas:filasC});

  return crearXLSX(hojas);
}
