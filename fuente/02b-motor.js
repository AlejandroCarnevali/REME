/* ================================================================ CÁLCULO */

function calcular(estadoOriginal, opciones){
  const estado = normalizarEstado(estadoOriginal);
  const alertas = [];
  const tol = Math.max(TOLERANCIA_CUADRE, num(estado.parametros.tolerancia, TOLERANCIA_CUADRE));
  const cierre = estado.empresa.cierre;
  const anios = estado.anios.slice();
  const modelo = {
    version: VERSION, estado: estado, cierre: cierre, anios: anios, tol: tol,
    alertas: alertas, ok: false, metodoREME: estado.parametros.metodoREME
  };

  if (!anios.length){
    alertas.push({codigo:'SIN_ANIOS', nivel:'err', titulo:'No hay ejercicios económicos',
      detalle:'Agregue al menos un ejercicio (año) en la pestaña Entidad para poder reexpresar.', ref:'Entidad'});
    return modelo;
  }
  if (!esFecha(cierre)){
    alertas.push({codigo:'CIERRE_INVALIDO', nivel:'err', titulo:'Fecha de presentación no válida',
      detalle:'La fecha de cierre «' + (cierre || '') + '» no es una fecha válida (AAAA-MM-DD).', ref:'Entidad'});
    return modelo;
  }
  if (anioDe(cierre) !== anios[anios.length - 1]){
    alertas.push({codigo:'CIERRE_ANIO', nivel:'warn', titulo:'El cierre no coincide con el último ejercicio',
      detalle:'La fecha de presentación (' + fechaCorta(cierre) + ') pertenece a ' + anioDe(cierre) + ' y el último ejercicio del modelo es ' + anios[anios.length - 1] + '.',
      ref:'Entidad'});
  }

  /* ---------------------------------------------------------- índices */
  const mapa = mapaIndices(estado.indices);
  const cobertura = coberturaIndices(mapa, anios);
  modelo.mapa = mapa;
  modelo.cobertura = cobertura;
  modelo.indiceCierre = indiceDe(mapa, cierre);

  if (!mapa.size){
    alertas.push({codigo:'SIN_INDICES', nivel:'err', titulo:'No hay índices de precios cargados',
      detalle:'Cargue la serie del INPC (o del índice general de precios que corresponda) en la pestaña Índices.', ref:'Índices INPC'});
  } else if (modelo.indiceCierre === null){
    alertas.push({codigo:'CIERRE_SIN_INDICE', nivel:'err', titulo:'Falta el índice de la fecha de presentación',
      detalle:'No hay INPC para ' + periodoLargo(periodoDe(cierre)) + ', que es la fecha a la cual deben expresarse todos los saldos.', ref:'Índices INPC'});
  }
  cobertura.faltantes.forEach(function(y){
    alertas.push({codigo:'INDICE_ANIO_FALTANTE', nivel:'err', titulo:'Ejercicio sin índices',
      detalle:'No hay ningún índice cargado para ' + y + '; los factores promedio de ese ejercicio no pueden calcularse.', ref:'Índices INPC'});
  });
  cobertura.incompletos.forEach(function(x){
    alertas.push({codigo:'INDICE_ANIO_INCOMPLETO', nivel:'warn', titulo:'Ejercicio con serie incompleta',
      detalle:'El ejercicio ' + x.anio + ' tiene ' + x.meses + ' de 12 meses con índice. El índice promedio se calculó con los meses disponibles.', ref:'Índices INPC'});
  });
  const clavesIdx = Array.from(mapa.keys()).sort();
  for (let i = 0; i < clavesIdx.length; i++){
    const k = clavesIdx[i], v = mapa.get(k);
    if (!(v > 0)){
      alertas.push({codigo:'INDICE_INVALIDO', nivel:'err', titulo:'Índice no positivo',
        detalle:'El índice de ' + periodoLargo(k) + ' es ' + fmt(v, 2) + '. Un INPC debe ser mayor que cero.', ref:'Índices INPC › ' + k});
    }
    if (i > 0 && v > 0 && mapa.get(clavesIdx[i - 1]) > 0 && v < mapa.get(clavesIdx[i - 1])){
      alertas.push({codigo:'INDICE_DECRECIENTE', nivel:'warn', titulo:'El índice disminuyó',
        detalle:'El índice pasó de ' + fmt(mapa.get(clavesIdx[i - 1]), 2) + ' en ' + periodoLargo(clavesIdx[i - 1]) + ' a ' + fmt(v, 2) + ' en ' + periodoLargo(k) + ' (deflación). Verifique la serie.',
        ref:'Índices INPC › ' + k});
    }
  }

  /* ---------------------------------------------------------- factores */
  const anioCierre = anioDe(cierre);
  function cierreDeAnio(y){ return (y === anioCierre) ? cierre : finDeAnio(y); }
  const F = {prom:{}, int:{}, propio:{}, infl:{}};
  anios.forEach(function(y){
    F.prom[y] = factorPromedioAnio(mapa, cierre, y);
    F.int[y] = factorEntre(mapa, cierre, cierreDeAnio(y));
    F.propio[y] = factorPromedioAnio(mapa, cierreDeAnio(y), y);
    F.infl[y] = inflacionAnual(mapa, y);
  });
  modelo.factores = F;
  modelo.cierreDeAnio = cierreDeAnio;
  modelo.inflacionAcumulada = (indiceDe(mapa, cierre) !== null && clavesIdx.length)
    ? indiceDe(mapa, cierre) / mapa.get(clavesIdx[0]) - 1 : null;

  /* ---------------------------------------------------------- PPE */
  const ppe = calcularPPE(estado, mapa, cierre, anios, alertas, tol);
  modelo.ppe = ppe;

  /* ------------------------------------------------------ patrimonio */
  const pat = calcularPatrimonio(estado, mapa, cierre, anios, alertas);
  modelo.patrimonio = pat;

  /* ------------------------------------------------ cuentas del ESF */
  const sinOrigenAvisado = {};
  function factorDeCuenta(c, y){
    if (c.metodo === 'SIN_AJUSTE'){
      const f = factorEntre(mapa, cierre, cierreDeAnio(y));
      if (f === null){
        return {f:1, base:'Monetaria: falta el índice del cierre del ejercicio', falta:true};
      }
      return {f:f, base:(y === anioCierre)
        ? 'Monetaria: ya está en la unidad de cierre'
        : 'Monetaria: factor interanual a la unidad de ' + fechaCorta(cierre), falta:false};
    }
    if (c.metodo === 'ORIGEN'){
      if (!c.origen){
        if (!sinOrigenAvisado[c.id]){
          sinOrigenAvisado[c.id] = true;
          alertas.push({codigo:'SIN_ORIGEN', nivel:'err', titulo:'Cuenta no monetaria sin fecha de origen',
            detalle:'«' + c.nombre + '» se ajusta por origen pero no tiene fecha de origen; se presenta sin ajuste.',
            ref:'Plan de cuentas › ' + c.nombre});
        }
        return {f:1, base:'Sin origen (no ajustada)', falta:true};
      }
      const f = factorEntre(mapa, cierre, c.origen);
      if (f === null){
        alertas.push({codigo:'ORIGEN_SIN_INDICE', nivel:'err', titulo:'Falta el índice de la fecha de origen',
          detalle:'«' + c.nombre + '» tiene origen ' + periodoLargo(c.origen) + ' sin INPC cargado.',
          ref:'Plan de cuentas › ' + c.nombre});
        return {f:1, base:'Sin índice (no ajustada)', falta:true};
      }
      return {f:f, base:'Cierre / origen (' + periodoLargo(c.origen) + ')', falta:false};
    }
    const f = factorPromedioAnio(mapa, cierre, y);
    if (f === null){
      return {f:1, base:'Sin índice promedio', falta:true};
    }
    return {f:f, base:'Cierre / promedio ' + y, falta:false};
  }

  function valorCuenta(c, y){
    let hist = 0, ajust = 0, f = null, base = '', derivada = !!c.derivada, falta = false;
    if (c.derivada === 'PPE'){
      const cat = ppe.cats[c.categoriaPPE] ? ppe.cats[c.categoriaPPE][y] : null;
      hist = cat ? cat.neto : 0;
      ajust = cat ? cat.netoAjust : 0;
      f = hist !== 0 ? ajust / hist : null;
      base = 'Fichas de PPE (costo y depreciación por activo)';
    } else if (c.derivada === 'PAT'){
      const t = pat.tipos[c.tipoPatrimonio] || pat.tipos.OTRO;
      hist = t.porAnio[y].hist;
      ajust = t.porAnio[y].ajust;
      f = hist !== 0 ? ajust / hist : null;
      base = 'Fichas de patrimonio (fecha de cada movimiento)';
    } else if (c.derivada === 'RE'){
      hist = modelo.re[y].hist;
      ajust = modelo.re[y].ajust;
      f = hist !== 0 ? ajust / hist : null;
      base = 'Acumulación de resultados reexpresados';
    } else {
      hist = num(c.saldos[y]);
      const r = factorDeCuenta(c, y);
      f = r.f; base = r.base; falta = r.falta;
      ajust = red(hist * f);
    }
    return {cuenta:c, y:y, hist:red(hist), ajust:red(ajust), factor:f, base:base, derivada:derivada, sinIndice:falta};
  }

  /* --------------------------------------------------------- Estado de resultados (sin REME) */
  const er = {porAnio:{}, lineas:[]};
  anios.forEach(function(y){
    const lineas = [];
    estado.cuentas.forEach(function(c){
      if (!c.rol) return;
      let hist = 0, ajust = 0, f = null, base = '', derivada = !!c.derivada;
      if (c.derivada === 'DEPRECIACION'){
        hist = ppe.porAnio[y].depEjercicio;
        ajust = ppe.porAnio[y].depAjustEjercicio;
        f = hist !== 0 ? ajust / hist : null;
        base = 'Fichas de PPE (factor de origen de cada activo)';
      } else if (c.derivada === 'INV_INICIAL'){
        const inv = estado.cuentas.filter(function(x){ return x.derivada === 'INVENTARIO'; })[0];
        const idx = anios.indexOf(y);
        const prevY = idx > 0 ? anios[idx - 1] : null;
        if (inv && prevY !== null){
          const v = valorCuenta(inv, prevY);
          hist = num(c.saldos[y]);
          ajust = v.ajust;
          f = hist !== 0 ? ajust / hist : null;
          base = 'Inventario final de ' + prevY + ' reexpresado con el INPC promedio de ese ejercicio';
        } else {
          hist = num(c.saldos[y]);
          const r = factorDeCuenta(c, y);
          f = r.f; base = r.base;
          ajust = red(hist * f);
        }
      } else if (c.derivada === 'INV_FINAL'){
        const inv = estado.cuentas.filter(function(x){ return x.derivada === 'INVENTARIO'; })[0];
        const v = inv ? valorCuenta(inv, y) : {hist:0, ajust:0};
        hist = v.hist; ajust = v.ajust;
        f = hist !== 0 ? ajust / hist : null;
        base = 'Inventario final del ESF (misma cifra en ambos estados)';
      } else if (c.rol === 'RESERVA'){
        const t = pat.tipos.RESERVA.porAnio[y];
        hist = t.movHist; ajust = t.movAjust;
        f = hist !== 0 ? ajust / hist : null;
        base = 'Fichas de patrimonio (apropiación del ejercicio)';
      } else {
        hist = num(c.saldos[y]);
        const r = factorDeCuenta(c, y);
        f = r.f; base = r.base;
        ajust = red(hist * f);
      }
      lineas.push({cuenta:c, id:c.id, rol:c.rol, signo:c.signo || 1, hist:red(hist), ajust:red(ajust),
        factor:f, base:base, derivada:derivada, etiqueta:c.nombre});
    });

    const g = {};
    ROLES_ER.forEach(function(r){
      g[r.id] = {hist:0, ajust:0, lineas:[]};
    });
    lineas.forEach(function(l){
      if (!g[l.rol]) g[l.rol] = {hist:0, ajust:0, lineas:[]};
      g[l.rol].hist = red(g[l.rol].hist + l.signo * l.hist);
      g[l.rol].ajust = red(g[l.rol].ajust + l.signo * l.ajust);
      g[l.rol].lineas.push(l);
    });

    const sub = {};
    sub.ingresos = g.INGRESO || {hist:0, ajust:0};
    sub.costo = g.COSTO || {hist:0, ajust:0};
    sub.gastos = g.GASTO || {hist:0, ajust:0};
    sub.financiero = g.FINANCIERO || {hist:0, ajust:0};
    sub.otrosIngresos = g.OTRO_INGRESO || {hist:0, ajust:0};
    sub.otrosEgresos = g.OTRO_EGRESO || {hist:0, ajust:0};
    sub.islr = g.ISLR || {hist:0, ajust:0};
    sub.reserva = g.RESERVA || {hist:0, ajust:0};

    const h = {}, a = {};
    h.bruto = red(sub.ingresos.hist - sub.costo.hist);
    a.bruto = red(sub.ingresos.ajust - sub.costo.ajust);
    h.operacional = red(h.bruto - sub.gastos.hist);
    a.operacional = red(a.bruto - sub.gastos.ajust);
    h.otros = red(sub.otrosIngresos.hist - sub.otrosEgresos.hist);
    a.otros = red(sub.otrosIngresos.ajust - sub.otrosEgresos.ajust);
    h.sinReme = red(h.operacional + sub.financiero.hist + h.otros - sub.islr.hist);
    a.sinReme = red(a.operacional + sub.financiero.ajust + a.otros - sub.islr.ajust);
    h.ejercicioSinReme = red(h.sinReme - sub.reserva.hist);
    a.ejercicioSinReme = red(a.sinReme - sub.reserva.ajust);

    er.porAnio[y] = {y:y, lineas:lineas, grupos:g, sub:sub, hist:h, ajust:a,
      reme:0, histConReme:null, ajustConReme:null};
    er.lineas = er.lineas.concat(lineas);
  });
  modelo.er = er;

  /* ------------------------------------------------------------ cuentas del ESF valoradas */
  const cuentasESF = estado.cuentas.filter(function(c){ return SECCIONES.some(function(s){ return s.id === c.seccion; }); });
  const valores = {};
  anios.forEach(function(y){
    valores[y] = {};
    cuentasESF.forEach(function(c){
      if (c.grupo === 'PATRIMONIO' && c.derivada === 'RE') return; // se calcula después
      valores[y][c.id] = valorCuenta(c, y);
    });
  });

  function totalesESF(y){
    let ar = 0, ah = 0, pr = 0, ph = 0;
    cuentasESF.forEach(function(c){
      if (c.grupo === 'ACTIVO'){
        const v = valores[y][c.id]; if (!v) return;
        ar = red(ar + v.ajust); ah = red(ah + v.hist);
      } else if (c.grupo === 'PASIVO'){
        const v = valores[y][c.id]; if (!v) return;
        pr = red(pr + v.ajust); ph = red(ph + v.hist);
      }
    });
    return {activoAjust:ar, activoHist:ah, pasivoAjust:pr, pasivoHist:ph};
  }

  /* ------------------------------------------------------------ REME y resultados acumulados */
  const re = {};
  const reme = {porAnio:{}};
  let reHistAnt = 0, reAjustAnt = 0;

  // Saldo de apertura de resultados acumulados: utilidades de ejercicios
  // anteriores al primero modelado, con su fecha de origen para reexpresarlas.
  (estado.resultadosPrevios || []).forEach(function(r){
    const etiqueta = r.concepto || 'Resultado acumulado de ejercicio anterior';
    if (!esFecha(r.fecha)){
      alertas.push({codigo:'RE_PREVIO_SIN_FECHA', nivel:'err', titulo:'Resultado previo sin fecha',
        detalle:'«' + etiqueta + '» no tiene una fecha válida y no puede reexpresarse.',
        ref:'Fichas › Patrimonio › ' + etiqueta});
      return;
    }
    if (anioDe(r.fecha) >= anios[0]){
      alertas.push({codigo:'RE_PREVIO_FUERA', nivel:'err', titulo:'Resultado previo dentro de los ejercicios modelados',
        detalle:'«' + etiqueta + '» está fechado ' + fechaCorta(r.fecha) + ', dentro de los ejercicios modelados. ' +
          'Solo se aceptan resultados anteriores al primer ejercicio; los del período se calculan desde el ERI.',
        ref:'Fichas › Patrimonio › ' + etiqueta});
      return;
    }
    const f = factorEntre(mapa, cierre, r.fecha);
    if (f === null){
      alertas.push({codigo:'RE_PREVIO_SIN_INDICE', nivel:'err', titulo:'Falta el índice del resultado previo',
        detalle:'No hay INPC para ' + periodoLargo(periodoDe(r.fecha)) + ' requerido por «' + etiqueta + '».',
        ref:'Fichas › Patrimonio › ' + etiqueta});
    }
    const fa = (f === null) ? 1 : f;
    const monto = num(r.monto);
    reHistAnt = red(reHistAnt + monto);
    reAjustAnt = red(reAjustAnt + red(monto * fa));
  });

  // La reserva legal de los ejercicios anteriores al primero modelado ya está
  // incluida en el saldo de reserva. Se separa del resultado acumulado de
  // apertura para no duplicarla; el capital de trabajo del primer REME la
  // vuelve a considerar por el mismo importe, de modo que el resultado del
  // primer ejercicio no cambia y la ecuación patrimonial queda cuadrada.
  let resAperturaHist = 0, resAperturaAjust = 0;
  if (anios.length){
    const r0 = pat.tipos.RESERVA.porAnio[anios[0]];
    if (r0){
      resAperturaHist = red(r0.hist - r0.movHist);
      resAperturaAjust = red(r0.ajust - r0.movAjust);
      if (resAperturaAjust !== 0){
        // El histórico conserva la cifra reportada; el ajustado separa la
        // reserva de apertura para no duplicarla.
        reAjustAnt = red(reAjustAnt - resAperturaAjust);
      }
    }
  }

  anios.forEach(function(y, idx){
    const t = totalesESF(y);
    const patY = {};
    TIPOS_PAT.forEach(function(tp){ patY[tp] = pat.tipos[tp].porAnio[y]; });
    const resPrev = idx > 0 ? pat.tipos.RESERVA.porAnio[anios[idx - 1]] : {hist: resAperturaHist, ajust: resAperturaAjust};

    const pnSinRemeAjust = red(
      patY.CAPITAL.ajust + resPrev.ajust + patY.SUPERAVIT.ajust + patY.OTRO.ajust +
      reAjustAnt + er.porAnio[y].ajust.sinReme - patY.DIVIDENDO.movAjust + patY.CONCILIACION.movAjust
    );
    const remeSaldo = red((t.activoAjust - t.pasivoAjust) - pnSinRemeAjust);

    // Posición monetaria neta y REME analítico
    let nmp = 0;
    cuentasESF.forEach(function(c){
      if (c.derivada) return;
      if (c.naturaleza !== 'MONETARIA') return;
      const v = valores[y][c.id]; if (!v) return;
      if (c.grupo === 'ACTIVO') nmp = red(nmp + v.hist);
      else if (c.grupo === 'PASIVO') nmp = red(nmp - v.hist);
    });
    const nmpPrev = idx > 0 ? reme.porAnio[anios[idx - 1]].nmp : 0;
    const fInt = (idx > 0) ? F.int[anios[idx - 1]] : null; // cierre presentación / cierre del año anterior
    // Estimación de la erosión monetaria en unidades del cierre del propio ejercicio,
    // llevada después a la unidad de presentación con el factor interanual.
    const fCierrePropio = factorEntre(mapa, cierreDeAnio(y), idx > 0 ? cierreDeAnio(anios[idx - 1]) : cierreDeAnio(y));
    const fPromPropio = factorPromedioAnio(mapa, cierreDeAnio(y), y);
    const f1 = (fCierrePropio === null) ? 1 : fCierrePropio;
    const f2 = (fPromPropio === null) ? 1 : fPromPropio;
    const erosionPropia = (idx === 0)
      ? nmp * (f2 - 1)
      : (nmpPrev * (f1 - 1) + (nmp - nmpPrev) * (f2 - 1));
    const remeAnalitico = -red(erosionPropia * (F.int[y] === null ? 1 : F.int[y]));
    const aplicado = (estado.parametros.metodoREME === 'MONETARIO') ? remeAnalitico : remeSaldo;

    reme.porAnio[y] = {
      nmp: nmp, nmpPrev: nmpPrev, mov: red(nmp - nmpPrev),
      fInt: fInt, fProm: F.prom[y], saldo: remeSaldo, analitico: remeAnalitico,
      aplicado: aplicado, diferencia: red(remeSaldo - remeAnalitico)
    };

    // Resultado del ejercicio reexpresado, con REME
    const e = er.porAnio[y];
    const antesISLR_ajust = red(e.ajust.operacional + e.sub.financiero.ajust + e.ajust.otros + aplicado);
    const neto_ajust = red(antesISLR_ajust - e.sub.islr.ajust);
    const ejercicio_ajust = red(neto_ajust - e.sub.reserva.ajust);

    e.reme = aplicado;
    e.ajust.antesISLR = antesISLR_ajust;
    e.ajust.neto = neto_ajust;
    e.ajust.ejercicio = ejercicio_ajust;
    e.hist.antesISLR = red(e.hist.operacional + e.sub.financiero.hist + e.hist.otros);
    e.hist.neto = red(e.hist.antesISLR - e.sub.islr.hist);
    e.hist.ejercicio = red(e.hist.neto - e.sub.reserva.hist);

    const reAjust = red(reAjustAnt + ejercicio_ajust + patY.CONCILIACION.movAjust - patY.DIVIDENDO.movAjust);
    const reHist = red(reHistAnt + e.hist.ejercicio + patY.CONCILIACION.movHist - patY.DIVIDENDO.movHist);
    re[y] = {hist: reHist, ajust: reAjust, movHist: e.hist.ejercicio, movAjust: ejercicio_ajust,
      reme: aplicado, antes: reAjustAnt};

    // Cuenta de resultados acumulados
    const ctaRE = cuentasESF.filter(function(c){ return c.derivada === 'RE'; })[0];
    if (ctaRE){
      valores[y][ctaRE.id] = {cuenta:ctaRE, y:y, hist:reHist, ajust:reAjust,
        factor: reHist !== 0 ? reAjust / reHist : null, base:'Acumulación de resultados reexpresados',
        derivada:true, sinIndice:false};
    }
    reHistAnt = reHist;
    reAjustAnt = reAjust;
  });
  modelo.re = re;
  modelo.reme = reme;
  modelo.valores = valores;

  /* ------------------------------------------------------------ ESF final */
  const esf = {porAnio:{}};
  anios.forEach(function(y){
    const secciones = SECCIONES.map(function(s){
      const lineas = cuentasESF.filter(function(c){ return c.seccion === s.id; })
        .map(function(c){ return valores[y][c.id]; }).filter(Boolean);
      const tot = {hist:0, ajust:0};
      lineas.forEach(function(l){ tot.hist = red(tot.hist + l.hist); tot.ajust = red(tot.ajust + l.ajust); });
      return {id:s.id, titulo:s.titulo, grupo:s.grupo, lineas:lineas, total:tot};
    });
    let aH = 0, aA = 0, pH = 0, pA = 0, pnH = 0, pnA = 0;
    secciones.forEach(function(s){
      if (s.grupo === 'ACTIVO'){ aH = red(aH + s.total.hist); aA = red(aA + s.total.ajust); }
      else if (s.grupo === 'PASIVO'){ pH = red(pH + s.total.hist); pA = red(pA + s.total.ajust); }
      else { pnH = red(pnH + s.total.hist); pnA = red(pnA + s.total.ajust); }
    });
    esf.porAnio[y] = {
      y:y, secciones:secciones,
      totalActivoHist:aH, totalActivoAjust:aA,
      totalPasivoHist:pH, totalPasivoAjust:pA,
      totalPatrimonioHist:pnH, totalPatrimonioAjust:pnA,
      totalPPHist:red(pH + pnH), totalPPAjust:red(pA + pnA),
      ecuacionHist:red(aH - pH - pnH), ecuacionAjust:red(aA - pA - pnA)
    };
  });
  modelo.esf = esf;

  /* ------------------------------------------------------------ estado de flujo de efectivo */
  modelo.efe = calcularEFE(modelo);

  /* El primer ejercicio modelado puede ser una continuación de la entidad
     (hay patrimonio de apertura) sin que la plantilla traiga el balance
     inicial completo. En ese caso el EFE del primer ejercicio no se presenta:
     se necesita el efectivo y el capital de trabajo del cierre anterior. */
  const primeraConApertura = !!(anios.length && (
    (estado.patrimonio || []).some(function(x){ return x.fecha && anioDe(x.fecha) < anios[0]; }) ||
    (estado.resultadosPrevios || []).some(function(r){ return r.fecha && anioDe(r.fecha) < anios[0]; })
  ));
  if (primeraConApertura){
    alertas.push({codigo:'EFE_SIN_APERTURA', nivel:'info',
      titulo:'El flujo de efectivo del primer ejercicio no se presenta (' + anios[0] + ')',
      detalle:'La plantilla no incluye los saldos iniciales del ejercicio anterior (' + (anios[0] - 1) +
        '); el estado de flujos de efectivo se presenta desde el segundo ejercicio modelado. Con ese ejercicio cargado, el sistema calcula y presenta el flujo del primero.',
      ref:'Ajuste › Flujo de efectivo'});
  }
  anios.forEach(function(y){
    const e = modelo.efe.porAnio[y];
    const sinApertura = (y === anios[0] && primeraConApertura);
    if (!sinApertura && !dentroDeTolerancia(e.ajust.diferencia, tol)){      alertas.push({codigo:'EFE_DESCUADRE', nivel:'err', titulo:'El flujo de efectivo reexpresado no cuadra (' + y + ')',
        detalle:'La variación calculada no coincide con la variación del efectivo en ' + fmt(e.ajust.diferencia) + '. Revise la clasificación de las cuentas en el flujo (efectivo, operación, inversión o financiación) y las fichas de PPE.',
        ref:'Ajuste › Flujo de efectivo ' + y});
    }
    if (!sinApertura && !dentroDeTolerancia(e.hist.diferencia, tol)){
      alertas.push({codigo:'EFE_DESCUADRE_HIST', nivel:'warn', titulo:'El flujo de efectivo histórico no cuadra (' + y + ')',
        detalle:'Diferencia de ' + fmt(e.hist.diferencia) + ' entre la variación calculada y el efectivo histórico. Puede faltar una cuenta por clasificar o una ficha de PPE.',
        ref:'Ajuste › Flujo de efectivo ' + y});
    }
  });
  if (!estado.cuentas.some(function(c){ return SECCIONES.some(function(s){ return s.id === c.seccion; }) && claseFlujo(c) === 'EFECTIVO'; })){
    alertas.push({codigo:'EFE_SIN_EFECTIVO', nivel:'warn', titulo:'No hay cuentas de efectivo para el flujo',
      detalle:'Ninguna cuenta del estado de situación financiera está clasificada como efectivo y equivalentes; el estado de flujos de efectivo no puede cuadrar. Revise la clasificación en «Ajuste y estados › Flujo de efectivo».',
      ref:'Ajuste › Flujo de efectivo'});
  }

  /* ------------------------------------------------------------ alertas de cuadre y articulación */
  anios.forEach(function(y){
    const e = esf.porAnio[y];
    if (Math.abs(e.ecuacionHist) > tol){
      alertas.push({codigo:'ESF_DESCUADRE', nivel:'err', titulo:'El estado de situación financiera histórico no cuadra (' + y + ')',
        detalle:'Activo ' + fmt(e.totalActivoHist) + ' ≠ Pasivo + Patrimonio ' + fmt(e.totalPPHist) + '. Diferencia: ' + fmt(e.ecuacionHist) + '. Revise los saldos cargados; el REME no debe usarse para tapar errores.',
        ref:'Ajuste › ESF ' + y});
    }
    if (Math.abs(e.ecuacionAjust) > tol){
      alertas.push({codigo:'ESF_DESCUADRE_AJUSTADO', nivel:'err', titulo:'El ESF reexpresado no cuadra (' + y + ')',
        detalle:'Diferencia de ' + fmt(e.ecuacionAjust) + '. Método REME: ' + modelo.metodoREME + '.',
        ref:'Ajuste › ESF ' + y});
    }
  });

  // Controles: saldos declarados vs. detalle
  function controlDeclarado(c, y, valor, etiqueta){
    const d = c.saldos ? c.saldos[y] : undefined;
    if (d === undefined || d === null || d === '') return;
    const dif = red(num(d) - valor);
    if (Math.abs(dif) > tol){
      alertas.push({codigo:'CONTROL_' + etiqueta, nivel:'warn', titulo:'Saldo declarado distinto al detalle (' + y + ')',
        detalle:'«' + c.nombre + '»: declarado ' + fmt(num(d)) + ' vs. calculado ' + fmt(valor) + '. Diferencia ' + fmt(dif) + '. El sistema usa el detalle; corrija el dato declarado o las fichas.',
        ref:'Plan de cuentas › ' + c.nombre});
    }
  }
  cuentasESF.forEach(function(c){
    if (!c.derivada) return;
    if (c.derivada === 'PAT' || c.derivada === 'RE') return;
    anios.forEach(function(y){
      const v = valores[y][c.id]; if (!v) return;
      let etiqueta = 'DETALLE';
      if (c.derivada === 'PPE') etiqueta = 'PPE';
      controlDeclarado(c, y, v.hist, etiqueta);
    });
  });
  /* La composición de patrimonio se toma de la Relación de Patrimonio.
     Si el ESF declarado reparte distinto Reserva Legal / Resultados Acumulados
     pero la suma del patrimonio coincide, es una reclasificación informativa;
     si la suma no coincide, es una advertencia. */
  const cuentasPat = cuentasESF.filter(function(c){
    return c.derivada === 'PAT' || c.derivada === 'RE';
  });
  anios.forEach(function(y){
    let decl = 0, calc = 0, hayDecl = false;
    const difs = [];
    cuentasPat.forEach(function(c){
      const v = valores[y][c.id]; if (!v) return;
      calc = red(calc + v.hist);
      const d = c.saldos ? c.saldos[y] : undefined;
      if (d === undefined || d === null || d === '') return;
      hayDecl = true;
      decl = red(decl + num(d));
      const dif = red(num(d) - v.hist);
      if (Math.abs(dif) > tol){
        difs.push({nombre:c.nombre, declarado:num(d), calculado:v.hist, dif:d});
      }
    });
    if (!hayDecl) return;
    const difTotal = red(decl - calc);
    if (Math.abs(difTotal) > tol){
      alertas.push({codigo:'CONTROL_PATRIMONIO', nivel:'warn',
        titulo:'El patrimonio declarado no coincide con el detalle (' + y + ')',
        detalle:'La suma declarada del patrimonio es ' + fmt(decl) + ' y la del detalle es ' + fmt(calc) +
          '. Diferencia ' + fmt(difTotal) + '. Revise los saldos y las fichas de patrimonio; el sistema usa el detalle.',
        ref:'Plan de cuentas › Patrimonio'});
    } else if (difs.length){
      const det = difs.map(function(x){
        return '«' + x.nombre + '» declarado ' + fmt(x.declarado) + ' vs. detalle ' + fmt(x.calculado) +
          ' (' + fmt(x.dif) + ')';
      }).join('; ');
      alertas.push({codigo:'RECLASIFICACION_PATRIMONIO', nivel:'info',
        titulo:'Reclasificación informativa del patrimonio (' + y + ')',
        detalle:'La suma del patrimonio coincide con el detalle, pero la composición declarada difiere: ' + det +
          '. El sistema usa la composición del detalle y la misma base en histórico y reexpresado.',
        ref:'Plan de cuentas › Patrimonio'});
    }
  });
  // Inventario ESF vs. inventario final del ER
  const ctaInv = estado.cuentas.filter(function(c){ return c.derivada === 'INVENTARIO'; })[0];
  if (ctaInv){
    anios.forEach(function(y){
      const linea = er.porAnio[y].lineas.filter(function(l){ return l.cuenta.derivada === 'INV_FINAL'; })[0];
      if (!linea) return;
      const dif = red(num(ctaInv.saldos[y]) - linea.hist);
      if (Math.abs(dif) > tol){
        alertas.push({codigo:'INVENTARIO', nivel:'warn', titulo:'Inventario final del ER distinto al del ESF (' + y + ')',
          detalle:'ESF ' + fmt(num(ctaInv.saldos[y])) + ' vs. ER ' + fmt(linea.hist) + '. Diferencia ' + fmt(dif) + '. El sistema usa el inventario del ESF en ambos estados.',
          ref:'Estado de resultados ' + y});
      }
    });
  }
  // Clasificación
  estado.cuentas.forEach(function(c){
    if (c.derivada) return;
    if (c.grupo === 'INGRESO' || c.grupo === 'COSTO' || c.grupo === 'GASTO') return;
    if (c.naturaleza === 'MONETARIA' && c.metodo !== 'SIN_AJUSTE'){
      alertas.push({codigo:'CLASIFICACION', nivel:'warn', titulo:'Partida monetaria con método de ajuste',
        detalle:'«' + c.nombre + '» está clasificada como monetaria pero tiene método ' + c.metodo + '. Las partidas monetarias no se reexpresan.',
        ref:'Plan de cuentas › ' + c.nombre});
    }
    if (c.naturaleza === 'NO_MONETARIA' && c.metodo === 'SIN_AJUSTE'){
      alertas.push({codigo:'CLASIFICACION', nivel:'warn', titulo:'Partida no monetaria sin ajuste',
        detalle:'«' + c.nombre + '» es no monetaria pero se presenta sin ajuste; el ESF reexpresado quedaría subvaluado.',
        ref:'Plan de cuentas › ' + c.nombre});
    }
  });
  if (anios.length < 2){
    alertas.push({codigo:'COMPARATIVO', nivel:'warn', titulo:'Sin cifras comparativas',
      detalle:'La Sección 31 exige presentar el período comparativo reexpresado en la misma unidad de medida. Cargue al menos dos ejercicios.', ref:'Entidad'});
  }
  // REME: la estimación por posición monetaria se conserva como referencia de control
  // en la hoja de trabajo (no es una alerta: con datos anuales usa factores promedio).
  if (modelo.metodoREME === 'MONETARIO'){
    anios.forEach(function(y){
      const r = reme.porAnio[y];
      if (Math.abs(r.diferencia) > tol){
        alertas.push({codigo:'REME_MONETARIO', nivel:'warn', titulo:'Descuadre por aplicar el REME monetario (' + y + ')',
          detalle:'Se aplicó la estimación por posición monetaria (' + fmt(r.analitico) + ') en lugar del REME por saldo (' + fmt(r.saldo) + '). El ESF queda descuadrado en ' + fmt(r.diferencia) + '; use el método del saldo para emitir los estados.',
          ref:'Ajuste › Posición monetaria ' + y});
      }
    });
  }

  /* Orden de alertas: errores, advertencias, informativas */
  const orden = {err:0, warn:1, info:2};
  alertas.sort(function(a, b){ return (orden[a.nivel] - orden[b.nivel]); });

  /* ------------------------------------------------------------ EMP */
  esf.emp = {};
  esf.empHist = {};
  const anioEmp = anios[anios.length - 1];
  const idxEmp = anios.length - 1;
  function construirEmp(y, prev, modo){
    const campo = modo === 'hist' ? 'hist' : 'ajust';
    const mov = modo === 'hist' ? 'movHist' : 'movAjust';
    const filas = [];
    filas.push({concepto:'Capital social', inicial: pat.tipos.CAPITAL.porAnio[prev][campo],
      aportes: pat.tipos.CAPITAL.porAnio[y][mov], otros: 0, resultado: 0,
      final: pat.tipos.CAPITAL.porAnio[y][campo]});
    filas.push({concepto:'Reserva legal', inicial: pat.tipos.RESERVA.porAnio[prev][campo],
      aportes: 0, otros: pat.tipos.RESERVA.porAnio[y][mov], resultado: 0,
      final: pat.tipos.RESERVA.porAnio[y][campo]});
    filas.push({concepto:'Otras reservas de capital', inicial: pat.tipos.SUPERAVIT.porAnio[prev][campo],
      aportes: pat.tipos.SUPERAVIT.porAnio[y][mov], otros: 0, resultado: 0,
      final: pat.tipos.SUPERAVIT.porAnio[y][campo]});
    filas.push({concepto:'Otros patrimonios', inicial: pat.tipos.OTRO.porAnio[prev][campo],
      aportes: pat.tipos.OTRO.porAnio[y][mov], otros: 0, resultado: 0,
      final: pat.tipos.OTRO.porAnio[y][campo]});
    filas.push({concepto:'Resultados acumulados', inicial: re[prev][campo],
      aportes: pat.tipos.CONCILIACION.porAnio[y][mov],
      otros: -pat.tipos.DIVIDENDO.porAnio[y][mov],
      resultado: re[y][mov], final: re[y][campo]});
    const total = {concepto:'Total patrimonio', inicial:0, aportes:0, otros:0, resultado:0, final:0};
    filas.forEach(function(f){
      total.inicial = red(total.inicial + f.inicial); total.aportes = red(total.aportes + f.aportes);
      total.otros = red(total.otros + f.otros); total.resultado = red(total.resultado + f.resultado);
      total.final = red(total.final + f.final);
    });
    filas.push(total);
    return {filas:filas, total:total};
  }
  anios.forEach(function(y, i){
    if (i === 0) return;
    const prev = anios[i - 1];
    const a = construirEmp(y, prev, 'ajust');
    esf.emp[y] = {anio:y, anterior:prev, filas:a.filas, total:a.total};
    const h = construirEmp(y, prev, 'hist');
    esf.empHist[y] = {anio:y, anterior:prev, filas:h.filas, total:h.total};
  });
  esf.anioEmp = anioEmp;
  void idxEmp;

  /* ------------------------------------------------------------ estado de flujo de efectivo */
  /* ------------------------------------------------------------ resumen */
  const ult = esf.porAnio[anios[anios.length - 1]];
  let ajusteActivo = 0, ajustePasivo = 0, ajustePatrimonio = 0;
  ult.secciones.forEach(function(s){
    const dif = red(s.total.ajust - s.total.hist);
    if (s.grupo === 'ACTIVO') ajusteActivo = red(ajusteActivo + dif);
    else if (s.grupo === 'PASIVO') ajustePasivo = red(ajustePasivo + dif);
    else ajustePatrimonio = red(ajustePatrimonio + dif);
  });
  modelo.resumen = {
    anio: anios[anios.length - 1],
    totalActivoHist: ult.totalActivoHist, totalActivoAjust: ult.totalActivoAjust,
    totalPasivoHist: ult.totalPasivoHist, totalPasivoAjust: ult.totalPasivoAjust,
    totalPatrimonioHist: ult.totalPatrimonioHist, totalPatrimonioAjust: ult.totalPatrimonioAjust,
    ajusteActivo: ajusteActivo, ajustePasivo: ajustePasivo, ajustePatrimonio: ajustePatrimonio,
    reme: reme.porAnio[anioEmp].aplicado,
    resultadoHist: er.porAnio[anioEmp].hist.ejercicio,
    resultadoAjust: er.porAnio[anioEmp].ajust.ejercicio,
    remeAcumulado: anios.reduce(function(s, y){ return red(s + reme.porAnio[y].aplicado); }, 0),
    indiceCierre: modelo.indiceCierre,
    inflacionAcumulada: modelo.inflacionAcumulada,
    inflacionEjercicio: F.infl[anioEmp],
    errores: alertas.filter(function(a){ return a.nivel === 'err'; }).length,
    advertencias: alertas.filter(function(a){ return a.nivel === 'warn'; }).length,
    informativas: alertas.filter(function(a){ return a.nivel === 'info'; }).length,
    ecuacion: ult.ecuacionAjust
  };
  modelo.ok = modelo.resumen.errores === 0;

  /* ------------------------------------------------------------ notas */
  modelo.notas = generarNotas(modelo);

  /* ------------------------------------------- flujo de tres fases */
  // El flujo se calcula sobre el modelo ya cerrado. Las fases usan un
  // submodelo del Año 1 con su propio cierre; se evita la recursión con
  // la opción sinFases.
  if (!(opciones && opciones.sinFases)){
    modelo.fases = calcularFases(modelo);
    if (modelo.fases && modelo.fases.alertas && modelo.fases.alertas.length){
      modelo.alertas = modelo.alertas.concat(modelo.fases.alertas);
      const ordenFase = {err:0, warn:1, info:2};
      modelo.alertas.sort(function(a, b){ return (ordenFase[a.nivel] - ordenFase[b.nivel]); });
      modelo.resumen.errores = modelo.alertas.filter(function(a){ return a.nivel === 'err'; }).length;
      modelo.resumen.advertencias = modelo.alertas.filter(function(a){ return a.nivel === 'warn'; }).length;
      modelo.resumen.informativas = modelo.alertas.filter(function(a){ return a.nivel === 'info'; }).length;
      modelo.ok = modelo.resumen.errores === 0;
    }
  }

  return modelo;
}

function calcularConPrecision(estado, precision){
  const previa = _precisionRedondeo;
  _precisionRedondeo = (typeof precision === 'number' && precision > 0) ? precision : 2;
  try {
    return calcular(estado);
  } finally {
    _precisionRedondeo = previa;
  }
}

/* ============================================================ FLUJO DE EFECTIVO */

function claseFlujo(c){
  if (c.flujo) return c.flujo;
  if (c.grupo === 'ACTIVO' && /efectivo|caja|banco|equivalente/i.test(c.nombre)) return 'EFECTIVO';
  if (c.grupo === 'ACTIVO') return c.seccion === 'AC' ? 'OPERACION' : 'INVERSION';
  if (c.grupo === 'PASIVO') return c.seccion === 'PNC' ? 'FINANCIACION' : 'OPERACION';
  if (c.grupo === 'PATRIMONIO') return 'FINANCIACION';
  return '';
}

function calcularEFE(modelo){
  const anios = modelo.anios;
  const estado = modelo.estado;
  const cuentas = estado.cuentas.filter(function(c){
    return SECCIONES.some(function(s){ return s.id === c.seccion; });
  });
  const salida = {porAnio:{}};

  anios.forEach(function(y, idx){
    const prev = idx > 0 ? anios[idx - 1] : null;
    const bloques = {};

    ['hist', 'ajust'].forEach(function(modo){
      const val = function(c, yy){
        const v = modelo.valores[yy] ? modelo.valores[yy][c.id] : null;
        if (!v) return 0;
        return modo === 'hist' ? v.hist : v.ajust;
      };
      const er = modelo.er.porAnio[y][modo];
      const dep = modo === 'hist' ? modelo.ppe.porAnio[y].depEjercicio : modelo.ppe.porAnio[y].depAjustEjercicio;
      const reser = modelo.patrimonio.tipos.RESERVA.porAnio[y][modo === 'hist' ? 'movHist' : 'movAjust'];
      const capMov = modelo.patrimonio.tipos.CAPITAL.porAnio[y][modo === 'hist' ? 'movHist' : 'movAjust'];
      const divMov = modelo.patrimonio.tipos.DIVIDENDO.porAnio[y][modo === 'hist' ? 'movHist' : 'movAjust'];
      const conciMov = modelo.patrimonio.tipos.CONCILIACION.porAnio[y][modo === 'hist' ? 'movHist' : 'movAjust'];

      let saldoInicial = 0, saldoFinal = 0;
      cuentas.forEach(function(c){
        if (claseFlujo(c) !== 'EFECTIVO') return;
        saldoFinal = red(saldoFinal + val(c, y));
        if (prev) saldoInicial = red(saldoInicial + val(c, prev));
      });

      const opActivos = [], opPasivos = [], invLineas = [], finLineas = [];
      cuentas.forEach(function(c){
        if (c.derivada === 'PPE' || c.derivada === 'RE') return;
        if (c.derivada === 'PAT') return;
        const clase = claseFlujo(c);
        if (!clase || clase === 'EFECTIVO') return;
        const antes = prev ? val(c, prev) : 0;
        const ahora = val(c, y);
        const cambio = red(ahora - antes);
        if (clase === 'OPERACION'){
          if (c.grupo === 'ACTIVO') opActivos.push({cuenta:c, cambio:cambio, monto:red(-cambio)});
          else opPasivos.push({cuenta:c, cambio:cambio, monto:cambio});
        } else if (clase === 'INVERSION'){
          invLineas.push({cuenta:c, cambio:cambio, monto:red(-cambio)});
        } else if (clase === 'FINANCIACION'){
          finLineas.push({cuenta:c, cambio:cambio, monto:cambio});
        }
      });

      let adquisiciones = 0;
      modelo.ppe.activos.forEach(function(a){
        if (anioDe(a.ficha.fecha) !== y) return;
        const f = a.factor === null || a.factor === undefined ? 1 : a.factor;
        adquisiciones = red(adquisiciones + (modo === 'hist' ? a.costo : a.costo * f));
      });

      let operacion = red(er.ejercicio + dep + reser);
      opActivos.forEach(function(l){ operacion = red(operacion + l.monto); });
      opPasivos.forEach(function(l){ operacion = red(operacion + l.monto); });

      let inversion = red(-adquisiciones);
      invLineas.forEach(function(l){ inversion = red(inversion + l.monto); });

      let financiacion = red(capMov - divMov + conciMov);
      finLineas.forEach(function(l){ financiacion = red(financiacion + l.monto); });

      const cambioNeto = red(operacion + inversion + financiacion);
      const diferencia = red(saldoInicial + cambioNeto - saldoFinal);

      bloques[modo] = {
        utilidadNeta: red(er.ejercicio),
        reme: er.reme || 0,
        depreciacion: red(dep),
        reserva: red(reser),
        adquisiciones: red(adquisiciones),
        capital: red(capMov),
        dividendos: red(divMov),
        conciliacion: red(conciMov),
        operacionActivos: opActivos,
        operacionPasivos: opPasivos,
        inversionLineas: invLineas,
        financiacionLineas: finLineas,
        operacion: operacion,
        inversion: inversion,
        financiacion: financiacion,
        cambioNeto: cambioNeto,
        saldoInicial: saldoInicial,
        saldoFinal: saldoFinal,
        diferencia: diferencia
      };
    });

    salida.porAnio[y] = {y:y, anterior:prev, hist:bloques.hist, ajust:bloques.ajust};
  });

  return salida;
}

/* ================================================================== NOTAS */

function generarNotas(m){
  const e = m.estado;
  const anios = m.anios;
  const y = anios[anios.length - 1];
  const notas = [];
  const moneda = e.empresa.moneda || 'Bs.';
  const unidad = 'unidades monetarias de ' + fechaLarga(m.cierre) + ' (' + moneda + ')';

  notas.push({titulo:'1. Entidad y base de preparación', parrafos:[
    (e.empresa.nombre || 'La entidad') + ', RIF ' + (e.empresa.rif || '—') + ', con domicilio en ' + (e.empresa.domicilio || '—') + ', prepara sus estados financieros de conformidad con la Norma Internacional de Información Financiera (NIIF) para las Pequeñas y Medianas Entidades (PYMES).',
    'Los estados financieros comprenden el estado de situación financiera al ' + fechaLarga(m.cierre) + ', el estado de resultados, el estado de cambios en el patrimonio y las notas, correspondientes al ejercicio terminado en esa fecha, con cifras comparativas del ejercicio anterior. Se presentan en ' + moneda + ' y en ' + unidad + '.'
  ]});

  const nivCierre = m.indiceCierre === null ? 'no disponible' : fmt(m.indiceCierre, 2);
  const primero = (m.cobertura && m.cobertura.desde) ? m.cobertura.desde : '';
  notas.push({titulo:'2. Reconocimiento de los efectos de la inflación (Sección 31)', parrafos:[
    'La economía en la que opera la entidad es hiperinflacionaria según los criterios de la Sección 31 «Hiperinflación» de la NIIF para las PYMES: la tasa acumulada de inflación en tres años supera el 100 % y el país tiene un índice general de precios disponible.',
    'En consecuencia, los estados financieros se expresan en términos de la unidad de medida corriente a la fecha de presentación: todas las cifras, incluidas las comparativas, se reexpresan aplicando el índice general de precios (INPC). El nivel del índice utilizado al cierre es ' + nivCierre + ' y el primer nivel de la serie cargada es ' + (primero ? periodoLargo(primero) : '—') + '. La inflación acumulada del período modelado es ' + pct(m.inflacionAcumulada) + '.',
    'Los estados financieros no pretenden reflejar el valor de realización o de mercado de los activos y pasivos; su elaboración bajo la Sección 31 responde a la corrección de la unidad de medida y no a una revaluación.'
  ]});

  const mon = e.cuentas.filter(function(c){ return c.naturaleza === 'MONETARIA' && !c.rol; }).length;
  const nomon = e.cuentas.filter(function(c){ return c.naturaleza === 'NO_MONETARIA' && !c.rol; }).length;
  notas.push({titulo:'3. Partidas monetarias y no monetarias', parrafos:[
    'Se clasificaron las partidas del estado de situación financiera en monetarias y no monetarias (' + mon + ' monetarias y ' + nomon + ' no monetarias en el plan de cuentas).',
    'Las partidas monetarias (efectivo, cuentas por cobrar y por pagar, préstamos, impuestos y retenciones) no se reexpresan: ya están expresadas en la unidad de medida corriente al cierre. Las partidas no monetarias a costo histórico se reexpresan desde la fecha de adquisición o de origen, y las que se miden a valor razonable, desde la fecha de la revaluación.'
  ]});

  const fProm = m.factores.prom[y];
  const fInt = m.factores.int[y];
  const fProp = m.factores.propio[y];
  notas.push({titulo:'4. Factores de reexpresión aplicados', parrafos:[
    'Factor de cierre a origen = INPC de la fecha de presentación ÷ INPC de la fecha de origen. Se aplica a las partidas no monetarias registradas a costo histórico (propiedad, planta y equipo, inversiones, capital, reservas y superávit).',
    'Factor de cierre a promedio = INPC de la fecha de presentación ÷ INPC promedio del ejercicio. Se aplica a los ingresos, costos y gastos devengados uniformemente en el período, al inventario y a los prepagos, por ser una aproximación aceptada cuando no se dispone de la fecha exacta de cada transacción.',
    'Factor interanual = INPC de cierre de representación ÷ INPC de cierre de comparación. Para el ejercicio ' + y + ' es ' + factorTxt(fInt) + ' y, multiplicado por el factor promedio propio del ejercicio (' + factorTxt(fProp) + '), reproduce el factor acumulado ' + factorTxt(fProm) + ' aplicado a los resultados del período.',
    'La depreciación del ejercicio y la depreciación acumulada se reexpresan con el factor de origen del activo que las genera, de modo que la acumulación reexpresada sigue cuadrando activo por activo.'
  ]});

  const reme = m.reme.porAnio[y];
  notas.push({titulo:'5. Resultado Monetario del Ejercicio (REME)', parrafos:[
    'El efecto de la inflación sobre la posición monetaria neta se reconoce en el estado de resultados. La posición monetaria neta al cierre es ' + fmt(reme.nmp) + ' (activos monetarios menos pasivos monetarios).',
    'El REME del ejercicio asciende a ' + fmt(reme.aplicado) + ' y el acumulado de los ejercicios presentados a ' + fmt(m.resumen.remeAcumulado) + '. Se determinó por el método del saldo patrimonial, que garantiza la igualdad activo = pasivo + patrimonio; la estimación independiente por posición monetaria arroja ' + fmt(reme.analitico) + ', con una diferencia de ' + fmt(reme.diferencia) + ' atribuible al uso de factores promedio para fechar los movimientos.',
    'Cuando los activos monetarios superan a los pasivos monetarios, la inflación genera una pérdida (el REME se resta); cuando los pasivos monetarios superan a los activos monetarios, genera una ganancia (el REME se suma).'
  ]});

  const er = m.er.porAnio[y];
  notas.push({titulo:'6. Resultado del ejercicio y cifras comparativas', parrafos:[
    'El resultado histórico del ejercicio fue ' + fmt(er.hist.ejercicio) + ' y el reexpresado ' + fmt(er.ajust.ejercicio) + ', después de reconocer el REME de ' + fmt(er.reme) + '.',
    'Las cifras comparativas del ejercicio anterior se reexpresaron a la unidad de medida corriente al ' + fechaLarga(m.cierre) + '. Las partidas monetarias se llevaron con el factor interanual (cierre de presentación ÷ cierre del ejercicio comparado) porque un saldo monetario del cierre anterior vale, en moneda de hoy, lo que el índice haya crecido desde entonces. Las partidas no monetarias y los resultados se llevaron con los factores de cierre a origen y de cierre a promedio que corresponden a sus fechas. No se modificaron las decisiones contables ni las políticas aplicadas en el período comparativo.'
  ]});

  notas.push({titulo:'7. Juicios, estimaciones y limitaciones', parrafos:[
    'Las fechas de origen de la propiedad, planta y equipo, del capital, de las reservas y del superávit provienen de las fichas de recopilación documentadas por la entidad. Para las demás partidas no monetarias se utilizó la fecha de origen declarada en el plan de cuentas o, en su defecto, el índice promedio del ejercicio.',
    'La estimación del REME por posición monetaria utiliza el índice promedio para los movimientos del período; la diferencia con el método del saldo se revela en la nota 5 y no altera la igualdad patrimonial.',
    'El sistema no sustituye el juicio del contador público: las alertas de la pestaña «Alertas» señalan inconsistencias de acumulación que deben corregirse en los registros históricos antes de emitir los estados financieros.'
  ]});

  if (e.contador && (e.contador.nombres || e.contador.apellidos)){
    notas.push({titulo:'8. Firma', parrafos:[
      (e.contador.nombres || '') + ' ' + (e.contador.apellidos || '') + ', Contador Público Colegiado, C.I. ' + (e.contador.cedula || '—') + ', CPC ' + (e.contador.cpc || '—') + '. Informe de fecha ' + (e.contador.fechaInforme ? fechaLarga(e.contador.fechaInforme) : '—') + '.'
    ]});
  }
  return notas;
}
