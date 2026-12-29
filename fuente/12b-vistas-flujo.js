/* ================================================================ VISTAS
   Interfaz del flujo: mapa de fases, pasos, formularios y correlación.
   ========================================================================== */

function factorCelda(f){
  return (f === null || f === undefined || !finito(Number(f))) ? '—' : factorTxt(Number(f));
}

function etiquetaCuenta(c){
  return escapar((c.codigo ? c.codigo + ' · ' : '') + c.nombre) +
    (c.derivada ? ' <span class="calc">calculado</span>' : '');
}

function pillClaseCuenta(c){
  if (c.rol) return pill('Resultado', 'nomon');
  if (c.derivada === 'PPE') return pill('Ficha PPE', 'nomon');
  if (c.derivada === 'PAT') return pill('Ficha patrimonio', 'nomon');
  if (c.derivada === 'RE') return pill('Resultados acumulados', 'nomon');
  return c.naturaleza === 'MONETARIA' ? pill('Monetaria', 'mon') : pill('No monetaria', 'nomon');
}

function badgePaso(e){
  if (e === 'ok') return pill('Cumple', 'ok');
  if (e === 'warn') return pill('Revisar', 'warn');
  if (e === 'err') return pill('Error', 'err');
  return pill('Pendiente', 'neutro');
}

function migasFlujo(texto){
  return '<div class="migas no-print"><button class="btn mini" data-accion="flujo-paso" data-paso="resumen">← Mapa de fases</button>' +
    '<span>' + escapar(texto) + '</span></div>';
}

function bloqueChequeos(lista, titulo){
  if (!lista || !lista.length) return '';
  let h = '<div class="card"><header><h3>' + escapar(titulo || 'Verificaciones') + '</h3><div class="der">' +
    pill(String(lista.filter(function(c){ return c.ok; }).length) + '/' + lista.length, lista.every(function(c){ return c.ok; }) ? 'ok' : 'err') +
    '</div></header><div class="cuerpo"><div class="lista-chequeos">';
  lista.forEach(function(c){
    h += '<div class="chequeo ' + (c.ok ? 'ok' : 'err') + '"><span class="marca">' + (c.ok ? '✓' : '×') + '</span>' +
      '<div><b>' + escapar(c.nombre) + '</b><div class="det">' + escapar(c.detalle) + '</div></div></div>';
  });
  return h + '</div></div></div>';
}

function opcionesCuentas(estado, filtro){
  return (estado.cuentas || []).filter(filtro).map(function(c){
    return '<option value="' + escapar(c.id) + '">' + escapar((c.codigo ? c.codigo + ' · ' : '') + c.nombre) + '</option>';
  }).join('');
}

function campoForm(etiqueta, interior, pista){
  return '<div class="campo"><label>' + escapar(etiqueta) + '</label>' + interior +
    (pista ? '<span class="pista">' + escapar(pista) + '</span>' : '') + '</div>';
}

function formIndices(f){
  if (!f.cierre1) return '';
  const v1 = f.indice1 === null ? '' : Number(f.indice1).toFixed(4);
  const v2 = f.indice2 === null ? '' : Number(f.indice2).toFixed(4);
  return '<div class="form-caja no-print"><h4>Índices de cierre y factor interanual</h4>' +
    '<div class="form-fila">' +
    campoForm('INPC cierre Año ' + f.a1 + ' (' + periodoDe(f.cierre1) + ')',
      '<input id="flujo-idx1" class="inp" inputmode="decimal" value="' + escapar(v1) + '">') +
    campoForm('INPC cierre Año ' + f.a2 + ' (' + periodoDe(f.cierre2) + ')',
      '<input id="flujo-idx2" class="inp" inputmode="decimal" value="' + escapar(v2) + '">') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-indices">Aplicar índices</button></div>' +
    '</div>' +
    '<p class="pista">Factor interanual = INPC cierre Año ' + f.a2 + ' ÷ INPC cierre Año ' + f.a1 + ' = <b>' +
    factorTxt(f.factorInteranual) + '</b>. Al aplicar se actualiza la serie del índice en esos dos meses.</p></div>';
}

function formSaldo(estado, anio, etiqueta){
  return '<div class="form-caja no-print"><h4>Captura rápida de saldos · ' + escapar(etiqueta) + '</h4>' +
    '<div class="form-fila">' +
    campoForm('Cuenta', '<select id="flujo-cuenta" class="inp">' +
      opcionesCuentas(estado, function(c){ return !c.derivada; }) + '</select>') +
    campoForm('Saldo histórico', '<input id="flujo-valor" class="inp" inputmode="decimal" placeholder="0,00">') +
    campoForm('Origen (AAAA-MM)', '<input id="flujo-origen" class="inp" type="month">') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-saldo" data-anio="' + anio + '">Guardar saldo</button></div>' +
    '</div><p class="pista">La fecha de origen solo se usa en cuentas no monetarias con método cierre/origen. Para el resto queda como referencia.</p></div>';
}

function formAltaPpe(anio){
  return '<div class="form-caja no-print"><h4>Alta de propiedad, planta y equipo</h4>' +
    '<div class="form-fila">' +
    campoForm('Nombre', '<input id="flujo-ppe-nombre" class="inp" placeholder="Equipo o inmueble">') +
    campoForm('Fecha', '<input id="flujo-ppe-fecha" class="inp" type="date" value="' + anio + '-01-01">') +
    campoForm('Categoría', '<select id="flujo-ppe-cat" class="inp">' +
      ['EDIFICACIONES','MAQUINARIAS','MOBILIARIO','TERRENOS','OTROS'].map(function(c){
        return '<option value="' + c + '">' + c.charAt(0) + c.slice(1).toLowerCase() + '</option>';
      }).join('') + '</select>') +
    campoForm('Costo', '<input id="flujo-ppe-costo" class="inp" inputmode="decimal" placeholder="0,00">') +
    campoForm('Vida (años)', '<input id="flujo-ppe-vida" class="inp" inputmode="decimal" value="10">') +
    campoForm('Dep. del año (opcional)', '<input id="flujo-ppe-dep" class="inp" inputmode="decimal" placeholder="sugerida">') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-alta-ppe" data-anio="' + anio + '">Agregar activo</button></div>' +
    '</div><p class="pista">Si deja la depreciación vacía, el sistema sugiere costo ÷ vida por los meses del año. Puede ajustarla después en Fichas.</p></div>';
}

function formBajaPpe(estado, anio){
  const activos = (estado.ppe || []).map(function(a){
    return '<option value="' + escapar(a.id) + '">' + escapar(a.nombre) + (a.baja ? ' · baja ' + a.baja : '') + '</option>';
  }).join('');
  return '<div class="form-caja no-print"><h4>Baja de un activo</h4>' +
    '<div class="form-fila">' +
    campoForm('Activo', '<select id="flujo-baja-id" class="inp"><option value="">— Seleccione un activo —</option>' + activos + '</select>') +
    campoForm('Fecha de baja', '<input id="flujo-baja-fecha" class="inp" type="date" value="' + anio + '-12-31">') +
    '<div class="campo"><label>&nbsp;</label><div class="acciones-fila">' +
    '<button class="btn" data-accion="flujo-baja-ppe">Registrar baja</button>' +
    '<button class="btn" data-accion="flujo-baja-quitar">Quitar baja</button></div></div>' +
    '</div><p class="pista">La baja saca el activo del saldo al cierre del año. Registre el resultado de la venta o retiro en el ERI; el flujo de efectivo lo señalará si falta el importe cobrado.</p></div>';
}

function formPatrimonio(anio){
  return '<div class="form-caja no-print"><h4>Movimiento de patrimonio</h4>' +
    '<div class="form-fila">' +
    campoForm('Tipo', '<select id="flujo-pat-tipo" class="inp">' +
      TIPOS_PAT.map(function(t){ return '<option value="' + t + '">' + escapar(ETIQUETA_TIPO[t] || t) + '</option>'; }).join('') +
      '</select>') +
    campoForm('Concepto', '<input id="flujo-pat-concepto" class="inp" placeholder="Aporte, dividendo, reserva…">') +
    campoForm('Fecha', '<input id="flujo-pat-fecha" class="inp" type="date" value="' + anio + '-12-31">') +
    campoForm('Monto', '<input id="flujo-pat-monto" class="inp" inputmode="decimal" placeholder="0,00">') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-pat-add" data-anio="' + anio + '">Agregar movimiento</button></div>' +
    '</div><p class="pista">Cada movimiento se reexpresa desde su fecha; la reserva legal se acumula con las fichas.</p></div>';
}

function formEstrato(estado, anio){
  return '<div class="form-caja no-print"><h4>Nuevo estrato no monetario</h4>' +
    '<div class="form-fila">' +
    campoForm('Cuenta', '<select id="flujo-estrato-cuenta" class="inp">' +
      opcionesCuentas(estado, function(c){
        return !c.derivada && !c.rol && c.naturaleza === 'NO_MONETARIA';
      }) + '</select>') +
    campoForm('Fecha de origen', '<input id="flujo-estrato-origen" class="inp" type="month" value="' + anio + '-01">') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-estrato">Registrar estrato</button></div>' +
    '</div><p class="pista">Asigna la fecha de origen y el método cierre/origen a una cuenta no monetaria. Úselo para capas nuevas del Año ' + anio + '.</p></div>';
}

function formReme(metodo){
  return '<div class="form-caja no-print"><h4>Método del REME</h4>' +
    '<div class="form-fila">' +
    campoForm('Método', '<select id="flujo-reme-metodo" class="inp">' +
      '<option value="SALDO"' + (metodo !== 'MONETARIO' ? ' selected' : '') + '>Saldo patrimonial (cuadra los estados) — recomendado</option>' +
      '<option value="MONETARIO"' + (metodo === 'MONETARIO' ? ' selected' : '') + '>Posición monetaria (estimación)</option>' +
      '</select>') +
    '<div class="campo"><label>&nbsp;</label><button class="btn primario" data-accion="flujo-reme">Aplicar método</button></div>' +
    '</div><p class="pista">El método del saldo garantiza activo = pasivo + patrimonio. La estimación monetaria se conserva como control en la hoja de trabajo.</p></div>';
}

/* ------------------------------------------------------------------ FLUJO */

function tarjetaFlujo(m){
  if (!m || !m.anios || !m.anios.length) return '';
  const f = m.fases || calcularFases(m);
  const est = f.resumen && f.resumen.estado ? f.resumen.estado : 'pendiente';
  const etiquetaEstado = est === 'ok' ? 'Operativo' : (est === 'err' ? 'Con errores' : (est === 'warn' ? 'Con avisos' : 'Pendiente'));
  const claseEstado = est === 'ok' ? 'ok' : (est === 'err' ? 'err' : (est === 'warn' ? 'warn' : 'neutro'));
  let h = '<div class="card"><header><h3>Flujo de reexpresión por fases</h3><div class="der">' +
    pill(etiquetaEstado, claseEstado) +
    '</div></header><div class="cuerpo">';
  h += '<p class="ayuda">El sistema organiza el trabajo en tres fases: el Año 1 en su moneda de cierre, el Año 2 con el arranque ' +
    'de saldos y los comparativos. Cada paso tiene su formulario y su verificación.</p>';
  h += '<div class="flujo-mapa tres">';
  [[1,'FASE 1','Año ' + (f.a1 || '—'),['a1','a2','a3'],f.resumen.activo1,f.resumen.resultado1,'a1'],
   [2,'FASE 2','Año ' + (f.a2 || '—'),['b1','b2','b3'],f.resumen.activo2,f.resumen.resultado2,'b1'],
   [3,'FASE 3','Comparativos',['c1','corr'],f.resumen.activoComparativo,f.resumen.resultadoComparativo,'c1']].forEach(function(x){
    const estados = x[3].map(function(id){ return f.pasos && f.pasos[id] ? f.pasos[id].estado : 'pendiente'; });
    const g = estados.indexOf('err') >= 0 ? 'err' : (estados.indexOf('pendiente') >= 0 ? 'pendiente' : 'ok');
    h += '<div class="fase-card" style="box-shadow:none"><header class="fase-cab"><span class="fase-num">' + x[1] + '</span><b>' + x[2] + '</b>' +
      badgePaso(g) + '</header><div class="fase-cuerpo"><div class="fase-resumen" style="border-top:0;margin:0;padding:0">' +
      'Activo ' + fmt(x[4], 0) + (x[5] !== null && x[5] !== undefined ? '<br>Resultado ' + fmt(x[5], 0) : '<br>Control de articulación') + '</div>' +
      '<button class="btn mini" style="align-self:flex-start" data-accion="flujo-paso" data-paso="' + x[6] + '" data-tab="flujo">Abrir</button></div></div>';
  });
  h += '</div>';
  h += '<div class="acciones-fila" style="margin-top:10px">' +
    '<button class="btn primario" data-accion="tab" data-tab="flujo">Abrir el flujo guiado</button>' +
    '<button class="btn" data-accion="flujo-xlsx">Descargar libro de fases</button>' +
    '<span class="ayuda">Factor interanual ' + factorTxt(f.factorInteranual) + ' · ' +
    Object.keys(f.pasos || {}).filter(function(k){ return f.pasos[k].estado === 'ok'; }).length + ' de 8 pasos en verde</span></div>';
  return h + '</div></div>';
}

function vistaFlujo(estado, m){
  const f = m.fases || calcularFases(m);
  let paso = (typeof UI !== 'undefined' && UI.fase) ? UI.fase : 'resumen';
  if (paso !== 'resumen' && !PASOS_FLUJO.some(function(p){ return p.id === paso; })) paso = 'resumen';
  if (!m.anios || !m.anios.length){
    return '<div class="card"><header><h3>El flujo necesita un período</h3></header><div class="cuerpo">' +
      '<p class="ayuda">Defina la entidad, el cierre y los ejercicios; cargue la serie del INPC y los saldos. ' +
      'El flujo de tres fases se arma solo cuando existen el Año 1 y el Año 2.</p>' +
      '<p><button class="btn primario" data-accion="tab" data-tab="entidad">Ir a Entidad y período</button> ' +
      '<button class="btn" data-accion="tab" data-tab="indices">Cargar índices</button> ' +
      '<button class="btn" data-accion="reset-demo">Restaurar demostración</button></p></div></div>';
  }
  const est = f.resumen && f.resumen.estado ? f.resumen.estado : 'pendiente';
  let h = '<div class="kpis">';
  h += kpi('Fase 1 · Año 1', f.a1 ? String(f.a1) : '—',
    f.indice1 === null ? 'Falta el índice de cierre' : 'Moneda de cierre · INPC ' + fmt(f.indice1, 4),
    f.indice1 === null ? 'alerta' : '');
  h += kpi('Fase 2 · Año 2', f.a2 ? String(f.a2) : '—',
    f.indice2 === null ? 'Falta el índice de cierre' : 'Presentación · INPC ' + fmt(f.indice2, 4),
    f.indice2 === null ? 'alerta' : '');
  h += kpi('Factor interanual', factorTxt(f.factorInteranual),
    'INPC cierre Año 2 ÷ INPC cierre Año 1', 'oro');
  h += kpi('Estado del flujo', est === 'err' ? 'Con errores' : (est === 'warn' ? 'Con avisos' : (est === 'ok' ? 'Operativo' : 'Pendiente')),
    Object.keys(f.pasos || {}).filter(function(k){ return f.pasos[k].estado === 'ok'; }).length + ' de ' +
    Object.keys(f.pasos || {}).length + ' pasos en verde', est === 'ok' ? '' : (est === 'err' ? 'alerta' : 'oro'));
  h += '</div>';

  h += '<div class="flujo-tabs no-print">';
  const tabs = [['resumen','Mapa de fases']].concat(PASOS_FLUJO.map(function(p){
    return [p.id, p.codigo + ' · ' + p.titulo];
  }));
  tabs.forEach(function(t){
    const p = f.pasos ? f.pasos[t[0]] : null;
    h += '<button data-accion="flujo-paso" data-paso="' + t[0] + '" aria-current="' + (paso === t[0]) + '">' +
      escapar(t[1]) + (p ? ' <span class="dot ' + p.estado + '"></span>' : '') + '</button>';
  });
  h += '</div>';

  if (paso === 'resumen') h += flujoMapa(estado, m, f);
  else if (paso === 'a1') h += vistaFaseA1(estado, m, f);
  else if (paso === 'a2') h += vistaFaseA2(estado, m, f);
  else if (paso === 'a3') h += vistaFaseA3(estado, m, f);
  else if (paso === 'b1') h += vistaFaseB1(estado, m, f);
  else if (paso === 'b2') h += vistaFaseB2(estado, m, f);
  else if (paso === 'b3') h += vistaFaseB3(estado, m, f);
  else if (paso === 'c1') h += vistaFaseC1(estado, m, f);
  else if (paso === 'corr') h += vistaCorrelacion(estado, m, f);
  return h;
}

function flujoMapa(estado, m, f){
  let h = '';
  if (!f.a1){
    h += '<div class="nota oro"><b>Falta el ejercicio comparativo.</b> El flujo de tres fases necesita dos ejercicios. ' +
      'El Año 2 ya está definido (' + f.a2 + '); agregue el Año 1 en <b>Entidad y período</b>.</div>';
  }
  if (f.resumen && f.resumen.erroresBase){
    h += '<div class="nota rojo"><b>' + f.resumen.erroresBase + ' error(es) del modelo fuera de las fases.</b> ' +
      'El flujo puede mostrar pasos en verde, pero los estados no deben emitirse hasta corregirlos en <b>Alertas</b>.</div>';
  } else if (f.resumen && f.resumen.advertenciasBase){
    h += '<div class="nota oro"><b>' + f.resumen.advertenciasBase + ' advertencia(s) del modelo.</b> ' +
      'Revise <b>Alertas</b> antes de firmar; las fases pueden estar en verde.</div>';
  }
  h += '<div class="flujo-mapa">';
  h += tarjetaFase(1, f, ['a1','a2','a3']);
  h += '<div class="flecha-factor"><span>→</span><b>× ' + factorTxt(f.factorInteranual) + '</b><small>factor<br>interanual</small></div>';
  h += tarjetaFase(2, f, ['b1','b2','b3']);
  h += '<div class="flecha-factor"><span>→</span><b>× ' + factorTxt(f.factorInteranual) + '</b><small>todas<br>las líneas</small></div>';
  h += tarjetaFase(3, f, ['c1','corr']);
  h += '</div>';

  h += '<div class="grid2" style="margin-top:16px"><div>' + formIndices(f) + '</div>' +
    '<div class="card"><header><h3>Flujo interanual de reexpresión</h3></header><div class="cuerpo">' +
    '<div class="formula-flujo">Factor Interanual = <span class="frac"><span>INPC<sub>cierre Año 2</sub></span>' +
    '<span>INPC<sub>cierre Año 1</sub></span></span> = <b>' + fmt(f.indice2, 4) + ' ÷ ' + fmt(f.indice1, 4) + ' = ' + factorTxt(f.factorInteranual) + '</b></div>' +
    '<p class="ayuda">La Fase 1 prepara el Año 1 en su propia moneda de cierre. La Fase 2 arranca el Año 2 multiplicando ' +
    'ese ESF por el factor interanual. La Fase 3 multiplica todas las líneas del Año 1 por el mismo factor para presentarlas ' +
    'en la moneda de cierre del Año 2. El sistema comprueba que los tres caminos coincidan.</p>' +
    '<div class="acciones-fila"><button class="btn mini" data-accion="flujo-paso" data-paso="b1">Ver arranque B1</button>' +
    '<button class="btn mini" data-accion="flujo-paso" data-paso="c1">Ver comparativos C1</button>' +
    '<button class="btn mini" data-accion="flujo-xlsx">Descargar libro de fases</button></div>' +
    '</div></div></div>';

  // Correlación horizontal
  const corr = f.correlacion;
  h += '<div class="card"><header><h3>Correlación horizontal</h3><div class="der">' +
    (corr ? pill(corr.ok ? 'Articulado' : 'Revisar', corr.ok ? 'ok' : 'err') : pill('Pendiente', 'neutro')) +
    '</div></header><div class="cuerpo">';
  h += '<p class="ayuda">Los cuatro estados comparativos se leen con la misma unidad de medida: la columna del Año 1 ya está ' +
    'en moneda de cierre del Año 2. El sistema verifica que el ESF, el ERI, el EMP y el EFE cierren entre sí.</p>';
  h += '<div class="grid2">';
  const bloques = [
    ['ESF', 'Estado de situación financiera comparativo', 'Activo ' + fmt(f.resumen.activoComparativo, 0) + ' → ' + fmt(f.resumen.activo2, 0)],
    ['ERI', 'Estado del resultado integral comparativo', 'Resultado ' + fmt(f.resumen.resultadoComparativo, 0) + ' → ' + fmt(f.resumen.resultado2, 0)],
    ['EMP', 'Movimiento del patrimonio', corr && corr.emp.total ? 'Cierre ' + fmt(corr.emp.total.final, 0) : 'Pendiente'],
    ['EFE', 'Estado de flujo de efectivo', corr && corr.efe.anio2 ? 'Efectivo final ' + fmt(corr.efe.anio2.saldoFinal, 0) : 'Pendiente']
  ];
  bloques.forEach(function(b){
    h += '<div class="fase-paso" style="cursor:default"><div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">' +
      '<span class="cod">' + b[0] + '</span><b>' + escapar(b[1]) + '</b></div>' +
      '<div class="det">' + escapar(b[2]) + '</div></div>';
  });
  h += '</div><p style="margin:12px 0 0"><button class="btn primario mini" data-accion="flujo-paso" data-paso="corr">Abrir correlación horizontal</button></p>';
  h += '</div></div>';

  if (f.correlacion && f.correlacion.chequeos) h += bloqueChequeos(f.correlacion.chequeos, 'Verificación de articulación');
  if (f.alertas && f.alertas.length){
    h += '<div class="card"><header><h3>Alertas del flujo</h3><div class="der">' + pill(String(f.alertas.length), 'err') + '</div></header><div class="cuerpo"><div class="lista-alertas">';
    f.alertas.forEach(function(a){
      h += '<div class="alerta ' + a.nivel + '"><div class="top"><span class="pill ' + (a.nivel === 'err' ? 'err' : 'warn') + '">' +
        (a.nivel === 'err' ? 'Error' : 'Advertencia') + '</span><b>' + escapar(a.titulo) + '</b>' +
        '<span class="mono suave" style="margin-left:auto">' + escapar(a.codigo) + '</span></div>' +
        '<div class="det">' + escapar(a.detalle) + '</div>' + (a.ref ? '<div class="ref">Ir a: ' + escapar(a.ref) + '</div>' : '') + '</div>';
    });
    h += '</div></div></div>';
  }
  return h;
}

function tarjetaFase(numero, f, pasos){
  const anio = numero === 1 ? f.a1 : f.a2;
  const cierre = numero === 1 ? f.cierre1 : f.cierre2;
  const indice = numero === 1 ? f.indice1 : f.indice2;
  const etiqueta = numero === 1 ? 'Moneda de cierre del Año 1' : (numero === 2 ? 'Moneda de cierre del Año 2' : 'Año 1 en moneda del Año 2');
  const tituloAnio = numero === 3
    ? 'Año ' + (f.a1 || '—') + ' → ' + (f.a2 || '—')
    : (anio ? 'Año ' + anio : 'Sin Año 1');
  const estados = pasos.map(function(id){ return f.pasos && f.pasos[id] ? f.pasos[id].estado : 'pendiente'; });
  const global = estados.indexOf('err') >= 0 ? 'err' : (estados.indexOf('pendiente') >= 0 ? 'pendiente' : (estados.indexOf('warn') >= 0 ? 'warn' : 'ok'));
  let h = '<div class="fase-card"><header class="fase-cab"><span class="fase-num">FASE ' + numero + '</span>' +
    '<b>' + escapar(tituloAnio) + '</b>' + badgePaso(global) + '</header>' +
    '<div class="fase-cuerpo"><div class="fase-sub">' + escapar(etiqueta) +
    (cierre ? ' · cierre ' + fechaCorta(cierre) : '') + '<br>' +
    (indice === null ? '<span class="neg">Falta el índice de cierre</span>' : 'INPC ' + fmt(indice, 4)) + '</div>';
  pasos.forEach(function(id){
    const def = PASOS_FLUJO.filter(function(p){ return p.id === id; })[0];
    const p = f.pasos && f.pasos[id] ? f.pasos[id] : {estado:'pendiente', detalle:''};
    h += '<button class="fase-paso" data-accion="flujo-paso" data-paso="' + id + '">' +
      '<span style="display:flex;align-items:center;gap:8px"><span class="cod">' + def.codigo + '</span>' +
      '<b>' + escapar(def.titulo) + '</b><span style="margin-left:auto">' + badgePaso(p.estado) + '</span></span>' +
      '<span class="det">' + escapar(p.detalle || def.detalle) + '</span></button>';
  });
  if (numero === 3){
    h += '<div class="fase-paso" style="cursor:default"><div style="display:flex;align-items:center;gap:8px">' +
      '<span class="cod">C</span><b>Reportes del Año ' + (f.a1 || '—') + '</b></div>' +
      '<div class="det">Moneda de cierre del Año ' + (f.a2 || '—') + ' · activo ' + fmt(f.resumen.activoComparativo, 0) +
      ' · resultado ' + fmt(f.resumen.resultadoComparativo, 0) + '</div></div>';
  }
  h += '<div class="fase-resumen">';
  if (numero === 1){
    h += '<b>Reportes Año ' + (f.a1 || '—') + '</b><br>Activo ' + fmt(f.resumen.activo1, 0) +
      '<br>Resultado ' + fmt(f.resumen.resultado1, 0) + '<br>REME ' + fmt(f.resumen.reme1, 0);
  } else if (numero === 2){
    h += '<b>Reportes Año ' + (f.a2 || '—') + '</b><br>Activo ' + fmt(f.resumen.activo2, 0) +
      '<br>Resultado ' + fmt(f.resumen.resultado2, 0) + '<br>REME ' + fmt(f.resumen.reme2, 0);
  } else {
    h += '<b>Reportes Año ' + (f.a1 || '—') + ' (moneda Año ' + (f.a2 || '—') + ')</b><br>Activo ' +
      fmt(f.resumen.activoComparativo, 0) + '<br>Resultado ' + fmt(f.resumen.resultadoComparativo, 0) +
      '<br>Control ' + (f.fase3 && f.fase3.c1 ? (f.fase3.c1.ok ? 'en verde' : 'revisar') : 'pendiente');
  }
  h += '</div></div></div>';
  return h;
}

/* -------------------------------------------------------------------- A1 */

function vistaFaseA1(estado, m, f){
  let h = migasFlujo('Fase 1 · A1 · Estado de situación financiera del Año 1');
  if (!f.fase1){
    return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">No se pudo preparar el Año 1. ' +
      'Complete el índice de cierre del Año ' + f.a1 + ' en <b>Índices INPC</b>.</div></div></div>' + formIndices(f);
  }
  const esf = f.fase1.esf;
  h += '<div class="kpis">';
  h += kpi('Activo del Año 1', fmt(esf.totalActivoAjust, 0), 'Moneda de cierre ' + f.a1, '');
  h += kpi('Pasivo del Año 1', fmt(esf.totalPasivoAjust, 0), 'Partidas monetarias', 'oro');
  h += kpi('Patrimonio del Año 1', fmt(esf.totalPatrimonioAjust, 0), 'Capital, reservas y resultados', '');
  h += kpi('Ecuación', fmt(esf.ecuacionAjust), 'Activo − pasivo − patrimonio', Math.abs(num(esf.ecuacionAjust)) <= Math.max(TOLERANCIA_CUADRE, num(m.tol, TOLERANCIA_CUADRE)) ? '' : 'alerta');
  h += '</div>';
  h += '<div class="grid2" style="align-items:start">';
  h += formSaldo(estado, f.a1, 'Año ' + f.a1);
  h += '<div class="card"><header><h3>Datos de entrada del Año 1</h3></header><div class="cuerpo">' +
    '<table class="tbl compacta"><tbody>' +
    '<tr><td>Cuentas con saldo cargado</td><td class="num"><b>' + (f.fase1.conteos ? f.fase1.conteos.cuentasConSaldo : 0) + '</b></td></tr>' +
    '<tr><td>Activos en fichas</td><td class="num"><b>' + (f.fase1.conteos ? f.fase1.conteos.activos : 0) + '</b></td></tr>' +
    '<tr><td>Movimientos de patrimonio</td><td class="num"><b>' + (f.fase1.conteos ? f.fase1.conteos.movimientos : 0) + '</b></td></tr>' +
    '<tr><td>Cuentas no monetarias sin origen</td><td class="num"><b class="' + (f.fase1.conteos && f.fase1.conteos.sinOrigen ? 'neg' : '') + '">' +
      (f.fase1.conteos ? f.fase1.conteos.sinOrigen : 0) + '</b></td></tr>' +
    '<tr><td>Índice al cierre</td><td class="num"><b>' + fmt(f.fase1.indice, 4) + '</b></td></tr>' +
    '</tbody></table>' +
    '<div class="acciones-fila" style="margin-top:10px">' +
    '<button class="btn mini" data-accion="tab" data-tab="plan">Plan de cuentas</button>' +
    '<button class="btn mini" data-accion="tab" data-tab="fichas">Fichas</button>' +
    '<button class="btn mini" data-accion="tab" data-tab="indices">Índices</button></div>' +
    '<p class="pista" style="margin-top:8px">Los saldos históricos y las fechas de origen son la entrada de A1. Las cuentas derivadas ' +
    '(PPE, patrimonio y resultados acumulados) se calculan desde las fichas. Si el Año ' + f.a1 + ' no es el primero de la entidad, ' +
    'cargue también los ejercicios anteriores: los resultados acumulados se explican desde los ejercicios modelados. ' +
    'El deterioro, si existe, se registra como cuenta no monetaria de deterioro acumulado con su fecha de origen.</p>' +
    '</div></div></div>';

  h += '<div class="card"><header><h3>Estado de situación financiera reexpresado · Año ' + f.a1 + '</h3><div class="der">' +
    pill('Moneda de cierre ' + fechaCorta(f.cierre1), 'info') + '</div></header><div class="cuerpo sin">' +
    tablaESFFase(esf, 'Año ' + f.a1) + '</div></div>';

  h += '<div class="card"><header><h3>Estratos del Año 1</h3><div class="der">' +
    pill(String(f.fase1.estratos.total) + ' capas', 'neutro') + '</div></header><div class="cuerpo sin">' +
    tablaEstratos(f.fase1.estratos) + '</div></div>';

  h += bloqueChequeos(f.fase1.chequeos, 'Verificación del Año 1');
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="a2">Continuar con A2 · ERI →</button></p>';
  return h;
}

/* -------------------------------------------------------------------- A2 */

function vistaFaseA2(estado, m, f){
  let h = migasFlujo('Fase 1 · A2 · Estado del resultado integral del Año 1');
  if (!f.fase1) return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">Primero complete A1 y el índice del Año 1.</div></div></div>';
  const er = f.fase1.er;
  const depReexp = (er.lineas || []).filter(function(l){ return l.cuenta.derivada === 'DEPRECIACION'; })
    .reduce(function(s, l){ return red(s + l.ajust); }, 0);
  h += '<div class="kpis">';
  h += kpi('Ingresos reexpresados', fmt(er.sub.ingresos.ajust, 0), 'Factor cierre / promedio ' + factorTxt(f.fase1.esf ? (m.factores.prom[f.a1] || null) : null), '');
  h += kpi('Costo de ventas', fmt(er.sub.costo.ajust, 0), 'Reexpresado con el promedio del año', 'oro');
  h += kpi('Resultado del Año 1', fmt(er.ajust.ejercicio, 0), 'Incluye REME ' + fmt(er.reme, 0), 'alerta');
  h += kpi('Depreciación reexpresada', fmt(depReexp, 0), 'Factor de origen de cada activo', '');
  h += '</div>';
  h += '<div class="card"><header><h3>Estado del resultado integral reexpresado · Año ' + f.a1 + '</h3><div class="der">' +
    pill('Moneda de cierre ' + fechaCorta(f.cierre1), 'info') + '</div></header><div class="cuerpo sin">' +
    tablaERFase(er, 'Año ' + f.a1) + '</div></div>';
  h += '<div class="grid2"><div class="nota"><b>Factor de resultados.</b> Ingresos, costos y gastos distintos de la depreciación se reexpresan ' +
    'con el índice promedio del ejercicio. La depreciación usa el factor de origen de cada activo, por eso su reexpresión es distinta.</div>' +
    '<div class="nota oro"><b>REME y resultado.</b> El resultado del ejercicio incluye el REME del Año ' + f.a1 + ' (' + fmt(er.reme, 0) + '). ' +
    'La reserva legal se resta después del impuesto y se acumula en las fichas de patrimonio.</div></div>';
  h += bloqueChequeos([{nombre:'Resultado del ejercicio explicado', ok:Math.abs(num(er.ajust.ejercicio) - (num(er.ajust.sinReme) + num(er.reme) - num(er.sub.reserva.ajust))) <= Math.max(TOLERANCIA_CUADRE, num(m.tol, TOLERANCIA_CUADRE)),
    detalle:'Resultado = antes del REME + REME − reserva'}], 'Verificación del ERI');
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="a3">Continuar con A3 · REME →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="a1">← Volver a A1</button></p>';
  return h;
}

/* -------------------------------------------------------------------- A3 */

function vistaFaseA3(estado, m, f){
  let h = migasFlujo('Fase 1 · A3 · Cálculo y cuadre del REME del Año 1');
  if (!f.fase1) return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">Primero complete A1 y el índice del Año 1.</div></div></div>';
  h += tablaReme(f.fase1.reme, f.fase1.esf, 'Año ' + f.a1);
  h += formReme(m.estado.parametros.metodoREME);
  h += '<div class="nota"><b>Cómo se lee.</b> La posición monetaria neta (PMN) es activo monetario menos pasivo monetario. ' +
    'La estimación monetaria erosiona la PMN inicial por el factor de apertura y el movimiento por el factor promedio; ' +
    'el REME por saldo es la diferencia patrimonial que garantiza la ecuación. La diferencia entre ambos es la aproximación ' +
    'por fechar los movimientos con el índice promedio y se revela en las notas.</div>';
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="b1">Continuar con la Fase 2 · B1 →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="a2">← Volver a A2</button></p>';
  return h;
}

/* -------------------------------------------------------------------- B1 */

function vistaFaseB1(estado, m, f){
  let h = migasFlujo('Fase 2 · B1 · Arranque de saldos iniciales del Año 2');
  if (!f.fase2 || !f.fase2.b1){
    return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">El arranque necesita el ESF del Año 1 y el factor interanual. ' +
      'Complete los índices de cierre de ambos ejercicios.</div></div></div>' + formIndices(f);
  }
  const b1 = f.fase2.b1;
  h += '<div class="kpis">';
  h += kpi('Activo de arranque', fmt(b1.totalActivo2, 0), 'Moneda de cierre ' + f.a2, '');
  h += kpi('Factor aplicado', factorTxt(b1.factor), 'INPC ' + fmt(f.indice2, 4) + ' ÷ ' + fmt(f.indice1, 4), 'oro');
  h += kpi('Patrimonio de arranque', fmt(b1.totalPatrimonio2, 0), 'Capital, reservas y resultados', '');
  h += kpi('Ecuación del arranque', fmt(b1.ecuacion2), 'Debe ser cero', Math.abs(num(b1.ecuacion2)) <= Math.max(TOLERANCIA_CUADRE, num(m.tol, TOLERANCIA_CUADRE)) ? '' : 'alerta');
  h += '</div>';
  h += '<div class="card"><header><h3>Arranque de saldos · Año ' + f.a2 + '</h3><div class="der">' +
    pill('ESF Año ' + f.a1 + ' × ' + factorTxt(b1.factor), 'info') + '</div></header><div class="cuerpo sin">' +
    tablaArranque(b1, f.fase3 ? f.fase3.c1 : null) + '</div></div>';
  h += '<div class="grid2"><div class="nota"><b>Qué hace B1.</b> Toma el ESF del Año ' + f.a1 + ' ya reexpresado en su moneda de cierre ' +
    'y multiplica cada línea por el factor interanual. Ese es el saldo con el que abre el Año ' + f.a2 + '.</div>' +
    '<div class="nota oro"><b>Control.</b> El arranque debe coincidir con la columna comparativa C1. ' +
    'Si aparece una diferencia, revise los índices de cierre o los redondeos de las partidas.</div></div>';
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="b2">Continuar con B2 · Procesamiento →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="c1">Ver comparativos C1</button></p>';
  return h;
}

/* -------------------------------------------------------------------- B2 */

function vistaFaseB2(estado, m, f){
  let h = migasFlujo('Fase 2 · B2 · Procesamiento del Año 2');
  if (!f.fase2 || !f.fase2.b2){
    return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">El procesamiento necesita el arranque B1. Complete los índices y el ESF del Año 1.</div></div></div>';
  }
  const b2 = f.fase2.b2;
  h += '<div class="kpis">';
  h += kpi('Altas del Año 2', fmt(b2.ppe.altas, 0), b2.altas.length + ' activo(s) nuevo(s)', '');
  h += kpi('Bajas del Año 2', fmt(b2.ppe.bajas, 0), b2.bajas.length + ' activo(s) dado(s) de baja', 'oro');
  h += kpi('Depreciación reexpresada', fmt(b2.depreciacion.ajust, 0), 'Histórica ' + fmt(b2.depreciacion.hist, 0), '');
  h += kpi('Cierre de PPE', fmt(b2.ppe.cierre, 0), 'Diferencia ' + fmt(b2.ppe.diferencia), b2.ppe.ok ? '' : 'alerta');
  h += '</div>';

  h += '<div class="card"><header><h3>Formularios de trabajo · Año ' + f.a2 + '</h3><div class="der">' +
    pill('Entrada de datos', 'info') + '</div></header><div class="cuerpo"><div class="grid2" style="align-items:start">' +
    formAltaPpe(f.a2) + formPatrimonio(f.a2) + formBajaPpe(estado, f.a2) + formSaldo(estado, f.a2, 'Año ' + f.a2) +
    formEstrato(estado, f.a2) + '</div></div></div>';

  h += '<div class="card"><header><h3>Nuevos estratos del Año ' + f.a2 + '</h3><div class="der">' +
    pill(String(b2.estratos.total) + ' capa(s)', 'neutro') + '</div></header><div class="cuerpo sin">' +
    tablaEstratos(b2.estratos) + '</div></div>';

  h += '<div class="card"><header><h3>Procesamiento de la propiedad, planta y equipo</h3></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">Importe</th></tr></thead><tbody>' +
    '<tr><td>Saldo de arranque (PPE neto del Año ' + f.a1 + ')</td><td class="num">' + fmt(b2.ppe.apertura) + '</td></tr>' +
    '<tr><td>(+) Altas del Año ' + f.a2 + '</td><td class="num">' + fmt(b2.ppe.altas) + '</td></tr>' +
    '<tr><td>(−) Bajas del Año ' + f.a2 + '</td><td class="num">' + fmt(b2.ppe.bajas) + '</td></tr>' +
    '<tr><td>(−) Depreciación reexpresada del ejercicio</td><td class="num">' + fmt(b2.ppe.depreciacion) + '</td></tr>' +
    '<tr class="subtotal"><td>Saldo calculado al cierre</td><td class="num">' + fmt(b2.ppe.apertura + b2.ppe.altas - b2.ppe.bajas - b2.ppe.depreciacion) + '</td></tr>' +
    '<tr><td>Saldo según el ESF del Año ' + f.a2 + '</td><td class="num">' + fmt(b2.ppe.cierre) + '</td></tr>' +
    '<tr class="total"><td>Diferencia</td><td class="num">' + fmt(b2.ppe.diferencia) + '</td></tr>' +
    '</tbody></table></div></div></div>';

  if (b2.altas.length || b2.bajas.length){
    h += '<div class="card"><header><h3>Altas y bajas del Año ' + f.a2 + '</h3></header><div class="cuerpo sin">' +
      '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Tipo</th><th>Activo</th><th>Fecha</th>' +
      '<th class="num">Costo</th><th class="num">Factor</th><th class="num">Importe reexpresado</th></tr></thead><tbody>';
    b2.altas.forEach(function(a){
      h += '<tr><td>' + pill('Alta', 'ok') + '</td><td>' + escapar(a.nombre) + '</td><td class="suave">' + fechaCorta(a.fecha) + '</td>' +
        '<td class="num">' + fmt(a.costo) + '</td><td class="num suave">' + factorCelda(a.factor) + '</td><td class="num"><b>' + fmt(a.costoAjustado) + '</b></td></tr>';
    });
    b2.bajas.forEach(function(a){
      h += '<tr><td>' + pill('Baja', 'warn') + '</td><td>' + escapar(a.nombre) + '</td><td class="suave">' + fechaCorta(a.fecha) + '</td>' +
        '<td class="num">' + fmt(a.costo) + '</td><td class="num suave">—</td><td class="num"><b>' + fmt(a.importe) + '</b></td></tr>';
    });
    h += '</tbody></table></div></div></div>';
  }

  h += '<div class="card"><header><h3>Movimiento del patrimonio del Año ' + f.a2 + '</h3></header><div class="cuerpo sin">' +
    '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr><th>Concepto</th><th class="num">Importe</th></tr></thead><tbody>' +
    '<tr><td>Saldo al cierre del Año ' + f.a1 + '</td><td class="num">' + fmt(b2.patrimonio.inicial) + '</td></tr>' +
    '<tr><td>(+) Aportes de capital</td><td class="num">' + fmt(b2.patrimonio.aportes) + '</td></tr>' +
    '<tr><td>(+/−) Otras variaciones</td><td class="num">' + fmt(b2.patrimonio.otros) + '</td></tr>' +
    '<tr><td>(+/−) Resultado del ejercicio</td><td class="num">' + fmt(b2.patrimonio.resultado) + '</td></tr>' +
    '<tr class="subtotal"><td>Saldo calculado al cierre</td><td class="num">' + fmt(b2.patrimonio.inicial + b2.patrimonio.aportes + b2.patrimonio.otros + b2.patrimonio.resultado) + '</td></tr>' +
    '<tr><td>Saldo según el ESF del Año ' + f.a2 + '</td><td class="num">' + fmt(b2.patrimonio.final) + '</td></tr>' +
    '<tr class="total"><td>Diferencia</td><td class="num">' + fmt(b2.patrimonio.diferencia) + '</td></tr>' +
    '</tbody></table></div></div></div>';

  h += bloqueChequeos([
    {nombre:'Cierre de la PPE', ok:b2.ppe.ok, detalle:'Diferencia ' + fmt(b2.ppe.diferencia)},
    {nombre:'Cierre del patrimonio', ok:b2.patrimonio.ok, detalle:'Diferencia ' + fmt(b2.patrimonio.diferencia)},
    {nombre:'Resultado del ejercicio', ok:finito(b2.resultado.ajust), detalle:'Resultado reexpresado ' + fmt(b2.resultado.ajust)}
  ], 'Verificación del procesamiento');
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="b3">Continuar con B3 · REME →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="b1">← Volver a B1</button></p>';
  return h;
}

/* -------------------------------------------------------------------- B3 */

function vistaFaseB3(estado, m, f){
  let h = migasFlujo('Fase 2 · B3 · Cálculo y cuadre del REME del Año 2');
  if (!f.fase2) return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">Primero complete el arranque B1.</div></div></div>';
  h += tablaReme(f.fase2.reme, f.fase2.esf, 'Año ' + f.a2);
  h += formReme(m.estado.parametros.metodoREME);
  h += '<div class="nota"><b>Cuadre del Año 2.</b> El REME se aplica al resultado del ejercicio y garantiza la ecuación patrimonial. ' +
    'El método monetario se muestra como estimación de control; si se elige como método de emisión, el sistema advierte el descuadre.</div>';
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="c1">Continuar con la Fase 3 · C1 →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="b2">← Volver a B2</button></p>';
  return h;
}

/* -------------------------------------------------------------------- C1 */

function vistaFaseC1(estado, m, f){
  let h = migasFlujo('Fase 3 · C1 · Generación de comparativos');
  if (!f.fase3){
    return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">Los comparativos necesitan la Fase 1 y el factor interanual. ' +
      'Complete los índices de cierre.</div></div></div>' + formIndices(f);
  }
  const c1 = f.fase3.c1;
  h += '<div class="kpis">';
  h += kpi('Año 1 en moneda del Año 2', fmt(c1.esf.totalActivo, 0), 'Todas las líneas × ' + factorTxt(c1.factor), '');
  h += kpi('Año 2 presentación', fmt(f.fase2.esf.totalActivoAjust, 0), 'Cifras del cierre ' + f.a2, 'oro');
  h += kpi('Diferencia máxima por línea', fmt(Math.max(c1.esf.maxDif, c1.er.maxDif)), c1.ok ? 'Dentro del redondeo' : 'Revisar', c1.ok ? '' : 'alerta');
  h += kpi('Resultado comparativo', fmt(c1.er.subtotales[4] ? c1.er.subtotales[4].comparativo : 0, 0), 'Año 1 en moneda del Año 2', '');
  h += '</div>';
  h += '<div class="nota"><b>Regla de la Fase 3.</b> Se toma el reporte del Año ' + f.a1 + ' de la Fase 1 y se multiplica ' +
    '<b>todas</b> las líneas por el factor interanual <b>' + factorTxt(c1.factor) + '</b>. No se recalculan las partidas: ' +
    'se cambia la unidad de medida. El resultado debe coincidir con la columna comparativa del modelo.</div>';
  h += '<div class="card"><header><h3>ESF comparativo · Año ' + f.a1 + ' en moneda del Año ' + f.a2 + '</h3></header><div class="cuerpo sin">' +
    tablaC1ESF(c1, f.fase2.esf) + '</div></div>';
  h += '<div class="card"><header><h3>ERI comparativo · Año ' + f.a1 + ' en moneda del Año ' + f.a2 + '</h3></header><div class="cuerpo sin">' +
    tablaC1ER(c1, f.fase2.er) + '</div></div>';
  h += bloqueChequeos(c1.chequeos, 'Verificación de la generación de comparativos');
  h += '<p><button class="btn" data-accion="flujo-paso" data-paso="corr">Ver correlación horizontal →</button> ' +
    '<button class="btn" data-accion="flujo-paso" data-paso="b1">← Volver a B1</button></p>';
  return h;
}

/* --------------------------------------------------------- correlación */

function vistaCorrelacion(estado, m, f){
  let h = migasFlujo('Correlación horizontal · ESF, ERI, EMP y EFE');
  if (!f.correlacion){
    return h + '<div class="card"><div class="cuerpo"><div class="nota rojo">La correlación se arma cuando las tres fases están calculadas.</div></div></div>';
  }
  const c = f.correlacion;
  h += bloqueChequeos(c.chequeos, 'Controles de articulación');
  h += '<div class="card"><header><h3>Estado de situación financiera comparativo</h3><div class="der">' +
    pill('Año ' + f.a1 + ' · Año ' + f.a2, 'info') + '</div></header><div class="cuerpo sin">' +
    tablaCorrESF(c) + '</div></div>';
  h += '<div class="card"><header><h3>Estado del resultado integral comparativo</h3></header><div class="cuerpo sin">' +
    tablaCorrER(c) + '</div></div>';
  h += '<div class="card"><header><h3>Movimiento del patrimonio comparativo</h3></header><div class="cuerpo sin">' +
    tablaCorrEMP(c) + '</div></div>';
  h += '<div class="card"><header><h3>Estado de flujo de efectivo comparativo</h3></header><div class="cuerpo sin">' +
    tablaCorrEFE(c) + '</div></div>';
  h += '<p><button class="btn" data-accion="flujo-xlsx">Descargar libro de fases</button> ' +
    '<button class="btn" data-accion="imprimir">Imprimir / PDF</button></p>';
  return h;
}
