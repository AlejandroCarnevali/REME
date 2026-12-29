/* ============================================================================
   REME · AJUSTE POR INFLACIÓN · SECCIÓN 31 NIIF PARA LAS PYMES
   Motor de cálculo — independiente de la interfaz (probado con Node y en vm)
   ========================================================================== */

const VERSION = '1.10.0';
const TOLERANCIA_CUADRE = 0.09;
let _precisionRedondeo = 2;
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MESES_CORTOS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const TIPOS_PAT = ['CAPITAL','RESERVA','SUPERAVIT','DIVIDENDO','CONCILIACION','OTRO'];
const SECCIONES = [
  {id:'AC',  titulo:'Activo corriente',            grupo:'ACTIVO'},
  {id:'ANC', titulo:'Activo no corriente',         grupo:'ACTIVO'},
  {id:'PC',  titulo:'Pasivo corriente',            grupo:'PASIVO'},
  {id:'PNC', titulo:'Pasivo no corriente',         grupo:'PASIVO'},
  {id:'OP',  titulo:'Otros pasivos',               grupo:'PASIVO'},
  {id:'PAT', titulo:'Patrimonio',                  grupo:'PATRIMONIO'}
];
const ROLES_ER = [
  {id:'INGRESO',      titulo:'Ingresos',                                  signo:1},
  {id:'COSTO',        titulo:'Costo de ventas',                           signo:-1},
  {id:'GASTO',        titulo:'Gastos operativos',                         signo:-1},
  {id:'FINANCIERO',   titulo:'(Costo) beneficio integral de financiamiento', signo:1},
  {id:'OTRO_INGRESO', titulo:'Otros ingresos',                            signo:1},
  {id:'OTRO_EGRESO',  titulo:'Otros egresos',                             signo:-1},
  {id:'ISLR',         titulo:'Impuesto sobre la renta',                   signo:-1},
  {id:'RESERVA',      titulo:'Apartado reserva legal',                    signo:-1}
];

/* ---------------------------------------------------------------- números */

function finito(n){ return typeof n === 'number' && isFinite(n); }

function red(n, d){
  d = (d === undefined || d === null) ? _precisionRedondeo : d;
  if (!finito(n)) return 0;
  const f = Math.pow(10, d);
  const x = n * f;
  const r = x < 0 ? -Math.round(-x) : Math.round(x);
  return r === 0 ? 0 : r / f;
}

function num(v, def){
  if (def === undefined) def = 0;
  if (v === null || v === undefined || v === '') return def;
  if (typeof v === 'number') return finito(v) ? v : def;
  const n = parsearNumero(v);
  return finito(n) ? n : def;
}

function dentroDeTolerancia(diferencia, tol){
  const t = Math.max(TOLERANCIA_CUADRE, num(tol, TOLERANCIA_CUADRE));
  return Math.abs(num(diferencia, 0)) <= t;
}

function parsearNumero(txt){
  let s = String(txt).trim().replace(/\s|\u00a0/g, '').replace(/[^\d.,+\-]/g, '');
  if (s === '' || s === '-' || s === '+') return NaN;
  const neg = /^-/.test(s);
  s = s.replace(/^[+\-]/, '');
  const comas = (s.match(/,/g) || []).length;
  const puntos = (s.match(/\./g) || []).length;
  if (comas && puntos){
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(/,/g, '.');
    else s = s.replace(/,/g, '');
  } else if (comas){
    if (comas > 1) s = s.replace(/,/g, '');
    else {
      const dec = s.length - s.indexOf(',') - 1;
      s = (dec === 3 && /^\d{1,3},\d{3}$/.test(s)) ? s.replace(/,/g, '') : s.replace(',', '.');
    }
  } else if (puntos > 1){
    s = s.replace(/\./g, '');
  } else if (puntos === 1){
    const dec = s.length - s.indexOf('.') - 1;
    if (dec === 3 && /^\d{1,3}\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return finito(n) ? (neg ? -n : n) : NaN;
}

function fmt(n, dec){
  dec = (dec === undefined || dec === null) ? 2 : dec;
  if (!finito(n)) return '—';
  try {
    return n.toLocaleString('es-VE', {minimumFractionDigits:dec, maximumFractionDigits:dec});
  } catch (e){
    return n.toFixed(dec);
  }
}

function fmt0(n){ return fmt(n, 0); }

function pct(n, dec){
  dec = (dec === undefined) ? 2 : dec;
  if (!finito(n)) return '—';
  return fmt(n * 100, dec) + ' %';
}

function factorTxt(f){
  if (!finito(f)) return '—';
  return f.toLocaleString('es-VE', {minimumFractionDigits:5, maximumFractionDigits:5});
}

/* ---------------------------------------------------------------- fechas */

function esFecha(s){
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const p = s.split('-').map(Number);
  if (p[1] < 1 || p[1] > 12 || p[2] < 1 || p[2] > 31) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}

function periodoDe(f){
  const s = String(f || '');
  return s.length >= 7 ? s.slice(0, 7) : s;
}

function anioDe(f){ return Number(String(f || '').slice(0, 4)); }

function finDeAnio(y){ return y + '-12-31'; }
function inicioDeAnio(y){ return y + '-01-01'; }

function fechaLarga(f){
  if (!esFecha(f)) return f || '—';
  const p = f.split('-').map(Number);
  return p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
}

function fechaCorta(f){
  if (!esFecha(f)) return f || '—';
  const p = f.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function periodoLargo(p){
  const s = String(p || '');
  if (!/^\d{4}-\d{2}$/.test(s)) return s;
  return MESES[Number(s.slice(5, 7)) - 1] + ' de ' + s.slice(0, 4);
}

function hoyISO(){
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + dd;
}

/* ---------------------------------------------------------------- varios */

function clonar(o){
  if (typeof structuredClone === 'function'){
    try { return structuredClone(o); } catch (e) { /* sigue */ }
  }
  return JSON.parse(JSON.stringify(o));
}

function escapar(s){
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function idNuevo(prefijo, usados){
  let i = 1;
  const set = new Set(usados || []);
  while (set.has(prefijo + i)) i++;
  return prefijo + i;
}

function sumar(a, b){ return red(num(a) + num(b)); }

/* ================================================================ ÍNDICES */

function ordenarIndices(arr){
  return (arr || []).filter(function(x){ return x && /^\d{4}-\d{2}$/.test(String(x.p)); })
    .slice().sort(function(a, b){ return a.p < b.p ? -1 : (a.p > b.p ? 1 : 0); });
}

function mapaIndices(arr){
  const m = new Map();
  const o = ordenarIndices(arr);
  for (let i = 0; i < o.length; i++) m.set(o[i].p, num(o[i].v));
  return m;
}

function indiceDe(mapa, f){
  if (!mapa || !mapa.size) return null;
  const p = periodoDe(f);
  if (mapa.has(p)){
    const v = mapa.get(p);
    return (finito(v) && v > 0) ? v : null;
  }
  return null;
}

function promedioDeAnio(mapa, y, meses){
  let s = 0, c = 0;
  const usados = [];
  for (let m = 1; m <= 12; m++){
    const k = y + '-' + String(m).padStart(2, '0');
    if (mapa.has(k)){
      const v = mapa.get(k);
      if (finito(v) && v > 0){ s += v; c++; usados.push(k); }
    }
  }
  if (meses) { meses.cantidad = c; meses.usados = usados; }
  return c ? s / c : null;
}

function factorEntre(mapa, hasta, desde){
  const a = indiceDe(mapa, hasta), b = indiceDe(mapa, desde);
  if (a === null || b === null || b <= 0) return null;
  return a / b;
}

function factorPromedioAnio(mapa, hasta, y){
  const a = indiceDe(mapa, hasta);
  const p = promedioDeAnio(mapa, y);
  if (a === null || p === null || p <= 0) return null;
  return a / p;
}

function inflacionAnual(mapa, y){
  const fin = indiceDe(mapa, y + '-12');
  const ini = indiceDe(mapa, (y - 1) + '-12');
  if (fin === null || ini === null || ini <= 0) return null;
  return fin / ini - 1;
}

function coberturaIndices(mapa, anios){
  const r = {faltantes:[], incompletos:[], sobrantes:[], meses:0};
  if (!mapa || !mapa.size) return r;
  const claves = Array.from(mapa.keys()).sort();
  r.desde = claves[0];
  r.hasta = claves[claves.length - 1];
  for (let i = 0; i < (anios || []).length; i++){
    const y = anios[i];
    let c = 0;
    for (let m = 1; m <= 12; m++){
      if (mapa.has(y + '-' + String(m).padStart(2, '0'))) c++;
    }
    r.meses += c;
    if (c === 0) r.faltantes.push(y);
    else if (c < 12) r.incompletos.push({anio:y, meses:c});
  }
  return r;
}

/* ============================================================== NORMALIZAR */

function normalizarCuenta(c, i){
  const o = Object.assign({}, c);
  o.id = o.id || ('c' + (i + 1));
  o.codigo = String(o.codigo === undefined || o.codigo === null ? '' : o.codigo);
  o.nombre = String(o.nombre || 'Cuenta sin nombre');
  o.grupo = o.grupo || 'ACTIVO';
  o.seccion = o.seccion || (o.grupo === 'ACTIVO' ? 'AC' : o.grupo === 'PASIVO' ? 'PC' : o.grupo === 'PATRIMONIO' ? 'PAT' : '');
  if (o.grupo === 'ACTIVO' && ['AC','ANC'].indexOf(o.seccion) < 0) o.seccion = 'AC';
  if (o.grupo === 'PASIVO' && ['PC','PNC','OP'].indexOf(o.seccion) < 0) o.seccion = 'PC';
  if (o.grupo === 'PATRIMONIO') o.seccion = 'PAT';
  o.naturaleza = (o.naturaleza === 'NO_MONETARIA') ? 'NO_MONETARIA' : 'MONETARIA';
  if (o.rol && o.naturaleza === 'MONETARIA') o.naturaleza = 'NO_MONETARIA';
  o.metodo = o.metodo || (o.rol ? 'PROMEDIO' : (o.naturaleza === 'MONETARIA' ? 'SIN_AJUSTE' : 'ORIGEN'));
  o.signo = (num(o.signo, 1) < 0) ? -1 : 1;
  o.rol = o.rol || '';
  o.derivada = o.derivada || null;
  o.origen = o.origen ? String(o.origen).slice(0, 7) : '';
  o.justificacion = o.justificacion || '';
  o.nota = o.nota || '';
  if (!o.saldos || typeof o.saldos !== 'object') o.saldos = {};
  return o;
}

function normalizarPPE(a, i){
  const o = Object.assign({}, a);
  o.id = o.id || ('a' + (i + 1));
  o.nombre = String(o.nombre || 'Activo sin nombre');
  o.categoria = o.categoria || 'OTROS';
  o.fecha = o.fecha || '';
  o.costo = num(o.costo);
  o.deps = (o.deps && typeof o.deps === 'object') ? o.deps : {};
  o.depAcumInicial = num(o.depAcumInicial);
  o.vida = num(o.vida);
  o.residual = num(o.residual);
  o.baja = o.baja && esFecha(o.baja) ? o.baja : '';
  return o;
}

function normalizarPat(m, i){
  const o = Object.assign({}, m);
  o.id = o.id || ('m' + (i + 1));
  o.tipo = TIPOS_PAT.indexOf(o.tipo) >= 0 ? o.tipo : 'OTRO';
  o.concepto = String(o.concepto || '');
  o.fecha = o.fecha || '';
  o.monto = num(o.monto);
  return o;
}

function normalizarEstado(estado){
  const e = clonar(estado || {});
  e.v = 1;
  e.empresa = Object.assign({nombre:'', rif:'', objeto:'', domicilio:'', cierre:'', moneda:'Bs.', pais:'',
    registro:'', duracion:'', indiceNombre:'', marco:'', finalidad:'', ciudad:''}, e.empresa || {});
  e.contador = Object.assign({apellidos:'', nombres:'', cedula:'', cpc:'', fechaInforme:''}, e.contador || {});
  e.parametros = Object.assign({tolerancia:TOLERANCIA_CUADRE, metodoREME:'SALDO', redondeo:2}, e.parametros || {});
  // La tolerancia de cuadre no puede bajar de 0,09: los datos de versiones
  // anteriores (0,01) se migran al abrirse y el parámetro queda como piso.
  e.parametros.tolerancia = Math.max(TOLERANCIA_CUADRE, red(num(e.parametros.tolerancia, TOLERANCIA_CUADRE), 2));
  if (e.parametros.metodoREME !== 'MONETARIO') e.parametros.metodoREME = 'SALDO';
  e.indices = ordenarIndices(e.indices);
  e.anios = (Array.isArray(e.anios) ? e.anios : []).map(Number)
    .filter(function(n){ return n >= 1900 && n <= 2200; });
  e.anios = Array.from(new Set(e.anios)).sort(function(a, b){ return a - b; });
  e.cuentas = (Array.isArray(e.cuentas) ? e.cuentas : []).map(normalizarCuenta);
  e.ppe = (Array.isArray(e.ppe) ? e.ppe : []).map(normalizarPPE);
  e.patrimonio = (Array.isArray(e.patrimonio) ? e.patrimonio : []).map(normalizarPat);
  e.resultadosPrevios = (Array.isArray(e.resultadosPrevios) ? e.resultadosPrevios : []).map(function(r, i){
    const o = Object.assign({}, r);
    o.id = o.id || ('rp' + (i + 1));
    o.concepto = String(o.concepto || '');
    o.fecha = o.fecha || '';
    o.monto = num(o.monto);
    return o;
  });
  if (!e.empresa.cierre && e.anios.length) e.empresa.cierre = finDeAnio(e.anios[e.anios.length - 1]);
  return e;
}

/* ==================================================================== PPE */

function calcularPPE(estado, mapa, cierre, anios, alertas, tol){
  const cats = {};
  const activos = [];
  const porAnio = {};
  anios.forEach(function(y){ porAnio[y] = {costo:0, dep:0, neto:0, depEjercicio:0, netoAjust:0, depAjustEjercicio:0, costoAjust:0, depAjust:0}; });

  for (let i = 0; i < estado.ppe.length; i++){
    const a = estado.ppe[i];
    if (!esFecha(a.fecha)){
      alertas.push({codigo:'PPE_SIN_FECHA', nivel:'err', titulo:'Activo sin fecha de adquisición',
        detalle:'«' + a.nombre + '» no tiene una fecha de adquisición válida; no se puede determinar su factor de ajuste.',
        ref:'Fichas › PPE › ' + a.nombre});
      continue;
    }
    if (a.fecha > cierre){
      alertas.push({codigo:'PPE_FUTURO', nivel:'err', titulo:'Activo adquirido después del cierre',
        detalle:'«' + a.nombre + '» tiene fecha ' + fechaCorta(a.fecha) + ', posterior a la fecha de presentación (' + fechaCorta(cierre) + ').',
        ref:'Fichas › PPE › ' + a.nombre});
    }
    if (a.costo <= 0){
      alertas.push({codigo:'PPE_COSTO', nivel:'warn', titulo:'Activo con costo no positivo',
        detalle:'«' + a.nombre + '» tiene costo ' + fmt(a.costo) + '. Revise el dato antes de reexpresar.',
        ref:'Fichas › PPE › ' + a.nombre});
    }
    const f = factorEntre(mapa, cierre, a.fecha);
    if (f === null){
      alertas.push({codigo:'PPE_SIN_INDICE', nivel:'err', titulo:'Falta el índice del activo',
        detalle:'No hay INPC para ' + periodoLargo(periodoDe(a.fecha)) + ' ni para el cierre, requeridos por «' + a.nombre + '».',
        ref:'Índices INPC'});
    }
    const fa = (f === null) ? 1 : f;
    const anioAdq = anioDe(a.fecha);
    const anioBaja = a.baja ? anioDe(a.baja) : null;
    const reg = {id:a.id, ficha:a, categoria:a.categoria, factor:f, sinIndice:(f === null),
      costo:num(a.costo), netoPorAnio:{}, depAcumPorAnio:{}, depPorAnio:{}, netoAjustPorAnio:{}, depAjustPorAnio:{}};
    // La depreciación acumulada de los ejercicios anteriores al primero modelado
    // se captura en la cédula del activo y aquí se convierte en el saldo de apertura.
    let acum = (anioDe(a.fecha) < anios[0]) ? num(a.depAcumInicial) : 0;

    for (let j = 0; j < anios.length; j++){
      const y = anios[j];
      if (y < anioAdq){
        reg.netoPorAnio[y] = 0; reg.depAcumPorAnio[y] = 0; reg.depPorAnio[y] = 0;
        reg.netoAjustPorAnio[y] = 0; reg.depAjustPorAnio[y] = 0;
        continue;
      }
      // Un activo dado de baja durante el ejercicio ya no forma parte del saldo
      // al cierre de ese año; la depreciación del año sí se reconoce en el resultado.
      const dep = (anioBaja !== null && y > anioBaja) ? 0 : num(a.deps[y]);
      if (dep < 0){
        alertas.push({codigo:'PPE_DEP_NEGATIVA', nivel:'err', titulo:'Depreciación negativa',
          detalle:'«' + a.nombre + '» tiene depreciación negativa en ' + y + ' (' + fmt(dep) + ').',
          ref:'Fichas › PPE › ' + a.nombre});
      }
      acum = red(acum + dep);
      const dadoDeBaja = (anioBaja !== null && y >= anioBaja);
      const neto = dadoDeBaja ? 0 : red(reg.costo - acum);
      reg.depPorAnio[y] = dep;
      reg.depAcumPorAnio[y] = acum;
      reg.netoPorAnio[y] = neto;
      reg.netoAjustPorAnio[y] = red(neto * fa);
      reg.depAjustPorAnio[y] = red(dep * fa);

      if (!dadoDeBaja){
        const c = cats[a.categoria] || (cats[a.categoria] = {});
        const acc = c[y] || (c[y] = {costo:0, dep:0, neto:0, netoAjust:0, depAjust:0});
        acc.costo = red(acc.costo + reg.costo);
        acc.dep = red(acc.dep + acum);
        acc.neto = red(acc.neto + neto);
        acc.netoAjust = red(acc.netoAjust + reg.netoAjustPorAnio[y]);
        acc.depAjust = red(acc.depAjust + reg.depAjustPorAnio[y]);

        porAnio[y].costo = red(porAnio[y].costo + reg.costo);
        porAnio[y].dep = red(porAnio[y].dep + acum);
        porAnio[y].neto = red(porAnio[y].neto + neto);
        porAnio[y].netoAjust = red(porAnio[y].netoAjust + reg.netoAjustPorAnio[y]);
      }
      porAnio[y].depEjercicio = red(porAnio[y].depEjercicio + dep);
      porAnio[y].depAjustEjercicio = red(porAnio[y].depAjustEjercicio + reg.depAjustPorAnio[y]);
    }

    const acumFinal = reg.depAcumPorAnio[anios[anios.length - 1]] || 0;
    if (acumFinal > reg.costo + tol){
      alertas.push({codigo:'PPE_DEP_MAYOR', nivel:'err', titulo:'Depreciación acumulada mayor que el costo',
        detalle:'«' + a.nombre + '» acumula ' + fmt(acumFinal) + ' de depreciación sobre un costo de ' + fmt(reg.costo) + '. La acumulación no es correcta (ver hoja Alertas del bosquejo).',
        ref:'Fichas › PPE › ' + a.nombre});
    }
    activos.push(reg);
  }
  return {cats:cats, activos:activos, porAnio:porAnio};
}

/* ============================================================= PATRIMONIO */

function calcularPatrimonio(estado, mapa, cierre, anios, alertas){
  const tipos = {};
  TIPOS_PAT.forEach(function(t){
    tipos[t] = {porAnio:{}, movimientos:[]};
    anios.forEach(function(y){ tipos[t].porAnio[y] = {hist:0, ajust:0, movHist:0, movAjust:0}; });
  });
  const movimientos = [];
  for (let i = 0; i < estado.patrimonio.length; i++){
    const m = estado.patrimonio[i];
    if (!esFecha(m.fecha)){
      alertas.push({codigo:'PAT_SIN_FECHA', nivel:'err', titulo:'Movimiento de patrimonio sin fecha',
        detalle:'El movimiento «' + (m.concepto || m.tipo) + '» no tiene fecha válida y no puede reexpresarse.',
        ref:'Fichas › Patrimonio › ' + (m.concepto || m.tipo)});
      continue;
    }
    if (m.fecha > cierre){
      alertas.push({codigo:'PAT_FUTURO', nivel:'err', titulo:'Movimiento de patrimonio posterior al cierre',
        detalle:'«' + (m.concepto || m.tipo) + '» está fechado ' + fechaCorta(m.fecha) + ', después del cierre ' + fechaCorta(cierre) + '.',
        ref:'Fichas › Patrimonio'});
    }
    const f = factorEntre(mapa, cierre, m.fecha);
    if (f === null){
      alertas.push({codigo:'PAT_SIN_INDICE', nivel:'err', titulo:'Falta el índice del movimiento patrimonial',
        detalle:'No hay INPC para ' + periodoLargo(periodoDe(m.fecha)) + ' requerido por «' + (m.concepto || m.tipo) + '».',
        ref:'Índices INPC'});
    }
    const fa = (f === null) ? 1 : f;
    const yMov = anioDe(m.fecha);
    const monto = num(m.monto);
    const reg = {id:m.id, tipo:m.tipo, concepto:m.concepto, fecha:m.fecha, monto:monto, factor:f, sinIndice:(f === null), ajustado:red(monto * fa)};
    movimientos.push(reg);
    for (let j = 0; j < anios.length; j++){
      const y = anios[j];
      const p = tipos[m.tipo].porAnio[y];
      if (y >= yMov){
        p.hist = red(p.hist + monto);
        p.ajust = red(p.ajust + reg.ajustado);
      }
      if (y === yMov){
        p.movHist = red(p.movHist + monto);
        p.movAjust = red(p.movAjust + reg.ajustado);
      }
    }
  }
  TIPOS_PAT.forEach(function(t){ tipos[t].movimientos = movimientos.filter(function(x){ return x.tipo === t; }); });
  return {tipos:tipos, movimientos:movimientos};
}
