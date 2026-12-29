/* ===================================================== INFORME EN WORD (.docx)
   Convierte el informe HTML (portada, estados, notas y firmas) en un DOCX real,
   sin librerías externas: WordprocessingML + ZIP almacenado con crearZip().
   ========================================================================== */

function _wXml(s){
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function _wRun(text, r){
  r = r || {};
  let pr = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>';
  if (r.bold) pr += '<w:b/>';
  if (r.italic) pr += '<w:i/>';
  pr += '<w:sz w:val="' + (r.sz || 21) + '"/><w:szCs w:val="' + (r.sz || 21) + '"/>';
  return '<w:r><w:rPr>' + pr + '</w:rPr><w:t xml:space="preserve">' + _wXml(text) + '</w:t></w:r>';
}

function _wRunsXml(runs, base){
  base = base || {};
  const limpios = [];
  runs.forEach(function(r){
    if (r.br) { limpios.push({ br:true }); return; }
    let t = String(r.t || '').replace(/\s+/g, ' ');
    if (!t) return;
    limpios.push({ t:t, bold: r.bold || base.bold, italic: r.italic || base.italic, sz: r.sz || base.sz || 21 });
  });
  // Recortar solo los extremos del párrafo, conservando el espacio entre runs.
  for (let i = 0; i < limpios.length; i++){
    if (!limpios[i].br){ limpios[i].t = limpios[i].t.replace(/^\s+/, ''); break; }
  }
  for (let i = limpios.length - 1; i >= 0; i--){
    if (!limpios[i].br){ limpios[i].t = limpios[i].t.replace(/\s+$/, ''); break; }
  }
  let out = '';
  limpios.forEach(function(r){
    if (!r.br && !r.t) return;
    if (r.br) { out += '<w:r><w:br/></w:r>'; return; }
    out += _wRun(r.t, r);
  });
  return out;
}

function _wInline(node, base, out){
  if (node.nodeType === 3){ out.push({ t:node.nodeValue, bold:base.bold, italic:base.italic, sz:base.sz }); return; }
  if (node.nodeType !== 1) return;
  const tag = node.tagName.toLowerCase();
  if (tag === 'br'){ out.push({ br:true }); return; }
  const b = { bold:base.bold, italic:base.italic, sz:base.sz };
  if (tag === 'b' || tag === 'strong') b.bold = true;
  if (tag === 'i' || tag === 'em') b.italic = true;
  for (let i = 0; i < node.childNodes.length; i++) _wInline(node.childNodes[i], b, out);
}

function _wPPr(o){
  o = o || {};
  let p = '';
  if (o.style) p += '<w:pStyle w:val="' + o.style + '"/>';
  if (o.keepNext) p += '<w:keepNext/>';
  if (o.before !== undefined || o.after !== undefined){
    p += '<w:spacing' + (o.before !== undefined ? ' w:before="' + o.before + '"' : '') +
      (o.after !== undefined ? ' w:after="' + o.after + '"' : '') + '/>';
  }
  if (o.ind) p += '<w:ind w:left="' + o.ind.left + '"' + (o.ind.hanging ? ' w:hanging="' + o.ind.hanging + '"' : '') + '/>';
  if (o.align) p += '<w:jc w:val="' + o.align + '"/>';
  return p ? '<w:pPr>' + p + '</w:pPr>' : '';
}

function _wPara(el, o){
  o = o || {};
  if (el.nodeType === 3){
    const t = String(el.nodeValue || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    return '<w:p>' + _wPPr(o) + _wRun(t, { sz:o.sz || 21, bold:o.bold || false, italic:o.italic || false }) + '</w:p>';
  }
  const base = o.base || { sz:o.sz || 21, bold:o.bold || false, italic:o.italic || false };
  const runs = [];
  for (let i = 0; i < el.childNodes.length; i++) _wInline(el.childNodes[i], base, runs);
  const content = _wRunsXml(runs, base);
  if (!content && !o.force) return '';
  return '<w:p>' + _wPPr(o) + content + '</w:p>';
}

function _wLine(o){
  o = o || {};
  const ppr = '<w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="808080"/></w:pBdr>' +
    '<w:spacing w:before="40" w:after="120"/></w:pPr>';
  return '<w:p>' + ppr + '<w:r><w:t></w:t></w:r></w:p>';
}

function _wTable(table){
  const trs = Array.prototype.slice.call(table.querySelectorAll('tr'));
  if (!trs.length) return '';
  let cols = 1;
  trs.forEach(function(tr){
    let n = 0;
    for (let i = 0; i < tr.children.length; i++){
      if (/^(TD|TH)$/.test(tr.children[i].tagName)) n += Number(tr.children[i].getAttribute('colspan')) || 1;
    }
    if (n > cols) cols = n;
  });
  const size = cols > 5 ? 15 : 16;
  const gridW = Math.floor(9360 / cols);
  let h = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
    '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' +
    '<w:left w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' +
    '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' +
    '<w:right w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' +
    '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>' +
    '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/></w:tblBorders>' +
    '<w:tblLayout w:type="autofit"/>' +
    '<w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="60" w:type="dxa"/>' +
    '<w:bottom w:w="40" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>';
  for (let i = 0; i < cols; i++) h += '<w:gridCol w:w="' + gridW + '"/>';
  h += '</w:tblGrid>';
  trs.forEach(function(tr){
    const cells = Array.prototype.slice.call(tr.children).filter(function(c){ return /^(TD|TH)$/.test(c.tagName); });
    if (!cells.length) return;
    const rowClass = tr.className || '';
    const headerRow = cells.some(function(c){ return c.tagName === 'TH'; });
    const rowBold = /(^|\s)(subtotal|total|sec)(\s|$)/.test(rowClass);
    h += '<w:tr>';
    if (headerRow) h += '<w:trPr><w:tblHeader/></w:trPr>';
    cells.forEach(function(cell){
      const tag = cell.tagName;
      const span = Number(cell.getAttribute('colspan')) || 1;
      const isHeader = tag === 'TH';
      const style = cell.getAttribute('style') || '';
      const bold = isHeader || rowBold || /font-weight:\s*(6|7|8|9)\d\d/.test(style);
      const align = /\bnum\b/.test(cell.className || '') ? 'right' : 'left';
      let shade = '';
      if (isHeader) shade = 'D9E1F2';
      else if (/\bsec\b/.test(rowClass)) shade = 'E2EFDA';
      else if (/\b(subtotal|total)\b/.test(rowClass)) shade = 'F2F2F2';
      let tcPr = '<w:tcPr><w:tcW w:w="0" w:type="auto"/>';
      if (span > 1) tcPr += '<w:gridSpan w:val="' + span + '"/>';
      if (shade) tcPr += '<w:shd w:val="clear" w:color="auto" w:fill="' + shade + '"/>';
      tcPr += '<w:vAlign w:val="center"/></w:tcPr>';
      const runs = [];
      for (let i = 0; i < cell.childNodes.length; i++) _wInline(cell.childNodes[i], { sz:size, bold:bold, italic:false }, runs);
      const content = _wRunsXml(runs, { sz:size, bold:bold, italic:false });
      h += '<w:tc>' + tcPr + '<w:p><w:pPr><w:jc w:val="' + align + '"/><w:spacing w:after="0"/></w:pPr>' + content + '</w:p></w:tc>';
    });
    h += '</w:tr>';
  });
  h += '</w:tbl>';
  return h;
}

function _wUl(ul, out){
  for (let i = 0; i < ul.children.length; i++){
    const li = ul.children[i];
    if (li.tagName.toLowerCase() !== 'li') continue;
    const runs = [];
    for (let j = 0; j < li.childNodes.length; j++) _wInline(li.childNodes[j], { sz:19, bold:false, italic:false }, runs);
    const content = _wRunsXml(runs, { sz:19, bold:false, italic:false });
    out.push('<w:p><w:pPr><w:ind w:left="360" w:hanging="180"/><w:spacing w:after="40"/></w:pPr>' +
      _wRun('• ', { sz:19 }) + content + '</w:p>');
  }
}

function _wSignatureTable(el){
  const children = Array.prototype.slice.call(el.children);
  if (!children.length) return _wPara(el, { align:'center', sz:19 });
  const cols = Math.max(1, children.length);
  let h = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' +
    '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/>' +
    '<w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/>' +
    '<w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/>' +
    '<w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/>' +
    '<w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/>' +
    '<w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>' +
    '<w:tblLayout w:type="autofit"/>' +
    '<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>' +
    '<w:bottom w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>';
  for (let i = 0; i < cols; i++) h += '<w:gridCol w:w="' + Math.floor(9360 / cols) + '"/>';
  h += '</w:tblGrid><w:tr>';
  children.forEach(function(ch){
    const runs = [];
    for (let i = 0; i < ch.childNodes.length; i++){
      const n = ch.childNodes[i];
      if (n.nodeType === 1 && /linea-firma/.test(n.className || '')) continue;
      _wInline(n, { sz:19, bold:false, italic:false }, runs);
    }
    const content = _wRunsXml(runs, { sz:19, bold:false, italic:false });
    h += '<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>' +
      '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="80"/></w:pPr>' +
      '<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">________________________</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr>' + content + '</w:p></w:tc>';
  });
  h += '</w:tr></w:tbl>';
  return h;
}

function _wWalk(el, out){
  for (let i = 0; i < el.childNodes.length; i++){
    const node = el.childNodes[i];
    if (node.nodeType === 3){
      if (node.nodeValue.trim()) out.push(_wPara(node, { sz:21, after:100 }));
      continue;
    }
    if (node.nodeType !== 1) continue;
    const tag = node.tagName.toLowerCase();
    if (tag === 'table') { out.push(_wTable(node)); continue; }
    if (tag === 'ul') { _wUl(node, out); continue; }
    if (tag === 'p') {
      out.push(_wPara(node, { sz:21, after:100, base:{ sz:21 } }));
      continue;
    }
    if (tag !== 'div') {
      if (node.children.length) _wWalk(node, out);
      else if (node.textContent.trim()) out.push(_wPara(node, { sz:21, after:100 }));
      continue;
    }
    const cls = node.className || '';
    if (/\bno-print\b/.test(cls)) continue;
    if (/\bportada-entidad\b/.test(cls)) { out.push(_wPara(node, { sz:36, bold:true, align:'center', after:240, base:{ sz:36, bold:true } })); continue; }
    if (/\bportada-titulo\b/.test(cls)) { out.push(_wPara(node, { sz:32, bold:true, align:'center', after:160, base:{ sz:32, bold:true } })); continue; }
    if (/\bportada-periodo\b/.test(cls)) { out.push(_wPara(node, { sz:22, align:'center', after:120, base:{ sz:22 } })); continue; }
    if (/\bportada-informe\b/.test(cls)) { out.push(_wPara(node, { sz:24, bold:true, align:'center', after:200, base:{ sz:24, bold:true } })); continue; }
    if (/\bportada-pie\b/.test(cls)) { out.push(_wPara(node, { sz:20, align:'center', before:160, base:{ sz:20 } })); continue; }
    if (/\bportada-sep\b/.test(cls)) { out.push(_wLine()); continue; }
    if (/\bdoc-titulo\b/.test(cls)) { out.push(_wPara(node, { sz:26, bold:true, align:'center', after:80, keepNext:true, base:{ sz:26, bold:true } })); continue; }
    if (/\bdoc-sub\b/.test(cls)) { out.push(_wPara(node, { sz:23, bold:true, align:'center', after:50, keepNext:true, style:'Heading1', base:{ sz:23, bold:true } })); continue; }
    if (/\bdoc-fecha\b/.test(cls)) { out.push(_wPara(node, { sz:19, italic:true, align:'center', after:30, base:{ sz:19, italic:true } })); continue; }
    if (/\bdoc-unidad\b/.test(cls)) { out.push(_wPara(node, { sz:19, italic:true, align:'center', after:40, base:{ sz:19, italic:true } })); continue; }
    if (/\bdoc-linea\b/.test(cls)) { out.push(_wLine()); continue; }
    if (/\bdoc-pie\b/.test(cls)) { out.push(_wPara(node, { sz:16, italic:true, align:'center', before:80, base:{ sz:16, italic:true } })); continue; }
    if (/\btitulo-nota\b/.test(cls)) { out.push(_wPara(node, { sz:22, bold:true, before:160, after:60, keepNext:true, style:'Heading2', base:{ sz:22, bold:true } })); continue; }
    if (/\bfirma-doble\b/.test(cls)) { out.push(_wSignatureTable(node)); continue; }
    // Firma del informe de preparación: bloque con borde superior.
    if (node.style && /border-top/i.test(node.getAttribute('style') || '')) {
      out.push(_wLine());
      if (node.textContent.trim()) out.push(_wPara(node, { sz:19, align:'center', after:0, base:{ sz:19 } }));
      continue;
    }
    if (!node.children.length) {
      if (node.textContent.trim()) out.push(_wPara(node, { sz:21, after:100, base:{ sz:21 } }));
      continue;
    }
    _wWalk(node, out);
  }
}

function _wDocumentoXml(estado, modelo){
  const html = vistaInforme(estado, modelo);
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const docs = Array.prototype.slice.call(tmp.querySelectorAll('.documento'));
  if (!docs.length) throw new Error('No se encontraron páginas del informe para convertir a Word.');
  const piezas = [];
  docs.forEach(function(doc, i){
    if (i > 0) piezas.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    _wWalk(doc, piezas);
  });
  const body = piezas.join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:body>' + body +
    '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>';
}

function _wStylesXml(){
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
    '<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
    '<w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>' +
    '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/>' +
    '<w:tblPr><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
    '</w:styles>';
}

function _wCoreXml(estado){
  const titulo = 'Informe de estados financieros - ' + ((estado.empresa && estado.empresa.nombre) || 'Entidad');
  const ahora = new Date().toISOString();
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    '<dc:title>' + _wXml(titulo) + '</dc:title><dc:creator>REME</dc:creator>' +
    '<cp:lastModifiedBy>REME</cp:lastModifiedBy>' +
    '<dcterms:created xsi:type="dcterms:W3CDTF">' + ahora + '</dcterms:created>' +
    '<dcterms:modified xsi:type="dcterms:W3CDTF">' + ahora + '</dcterms:modified>' +
    '</cp:coreProperties>';
}

function libroInformeDOCX(estado, modelo){
  const documentXml = _wDocumentoXml(estado, modelo);
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '</Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '</Relationships>';
  const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';
  return crearZip([
    { nombre:'[Content_Types].xml', datos:utf8(contentTypes) },
    { nombre:'_rels/.rels', datos:utf8(rels) },
    { nombre:'word/document.xml', datos:utf8(documentXml) },
    { nombre:'word/styles.xml', datos:utf8(_wStylesXml()) },
    { nombre:'word/_rels/document.xml.rels', datos:utf8(docRels) },
    { nombre:'docProps/core.xml', datos:utf8(_wCoreXml(estado)) }
  ]);
}
