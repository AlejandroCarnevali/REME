// Auditoría de la landing de REME.
// Comprueba que sea estática, sin recursos externos, con la marca, el contenido,
// las capturas locales, los accesos al sistema y el plugin de WhatsApp.
//
// Ejecutar:  node auditoria/auditar-landing.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..');
const RUTA = join(RAIZ, 'index.html');
const html = readFileSync(RUTA, 'utf8');

const pruebas = [];
let fallos = 0;

function prueba(nombre, fn) {
  const entrada = { nombre, ok: true };
  pruebas.push(entrada);
  try { fn(); } catch (err) { entrada.ok = false; entrada.error = err.message; fallos += 1; }
}
function afirmar(cond, mensaje) {
  if (!cond) throw new Error(mensaje);
}
function contiene(texto, aguja, mensaje) {
  if (String(texto).indexOf(aguja) < 0) throw new Error(mensaje + ' — no contiene «' + aguja + '»');
}
function noContiene(texto, aguja, mensaje) {
  if (String(texto).indexOf(aguja) >= 0) throw new Error(mensaje + ' — no debería contener «' + aguja + '»');
}
function coincidencias(texto, regex) {
  return Array.from(String(texto).matchAll(regex));
}

prueba('El archivo es un HTML completo', () => {
  afirmar(/^<!doctype html>/i.test(html.trim()), 'No empieza con <!doctype html>');
  afirmar(/<\/html>\s*$/.test(html.trim()), 'No cierra </html>');
  afirmar(html.length > 20000, 'La landing es demasiado pequeña: ' + html.length);
  contiene(html, '<html lang="es">', 'Idioma español');
});

prueba('La landing es estática, sin JavaScript ni recursos remotos', () => {
  noContiene(html, '<script', 'No debe usar JavaScript');
  afirmar(!/\son[a-z]+\s*=/i.test(html), 'No debe usar manejadores inline de eventos');
  const links = coincidencias(html, /<link\b[^>]*>/gi);
  for (const m of links) {
    const tag = m[0];
    afirmar(/rel="icon"/i.test(tag) && /href="data:image\/svg\+xml,/.test(tag), 'Solo se permite el favicon embebido como <link>: ' + tag.slice(0, 100));
  }
  noContiene(html, '@import', 'No debe importar hojas externas');
  const urlsCss = coincidencias(html, /url\(\s*['"]?(https?:)?\/\//gi);
  afirmar(urlsCss.length === 0, 'El CSS no debe cargar recursos remotos');
  const imgs = coincidencias(html, /<img\b[^>]*\bsrc="([^"]+)"/gi);
  for (const m of imgs) {
    afirmar(!/^(https?:)?\/\//i.test(m[1]) && !m[1].startsWith('file:'), 'Imagen remota no permitida: ' + m[1]);
  }
});

prueba('Marca, título y metadatos de REME', () => {
  contiene(html, '<title>REME · Ajuste por inflación para NIIF Pymes</title>', 'Título');
  contiene(html, 'name="description"', 'Descripción');
  contiene(html, 'Sección 31', 'Referencia a la Sección 31');
  contiene(html, 'posición monetaria neta', 'Definición del REME');
  contiene(html, 'name="author" content="Alejandro Carnevali"', 'Autor');
  contiene(html, '© 2026 Alejandro Carnevali', 'Crédito');
  contiene(html, 'name="viewport"', 'Viewport');
});

prueba('Identidad visual REME en cabecera y héroe', () => {
  contiene(html, 'class="marca"', 'Marca de cabecera');
  contiene(html, '<svg viewBox="0 0 64 64"', 'Logo vectorial propio');
  contiene(html, '<h1>El REME deja de ser una <em>caja negra</em>.</h1>', 'Titular del héroe');
  contiene(html, 'Sección 31 · NIIF para las PYMES', 'Etiqueta normativa');
  contiene(html, 'REME reexpresa sus estados financieros', 'Propuesta de valor');
  contiene(html, 'Abrir REME', 'Llamado a la acción');
});

prueba('Navegación, secciones y acceso al sistema', () => {
  for (const id of ['inicio', 'beneficios', 'flujo', 'precios', 'pantallas', 'datos', 'contacto']) {
    contiene(html, 'id="' + id + '"', 'Sección ' + id);
  }
  for (const enlace of ['#beneficios', '#flujo', '#precios', '#pantallas', '#datos', '#contacto']) {
    contiene(html, 'href="' + enlace + '"', 'Enlace de navegación ' + enlace);
  }
  const app = join(RAIZ, 'reme.html');
  afirmar(existsSync(app), 'No existe el producto reme.html');
  contiene(html, 'href="reme.html"', 'Enlace al producto');
  contiene(html, 'href="salida/manual-uso.pdf"', 'Enlace al manual PDF');
  afirmar(existsSync(join(RAIZ, 'salida', 'manual-uso.pdf')), 'No existe salida/manual-uso.pdf');
});

prueba('El contenido explica REME, las tres fases y el informe', () => {
  for (const s of [
    'resultado por posición monetaria neta', 'A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1',
    'correlación horizontal', 'NISR 4410', 'INPC', 'NIIF para las PYMES', 'Sección 31',
    'EFE', 'EMP', 'ESF', 'REME por saldo'
  ]) {
    contiene(html, s, 'Contenido de la landing');
  }
  contiene(html, 'Tres fases, un solo cuadre.', 'Titular del flujo');
  contiene(html, 'El REME deja de ser una', 'Explicación del REME');
});

prueba('La sección de precios publica la prueba gratuita, USD 40 y el pack de USD 90', () => {
  contiene(html, 'id="precios"', 'Sección de precios');
  contiene(html, 'Prueba gratuita', 'Prueba gratuita');
  contiene(html, 'Prueba gratuita 1 ejercicio económico comparativo', 'Año de prueba');
  contiene(html, 'USD 0', 'Prueba sin costo');
  contiene(html, 'USD 40', 'Licencia anual');
  contiene(html, 'USD 90', 'Pack de 3 ejercicios');
  contiene(html, 'Ahorra USD 30', 'Ahorro del pack');
  contiene(html, 'Tres ejercicios consecutivos', 'Condición del pack');
  contiene(html, 'desde el año que usted elija', 'Año de inicio libre');
  contiene(html, 'tasa BCV del día', 'Tasa BCV');
  contiene(html, 'Pago Móvil o transferencia', 'Medios de pago');
  contiene(html, 'no se reutilizan para otro RIF ni para otro año', 'Restricción por RIF y año');
});

prueba('Las capturas son locales, existen y tienen texto alternativo', () => {
  const imgs = coincidencias(html, /<img\b[^>]*>/gi);
  afirmar(imgs.length >= 4, 'Se esperaban al menos cuatro capturas');
  for (const m of imgs) {
    const tag = m[0];
    const src = /\bsrc="([^"]+)"/.exec(tag);
    const alt = /\balt="([^"]+)"/.exec(tag);
    afirmar(src, 'Imagen sin src');
    afirmar(alt && alt[1].trim().length >= 8, 'Imagen sin texto alternativo: ' + src[1]);
    afirmar(/\bwidth="\d+"/.test(tag) && /\bheight="\d+"/.test(tag), 'Imagen sin dimensiones: ' + src[1]);
    const archivo = resolve(RAIZ, src[1]);
    afirmar(archivo.startsWith(RAIZ), 'Ruta de imagen fuera de la carpeta: ' + src[1]);
    afirmar(existsSync(archivo), 'No existe la imagen: ' + src[1]);
    afirmar(statSync(archivo).size > 10000, 'Imagen sospechosamente vacía: ' + src[1]);
  }
  for (const f of ['panel.png', 'flujo-mapa.png', 'flujo-c1.png', 'informe.png']) {
    contiene(html, 'capturas/' + f, 'Captura usada en la landing');
    afirmar(existsSync(join(RAIZ, 'capturas', f)), 'No existe capturas/' + f);
  }
});

prueba('Contacto de WhatsApp y teléfono publicados', () => {
  contiene(html, 'href="tel:+584123233562"', 'Enlace telefónico');
  contiene(html, 'href="https://wa.me/584123233562"', 'Enlace de WhatsApp en contacto');
  contiene(html, '+58 412-323-3562', 'Número visible');
  contiene(html, 'id="contacto"', 'Sección de contacto');
  contiene(html, 'WhatsApp', 'Etiqueta de WhatsApp');
  const directos = coincidencias(html, /<a\b[^>]*href="https:\/\/wa\.me\/584123233562"[^>]*>/gi);
  afirmar(directos.length >= 1, 'No hay enlace directo de WhatsApp');
  for (const m of directos) {
    afirmar(/target="_blank"/.test(m[0]), 'El enlace de WhatsApp debe abrir en pestaña nueva');
    afirmar(/rel="noopener noreferrer"/.test(m[0]), 'El enlace de WhatsApp debe llevar rel="noopener noreferrer"');
  }
});

prueba('Plugin flotante de WhatsApp con mensaje precargado y accesible', () => {
  contiene(html, 'class="wa-flotante"', 'Plugin flotante');
  contiene(html, 'https://wa.me/584123233562?text=Hola%2C%20vengo%20de%20la%20web%20de%20REME', 'Enlace del plugin con mensaje');
  contiene(html, 'aria-label="Escríbanos por WhatsApp al +58 412-323-3562"', 'Plugin accesible');
  contiene(html, 'title="Escríbanos por WhatsApp al +58 412-323-3562"', 'Título del plugin');
  contiene(html, 'class="wa-flotante__icono"', 'Icono del plugin');
  contiene(html, 'class="wa-flotante__texto"', 'Etiqueta del plugin');
  contiene(html, '¿Hablamos?', 'Texto del plugin');
  contiene(html, 'viewBox="0 0 24 24"', 'Icono vectorial de WhatsApp');
  const plugin = /<a class="wa-flotante"[\s\S]*?<\/a>/.exec(html);
  afirmar(plugin, 'No se encontró el bloque <a class="wa-flotante">');
  afirmar(/target="_blank"/.test(plugin[0]), 'El plugin debe abrir en pestaña nueva');
  afirmar(/rel="noopener noreferrer"/.test(plugin[0]), 'El plugin debe llevar rel="noopener noreferrer"');
  afirmar(/aria-label=/.test(plugin[0]) && /title=/.test(plugin[0]), 'El plugin debe ser accesible');
});

prueba('El plugin flotante está fijo, es responsive y se oculta al imprimir', () => {
  contiene(html, '.wa-flotante{position:fixed;right:20px;bottom:20px;', 'Posición fija del plugin');
  contiene(html, '.wa-flotante__icono{position:relative;', 'Icono del plugin');
  contiene(html, '@media (prefers-reduced-motion:reduce)', 'Respeta movimiento reducido');
  contiene(html, '@media print{.wa-flotante{display:none!important}}', 'Oculta el plugin al imprimir');
  contiene(html, '@media (max-width:560px)', 'Adaptación móvil');
  contiene(html, '.wa-flotante__texto small{display:none}', 'Texto compacto en móvil');
  contiene(html, 'z-index:40', 'El plugin queda por encima del contenido');
});

prueba('Pie de página, créditos y enlaces de cierre', () => {
  contiene(html, '<footer>', 'Pie de página');
  contiene(html, 'Todos los derechos reservados.', 'Aviso de derechos');
  contiene(html, 'REME · Mérida, Venezuela', 'Identidad y ubicación');
  contiene(html, 'href="reme.html"', 'Acceso al sistema desde el pie');
  contiene(html, 'href="salida/manual-uso.pdf"', 'Manual desde el pie');
  contiene(html, 'href="https://wa.me/584123233562"', 'WhatsApp desde el pie');
});

const ancho = '='.repeat(74);
console.log(ancho);
console.log('AUDITORÍA · LANDING DE REME');
console.log(ancho);
for (const p of pruebas) {
  console.log((p.ok ? '  OK   ' : '  FALLA') + '  ' + p.nombre + (p.ok ? '' : '\n          ' + p.error));
}
console.log(ancho);
console.log('Resultado: ' + (pruebas.length - fallos) + '/' + pruebas.length + ' pruebas correctas' + (fallos ? ' — ' + fallos + ' FALLOS' : ''));
console.log(ancho);
process.exit(fallos ? 1 : 0);
