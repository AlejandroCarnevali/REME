// Construye el archivo único reme.html a partir de las fuentes.
// Uso:  node construir.mjs   (desde la carpeta reme)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const fuente = join(aqui, 'fuente');
const salida = join(aqui, 'reme.html');

const piezas = {
  '/*__CSS__*/': '01-estilos.css',
  '/*__MOTOR_A__*/': '02a-motor.js',
  '/*__MOTOR_B__*/': '02b-motor.js',
  '/*__DATOS__*/': '03-datos.js',
  '/*__XLSX__*/': '07-xlsx.js',
  '/*__XLS__*/': '07b-xls.js',
  '/*__CARGA__*/': '08-carga.js',
  '/*__FORMATO_FINANCIERO__*/': '08b-formato-financiero.js',
  '/*__CARTERA__*/': '09-cartera.js',

  '/*__BCV__*/': '10-bcv.js',
  '/*__INFORME__*/': '11-informe.js',
  '/*__FASES__*/': '12-fases.js',
  '/*__VISTAS_FLUJO__*/': '12b-vistas-flujo.js',
  '/*__TABLAS_FLUJO__*/': '12c-tablas-flujo.js',
  '/*__EXPORTAR_FASES__*/': '12d-exportar-fases.js',
  '/*__EXPORTAR_AJUSTADO__*/': '12e-exportar-ajustado.js',
  '/*__EXPORTAR_WORD__*/': '12f-exportar-word.js',
  '/*__CALCULO_REME__*/': '12g-calculo-reme.js',
  '/*__VISTAS_A__*/': '04a-vistas.js',
  '/*__VISTAS_B__*/': '04b-vistas.js',
  '/*__ACCESO__*/': '14-acceso.js',
  '/*__LICENCIAS__*/': '15-licencias.js',
  '/*__TASA_BCV__*/': '16-tasa-bcv.js',
  '/*__ORDENES__*/': '17-licencias-ordenes.js',
  '/*__MANUAL__*/': '13-manual.js',
  '/*__EXPORTAR__*/': '05-exportar.js',
  '/*__APP__*/': '06-app.js'
};

let html = readFileSync(join(fuente, 'plantilla.html'), 'utf8');
for (const [marca, archivo] of Object.entries(piezas)) {
  const contenido = readFileSync(join(fuente, archivo), 'utf8');
  if (!html.includes(marca)) throw new Error('Falta la marca ' + marca + ' en la plantilla');
  html = html.split(marca).join(contenido);
}

if (html.includes('/*__')) throw new Error('Quedaron marcas sin reemplazar');
writeFileSync(salida, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log('Generado reme.html — ' + kb + ' KB, ' + html.split('\n').length + ' líneas');
