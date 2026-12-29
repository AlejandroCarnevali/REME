/* ====================================================== LIBRO AJUSTADO
   Devuelve los estados ajustados en ocho hojas: las seis del formato
   objetivo (resumen, ESF, ER, cédula de PPE, cédula de patrimonio y
   parámetros) más el EFE y el EMP históricos y reexpresados. Se calcula con
   precisión ampliada para que las cifras del libro coincidan con el proceso
   de reexpresión, no con el redondeo de presentación de la pantalla.
   ========================================================================== */

function _ajT(v, s){
  return {v: (v === null || v === undefined) ? '' : String(v), s: (s === undefined ? 0 : s)};
}

function _ajN(v, s){
  return {v: (finito(v) ? v : 0), t: 'n', s: (s === undefined ? 7 : s)};
}

function _ajF(f, v, s){
  const o = {f: f, s: (s === undefined ? 7 : s)};
  if (finito(v)) o.v = v;
  return o;
}

function _ajVar(e, d){
  return (finito(d) && d !== 0) ? (e - d) / d : 0;
}

function _ajMapaESF(esf){
  const map = {};
  if (!esf) return map;
  esf.secciones.forEach(function(s){
    s.lineas.forEach(function(l){ map[l.cuenta.id] = l; });
  });
  return map;
}

function _ajMapaER(er){
  const map = {};
  if (!er) return map;
  er.lineas.forEach(function(l){ map[l.cuenta.id] = l; });
  return map;
}

function _ajValESF(mapa, c){
  const l = mapa[c.id];
  return (l && finito(l.ajust)) ? l.ajust : 0;
}

function _ajSumaESF(esf, filtro){
  let s = 0;
  if (!esf) return s;
  esf.secciones.forEach(function(sec){
    sec.lineas.forEach(function(l){
      if (filtro && !filtro(l)) return;
      if (finito(l.ajust)) s += l.ajust;
    });
  });
  return s;
}

function _ajEtiquetaESF(c){
  if (c.grupo === 'PATRIMONIO' || c.seccion === 'PAT'){
    if (c.tipoPatrimonio === 'CAPITAL') return 'Capital Social Actualizado';
    if (c.tipoPatrimonio === 'RESERVA') return 'Reserva Legal Actualizada';
    if (c.derivada === 'RE') return 'Utilidades Acumuladas Actualizadas';
  }
  return c.nombre;
}

function _ajESFSheet(esfC, esfD, esfE, a1, a2, cierre){
  const mapC = _ajMapaESF(esfC), mapD = _ajMapaESF(esfD), mapE = _ajMapaESF(esfE);
  const filas = [];
  const seccion = function(id){
    return (esfD.secciones.filter(function(s){ return s.id === id; })[0] || {lineas:[]}).lineas;
  };
  const sumar = function(mapa, lineas){
    let s = 0;
    lineas.forEach(function(l){
      const x = mapa[l.cuenta.id];
      if (x && finito(x.ajust)) s += x.ajust;
    });
    return s;
  };
  const filaLinea = function(l){
    const vC = _ajValESF(mapC, l.cuenta), vD = _ajValESF(mapD, l.cuenta), vE = _ajValESF(mapE, l.cuenta);
    const n = filas.length + 1;
    filas.push([
      _ajT(_ajEtiquetaESF(l.cuenta), 0),
      _ajT(l.cuenta.naturaleza === 'MONETARIA' ? 'MONETARIO' : 'NO MONETARIO', 0),
      _ajN(vC, 7), _ajN(vD, 7), _ajN(vE, 7),
      _ajF('IFERROR((E' + n + '-D' + n + ')/D' + n + ',0)', _ajVar(vE, vD), 8)
    ]);
  };
  const filaTotal = function(label, fC, vC, fD, vD, fE, vE){
    const n = filas.length + 1;
    filas.push([
      _ajT(label, 1), '',
      _ajF(fC, vC, 14), _ajF(fD, vD, 14), _ajF(fE, vE, 14),
      _ajF('IFERROR((E' + n + '-D' + n + ')/D' + n + ',0)', _ajVar(vE, vD), 8)
    ]);
    return n;
  };

  filas.push([_ajT('ESTADO DE SITUACIÓN FINANCIERA AJUSTADO POR INFLACIÓN COMPARATIVO', 11)]);
  filas.push([_ajT('Al 31 de diciembre de ' + a1 + ' y ' + a2 + ' (Cifras en moneda constante del ' +
    fechaCorta(cierre) + ' — Sección 31 NIIF para las PYMES)', 0)]);
  filas.push([]);
  filas.push([
    _ajT('Cuenta / Partida', 12), _ajT('Clasificación', 12),
    _ajT(a1 + ' (Moneda Dic-' + a1 + ')', 12), _ajT(a1 + ' (Moneda Dic-' + a2 + ')', 12),
    _ajT(a2 + ' (Moneda Dic-' + a2 + ')', 12), _ajT('Variación % (Real)', 12)
  ]);

  /* ---------------------------------------------------------------- activo */
  filas.push([_ajT('ACTIVO CORRIENTE', 13)]);
  let ini = filas.length + 1;
  const ac = seccion('AC');
  ac.forEach(filaLinea);
  let fin = filas.length;
  const acTotal = filaTotal('Total Activo Corriente', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, ac),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, ac), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, ac));

  const ppe = seccion('ANC').filter(function(l){ return l.cuenta.derivada === 'PPE'; });
  filas.push([_ajT('ACTIVO NO CORRIENTE — Propiedad, Planta y Equipo (Neto)', 13)]);
  ini = filas.length + 1;
  ppe.forEach(filaLinea);
  fin = filas.length;
  const ppeTotal = filaTotal('Total Propiedad, Planta y Equipo (Neto)', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, ppe),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, ppe), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, ppe));

  const otrosANC = seccion('ANC').filter(function(l){ return l.cuenta.derivada !== 'PPE'; });
  filas.push([_ajT('OTROS ACTIVOS NO CORRIENTES', 13)]);
  ini = filas.length + 1;
  otrosANC.forEach(filaLinea);
  fin = filas.length;
  const otrosTotal = filaTotal('Total Otros Activos No Corrientes', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, otrosANC),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, otrosANC), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, otrosANC));

  const totalActivo = filaTotal('TOTAL ACTIVOS',
    'C' + acTotal + '+C' + ppeTotal + '+C' + otrosTotal, esfC.totalActivoAjust,
    'D' + acTotal + '+D' + ppeTotal + '+D' + otrosTotal, esfD.totalActivoAjust,
    'E' + acTotal + '+E' + ppeTotal + '+E' + otrosTotal, esfE.totalActivoAjust);

  /* ---------------------------------------------------------------- pasivo */
  const pc = seccion('PC');
  filas.push([_ajT('PASIVO CORRIENTE', 13)]);
  ini = filas.length + 1;
  pc.forEach(filaLinea);
  fin = filas.length;
  const pcTotal = filaTotal('Total Pasivo Corriente', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, pc),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, pc), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, pc));

  const pnc = seccion('PNC').concat(seccion('OP'));
  filas.push([_ajT('PASIVO NO CORRIENTE Y OTROS PASIVOS', 13)]);
  ini = filas.length + 1;
  pnc.forEach(filaLinea);
  fin = filas.length;
  const pncTotal = filaTotal('Total Pasivo No Corriente y Otros', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, pnc),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, pnc), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, pnc));

  const totalPasivo = filaTotal('TOTAL PASIVOS', 'C' + pcTotal + '+C' + pncTotal, esfC.totalPasivoAjust,
    'D' + pcTotal + '+D' + pncTotal, esfD.totalPasivoAjust,
    'E' + pcTotal + '+E' + pncTotal, esfE.totalPasivoAjust);

  /* ------------------------------------------------------------- patrimonio */
  const pat = seccion('PAT');
  filas.push([_ajT('PATRIMONIO', 13)]);
  ini = filas.length + 1;
  pat.forEach(filaLinea);
  fin = filas.length;
  const patTotal = filaTotal('TOTAL PATRIMONIO', 'SUM(C' + ini + ':C' + fin + ')', sumar(mapC, pat),
    'SUM(D' + ini + ':D' + fin + ')', sumar(mapD, pat), 'SUM(E' + ini + ':E' + fin + ')', sumar(mapE, pat));

  const totalPP = filaTotal('TOTAL PASIVO Y PATRIMONIO', 'C' + totalPasivo + '+C' + patTotal,
    esfC.totalPasivoAjust + esfC.totalPatrimonioAjust,
    'D' + totalPasivo + '+D' + patTotal, esfD.totalPasivoAjust + esfD.totalPatrimonioAjust,
    'E' + totalPasivo + '+E' + patTotal, esfE.totalPasivoAjust + esfE.totalPatrimonioAjust);

  filas.push([]);
  filaTotal('Comprobación Ecuación Patrimonial (A - P - Pat)',
    'ROUND(C' + totalActivo + '-C' + totalPP + ',2)',
    red(esfC.totalActivoAjust - esfC.totalPasivoAjust - esfC.totalPatrimonioAjust, 2),
    'ROUND(D' + totalActivo + '-D' + totalPP + ',2)',
    red(esfD.totalActivoAjust - esfD.totalPasivoAjust - esfD.totalPatrimonioAjust, 2),
    'ROUND(E' + totalActivo + '-E' + totalPP + ',2)',
    red(esfE.totalActivoAjust - esfE.totalPasivoAjust - esfE.totalPatrimonioAjust, 2));

  return {nombre: 'ESF_Ajustado_' + a1 + '_' + a2, filas: filas, anchos: [52, 18, 20, 20, 20, 16]};
}

function _ajEtiquetaER(l){
  const nombre = l.cuenta.nombre;
  if (l.rol === 'COSTO'){
    if (l.cuenta.derivada === 'INV_INICIAL' || /^inventarioinicial$/.test(normClave(nombre))) return nombre;
    return ((l.signo || 1) < 0 ? '(-) ' : '(+) ') + nombre;
  }
  if (l.rol === 'FINANCIERO' || l.rol === 'OTRO_INGRESO') return '(+) ' + nombre;
  if (l.rol === 'OTRO_EGRESO' || l.rol === 'ISLR') return '(-) ' + nombre;
  return nombre;
}

function _ajBaseER(l){
  if (l.rol === 'COSTO' && l.cuenta.derivada === 'INV_INICIAL') return 'Inv. Final ant.';
  if (l.rol === 'COSTO' && l.cuenta.derivada === 'INV_FINAL') return 'INPC Prom. cierre';
  if (l.rol === 'GASTO' && l.cuenta.derivada === 'DEPRECIACION') return 'Cédula PPE (origen)';
  return 'INPC Promedio';
}

function _ajValorER(mapa, l){
  const x = mapa[l.cuenta.id];
  if (!x || !finito(x.ajust)) return 0;
  if (l.rol === 'OTRO_EGRESO' || l.rol === 'ISLR') return -Math.abs(x.ajust);
  return (x.signo || 1) * x.ajust;
}

function _ajERSheet(erC, erD, erE, a1, a2, cierre){
  const mapC = _ajMapaER(erC), mapD = _ajMapaER(erD), mapE = _ajMapaER(erE);
  const filas = [];
  const lineasRol = function(er, rol){ return er.lineas.filter(function(l){ return l.rol === rol; }); };
  const filaLinea = function(l){
    const vC = _ajValorER(mapC, l), vD = _ajValorER(mapD, l), vE = _ajValorER(mapE, l);
    const n = filas.length + 1;
    filas.push([
      _ajT(_ajEtiquetaER(l), 0), _ajT(_ajBaseER(l), 0),
      _ajN(vC, 7), _ajN(vD, 7), _ajN(vE, 7),
      _ajF('IFERROR((E' + n + '-D' + n + ')/D' + n + ',0)', _ajVar(vE, vD), 8)
    ]);
  };
  const filaTotal = function(label, base, vC, vD, vE){
    const n = filas.length + 1;
    filas.push([
      _ajT(label, 1), _ajT(base, 0),
      _ajN(vC, 14), _ajN(vD, 14), _ajN(vE, 14),
      _ajF('IFERROR((E' + n + '-D' + n + ')/D' + n + ',0)', _ajVar(vE, vD), 8)
    ]);
  };
  const nombreGrupo = function(er, rol, prefijo, porDefecto){
    const ls = lineasRol(er, rol);
    return prefijo + (ls.length === 1 ? ls[0].cuenta.nombre : porDefecto);
  };
  const total = function(er, grupo, key){
    return er.sub[grupo] ? er.sub[grupo][key] : 0;
  };

  filas.push([_ajT('ESTADO DE RESULTADOS AJUSTADO POR INFLACIÓN COMPARATIVO', 11)]);
  filas.push([_ajT('Por los ejercicios terminados el 31/12/' + a1 + ' y 31/12/' + a2 +
    ' (Cifras en moneda constante del ' + fechaCorta(cierre) + ')', 0)]);
  filas.push([]);
  filas.push([
    _ajT('Concepto / Partida', 12), _ajT('Base de Reexpresión', 12),
    _ajT(a1 + ' (Moneda Dic-' + a1 + ')', 12), _ajT(a1 + ' (Moneda Dic-' + a2 + ')', 12),
    _ajT(a2 + ' (Moneda Dic-' + a2 + ')', 12), _ajT('Variación % (Real)', 12)
  ]);

  /* --------------------------------------------------------------- ingresos */
  const ing = lineasRol(erD, 'INGRESO');
  filas.push([
    _ajT(ing.length === 1 ? ing[0].cuenta.nombre : 'Ingresos por Obras, Servicios o Ventas (Bruto)', 0),
    _ajT('INPC Promedio', 0),
    _ajN(total(erC, 'ingresos', 'ajust'), 7), _ajN(total(erD, 'ingresos', 'ajust'), 7),
    _ajN(total(erE, 'ingresos', 'ajust'), 7),
    _ajF('IFERROR((E5-D5)/D5,0)', _ajVar(total(erE, 'ingresos', 'ajust'), total(erD, 'ingresos', 'ajust')), 8)
  ]);

  /* ------------------------------------------------------------------ costo */
  filas.push([_ajT('COSTO DE OBRA, SERVICIOS O VENTAS', 13)]);
  const costo = lineasRol(erD, 'COSTO');
  costo.forEach(filaLinea);
  filaTotal('Total Costo de Obra, Servicios o Ventas', 'Subtotal',
    total(erC, 'costo', 'ajust'), total(erD, 'costo', 'ajust'), total(erE, 'costo', 'ajust'));
  filaTotal('UTILIDAD BRUTA', 'Subtotal', erC.ajust.bruto, erD.ajust.bruto, erE.ajust.bruto);

  /* ----------------------------------------------------------------- gastos */
  filas.push([_ajT('GASTOS OPERATIVOS', 13)]);
  const gastos = lineasRol(erD, 'GASTO');
  gastos.forEach(filaLinea);
  filaTotal('Total Gastos Operativos', 'Subtotal',
    total(erC, 'gastos', 'ajust'), total(erD, 'gastos', 'ajust'), total(erE, 'gastos', 'ajust'));
  filaTotal('UTILIDAD EN OPERACIONES', 'Subtotal',
    erC.ajust.operacional, erD.ajust.operacional, erE.ajust.operacional);

  /* ------------------------------------------------ otros resultados e ISLR */
  filas.push([
    _ajT(nombreGrupo(erD, 'FINANCIERO', '(+) ', 'Beneficio Integral de Financiamiento Neto'), 0),
    _ajT('INPC Promedio', 0),
    _ajN(total(erC, 'financiero', 'ajust'), 7), _ajN(total(erD, 'financiero', 'ajust'), 7),
    _ajN(total(erE, 'financiero', 'ajust'), 7),
    _ajF('IFERROR((E23-D23)/D23,0)', _ajVar(total(erE, 'financiero', 'ajust'), total(erD, 'financiero', 'ajust')), 8)
  ]);
  filas.push([
    _ajT(nombreGrupo(erD, 'OTRO_INGRESO', '(+) ', 'Otros Ingresos'), 0),
    _ajT('INPC Promedio', 0),
    _ajN(total(erC, 'otrosIngresos', 'ajust'), 7), _ajN(total(erD, 'otrosIngresos', 'ajust'), 7),
    _ajN(total(erE, 'otrosIngresos', 'ajust'), 7),
    _ajF('IFERROR((E24-D24)/D24,0)', _ajVar(total(erE, 'otrosIngresos', 'ajust'), total(erD, 'otrosIngresos', 'ajust')), 8)
  ]);
  filas.push([
    _ajT(nombreGrupo(erD, 'OTRO_EGRESO', '(-) ', 'Otros Egresos'), 0),
    _ajT('INPC Promedio', 0),
    _ajN(-Math.abs(total(erC, 'otrosEgresos', 'ajust')), 7),
    _ajN(-Math.abs(total(erD, 'otrosEgresos', 'ajust')), 7),
    _ajN(-Math.abs(total(erE, 'otrosEgresos', 'ajust')), 7),
    _ajF('IFERROR((E25-D25)/D25,0)',
      _ajVar(-Math.abs(total(erE, 'otrosEgresos', 'ajust')), -Math.abs(total(erD, 'otrosEgresos', 'ajust'))), 8)
  ]);
  filas.push([
    _ajT(nombreGrupo(erD, 'ISLR', '(-) ', 'Impuesto sobre la Renta'), 0),
    _ajT('INPC Promedio', 0),
    _ajN(-Math.abs(total(erC, 'islr', 'ajust')), 7),
    _ajN(-Math.abs(total(erD, 'islr', 'ajust')), 7),
    _ajN(-Math.abs(total(erE, 'islr', 'ajust')), 7),
    _ajF('IFERROR((E26-D26)/D26,0)',
      _ajVar(-Math.abs(total(erE, 'islr', 'ajust')), -Math.abs(total(erD, 'islr', 'ajust'))), 8)
  ]);

  filaTotal('UTILIDAD ANTES DE RESULTADO MONETARIO (REME)', 'Subtotal',
    erC.ajust.sinReme, erD.ajust.sinReme, erE.ajust.sinReme);
  filaTotal('(+/-) Resultado Monetario del Ejercicio (REME)', 'Posición Monetaria',
    erC.reme, erD.reme, erE.reme);
  filaTotal('UTILIDAD / (PÉRDIDA) NETA DEL EJERCICIO', 'Total Final',
    erC.ajust.neto, erD.ajust.neto, erE.ajust.neto);

  return {nombre: 'ER_Ajustado_' + a1 + '_' + a2, filas: filas, anchos: [58, 24, 20, 20, 20, 16]};
}

/* ================================================ EFE histórico y reexpresado
   Un solo estado con cinco columnas: los dos ejercicios históricos y el Año 1
   en su moneda de cierre y en la moneda de presentación, más el ejercicio
   actual. El EFE de 2022 no se presenta: la plantilla histórica no trae los
   saldos de apertura de 2021 y el sistema no inventa el efectivo inicial. */
function _ajEFESheet(m, fases, a1, a2, cierre){
  const fuentes = [
    m.efe.porAnio[a1] ? m.efe.porAnio[a1].hist : null,
    m.efe.porAnio[a2] ? m.efe.porAnio[a2].hist : null,
    fases.fase1.efe ? fases.fase1.efe.ajust : null,
    m.efe.porAnio[a1] ? m.efe.porAnio[a1].ajust : null,
    m.efe.porAnio[a2] ? m.efe.porAnio[a2].ajust : null
  ];
  const filas = [];
  const f = function(o, k){ return (o && finito(o[k])) ? o[k] : 0; };
  const fila = function(txt, fn, estilo){
    const v = fuentes.map(function(o){ return num(fn(o || {})); });
    const n = filas.length + 1;
    filas.push([
      _ajT(txt, estilo || 0),
      _ajN(v[0], estilo === 1 ? 14 : 7), _ajN(v[1], estilo === 1 ? 14 : 7),
      _ajN(v[2], estilo === 1 ? 14 : 7), _ajN(v[3], estilo === 1 ? 14 : 7),
      _ajN(v[4], estilo === 1 ? 14 : 7),
      _ajF('IFERROR((F' + n + '-E' + n + ')/E' + n + ',0)', _ajVar(v[4], v[3]), 8)
    ]);
  };
  const lineas = function(clave){
    const orden = [], vistos = {};
    fuentes.forEach(function(o){
      if (!o) return;
      (o[clave] || []).forEach(function(l){
        if (!vistos[l.cuenta.id]){ vistos[l.cuenta.id] = true; orden.push(l.cuenta); }
      });
    });
    return orden;
  };
  const lineaDe = function(o, clave, cuenta){
    if (!o) return 0;
    const l = (o[clave] || []).filter(function(x){ return x.cuenta.id === cuenta.id; })[0];
    return l ? l.monto : 0;
  };
  const seccionClave = function(txt){
    filas.push([_ajT(txt, 13)]);
  };

  filas.push([_ajT('ESTADO DE FLUJOS DE EFECTIVO — HISTÓRICO Y REEXPRESADO (MÉTODO INDIRECTO)', 11)]);
  filas.push([_ajT('Ejercicios ' + a1 + ' y ' + a2 + ' — cifras históricas y en moneda constante del ' +
    fechaCorta(cierre) + ' (Sección 31 NIIF para las PYMES)', 0)]);
  filas.push([]);
  filas.push([
    _ajT('Concepto', 12), _ajT(a1 + ' Histórico', 12), _ajT(a2 + ' Histórico', 12),
    _ajT(a1 + ' Reexpresado (Dic-' + a1 + ')', 12),
    _ajT(a1 + ' Reexpresado (Dic-' + a2 + ')', 12),
    _ajT(a2 + ' Reexpresado (Dic-' + a2 + ')', 12),
    _ajT('Variación % (Real ' + a2 + ' vs ' + a1 + ')', 12)
  ]);

  seccionClave('ACTIVIDADES DE OPERACIÓN');
  fila('Utilidad neta del ejercicio', function(o){ return f(o, 'utilidadNeta'); });
  fila('Depreciación', function(o){ return f(o, 'depreciacion'); });
  fila('Apartado para reserva legal', function(o){ return f(o, 'reserva'); });
  lineas('operacionActivos').forEach(function(c){
    fila('Aumento o disminución ' + c.nombre, function(o){ return lineaDe(o, 'operacionActivos', c); });
  });
  lineas('operacionPasivos').forEach(function(c){
    fila('Aumento o disminución ' + c.nombre, function(o){ return lineaDe(o, 'operacionPasivos', c); });
  });
  fila('Efectivo neto de actividades de operación', function(o){ return f(o, 'operacion'); }, 1);

  seccionClave('ACTIVIDADES DE INVERSIÓN');
  fila('Aumento de propiedad, planta y equipo', function(o){ return -f(o, 'adquisiciones'); });
  lineas('inversionLineas').forEach(function(c){
    fila('Aumento o disminución ' + c.nombre, function(o){ return lineaDe(o, 'inversionLineas', c); });
  });
  fila('Efectivo neto de actividades de inversión', function(o){ return f(o, 'inversion'); }, 1);

  seccionClave('ACTIVIDADES DE FINANCIACIÓN');
  lineas('financiacionLineas').forEach(function(c){
    fila('Aumento (disminución) ' + c.nombre, function(o){ return lineaDe(o, 'financiacionLineas', c); });
  });
  fila('Aportes de capital', function(o){ return f(o, 'capital'); });
  fila('Dividendos pagados', function(o){ return -f(o, 'dividendos'); });
  fila('Otras variaciones del patrimonio', function(o){ return f(o, 'conciliacion'); });
  fila('Efectivo neto de actividades de financiación', function(o){ return f(o, 'financiacion'); }, 1);

  fila('AUMENTO (DISMINUCIÓN) NETO DEL EFECTIVO', function(o){ return f(o, 'cambioNeto'); }, 1);
  fila('Efectivo al inicio del año', function(o){ return f(o, 'saldoInicial'); });
  fila('Efectivo al final del año', function(o){ return f(o, 'saldoFinal'); }, 1);
  filas.push([]);
  fila('Control de cuadre (calculado − efectivo real)', function(o){ return f(o, 'diferencia'); });
  filas.push([]);
  filas.push([_ajT('Nota: el flujo de 2022 no se presenta porque la plantilla no incluye los saldos iniciales de 2021. ' +
    'Con el ejercicio 2021 cargado, el sistema calcula y presenta ese flujo.', 0)]);

  return {nombre: 'EFE_Historico_Ajustado', filas: filas, anchos: [64, 18, 18, 20, 20, 20, 18]};
}

/* ============================================ EMP histórico y reexpresado
   Los bloques de 2023 y 2024 se arman con los movimientos históricos y con
   los movimientos reexpresados: el Año 1 en su moneda de cierre y en la
   moneda de presentación, y el ejercicio actual. El total de cada bloque
   coincide con el ESF del mismo modo y período. */
function _ajEMPSheet(m, fases, a1, a2, cierre){
  const filas = [];
  const titulo = function(txt){
    filas.push([_ajT(txt, 13)]);
  };
  const bloque = function(emp, tituloBloque){
    if (!emp){
      filas.push([_ajT(tituloBloque + ' — no disponible', 0)]);
      filas.push([]);
      return;
    }
    filas.push([_ajT(tituloBloque, 13)]);
    filas.push([
      _ajT('Concepto', 12), _ajT('Saldo al ' + emp.anterior, 12), _ajT('Aportes', 12),
      _ajT('Apropiaciones', 12), _ajT('Otras variaciones', 12),
      _ajT('Resultado del ejercicio', 12), _ajT('Saldo al ' + emp.anio, 12)
    ]);
    emp.filas.forEach(function(x){
      const total = x.concepto === 'Total patrimonio';
      filas.push([
        _ajT(x.concepto, total ? 1 : 0), _ajN(x.inicial, 7), _ajN(x.aportes, 7),
        _ajN(x.otros >= 0 ? x.otros : 0, 7), _ajN(x.otros < 0 ? x.otros : 0, 7),
        _ajN(x.resultado, 7), _ajN(x.final, total ? 14 : 7)
      ]);
    });
    filas.push([]);
  };

  filas.push([_ajT('ESTADO DE MOVIMIENTOS DEL PATRIMONIO — HISTÓRICO Y REEXPRESADO', 11)]);
  filas.push([_ajT('Ejercicios ' + a1 + ' y ' + a2 + ' — apertura, movimientos y cierre en cifras históricas y en moneda constante del ' +
    fechaCorta(cierre), 0)]);
  filas.push([]);
  filas.push([_ajT('MOVIMIENTO HISTÓRICO', 12)]);
  bloque((m.esf.empHist || {})[a1], 'Ejercicio ' + a1 + ' (saldos históricos)');
  bloque((m.esf.empHist || {})[a2], 'Ejercicio ' + a2 + ' (saldos históricos)');

  filas.push([_ajT('MOVIMIENTO REEXPRESADO', 12)]);
  bloque(fases.fase1.emp, 'Ejercicio ' + a1 + ' (moneda Dic-' + a1 + ')');
  bloque(m.esf.emp[a1], 'Ejercicio ' + a1 + ' (moneda Dic-' + a2 + ')');
  bloque(m.esf.emp[a2], 'Ejercicio ' + a2 + ' (moneda Dic-' + a2 + ')');

  filas.push([_ajT('Nota: el saldo final de cada bloque coincide con el patrimonio del ESF del mismo modo y período. ' +
    'El resultado del ejercicio se muestra después del apartado para la reserva legal; el apartado aparece en la columna «Apropiaciones». ' +
    'La composición de Reserva Legal y Resultados Acumulados se toma de la Relación de Patrimonio; cuando el ESF declarado difiere ' +
    'solo en la clasificación pero la suma del patrimonio coincide, se presenta la composición del detalle (reclasificación informativa).', 0)]);

  return {nombre: 'EMP_Historico_Ajustado', filas: filas, anchos: [46, 22, 18, 18, 18, 20, 22]};
}

function _ajPpeSheet(m, estado, a1, a2, cierre){
  const filas = [];
  const catOrden = {EDIFICACIONES:0, MAQUINARIAS:1, MOBILIARIO:2, TERRENOS:3, CONSTRUCCIONES:4, OTROS:5};
  const catTxt = {EDIFICACIONES:'Edificaciones', MAQUINARIAS:'Maquinarias y Equipos',
    MOBILIARIO:'Mobiliario y Vehículo', TERRENOS:'Terrenos', CONSTRUCCIONES:'Construcciones', OTROS:'Otros'};
  const orden = {};
  (estado.ppe || []).forEach(function(a, i){ orden[a.id] = i; });
  const activos = m.ppe.activos.slice().sort(function(a, b){
    const ca = catOrden[a.categoria] === undefined ? 99 : catOrden[a.categoria];
    const cb = catOrden[b.categoria] === undefined ? 99 : catOrden[b.categoria];
    if (ca !== cb) return ca - cb;
    return (orden[a.id] === undefined ? 9999 : orden[a.id]) - (orden[b.id] === undefined ? 9999 : orden[b.id]);
  });

  filas.push([_ajT('CÉDULA DE PROPIEDAD, PLANTA Y EQUIPO REEXPRESADA (' + a1 + ' – ' + a2 + ')', 11)]);
  filas.push([_ajT('Ajustada desde fecha de origen con INPC BCV (Base Dic-2007 = 100) a moneda de cierre Dic-' + a2, 0)]);
  filas.push([]);
  filas.push([
    _ajT('Grupo', 12), _ajT('Descripción del Bien', 12), _ajT('Fecha Origen', 12), _ajT('INPC Origen', 12),
    _ajT('Costo Histórico', 12), _ajT('Dep. Acum. ' + a2 + ' Hist.', 12), _ajT('Valor Neto Hist. ' + a2, 12),
    _ajT('Factor Dic-' + a2, 12), _ajT('Costo Ajustado ' + a2, 12), _ajT('Dep. Ejercicio ' + a2 + ' Aj.', 12),
    _ajT('Valor Neto Aj. ' + a2, 12)
  ]);

  let sumaCosto = 0, sumaDep = 0, sumaNeto = 0, sumaCostoAjust = 0, sumaDepAjust = 0, sumaNetoAjust = 0;
  activos.forEach(function(reg, i){
    const a = reg.ficha || {};
    const r = i + 5;
    const costo = num(reg.costo);
    const depAcum = num(reg.depAcumPorAnio[a2]);
    const neto = costo - depAcum;
    const factor = finito(reg.factor) ? reg.factor : 1;
    const depEjercicio = num(reg.depPorAnio[a2]);
    const costoAjust = costo * factor;
    const depAjust = depEjercicio * factor;
    const netoAjust = neto * factor;
    sumaCosto += costo; sumaDep += depAcum; sumaNeto += neto;
    sumaCostoAjust += costoAjust; sumaDepAjust += depAjust; sumaNetoAjust += netoAjust;
    filas.push([
      _ajT(catTxt[reg.categoria] || reg.categoria || 'Otros', 0),
      _ajT(a.nombre || reg.id, 0),
      _ajT(a.fecha || '', 0),
      _ajN(indiceDe(m.mapa, a.fecha), 7),
      _ajN(costo, 7), _ajN(depAcum, 7),
      _ajF('E' + r + '-F' + r, neto, 7),
      _ajN(factor, 9),
      _ajF('E' + r + '*H' + r, costoAjust, 7),
      _ajN(depAjust, 7),
      _ajF('G' + r + '*H' + r, netoAjust, 7)
    ]);
  });

  const n = filas.length + 1;
  const ult = activos.length + 4;
  filas.push([
    _ajT('TOTAL PROPIEDAD, PLANTA Y EQUIPO', 1), '', '', '',
    _ajF('SUM(E5:E' + ult + ')', sumaCosto, 14),
    _ajF('SUM(F5:F' + ult + ')', sumaDep, 14),
    _ajF('SUM(G5:G' + ult + ')', sumaNeto, 14),
    '',
    _ajF('SUM(I5:I' + ult + ')', sumaCostoAjust, 14),
    _ajF('SUM(J5:J' + ult + ')', sumaDepAjust, 14),
    _ajF('SUM(K5:K' + ult + ')', sumaNetoAjust, 14)
  ]);
  void n;

  return {nombre: 'Cedula_PPE_Ajustada', filas: filas,
    anchos: [22, 44, 12, 20, 16, 16, 16, 16, 16, 16, 16]};
}

function _ajPatSheet(m, estado, a1, a2, cierre){
  const filas = [];
  const movs = m.patrimonio.movimientos.filter(function(x){
    return x.tipo === 'CAPITAL' || x.tipo === 'RESERVA';
  });
  const cierre1 = finDeAnio(a1);

  filas.push([_ajT('CÉDULA DE PATRIMONIO REEXPRESADO POR ESTRATO DE ORIGEN', 11)]);
  filas.push([_ajT('Capital Social y Reserva Legal reexpresados desde fecha de origen (Sección 31 NIIF para las PYMES)', 0)]);
  filas.push([]);
  filas.push([
    _ajT('Concepto / Estrato', 12), _ajT('Fecha Origen', 12), _ajT('INPC Origen', 12),
    _ajT('Monto Histórico', 12), _ajT('Factor Dic-' + a1, 12), _ajT('Ajustado Dic-' + a1, 12),
    _ajT('Factor Dic-' + a2, 12), _ajT('Ajustado Dic-' + a2, 12)
  ]);

  let sumaHist = 0, sumaA1 = 0, sumaA2 = 0;
  movs.forEach(function(x, i){
    const r = i + 5;
    const factor1 = (x.fecha <= cierre1) ? (factorEntre(m.mapa, cierre1, x.fecha) || 0) : 0;
    const factor2 = finito(x.factor) ? x.factor : 0;
    const a1Val = x.monto * factor1;
    const a2Val = x.monto * factor2;
    sumaHist += x.monto; sumaA1 += a1Val; sumaA2 += a2Val;
    let concepto = String(x.concepto || '');
    if (/^apartado reserva legal/i.test(concepto)){
      concepto = 'Apartado reserva legal ' + String(x.fecha || '').slice(0, 4);
    } else {
      concepto = concepto.replace(/\s+ejercicio\b/gi, '');
    }
    filas.push([
      _ajT(concepto, 0),
      _ajT(x.fecha || '', 0),
      _ajN(indiceDe(m.mapa, x.fecha), 7),
      _ajN(x.monto, 7),
      _ajN(factor1, 9),
      _ajF('D' + r + '*E' + r, a1Val, 7),
      _ajN(factor2, 9),
      _ajF('D' + r + '*G' + r, a2Val, 7)
    ]);
  });

  const ult = movs.length + 4;
  filas.push([
    _ajT('TOTAL CAPITAL SOCIAL + RESERVA LEGAL', 1), '', '',
    _ajF('SUM(D5:D' + ult + ')', sumaHist, 14), '',
    _ajF('SUM(F5:F' + ult + ')', sumaA1, 14), '',
    _ajF('SUM(H5:H' + ult + ')', sumaA2, 14)
  ]);

  return {nombre: 'Cedula_Patrimonio_Ajustado', filas: filas,
    anchos: [40, 12, 20, 16, 16, 16, 16, 16]};
}

function _ajPctTexto(n, dec){
  if (!finito(n)) return '—';
  return n.toFixed(dec === undefined ? 2 : dec);
}

function _ajNotaFechas(estado){
  const cambios = (estado.ppe || []).filter(function(a){
    return a.fechas && Object.keys(a.fechas).length > 1;
  });
  if (!cambios.length) return 'Se usó la fecha de origen informada para cada activo.';
  const partes = cambios.map(function(a){
    let nombre = a.nombre;
    let mm;
    if ((mm = /^Local comercial ubicado en (.+)$/i.exec(nombre))) nombre = 'Local ' + mm[1];
    else if (/^Parcela 25-25/i.test(nombre)) nombre = 'Parcela 25-25';
    else if (/^Laptop Dell/i.test(nombre)) nombre = 'Laptop Dell';
    return nombre + ': ' + a.fecha;
  });
  return 'Se estandarizaron las fechas de origen consistentes en el archivo (' + partes.join('; ') + ').';
}

function _ajParamSheet(m, estado, a1, a2, cierre){
  const a0 = a1 - 1;
  const idx = function(y){ return indiceDe(m.mapa, y + '-12'); };
  const prom = function(y){ return promedioDeAnio(m.mapa, y); };
  const i0 = idx(a0), i1 = idx(a1), i2 = idx(a2);
  const p0 = prom(a0), p1 = prom(a1), p2 = prom(a2);
  const inf1 = (finito(i0) && finito(i1) && i0) ? (i1 / i0 - 1) : null;
  const inf2 = (finito(i1) && finito(i2) && i1) ? (i2 / i1 - 1) : null;
  const fProm0 = (finito(i1) && finito(p0) && p0) ? i1 / p0 : null;
  const fProm1 = (finito(i1) && finito(p1) && p1) ? i1 / p1 : null;
  const fProm2 = (finito(i2) && finito(p2) && p2) ? i2 / p2 : null;
  const fInter = (finito(i1) && finito(i2) && i1) ? i2 / i1 : null;
  const filas = [];

  filas.push([_ajT('PARÁMETROS DE INFLACIÓN (INPC BCV BASE DIC-2007) Y NOTAS METODOLÓGICAS', 11)]);
  filas.push([]);
  filas.push([_ajT('Parámetro / Indicador', 12), _ajT('Valor / Índice', 12), _ajT('Factor / Variación', 12)]);
  filas.push([_ajT('INPC Diciembre ' + a0, 0), _ajN(i0, 7), _ajT('-', 0)]);
  filas.push([_ajT('INPC Diciembre ' + a1, 0), _ajN(i1, 7),
    _ajT('Inflación ' + a1 + ': ' + _ajPctTexto(inf1 === null ? null : inf1 * 100, 2) + '%', 0)]);
  filas.push([_ajT('INPC Diciembre ' + a2, 0), _ajN(i2, 7),
    _ajT('Inflación ' + a2 + ': ' + _ajPctTexto(inf2 === null ? null : inf2 * 100, 2) + '%', 0)]);
  filas.push([_ajT('INPC Promedio ' + a0, 0), _ajN(p0, 7),
    _ajT('Factor Prom ' + a0 + ' -> Dic ' + a1 + ': ' + _ajPctTexto(fProm0, 4), 0)]);
  filas.push([_ajT('INPC Promedio ' + a1, 0), _ajN(p1, 7),
    _ajT('Factor Prom ' + a1 + ' -> Dic ' + a1 + ': ' + _ajPctTexto(fProm1, 4), 0)]);
  filas.push([_ajT('INPC Promedio ' + a2, 0), _ajN(p2, 7),
    _ajT('Factor Prom ' + a2 + ' -> Dic ' + a2 + ': ' + _ajPctTexto(fProm2, 4), 0)]);
  filas.push([_ajT('Factor Actualización Dic ' + a1 + ' -> Dic ' + a2, 0), _ajN(fInter, 10),
    _ajT('Multiplicador para cifras comparativas ' + a1, 0)]);
  filas.push([]);
  filas.push([_ajT('SUPUESTOS Y NOTAS TÉCNICAS (SECCIÓN 31 NIIF PARA LAS PYMES)', 1)]);
  filas.push([_ajT('1. Unidad de medida: Todas las cifras comparativas de ' + a1 + ' y ' + a2 +
    ' se presentan expresadas en moneda constante del ' + fechaCorta(cierre) + '.', 0)]);
  filas.push([_ajT('2. Inventarios: Al no disponerse de capas mensuales de compra/rotación, se clasificaron como ' +
    'partida NO MONETARIA y se reexpresaron con el INPC promedio del ejercicio respectivo.', 0)]);
  filas.push([_ajT('3. Propiedad, Planta y Equipo: ' + _ajNotaFechas(estado), 0)]);
  filas.push([_ajT('4. Patrimonio: Se utilizaron los estratos históricos de Capital Social y Reserva Legal ' +
    'detallados en la hoja Relacion_Patrimonio del archivo fuente.', 0)]);
  const inf1Coma = _ajPctTexto(inf1 === null ? null : inf1 * 100, 2).replace('.', ',');
  const inf2Coma = _ajPctTexto(inf2 === null ? null : inf2 * 100, 2).replace('.', ',');
  filas.push([_ajT('5. Resultado Monetario del Ejercicio (REME): Refleja la pérdida de poder adquisitivo por ' +
    'mantener una posición monetaria neta activa durante ejercicios de alta inflación (' +
    inf1Coma + '% en ' + a1 + ' y ' + inf2Coma + '% en ' + a2 + ').', 0)]);

  return {nombre: 'Parametros_INPC_y_Notas', filas: filas, anchos: [58, 28, 52]};
}

function _ajResumenSheet(esfD, esfE, erD, erE, a1, a2, cierre){
  const ppeD = _ajSumaESF(esfD, function(l){ return l.cuenta.derivada === 'PPE'; });
  const ppeE = _ajSumaESF(esfE, function(l){ return l.cuenta.derivada === 'PPE'; });
  const filas = [];
  const fila = function(label, vB, vC){
    const n = filas.length + 1;
    filas.push([
      _ajT(label, 1), _ajN(vB, 7), _ajN(vC, 7),
      _ajF('IFERROR((C' + n + '-B' + n + ')/ABS(B' + n + '), 0)', (vB ? (vC - vB) / Math.abs(vB) : 0), 8)
    ]);
  };

  filas.push([_ajT('RESUMEN EJECUTIVO — ESTADOS FINANCIEROS AJUSTADOS POR INFLACIÓN (' + a1 + ' – ' + a2 + ')', 11)]);
  filas.push([_ajT('Cifras en moneda constante del ' + fechaCorta(cierre) + ' — Sección 31 NIIF para las PYMES', 0)]);
  filas.push([]);
  filas.push([
    _ajT('Indicador Clave', 12), _ajT(a1 + ' (Moneda Dic-' + a2 + ')', 12),
    _ajT(a2 + ' (Moneda Dic-' + a2 + ')', 12), _ajT('Variación Real %', 12)
  ]);
  fila('Total Activos', esfD.totalActivoAjust, esfE.totalActivoAjust);
  fila('Propiedad, Planta y Equipo (Neto)', ppeD, ppeE);
  fila('Total Pasivos', esfD.totalPasivoAjust, esfE.totalPasivoAjust);
  fila('Total Patrimonio', esfD.totalPatrimonioAjust, esfE.totalPatrimonioAjust);
  fila('Ingresos Operativos', erD.sub.ingresos.ajust, erE.sub.ingresos.ajust);
  fila('Utilidad antes de REME', erD.ajust.sinReme, erE.ajust.sinReme);
  fila('REME (Resultado Monetario)', erD.reme, erE.reme);
  fila('Utilidad / (Pérdida) Neta Real', erD.ajust.neto, erE.ajust.neto);

  return {nombre: 'Resumen_Ejecutivo', filas: filas, anchos: [38, 26, 26, 18]};
}

function libroAjustadoXLSX(estado){
  const m = calcularConPrecision(estado, 10);
  const anios = (m.anios || []).slice();
  if (anios.length < 2){
    throw new Error('El libro ajustado requiere al menos dos ejercicios modelados (comparativo y actual).');
  }
  const a2 = anios[anios.length - 1];
  const a1 = anios[anios.length - 2];
  const cierre = m.cierre || (estado.empresa && estado.empresa.cierre);
  const fases = m.fases || calcularFases(m);
  if (!fases || !fases.fase1){
    throw new Error('No se pudo calcular el Año 1 del flujo; revise los índices y la carga de saldos.');
  }
  const esfC = fases.fase1.esf, erC = fases.fase1.er;
  const esfD = m.esf.porAnio[a1], esfE = m.esf.porAnio[a2];
  const erD = m.er.porAnio[a1], erE = m.er.porAnio[a2];

  const hojas = [
    _ajResumenSheet(esfD, esfE, erD, erE, a1, a2, cierre),
    _ajESFSheet(esfC, esfD, esfE, a1, a2, cierre),
    _ajERSheet(erC, erD, erE, a1, a2, cierre),
    _ajEFESheet(m, fases, a1, a2, cierre),
    _ajEMPSheet(m, fases, a1, a2, cierre),
    _ajPpeSheet(m, estado, a1, a2, cierre),
    _ajPatSheet(m, estado, a1, a2, cierre),
    _ajParamSheet(m, estado, a1, a2, cierre)
  ];
  return crearXLSX(hojas);
}
