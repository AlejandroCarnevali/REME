/* ================================================================ FASES
   Arquitectura de reexpresión en tres fases:

     FASE 1 · Año 1 en moneda de cierre del Año 1
       A1  Reexpresión del estado de situación financiera
       A2  Reexpresión del estado de resultados integrales
       A3  Cálculo y cuadre del REME
       A   Reportes del Año 1

     FASE 2 · Año 2 en moneda de cierre del Año 2
       B1  Arranque de saldos iniciales (ESF Año 1 × factor interanual)
       B2  Procesamiento (nuevos estratos, bajas, depreciación reexpresada)
       B3  Cálculo y cuadre del REME
       B   Reportes del Año 2

     FASE 3 · Comparativos
       C1  Reportes del Año 1 × factor interanual
       C   Reportes del Año 1 en moneda de cierre del Año 2

   La correlación horizontal conecta los cuatro estados comparativos.
   Este módulo no duplica la matemática del motor: reutiliza el submodelo
   del Año 1 con su propio cierre, de modo que cada fase queda calculada
   por el mismo motor auditado.
   ========================================================================== */

const PASOS_FLUJO = [
  {id:'a1',  fase:1, codigo:'A1', titulo:'ESF del Año 1',        detalle:'Partidas monetarias y no monetarias, estratos y deterioro'},
  {id:'a2',  fase:1, codigo:'A2', titulo:'ERI del Año 1',        detalle:'Costos, gastos y depreciación por estrato'},
  {id:'a3',  fase:1, codigo:'A3', titulo:'REME del Año 1',       detalle:'Posición monetaria, estimación y cuadre'},
  {id:'b1',  fase:2, codigo:'B1', titulo:'Arranque del Año 2',   detalle:'ESF del Año 1 por el factor interanual'},
  {id:'b2',  fase:2, codigo:'B2', titulo:'Procesamiento Año 2',  detalle:'Nuevos estratos, bajas y depreciación reexpresada'},
  {id:'b3',  fase:2, codigo:'B3', titulo:'REME del Año 2',       detalle:'Cuadre del resultado por posición monetaria'},
  {id:'c1',  fase:3, codigo:'C1', titulo:'Comparativos',         detalle:'Todas las líneas del Año 1 por el factor interanual'},
  {id:'corr',fase:3, codigo:'C',  titulo:'Correlación horizontal', detalle:'ESF, ERI, EMP y EFE comparativos'}
];

/* --------------------------------------------------------------- auxiliares */

function estadoParaCierre(estado, y){
  const e = clonar(estado);
  e.anios = (e.anios || []).filter(function(x){ return Number(x) <= Number(y); });
  e.empresa = Object.assign({}, e.empresa || {}, {cierre: finDeAnio(y)});
  return e;
}

function escalarFase(v, f){
  if (v === null || v === undefined || !finito(Number(v))) return null;
  if (f === null || f === undefined || !finito(Number(f))) return null;
  return red(Number(v) * Number(f));
}

function mapaLineasESF(esf){
  const mapa = new Map();
  if (!esf) return mapa;
  (esf.secciones || []).forEach(function(s){
    (s.lineas || []).forEach(function(l){ mapa.set(l.cuenta.id, l); });
  });
  return mapa;
}

function efectivoDeESF(esf){
  let total = 0;
  if (!esf) return 0;
  (esf.secciones || []).forEach(function(s){
    (s.lineas || []).forEach(function(l){
      if (claseFlujo(l.cuenta) === 'EFECTIVO') total = red(total + num(l.ajust));
    });
  });
  return total;
}

function efectivoDeArranque(b1){
  let total = 0;
  if (!b1) return 0;
  (b1.secciones || []).forEach(function(s){
    (s.lineas || []).forEach(function(l){
      if (claseFlujo(l.cuenta) === 'EFECTIVO') total = red(total + num(l.valor2));
    });
  });
  return total;
}

function escalarEFE(bloque, f){
  if (!bloque) return null;
  const campos = ['utilidadNeta','reme','depreciacion','reserva','adquisiciones','capital','dividendos',
    'conciliacion','operacion','inversion','financiacion','cambioNeto','saldoInicial','saldoFinal','diferencia'];
  const out = {};
  Object.keys(bloque).forEach(function(k){ out[k] = bloque[k]; });
  campos.forEach(function(k){ out[k] = escalarFase(bloque[k], f) || 0; });
  ['operacionActivos','operacionPasivos','inversionLineas','financiacionLineas'].forEach(function(k){
    out[k] = (bloque[k] || []).map(function(l){
      const c = Object.assign({}, l);
      c.monto = escalarFase(l.monto, f) || 0;
      c.cambio = escalarFase(l.cambio, f) || 0;
      return c;
    });
  });
  return out;
}

function estratosDe(modelo, anio){
  const estado = modelo.estado || {};
  const ppe = [], pat = [], cuentas = [], promedio = [];
  (modelo.ppe ? modelo.ppe.activos : []).forEach(function(a){
    if (anioDe(a.ficha.fecha) !== anio) return;
    const f = (a.factor === null || a.factor === undefined) ? 1 : a.factor;
    ppe.push({tipo:'PPE', nombre:a.ficha.nombre, categoria:a.ficha.categoria, fecha:a.ficha.fecha,
      importe:num(a.costo), factor:f, ajustado:red(num(a.costo) * f),
      dep:red(num(a.depPorAnio[anio]) * f), vida:num(a.ficha.vida)});
  });
  (modelo.patrimonio ? modelo.patrimonio.movimientos : []).forEach(function(mv){
    if (anioDe(mv.fecha) !== anio) return;
    pat.push({tipo:'PAT', nombre:mv.concepto || mv.tipo, tipoPat:mv.tipo, fecha:mv.fecha,
      importe:num(mv.monto), factor:mv.factor, ajustado:num(mv.ajustado)});
  });
  (estado.cuentas || []).forEach(function(c){
    if (c.derivada || c.rol || c.naturaleza !== 'NO_MONETARIA') return;
    if (c.metodo !== 'ORIGEN' || anioDe(c.origen) !== anio) return;
    const v = (modelo.valores && modelo.valores[anio]) ? modelo.valores[anio][c.id] : null;
    cuentas.push({tipo:'CUENTA', nombre:c.codigo + ' · ' + c.nombre, fecha:c.origen,
      importe:num(c.saldos[anio]), factor:(v ? v.factor : null), ajustado:(v ? v.ajust : 0)});
  });
  (estado.cuentas || []).forEach(function(c){
    if (c.derivada && c.derivada !== 'INVENTARIO') return;
    if (c.rol || c.naturaleza !== 'NO_MONETARIA') return;
    if (c.metodo !== 'PROMEDIO') return;
    const v = (modelo.valores && modelo.valores[anio]) ? modelo.valores[anio][c.id] : null;
    if (!v) return;
    promedio.push({tipo:'PROMEDIO', nombre:c.codigo + ' · ' + c.nombre, importe:v.hist,
      factor:v.factor, ajustado:v.ajust});
  });
  return {ppe:ppe, pat:pat, cuentas:cuentas, promedio:promedio,
    total:ppe.length + pat.length + cuentas.length + promedio.length};
}

/* --------------------------------------------------------------- arranque */

function arranqueESF(esf1, factor){
  const secciones = (esf1.secciones || []).map(function(s){
    const lineas = (s.lineas || []).map(function(l){
      return {cuenta:l.cuenta, valor1:l.ajust, factor:factor,
        valor2:escalarFase(l.ajust, factor), historico:l.hist,
        base:l.base, derivada:l.derivada};
    });
    return {id:s.id, titulo:s.titulo, grupo:s.grupo, lineas:lineas,
      total1:s.total.ajust, total2:escalarFase(s.total.ajust, factor)};
  });
  const t = function(valor){ return escalarFase(valor, factor); };
  const totalActivo2 = t(esf1.totalActivoAjust);
  const totalPasivo2 = t(esf1.totalPasivoAjust);
  const totalPatrimonio2 = t(esf1.totalPatrimonioAjust);
  return {
    factor:factor,
    secciones:secciones,
    totalActivo1:esf1.totalActivoAjust, totalActivo2:totalActivo2,
    totalPasivo1:esf1.totalPasivoAjust, totalPasivo2:totalPasivo2,
    totalPatrimonio1:esf1.totalPatrimonioAjust, totalPatrimonio2:totalPatrimonio2,
    totalPP1:esf1.totalPPAjust, totalPP2:t(esf1.totalPPAjust),
    ecuacion1:esf1.ecuacionAjust,
    ecuacion2:red(num(totalActivo2) - num(totalPasivo2) - num(totalPatrimonio2))
  };
}

/* --------------------------------------------- comparativos (Fase 3 · C1) */

function comparativoESF(esf1, esfRef, factor){
  const lineas2 = mapaLineasESF(esfRef);
  let maxDif = 0, donde = '', lineasContadas = 0;
  const secciones = (esf1.secciones || []).map(function(s){
    const s2 = (esfRef.secciones || []).filter(function(x){ return x.id === s.id; })[0];
    const lineas = (s.lineas || []).map(function(l){
      const ref = lineas2.get(l.cuenta.id);
      const comparativo = escalarFase(l.ajust, factor);
      const modelo = ref ? ref.ajust : null;
      const dif = (modelo === null || comparativo === null) ? null : red(comparativo - modelo);
      if (dif !== null){
        lineasContadas++;
        if (Math.abs(dif) > maxDif){ maxDif = Math.abs(dif); donde = l.cuenta.nombre; }
      }
      return {cuenta:l.cuenta, valor1:l.ajust, factor:factor, comparativo:comparativo,
        modelo:modelo, dif:dif, base:l.base, historico:l.hist};
    });
    const comparativoTotal = escalarFase(s.total.ajust, factor);
    const modeloTotal = s2 ? s2.total.ajust : null;
    return {id:s.id, titulo:s.titulo, grupo:s.grupo, lineas:lineas,
      total1:s.total.ajust, comparativo:comparativoTotal, modelo:modeloTotal,
      dif:(modeloTotal === null || comparativoTotal === null) ? null : red(comparativoTotal - modeloTotal)};
  });
  const totalActivo = escalarFase(esf1.totalActivoAjust, factor);
  const totalPasivo = escalarFase(esf1.totalPasivoAjust, factor);
  const totalPatrimonio = escalarFase(esf1.totalPatrimonioAjust, factor);
  const totalPP = escalarFase(esf1.totalPPAjust, factor);
  return {
    factor:factor, secciones:secciones,
    totalActivo1:esf1.totalActivoAjust, totalActivo:totalActivo, totalActivoModelo:esfRef.totalActivoAjust,
    totalPasivo1:esf1.totalPasivoAjust, totalPasivo:totalPasivo, totalPasivoModelo:esfRef.totalPasivoAjust,
    totalPatrimonio1:esf1.totalPatrimonioAjust, totalPatrimonio:totalPatrimonio,
    totalPatrimonioModelo:esfRef.totalPatrimonioAjust,
    totalPP:totalPP, totalPP1:esf1.totalPPAjust, totalPPModelo:esfRef.totalPPAjust,
    ecuacion:red(num(totalActivo) - num(totalPasivo) - num(totalPatrimonio)),
    maxDif:red(maxDif), donde:donde, lineas:lineasContadas,
    difActivo:red(num(totalActivo) - num(esfRef.totalActivoAjust)),
    difResultado:0
  };
}

function comparativoER(er1, erRef, factor){
  const porCuenta = new Map();
  (erRef.lineas || []).forEach(function(l){ porCuenta.set(l.cuenta.id, l); });
  let maxDif = 0, donde = '', lineasContadas = 0;
  const lineas = (er1.lineas || []).map(function(l){
    const ref = porCuenta.get(l.cuenta.id);
    const importe1 = red(l.signo * l.ajust);
    const comparativo = escalarFase(importe1, factor);
    const modelo = ref ? red(ref.signo * ref.ajust) : null;
    const dif = (modelo === null || comparativo === null) ? null : red(comparativo - modelo);
    if (dif !== null){
      lineasContadas++;
      if (Math.abs(dif) > maxDif){ maxDif = Math.abs(dif); donde = l.cuenta.nombre; }
    }
    return {cuenta:l.cuenta, rol:l.rol, signo:l.signo, valor1:l.ajust, importe1:importe1,
      factor:factor, comparativo:comparativo, modelo:modelo, dif:dif, base:l.base};
  });
  const subtotales = [
    ['bruto','Utilidad (pérdida) bruta'],
    ['operacional','Utilidad (pérdida) en operaciones'],
    ['antesISLR','Utilidad (pérdida) antes del I.S.L.R'],
    ['neto','Utilidad (pérdida) neta del ejercicio'],
    ['ejercicio','Resultado del ejercicio']
  ].map(function(p){
    const v1 = num(er1.ajust[p[0]]);
    const comp = escalarFase(v1, factor);
    const mod = num(erRef.ajust[p[0]]);
    return {clave:p[0], titulo:p[1], valor1:v1, comparativo:comp, modelo:mod,
      dif:red(num(comp) - mod)};
  });
  const reme = {
    valor1:num(er1.reme), comparativo:escalarFase(er1.reme, factor), modelo:num(erRef.reme),
    dif:red(num(escalarFase(er1.reme, factor)) - num(erRef.reme))
  };
  return {lineas:lineas, subtotales:subtotales, reme:reme, factor:factor,
    maxDif:red(maxDif), donde:donde, lineasContadas:lineasContadas,
    difResultado:red(num(er1.ajust.ejercicio) * factor - num(erRef.ajust.ejercicio))};
}

function comparativoEMP(emp1, emp2, factor){
  if (!emp2) return {filas:[], total:null, ok:false};
  const filas = (emp2.filas || []).map(function(f2){
    const f1 = emp1 ? (emp1.filas || []).filter(function(x){ return x.concepto === f2.concepto; })[0] : null;
    return {concepto:f2.concepto,
      saldo1:f1 ? escalarFase(f1.final, factor) : f2.inicial,
      inicial:f2.inicial, aportes:f2.aportes, otros:f2.otros,
      resultado:f2.resultado, final:f2.final,
      dif: f1 ? red(num(escalarFase(f1.final, factor)) - num(f2.inicial)) : 0};
  });
  const t1 = emp1 ? escalarFase(emp1.total.final, factor) : emp2.total.inicial;
  let maxDif = 0;
  filas.forEach(function(f){ if (f.dif !== null) maxDif = Math.max(maxDif, Math.abs(f.dif)); });
  return {filas:filas,
    total:{saldo1:t1, inicial:emp2.total.inicial, aportes:emp2.total.aportes,
      otros:emp2.total.otros, resultado:emp2.total.resultado, final:emp2.total.final,
      dif:t1 === null ? null : red(num(t1) - num(emp2.total.inicial))},
    maxDif:red(maxDif)};
}

/* ------------------------------------------------------------- cálculo */

function calcularFases(m){
  const r = {
    version: VERSION, ok:false, a1:null, a2:null, anio1:null, anio2:null,
    cierre1:null, cierre2:null, indice1:null, indice2:null, factorInteranual:null,
    fase1:null, fase2:null, fase3:null, correlacion:null,
    pasos:{}, alertas:[], chequeos:[], resumen:{}, conteos:{}
  };
  if (!m || !Array.isArray(m.anios) || !m.anios.length){
    r.pasos = pasosVacios();
    return r;
  }
  const tol = Math.max(TOLERANCIA_CUADRE, num(m.tol, TOLERANCIA_CUADRE));
  const anios = m.anios.slice();
  const a2 = anios[anios.length - 1];
  const a1 = anios.length > 1 ? anios[anios.length - 2] : null;
  r.a1 = a1; r.a2 = a2; r.anio1 = a1; r.anio2 = a2;
  r.cierre1 = a1 ? finDeAnio(a1) : null;
  r.cierre2 = m.cierre;
  r.indice1 = a1 ? indiceDe(m.mapa, r.cierre1) : null;
  r.indice2 = indiceDe(m.mapa, r.cierre2);
  r.factorInteranual = (r.indice1 !== null && r.indice2 !== null && r.indice1 > 0)
    ? r.indice2 / r.indice1 : null;

  const alerta = function(codigo, nivel, titulo, detalle, ref){
    r.alertas.push({codigo:codigo, nivel:nivel, titulo:titulo, detalle:detalle, ref:ref});
  };

  if (!a1){
    alerta('FASE_SIN_COMPARATIVO', 'warn', 'Sin ejercicio comparativo para el flujo',
      'El flujo de tres fases necesita dos ejercicios: el Año 1 (comparativo) y el Año 2 (presentación). ' +
      'Agregue un ejercicio en «Entidad y período» para habilitar las fases A1, A2, A3, B1, B2, B3 y C1.',
      'Entidad y período');
    r.pasos = pasosVacios('pendiente');
    r.resumen = {a1:null, a2:a2, estado:'pendiente', detalle:'Falta el ejercicio comparativo'};
    return r;
  }
  if (r.indice1 === null){
    alerta('FASE_INDICE_A1', 'err', 'Falta el índice de cierre del Año 1',
      'No hay ' + (m.estado.empresa.indiceNombre || 'índice') + ' para ' + periodoLargo(periodoDe(r.cierre1)) +
      ', que es la unidad de medida en la que se preparan los reportes de la Fase 1 y el factor interanual.',
      'Índices INPC › ' + periodoDe(r.cierre1));
  }
  if (r.factorInteranual === null && r.indice1 !== null){
    alerta('FASE_FACTOR_INTERANUAL', 'err', 'No se puede calcular el factor interanual',
      'El factor interanual exige el índice de cierre del Año 1 y el de la fecha de presentación del Año 2. ' +
      'Complete la serie antes de generar los comparativos.',
      'Índices INPC');
  }
  if (Number(a2) - Number(a1) !== 1){
    alerta('FASE_ANIOS_NO_CONSECUTIVOS', 'warn', 'Los ejercicios del flujo no son consecutivos',
      'El Año 1 es ' + a1 + ' y el Año 2 es ' + a2 + '. El factor interanual se calcula igual con los dos cierres, ' +
      'pero el arranque de saldos debe revisarse porque entre ambos hay más de un ejercicio.',
      'Entidad y período');
  }

  /* ---------------------------------------------------------- Fase 1 */
  let m1 = null;
  if (r.indice1 !== null){
    try {
      m1 = calcular(estadoParaCierre(m.estado, a1), {sinFases:true});
    } catch (e){
      alerta('FASE_A1_ERROR', 'err', 'No se pudo calcular el reporte del Año 1',
        'El submodelo del Año 1 produjo un error: ' + (e && e.message ? e.message : String(e)) + '.', 'Flujo › A1');
    }
  }
  if (m1){
    const esf1 = m1.esf.porAnio[a1];
    const er1 = m1.er.porAnio[a1];
    const reme1 = m1.reme.porAnio[a1];
    const emp1 = (m1.esf.emp && m1.esf.emp[a1]) ? m1.esf.emp[a1] : null;
    const efe1 = (m1.efe && m1.efe.porAnio[a1]) ? m1.efe.porAnio[a1] : null;
    const eq1 = esf1 ? Math.abs(num(esf1.ecuacionAjust)) : 999;
    r.fase1 = {
      anio:a1, cierre:r.cierre1, indice:r.indice1,
      esf:esf1, er:er1, reme:reme1, emp:emp1, efe:efe1,
      ppe:m1.ppe ? m1.ppe.porAnio[a1] : null,
      estratos:estratosDe(m1, a1),
      conteos:conteosAnio(m1, a1),
      chequeos:[
        {nombre:'Ecuación patrimonial reexpresada del Año 1', ok:eq1 <= tol,
          detalle:'Activo − pasivo − patrimonio = ' + fmt(esf1.ecuacionAjust)},
        {nombre:'Ecuación patrimonial de los datos históricos', ok:Math.abs(num(esf1.ecuacionHist)) <= tol,
          detalle:fmt(esf1.ecuacionHist)},
        {nombre:'REME reconocido en el resultado', ok:finito(reme1.aplicado),
          detalle:'REME del Año 1 = ' + fmt(reme1.aplicado)},
        {nombre:'Resultado del Año 1 reexpresado', ok:finito(er1.ajust.ejercicio),
          detalle:fmt(er1.ajust.ejercicio)}
      ]
    };
    if (eq1 > tol){
      alerta('FASE_A1_DESCUADRE', 'err', 'El ESF del Año 1 no cuadra en su moneda de cierre',
        'La ecuación patrimonial del Año ' + a1 + ' deja una diferencia de ' + fmt(esf1.ecuacionAjust) +
        '. Corrija los saldos o las fichas, o cargue los ejercicios anteriores para explicar las utilidades acumuladas. ' +
        'El sistema calcula los resultados acumulados desde los ejercicios modelados.', 'Flujo › A1');
    }
  }

  /* ---------------------------------------------------------- Fase 2 */
  const esf2 = m.esf.porAnio[a2];
  const er2 = m.er.porAnio[a2];
  const reme2 = m.reme.porAnio[a2];
  const emp2 = (m.esf.emp && m.esf.emp[a2]) ? m.esf.emp[a2] : null;
  const efe2 = (m.efe && m.efe.porAnio[a2]) ? m.efe.porAnio[a2] : null;
  let b1 = null, b2 = null;
  if (r.fase1 && r.factorInteranual !== null){
    b1 = arranqueESF(r.fase1.esf, r.factorInteranual);
    b2 = procesarAnio2(m, a1, a2, r.factorInteranual, b1, esf2, er2, emp2, tol);

    if (Math.abs(num(b1.ecuacion2)) > tol){
      alerta('FASE_B1_DESCUADRE', 'err', 'El arranque del Año 2 no cuadra',
        'Al multiplicar el ESF del Año 1 por el factor interanual la ecuación deja ' + fmt(b1.ecuacion2) +
        '. Revise los índices de cierre y las partidas del Año 1.', 'Flujo › B1');
    }
    if (b2 && !b2.ppe.ok){
      alerta('FASE_PPE_ARRANQUE', 'err', 'La propiedad, planta y equipo no cierra en el Año 2',
        'Apertura + altas − bajas − depreciación del ejercicio no coincide con el cierre por ' +
        fmt(b2.ppe.diferencia) + '. Revise las fichas de PPE y las bajas del Año ' + a2 + '.', 'Flujo › B2');
    }
    if (b2 && !b2.patrimonio.ok){
      alerta('FASE_PAT_ARRANQUE', 'err', 'El patrimonio no cierra en el Año 2',
        'Saldo inicial + aportes + otras variaciones + resultado no coincide con el patrimonio final por ' +
        fmt(b2.patrimonio.diferencia) + '. Revise las fichas de patrimonio.', 'Flujo › B2');
    }
  }
  r.fase2 = {
    anio:a2, cierre:r.cierre2, indice:r.indice2,
    esf:esf2, er:er2, reme:reme2, emp:emp2, efe:efe2,
    b1:b1, b2:b2, conteos:conteosAnio(m, a2),
    chequeos:[
      {nombre:'ESF del Año 2 reexpresado', ok:Math.abs(num(esf2.ecuacionAjust)) <= tol,
        detalle:'Ecuación = ' + fmt(esf2.ecuacionAjust)},
      {nombre:'Arranque de saldos del Año 2', ok:b1 ? Math.abs(num(b1.ecuacion2)) <= tol : false,
        detalle:b1 ? 'Ecuación del arranque = ' + fmt(b1.ecuacion2) : 'Sin factor interanual'},
      {nombre:'Cierre de la PPE del Año 2', ok:b2 ? b2.ppe.ok : false,
        detalle:b2 ? 'Diferencia = ' + fmt(b2.ppe.diferencia) : 'Sin procesamiento'},
      {nombre:'Cierre del patrimonio del Año 2', ok:b2 ? b2.patrimonio.ok : false,
        detalle:b2 ? 'Diferencia = ' + fmt(b2.patrimonio.diferencia) : 'Sin procesamiento'}
    ]
  };

  /* ---------------------------------------------------------- Fase 3 */
  let c1 = null;
  if (r.fase1 && r.factorInteranual !== null){
    const esfA1 = m.esf.porAnio[a1];
    const erA1 = m.er.porAnio[a1];
    const cEsf = comparativoESF(r.fase1.esf, esfA1, r.factorInteranual);
    const cEr = comparativoER(r.fase1.er, erA1, r.factorInteranual);
    // La tolerancia crece con el factor: al multiplicar una cifra redondeada a
    // centavos por un factor grande, el error de redondeo también se amplifica.
    const tolC1 = Math.max(tol, Math.abs(num(r.factorInteranual)) * 0.0051);
    c1 = {esf:cEsf, er:cEr, factor:r.factorInteranual, tol:tolC1,
      ok:(cEsf.maxDif <= tolC1 && Math.abs(num(cEsf.difActivo)) <= tolC1 && cEr.maxDif <= tolC1),
      chequeos:[
        {nombre:'Comparativos del ESF línea por línea', ok:cEsf.maxDif <= tolC1,
          detalle:'Diferencia máxima ' + fmt(cEsf.maxDif) + (cEsf.donde ? ' en ' + cEsf.donde : '') + ' · tolerancia ' + fmt(tolC1)},
        {nombre:'Total del activo comparativo', ok:Math.abs(num(cEsf.difActivo)) <= tolC1,
          detalle:'Diferencia ' + fmt(cEsf.difActivo) + ' · tolerancia ' + fmt(tolC1)},
        {nombre:'Comparativos del ERI línea por línea', ok:cEr.maxDif <= tolC1,
          detalle:'Diferencia máxima ' + fmt(cEr.maxDif) + (cEr.donde ? ' en ' + cEr.donde : '') + ' · tolerancia ' + fmt(tolC1)},
        {nombre:'Resultado comparativo del Año 1', ok:Math.abs(num(cEr.difResultado)) <= tolC1,
          detalle:'Diferencia ' + fmt(cEr.difResultado)}
      ]};
    if (!c1.ok){
      alerta('FASE_C1_DESCUADRE', 'err', 'Los comparativos del Año 1 no reproducen el reporte del Año 2',
        'Al multiplicar todas las líneas del Año 1 por el factor interanual hay diferencias de hasta ' +
        fmt(Math.max(cEsf.maxDif, cEr.maxDif)) + '. Revise los índices y los redondeos de las partidas.',
        'Flujo › C1');
    }
  }
  r.fase3 = c1 ? {anio1:a1, anio2:a2, factor:r.factorInteranual, c1:c1, chequeos:c1.chequeos} : null;

  /* ------------------------------------------------- correlación horizontal */
  let correlacion = null;
  if (r.fase1 && r.fase2 && b1 && c1 && emp2){
    correlacion = correlacionHorizontal(m, r, b1, c1, esf2, er2, emp2, efe2, tol);
    r.correlacion = correlacion;
    if (!correlacion.ok){
      const fallos = correlacion.chequeos.filter(function(c){ return !c.ok; }).map(function(c){ return c.nombre; });
      alerta('FASE_ARTICULACION', 'err', 'La correlación horizontal no articula',
        'Estos controles no cierran: ' + fallos.join('; ') + '. Revise la fase indicada antes de emitir los estados comparativos.',
        'Flujo › Correlación horizontal');
    }
  }

  /* ------------------------------------------------------------- pasos */
  const eqA2 = Math.abs(num(esf2.ecuacionAjust)) <= tol;
  r.pasos = {
    a1: pasoEstado(r.fase1 && r.fase1.chequeos[0].ok ? 'ok' : (r.fase1 ? 'err' : 'pendiente'),
      r.fase1 ? 'Activo ' + fmt(r.fase1.esf.totalActivoAjust) : 'Falta el índice del Año 1'),
    a2: pasoEstado(r.fase1 && r.fase1.er ? 'ok' : 'pendiente',
      r.fase1 && r.fase1.er ? 'Resultado ' + fmt(r.fase1.er.ajust.ejercicio) : 'Pendiente'),
    a3: pasoEstado(r.fase1 && finito(r.fase1.reme.aplicado) ? 'ok' : 'pendiente',
      r.fase1 ? 'REME ' + fmt(r.fase1.reme.aplicado) : 'Pendiente'),
    b1: pasoEstado(b1 && Math.abs(num(b1.ecuacion2)) <= tol ? 'ok' : (b1 ? 'err' : 'pendiente'),
      b1 ? 'Arranque ' + fmt(b1.totalActivo2) : 'Falta el factor interanual'),
    b2: pasoEstado(b2 && b2.ppe.ok && b2.patrimonio.ok ? 'ok' : (b2 ? 'err' : 'pendiente'),
      b2 ? b2.altas.length + ' alta(s) · ' + b2.bajas.length + ' baja(s)' : 'Pendiente'),
    b3: pasoEstado(eqA2 ? 'ok' : 'err', 'REME ' + fmt(reme2.aplicado)),
    c1: pasoEstado(r.fase3 && c1 && c1.ok ? 'ok' : (c1 ? 'err' : 'pendiente'),
      c1 ? 'Factor ' + factorTxt(r.factorInteranual) : 'Pendiente'),
    corr: pasoEstado(correlacion && correlacion.ok ? 'ok' : (correlacion ? 'err' : 'pendiente'),
      correlacion ? correlacion.chequeos.filter(function(c){ return c.ok; }).length + '/' + correlacion.chequeos.length + ' controles' : 'Pendiente')
  };

  const errs = r.alertas.filter(function(a){ return a.nivel === 'err'; }).length;
  const warns = r.alertas.filter(function(a){ return a.nivel === 'warn'; }).length;
  const baseErr = (m.alertas || []).filter(function(a){
    return a.nivel === 'err' && String(a.codigo || '').indexOf('FASE_') !== 0;
  }).length;
  const baseWarn = (m.alertas || []).filter(function(a){
    return a.nivel === 'warn' && String(a.codigo || '').indexOf('FASE_') !== 0;
  }).length;
  r.resumen = {
    a1:a1, a2:a2, factor:r.factorInteranual, indice1:r.indice1, indice2:r.indice2,
    activo1:r.fase1 ? r.fase1.esf.totalActivoAjust : null,
    activo2:esf2 ? esf2.totalActivoAjust : null,
    activoComparativo:c1 ? c1.esf.totalActivo : null,
    pasivo2:esf2 ? esf2.totalPasivoAjust : null,
    patrimonio1:r.fase1 ? r.fase1.esf.totalPatrimonioAjust : null,
    patrimonio2:esf2 ? esf2.totalPatrimonioAjust : null,
    reme1:r.fase1 ? r.fase1.reme.aplicado : null,
    reme2:reme2 ? reme2.aplicado : null,
    resultado1:r.fase1 ? r.fase1.er.ajust.ejercicio : null,
    resultado2:er2 ? er2.ajust.ejercicio : null,
    resultadoComparativo:(c1 && c1.er.subtotales[4]) ? c1.er.subtotales[4].comparativo : null,
    errores:errs + baseErr, advertencias:warns + baseWarn,
    erroresFase:errs, advertenciasFase:warns, erroresBase:baseErr, advertenciasBase:baseWarn,
    estado:(errs + baseErr) ? 'err' : ((warns + baseWarn) ? 'warn' : 'ok')
  };
  r.chequeos = (r.fase1 ? r.fase1.chequeos : []).concat(c1 ? c1.chequeos : []).concat(correlacion ? correlacion.chequeos : []);
  r.ok = (errs + baseErr) === 0 && !!(correlacion && correlacion.ok);
  return r;
}

function pasoEstado(estado, detalle){
  return {estado:estado || 'pendiente', detalle:detalle || ''};
}

function pasosVacios(estado){
  const out = {};
  PASOS_FLUJO.forEach(function(p){ out[p.id] = {estado:estado || 'pendiente', detalle:''}; });
  return out;
}

function conteosAnio(modelo, anio){
  const estado = modelo.estado || {};
  let conSaldo = 0;
  (estado.cuentas || []).forEach(function(c){
    if (c.derivada) return;
    const v = c.saldos ? c.saldos[anio] : undefined;
    if (v !== undefined && v !== null && v !== '') conSaldo++;
  });
  let activos = 0, movimientos = 0;
  (modelo.ppe ? modelo.ppe.activos : []).forEach(function(a){
    if (esFecha(a.ficha.fecha) && anioDe(a.ficha.fecha) <= anio) activos++;
  });
  (modelo.patrimonio ? modelo.patrimonio.movimientos : []).forEach(function(mv){
    if (esFecha(mv.fecha) && anioDe(mv.fecha) <= anio) movimientos++;
  });
  const sinOrigen = (estado.cuentas || []).filter(function(c){
    return !c.derivada && !c.rol && c.naturaleza === 'NO_MONETARIA' && c.metodo === 'ORIGEN' && !c.origen;
  }).length;
  return {cuentasConSaldo:conSaldo, activos:activos, movimientos:movimientos, sinOrigen:sinOrigen};
}

/* ------------------------------------------------ procesamiento del Año 2 */

function procesarAnio2(m, a1, a2, factor, b1, esf2, er2, emp2, tolCuadre){
  const altas = [], bajas = [];
  (m.ppe ? m.ppe.activos : []).forEach(function(a){
    const anioAdq = anioDe(a.ficha.fecha);
    const anioBaja = a.ficha.baja ? anioDe(a.ficha.baja) : null;
    const f = (a.factor === null || a.factor === undefined) ? 1 : a.factor;
    if (anioAdq === a2){
      altas.push({nombre:a.ficha.nombre, categoria:a.ficha.categoria, fecha:a.ficha.fecha,
        costo:num(a.costo), factor:f, costoAjustado:red(num(a.costo) * f),
        dep:num(a.depPorAnio[a2]), depAjustada:red(num(a.depPorAnio[a2]) * f), vida:num(a.ficha.vida)});
    }
    if (anioBaja === a2){
      const base = (anioAdq === a2) ? red(num(a.costo) * f) : num(a.netoAjustPorAnio[a1]);
      const dep = num(a.depAjustPorAnio[a2]);
      bajas.push({nombre:a.ficha.nombre, fecha:a.ficha.baja, fechaAdquisicion:a.ficha.fecha,
        costo:num(a.costo), netoAnterior:base, depEjercicio:dep,
        importe:red(base - dep)});
    }
  });
  const estratos = estratosDe(m, a2);
  const altasTotal = altas.reduce(function(s, x){ return red(s + x.costoAjustado); }, 0);
  const bajasTotal = bajas.reduce(function(s, x){ return red(s + x.importe); }, 0);
  const apertura = num(m.ppe.porAnio[a1].netoAjust);
  const cierre = num(m.ppe.porAnio[a2].netoAjust);
  const dep = num(m.ppe.porAnio[a2].depAjustEjercicio);
  const difPpe = red(apertura + altasTotal - bajasTotal - dep - cierre);
  const tol = Math.max(TOLERANCIA_CUADRE, num(m.tol, TOLERANCIA_CUADRE), num(tolCuadre, TOLERANCIA_CUADRE));
  const tolPpe = Math.max(tol, Math.abs(num(factor)) * 0.01);

  const pat = emp2 ? {
    inicial:num(emp2.total.inicial), aportes:num(emp2.total.aportes),
    otros:num(emp2.total.otros), resultado:num(emp2.total.resultado),
    final:num(emp2.total.final),
    diferencia:red(num(emp2.total.inicial) + num(emp2.total.aportes) + num(emp2.total.otros) +
      num(emp2.total.resultado) - num(emp2.total.final)),
    ok:Math.abs(num(emp2.total.inicial) + num(emp2.total.aportes) + num(emp2.total.otros) +
      num(emp2.total.resultado) - num(emp2.total.final)) <= tol
  } : {inicial:0, aportes:0, otros:0, resultado:0, final:0, diferencia:0, ok:false};

  return {
    altas:altas, bajas:bajas, estratos:estratos,
    depreciacion:{hist:num(m.ppe.porAnio[a2].depEjercicio), ajust:dep},
    ppe:{apertura:apertura, altas:altasTotal, bajas:bajasTotal, depreciacion:dep,
      cierre:cierre, diferencia:difPpe, tolerance:tolPpe, ok:Math.abs(difPpe) <= tolPpe},
    patrimonio:pat,
    esf:{activo1:num(b1.totalActivo2), activo2:num(esf2.totalActivoAjust),
      pasivo1:num(b1.totalPasivo2), pasivo2:num(esf2.totalPasivoAjust),
      patrimonio1:num(b1.totalPatrimonio2), patrimonio2:num(esf2.totalPatrimonioAjust),
      variacionActivo:red(num(esf2.totalActivoAjust) - num(b1.totalActivo2))},
    resultado:{hist:num(er2.hist.ejercicio), ajust:num(er2.ajust.ejercicio), reme:num(er2.reme)}
  };
}

/* ------------------------------------------------ correlación horizontal */

function correlacionHorizontal(m, r, b1, c1, esf2, er2, emp2, efe2, tol){
  const emp1 = r.fase1.emp;
  const empComp = comparativoEMP(emp1, emp2, r.factorInteranual);
  const efe1c = escalarEFE(r.fase1.efe ? r.fase1.efe.ajust : null, r.factorInteranual);
  const efe2b = efe2 ? efe2.ajust : null;
  const efectivoC1 = efectivoDeArranque(b1);
  const efectivo2 = efectivoDeESF(esf2);
  const seccionesESF = (c1.esf.secciones || []).map(function(s){
    const s2 = (esf2.secciones || []).filter(function(x){ return x.id === s.id; })[0];
    const lineas = (s.lineas || []).map(function(l){
      const l2 = s2 ? (s2.lineas || []).filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
      const v2 = l2 ? l2.ajust : null;
      const dif = (v2 === null) ? null : red(v2 - num(l.comparativo));
      return {cuenta:l.cuenta, valor1:l.comparativo, valor2:v2, variacion:dif,
        pct:(dif === null || !num(l.comparativo)) ? null : dif / Math.abs(num(l.comparativo))};
    });
    const total1 = s.comparativo;
    const total2 = s2 ? s2.total.ajust : null;
    return {id:s.id, titulo:s.titulo, grupo:s.grupo, lineas:lineas,
      total1:total1, total2:total2,
      variacion:(total2 === null) ? null : red(num(total2) - num(total1)),
      pct:(total2 === null || !num(total1)) ? null : (num(total2) - num(total1)) / Math.abs(num(total1))};
  });
  const seccionesER = (c1.er.lineas || []).map(function(l){
    return {cuenta:l.cuenta, rol:l.rol, valor1:l.comparativo, valor2:l.modelo,
      variacion:(l.modelo === null) ? null : red(num(l.modelo) - num(l.comparativo)),
      pct:(l.modelo === null || !num(l.comparativo)) ? null : (num(l.modelo) - num(l.comparativo)) / Math.abs(num(l.comparativo))};
  });

  const chequeos = [];
  const check = function(nombre, ok, detalle){
    chequeos.push({nombre:nombre, ok:!!ok, detalle:detalle});
  };
  check('ESF del Año 2 cuadrado', Math.abs(num(esf2.ecuacionAjust)) <= tol,
    'Activo − pasivo − patrimonio = ' + fmt(esf2.ecuacionAjust));
  check('ESF comparativo del Año 1 cuadrado', Math.abs(num(c1.esf.ecuacion)) <= tol,
    'Activo − pasivo − patrimonio = ' + fmt(c1.esf.ecuacion));
  check('Arranque B1 igual a comparativos C1', Math.abs(num(b1.totalActivo2) - num(c1.esf.totalActivo)) <= tol,
    'B1 ' + fmt(b1.totalActivo2) + ' vs C1 ' + fmt(c1.esf.totalActivo));
  check('Patrimonio del Año 2 cierra contra el ESF', Math.abs(num(emp2.total.final) - num(esf2.totalPatrimonioAjust)) <= tol,
    'EMP ' + fmt(emp2.total.final) + ' vs ESF ' + fmt(esf2.totalPatrimonioAjust));
  check('Patrimonio abre en el saldo comparativo del Año 1', Math.abs(num(emp2.total.inicial) - num(c1.esf.totalPatrimonio)) <= tol,
    'EMP ' + fmt(emp2.total.inicial) + ' vs C1 ' + fmt(c1.esf.totalPatrimonio));
  check('Flujo de efectivo abre con el efectivo comparativo', Math.abs(num(efe2b ? efe2b.saldoInicial : 0) - efectivoC1) <= tol,
    'EFE ' + fmt(efe2b ? efe2b.saldoInicial : 0) + ' vs caja C1 ' + fmt(efectivoC1));
  check('Flujo de efectivo cierra con el efectivo del ESF', Math.abs(num(efe2b ? efe2b.saldoFinal : 0) - efectivo2) <= tol,
    'EFE ' + fmt(efe2b ? efe2b.saldoFinal : 0) + ' vs caja ' + fmt(efectivo2));
  check('Flujo comparativo del Año 1 cierra en caja', !efe1c || Math.abs(num(efe1c.saldoFinal) - efectivoC1) <= tol,
    'EFE Año 1 ' + fmt(efe1c ? efe1c.saldoFinal : 0) + ' vs caja C1 ' + fmt(efectivoC1));
  check('Resultado del Año 2 igual al movimiento del patrimonio', Math.abs(num(er2.ajust.ejercicio) - num(emp2.total.resultado)) <= tol,
    'ERI ' + fmt(er2.ajust.ejercicio) + ' vs EMP ' + fmt(emp2.total.resultado));
  check('Reserva del Año 2 dentro del patrimonio', Math.abs(num(er2.sub.reserva.ajust) - num(m.patrimonio.tipos.RESERVA.porAnio[r.a2].movAjust)) <= tol,
    'ERI ' + fmt(er2.sub.reserva.ajust) + ' vs ficha ' + fmt(m.patrimonio.tipos.RESERVA.porAnio[r.a2].movAjust));
  check('REME del Año 2 aplicado en el modelo', Math.abs(num(er2.reme) - num(r.fase2.reme.aplicado)) <= tol,
    'ERI ' + fmt(er2.reme) + ' vs REME ' + fmt(r.fase2.reme.aplicado));
  check('Factor interanual = INPC cierre Año 2 ÷ INPC cierre Año 1',
    r.factorInteranual !== null && Math.abs(r.factorInteranual - (r.indice2 / r.indice1)) < 1e-9,
    factorTxt(r.factorInteranual) + ' = ' + fmt(r.indice2, 4) + ' ÷ ' + fmt(r.indice1, 4));
  check('EFE comparativo del Año 1 cuadrado', !efe1c || Math.abs(num(efe1c.diferencia)) <= tol,
    'Diferencia del flujo ' + fmt(efe1c ? efe1c.diferencia : 0));
  check('EFE del Año 2 cuadrado', !efe2b || Math.abs(num(efe2b.diferencia)) <= tol,
    'Diferencia del flujo ' + fmt(efe2b ? efe2b.diferencia : 0));

  return {
    factor:r.factorInteranual,
    esf:{secciones:seccionesESF, totalActivo1:num(c1.esf.totalActivo), totalActivo2:num(esf2.totalActivoAjust),
      totalPasivo1:num(c1.esf.totalPasivo), totalPasivo2:num(esf2.totalPasivoAjust),
      totalPatrimonio1:num(c1.esf.totalPatrimonio), totalPatrimonio2:num(esf2.totalPatrimonioAjust),
      totalPP1:num(c1.esf.totalPP), totalPP2:num(esf2.totalPPAjust)},
    eri:{lineas:seccionesER, subtotales:c1.er.subtotales,
      subtotales2:{bruto:num(er2.ajust.bruto), operacional:num(er2.ajust.operacional),
        antesISLR:num(er2.ajust.antesISLR), neto:num(er2.ajust.neto), ejercicio:num(er2.ajust.ejercicio)},
      reme:c1.er.reme, reme2:num(er2.reme),
      resultado1:num(c1.er.subtotales[4] ? c1.er.subtotales[4].comparativo : 0),
      resultado2:num(er2.ajust.ejercicio)},
    emp:empComp,
    efe:{anio1:efe1c, anio2:efe2b, efectivo1:efectivoC1, efectivo2:efectivo2},
    chequeos:chequeos,
    ok:chequeos.every(function(c){ return c.ok; })
  };
}
