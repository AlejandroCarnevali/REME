/* ================================================================== INPC
   Carga del índice desde el archivo .xls/.xlsx que publica el BCV.
   ========================================================================== */

const ANCLAS_BCV = [
  { p: '2016-12', v: 8826.9, ref: 'BCV · INPC diciembre 2016' },
  { p: '2019-12', v: 10711919274.40, ref: 'BCV · INPC diciembre 2019' },
  { p: '2020-12', v: 327767509170.0, ref: 'BCV · INPC diciembre 2020' }
];

// Validación de la serie que se aplica, tanto si viene del archivo del BCV
// como si se pega a mano. Las tres anclas oficiales son la referencia.
function validarSerieBCV(indices){
  const errores = [], avisos = [], anclas = [];
  const arr = ordenarIndices(indices || []);
  let anterior = null;
  arr.forEach(function(x){
    if (!/^\d{4}-\d{2}$/.test(x.p)) errores.push('Periodo inválido: ' + x.p);
    if (!(x.v > 0)) errores.push('Valor no positivo en ' + x.p + ': ' + x.v);
    if (anterior && x.v < anterior.v * 0.999){
      errores.push('El índice baja de ' + anterior.v + ' (' + anterior.p + ') a ' + x.v + ' (' + x.p + ').');
    }
    anterior = x;
  });
  const mapa = new Map(arr.map(function(x){ return [x.p, x.v]; }));
  ANCLAS_BCV.forEach(function(a){
    if (!mapa.has(a.p)){
      avisos.push('No se pudo comprobar el ancla oficial de ' + a.p + ' (no está en la serie).');
      return;
    }
    const v = mapa.get(a.p);
    const ok = Math.abs(v / a.v - 1) <= 0.002;
    anclas.push({ p: a.p, esperado: a.v, obtenido: v, ok: ok, ref: a.ref });
    if (!ok) errores.push('El valor de ' + a.p + ' (' + v + ') no coincide con el BCV (' + a.v + ').');
  });
  return { ok: errores.length === 0, errores: errores, avisos: avisos, anclas: anclas };
}

function indiceEstado(tipo, mensaje, detalle){
  UI.bcv = {estado: tipo, mensaje: mensaje, detalle: detalle || null, hora: new Date().toISOString()};
}

function aplicarSerieCargada(indices, fuente, validacion){
  const arr = ordenarIndices((indices || []).filter(function(x){
    return x && /^\d{4}-\d{2}$/.test(x.p) && num(x.v) > 0;
  }).map(function(x){ return {p:x.p, v:num(x.v)}; }));
  if (!arr.length){
    indiceEstado('error', 'El archivo no dejó índices utilizables.');
    render();
    return false;
  }
  const antes = ESTADO.indices.length;
  ESTADO.indices = arr;
  if (!ESTADO.empresa.indiceFuente || /demostraci/i.test(ESTADO.empresa.indiceFuente)){
    ESTADO.empresa.indiceFuente = fuente || 'Banco Central de Venezuela (BCV)';
  }
  if (!ESTADO.empresa.indiceNombre) ESTADO.empresa.indiceNombre = 'Índice Nacional de Precios al Consumidor (INPC)';
  if (CARTERA){
    CARTERA.bcv = Object.assign(bcvPorDefecto(), CARTERA.bcv || {}, {
      fuente: fuente || 'Archivo de INPC',
      actualizado: new Date().toISOString(),
      puntos: arr.length,
      estado: 'archivo'
    });
  }
  const desde = arr[0].p, hasta = arr[arr.length - 1].p;
  indiceEstado('ok', 'Serie cargada: ' + arr.length + ' meses (' + desde + ' a ' + hasta + ').' +
    (antes ? ' Se reemplazaron los ' + antes + ' valores anteriores.' : ''),
    (validacion && validacion.anclas) ? validacion.anclas : null);
  guardarCartera();
  render();
  return true;
}

function bloqueCargaINPC(){
  const b = (CARTERA && CARTERA.bcv) || bcvPorDefecto();
  const e = UI.bcv || {};
  const clase = e.estado === 'ok' ? 'nota' : (e.estado === 'error' ? 'nota rojo' : 'nota oro');
  const cargado = !!(b.actualizado || (e.estado === 'ok'));
  let h = '<div class="card"><header><h3>Cargar el INPC desde archivo</h3><div class="der">' +
    pill(cargado ? 'Serie cargada' : 'Archivo .xls/.xlsx', cargado ? 'ok' : 'neutro') +
    '</div></header><div class="cuerpo">';
  h += '<p class="ayuda">Cargue el archivo que publica el BCV (<span class="mono">.xls</span>, por ejemplo ' +
    '<span class="mono">4_5_7.xls</span>, Base Diciembre 2007) o un <span class="mono">.xlsx</span> con la hoja del INPC. ' +
    'El sistema lee la serie mensual, verifica las anclas oficiales y la aplica a la entidad. ' +
    'No necesita servicio local, internet ni instalar nada; el archivo no se ejecuta ni se envían sus macros.</p>';
  h += '<p><button class="btn primario" data-accion="indice-archivo-elegir">Cargar archivo .xls/.xlsx</button></p>';
  h += '<input type="file" id="imp-archivo" data-accion="indice-archivo" accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" style="display:none">';

  if (e.mensaje){
    h += '<div class="' + clase + '" style="margin-top:12px">' + escapar(e.mensaje);
    if (e.detalle){
      if (Array.isArray(e.detalle)){
        h += '<div class="ayuda" style="margin-top:6px">' + e.detalle.map(function(x){
          if (x && x.p) return escapar(x.p + ': ' + (x.ok ? 'coincide con el BCV' : 'NO coincide (' + fmt(x.obtenido, 2) + ' vs ' + fmt(x.esperado, 2) + ')'));
          return escapar(String(x));
        }).join('<br>') + '</div>';
      } else {
        h += '<div class="ayuda" style="margin-top:6px">' + escapar(String(e.detalle)) + '</div>';
      }
    }
    h += '</div>';
  }

  if (b.actualizado){
    h += '<div class="separador"></div><p class="ayuda"><b>Última serie cargada:</b> ' + escapar(b.fuente || 'Archivo de INPC') +
      ' · ' + (b.puntos || 0) + ' meses · ' + escapar(String(b.actualizado).replace('T', ' ').slice(0, 19)) +
      ' · <b>cobertura de esta entidad:</b> ' + coberturaTexto() + '</p>';
  } else {
    h += '<p class="ayuda" style="margin-top:10px">Todavía no hay una serie cargada desde archivo. ' +
      'Use el archivo <span class="mono">.xls</span> del BCV (por ejemplo, <span class="mono">4_5_7.xls</span>).</p>';
  }
  h += '</div></div>';
  return h;
}

function coberturaTexto(){
  const mapa = mapaIndices(ESTADO.indices);
  const anios = ESTADO.anios || [];
  const faltan = anios.filter(function(y){
    for (let m = 1; m <= 12; m++) if (!mapa.has(y + '-' + String(m).padStart(2, '0'))) return true;
    return false;
  });
  if (!ESTADO.indices.length) return 'sin serie cargada';
  if (!faltan.length) return 'completa para ' + anios.join(', ');
  return 'faltan meses de ' + faltan.join(', ');
}
