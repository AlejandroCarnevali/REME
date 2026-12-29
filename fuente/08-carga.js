/* ============================================================== CARGA MASIVA
   Plantilla XLSX, lectura de libros y construcción de entidades.
   ========================================================================== */

function normClave(s){
  return String(s === null || s === undefined ? '' : s)
    .replace(/^\uFEFF/, '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function hojaPorNombre(libro, nombres){
  const buscados = nombres.map(normClave);
  for (let i = 0; i < libro.hojas.length; i++){
    const n = normClave(libro.hojas[i].nombre);
    if (buscados.indexOf(n) >= 0) return libro.hojas[i];
  }
  return null;
}

function mapaDeCabecera(fila){
  const m = {};
  (fila || []).forEach(function(c, i){ const k = normClave(c); if (k && m[k] === undefined) m[k] = i; });
  return m;
}

function celda(fila, mapa, claves){
  for (let i = 0; i < claves.length; i++){
    const k = normClave(claves[i]);
    if (mapa[k] !== undefined){
      const v = fila[mapa[k]];
      if (v !== undefined && v !== null && String(v).trim() !== '') return v;
    }
  }
  return '';
}

function textoCelda(fila, mapa, claves){
  return String(celda(fila, mapa, claves) === '' ? '' : celda(fila, mapa, claves)).trim();
}

function numeroCelda(fila, mapa, claves){
  const v = celda(fila, mapa, claves);
  if (v === '') return null;
  const n = numero(v);
  return isFinite(n) ? n : null;
}

function fechaCelda(fila, mapa, claves){
  const v = celda(fila, mapa, claves);
  if (v === '') return '';
  if (typeof v === 'number' && v > 20000 && v < 80000) return serialAFecha(v);
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  let m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (m) return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
  m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(s);
  if (m) return m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
  return '';
}

function periodoCelda(fila, mapa, claves){
  const v = celda(fila, mapa, claves);
  if (v === '') return '';
  if (typeof v === 'number' && v > 20000) return serialAFecha(v).slice(0, 7);
  const p = periodoDeTexto(v);
  if (p) return p;
  const s = String(v).trim();
  if (/^\d{4}-\d{1,2}$/.test(s)) return s.slice(0, 5) + s.slice(5).padStart(2, '0');
  if (/^\d{4}$/.test(s)) return s + '-12';
  return '';
}

const GRUPOS_VALIDOS = ['ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'COSTO', 'GASTO'];
const ROLES_VALIDOS = ['INGRESO', 'COSTO', 'GASTO', 'FINANCIERO', 'OTRO_INGRESO', 'OTRO_EGRESO', 'ISLR', 'RESERVA'];
const DERIVADAS_VALIDAS = ['PPE', 'PAT', 'RE', 'INVENTARIO', 'DEPRECIACION', 'INV_FINAL'];

function mapGrupo(txt){
  const s = normClave(txt).toUpperCase();
  if (GRUPOS_VALIDOS.indexOf(s) >= 0) return s;
  if (/^ACT/.test(s)) return 'ACTIVO';
  if (/^PAS/.test(s)) return 'PASIVO';
  if (/^PAT/.test(s)) return 'PATRIMONIO';
  if (/^ING/.test(s)) return 'INGRESO';
  if (/^COS/.test(s)) return 'COSTO';
  if (/^GAS/.test(s)) return 'GASTO';
  return '';
}

function mapSeccion(txt, grupo){
  const s = normClave(txt).toUpperCase();
  if (grupo === 'ACTIVO') return /^(ANC|NOCORR|NO)/.test(s) ? 'ANC' : 'AC';
  if (grupo === 'PASIVO'){
    if (/^(PNC|NOCORR)/.test(s)) return 'PNC';
    if (/^(OP|OTRO)/.test(s)) return 'OP';
    return 'PC';
  }
  if (grupo === 'PATRIMONIO') return 'PAT';
  return '';
}

function mapMetodo(txt, naturaleza){
  const s = normClave(txt);
  if (/sin/.test(s)) return 'SIN_AJUSTE';
  if (/prom/.test(s)) return 'PROMEDIO';
  if (/orig/.test(s)) return 'ORIGEN';
  return naturaleza === 'MONETARIA' ? 'SIN_AJUSTE' : 'PROMEDIO';
}

function mapNaturaleza(txt){
  const s = normClave(txt);
  if (/^no/.test(s) || /nomonet/.test(s)) return 'NO_MONETARIA';
  if (/^m/.test(s)) return 'MONETARIA';
  return 'MONETARIA';
}

/* ------------------------------------------------------------ plantilla */

function plantillaXLSXLegado(estado, opts){
  opts = opts || {};
  const anios = estado.anios && estado.anios.length ? estado.anios : [2017, 2018, 2019, 2020];
  const conDatos = !!opts.conDatos;

  const entidad = [
    ['Campo', 'Valor'],
    ['nombre', conDatos ? estado.empresa.nombre : ''],
    ['rif', conDatos ? estado.empresa.rif : ''],
    ['objeto', conDatos ? estado.empresa.objeto : ''],
    ['domicilio', conDatos ? estado.empresa.domicilio : ''],
    ['pais', estado.empresa.pais || 'Venezuela'],
    ['moneda', estado.empresa.moneda || 'Bs.'],
    ['cierre', estado.empresa.cierre || (anios[anios.length - 1] + '-12-31')],
    ['anios', anios.join(',')],
    ['indiceNombre', estado.empresa.indiceNombre || 'Índice Nacional de Precios al Consumidor (INPC)'],
    ['indiceFuente', estado.empresa.indiceFuente || 'Banco Central de Venezuela (BCV)'],
    ['indiceBase', estado.empresa.indiceBase || 'Diciembre 2007 = 100']
  ];

  const cabCuentas = ['codigo', 'nombre', 'grupo', 'seccion', 'naturaleza', 'metodo', 'origen', 'rol', 'signo', 'derivada', 'categoria', 'tipo'].concat(anios);
  const cuentas = [cabCuentas];
  (estado.cuentas || []).forEach(function(c){
    const fila = [c.codigo, c.nombre, c.grupo, c.seccion, c.naturaleza, c.metodo, c.origen || '', c.rol || '', c.signo || 1,
      c.derivada || '', c.categoriaPPE || '', c.tipoPatrimonio || ''];
    const sinSaldo = c.derivada === 'PPE' || c.derivada === 'PAT' || c.derivada === 'RE' ||
      c.derivada === 'DEPRECIACION' || c.derivada === 'INV_FINAL';
    anios.forEach(function(y){ fila.push((conDatos && !sinSaldo) ? num(c.saldos[y]) : ''); });
    cuentas.push(fila);
  });

  const cabPPE = ['nombre', 'categoria', 'fecha', 'costo', 'vida'].concat(anios);
  const ppe = [cabPPE];
  (estado.ppe || []).forEach(function(a){
    const fila = [a.nombre, a.categoria, a.fecha, conDatos ? a.costo : 0, a.vida || 0];
    anios.forEach(function(y){ fila.push(conDatos ? num(a.deps && a.deps[y]) : 0); });
    ppe.push(fila);
  });

  const pat = [['tipo', 'concepto', 'fecha', 'monto']];
  (estado.patrimonio || []).forEach(function(mv){
    pat.push([mv.tipo, mv.concepto, mv.fecha, conDatos ? mv.monto : 0]);
  });

  const idx = [['periodo', 'valor']];
  (estado.indices || []).forEach(function(x){ idx.push([x.p, x.v]); });

  const instr = [
    ['CÓMO CARGAR ESTADOS FINANCIEROS EN MASA'],
    [''],
    ['1. Un archivo por entidad. Complete esta plantilla para cada empresa.'],
    ['2. No cambie los nombres de las hojas: Entidad, Cuentas, PPE, Patrimonio, Índices.'],
    ['3. La hoja Entidad lleva pares Campo / Valor. El campo «anios» define las columnas de saldos.'],
    ['4. En Cuentas, cada fila es una cuenta. Las columnas de años llevan el saldo histórico al cierre de ese año.'],
    ['5. Las cuentas con «derivada» se calculan desde las fichas (PPE, PAT, RE, INVENTARIO, DEPRECIACION, INV_FINAL).'],
    ['   · PPE: la cuenta toma el neto de las fichas cuya «categoria» coincida.'],
    ['   · PAT: la cuenta toma los movimientos de patrimonio del «tipo» indicado (CAPITAL, RESERVA, SUPERAVIT, OTRO).'],
    ['   · RE: resultados acumulados, calculados por acumulación.'],
    ['6. En PPE, cada fila es un activo: fecha de adquisición, costo y depreciación de cada año.'],
    ['7. En Patrimonio, cada fila es un movimiento con su fecha (aportes, reservas, dividendos, conciliaciones).'],
    ['8. La hoja Índices es opcional: si viene vacía se usa la serie de la entidad activa o la del servicio BCV.'],
    ['9. También puede cargar un CSV con una fila por cuenta y una columna «rif»: se separa una entidad por RIF.'],
    ['10. Los importes van en la moneda de la entidad, sin separador de miles.'],
    [''],
    ['Al importar, el sistema valida todo y muestra los errores antes de crear las entidades.']
  ];

  return crearXLSX([
    {nombre:'Instrucciones', anchos:[110], filas: instr},
    {nombre:'Entidad', anchos:[22, 60], filas: entidad},
    {nombre:'Cuentas', anchos:[10, 46, 12, 10, 14, 16, 10, 14, 8, 14, 14, 10].concat(anios.map(function(){ return 14; })), filas: cuentas},
    {nombre:'PPE', anchos:[40, 16, 13, 14, 8].concat(anios.map(function(){ return 12; })), filas: ppe},
    {nombre:'Patrimonio', anchos:[14, 46, 13, 16], filas: pat},
    {nombre:'Índices', anchos:[12, 16], filas: idx}
  ]);
}

/* --------------------------------------------------- entidad desde un libro */

function entidadDesdeLibro(libro, nombreArchivo){
  if (esFormatoFinanciero(libro)) return entidadDesdeFormatoFinanciero(libro, nombreArchivo);
  const errores = [];
  const avisos = [];
  const hEnt = hojaPorNombre(libro, ['entidad', 'empresa', 'datos']);
  const hCue = hojaPorNombre(libro, ['cuentas', 'plan', 'plandecuentas', 'balance']);
  const hPPE = hojaPorNombre(libro, ['ppe', 'propiedadplantayequipo', 'activos']);
  const hPat = hojaPorNombre(libro, ['patrimonio', 'fichaspatrimonio']);
  const hIdx = hojaPorNombre(libro, ['indices', 'inpc', 'serie']);

  const datos = {};
  if (hEnt){
    for (let i = 1; i < hEnt.filas.length; i++){
      const f = hEnt.filas[i] || [];
      const k = normClave(f[0]);
      if (!k) continue;
      datos[k] = f[1];
    }
  }
  if (!hCue && !hEnt){
    errores.push('El archivo no tiene hoja «Entidad» ni «Cuentas», ni el formato de recolección (Estado_Situacion_Financiera y Estado_Resultados). Use la plantilla del sistema.');
    return {ok:false, errores:errores, avisos:avisos};
  }

  const pedir = function(k){ const v = datos[normClave(k)]; return v === undefined || v === null ? '' : String(v).trim(); };
  let nombre = pedir('nombre') || pedir('razonsocial') || '';
  let rif = pedir('rif') || pedir('nit') || '';
  let cierre = fechaCelda([pedir('cierre')], {a:0}, ['a']) || '';
  let anios = [];

  const textoAnios = pedir('anios') || pedir('ejercicios') || '';
  if (textoAnios){
    anios = (textoAnios.match(/19\d{2}|20\d{2}/g) || []).map(Number);
  }

  // Años desde las columnas numéricas de la hoja de cuentas
  let cabecera = null, mapa = null;
  if (hCue){
    for (let i = 0; i < Math.min(6, hCue.filas.length); i++){
      const m = mapaDeCabecera(hCue.filas[i]);
      if (m['codigo'] !== undefined || m['cuenta'] !== undefined || m['nombre'] !== undefined){
        cabecera = hCue.filas[i];
        mapa = m;
        break;
      }
    }
  }
  if (!anios.length && cabecera){
    cabecera.forEach(function(c){ if (/^(19|20)\d{2}$/.test(String(c).trim())) anios.push(Number(c)); });
  }
  anios = Array.from(new Set(anios)).sort(function(a, b){ return a - b; });

  if (!cierre){
    if (anios.length) cierre = anios[anios.length - 1] + '-12-31';
    else cierre = new Date().getFullYear() + '-12-31';
    avisos.push('No se indicó fecha de cierre; se usó ' + cierre + '.');
  }
  if (!esFecha(cierre)){
    errores.push('La fecha de cierre «' + cierre + '» no es válida.');
    cierre = new Date().getFullYear() + '-12-31';
  }
  if (!anios.length){
    anios = [anioDe(cierre)];
    avisos.push('No se indicaron ejercicios; se usó ' + anios[0] + '.');
  }
  if (!nombre) { nombre = String(nombreArchivo || 'Entidad sin nombre').replace(/\.(xlsx|csv|tsv|txt)$/i, ''); avisos.push('No se indicó razón social; se usó el nombre del archivo.'); }

  const cuentas = [];
  if (hCue && cabecera){
    const idxFin = anioIndice(mapa, anios);
    for (let i = 1; i < hCue.filas.length; i++){
      const f = hCue.filas[i] || [];
      if (!f.length) continue;
      const nom = textoCelda(f, mapa, ['nombre', 'cuenta', 'descripcion']);
      const cod = textoCelda(f, mapa, ['codigo', 'cta', 'cod']);
      if (!nom && !cod) continue;
      const grupo = mapGrupo(textoCelda(f, mapa, ['grupo', 'rubro', 'clase']));
      const rolTxt = textoCelda(f, mapa, ['rol']).toUpperCase();
      const rol = ROLES_VALIDOS.indexOf(rolTxt) >= 0 ? rolTxt : '';
      let grupoFinal = grupo || (rol ? (rol === 'COSTO' ? 'COSTO' : (rol === 'INGRESO' || rol === 'FINANCIERO' || rol === 'OTRO_INGRESO') ? 'INGRESO' : 'GASTO') : '');
      if (!grupoFinal){
        errores.push('Fila ' + (i + 1) + ' de Cuentas: «' + (nom || cod) + '» no tiene grupo válido (ACTIVO, PASIVO, PATRIMONIO, INGRESO, COSTO, GASTO).');
        continue;
      }
      const naturaleza = mapNaturaleza(textoCelda(f, mapa, ['naturaleza', 'clasificacion', 'tipo']));
      const metodo = mapMetodo(textoCelda(f, mapa, ['metodo', 'ajuste']), naturaleza);
      const derivadaTxt = normClave(textoCelda(f, mapa, ['derivada'])).toUpperCase();
      let derivada = null;
      DERIVADAS_VALIDAS.forEach(function(d){ if (normClave(d).toUpperCase() === derivadaTxt) derivada = d; });
      const c = normalizarCuenta({
        codigo: cod, nombre: nom, grupo: grupoFinal,
        seccion: mapSeccion(textoCelda(f, mapa, ['seccion']), grupoFinal),
        naturaleza: naturaleza, metodo: metodo,
        origen: periodoCelda(f, mapa, ['origen']),
        rol: rol, signo: (numeroCelda(f, mapa, ['signo']) || 1) < 0 ? -1 : 1,
        derivada: derivada,
        categoriaPPE: textoCelda(f, mapa, ['categoria']).toUpperCase(),
        tipoPatrimonio: textoCelda(f, mapa, ['tipo', 'tipopatrimonio']).toUpperCase(),
        saldos: {}
      }, cuentas.length);
      let conSaldo = false;
      const esDerivadaDeFicha = derivada === 'PPE' || derivada === 'PAT' || derivada === 'RE';
      if (esDerivadaDeFicha){
        c.saldos = {};
      } else {
        anios.forEach(function(y){
          const j = idxFin[y];
          if (j === undefined) return;
          const v = f[j];
          if (v !== undefined && v !== null && String(v).trim() !== ''){
            const n = numero(v);
            if (isFinite(n)){ c.saldos[y] = red(n); conSaldo = true; }
          }
        });
        if (!conSaldo) anios.forEach(function(y){ c.saldos[y] = 0; });
      }
      cuentas.push(c);
    }
  }
  if (!cuentas.length) errores.push('No se encontró ninguna cuenta válida en la hoja «Cuentas».');

  const ppe = [];
  if (hPPE){
    let cab = null, mp = null;
    for (let i = 0; i < Math.min(6, hPPE.filas.length); i++){
      const m = mapaDeCabecera(hPPE.filas[i]);
      if (m['nombre'] !== undefined || m['activo'] !== undefined){ cab = hPPE.filas[i]; mp = m; break; }
    }
    if (cab){
      const idxFin = anioIndice(mp, anios);
      for (let i = 1; i < hPPE.filas.length; i++){
        const f = hPPE.filas[i] || [];
        const nom = textoCelda(f, mp, ['nombre', 'activo', 'concepto']);
        if (!nom) continue;
        const fecha = fechaCelda(f, mp, ['fecha', 'adquisicion', 'fechadeadquisicion']);
        if (!fecha) errores.push('PPE fila ' + (i + 1) + ': «' + nom + '» no tiene fecha de adquisición válida.');
        const deps = {};
        anios.forEach(function(y){
          const j = idxFin[y];
          if (j !== undefined && f[j] !== undefined && String(f[j]).trim() !== ''){
            const n = numero(f[j]);
            if (isFinite(n)) deps[y] = red(n);
          }
        });
        ppe.push(normalizarPPE({
          nombre: nom,
          categoria: (textoCelda(f, mp, ['categoria', 'rubro']) || 'OTROS').toUpperCase(),
          fecha: fecha, costo: numeroCelda(f, mp, ['costo', 'costohist']) || 0,
          vida: numeroCelda(f, mp, ['vida', 'vidautil']) || 0, deps: deps
        }, ppe.length));
      }
    }
  }

  const pat = [];
  if (hPat){
    let cab = null, mpp = null;
    for (let i = 0; i < Math.min(6, hPat.filas.length); i++){
      const m = mapaDeCabecera(hPat.filas[i]);
      if (m['tipo'] !== undefined || m['concepto'] !== undefined){ cab = hPat.filas[i]; mpp = m; break; }
    }
    if (cab){
      for (let i = 1; i < hPat.filas.length; i++){
        const f = hPat.filas[i] || [];
        const tipo = normClave(textoCelda(f, mpp, ['tipo'])).toUpperCase();
        const concepto = textoCelda(f, mpp, ['concepto', 'detalle']);
        const fecha = fechaCelda(f, mpp, ['fecha']);
        if (!tipo && !concepto) continue;
        if (TIPOS_PAT.indexOf(tipo) < 0){
          errores.push('Patrimonio fila ' + (i + 1) + ': tipo «' + tipo + '» no válido (CAPITAL, RESERVA, SUPERAVIT, DIVIDENDO, CONCILIACION, OTRO).');
          continue;
        }
        if (!fecha) errores.push('Patrimonio fila ' + (i + 1) + ': falta la fecha del movimiento.');
        pat.push(normalizarPat({tipo: tipo, concepto: concepto, fecha: fecha,
          monto: numeroCelda(f, mpp, ['monto', 'importe', 'valor']) || 0}, pat.length));
      }
    }
  }

  let indices = [];
  if (hIdx){
    let cab = null, mi = null;
    for (let i = 0; i < Math.min(6, hIdx.filas.length); i++){
      const m = mapaDeCabecera(hIdx.filas[i]);
      if (m['periodo'] !== undefined || m['fecha'] !== undefined || m['mes'] !== undefined){ cab = hIdx.filas[i]; mi = m; break; }
    }
    if (cab){
      for (let i = 1; i < hIdx.filas.length; i++){
        const f = hIdx.filas[i] || [];
        const p = periodoCelda(f, mi, ['periodo', 'mes', 'fecha']);
        const v = numeroCelda(f, mi, ['valor', 'indice', 'inpc']);
        if (p && v !== null && v > 0) indices.push({p: p, v: v});
      }
    }
  }

  const estado = normalizarEstado({
    v: 1,
    empresa: {
      nombre: nombre, rif: rif,
      objeto: pedir('objeto') || pedir('objetosocial'),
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
    patrimonio: pat,
    parametros: {tolerancia:TOLERANCIA_CUADRE, metodoREME:'SALDO'}
  });

  const bal = estado.cuentas.filter(function(c){ return !c.rol && !c.derivada; }).reduce(function(s, c){
    return s + Object.keys(c.saldos).reduce(function(t, y){ return t + Math.abs(num(c.saldos[y])); }, 0);
  }, 0);
  if (bal === 0 && estado.cuentas.length){
    avisos.push('Todas las cuentas están en cero: revise que los saldos estén en las columnas de los años ' + anios.join(', ') + '.');
  }

  return {ok: errores.length === 0, estado: estado, errores: errores, avisos: avisos, tipo:'entidad',
    resumen: {nombre: nombre, rif: rif, cierre: cierre, anios: anios, cuentas: cuentas.length, ppe: ppe.length, patrimonio: pat.length, indices: indices.length}};
}

function anioIndice(mapa, anios){
  const idx = {};
  Object.keys(mapa).forEach(function(k){ if (/^(19|20)\d{2}$/.test(k)) idx[Number(k)] = mapa[k]; });
  anios.forEach(function(y){ if (idx[y] === undefined && mapa[String(y)] !== undefined) idx[y] = mapa[String(y)]; });
  return idx;
}

/* ------------------------------------------------------ matriz: varios RIF */

function entidadesDesdeMatriz(libro, nombreArchivo){
  const hoja = libro.hojas[0];
  if (!hoja || !hoja.filas.length) return {ok:false, errores:['El archivo está vacío.'], entidades:[]};
  let cab = null, mapa = null;
  for (let i = 0; i < Math.min(6, hoja.filas.length); i++){
    const m = mapaDeCabecera(hoja.filas[i]);
    if ((m['rif'] !== undefined || m['entidad'] !== undefined) && (m['codigo'] !== undefined || m['cuenta'] !== undefined || m['nombre'] !== undefined)){
      cab = hoja.filas[i]; mapa = m; break;
    }
  }
  if (!cab) return {ok:false, errores:['No se reconoció una matriz por entidad: hacen falta las columnas «rif» (o «entidad») y «codigo»/«nombre».'], entidades:[]};

  const anios = [];
  cab.forEach(function(c){ if (/^(19|20)\d{2}$/.test(String(c).trim())) anios.push(Number(c)); });
  anios.sort(function(a, b){ return a - b; });
  const idxFin = anioIndice(mapa, anios);
  const grupos = new Map();

  for (let i = 1; i < hoja.filas.length; i++){
    const f = hoja.filas[i] || [];
    if (!f.length) continue;
    const rif = textoCelda(f, mapa, ['rif', 'nit', 'documento']);
    const ent = textoCelda(f, mapa, ['entidad', 'empresa', 'razonsocial']);
    const clave = (rif || ent).toUpperCase();
    if (!clave) continue;
    if (!grupos.has(clave)) grupos.set(clave, {rif: rif, nombre: ent, filas: []});
    const g = grupos.get(clave);
    if (!g.nombre && ent) g.nombre = ent;
    g.filas.push(f);
  }

  const entidades = [];
  const errores = [];
  grupos.forEach(function(g, clave){
    const cuentas = [];
    let cierre = '';
    g.filas.forEach(function(f){
      const nom = textoCelda(f, mapa, ['nombre', 'cuenta', 'descripcion']);
      const cod = textoCelda(f, mapa, ['codigo', 'cta']);
      if (!nom && !cod) return;
      const grupo = mapGrupo(textoCelda(f, mapa, ['grupo', 'rubro']));
      const rolTxt = textoCelda(f, mapa, ['rol']).toUpperCase();
      const rol = ROLES_VALIDOS.indexOf(rolTxt) >= 0 ? rolTxt : '';
      const grupoFinal = grupo || (rol ? (rol === 'COSTO' ? 'COSTO' : (rol === 'INGRESO' || rol === 'FINANCIERO' || rol === 'OTRO_INGRESO') ? 'INGRESO' : 'GASTO') : '');
      if (!grupoFinal){ errores.push(clave + ': la cuenta «' + (nom || cod) + '» no tiene grupo válido.'); return; }
      const naturaleza = mapNaturaleza(textoCelda(f, mapa, ['naturaleza', 'clasificacion']));
      const c = normalizarCuenta({
        codigo: cod, nombre: nom, grupo: grupoFinal,
        seccion: mapSeccion(textoCelda(f, mapa, ['seccion']), grupoFinal),
        naturaleza: naturaleza, metodo: mapMetodo(textoCelda(f, mapa, ['metodo']), naturaleza),
        origen: periodoCelda(f, mapa, ['origen']), rol: rol,
        signo: (numeroCelda(f, mapa, ['signo']) || 1) < 0 ? -1 : 1,
        derivada: null, saldos: {}
      }, cuentas.length);
      anios.forEach(function(y){
        const j = idxFin[y];
        if (j === undefined) return;
        const v = f[j];
        if (v !== undefined && v !== null && String(v).trim() !== ''){
          const n = numero(v);
          if (isFinite(n)) c.saldos[y] = red(n);
        }
      });
      cuentas.push(c);
    });
    const cierreFila = fechaCelda(g.filas[0], mapa, ['cierre', 'fechacierre']);
    cierre = cierreFila || (anios.length ? anios[anios.length - 1] + '-12-31' : '');
    if (!cierre || !esFecha(cierre)) cierre = new Date().getFullYear() + '-12-31';
    const aniosEnt = anios.length ? anios : [anioDe(cierre)];
    entidades.push(normalizarEstado({
      v: 1,
      empresa: {nombre: g.nombre || g.rif || clave, rif: g.rif || '', pais:'Venezuela', moneda:'Bs.', cierre: cierre},
      anios: aniosEnt, indices: [], cuentas: cuentas, ppe: [], patrimonio: [],
      parametros: {tolerancia:TOLERANCIA_CUADRE, metodoREME:'SALDO'}
    }));
  });

  if (!entidades.length) errores.push('No se pudo formar ninguna entidad desde la matriz.');
  return {ok: errores.length === 0 && entidades.length > 0, entidades: entidades, errores: errores,
    avisos: anios.length ? [] : ['La matriz no tiene columnas de años (2017, 2018…).']};
}

/* ------------------------------------------------------------ lectura de archivos */

async function leerArchivoComoLibro(archivo){
  const nombre = String(archivo.name || '');
  if (/\.xlsx$/i.test(nombre)){
    const buf = new Uint8Array(await archivo.arrayBuffer());
    return await leerXLSX(buf);
  }
  if (/\.(csv|tsv|txt)$/i.test(nombre)) return leerDelimitado(await archivo.text());
  throw new Error('Formato no soportado: use .xlsx, .csv o .tsv');
}

async function procesarArchivos(lista, estadoActivo){
  const salida = [];
  for (let i = 0; i < lista.length; i++){
    const archivo = lista[i];
    const item = {archivo: archivo.name, ok:false, errores:[], avisos:[], entidades:[]};
    try {
      const libro = await leerArchivoComoLibro(archivo);
      const esMatriz = libro.hojas.length === 1 && !hojaPorNombre(libro, ['entidad', 'cuentas', 'ppe', 'patrimonio']);
      if (esMatriz){
        const r = entidadesDesdeMatriz(libro, archivo.name);
        item.errores = r.errores || [];
        item.avisos = r.avisos || [];
        let copiadas = false;
        if (r.entidades && r.entidades.length){
          r.entidades.forEach(function(e){
            const ent = completarEntidad(e, estadoActivo);
            if (ent.indicesCopiados) copiadas = true;
            item.entidades.push(ent);
          });
        }
        if (copiadas) item.avisos.push('El archivo no incluye INPC; se conservó la serie oficial de la entidad activa.');
        item.ok = item.entidades.length > 0 && item.errores.length === 0;
        item.tipo = 'matriz';
      } else {
        const r = entidadDesdeLibro(libro, archivo.name);
        item.errores = r.errores || [];
        item.avisos = r.avisos || [];
        if (r.estado){
          const ent = completarEntidad(r.estado, estadoActivo);
          if (ent.indicesCopiados){
            item.avisos = item.avisos.filter(function(a){ return !/INPC/i.test(a); });
            item.avisos.push('El archivo no incluye la hoja de INPC; se conservó la serie oficial de la entidad activa.');
          }
          item.entidades.push(ent);
        }
        item.ok = item.entidades.length > 0 && item.errores.length === 0;
        item.tipo = 'entidad';
      }
    } catch (e){
      item.errores.push(e && e.message ? e.message : String(e));
    }
    salida.push(item);
  }
  return salida;
}

function esSerieDemostracion(estado){
  return !!(estado && estado.empresa && /demostraci/i.test(estado.empresa.indiceFuente || ''));
}

function completarEntidad(estado, activo){
  const e = normalizarEstado(estado);
  if ((!e.indices || !e.indices.length) && activo && activo.indices && activo.indices.length &&
      !esSerieDemostracion(activo)){
    e.indices = activo.indices.map(function(x){ return {p:x.p, v:x.v}; });
    e.indicesCopiados = true;
  }
  return e;
}
