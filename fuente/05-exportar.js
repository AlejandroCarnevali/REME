/* ============================================================== EXPORTACIÓN
   Generador de XLSX propio (ZIP almacenado + XML de SpreadsheetML).
   No usa librerías externas ni conexión.
   ========================================================================== */

const CRC_TABLA = (function(){
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++){
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(u8){
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLA[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function utf8(s){
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
  const out = [];
  for (let i = 0; i < s.length; i++){
    let c = s.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800){ out.push(0xC0 | (c >> 6), 0x80 | (c & 63)); }
    else { out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
  }
  return new Uint8Array(out);
}

function crearZip(archivos){
  const trozos = [];
  const central = [];
  let offset = 0;
  for (let i = 0; i < archivos.length; i++){
    const nombre = utf8(archivos[i].nombre);
    const datos = archivos[i].datos;
    const crc = crc32(datos);

    const lh = new Uint8Array(30 + nombre.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, 0, true);
    dv.setUint16(12, 0x21, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, datos.length, true);
    dv.setUint32(22, datos.length, true);
    dv.setUint16(26, nombre.length, true);
    dv.setUint16(28, 0, true);
    lh.set(nombre, 30);
    trozos.push(lh, datos);

    const ch = new Uint8Array(46 + nombre.length);
    const dv2 = new DataView(ch.buffer);
    dv2.setUint32(0, 0x02014b50, true);
    dv2.setUint16(4, 20, true);
    dv2.setUint16(6, 20, true);
    dv2.setUint16(8, 0, true);
    dv2.setUint16(10, 0, true);
    dv2.setUint16(12, 0, true);
    dv2.setUint16(14, 0x21, true);
    dv2.setUint32(16, crc, true);
    dv2.setUint32(20, datos.length, true);
    dv2.setUint32(24, datos.length, true);
    dv2.setUint16(28, nombre.length, true);
    dv2.setUint16(30, 0, true);
    dv2.setUint16(32, 0, true);
    dv2.setUint16(34, 0, true);
    dv2.setUint16(36, 0, true);
    dv2.setUint32(38, 0, true);
    dv2.setUint32(42, offset, true);
    ch.set(nombre, 46);
    central.push(ch);

    offset += lh.length + datos.length;
  }
  let tamCentral = 0;
  for (let i = 0; i < central.length; i++) tamCentral += central[i].length;

  const fin = new Uint8Array(22);
  const dvf = new DataView(fin.buffer);
  dvf.setUint32(0, 0x06054b50, true);
  dvf.setUint16(4, 0, true);
  dvf.setUint16(6, 0, true);
  dvf.setUint16(8, central.length, true);
  dvf.setUint16(10, central.length, true);
  dvf.setUint32(12, tamCentral, true);
  dvf.setUint32(16, offset, true);
  dvf.setUint16(20, 0, true);

  const partes = trozos.concat(central).concat([fin]);
  let total = 0;
  for (let i = 0; i < partes.length; i++) total += partes[i].length;
  const salida = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < partes.length; i++){ salida.set(partes[i], pos); pos += partes[i].length; }
  return salida;
}

function xmlTexto(s){
  return String(s === null || s === undefined ? '' : s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colLetra(i){
  let s = '';
  let n = i + 1;
  while (n > 0){
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function hojaXML(filas, anchos, combinadas){
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
  if (anchos && anchos.length){
    x += '<cols>';
    for (let i = 0; i < anchos.length; i++){
      x += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + anchos[i] + '" customWidth="1"/>';
    }
    x += '</cols>';
  }
  x += '<sheetData>';
  for (let r = 0; r < filas.length; r++){
    const fila = filas[r];
    if (!fila) continue;
    x += '<row r="' + (r + 1) + '">';
    for (let c = 0; c < fila.length; c++){
      const cel = fila[c];
      if (cel === null || cel === undefined || cel === '') continue;
      const ref = colLetra(c) + (r + 1);
      if (typeof cel === 'number'){
        x += '<c r="' + ref + '" s="2"><v>' + (isFinite(cel) ? cel : 0) + '</v></c>';
      } else if (typeof cel === 'object' && cel !== null && cel.f){
        x += '<c r="' + ref + '" s="' + (cel.s === undefined ? 2 : cel.s) + '"><f>' + xmlTexto(cel.f) + '</f>';
        if (cel.v !== undefined && cel.v !== null) x += '<v>' + (isFinite(cel.v) ? cel.v : 0) + '</v>';
        x += '</c>';
      } else if (typeof cel === 'object' && cel !== null){
        if (cel.t === 'n') x += '<c r="' + ref + '" s="' + (cel.s === undefined ? 2 : cel.s) + '"><v>' + (isFinite(cel.v) ? cel.v : 0) + '</v></c>';
        else x += '<c r="' + ref + '" s="' + (cel.s === undefined ? 0 : cel.s) + '" t="inlineStr"><is><t xml:space="preserve">' + xmlTexto(cel.v) + '</t></is></c>';
      } else {
        x += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xmlTexto(cel) + '</t></is></c>';
      }
    }
    x += '</row>';
  }
  x += '</sheetData>';
  if (combinadas && combinadas.length){
    x += '<mergeCells count="' + combinadas.length + '">' +
      combinadas.map(function(ref){ return '<mergeCell ref="' + ref + '"/>'; }).join('') + '</mergeCells>';
  }
  x += '</worksheet>';
  return x;
}

const ESTILOS_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<numFmts count="5">' +
  '<numFmt numFmtId="164" formatCode="#,##0.00"/>' +
  '<numFmt numFmtId="165" formatCode="0.00%"/>' +
  '<numFmt numFmtId="166" formatCode="0.0000"/>' +
  '<numFmt numFmtId="167" formatCode="#,##0.00;(#,##0.00);&quot;-&quot;"/>' +
  '<numFmt numFmtId="168" formatCode="0.000000"/>' +
  '</numFmts>' +
  '<fonts count="7">' +
  '<font><sz val="11"/><name val="Calibri"/><color rgb="FF0F252B"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF0F252B"/></font>' +
  '<font><b/><sz val="14"/><name val="Calibri"/><color rgb="FF0B5F5A"/></font>' +
  '<font><i/><sz val="10"/><name val="Calibri"/><color rgb="FF6B838B"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>' +
  '<font><b/><sz val="14"/><name val="Calibri"/><color rgb="FF1F4E79"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF1F4E79"/></font>' +
  '</fonts>' +
  '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF5F5"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="15">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' +
  '<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="168" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="4" fillId="3" borderId="0" xfId="0" applyFill="1" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="167" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '<dxfs count="0"/>' +
  '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
  '</styleSheet>';
function crearXLSX(hojas){
  const nombres = [];
  hojas.forEach(function(h, i){
    let n = String(h.nombre || ('Hoja' + (i + 1))).replace(/[\\\/\?\*\[\]:]/g, '-').slice(0, 31);
    let base = n, k = 2;
    while (nombres.indexOf(n) >= 0){ n = base.slice(0, 28) + ' ' + k; k++; }
    nombres.push(n);
  });

  const archivos = [];
  archivos.push({nombre:'[Content_Types].xml', datos: utf8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    hojas.map(function(h, i){
      return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }).join('') +
    '</Types>')});

  archivos.push({nombre:'_rels/.rels', datos: utf8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>')});

  archivos.push({nombre:'xl/workbook.xml', datos: utf8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' + nombres.map(function(n, i){
      return '<sheet name="' + xmlTexto(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
    }).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>')});

  archivos.push({nombre:'xl/_rels/workbook.xml.rels', datos: utf8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    hojas.map(function(h, i){
      return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
    }).join('') +
    '<Relationship Id="rId' + (hojas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>')});

  archivos.push({nombre:'xl/styles.xml', datos: utf8(ESTILOS_XML)});

  hojas.forEach(function(h, i){
    archivos.push({nombre:'xl/worksheets/sheet' + (i + 1) + '.xml', datos: utf8(hojaXML(h.filas, h.anchos, h.combinadas))});
  });

  return crearZip(archivos);
}

/* ------------------------------------------------------- libro del sistema */

function libroXLSX(estado, m){
  const anios = m.anios;
  const act = anios[anios.length - 1];
  const comp = anios.length > 1 ? anios[anios.length - 2] : null;
  const e = estado.empresa;
  const hojas = [];
  const T = function(v, s){ return {v:v, s:s === undefined ? 0 : s}; };
  const B = function(v){ return {v:v, s:1}; };
  const N = function(v){ return {v:red(v), t:'n', s:2}; };
  const NB = function(v){ return {v:red(v), t:'n', s:3}; };

  // 1. Resumen
  const r = m.resumen;
  hojas.push({nombre:'Resumen', anchos:[46, 22, 22, 22], filas:[
    [T('REME — AJUSTE POR INFLACIÓN · SECCIÓN 31 NIIF PARA LAS PYMES', 4)],
    [T(e.nombre || 'Entidad')],
    [T('RIF: ' + (e.rif || '—'))],
    [T('Estado de situación financiera al ' + fechaLarga(m.cierre))],
    [T('Cifras expresadas en ' + (e.moneda || 'Bs.') + ' de ' + fechaCorta(m.cierre))],
    [],
    [B('Indicador'), B('Histórico'), B('Reexpresado'), B('Ajuste')],
    [T('Total activo'), N(r.totalActivoHist), N(r.totalActivoAjust), N(r.ajusteActivo)],
    [T('Total pasivo'), N(r.totalPasivoHist), N(r.totalPasivoAjust), N(r.ajustePasivo)],
    [T('Total patrimonio'), N(r.totalPatrimonioHist), N(r.totalPatrimonioAjust), N(r.ajustePatrimonio)],
    [B('Total pasivo y patrimonio'), NB(r.totalPasivoAjust + r.totalPatrimonioAjust), NB(r.totalActivoAjust), NB(r.ecuacion)],
    [],
    [T('Resultado del ejercicio'), N(r.resultadoHist), N(r.resultadoAjust), N(r.resultadoAjust - r.resultadoHist)],
    [T('Resultado Monetario del Ejercicio (REME)'), N(0), N(r.reme), N(r.reme)],
    [T('REME acumulado de los ejercicios presentados'), N(0), N(r.remeAcumulado), N(r.remeAcumulado)],
    [],
    [B('Parámetros')],
    [T('Índice de precios'), T(e.indiceNombre || 'INPC')],
    [T('Nivel del índice al cierre'), N(m.indiceCierre)],
    [T('Inflación del ejercicio'), T(pct(r.inflacionEjercicio))],
    [T('Inflación acumulada del período'), T(pct(r.inflacionAcumulada))],
    [T('Método del REME'), T(m.metodoREME === 'SALDO' ? 'Saldo patrimonial' : 'Posición monetaria')],
    [T('Ecuación patrimonial (activo − pasivo − patrimonio)'), N(r.ecuacion)],
    [T('Errores / advertencias'), T(r.errores + ' / ' + r.advertencias)]
  ]});

  // 2. Factores
  const filasF = [
    [T('FACTORES DE REEXPRESIÓN', 4)],
    [T('Factor de cierre a origen = INPC presentación ÷ INPC origen · Factor de cierre a promedio = INPC presentación ÷ INPC promedio del ejercicio')],
    [],
    [B('Ejercicio'), B('Índice de cierre'), B('Índice promedio'), B('Cierre/promedio del año'), B('Interanual'), B('Factor acumulado de resultados'), B('Inflación del año')]
  ];
  anios.forEach(function(y){
    filasF.push([T(String(y)), N(indiceDe(m.mapa, finDeAnio(y))), N(promedioDeAnio(m.mapa, y)),
      N(m.factores.propio[y]), N(m.factores.int[y]), N(m.factores.prom[y]), T(pct(m.factores.infl[y]))]);
  });
  filasF.push([]);
  filasF.push([B('Cuenta'), B('Clasificación'), B('Método'), B('Origen')].concat(anios.map(function(y){ return B('Factor ' + y); })));
  estado.cuentas.forEach(function(c){
    const esESF = SECCIONES.some(function(s){ return s.id === c.seccion; });
    if (!esESF && !c.rol) return;
    const fila = [T(c.codigo + ' · ' + c.nombre),
      T(c.rol ? 'Resultado' : (c.naturaleza === 'MONETARIA' ? 'Monetaria' : 'No monetaria')),
      T(c.metodo === 'SIN_AJUSTE' ? 'Sin ajuste' : c.metodo === 'ORIGEN' ? 'Cierre/origen' : 'Cierre/promedio'),
      T(c.origen || '')];
    anios.forEach(function(y){
      let f = null;
      if (esESF && m.valores[y][c.id]) f = m.valores[y][c.id].factor;
      else {
        const l = m.er.porAnio[y].lineas.filter(function(x){ return x.cuenta.id === c.id; })[0];
        if (l) f = l.factor;
      }
      fila.push(f === null || f === undefined ? T('—') : N(f));
    });
    filasF.push(fila);
  });
  hojas.push({nombre:'Factores', anchos:[44, 20, 18, 12, 12, 12, 12, 12, 14, 14], filas:filasF});

  // 3. ESF
  const esfAct = m.esf.porAnio[act];
  const esfComp = comp ? m.esf.porAnio[comp] : null;
  const filasE = [
    [T('ESTADO DE SITUACIÓN FINANCIERA', 4)],
    [T((e.nombre || '') + ' — al ' + fechaLarga(m.cierre))],
    [T('Cifras en ' + (e.moneda || 'Bs.') + ' de ' + fechaCorta(m.cierre))],
    [],
    [B('Cuenta'), B('Histórico ' + act), B('Factor'), B('Ajuste'), B('Reexpresado ' + act)].concat(comp ? [B('Reexpresado ' + comp)] : [])
  ];
  esfAct.secciones.forEach(function(s){
    filasE.push([B(s.titulo.toUpperCase())]);
    s.lineas.forEach(function(l){
      let lc = null;
      if (esfComp){
        esfComp.secciones.forEach(function(sc){ sc.lineas.forEach(function(x){ if (x.cuenta.id === l.cuenta.id) lc = x; }); });
      }
      const fila = [T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.hist),
        l.factor === null || l.factor === undefined ? T('—') : N(l.factor), N(l.ajust - l.hist), N(l.ajust)];
      if (comp) fila.push(lc ? N(lc.ajust) : T('—'));
      filasE.push(fila);
    });
    const ft = [B('Total ' + s.titulo.toLowerCase()), NB(s.total.hist), T(''), NB(s.total.ajust - s.total.hist), NB(s.total.ajust)];
    if (comp){
      const sc = esfComp.secciones.filter(function(x){ return x.id === s.id; })[0];
      ft.push(NB(sc ? sc.total.ajust : 0));
    }
    filasE.push(ft);
  });
  filasE.push([B('TOTAL ACTIVO'), NB(esfAct.totalActivoHist), T(''), NB(esfAct.totalActivoAjust - esfAct.totalActivoHist), NB(esfAct.totalActivoAjust)].concat(comp ? [NB(esfComp.totalActivoAjust)] : []));
  filasE.push([B('TOTAL PASIVO Y PATRIMONIO'), NB(esfAct.totalPPHist), T(''), NB(esfAct.totalPPAjust - esfAct.totalPPHist), NB(esfAct.totalPPAjust)].concat(comp ? [NB(esfComp.totalPPAjust)] : []));
  filasE.push([B('Ecuación patrimonial'), N(esfAct.ecuacionHist), T(''), T(''), N(esfAct.ecuacionAjust)].concat(comp ? [N(esfComp.ecuacionAjust)] : []));
  hojas.push({nombre:'ESF', anchos:[56, 18, 12, 16, 18, 18], filas:filasE});

  // 4. ER
  const er = m.er.porAnio[act];
  const erC = comp ? m.er.porAnio[comp] : null;
  const filasR = [
    [T('ESTADO DE RESULTADOS', 4)],
    [T((e.nombre || '') + ' — del ' + fechaLarga(inicioDeAnio(act)) + ' al ' + fechaLarga(m.cierre))],
    [],
    [B('Concepto'), B('Histórico ' + act), B('Factor'), B('Ajuste'), B('Reexpresado ' + act)].concat(comp ? [B('Reexpresado ' + comp)] : [])
  ];
  function bloqueR(rol, titulo){
    const ls = er.lineas.filter(function(l){ return l.rol === rol; });
    if (!ls.length) return;
    if (titulo) filasR.push([B(titulo)]);
    ls.forEach(function(l){
      let lc = null;
      if (erC) lc = erC.lineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
      const fila = [T(l.cuenta.codigo + ' · ' + l.cuenta.nombre), N(l.signo * l.hist),
        l.factor === null || l.factor === undefined ? T('—') : N(l.factor),
        N(l.signo * (l.ajust - l.hist)), N(l.signo * l.ajust)];
      if (comp) fila.push(lc ? N(lc.signo * lc.ajust) : T('—'));
      filasR.push(fila);
    });
  }
  function subR(txt, hh, aa, cc){
    const f = [B(txt), NB(hh), T(''), NB(aa - hh), NB(aa)];
    if (comp) f.push(NB(cc || 0));
    filasR.push(f);
  }
  bloqueR('INGRESO');
  bloqueR('COSTO', 'Costo de ventas');
  subR('UTILIDAD (PÉRDIDA) BRUTA', er.hist.bruto, er.ajust.bruto, erC ? erC.ajust.bruto : 0);
  bloqueR('GASTO', 'Gastos operativos');
  subR('UTILIDAD (PÉRDIDA) EN OPERACIONES', er.hist.operacional, er.ajust.operacional, erC ? erC.ajust.operacional : 0);
  bloqueR('FINANCIERO', '(Costo) beneficio integral de financiamiento');
  const fReme = [T('Resultado Monetario del Ejercicio (REME)'), T('—'), T('—'), N(er.reme), NB(er.reme)];
  if (comp) fReme.push(N(erC.reme));
  filasR.push(fReme);
  bloqueR('OTRO_INGRESO', 'Otros ingresos y egresos');
  bloqueR('OTRO_EGRESO');
  subR('UTILIDAD (PÉRDIDA) ANTES DEL I.S.L.R', er.hist.antesISLR, er.ajust.antesISLR, erC ? erC.ajust.antesISLR : 0);
  bloqueR('ISLR');
  subR('UTILIDAD (PÉRDIDA) NETA DEL EJERCICIO', er.hist.neto, er.ajust.neto, erC ? erC.ajust.neto : 0);
  bloqueR('RESERVA');
  subR('RESULTADO DEL EJERCICIO', er.hist.ejercicio, er.ajust.ejercicio, erC ? erC.ajust.ejercicio : 0);
  hojas.push({nombre:'ER', anchos:[56, 18, 12, 16, 18, 18], filas:filasR});

  // 4b. EFE
  const efeA = m.efe.porAnio[act].ajust;
  const efeP = comp ? m.efe.porAnio[comp].ajust : null;
  const efeH = m.efe.porAnio[act].hist;
  const efeHp = comp ? m.efe.porAnio[comp].hist : null;
  const filasF2 = [
    [T('ESTADO DE FLUJOS DE EFECTIVO', 4)],
    [T((e.nombre || '') + ' — del ' + fechaLarga(inicioDeAnio(act)) + ' al ' + fechaLarga(m.cierre))],
    [T('Método indirecto. Cifras en ' + (e.moneda || 'Bs.') + ' de ' + fechaCorta(m.cierre))],
    [],
    [B('Concepto'), B('Reexpresado ' + act), B('Reexpresado ' + (comp || '—')),
      B('Histórico ' + act), B('Histórico ' + (comp || '—'))]
  ];
  const fe = function(txt, a, p, hh, estilo, hp){
    filasF2.push([estilo === 'b' ? B(txt) : T(txt), N(a), N(p || 0), N(hh || 0), N(hp || 0)]);
  };
  filasF2.push([B('ACTIVIDADES DE OPERACIÓN')]);
  fe('Utilidad neta del ejercicio', efeA.utilidadNeta, efeP ? efeP.utilidadNeta : 0, efeH.utilidadNeta,
    undefined, efeHp ? efeHp.utilidadNeta : 0);
  fe('Depreciación', efeA.depreciacion, efeP ? efeP.depreciacion : 0, efeH.depreciacion,
    undefined, efeHp ? efeHp.depreciacion : 0);
  fe('Apartado para reserva legal', efeA.reserva, efeP ? efeP.reserva : 0, efeH.reserva,
    undefined, efeHp ? efeHp.reserva : 0);
  efeA.operacionActivos.forEach(function(l){
    const lp = efeP ? efeP.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = efeH.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = efeHp ? efeHp.operacionActivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    fe('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, lh ? lh.monto : 0,
      undefined, lhp ? lhp.monto : 0);
  });
  efeA.operacionPasivos.forEach(function(l){
    const lp = efeP ? efeP.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = efeH.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = efeHp ? efeHp.operacionPasivos.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    fe('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, lh ? lh.monto : 0,
      undefined, lhp ? lhp.monto : 0);
  });
  fe('Efectivo neto de actividades de operación', efeA.operacion, efeP ? efeP.operacion : 0, efeH.operacion,
    'b', efeHp ? efeHp.operacion : 0);
  filasF2.push([B('ACTIVIDADES DE INVERSIÓN')]);
  fe('Aumento de propiedad, planta y equipo', -efeA.adquisiciones, efeP ? -efeP.adquisiciones : 0, -efeH.adquisiciones,
    undefined, efeHp ? -efeHp.adquisiciones : 0);
  efeA.inversionLineas.forEach(function(l){
    const lp = efeP ? efeP.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = efeH.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = efeHp ? efeHp.inversionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    fe('Aumento o disminución ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, lh ? lh.monto : 0,
      undefined, lhp ? lhp.monto : 0);
  });
  fe('Efectivo neto de actividades de inversión', efeA.inversion, efeP ? efeP.inversion : 0, efeH.inversion,
    'b', efeHp ? efeHp.inversion : 0);
  filasF2.push([B('ACTIVIDADES DE FINANCIACIÓN')]);
  efeA.financiacionLineas.forEach(function(l){
    const lp = efeP ? efeP.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    const lh = efeH.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0];
    const lhp = efeHp ? efeHp.financiacionLineas.filter(function(x){ return x.cuenta.id === l.cuenta.id; })[0] : null;
    fe('Aumento (disminución) ' + l.cuenta.nombre, l.monto, lp ? lp.monto : 0, lh ? lh.monto : 0,
      undefined, lhp ? lhp.monto : 0);
  });
  if (efeA.capital) fe('Aportes de capital', efeA.capital, efeP ? efeP.capital : 0, efeH.capital,
    undefined, efeHp ? efeHp.capital : 0);
  if (efeA.dividendos) fe('Dividendos pagados', -efeA.dividendos, efeP ? -efeP.dividendos : 0, -efeH.dividendos,
    undefined, efeHp ? -efeHp.dividendos : 0);
  if (efeA.conciliacion) fe('Otras variaciones del patrimonio', efeA.conciliacion, efeP ? efeP.conciliacion : 0,
    efeH.conciliacion, undefined, efeHp ? efeHp.conciliacion : 0);
  fe('Efectivo neto de actividades de financiación', efeA.financiacion, efeP ? efeP.financiacion : 0, efeH.financiacion,
    'b', efeHp ? efeHp.financiacion : 0);
  fe('AUMENTO (DISMINUCIÓN) NETO DEL EFECTIVO', efeA.cambioNeto, efeP ? efeP.cambioNeto : 0, efeH.cambioNeto,
    'b', efeHp ? efeHp.cambioNeto : 0);
  fe('Efectivo al inicio del año', efeA.saldoInicial, efeP ? efeP.saldoInicial : 0, efeH.saldoInicial,
    undefined, efeHp ? efeHp.saldoInicial : 0);
  fe('Efectivo al final del año', efeA.saldoFinal, efeP ? efeP.saldoFinal : 0, efeH.saldoFinal,
    'b', efeHp ? efeHp.saldoFinal : 0);
  filasF2.push([]);
  filasF2.push([B('Control de cuadre (calculado − efectivo real)'), N(efeA.diferencia),
    N(efeP ? efeP.diferencia : 0), N(efeH.diferencia), N(efeHp ? efeHp.diferencia : 0)]);
  hojas.push({nombre:'EFE', anchos:[58, 18, 18, 18, 18], filas:filasF2});

  // 5. EMP
  const filasM = [
    [T('ESTADO DE MOVIMIENTOS DEL PATRIMONIO — HISTÓRICO Y REEXPRESADO', 4)],
    [T((e.nombre || '') + ' — ejercicios ' + (comp || '—') + ' y ' + act)],
    []
  ];
  const ponerEmp = function(emp, titulo){
    if (!emp) return;
    filasM.push([B(titulo)]);
    filasM.push([B('Concepto'), B('Saldo al ' + emp.anterior), B('Aportes'), B('Apropiaciones'),
      B('Otras variaciones'), B('Resultado del ejercicio'), B('Saldo al ' + emp.anio)]);
    emp.filas.forEach(function(f2){
      filasM.push([f2.concepto === 'Total patrimonio' ? B(f2.concepto) : T(f2.concepto),
        N(f2.inicial), N(f2.aportes), N(f2.otros >= 0 ? f2.otros : 0), N(f2.otros < 0 ? f2.otros : 0),
        N(f2.resultado), f2.concepto === 'Total patrimonio' ? NB(f2.final) : N(f2.final)]);
    });
    filasM.push([]);
  };
  ponerEmp(m.esf.empHist && comp ? m.esf.empHist[comp] : null, 'HISTÓRICO ' + (comp || '—'));
  ponerEmp(m.esf.empHist ? m.esf.empHist[act] : null, 'HISTÓRICO ' + act);
  ponerEmp(m.esf.emp && comp ? m.esf.emp[comp] : null, 'REEXPRESADO ' + (comp || '—'));
  ponerEmp(m.esf.emp ? m.esf.emp[act] : null, 'REEXPRESADO ' + act);
  if (filasM.length > 3){
    hojas.push({nombre:'Patrimonio', anchos:[44, 20, 16, 18, 18, 20, 20], filas:filasM});
  }

  // 6. REME
  const filasRe = [
    [T('POSICIÓN MONETARIA NETA Y REME', 4)],
    [T('La posición monetaria neta es activo monetario menos pasivo monetario. El REME aplicado se obtiene por saldo patrimonial.')],
    [],
    [B('Ejercicio'), B('PMN inicial'), B('PMN final'), B('Movimiento neto'), B('Factor de apertura'), B('Factor promedio'), B('REME por saldo'), B('Estimación monetaria'), B('Diferencia')]
  ];
  anios.forEach(function(y){
    const x = m.reme.porAnio[y];
    filasRe.push([T(String(y)), N(x.nmpPrev), N(x.nmp), N(x.mov), N(x.fInt), N(x.fProm), NB(x.aplicado), N(x.analitico), N(x.diferencia)]);
  });
  hojas.push({nombre:'REME', anchos:[12, 18, 18, 18, 16, 16, 18, 18, 16], filas:filasRe});

  // 7. Plan
  const filasP = [
    [T('PLAN DE CUENTAS Y SALDOS HISTÓRICOS', 4)],
    [],
    [B('Código'), B('Cuenta'), B('Grupo'), B('Sección'), B('Naturaleza'), B('Método'), B('Origen')].concat(anios.map(function(y){ return B(String(y)); })).concat([B('Factor ' + act)])
  ];
  estado.cuentas.forEach(function(c){
    const fila = [T(c.codigo), T(c.nombre), T(c.grupo), T(c.seccion), T(c.naturaleza), T(c.metodo), T(c.origen || '')];
    anios.forEach(function(y){
      if (c.derivada){
        const v = m.valores[y][c.id];
        fila.push(v ? N(v.hist) : T('—'));
      } else fila.push(N(num(c.saldos[y])));
    });
    const vf = m.valores[act][c.id];
    fila.push(vf && vf.factor ? N(vf.factor) : T('—'));
    filasP.push(fila);
  });
  hojas.push({nombre:'Plan', anchos:[10, 46, 12, 10, 14, 16, 10, 14, 14, 14, 14, 12], filas:filasP});

  // 8. Alertas
  const filasA = [[T('ALERTAS Y CONTROLES', 4)], []];
  if (!m.alertas.length) filasA.push([T('Sin observaciones: los controles de la Sección 31 se cumplen.')]);
  m.alertas.forEach(function(a){
    filasA.push([T(a.nivel === 'err' ? 'Error' : a.nivel === 'warn' ? 'Advertencia' : 'Informativa'), B(a.titulo)]);
    filasA.push([T(''), T(a.detalle, 6)]);
    if (a.ref) filasA.push([T(''), T('Ir a: ' + a.ref)]);
    filasA.push([]);
  });
  hojas.push({nombre:'Alertas', anchos:[16, 110], filas:filasA});

  // 9. Notas
  const filasN = [[T('NOTAS A LOS ESTADOS FINANCIEROS', 4)], [T(e.nombre || '')], []];
  m.notas.forEach(function(n){
    filasN.push([B(n.titulo)]);
    n.parrafos.forEach(function(p){ filasN.push([T(''), T(p, 6)]); });
    filasN.push([]);
  });
  hojas.push({nombre:'Notas', anchos:[30, 110], filas:filasN});

  return crearXLSX(hojas);
}

function descargarBytes(nombre, bytes, tipo){
  const blob = new Blob([bytes], {type: tipo || 'application/octet-stream'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ try { URL.revokeObjectURL(url); a.remove(); } catch (e) {} }, 1500);
}
