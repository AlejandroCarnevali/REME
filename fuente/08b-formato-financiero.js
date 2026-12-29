/* ============================================================ FORMATO FINANCIERO
   Recolección de datos con la estructura del libro de estados financieros
   comparativos: Estado_Situacion_Financiera, Estado_Resultados,
   Cedula_Activo_Fijo, Relacion_Patrimonio e INPC Base Diciembre 2007.
   La hoja Entidad es opcional y aporta razón social, RIF y parámetros.
   ========================================================================== */

const FORMATO_CATEGORIAS = {
  edificaciones: 'EDIFICACIONES',
  maquinariasyequipos: 'MAQUINARIAS',
  maquinarias: 'MAQUINARIAS',
  mobiliarioyvehiculo: 'MOBILIARIO',
  mobiliario: 'MOBILIARIO',
  terrenos: 'TERRENOS'
};
const FORMATO_ROLES = ['INGRESO', 'COSTO', 'GASTO', 'FINANCIERO', 'OTRO_INGRESO', 'OTRO_EGRESO', 'ISLR', 'RESERVA'];

function sinPrefijoFormato(s){
  return String(s === null || s === undefined ? '' : s).trim()
    .replace(/^\(\s*\+\s*\/\s*-\s*\)\s*/, '')
    .replace(/^\(\s*[+\-]\s*\)\s*/, '')
    .trim();
}

function normNombreFormato(s){
  return normClave(sinPrefijoFormato(s)).replace(/neto$/, '');
}

function tokensFormato(txt){
  return String(txt === null || txt === undefined ? '' : txt)
    .split(/[·|;\n]+/).map(function(t){ return normClave(t); }).filter(Boolean);
}

function esAnioFormato(v){
  const s = String(v === null || v === undefined ? '' : v).trim();
  const m = /^(\d{4})(?:\(\*\))?$/.exec(s);
  return (m && Number(m[1]) >= 1900 && Number(m[1]) <= 2200) ? Number(m[1]) : null;
}

function cabeceraFormato(hoja){
  if (!hoja) return null;
  for (let i = 0; i < Math.min(14, hoja.filas.length); i++){
    const f = hoja.filas[i] || [];
    const mapa = {}, cols = {}, anios = [];
    f.forEach(function(v, j){
      const raw = v === null || v === undefined ? '' : String(v).trim();
      const k = normClave(raw);
      if (k && mapa[k] === undefined) mapa[k] = j;
      const y = esAnioFormato(raw);
      if (y !== null && cols[y] === undefined){ cols[y] = j; anios.push(y); }
    });
    const etiqueta = mapa['cuentapartida'] !== undefined || mapa['conceptopartida'] !== undefined ||
      mapa['cuenta'] !== undefined || mapa['concepto'] !== undefined;
    if (etiqueta && anios.length){
      anios.sort(function(a, b){ return a - b; });
      const ultimo = Math.max.apply(null, anios.map(function(y){ return cols[y]; }));
      let clasCol = null, rolCol = null;
      ['clasificacion', 'naturaleza', 'clasificacionnaturaleza', 'tipo'].forEach(function(k){
        if (clasCol === null && mapa[k] !== undefined) clasCol = mapa[k];
      });
      ['rol', 'tipocuenta', 'clase'].forEach(function(k){
        if (rolCol === null && mapa[k] !== undefined) rolCol = mapa[k];
      });
      if (clasCol === null) clasCol = ultimo + 2;
      if (rolCol === null) rolCol = ultimo + 2;
      return {fila:i, anios:anios, cols:cols, mapa:mapa, clasCol:clasCol, rolCol:rolCol, filas:hoja.filas};
    }
  }
  return null;
}

function fechaFormato(v){
  if (v === null || v === undefined || String(v).trim() === '') return '';
  let f = fechaCelda([v], {a:0}, ['a']);
  if (!f){
    const p = periodoDeTexto(String(v).trim());
    if (p) f = p + '-01';
  }
  return f;
}

function numFormato(v){
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = numero(v);
  return isFinite(n) ? n : null;
}

function grupoPPEFormato(n){
  if (/^edificacion/.test(n)) return 'EDIFICACIONES';
  if (/^maquinaria/.test(n)) return 'MAQUINARIAS';
  if (/^mobiliario/.test(n)) return 'MOBILIARIO';
  if (/^terreno/.test(n)) return 'TERRENOS';
  if (/^construccion/.test(n)) return 'CONSTRUCCIONES';
  return '';
}

function categoriaPPEFormato(nombre, tokens, sub){
  const joined = tokens.join(' ');
  const tk = tokens.filter(function(t){ return /^ppe/.test(t); })[0];
  if (tk){
    const rest = tk.replace(/^ppe/, '');
    if (/edificacion/.test(rest)) return 'EDIFICACIONES';
    if (/maquinaria/.test(rest)) return 'MAQUINARIAS';
    if (/mobiliario/.test(rest)) return 'MOBILIARIO';
    if (/terreno/.test(rest)) return 'TERRENOS';
  }
  if (/^edificacion/.test(nombre)) return 'EDIFICACIONES';
  if (/^maquinaria/.test(nombre)) return 'MAQUINARIAS';
  if (/^mobiliario/.test(nombre)) return 'MOBILIARIO';
  if (/^terreno/.test(nombre)) return 'TERRENOS';
  if (/^construccion/.test(nombre)) return 'CONSTRUCCIONES';
  if (sub === 'PPE') return 'OTROS';
  return '';
}

function tipoPatrimonioFormato(nombre, tokens){
  const tk = tokens.filter(function(t){ return /^patrimonio/.test(t); })[0];
  const joined = tokens.join(' ');
  if (/resultados/.test(joined) || /utilidades|perdidasacumuladas/.test(nombre)) return {derivada:'RE', tipo:''};
  if (tk){
    const rest = tk.replace(/^patrimonio/, '');
    if (/capital/.test(rest)) return {derivada:'PAT', tipo:'CAPITAL'};
    if (/reserva/.test(rest)) return {derivada:'PAT', tipo:'RESERVA'};
    if (/superavit/.test(rest)) return {derivada:'PAT', tipo:'SUPERAVIT'};
    if (/dividendo/.test(rest)) return {derivada:'PAT', tipo:'DIVIDENDO'};
    if (/conciliacion/.test(rest)) return {derivada:'PAT', tipo:'CONCILIACION'};
    return {derivada:'PAT', tipo:'OTRO'};
  }
  if (/^capital/.test(nombre)) return {derivada:'PAT', tipo:'CAPITAL'};
  if (/^reservalegal|^reservas/.test(nombre)) return {derivada:'PAT', tipo:'RESERVA'};
  if (/^otrasreservas|superavit/.test(nombre)) return {derivada:'PAT', tipo:'SUPERAVIT'};
  return {derivada:'PAT', tipo:'OTRO'};
}

function asignarCodigosFormato(cuentas){
  const cont = {};
  cuentas.forEach(function(c){
    let clave = 'OTRO', pref = '99';
    if (c.rol){
      if (c.rol === 'INGRESO'){ clave = 'INGRESO'; pref = '41'; }
      else if (c.rol === 'COSTO'){ clave = 'COSTO'; pref = '51'; }
      else if (c.rol === 'GASTO'){ clave = 'GASTO'; pref = '61'; }
      else if (c.rol === 'FINANCIERO'){ clave = 'FINANCIERO'; pref = '71'; }
      else if (c.rol === 'OTRO_INGRESO' || c.rol === 'OTRO_EGRESO'){ clave = 'OTRO'; pref = '72'; }
      else if (c.rol === 'ISLR'){ clave = 'ISLR'; pref = '81'; }
      else if (c.rol === 'RESERVA'){ clave = 'RESERVA'; pref = '91'; }
    } else if (c.grupo === 'ACTIVO'){
      if (c.seccion === 'AC'){ clave = 'AC'; pref = '11'; }
      else if (c.derivada === 'PPE'){ clave = 'ANC_PPE'; pref = '12'; }
      else { clave = 'ANC_OTROS'; pref = '13'; }
    } else if (c.grupo === 'PASIVO'){
      if (c.seccion === 'PC'){ clave = 'PC'; pref = '21'; }
      else if (c.seccion === 'OP'){ clave = 'OP'; pref = '23'; }
      else { clave = 'PNC'; pref = '22'; }
    } else if (c.grupo === 'PATRIMONIO'){ clave = 'PAT'; pref = '31'; }
    cont[clave] = (cont[clave] || 0) + 1;
    c.codigo = pref + String(cont[clave]).padStart(2, '0');
  });
}

function cuentasFormatoESF(hoja, cab, anios, errores, avisos){
  const cuentas = [];
  let grupo = null, seccion = null, sub = null;
  let otrosHeadingVisto = false;
  for (let i = cab.fila + 1; i < cab.filas.length; i++){
    const f = cab.filas[i] || [];
    const raw = String(f[0] === null || f[0] === undefined ? '' : f[0]).replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    const n = normClave(raw);
    if (/^activocorriente/.test(n)){ grupo = 'ACTIVO'; seccion = 'AC'; sub = null; continue; }
    if (/^activonocorriente/.test(n)){
      grupo = 'ACTIVO'; seccion = 'ANC';
      sub = (/propiedadplantayequipo/.test(n) || /\bppe/.test(n) || /ppe/.test(n)) ? 'PPE' : 'OTROS';
      continue;
    }
    // La cuenta «Otros Activos No Corrientes» tiene el mismo nombre que su
    // sección: solo la primera aparición es el encabezado.
    if (/^otrosactivosnocorrientes/.test(n) && !otrosHeadingVisto){
      grupo = 'ACTIVO'; seccion = 'ANC'; sub = 'OTROS'; otrosHeadingVisto = true; continue;
    }
    if (/^pasivocorriente/.test(n)){ grupo = 'PASIVO'; seccion = 'PC'; sub = null; continue; }
    if (/^pasivonocorriente/.test(n)){ grupo = 'PASIVO'; seccion = 'PNC'; sub = 'PNC_OP'; continue; }
    if (n === 'patrimonio' || /^patrimonios?$/.test(n)){ grupo = 'PATRIMONIO'; seccion = 'PAT'; sub = null; continue; }
    if (!grupo) continue;
    if (/^(total|totales|comprobacion|ecuacion)/.test(n)) continue;
    if (/^cuentapartida$|^cuenta$/.test(n)) continue;

    const clas = cab.clasCol < f.length ? String(f[cab.clasCol] === null || f[cab.clasCol] === undefined ? '' : f[cab.clasCol]).trim() : '';
    const toks = tokensFormato(clas);
    const joined = toks.join(' ');
    const nombreNorm = normNombreFormato(raw);
    let derivada = null, categoriaPPE = '', tipoPat = '', metodo = '', naturaleza = '', origen = '';

    if (sub === 'PPE' || /ppe/.test(joined) || /^(edificaciones|maquinarias|mobiliario|terrenos)/.test(nombreNorm)){
      derivada = 'PPE';
      categoriaPPE = categoriaPPEFormato(nombreNorm, toks, sub);
    } else if (/^inventario/.test(nombreNorm) || /inventario/.test(joined)){
      derivada = 'INVENTARIO';
    } else if (grupo === 'PATRIMONIO' || /patrimonio|resultados/.test(joined)){
      const tp = tipoPatrimonioFormato(nombreNorm, toks);
      derivada = tp.derivada; tipoPat = tp.tipo;
    }

    if (/nomonet/.test(joined)) naturaleza = 'NO_MONETARIA';
    else if (/monet/.test(joined)) naturaleza = 'MONETARIA';
    if (derivada === 'PPE' || derivada === 'PAT' || derivada === 'RE' || derivada === 'INVENTARIO') naturaleza = 'NO_MONETARIA';
    if (!naturaleza) naturaleza = grupo === 'PATRIMONIO' ? 'NO_MONETARIA' : 'MONETARIA';

    if (/origen/.test(joined)) metodo = 'ORIGEN';
    else if (/promedio/.test(joined)) metodo = 'PROMEDIO';
    else if (/sinajuste/.test(joined)) metodo = 'SIN_AJUSTE';
    if (derivada === 'PPE' || derivada === 'PAT' || derivada === 'RE') metodo = 'ORIGEN';
    else if (derivada === 'INVENTARIO') metodo = 'PROMEDIO';
    if (!metodo) metodo = naturaleza === 'MONETARIA' ? 'SIN_AJUSTE' : 'PROMEDIO';

    if (metodo === 'ORIGEN' && derivada !== 'PPE' && derivada !== 'PAT' && derivada !== 'RE'){
      const tk = toks.filter(function(t){ return /^origen/.test(t); })[0] || '';
      const m = /^origen(\d{4})(\d{2})$/.exec(tk);
      if (m) origen = m[1] + '-' + m[2];
      if (!origen){
        origen = anios[0] + '-01';
        avisos.push('La cuenta «' + raw + '» se ajusta por origen y no trae fecha; se usó ' + origen + '. Revísela en el plan de cuentas.');
      }
    }
    if (!clas && !derivada) avisos.push('La cuenta «' + raw + '» no trae clasificación; se asumió ' + (naturaleza === 'MONETARIA' ? 'monetaria' : 'no monetaria') + '.');

    let seccionFinal = seccion;
    if (grupo === 'PASIVO' && seccion === 'PNC' && sub === 'PNC_OP'){
      const esOP = toks.indexOf('op') >= 0 || /^(cuentasporpagaraccionistas|cuentasporpagarcompaniasrelacionadas|otrospasivos$)/.test(nombreNorm);
      if (esOP) seccionFinal = 'OP';
    }

    const saldos = {};
    let conSaldo = false;
    anios.forEach(function(y){
      const col = cab.cols[y];
      if (col === undefined) return;
      const v = numFormato(f[col]);
      if (v !== null){ saldos[y] = red(v); conSaldo = true; }
    });
    if (!conSaldo && derivada !== 'PPE' && derivada !== 'PAT' && derivada !== 'RE') anios.forEach(function(y){ saldos[y] = 0; });

    cuentas.push(normalizarCuenta({
      codigo:'', nombre:raw, grupo:grupo, seccion:seccionFinal, naturaleza:naturaleza, metodo:metodo,
      origen:origen, rol:'', signo:1, derivada:derivada, categoriaPPE:categoriaPPE, tipoPatrimonio:tipoPat,
      saldos:saldos, justificacion:''
    }, cuentas.length));
  }
  return cuentas;
}

function rolFormatoER(nombre, n, contexto, rolCelda){
  const rc = normClave(rolCelda);
  if (rc){
    if (/^otroingreso/.test(rc)) return 'OTRO_INGRESO';
    if (/^otroegreso/.test(rc)) return 'OTRO_EGRESO';
    if (/^financiero/.test(rc)) return 'FINANCIERO';
    if (/^islr/.test(rc)) return 'ISLR';
    if (/^reserva/.test(rc)) return 'RESERVA';
    if (/^costo/.test(rc)) return 'COSTO';
    if (/^gasto/.test(rc)) return 'GASTO';
    if (/^ingreso/.test(rc)) return 'INGRESO';
  }
  if (/^inventarioinicial|^inventariofinal|^compras$|^fletes|^impuestosdenacionalizacion|^otroscostos|^rebajas|^devoluciones/.test(n)) return 'COSTO';
  if (/^gastosdedistribucion|^gastosgenerales|^gastosdedepreciacion/.test(n)) return 'GASTO';
  if (/beneficiointegral|financiamiento|intereses|gananciaoperdida/.test(n)) return 'FINANCIERO';
  if (/^otrosingresos/.test(n)) return 'OTRO_INGRESO';
  if (/^otrosegresos/.test(n)) return 'OTRO_EGRESO';
  if (/^impuestosobrelarenta|^islr/.test(n)) return 'ISLR';
  if (/^apartadoreservalegal|^reservalegal/.test(n)) return 'RESERVA';
  if (/^ingresospor|^ventas|^ingresos/.test(n) && contexto !== 'COSTO' && contexto !== 'GASTO') return 'INGRESO';
  if (contexto === 'COSTO') return 'COSTO';
  if (contexto === 'GASTO') return 'GASTO';
  if (contexto === 'INGRESO') return 'INGRESO';
  return '';
}

function cuentasFormatoER(hoja, anios, cuentasESF, errores, avisos){
  const cab = cabeceraFormato(hoja);
  if (!cab){ errores.push('La hoja Estado_Resultados no tiene una cabecera con años y conceptos.'); return []; }
  const cuentas = [];
  let contexto = 'INGRESO';
  const ctaInv = cuentasESF.filter(function(c){ return c.derivada === 'INVENTARIO'; })[0];
  for (let i = cab.fila + 1; i < cab.filas.length; i++){
    const f = cab.filas[i] || [];
    const raw = String(f[0] === null || f[0] === undefined ? '' : f[0]).replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    const nombre = sinPrefijoFormato(raw);
    const n = normClave(nombre);
    if (!n) continue;
    if (/^costodeobra|^costodeservicios|^costodeventas|^costos/.test(n)){ contexto = 'COSTO'; continue; }
    if (/^gastosoperativos/.test(n)){ contexto = 'GASTO'; continue; }
    if (/^ingresos$/.test(n)){ contexto = 'INGRESO'; continue; }
    if (/^(total|utilidad|traslado|resultado)/.test(n)){
      if (/^utilidad|^total/.test(n)) contexto = 'OTROS';
      continue;
    }
    const rolCelda = cab.rolCol < f.length ? String(f[cab.rolCol] === null || f[cab.rolCol] === undefined ? '' : f[cab.rolCol]).trim() : '';
    const rol = rolFormatoER(nombre, n, contexto, rolCelda);
    if (!rol){
      errores.push('Estado de resultados, fila ' + (i + 1) + ': no se pudo determinar el rol de «' + nombre + '». Indique la columna Rol o revise el nombre.');
      continue;
    }
    const rolNorm = normClave(rolCelda);
    let derivada = null;
    if (rol === 'GASTO' && (/depreciacion/.test(n) || /depreciacion/.test(rolNorm))) derivada = 'DEPRECIACION';
    if (/inventariofinal/.test(n) || /invfinal/.test(rolNorm)) derivada = 'INV_FINAL';
    // El inventario inicial es la existencia final del ejercicio anterior,
    // reexpresada con el INPC promedio de ese ejercicio anterior.
    if (/inventarioinicial/.test(n) || /invinicial/.test(rolNorm)) derivada = 'INV_INICIAL';
    const prefijoNeg = /^\(\s*-\s*\)/.test(raw);
    let signo = 1;
    if (rol === 'COSTO' && (prefijoNeg || /rebajas|devoluciones|inventariofinal/.test(n))) signo = -1;
    if (rol === 'GASTO' && prefijoNeg) signo = -1;
    if (derivada === 'INV_FINAL') signo = -1;

    const saldos = {};
    let conSaldo = false;
    anios.forEach(function(y){
      const col = cab.cols[y];
      if (col === undefined) return;
      let v = numFormato(f[col]);
      if (v === null) return;
      if (rol === 'OTRO_EGRESO' || rol === 'ISLR' || rol === 'RESERVA') v = Math.abs(v);
      else if (signo === -1) v = Math.abs(v);
      else if (derivada === 'INV_FINAL' || (rol === 'COSTO' && /rebajas|devoluciones/.test(n))) v = Math.abs(v);
      saldos[y] = red(v); conSaldo = true;
    });
    if (!conSaldo) anios.forEach(function(y){ saldos[y] = 0; });

    let grupo = 'INGRESO';
    if (rol === 'COSTO') grupo = 'COSTO';
    else if (rol === 'GASTO' || rol === 'OTRO_EGRESO' || rol === 'ISLR' || rol === 'RESERVA') grupo = 'GASTO';
    cuentas.push(normalizarCuenta({
      codigo:'', nombre:nombre, grupo:grupo, seccion:'', naturaleza:'NO_MONETARIA',
      metodo: derivada === 'DEPRECIACION' || derivada === 'INV_FINAL' || rol === 'RESERVA' ? 'ORIGEN' : 'PROMEDIO',
      origen:'', rol:rol, signo:signo, derivada:derivada, saldos:saldos, justificacion:''
    }, 1000 + cuentas.length));
  }

  // Inventario inicial: si la fórmula no trajo valor, tomarlo del inventario final del año anterior.
  const ctaIni = cuentas.filter(function(c){ return c.rol === 'COSTO' && /^inventarioinicial$/.test(normClave(c.nombre)); })[0];
  if (ctaIni && ctaInv){
    anios.forEach(function(y, k){
      if (k === 0) return;
      if (ctaIni.saldos[y] === undefined){
        const prev = anios[k - 1];
        if (ctaInv.saldos[prev] !== undefined) ctaIni.saldos[y] = red(ctaInv.saldos[prev]);
      }
    });
  }
  return cuentas;
}

function leerPPEFormato(hoja, anios, errores, avisos){
  const activos = {};
  if (!hoja){
    avisos.push('No se encontró la hoja Cedula_Activo_Fijo; no se cargaron fichas de PPE.');
    return [];
  }
  let anio = null, cab = null, mapa = null, categoria = '';
  for (let i = 0; i < hoja.filas.length; i++){
    const f = hoja.filas[i] || [];
    const rawA = String(f[0] === null || f[0] === undefined ? '' : f[0]).trim();
    const nA = normClave(rawA);
    const mAnio = /^ejercicioeconomico(\d{4})/.exec(nA);
    if (mAnio){ anio = Number(mAnio[1]); cab = null; mapa = null; categoria = ''; continue; }
    if (!anio) continue;
    const m = mapaDeCabecera(f);
    const esCab = m['grupodescripciondelbien'] !== undefined || m['fechaorigen'] !== undefined || m['costohistorico'] !== undefined;
    if (esCab){
      if (m['fechaorigen'] !== undefined || m['costohistorico'] !== undefined){ cab = f; mapa = m; categoria = ''; continue; }
    }
    if (!cab) continue;
    if (!rawA) continue;
    if (/^(total|totales)/.test(nA)) continue;

    const colNombre = mapa['grupodescripciondelbien'] !== undefined ? mapa['grupodescripciondelbien'] : (mapa['descripcion'] !== undefined ? mapa['descripcion'] : (mapa['nombre'] !== undefined ? mapa['nombre'] : mapa['activo']));
    const colFecha = mapa['fechaorigen'] !== undefined ? mapa['fechaorigen'] : (mapa['fecha'] !== undefined ? mapa['fecha'] : mapa['fechadeadquisicion']);
    const colCosto = mapa['costohistorico'] !== undefined ? mapa['costohistorico'] : (mapa['costo'] !== undefined ? mapa['costo'] : mapa['costohist']);
    let colDep = null, colAcum = null, colNeto = null, colObs = null;
    Object.keys(mapa).forEach(function(k){
      if (colDep === null && /^depreciacion/.test(k) && !/^depreciacionacumulada/.test(k) && !/acumulada/.test(k)) colDep = mapa[k];
      if (colAcum === null && (/^depacumulada/.test(k) || /^depreciacionacumulada/.test(k))) colAcum = mapa[k];
      if (colNeto === null && /^valorneto/.test(k)) colNeto = mapa[k];
      if (colObs === null && (/^observacion/.test(k) || /^control/.test(k))) colObs = mapa[k];
    });
    const fecha = fechaFormato(colFecha !== undefined && colFecha !== null ? f[colFecha] : '');
    const costo = colCosto !== undefined && colCosto !== null ? numFormato(f[colCosto]) : null;
    const dep = colDep !== null ? numFormato(f[colDep]) : null;
    const acum = colAcum !== null ? numFormato(f[colAcum]) : null;
    const cat = grupoPPEFormato(nA);
    if (cat && fecha === '' && costo === null && dep === null && acum === null){
      categoria = cat;
      continue;
    }
    if (fecha === '' && costo === null && dep === null && acum === null) continue;
    const nombre = colNombre !== undefined && colNombre !== null ? String(f[colNombre] === null || f[colNombre] === undefined ? rawA : f[colNombre]).trim() : rawA;
    if (!nombre) continue;
    const key = normClave(nombre);
    let reg = activos[key];
    if (!reg){
      reg = {nombre:nombre, categoria:categoria || 'OTROS', fecha:fecha, fechaPrimera:fecha, fechas:{}, costo:costo !== null ? costo : 0, deps:{}, acum:{}};
      if (fecha){ reg.fechas[fecha] = 1; reg.fechaPrimera = fecha; }
      activos[key] = reg;
    } else {
      if (categoria && (!reg.categoria || reg.categoria === 'OTROS')) reg.categoria = categoria;
      if (fecha){
        if (!reg.fechas) reg.fechas = {};
        if (reg.fechas[fecha] === undefined) reg.fechas[fecha] = 0;
        reg.fechas[fecha] += 1;
        if (!reg.fecha){ reg.fecha = fecha; reg.fechaPrimera = fecha; }
      }
      if (costo !== null && reg.costo && Math.abs(reg.costo - costo) > 0.005) avisos.push('PPE «' + reg.nombre + '»: el costo cambia entre ejercicios (' + reg.costo + ' vs ' + costo + '); se conserva ' + reg.costo + '.');
      if (costo !== null && !reg.costo) reg.costo = costo;
    }
    if (dep !== null) reg.deps[anio] = red(dep);
    if (acum !== null) reg.acum[anio] = red(acum);
  }

  const primerAnio = anios[0];
  const ppe = [];
  Object.keys(activos).forEach(function(key){
    const reg = activos[key];
    // La cédula repite el activo en cada ejercicio. Si la fecha cambia entre
    // bloques, se usa la más frecuente; en empate, la primera aparición.
    const fechas = Object.keys(reg.fechas || {});
    if (fechas.length > 1){
      let mejor = reg.fechaPrimera || reg.fecha;
      let max = 0;
      fechas.forEach(function(f){
        const n = reg.fechas[f];
        if (n > max){ max = n; mejor = f; }
      });
      reg.fecha = mejor;
      avisos.push('PPE «' + reg.nombre + '»: la fecha de origen cambia entre ejercicios (' + fechas.join(' vs ') + '); se usa la más frecuente (' + mejor + ').');
    }
    if (!reg.fecha) errores.push('PPE «' + reg.nombre + '» no tiene fecha de origen válida.');
    if (!(reg.costo > 0)) avisos.push('PPE «' + reg.nombre + '» tiene costo cero o negativo.');
    const deps = {};
    anios.forEach(function(y){ if (reg.deps[y] !== undefined) deps[y] = reg.deps[y]; });
    let depAcumInicial = 0;
    const anioAdq = reg.fecha ? Number(String(reg.fecha).slice(0, 4)) : 0;
    if (anioAdq && anioAdq < primerAnio){
      if (reg.acum[primerAnio] !== undefined){
        if (reg.deps[primerAnio] !== undefined){
          depAcumInicial = red(reg.acum[primerAnio] - reg.deps[primerAnio]);
          if (depAcumInicial < -0.005){
            avisos.push('PPE «' + reg.nombre + '»: la depreciación acumulada de ' + primerAnio + ' es menor que la del ejercicio; se usó apertura cero.');
            depAcumInicial = 0;
          }
        } else {
          depAcumInicial = red(reg.acum[primerAnio]);
        }
      } else {
        avisos.push('PPE «' + reg.nombre + '»: no trae depreciación acumulada de ' + primerAnio + '; se usó apertura cero.');
      }
    }
    ppe.push(normalizarPPE({
      nombre:reg.nombre, categoria:reg.categoria || 'OTROS', fecha:reg.fecha || '',
      fechas:reg.fechas || {}, costo:red(reg.costo || 0), vida:0, deps:deps, depAcumInicial:depAcumInicial
    }, ppe.length));
  });
  return ppe;
}

function leerPatrimonioFormato(hoja, anios, errores, avisos){
  const patrimonio = [], resultadosPrevios = [];
  if (!hoja){
    avisos.push('No se encontró la hoja Relacion_Patrimonio; no se cargaron movimientos de patrimonio.');
    return {patrimonio:patrimonio, resultadosPrevios:resultadosPrevios};
  }
  const primerAnio = anios[0];
  let enComposicion = false, cab = null, mapa = null, tipoGrupo = null;
  for (let i = 0; i < hoja.filas.length; i++){
    const f = hoja.filas[i] || [];
    const rawA = String(f[0] === null || f[0] === undefined ? '' : f[0]).trim();
    const nA = normClave(rawA);
    if (!enComposicion){
      if (/composicion/.test(nA) && /patrimonio/.test(nA)){ enComposicion = true; }
      continue;
    }
    if (/^2estadodemovimiento|estadodemovimientodelpatrimonio|movimientodelpatrimonio/.test(nA)) break;
    const m = mapaDeCabecera(f);
    const esCab = (m['cuentapatrimonialconcepto'] !== undefined || m['concepto'] !== undefined || m['cuentapatrimonial'] !== undefined) &&
      (m['fechadeorigen'] !== undefined || m['fecha'] !== undefined || m['montohistorico'] !== undefined);
    if (esCab && !cab){ cab = f; mapa = m; continue; }
    if (!cab) continue;
    if (!rawA) continue;
    if (/^(total|totales)/.test(nA)) continue;

    const colFecha = mapa['fechadeorigen'] !== undefined ? mapa['fechadeorigen'] : (mapa['fecha'] !== undefined ? mapa['fecha'] : null);
    const colMonto = mapa['montohistorico'] !== undefined ? mapa['montohistorico'] : (mapa['monto'] !== undefined ? mapa['monto'] : (mapa['importe'] !== undefined ? mapa['importe'] : null));
    const fecha = colFecha !== null ? fechaFormato(f[colFecha]) : '';
    const monto = colMonto !== null ? numFormato(f[colMonto]) : null;
    if (!fecha && monto === null){
      if (/^capitalsocial/.test(nA)){ tipoGrupo = 'CAPITAL'; }
      else if (/^reservalegal/.test(nA)){ tipoGrupo = 'RESERVA'; }
      else if (/^utilidadesacumuladas|^resultadosacumulados/.test(nA)){ tipoGrupo = 'UTILIDADES'; }
      else if (/^superavit|^otrasreservas/.test(nA)){ tipoGrupo = 'SUPERAVIT'; }
      else if (/^otrospatrimonios|^otrospatrimonio/.test(nA)){ tipoGrupo = 'OTRO'; }
      else if (/^dividendo/.test(nA)){ tipoGrupo = 'DIVIDENDO'; }
      else if (/^conciliacion/.test(nA)){ tipoGrupo = 'CONCILIACION'; }
      else { tipoGrupo = null; }
      continue;
    }
    if (!tipoGrupo) continue;
    const concepto = textoCelda(f, mapa, ['cuentapatrimonialconcepto', 'concepto', 'cuentapatrimonial', 'detalle']);
    if (tipoGrupo === 'UTILIDADES'){
      const anio = fecha ? Number(fecha.slice(0, 4)) : 0;
      if (anio && anio < primerAnio && monto !== null){
        resultadosPrevios.push({id:'rp' + (resultadosPrevios.length + 1), concepto: concepto || ('Resultado acumulado ' + anio), fecha: fecha, monto: red(monto)});
      }
      continue;
    }
    if (TIPOS_PAT.indexOf(tipoGrupo) < 0) continue;
    if (!fecha) errores.push('Relación de patrimonio, fila ' + (i + 1) + ': «' + (concepto || rawA) + '» no tiene fecha válida.');
    if (monto === null) errores.push('Relación de patrimonio, fila ' + (i + 1) + ': «' + (concepto || rawA) + '» no tiene monto válido.');
    patrimonio.push(normalizarPat({tipo:tipoGrupo, concepto:concepto, fecha:fecha, monto:monto === null ? 0 : red(monto)}, patrimonio.length));
  }
  return {patrimonio:patrimonio, resultadosPrevios:resultadosPrevios};
}

function leerInpcFormato(hoja, errores, avisos){
  const indices = [];
  if (!hoja){
    avisos.push('No se encontró la hoja de INPC; la serie quedará vacía. Si la entidad activa tiene una serie oficial cargada, la importación la conserva; si no, cárguela desde el archivo .xls/.xlsx del BCV.');
    return indices;
  }
  let anio = null;
  for (let i = 0; i < hoja.filas.length; i++){
    const f = hoja.filas[i] || [];
    const a = f[0];
    const y = esAnioFormato(a);
    if (y !== null){ anio = y; continue; }
    if (!anio) continue;
    const s = String(a === null || a === undefined ? '' : a).trim();
    if (!s) continue;
    const p = periodoDeTexto(s + '-' + anio);
    if (!p) continue;
    const v = numFormato(f[1]);
    if (v !== null && v > 0) indices.push({p:p, v:v});
  }
  return indices;
}

function datosEntidadFormato(libro){
  const h = hojaPorNombre(libro, ['entidad', 'empresa', 'datos']);
  const datos = {};
  if (!h) return datos;
  for (let i = 1; i < h.filas.length; i++){
    const f = h.filas[i] || [];
    const k = normClave(f[0]);
    if (k) datos[k] = f[1];
  }
  return datos;
}

function esFormatoFinanciero(libro){
  return !!(hojaPorNombre(libro, ['estadosituacionfinanciera', 'estadoresultados', 'cedulaactivofijo', 'relacionpatrimonio']));
}

function entidadDesdeFormatoFinanciero(libro, nombreArchivo){
  const errores = [], avisos = [];
  const hESF = hojaPorNombre(libro, ['estadosituacionfinanciera', 'estadosituacionfinancierahistoricocomparativo', 'esf']);
  const hER = hojaPorNombre(libro, ['estadoresultados', 'estadoresultadoshistoricocomparativo', 'resultados']);
  if (!hESF || !hER){
    errores.push('El formato financiero necesita las hojas Estado_Situacion_Financiera y Estado_Resultados.');
    return {ok:false, errores:errores, avisos:avisos, entidades:[]};
  }
  const cab = cabeceraFormato(hESF);
  if (!cab){
    errores.push('La hoja Estado_Situacion_Financiera no tiene una cabecera con años y cuentas.');
    return {ok:false, errores:errores, avisos:avisos, entidades:[]};
  }
  const anios = cab.anios.slice();
  const datos = datosEntidadFormato(libro);
  const pedir = function(k){ const v = datos[normClave(k)]; return v === undefined || v === null ? '' : String(v).trim(); };
  let nombre = pedir('nombre') || pedir('razonsocial');
  if (!nombre){
    nombre = String(nombreArchivo || 'Entidad sin nombre').replace(/\.(xlsx|csv|tsv|txt)$/i, '').replace(/_+$/g, '').trim() || 'Entidad sin nombre';
    avisos.push('No se indicó razón social en la hoja Entidad; se usó el nombre del archivo. Puede cambiarla en Entidad y período.');
  }
  const rif = pedir('rif') || pedir('nit') || '';
  if (!rif) avisos.push('No se indicó RIF; complételo en Entidad y período.');
  let cierre = pedir('cierre');
  if (cierre && esFecha(cierre) && Number(cierre.slice(0, 4)) !== anios[anios.length - 1]) avisos.push('La fecha de cierre de Entidad no coincide con el último ejercicio del ESF; se usará ' + anios[anios.length - 1] + '-12-31.');
  if (!cierre || !esFecha(cierre) || Number(cierre.slice(0, 4)) !== anios[anios.length - 1]) cierre = anios[anios.length - 1] + '-12-31';
  const hPPE = hojaPorNombre(libro, ['cedulaactivofijo', 'ceduladeactivofijo', 'cedulaactivofijoydepreciacion', 'activofijo']);
  const hPAT = hojaPorNombre(libro, ['relacionpatrimonio', 'relaciondepatrimonio', 'patrimonio']);
  const hINPC = hojaPorNombre(libro, ['inpcbasediciembre2007', 'inpc', 'indices', 'serieinpc', 'indice']);

  const cuentasESF = cuentasFormatoESF(hESF, cab, anios, errores, avisos);
  const cuentasER = cuentasFormatoER(hER, anios, cuentasESF, errores, avisos);
  const cuentas = cuentasESF.concat(cuentasER);
  asignarCodigosFormato(cuentas);
  if (!cuentas.length) errores.push('No se encontraron cuentas válidas en el estado de situación financiera ni en el estado de resultados.');
  const ppe = leerPPEFormato(hPPE, anios, errores, avisos);
  const pat = leerPatrimonioFormato(hPAT, anios, errores, avisos);
  const indices = leerInpcFormato(hINPC, errores, avisos);

  const estado = normalizarEstado({
    v: 1,
    empresa: {
      nombre: nombre, rif: rif,
      objeto: pedir('objeto') || pedir('objetosocial'),
      registro: pedir('registro') || pedir('registromercantil') || pedir('datosregistro') || '',
      duracion: pedir('duracion') || '',
      domicilio: pedir('domicilio') || pedir('domiciliofiscal'),
      pais: pedir('pais') || 'Venezuela',
      moneda: pedir('moneda') || 'Bs.',
      cierre: cierre,
      indiceNombre: pedir('indicenombre') || 'Índice Nacional de Precios al Consumidor (INPC)',
      indiceFuente: pedir('indicefuente') || 'Banco Central de Venezuela (BCV)',
      indiceBase: pedir('indicebase') || 'Diciembre 2007 = 100'
    },
    anios: anios,
    indices: indices,
    cuentas: cuentas,
    ppe: ppe,
    patrimonio: pat.patrimonio,
    resultadosPrevios: pat.resultadosPrevios,
    parametros: {tolerancia:TOLERANCIA_CUADRE, metodoREME:'SALDO', redondeo:2}
  });

  const bal = estado.cuentas.filter(function(c){ return !c.rol && !c.derivada; }).reduce(function(s, c){
    return s + Object.keys(c.saldos).reduce(function(t, y){ return t + Math.abs(num(c.saldos[y])); }, 0);
  }, 0);
  if (bal === 0 && estado.cuentas.length) avisos.push('Todas las cuentas están en cero: revise que los saldos estén en las columnas de los años ' + anios.join(', ') + '.');
  if (!indices.length) avisos.push('La serie de INPC está vacía; cárguela desde el archivo .xls/.xlsx del BCV antes de ajustar.');
  return {ok: errores.length === 0, estado: estado, errores: errores, avisos: avisos, tipo:'entidad', formato:'financiero',
    resumen:{nombre:nombre, rif:rif, cierre:cierre, anios:anios, cuentas:cuentas.length, ppe:ppe.length, patrimonio:pat.patrimonio.length, resultadosPrevios:pat.resultadosPrevios.length, indices:indices.length}};
}

/* ============================================================== PLANTILLA */

function aniosPlantillaFormato(estado){
  const y = (estado && Array.isArray(estado.anios) ? estado.anios : []).map(Number).filter(function(n){ return n >= 1900 && n <= 2200; });
  if (!y.length) return [2017, 2018, 2019, 2020];
  return Array.from(new Set(y)).sort(function(a, b){ return a - b; });
}

function aniosTextoFormato(anios){
  if (anios.length === 1) return String(anios[0]);
  if (anios.length === 2) return anios[0] + ' y ' + anios[1];
  return anios.slice(0, -1).join(', ') + ' y ' + anios[anios.length - 1];
}

function valorCuentaPlantillaFormato(c, y, conDatos, esER, modelo){
  if (!conDatos) return '';
  let v = undefined;
  if (modelo && c.derivada){
    if (c.rol){
      const linea = modelo.er && modelo.er.porAnio[y] ? modelo.er.porAnio[y].lineas.filter(function(l){ return l.cuenta.id === c.id; })[0] : null;
      if (linea) v = linea.hist;
    } else if (modelo.valores && modelo.valores[y] && modelo.valores[y][c.id]){
      v = modelo.valores[y][c.id].hist;
    }
  }
  if (v === undefined) v = c.saldos ? c.saldos[y] : undefined;
  if (v === undefined || v === null || v === '') return '';
  const n = num(v);
  if (!isFinite(n)) return '';
  let out = n;
  const negativa = (c.rol === 'COSTO' && c.signo === -1) || c.derivada === 'INV_FINAL' ||
    (c.rol === 'OTRO_EGRESO' || c.rol === 'ISLR' || c.rol === 'RESERVA' || c.rol === 'GASTO') && c.signo === -1;
  const deduccion = c.rol === 'OTRO_EGRESO' || c.rol === 'ISLR' || c.rol === 'RESERVA';
  if (esER && (negativa || deduccion)) out = -Math.abs(n);
  return red(out);
}

function clasificacionPlantillaFormato(c){
  let s = c.naturaleza === 'NO_MONETARIA' ? 'NO MONETARIO' : 'MONETARIO';
  if (c.derivada === 'PPE') s += ' · PPE ' + (c.categoriaPPE || 'OTROS');
  else if (c.derivada === 'INVENTARIO') s += ' · INVENTARIO';
  else if (c.derivada === 'PAT') s += ' · PATRIMONIO ' + (c.tipoPatrimonio || 'OTRO');
  else if (c.derivada === 'RE') s += ' · RESULTADOS ACUMULADOS';
  else {
    if (c.grupo === 'PASIVO' && c.seccion === 'OP') s += ' · OP';
    if (c.metodo === 'ORIGEN') s += ' · ORIGEN' + (c.origen ? ' ' + c.origen : '');
    else if (c.metodo === 'PROMEDIO') s += ' · PROMEDIO';
    else if (c.naturaleza === 'NO_MONETARIA') s += ' · SIN AJUSTE';
  }
  return s;
}

function etiquetaPlantillaERFormato(c){
  let nombre = sinPrefijoFormato(c.nombre);
  const negativa = (c.rol === 'COSTO' && c.signo === -1) || c.derivada === 'INV_FINAL' ||
    c.rol === 'OTRO_EGRESO' || c.rol === 'ISLR' || c.rol === 'RESERVA' || (c.rol === 'GASTO' && c.signo === -1);
  if (negativa) return '(-) ' + nombre;
  if (c.rol === 'FINANCIERO' || c.rol === 'OTRO_INGRESO') return '(+) ' + nombre;
  return nombre;
}

function rolPlantillaERFormato(c){
  let rol = c.rol || '';
  if (c.derivada === 'DEPRECIACION') rol += ' DEPRECIACION';
  if (c.derivada === 'INV_FINAL') rol += ' INV_FINAL';
  return rol;
}

function filaTotalFormato(filas, etiqueta, desde, hasta, anios, colClas){
  const fila = [];
  fila[0] = {v:etiqueta, s:1};
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    fila[1 + i] = (desde <= hasta) ? {f:'SUM(' + col + desde + ':' + col + hasta + ')', s:3} : {v:0, s:3};
  });
  filas.push(fila);
  return filas.length;
}

function filaTotalGlobalFormato(filas, etiqueta, refs, anios){
  const fila = [];
  fila[0] = {v:etiqueta, s:1};
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    fila[1 + i] = {f: refs.map(function(r){ return col + r; }).join('+'), s:3};
  });
  filas.push(fila);
  return filas.length;
}

function filaTotalCedulaFormato(filas, etiqueta, inicio, fin){
  const fila = [{v:etiqueta, s:1}, ''];
  ['C', 'D', 'E', 'F'].forEach(function(col){
    fila.push((inicio <= fin) ? {f:'SUM(' + col + inicio + ':' + col + fin + ')', s:3} : {v:0, s:3});
  });
  filas.push(fila);
  return filas.length;
}

function filaTotalPatFormato(filas, etiqueta, inicio, fin){
  const fila = [{v:etiqueta, s:1}, ''];
  fila.push((inicio <= fin) ? {f:'SUM(C' + inicio + ':C' + fin + ')', s:3} : {v:0, s:3});
  fila.push((inicio <= fin) ? {f:'D' + fin, s:3} : {v:0, s:3});
  fila.push('');
  filas.push(fila);
  return filas.length;
}

function sumaRangoFormato(col, inicio, fin){
  return (inicio <= fin) ? 'SUM(' + col + inicio + ':' + col + fin + ')' : '0';
}

function plantillaXLSX(estado, opts){
  opts = opts || {};
  estado = estado || estadoDemo();
  const conDatos = !!opts.conDatos;
  const anios = aniosPlantillaFormato(estado);
  const nAnios = anios.length;
  const colClas = nAnios + 2;
  const modelo = conDatos ? calcular(estado) : null;

  /* ------------------------------------------------------------ Entidad */
  const ent = [['Campo', 'Valor']];
  const camposEntidad = [
    ['nombre', conDatos ? (estado.empresa.nombre || '') : ''],
    ['rif', conDatos ? (estado.empresa.rif || '') : ''],
    ['objeto', conDatos ? (estado.empresa.objeto || '') : ''],
    ['domicilio', conDatos ? (estado.empresa.domicilio || '') : ''],
    ['pais', estado.empresa.pais || 'Venezuela'],
    ['moneda', estado.empresa.moneda || 'Bs.'],
    ['cierre', estado.empresa.cierre || (anios[anios.length - 1] + '-12-31')],
    ['anios', anios.join(',')],
    ['indiceNombre', estado.empresa.indiceNombre || 'Índice Nacional de Precios al Consumidor (INPC)'],
    ['indiceFuente', estado.empresa.indiceFuente || 'Banco Central de Venezuela (BCV)'],
    ['indiceBase', estado.empresa.indiceBase || 'Diciembre 2007 = 100']
  ];
  camposEntidad.forEach(function(p){ ent.push([p[0], p[1]]); });
  for (let i = 0; i < ent.length; i++){
    ent[i] = ent[i].map(function(v, j){ return j === 0 && i === 0 ? {v:'Campo', s:5} : (j === 1 && i === 0 ? {v:'Valor', s:5} : v); });
  }

  /* ------------------------------------------------------------ ESF */
  const esf = [], esfComb = [];
  esf.push([{v:'ESTADO DE SITUACIÓN FINANCIERA HISTÓRICO COMPARATIVO', s:4}]);
  esfComb.push('A1:' + colLetra(nAnios) + '1');
  esf.push([{v:'Al 31 de diciembre de ' + aniosTextoFormato(anios) + ' (Cifras históricas)', s:0}]);
  esfComb.push('A2:' + colLetra(nAnios) + '2');
  esf.push([]);
  const cabESF = [];
  cabESF[0] = {v:'Cuenta / Partida', s:5};
  anios.forEach(function(y, i){ cabESF[1 + i] = {v:y, s:5}; });
  cabESF[colClas] = {v:'Clasificación', s:5};
  esf.push(cabESF);

  function cuentaESFFila(c){
    const f = [];
    f[0] = c.nombre;
    anios.forEach(function(y, i){
      const v = valorCuentaPlantillaFormato(c, y, conDatos, false, modelo);
      if (v !== '') f[1 + i] = v;
    });
    const clas = clasificacionPlantillaFormato(c);
    if (clas) f[colClas] = clas;
    return f;
  }
  function seccionESF(titulo, filtro, totalEtiqueta){
    const r = esf.length + 1;
    esf.push([{v:titulo, s:1}]);
    esfComb.push('A' + r + ':' + colLetra(nAnios) + r);
    const inicio = esf.length + 1;
    (estado.cuentas || []).filter(function(c){ return !c.rol && filtro(c); }).forEach(function(c){ esf.push(cuentaESFFila(c)); });
    const fin = esf.length;
    return filaTotalFormato(esf, totalEtiqueta, inicio, fin, anios, colClas);
  }
  const rAC = seccionESF('ACTIVO CORRIENTE', function(c){ return c.grupo === 'ACTIVO' && c.seccion === 'AC'; }, 'Total Activo Corriente');
  const rPPE = seccionESF('ACTIVO NO CORRIENTE — PROPIEDAD, PLANTA Y EQUIPO (NETO)', function(c){ return c.grupo === 'ACTIVO' && c.seccion === 'ANC' && c.derivada === 'PPE'; }, 'Total Propiedad, Planta y Equipo (Neto)');
  const rOtros = seccionESF('OTROS ACTIVOS NO CORRIENTES', function(c){ return c.grupo === 'ACTIVO' && c.seccion === 'ANC' && c.derivada !== 'PPE'; }, 'Total Otros Activos');
  const rTotalAct = filaTotalGlobalFormato(esf, 'TOTAL ACTIVOS', [rAC, rPPE, rOtros], anios);
  const rPC = seccionESF('PASIVO CORRIENTE', function(c){ return c.grupo === 'PASIVO' && c.seccion === 'PC'; }, 'Total Pasivo Corriente');
  const rPNC = seccionESF('PASIVO NO CORRIENTE Y OTROS PASIVOS', function(c){ return c.grupo === 'PASIVO' && (c.seccion === 'PNC' || c.seccion === 'OP'); }, 'Total Pasivo No Corriente y Otros');
  const rTotalPas = filaTotalGlobalFormato(esf, 'TOTAL PASIVOS', [rPC, rPNC], anios);
  const rPAT = seccionESF('PATRIMONIO', function(c){ return c.grupo === 'PATRIMONIO'; }, 'TOTAL PATRIMONIO');
  const rTotalPP = filaTotalGlobalFormato(esf, 'TOTAL PASIVO Y PATRIMONIO', [rTotalPas, rPAT], anios);
  const filaEcuacion = [{v:'Comprobación Ecuación Patrimonial (A - P - Pat)', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaEcuacion[1 + i] = {f: col + rTotalAct + '-' + col + rTotalPP, s:3};
  });
  esf.push(filaEcuacion);

  /* ------------------------------------------------------------ ER */
  const er = [];
  er.push([{v:'ESTADO DE RESULTADOS HISTÓRICO COMPARATIVO', s:4}]);
  er.push([{v:'Por los ejercicios terminados el 31 de diciembre de ' + aniosTextoFormato(anios) + ' (Cifras históricas)', s:0}]);
  er.push([]);
  const cabER = [];
  cabER[0] = {v:'Concepto / Partida', s:5};
  anios.forEach(function(y, i){ cabER[1 + i] = {v:y, s:5}; });
  cabER[colClas] = {v:'Rol', s:5};
  er.push(cabER);
  const filaER = function(c){
    const f = [];
    f[0] = etiquetaPlantillaERFormato(c);
    anios.forEach(function(y, i){
      const v = valorCuentaPlantillaFormato(c, y, conDatos, true, modelo);
      if (v !== '') f[1 + i] = v;
    });
    const rol = rolPlantillaERFormato(c);
    if (rol) f[colClas] = rol;
    return f;
  };
  const cuentasER = (estado.cuentas || []).filter(function(c){ return c.rol; });
  const porRol = function(r){ return cuentasER.filter(function(c){ return c.rol === r; }); };
  const rIngIni = er.length + 1;
  porRol('INGRESO').forEach(function(c){ er.push(filaER(c)); });
  const rIngFin = er.length;
  const rIniCosto = er.length + 1;
  er.push([{v:'COSTO DE OBRA, SERVICIOS O VENTAS', s:1}]);
  const rCostoIni = er.length + 1;
  porRol('COSTO').forEach(function(c){ er.push(filaER(c)); });
  const rCostoFin = er.length;
  const rTotalCosto = filaTotalFormato(er, 'Total Costo de Obra, Servicios o Ventas', rCostoIni, rCostoFin, anios, colClas);
  const rUtilBruta = er.length + 1;
  const filaUtilBruta = [{v:'UTILIDAD BRUTA', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaUtilBruta[1 + i] = {f: sumaRangoFormato(col, rIngIni, rIngFin) + '-' + col + rTotalCosto, s:3};
  });
  er.push(filaUtilBruta);
  const rIniGasto = er.length + 1;
  er.push([{v:'GASTOS OPERATIVOS', s:1}]);
  const rGastoIni = er.length + 1;
  porRol('GASTO').forEach(function(c){ er.push(filaER(c)); });
  const rGastoFin = er.length;
  const rTotalGasto = filaTotalFormato(er, 'Total Gastos Operativos', rGastoIni, rGastoFin, anios, colClas);
  const rUtilOp = er.length + 1;
  const filaUtilOp = [{v:'UTILIDAD EN OPERACIONES', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaUtilOp[1 + i] = {f: col + rUtilBruta + '-' + col + rTotalGasto, s:3};
  });
  er.push(filaUtilOp);
  const rFinIni = er.length + 1;
  porRol('FINANCIERO').forEach(function(c){ er.push(filaER(c)); });
  const rFinFin = er.length;
  const rOiIni = er.length + 1;
  porRol('OTRO_INGRESO').forEach(function(c){ er.push(filaER(c)); });
  const rOiFin = er.length;
  const rOeIni = er.length + 1;
  porRol('OTRO_EGRESO').forEach(function(c){ er.push(filaER(c)); });
  const rOeFin = er.length;
  const rUtilAntes = er.length + 1;
  const filaAntes = [{v:'UTILIDAD ANTES DE I.S.L.R.', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaAntes[1 + i] = {f: col + rUtilOp + '+' + sumaRangoFormato(col, rFinIni, rFinFin) + '+' +
      sumaRangoFormato(col, rOiIni, rOiFin) + '+' + sumaRangoFormato(col, rOeIni, rOeFin), s:3};
  });
  er.push(filaAntes);
  const rIslrIni = er.length + 1;
  porRol('ISLR').forEach(function(c){ er.push(filaER(c)); });
  const rIslrFin = er.length;
  const rUtilNeta = er.length + 1;
  const filaNeta = [{v:'UTILIDAD NETA DEL EJERCICIO', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaNeta[1 + i] = {f: col + rUtilAntes + '+' + sumaRangoFormato(col, rIslrIni, rIslrFin), s:3};
  });
  er.push(filaNeta);
  const rResIni = er.length + 1;
  porRol('RESERVA').forEach(function(c){ er.push(filaER(c)); });
  const rResFin = er.length;
  const rTraslado = er.length + 1;
  const filaTraslado = [{v:'TRASLADO A UTILIDADES ACUMULADAS', s:1}];
  anios.forEach(function(y, i){
    const col = colLetra(1 + i);
    filaTraslado[1 + i] = {f: col + rUtilNeta + '+' + sumaRangoFormato(col, rResIni, rResFin), s:3};
  });
  er.push(filaTraslado);

  /* ------------------------------------------------------------ Cédula PPE */
  const ced = [], cedComb = [];
  const catsOrden = ['EDIFICACIONES', 'MAQUINARIAS', 'MOBILIARIO', 'TERRENOS'];
  (estado.ppe || []).forEach(function(a){ if (catsOrden.indexOf(a.categoria) < 0) catsOrden.push(a.categoria); });
  const catTitulo = function(cat){
    if (cat === 'EDIFICACIONES') return 'EDIFICACIONES';
    if (cat === 'MAQUINARIAS') return 'MAQUINARIAS Y EQUIPOS';
    if (cat === 'MOBILIARIO') return 'MOBILIARIO Y VEHÍCULO';
    if (cat === 'TERRENOS') return 'TERRENOS';
    return cat;
  };
  const regPPE = {};
  if (modelo && modelo.ppe && modelo.ppe.activos) modelo.ppe.activos.forEach(function(r){ if (r.ficha) regPPE[r.ficha.id] = r; });
  anios.forEach(function(y){
    const rTit = ced.length + 1;
    const adiciones = (estado.ppe || []).filter(function(a){ return Number(String(a.fecha || '').slice(0, 4)) === y && conDatos; })
      .reduce(function(s, a){ return s + num(a.costo); }, 0);
    ced.push([{v:'EJERCICIO ECONÓMICO ' + y + '  |  Adiciones del período: ' + fmt(adiciones), s:4}]);
    cedComb.push('A' + rTit + ':G' + rTit);
    const cabC = ['Grupo / Descripción del Bien', 'Fecha Origen', 'Costo Histórico', 'Depreciación ' + y, 'Dep. Acumulada ' + y, 'Valor Neto ' + y, 'Observación / Control'];
    ced.push(cabC.map(function(t){ return {v:t, s:5}; }));
    const totalesGrupo = [];
    catsOrden.forEach(function(cat){
      const rCat = ced.length + 1;
      ced.push([{v:catTitulo(cat), s:1}]);
      cedComb.push('A' + rCat + ':G' + rCat);
      const inicio = ced.length + 1;
      if (conDatos){
        (estado.ppe || []).filter(function(a){ return a.categoria === cat && Number(String(a.fecha || '').slice(0, 4)) <= y; }).forEach(function(a){
          const reg = regPPE[a.id];
          const dep = reg ? num(reg.depPorAnio[y]) : num(a.deps && a.deps[y]);
          const acum = reg ? num(reg.depAcumPorAnio[y]) : 0;
          const neto = reg ? num(reg.netoPorAnio[y]) : red(num(a.costo) - acum);
          const obs = Number(String(a.fecha || '').slice(0, 4)) === y ? 'Adquisición del ejercicio' : '';
          const fila = [a.nombre, a.fecha, num(a.costo), dep, acum, neto, obs];
          ced.push(fila.map(function(v, j){ return j >= 2 && j <= 5 ? (isFinite(v) ? {v:red(v), t:'n', s:2} : '') : v; }));
        });
      }
      const fin = ced.length;
      totalesGrupo.push(filaTotalCedulaFormato(ced, 'Total ' + catTitulo(cat), inicio, fin));
    });
    const refsGrupo = totalesGrupo.map(function(r){ return r; });
    const filaTot = [{v:'TOTAL PROPIEDAD, PLANTA Y EQUIPO ' + y, s:1}, ''];
    ['C', 'D', 'E', 'F'].forEach(function(col){
      filaTot.push({f: refsGrupo.map(function(r){ return col + r; }).join('+'), s:3});
    });
    ced.push(filaTot);
  });

  /* ------------------------------------------------------------ Patrimonio */
  const pat = [], patComb = [];
  pat.push([{v:'RELACIÓN DETALLADA DEL PATRIMONIO POR FECHA DE ORIGEN', s:4}]);
  patComb.push('A1:E1');
  pat.push([{v:'Composición histórica por estrato de origen y Estado de Movimiento del Patrimonio', s:0}]);
  patComb.push('A2:E2');
  pat.push([]);
  const rComp = pat.length + 1;
  pat.push([{v:'1. COMPOSICIÓN HISTÓRICA DEL PATRIMONIO POR ESTRATO Y FECHA DE ORIGEN (AL 31/12/' + anios[anios.length - 1] + ')', s:1}]);
  patComb.push('A' + rComp + ':E' + rComp);
  pat.push(['Cuenta Patrimonial / Concepto', 'Fecha de Origen', 'Monto Histórico', 'Saldo Acumulado Cuenta', 'Referencia / Soporte'].map(function(t){ return {v:t, s:5}; }));
  const gruposPat = [
    ['CAPITAL', 'CAPITAL SOCIAL'],
    ['RESERVA', 'RESERVA LEGAL'],
    ['SUPERAVIT', 'SUPERÁVIT U OTRAS RESERVAS'],
    ['DIVIDENDO', 'DIVIDENDOS'],
    ['CONCILIACION', 'CONCILIACIONES'],
    ['OTRO', 'OTROS PATRIMONIOS']
  ];
  const totalesPat = [];
  gruposPat.forEach(function(g){
    const movs = (estado.patrimonio || []).filter(function(m){ return m.tipo === g[0]; });
    if (!movs.length && g[0] !== 'CAPITAL' && g[0] !== 'RESERVA') return;
    pat.push([{v:g[1], s:1}]);
    const rIni = pat.length + 1;
    if (conDatos){
      movs.forEach(function(m, k){
        pat.push([m.concepto, m.fecha, {v:red(num(m.monto)), t:'n', s:2},
          {f:'SUM(C' + rIni + ':C' + (rIni + k) + ')', s:2}, '']);
      });
    }
    const rFin = pat.length;
    totalesPat.push(filaTotalPatFormato(pat, 'Total ' + g[1].toLowerCase(), rIni, rFin));
  });
  // Utilidades acumuladas: resultados previos al primer ejercicio.
  pat.push([{v:'UTILIDADES ACUMULADAS (NO DISTRIBUIDAS)', s:1}]);
  const rUtIni = pat.length + 1;
  if (conDatos){
    (estado.resultadosPrevios || []).forEach(function(r, k){
      pat.push([r.concepto, r.fecha, {v:red(num(r.monto)), t:'n', s:2},
        {f:'SUM(C' + rUtIni + ':C' + (rUtIni + k) + ')', s:2}, '']);
    });
    anios.forEach(function(y){
      const erRow = rTraslado;
      const col = colLetra(1 + anios.indexOf(y));
      pat.push(['Resultado neto retenido ejercicio ' + y, y + '-12-01', {f:col + erRow, s:2}, '', 'Traslado ER']);
    });
  }
  const rUtFin = pat.length;
  totalesPat.push(filaTotalPatFormato(pat, 'Total Utilidades Acumuladas (No Distribuidas)', rUtIni, rUtFin));
  // Total patrimonio: suma de las filas de totales de cada grupo.
  const rTotalPat = pat.length + 1;
  const filaPatTot = [{v:'TOTAL PATRIMONIO AL 31/12/' + anios[anios.length - 1], s:1}];
  filaPatTot[2] = {f: totalesPat.map(function(r){ return 'C' + r; }).join('+'), s:3};
  filaPatTot[3] = {f: totalesPat.map(function(r){ return 'D' + r; }).join('+'), s:3};
  pat.push(filaPatTot);

  /* ------------------------------------------------------------ INPC */
  const inpc = [], inpcComb = [];
  inpc.push([{v:'ÍNDICE NACIONAL DE PRECIOS AL CONSUMIDOR', s:4}]);
  inpc.push([{v:'Serie desde Diciembre 2007', s:0}]);
  inpc.push([{v:'( BASE Diciembre 2007 = 100 )', s:0}]);
  inpc.push([]);
  inpc.push([]);
  inpc.push([]);
  inpc.push([]);
  inpc.push([{v:'', s:0}, {v:'Indice', s:5}, {v:'Var%', s:5}]);
  const mapaIdx = {};
  (estado.indices || []).forEach(function(x){ mapaIdx[x.p] = num(x.v); });
  const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const anioActual = new Date().getFullYear();
  const anioMax = Math.max(anioActual, anios[anios.length - 1]);
  for (let yy = anioMax; yy >= 2007; yy--){
    inpc.push([yy]);
    for (let mm = 12; mm >= 1; mm--){
      const p = yy + '-' + String(mm).padStart(2, '0');
      const fila = [meses[mm - 1]];
      if (mapaIdx[p] !== undefined) fila[1] = {v:mapaIdx[p], t:'n', s:2};
      inpc.push(fila);
    }
    inpc.push([]);
  }
  inpc.push([{v:'Fuente: B.C.V. - I.N.E.', s:6}]);

  const hojas = [
    {nombre:'Estado_Situacion_Financiera', anchos:[52].concat(anios.map(function(){ return 16; })).concat([2, 42]), combinadas:esfComb, filas:esf},
    {nombre:'Estado_Resultados', anchos:[52].concat(anios.map(function(){ return 16; })).concat([2, 28]), combinadas:[], filas:er},
    {nombre:'Cedula_Activo_Fijo', anchos:[44, 16, 18, 20, 22, 18, 44], combinadas:cedComb, filas:ced},
    {nombre:'Relacion_Patrimonio', anchos:[46, 18, 18, 20, 30], combinadas:patComb, filas:pat},
    {nombre:'INPC Base Diciembre 2007', anchos:[20, 24, 12], combinadas:inpcComb, filas:inpc},
    {nombre:'Entidad', anchos:[24, 64], combinadas:[], filas:ent}
  ];
  return crearXLSX(hojas);
}
