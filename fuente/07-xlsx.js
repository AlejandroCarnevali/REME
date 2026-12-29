/* ================================================================== XLSX LECTURA
   Lector propio de libros XLSX (ZIP + inflado + XML) y de texto delimitado.
   Sin librerías externas. Funciona en el navegador y en Node.
   ========================================================================== */

function u16(b, o){ return b[o] | (b[o + 1] << 8); }
function u32(b, o){ return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

function numero(v){
  if (v === null || v === undefined || v === '') return NaN;
  if (typeof v === 'number') return v;
  return parsearNumero(v);
}

const MES_ABREV = {
  enero:1, ene:1, febrero:2, feb:2, marzo:3, mar:3, abril:4, abr:4,
  mayo:5, may:5, junio:6, jun:6, julio:7, jul:7, agosto:8, ago:8,
  septiembre:9, setiembre:9, sep:9, sept:9, octubre:10, oct:10,
  noviembre:11, nov:11, diciembre:12, dic:12
};

function periodoDeTexto(t){
  const s = String(t === null || t === undefined ? '' : t).trim().toLowerCase();
  const arm = function(y, m){
    const mm = Number(m), yy = Number(y);
    if (!(mm >= 1 && mm <= 12) || !(yy >= 1900 && yy <= 2200)) return '';
    return yy + '-' + String(mm).padStart(2, '0');
  };
  let m = /^(\d{4})[-/.](\d{1,2})$/.exec(s);
  if (m) return arm(m[1], m[2]);
  m = /^(\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return arm(m[2], m[1]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return arm(m[3], m[2]);
  m = /^([a-záéíóúñ]{3,10})[\s.\-/]+(\d{2,4})$/.exec(s);
  if (m && MES_ABREV[m[1]]){ let y = Number(m[2]); if (y < 100) y += y > 50 ? 1900 : 2000; return arm(y, MES_ABREV[m[1]]); }
  m = /^(\d{4})[\s.\-/]+([a-záéíóúñ]{3,10})$/.exec(s);
  if (m && MES_ABREV[m[2]]) return arm(m[1], MES_ABREV[m[2]]);
  return '';
}

function decodificarUTF8(bytes){
  if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return decodeURIComponent(escape(s));
}

function desescaparXML(s){
  return String(s === null || s === undefined ? '' : s)
    .replace(/&#x([0-9a-f]+);/gi, function(_, h){ return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function(_, n){ return String.fromCharCode(Number(n)); })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

async function desinflar(datos){
  if (typeof DecompressionStream === 'undefined'){
    throw new Error('Este navegador no puede descomprimir archivos XLSX. Use Chrome o Edge actualizado, o cargue un CSV.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const flujo = new Blob([datos]).stream().pipeThrough(ds);
  const buf = await new Response(flujo).arrayBuffer();
  return new Uint8Array(buf);
}

async function leerZIP(bytes){
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 70000; i--){
    if (u32(bytes, i) === 0x06054b50){ eocd = i; break; }
  }
  if (eocd < 0) throw new Error('El archivo no es un XLSX válido (no se encontró el índice del ZIP).');
  const total = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  const salida = {};
  for (let i = 0; i < total; i++){
    if (u32(bytes, p) !== 0x02014b50) break;
    const metodo = u16(bytes, p + 10);
    const comp = u32(bytes, p + 20);
    const nameLen = u16(bytes, p + 28);
    const extra = u16(bytes, p + 30);
    const comment = u16(bytes, p + 32);
    const localOff = u32(bytes, p + 42);
    const nombre = decodificarUTF8(bytes.slice(p + 46, p + 46 + nameLen));
    if (u32(bytes, localOff) !== 0x04034b50) throw new Error('ZIP dañado en ' + nombre);
    const lname = u16(bytes, localOff + 26);
    const lextra = u16(bytes, localOff + 28);
    const inicio = localOff + 30 + lname + lextra;
    const crudo = bytes.slice(inicio, inicio + comp);
    salida[nombre] = {metodo:metodo, datos:crudo};
    p += 46 + nameLen + extra + comment;
  }
  return salida;
}

async function textoDeEntrada(entrada){
  if (entrada.metodo === 0) return decodificarUTF8(entrada.datos);
  if (entrada.metodo === 8) return decodificarUTF8(await desinflar(entrada.datos));
  throw new Error('Compresión ZIP no soportada (' + entrada.metodo + ')');
}

function indiceColumna(ref){
  const m = /^([A-Z]+)/.exec(String(ref || ''));
  if (!m) return -1;
  let n = 0;
  for (let i = 0; i < m[1].length; i++) n = n * 26 + (m[1].charCodeAt(i) - 64);
  return n - 1;
}

function leerSharedStrings(xml){
  const out = [];
  if (!xml) return out;
  const re = /<si[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = re.exec(xml))){
    let s = '';
    const rt = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let t;
    while ((t = rt.exec(m[1]))) s += desescaparXML(t[1]);
    out.push(s);
  }
  return out;
}

function leerHoja(xml, shared){
  const filas = [];
  const formulas = {};
  const rowNums = [];
  const reFila = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let mf;
  while ((mf = reFila.exec(xml))){
    const fila = [];
    const reCelda = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let mc;
    while ((mc = reCelda.exec(mf[1]))){
      const attrs = mc[1] || '';
      const cuerpo = mc[2] || '';
      const ref = /r\s*=\s*"([A-Z]+\d+)"/.exec(attrs);
      const tipo = /t\s*=\s*"([^"]+)"/.exec(attrs);
      const col = ref ? indiceColumna(ref[1]) : fila.length;
      const fm = /<f\b[^>]*>([\s\S]*?)<\/f>/.exec(cuerpo);
      if (ref && fm) formulas[ref[1]] = desescaparXML(fm[1]);
      let valor = null;
      const v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(cuerpo);
      if (tipo && tipo[1] === 's'){
        valor = v ? (shared[Number(v[1])] !== undefined ? shared[Number(v[1])] : '') : '';
      } else if (tipo && tipo[1] === 'inlineStr'){
        let s = '';
        const rt = /<t[^>]*>([\s\S]*?)<\/t>/g;
        let t;
        while ((t = rt.exec(cuerpo))) s += desescaparXML(t[1]);
        valor = s;
      } else if (tipo && tipo[1] === 'str'){
        valor = v ? desescaparXML(v[1]) : '';
      } else if (tipo && tipo[1] === 'b'){
        valor = v ? (v[1] === '1') : false;
      } else if (tipo && tipo[1] === 'e'){
        valor = v ? desescaparXML(v[1]) : '';
      } else {
        valor = v ? Number(v[1]) : null;
        if (v && !isFinite(valor)) valor = desescaparXML(v[1]);
      }
      if (col >= 0) fila[col] = valor;
    }
    const mr = /<row\b[^>]*\br\s*=\s*"(\d+)"/.exec(mf[0]);
    rowNums.push(mr ? Number(mr[1]) : filas.length + 1);
    filas.push(fila);
  }
  return {filas: filas, formulas: formulas, rowNums: rowNums};
}

function serialAFecha(n){
  if (!(n > 0)) return '';
  const ms = Math.round((n - 25569) * 86400 * 1000);
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '';
  const p = function(x){ return String(x).padStart(2, '0'); };
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
}

async function leerXLSX(bytes){
  const zip = await leerZIP(bytes);
  const wb = zip['xl/workbook.xml'] ? await textoDeEntrada(zip['xl/workbook.xml']) : '';
  const rels = zip['xl/_rels/workbook.xml.rels'] ? await textoDeEntrada(zip['xl/_rels/workbook.xml.rels']) : '';
  const shared = zip['xl/sharedStrings.xml'] ? leerSharedStrings(await textoDeEntrada(zip['xl/sharedStrings.xml'])) : [];

  const destinos = {};
  const reRel = /<Relationship\b[^>]*>/g;
  let mr;
  while ((mr = reRel.exec(rels))){
    const id = /Id\s*=\s*"([^"]+)"/.exec(mr[0]);
    const target = /Target\s*=\s*"([^"]+)"/.exec(mr[0]);
    if (id && target){
      let t = target[1];
      if (t.charAt(0) === '/') t = t.slice(1);
      else t = 'xl/' + t;
      destinos[id[1]] = t.replace(/\/\.\//g, '/');
    }
  }

  const hojas = [];
  const reHoja = /<sheet\b[^>]*>/g;
  let mh;
  let i = 0;
  while ((mh = reHoja.exec(wb))){
    const nombre = /name\s*=\s*"([^"]*)"/.exec(mh[0]);
    const rid = /r:id\s*=\s*"([^"]+)"/.exec(mh[0]) || /relationshipId\s*=\s*"([^"]+)"/.exec(mh[0]);
    i++;
    let ruta = rid ? destinos[rid[1]] : null;
    if (!ruta || !zip[ruta]) ruta = 'xl/worksheets/sheet' + i + '.xml';
    if (!zip[ruta]) continue;
    const xml = await textoDeEntrada(zip[ruta]);
    const hoja = leerHoja(xml, shared);
    hojas.push({nombre: desescaparXML(nombre ? nombre[1] : 'Hoja' + i), filas: hoja.filas, formulas: hoja.formulas, rowNums: hoja.rowNums});
  }
  if (!hojas.length) throw new Error('El libro no tiene hojas legibles.');
  return {hojas: hojas};
}

/* ------------------------------------------------------------ texto delimitado */

function detectarDelim(txt){
  const lineas = txt.split(/\r?\n/).slice(0, 5).join('\n');
  const c = { ';':0, ',':0, '\t':0, '|':0 };
  for (let i = 0; i < lineas.length; i++) if (c[lineas[i]] !== undefined) c[lineas[i]]++;
  let mejor = ';', max = -1;
  Object.keys(c).forEach(function(d){ if (c[d] > max){ max = c[d]; mejor = d; } });
  return mejor;
}

function partirLinea(linea, delim){
  const out = [];
  let actual = '', entre = false;
  for (let i = 0; i < linea.length; i++){
    const ch = linea[i];
    if (ch === '"'){
      if (entre && linea[i + 1] === '"'){ actual += '"'; i++; }
      else entre = !entre;
    } else if (ch === delim && !entre){ out.push(actual); actual = ''; }
    else actual += ch;
  }
  out.push(actual);
  return out;
}

function leerDelimitado(txt){
  const crudo = String(txt || '').replace(/^\uFEFF/, '');
  const delim = detectarDelim(crudo);
  const filas = crudo.split(/\r?\n/).filter(function(l){ return l.trim() !== ''; })
    .map(function(l){ return partirLinea(l, delim).map(function(c){ return c.trim(); }); });
  if (!filas.length) throw new Error('El archivo de texto está vacío.');
  return {hojas:[{nombre:'Datos', filas:filas}]};
}
