// Prueba de lectura del formato financiero: ejecuta reme.html en un contexto
// aislado, como la auditoría, e importa un XLSX de recolección.
// Uso: node herramientas/importar-formato.mjs <archivo.xlsx> [opciones]
// Opciones: --detalle, --fases, --ppe, --salida <libro-ajustado.xlsx>,
//           --precision <decimales>, --leer (muestra las primeras filas).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const html = readFileSync(join(RAIZ, 'reme.html'), 'utf8');
const codigo = /<script>([\s\S]*?)<\/script>/.exec(html)[1];

function crearElemento(tag, id){
  return {
    id: id || '', tagName: (tag || 'DIV').toUpperCase(), innerHTML: '', textContent: '', value: '',
    files: [], style: {}, dataset: {}, children: [], checked: false,
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    appendChild(){}, remove(){}, click(){}, focus(){}, addEventListener(){},
    querySelector(){ return null; }, querySelectorAll(){ return []; }
  };
}
const registro = new Map();
const app = crearElemento('div', 'app');
registro.set('app', app);
registro.set('imp-texto', crearElemento('textarea', 'imp-texto'));
const almacen = new Map();
const documentStub = {
  activeElement: null,
  getElementById(id){ return registro.get(id) || null; },
  querySelector(){ return null; }, querySelectorAll(){ return []; },
  createElement(t){ return crearElemento(t); }, addEventListener(){},
  body: { appendChild(){} }, documentElement: crearElemento('html')
};
const sandbox = {
  console, Math, Date, JSON, Number, String, Boolean, Array, Object, Map, Set,
  parseFloat, parseInt, isNaN, isFinite, Intl, RegExp, Error, TypeError,
  TextEncoder, TextDecoder,
  setTimeout: (f) => { try { f(); } catch (e) {} return 0; }, clearTimeout: () => {},
  document: documentStub,
  localStorage: {
    getItem(k){ return almacen.has(k) ? almacen.get(k) : null; },
    setItem(k, v){ almacen.set(k, String(v)); },
    removeItem(k){ almacen.delete(k); }
  },
  location: { href: 'file:///reme.html', hash: '' },
  navigator: { userAgent: 'prueba-importacion' },
  prompt: () => null, confirm: () => true, alert: () => {},
  Blob: (typeof Blob !== 'undefined' ? Blob : undefined),
  Response: (typeof Response !== 'undefined' ? Response : undefined),
  DecompressionStream: (typeof DecompressionStream !== 'undefined' ? DecompressionStream : undefined),
  URL: { createObjectURL: () => 'blob:e', revokeObjectURL: () => {} },
  FileReader: class FileReader { readAsText(){} }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(codigo, sandbox, { filename: 'reme.html' });
const A = sandbox.AJUSTE31;

const args = process.argv.slice(2);
if (args[0] === '--informe'){
  if (!A.sesionActiva()) A.accesoInstalar({ nombre:'Herramienta de importación', usuario:'herramienta@local', clave:'Herramienta123' });
  const libro = await A.leerXLSX(new Uint8Array(readFileSync(args[1])));
  const r = A.entidadDesdeLibro(libro, args[1].replace(/^.*[\\/]/, ''));
  A.setCartera({ v: 2, activa: 'e1', entidades: [{ id: 'e1', estado: r.estado }], bcv: {} });
  const htmlInforme = A.generate('notas');
  writeFileSync(args[2] || 'informe.html', htmlInforme);
  console.log('Informe generado:', args[2] || 'informe.html', htmlInforme.length, 'caracteres');
  process.exit(0);
}
if (args[0] === '--leer'){
  const libro = await A.leerXLSX(new Uint8Array(readFileSync(args[1])));
  for (const h of libro.hojas){
    console.log('##', h.nombre, 'formulas', Object.keys(h.formulas || {}).length);
    for (let i = 0; i < Math.min(h.filas.length, 16); i++){
      const f = h.filas[i] || [];
      console.log(i + 1, JSON.stringify(f), Object.keys(h.formulas || {}).filter(function(k){ return k.endsWith(String(i + 1)); }).join(','));
    }
  }
  process.exit(0);
}
if (args[0] === '--indice'){
  const bytes = new Uint8Array(readFileSync(args[1]));
  const libro = A.leerLibroXLS(bytes);
  const r = A.serieDeLibroINPC(libro);
  console.log('Hojas XLS:', libro.hojas.map(h => h.nombre + ' (' + h.filas.length + ' filas)').join(' | '));
  console.log('Serie INPC:', r.indices.length, 'puntos', r.indices.length ? r.indices[0].p + '=' + r.indices[0].v : '', '→', r.indices.length ? r.indices[r.indices.length - 1].p + '=' + r.indices[r.indices.length - 1].v : '');
  console.log('Hoja:', r.hoja);
  process.exit(0);
}
if (args[0] === '--plantilla' || args[0] === '--demo'){
  const vacio = args.includes('--vacio');
  const destino = args.find(a => !a.startsWith('--')) || join(RAIZ, 'pruebas', 'plantilla-demo.xlsx');
  const bytes = A.plantillaXLSX(A.estadoDemo(), vacio ? { ceros: true } : { conDatos: true });
  writeFileSync(destino, Buffer.from(bytes));
  console.log('Plantilla generada (' + (vacio ? 'en blanco' : 'con datos') + '):', destino, bytes.length, 'bytes');
  process.exit(0);
}
const ruta = args[0];
const libro = await A.leerXLSX(new Uint8Array(readFileSync(ruta)));
console.log('Hojas:', libro.hojas.map(h => h.nombre).join(' | '));
const r = A.entidadDesdeLibro(libro, ruta.replace(/^.*[\\/]/, ''));
console.log('OK:', r.ok, '| formato:', r.formato || '');
console.log('Errores:', r.errores.length ? r.errores.join(' · ') : 'ninguno');
console.log('Avisos:', r.avisos.length ? r.avisos.join(' · ') : 'ninguno');
if (r.estado){
  const e = r.estado;
  console.log('Entidad:', e.empresa.nombre, '| RIF:', e.empresa.rif || '—', '| cierre:', e.empresa.cierre);
  console.log('Ejercicios:', e.anios.join(', '));
  console.log('Cuentas:', e.cuentas.length, '| PPE:', e.ppe.length, '| Patrimonio:', e.patrimonio.length,
    '| Resultados previos:', (e.resultadosPrevios || []).length, '| Índices:', e.indices.length);
  console.log('PPE con apertura:', e.ppe.filter(a => a.depAcumInicial).map(a => a.nombre + '=' + a.depAcumInicial).join(' · ') || 'ninguna');
  console.log('Primeras cuentas:', e.cuentas.slice(0, 8).map(c => c.codigo + ':' + c.nombre + ':' + (c.derivada || c.rol || '')).join(' | '));
  if (args.includes('--ppe')){
    console.log('PPE orden:', e.ppe.map(a => a.nombre + '|' + a.categoria + '|' + a.fecha).join(' · '));
    console.log('PAT orden:', e.patrimonio.map(a => a.tipo + '|' + a.concepto + '|' + a.fecha + '|' + a.monto).join(' · '));
  }
  const isal = args.indexOf('--salida');
  if (isal >= 0){
    const bytes = A.libroAjustadoXLSX(e);
    writeFileSync(args[isal + 1], Buffer.from(bytes));
    console.log('Libro ajustado generado:', args[isal + 1], bytes.length, 'bytes');
    process.exit(0);
  }
  const ip = args.indexOf('--precision');
  const precision = ip >= 0 ? Number(args[ip + 1]) : 0;
  const m = precision ? A.calcularConPrecision(e, precision) : A.calcular(e);
  console.log('Modelo ok:', m.ok, '| alertas:', m.alertas.length);
  console.log('Alertas:', m.alertas.slice(0, 12).map(a => a.codigo + ':' + a.titulo).join(' | '));
  console.log('Resumen:', JSON.stringify(m.resumen));
  for (const y of e.anios){
    const esfY = m.esf.porAnio[y];
    console.log('ESF ' + y + ':', esfY.secciones.map(s => s.id + '=' + s.total.hist).join(' | '),
      '| total activo=' + esfY.totalActivoHist, '| pasivo=' + esfY.totalPasivoHist, '| patrimonio=' + esfY.totalPatrimonioHist,
      '| ecuacion=' + esfY.ecuacionHist);
  }
  if (args.includes('--fases')){
    const f = m.fases || A.calcularFases(m);
    console.log('\nFASES a1=', f.a1, 'a2=', f.a2, 'factor=', f.factorInteranual, 'alertas=', f.alertas.map(a => a.codigo).join(','));
    if (f.fase1){
      const e1 = f.fase1.esf, r1 = f.fase1.er;
      console.log('A1 ESF: activo', e1.totalActivoAjust, 'pasivo', e1.totalPasivoAjust,
        'patrimonio', e1.totalPatrimonioAjust, 'ecuacion', e1.ecuacionAjust);
      console.log('A1 ER ajust', JSON.stringify(r1.ajust), 'REME', r1.reme, 'ejercicio', r1.ajust.ejercicio);
      for (const s of e1.secciones){
        for (const l of s.lineas){
          if (/Inventario|Capital Social|Reserva Legal|Utilidades|Terrenos/.test(l.cuenta.nombre)){
            console.log('  A1', l.cuenta.nombre, 'hist', l.hist, 'ajust', l.ajust, 'factor', l.factor);
          }
        }
      }
      for (const l of r1.lineas){
        if (/Inventario Inicial|Apartado Reserva/.test(l.etiqueta)){
          console.log('  A1 ER', l.etiqueta, 'hist', l.hist, 'ajust', l.ajust, 'factor', l.factor);
        }
      }
    }
    process.exit(0);
  }
  if (args.includes('--efe')){
    for (const y of e.anios){
      const f = m.efe.porAnio[y];
      console.log('EFE', y, JSON.stringify({hist:f.hist, ajust:f.ajust}));
    }
    console.log('CAP', JSON.stringify(m.patrimonio.tipos.CAPITAL.porAnio));
    console.log('EMP ajustado', JSON.stringify(m.esf.emp));
    console.log('EMP histórico', JSON.stringify(m.esf.empHist));
    process.exit(0);
  }
  if (args.includes('--detalle')){
    for (const y of e.anios){
      console.log('\n===== DETALLE ' + y + ' =====');
      console.log('TOTALES AJUSTADOS: activo', m.esf.porAnio[y].totalActivoAjust, 'pasivo', m.esf.porAnio[y].totalPasivoAjust,
        'patrimonio', m.esf.porAnio[y].totalPatrimonioAjust, 'ecuacion', m.esf.porAnio[y].ecuacionAjust);
      for (const s of m.esf.porAnio[y].secciones){
        console.log('SECCION', s.id, 'hist', s.total.hist, 'ajust', s.total.ajust);
        for (const l of s.lineas){
          console.log('  ', l.cuenta.codigo, l.cuenta.nombre, '| hist', l.hist, '| ajust', l.ajust,
            '| factor', l.factor, '| base', l.base, '| naturaleza', l.cuenta.naturaleza, '| metodo', l.cuenta.metodo, '| derivada', l.cuenta.derivada || '');
        }
      }
      console.log('ER hist', JSON.stringify(m.er.porAnio[y].hist));
      console.log('ER ajust', JSON.stringify(m.er.porAnio[y].ajust));
      console.log('ER reme', m.er.porAnio[y].reme, 'neto', m.er.porAnio[y].ajust.neto, 'ejercicio', m.er.porAnio[y].ajust.ejercicio);
      for (const l of m.er.porAnio[y].lineas){
        console.log('  ER', l.etiqueta, '| hist', l.hist, '| ajust', l.ajust, '| factor', l.factor,
          '| rol', l.rol, '| signo', l.signo, '| base', l.base, '| derivada', l.derivada || '');
      }
      console.log('PPE', JSON.stringify(m.ppe.porAnio[y]));
      console.log('RE', JSON.stringify(m.re[y]), 'REME', JSON.stringify(m.reme.porAnio[y]));
      console.log('PAT', Object.keys(m.patrimonio.tipos).map(t => t + ':' + JSON.stringify(m.patrimonio.tipos[t].porAnio[y])).join(' | '));
    }
    process.exit(0);
  }
  const salida = args[1] && !args[1].startsWith('--') ? args[1] : '';
  if (salida){
    const bytes = A.plantillaXLSX(e, { conDatos: true });
    writeFileSync(salida, Buffer.from(bytes));
    console.log('Plantilla exportada:', salida, bytes.length, 'bytes');
  }
}
