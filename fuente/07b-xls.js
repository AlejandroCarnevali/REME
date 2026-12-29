/* ================================================================== XLS
   Lector mínimo de libros BIFF8 (.xls) usados por el BCV para el INPC.
   Lee el contenedor OLE, el libro y las hojas de cálculo. No ejecuta macros.
   Se apoya en el mismo criterio del lector XLSX: el archivo se procesa en
   memoria, sin librerías externas. Exporta para usarlo desde Node/la consola
   bajo Node.
   ========================================================================== */

function esXLS(bytes){
  return !!(bytes && bytes.length >= 8 &&
    bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0 &&
    bytes[4] === 0xA1 && bytes[5] === 0xB1 && bytes[6] === 0x1A && bytes[7] === 0xE1);
}

function _xlsBytes(entrada){
  if (entrada instanceof Uint8Array) return entrada;
  if (typeof ArrayBuffer !== 'undefined' && entrada instanceof ArrayBuffer) return new Uint8Array(entrada);
  if (entrada && entrada.buffer && typeof entrada.byteLength === 'number'){
    return new Uint8Array(entrada.buffer, entrada.byteOffset || 0, entrada.byteLength);
  }
  throw new Error('No se recibieron bytes del archivo XLS.');
}

function _xlsUtf16(bytes, inicio, caracteres){
  let s = '';
  for (let i = 0; i < caracteres; i++){
    const p = inicio + i * 2;
    if (p + 1 >= bytes.length) break;
    s += String.fromCharCode(bytes[p] | (bytes[p + 1] << 8));
  }
  return s;
}

function _xlsAscii(bytes, inicio, caracteres){
  let s = '';
  for (let i = 0; i < caracteres; i++){
    const p = inicio + i;
    if (p >= bytes.length) break;
    s += String.fromCharCode(bytes[p]);
  }
  return s;
}

function _xlsCadenaCorta(bytes, off){
  if (off + 2 > bytes.length) return '';
  const cch = bytes[off];
  const flags = bytes[off + 1];
  const p = off + 2;
  return (flags & 1) ? _xlsUtf16(bytes, p, cch) : _xlsAscii(bytes, p, cch);
}

function _xlsCadenaBiff8(bytes, off){
  if (off + 3 > bytes.length) return '';
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cch = dv.getUint16(off, true);
  const flags = bytes[off + 2];
  let p = off + 3;
  const rica = !!(flags & 0x08);
  const extendida = !!(flags & 0x04);
  let carreras = 0, extra = 0;
  if (rica){
    if (p + 2 > bytes.length) return '';
    carreras = dv.getUint16(p, true);
    p += 2;
  }
  if (extendida){
    if (p + 4 > bytes.length) return '';
    extra = dv.getUint32(p, true);
    p += 4;
  }
  const texto = (flags & 1) ? _xlsUtf16(bytes, p, cch) : _xlsAscii(bytes, p, cch);
  // Los datos de formato enriquecido no se usan para la serie; se saltan.
  void carreras;
  void extra;
  return texto;
}

function _xlsConcat(partes){
  let total = 0;
  for (let i = 0; i < partes.length; i++) total += partes[i].length;
  const out = new Uint8Array(total);
  let p = 0;
  for (let i = 0; i < partes.length; i++){ out.set(partes[i], p); p += partes[i].length; }
  return out;
}

function _xlsValorRK(v){
  let d;
  if (v & 0x02){
    let i = v >> 2;
    if (v & 0x80000000) i -= 0x40000000;
    d = i;
  } else {
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setUint32(0, 0, true);
    dv.setUint32(4, v & 0xFFFFFFFC, true);
    d = dv.getFloat64(0, true);
  }
  if (v & 0x01) d /= 100;
  return d;
}

function leerLibroXLS(entrada){
  const bytes = _xlsBytes(entrada);
  if (!esXLS(bytes)) throw new Error('El archivo no tiene formato XLS (BIFF/OLE).');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = function(o){ return dv.getUint16(o, true); };
  const u32 = function(o){ return dv.getUint32(o, true); };

  const sectorShift = u16(0x1E);
  const sectorSize = 1 << sectorShift;
  const miniShift = u16(0x20);
  const miniSize = 1 << miniShift;
  if (sectorSize < 128 || sectorSize > 65536) throw new Error('El archivo XLS tiene un tamaño de sector no reconocido.');
  const segundoOffset = function(sec){ return (sec + 1) * sectorSize; };

  // DIFAT: las 109 entradas de la cabecera y, si existen, los sectores DIFAT.
  const difat = [];
  for (let i = 0; i < 109; i++) difat.push(u32(0x4C + i * 4));
  let difatSec = u32(0x44);
  const numDifat = u32(0x48);
  const vistosDif = new Set();
  for (let n = 0; n < numDifat && difatSec < 0xFFFFFFF0; n++){
    if (vistosDif.has(difatSec)) break;
    vistosDif.add(difatSec);
    const off = segundoOffset(difatSec);
    const porSector = sectorSize / 4 - 1;
    for (let i = 0; i < porSector; i++) difat.push(u32(off + i * 4));
    difatSec = u32(off + sectorSize - 4);
  }

  // FAT principal.
  const fat = [];
  const numFat = u32(0x2C);
  for (let i = 0; i < numFat && i < difat.length; i++){
    const sec = difat[i];
    if (sec >= 0xFFFFFFF0) continue;
    const off = segundoOffset(sec);
    for (let j = 0; j < sectorSize / 4; j++){
      fat.push(u32(off + j * 4));
    }
  }
  const cadena = function(inicio, tabla){
    const out = [];
    const vistos = new Set();
    let s = inicio;
    while (s < 0xFFFFFFF0 && !vistos.has(s)){
      vistos.add(s);
      out.push(s);
      if (s >= tabla.length) break;
      s = tabla[s];
    }
    return out;
  };
  const leerSectores = function(inicio){
    const partes = [];
    cadena(inicio, fat).forEach(function(s){
      const off = segundoOffset(s);
      partes.push(bytes.subarray(off, Math.min(off + sectorSize, bytes.length)));
    });
    return _xlsConcat(partes);
  };

  // Directorio.
  const dir = leerSectores(u32(0x30));
  const dirDv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
  const entradas = [];
  for (let off = 0; off + 128 <= dir.length; off += 128){
    const nlen = dirDv.getUint16(off + 64, true);
    const nombre = nlen >= 2 ? _xlsUtf16(dir, off, nlen / 2 - 1) : '';
    entradas.push({
      nombre: nombre,
      tipo: dir[off + 66],
      inicio: dirDv.getUint32(off + 116, true),
      tamano: dirDv.getUint32(off + 120, true) + dirDv.getUint32(off + 124, true) * 4294967296
    });
  }
  const raiz = entradas.filter(function(e){ return e.tipo === 5; })[0];
  const libro = entradas.filter(function(e){ return e.nombre === 'Workbook' || e.nombre === 'Book'; })[0];
  if (!raiz || !libro) throw new Error('El archivo XLS no contiene un libro de trabajo legible.');

  const corteMini = u32(0x38);
  const miniFatInicio = u32(0x3C);
  const miniStream = leerSectores(raiz.inicio).subarray(0, raiz.tamano);
  const miniFatBytes = leerSectores(miniFatInicio);
  const miniFatDv = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
  const miniFat = [];
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(miniFatDv.getUint32(i, true));

  const leerStream = function(e){
    if (e.tamano >= corteMini) return leerSectores(e.inicio).subarray(0, e.tamano);
    const partes = [];
    cadena(e.inicio, miniFat).forEach(function(s){
      const off = s * miniSize;
      partes.push(miniStream.subarray(off, Math.min(off + miniSize, miniStream.length)));
    });
    return _xlsConcat(partes).subarray(0, e.tamano);
  };

  const wb = leerStream(libro);
  const wbDv = new DataView(wb.buffer, wb.byteOffset, wb.byteLength);

  // Registros globales del libro: hojas y tabla de cadenas.
  const hojas = [];
  let sstPartes = null;
  let enSST = false;
  for (let p = 0; p + 4 <= wb.length;){
    const rid = wbDv.getUint16(p, true);
    const len = wbDv.getUint16(p + 2, true);
    if (p + 4 + len > wb.length) break;
    const payload = wb.subarray(p + 4, p + 4 + len);
    if (rid === 0x00FC){
      sstPartes = [payload];
      enSST = true;
    } else if (rid === 0x003C && enSST){
      sstPartes.push(payload);
    } else {
      enSST = false;
      if (rid === 0x0085){
        const pos = wbDv.getUint32(p + 4, true);
        const grbit = wbDv.getUint16(p + 4 + 4, true);
        const tipo = (grbit >> 8) & 0xFF;
        if (tipo === 0){
          hojas.push({ nombre: _xlsCadenaCorta(payload, 6), offset: pos });
        }
      } else if (rid === 0x000A){
        break;
      }
    }
    p += 4 + len;
  }

  // Tabla de cadenas compartidas.
  const sst = [];
  if (sstPartes){
    if (sstPartes.length > 1){
      throw new Error('La tabla de cadenas del XLS está partida en varios bloques; no se reconoce.');
    }
    const p = sstPartes[0];
    if (p.length >= 8){
      const pv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      const unicas = pv.getUint32(4, true);
      let off = 8;
      for (let i = 0; i < unicas && off + 3 <= p.length; i++){
        const cch = pv.getUint16(off, true);
        const flags = p[off + 2];
        off += 3;
        const rica = !!(flags & 0x08);
        const extendida = !!(flags & 0x04);
        let carreras = 0, extra = 0;
        if (rica && off + 2 <= p.length){ carreras = pv.getUint16(off, true); off += 2; }
        if (extendida && off + 4 <= p.length){ extra = pv.getUint32(off, true); off += 4; }
        const texto = (flags & 1) ? _xlsUtf16(p, off, cch) : _xlsAscii(p, off, cch);
        off += (flags & 1) ? cch * 2 : cch;
        off += carreras * 4 + extra;
        sst.push(texto);
      }
    }
  }

  const salida = [];
  hojas.forEach(function(hoja){
    const celdas = {};
    let maxFila = -1, maxCol = -1;
    for (let p = hoja.offset; p + 4 <= wb.length;){
      const rid = wbDv.getUint16(p, true);
      const len = wbDv.getUint16(p + 2, true);
      if (p + 4 + len > wb.length) break;
      const payload = wb.subarray(p + 4, p + 4 + len);
      let fila = null, col = null, valor = null, hay = false;
      if (rid === 0x0203 && len >= 14){
        fila = wbDv.getUint16(p + 4, true);
        col = wbDv.getUint16(p + 4 + 2, true);
        valor = wbDv.getFloat64(p + 4 + 6, true);
        hay = true;
      } else if (rid === 0x027E && len >= 10){
        fila = wbDv.getUint16(p + 4, true);
        col = wbDv.getUint16(p + 4 + 2, true);
        valor = _xlsValorRK(wbDv.getUint32(p + 4 + 6, true));
        hay = true;
      } else if (rid === 0x00BD && len >= 12){
        const filaM = wbDv.getUint16(p + 4, true);
        const primera = wbDv.getUint16(p + 4 + 2, true);
        const n = (len - 6) / 6;
        for (let k = 0; k < n; k++){
          const c = primera + k;
          const rk = wbDv.getUint32(p + 4 + 4 + k * 6 + 2, true);
          celdas[filaM] = celdas[filaM] || {};
          celdas[filaM][c] = _xlsValorRK(rk);
          if (filaM > maxFila) maxFila = filaM;
          if (c > maxCol) maxCol = c;
        }
      } else if (rid === 0x00FD && len >= 10){
        fila = wbDv.getUint16(p + 4, true);
        col = wbDv.getUint16(p + 4 + 2, true);
        const isst = wbDv.getUint32(p + 4 + 6, true);
        if (isst < sst.length){ valor = sst[isst]; hay = true; }
      } else if (rid === 0x0204 && len >= 9){
        fila = wbDv.getUint16(p + 4, true);
        col = wbDv.getUint16(p + 4 + 2, true);
        valor = _xlsCadenaBiff8(payload, 6);
        hay = true;
      } else if (rid === 0x0006 && len >= 14){
        fila = wbDv.getUint16(p + 4, true);
        col = wbDv.getUint16(p + 4 + 2, true);
        const raw = wb.subarray(p + 4 + 6, p + 4 + 14);
        if (raw.length === 8 && !(raw[6] === 0xFF && raw[7] === 0xFF)){
          valor = wbDv.getFloat64(p + 4 + 6, true);
          hay = true;
        }
      }
      if (hay && fila !== null && col !== null){
        celdas[fila] = celdas[fila] || {};
        celdas[fila][col] = valor;
        if (fila > maxFila) maxFila = fila;
        if (col > maxCol) maxCol = col;
      }
      if (rid === 0x000A) break;
      p += 4 + len;
    }
    const filas = [];
    for (let r = 0; r <= maxFila; r++){
      const fila = [];
      for (let c = 0; c <= maxCol; c++){
        const v = celdas[r] && celdas[r][c] !== undefined ? celdas[r][c] : '';
        fila.push(v);
      }
      while (fila.length && fila[fila.length - 1] === '') fila.pop();
      filas.push(fila);
    }
    salida.push({ nombre: hoja.nombre, filas: filas });
  });

  return { hojas: salida, formato: 'xls' };
}

if (typeof module !== 'undefined' && module.exports){
  module.exports = { esXLS: esXLS, leerLibroXLS: leerLibroXLS };
}
