/* ================================================================== ACCESO
   Usuarios locales, sesión, roles y protección de la interfaz.
   Los datos de acceso viven en este navegador (localStorage); las claves se
   guardan con PBKDF2-HMAC-SHA256 y sal aleatoria, nunca en texto plano.
   ========================================================================== */

var CLAVE_ACCESO = 'ajuste31.acceso.v1';
var CLAVE_SESION = 'ajuste31.sesion.v1';
var CLAVE_SESION_MAESTRA = 'ajuste31.sesion.maestra.v1';
var ACCESO = null;
var SESION_ACCESO = null;
var ACCESO_REGISTRO = false;
var ACCESO_AVISO = '';
var ACCESO_AVISO_TIPO = 'error';
var ACCESO_DURACION_MS = 12 * 60 * 60 * 1000;
var ACCESO_ITERACIONES = 12000;
var ACCESO_MAX_INTENTOS = 5;
var ACCESO_BLOQUEO_MS = 5 * 60 * 1000;

var ROLES_ACCESO = {
  admin:    {nombre:'Administrador', detalle:'Gestiona usuarios, datos, cálculos y exportaciones.', acciones:['ver','editar','exportar','usuarios']},
  contador: {nombre:'Contador',      detalle:'Edita y reexpresa la información, exporta y consulta; no administra usuarios.', acciones:['ver','editar','exportar']},
  lector:   {nombre:'Consulta',      detalle:'Solo lectura y exportación; no modifica saldos, fichas ni configuración.', acciones:['ver','exportar']}
};
var ACCIONES_LECTURA = [
  'tab','aviso-cerrar','flujo-paso','cartera-abrir','entidad-activa','exportar-xlsx','exportar-ajustado',
  'exportar-word','flujo-xlsx','imprimir','exportar-json','cartera-exportar','cartera-exportar-todo',
  'entidad-formato','plantilla-descargar'
];

if (typeof TABS !== 'undefined' && !TABS.some(function(t){ return t.id === 'acceso'; })){
  TABS.push({id:'acceso', nombre:'Acceso y usuarios', icono:'⚿'});
}

/* ------------------------------------------------------------- utilidades */

function accesoAsegurar(){
  if (!ACCESO) ACCESO = accesoCargar();
  if (!SESION_ACCESO) SESION_ACCESO = accesoRestaurarSesion();
  return ACCESO;
}

function accesoAlmacenSesion(){
  try { if (typeof sessionStorage !== 'undefined') return sessionStorage; } catch (e) {}
  return null;
}

function accesoAlmacenLocal(){
  try { if (typeof localStorage !== 'undefined') return localStorage; } catch (e) {}
  return null;
}

function accesoValor(id){
  if (typeof document === 'undefined') return '';
  const el = document.getElementById(id);
  return el ? String(el.value === undefined || el.value === null ? '' : el.value) : '';
}

function accesoFechaHora(iso){
  if (!iso) return 'nunca';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('es-VE', {year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'});
  } catch (e) { return String(iso); }
}

function accesoHex(bytes){
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  return s;
}

function accesoDeHex(hex){
  const s = String(hex || '');
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
  return out;
}

function accesoBytesTexto(texto){
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(texto));
  const s = String(texto);
  const out = [];
  for (let i = 0; i < s.length; i++){
    let c = s.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length){
      const d = s.charCodeAt(i + 1);
      if (d >= 0xDC00 && d <= 0xDFFF){ c = 0x10000 + ((c - 0xD800) << 10) + (d - 0xDC00); i++; }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
}

function accesoAleatorio(n){
  const a = new Uint8Array(n);
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues){
      crypto.getRandomValues(a);
      return a;
    }
  } catch (e) {}
  for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return a;
}

/* ---------------------------------------------------- SHA-256 / PBKDF2 */

var ACCESO_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
];

function accesoRotR(x, n){ return (x >>> n) | (x << (32 - n)); }

function accesoSha256(data){
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const bytes = data || new Uint8Array(0);
  const l = bytes.length;
  const total = (((l + 9) + 63) >> 6) << 6;
  const p = new Uint8Array(total);
  p.set(bytes);
  p[l] = 0x80;
  const bits = l * 8;
  const hi = Math.floor(bits / 0x100000000);
  const lo = bits >>> 0;
  p[total - 8] = (hi >>> 24) & 255; p[total - 7] = (hi >>> 16) & 255;
  p[total - 6] = (hi >>> 8) & 255;  p[total - 5] = hi & 255;
  p[total - 4] = (lo >>> 24) & 255; p[total - 3] = (lo >>> 16) & 255;
  p[total - 2] = (lo >>> 8) & 255;  p[total - 1] = lo & 255;
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64){
    for (let i = 0; i < 16; i++){
      const j = off + i * 4;
      w[i] = ((p[j] << 24) | (p[j + 1] << 16) | (p[j + 2] << 8) | p[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++){
      const x = w[i - 15], y = w[i - 2];
      const s0 = accesoRotR(x, 7) ^ accesoRotR(x, 18) ^ (x >>> 3);
      const s1 = accesoRotR(y, 17) ^ accesoRotR(y, 19) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++){
      const S1 = accesoRotR(e, 6) ^ accesoRotR(e, 11) ^ accesoRotR(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + ACCESO_K[i] + w[i]) >>> 0;
      const S0 = accesoRotR(a, 2) ^ accesoRotR(a, 13) ^ accesoRotR(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++){
    out[i * 4] = (H[i] >>> 24) & 255; out[i * 4 + 1] = (H[i] >>> 16) & 255;
    out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255;
  }
  return out;
}

function accesoConcatenar(a, b){
  const out = new Uint8Array(a.length + b.length);
  out.set(a); out.set(b, a.length);
  return out;
}

function accesoHmacSha256(clave, mensaje){
  let k = clave;
  if (k.length > 64) k = accesoSha256(k);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++){
    const kb = i < k.length ? k[i] : 0;
    ipad[i] = kb ^ 0x36; opad[i] = kb ^ 0x5c;
  }
  const interno = accesoSha256(accesoConcatenar(ipad, mensaje));
  return accesoSha256(accesoConcatenar(opad, interno));
}

function accesoPbkdf2(clave, sal, iteraciones, largo){
  const hLen = 32;
  const bloques = Math.ceil(largo / hLen);
  const out = new Uint8Array(bloques * hLen);
  for (let b = 1; b <= bloques; b++){
    const contador = new Uint8Array([(b >>> 24) & 255, (b >>> 16) & 255, (b >>> 8) & 255, b & 255]);
    let u = accesoHmacSha256(clave, accesoConcatenar(sal, contador));
    const t = u.slice(0);
    for (let i = 1; i < iteraciones; i++){
      u = accesoHmacSha256(clave, u);
      for (let j = 0; j < hLen; j++) t[j] ^= u[j];
    }
    out.set(t, (b - 1) * hLen);
  }
  return out.slice(0, largo);
}

function acessoIgualSeguro(a, b){
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function accesoHashClave(clave, salHex, iteraciones){
  const salt = accesoDeHex(salHex);
  const bytes = accesoPbkdf2(accesoBytesTexto(clave), salt, iteraciones, 32);
  return 'pbkdf2$' + iteraciones + '$' + salHex + '$' + accesoHex(bytes);
}

function accesoVerificarClave(clave, almacenado){
  const partes = String(almacenado || '').split('$');
  if (partes.length !== 4 || partes[0] !== 'pbkdf2') return false;
  const iter = Number(partes[1]);
  if (!isFinite(iter) || iter < 1) return false;
  const calc = accesoHashClave(clave, partes[2], iter);
  return acessoIgualSeguro(calc, String(almacenado));
}

/* ------------------------------------------------------------- validación */

function accesoNormalizarUsuario(valor){
  return String(valor === undefined || valor === null ? '' : valor).trim().toLowerCase();
}

function accesoValidarUsuario(usuario){
  const u = accesoNormalizarUsuario(usuario);
  if (u.length < 3) return 'El usuario debe tener al menos 3 caracteres.';
  if (u.length > 80) return 'El usuario es demasiado largo.';
  if (!/^[a-z0-9][a-z0-9._@+\-]{2,79}$/.test(u)) return 'Use solo letras minúsculas, números, punto, guion, guion bajo, @ o +; sin espacios.';
  return null;
}

function accesoValidarNombre(nombre){
  const n = String(nombre === undefined || nombre === null ? '' : nombre).trim();
  if (n.length < 2) return 'Escriba el nombre del usuario.';
  if (n.length > 80) return 'El nombre es demasiado largo.';
  return null;
}

function accesoValidarApellidos(apellidos){
  const a = String(apellidos === undefined || apellidos === null ? '' : apellidos).trim();
  if (!a) return 'Escriba los apellidos del usuario.';
  if (a.length > 100) return 'Los apellidos son demasiado largos.';
  return null;
}

function accesoValidarCorreo(correo){
  const c = accesoNormalizarUsuario(correo);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return 'Escriba un correo electrónico válido.';
  return null;
}

function accesoNombreCompleto(u){
  if (!u) return '';
  return (String(u.nombre || '') + (u.apellidos ? ' ' + u.apellidos : '')).trim();
}

function accesoValidarClave(clave){
  const c = String(clave === undefined || clave === null ? '' : clave);
  if (c.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (c.length > 200) return 'La contraseña es demasiado larga.';
  if (!/[0-9]/.test(c)) return 'La contraseña debe incluir al menos un número.';
  return null;
}

/* ------------------------------------------------------------- almacenaje */

function accesoUsuarioDesdeDato(x, i){
  const o = x && typeof x === 'object' ? x : {};
  return {
    id: String(o.id || ('u' + i + '_' + Date.now().toString(36))),
    nombre: String(o.nombre || 'Usuario'),
    apellidos: String(o.apellidos || ''),
    usuario: accesoNormalizarUsuario(o.usuario),
    rol: ROLES_ACCESO[o.rol] ? o.rol : 'lector',
    activo: o.activo !== false,
    maestro: o.maestro === true,
    workspace: String(o.workspace || ''),
    sal: String(o.sal || ''),
    clave: String(o.clave || ''),
    iteraciones: Number(o.iteraciones) || ACCESO_ITERACIONES,
    version: Number(o.version) || 1,
    creado: String(o.creado || new Date().toISOString()),
    ultimoAcceso: String(o.ultimoAcceso || ''),
    intentos: Array.isArray(o.intentos) ? o.intentos.filter(function(t){ return isFinite(Number(t)); }).map(Number) : []
  };
}

function accesoUsuarioValido(u){
  return !!(u && u.usuario && u.sal && /^[0-9a-f]+$/i.test(u.sal) && /^pbkdf2\$/.test(u.clave));
}

function accesoCargar(){
  let datos = null;
  try {
    if (typeof localStorage !== 'undefined'){
      const raw = localStorage.getItem(CLAVE_ACCESO);
      if (raw) datos = JSON.parse(raw);
    }
  } catch (e) { datos = null; }
  if (!datos || !Array.isArray(datos.usuarios) || !datos.usuarios.length){
    return {v:1, usuarios:[], auditoria:[]};
  }
  let usuarios = datos.usuarios.map(accesoUsuarioDesdeDato).filter(accesoUsuarioValido);
  if (!usuarios.length) return {v:1, usuarios:[], auditoria:[]};
  // El perfil maestro ya no se hereda del primer usuario: solo lo activa una
  // credencial firmada. Se conserva el indicador guardado únicamente para que
  // la sesión pueda restaurarse antes de aplicar la credencial maestra.
  usuarios.forEach(function(u){
    if (u.maestro){ u.rol = 'admin'; u.activo = true; }
  });
  if (!usuarios.some(function(u){ return u.rol === 'admin' && u.activo; })){
    const admin = usuarios.filter(function(u){ return u.rol === 'admin'; })[0] || usuarios[0];
    admin.rol = 'admin'; admin.activo = true;
  }
  const dueno = usuarios.filter(function(u){ return u.rol === 'admin'; })
    .sort(function(a, b){ return String(a.creado).localeCompare(String(b.creado)); })[0] || usuarios[0];
  const espacio = String(datos.espacio || dueno.workspace || dueno.id);
  usuarios.forEach(function(u){
    if (!u.workspace) u.workspace = (u.id === dueno.id) ? espacio : u.id;
  });
  if (typeof datosMigrarEspacio === 'function') datosMigrarEspacio(espacio);
  return {
    v:1,
    espacio:espacio,
    usuarios:usuarios,
    auditoria:Array.isArray(datos.auditoria) ? datos.auditoria.slice(-200) : []
  };
}

function accesoGuardar(){
  try {
    if (ACCESO && typeof localStorage !== 'undefined'){
      localStorage.setItem(CLAVE_ACCESO, JSON.stringify(ACCESO));
      return true;
    }
  } catch (e) {}
  return false;
}

function accesoPublico(u){
  if (!u) return null;
  return {id:u.id, nombre:u.nombre, apellidos:u.apellidos || '', usuario:u.usuario, rol:u.rol, activo:u.activo,
    maestro:u.maestro, workspace:u.workspace || '', creado:u.creado, ultimoAcceso:u.ultimoAcceso};
}

function accesoUsuarioActual(){
  accesoAsegurar();
  return SESION_ACCESO ? (ACCESO.usuarios.filter(function(u){ return u.id === SESION_ACCESO.id; })[0] || null) : null;
}

function accesoActual(){
  if (!accesoVerificarSesion()) return null;
  return accesoPublico(accesoUsuarioActual());
}

function accesoHayUsuarios(){ accesoAsegurar(); return !!(ACCESO && ACCESO.usuarios.length); }

/* --------------------------------------------------------------- sesión */

function accesoGuardarSesion(){
  const sesion = accesoAlmacenSesion();
  const local = accesoAlmacenLocal();
  try {
    if (SESION_ACCESO && SESION_ACCESO.maestra){
      // La cuenta principal no caduca: su sesión sobrevive al cierre del
      // navegador y se restaura en el mismo equipo.
      if (sesion) sesion.removeItem(CLAVE_SESION);
      if (local) local.setItem(CLAVE_SESION_MAESTRA, JSON.stringify(SESION_ACCESO));
      else if (sesion) sesion.setItem(CLAVE_SESION_MAESTRA, JSON.stringify(SESION_ACCESO));
    } else {
      if (local) local.removeItem(CLAVE_SESION_MAESTRA);
      if (sesion){
        if (SESION_ACCESO) sesion.setItem(CLAVE_SESION, JSON.stringify(SESION_ACCESO));
        else sesion.removeItem(CLAVE_SESION);
      }
    }
  } catch (e) {}
}

function accesoLeerSesion(almacen, clave){
  if (!almacen) return null;
  try {
    const raw = almacen.getItem(clave);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.id || !isFinite(Number(s.expira))) return null;
    const u = (ACCESO ? ACCESO.usuarios : []).filter(function(x){ return x.id === s.id; })[0];
    if (!u || !u.activo || Number(s.ver) !== Number(u.version)) return null;
    if (s.maestra && !u.maestro) return null;
    if (!s.maestra && Date.now() > Number(s.expira)) return null;
    return s;
  } catch (e) { return null; }
}

function accesoRestaurarSesion(){
  try {
    const sesion = accesoAlmacenSesion();
    const local = accesoAlmacenLocal();
    let s = accesoLeerSesion(sesion, CLAVE_SESION);
    if (!s) s = accesoLeerSesion(local, CLAVE_SESION_MAESTRA);
    if (!s) s = accesoLeerSesion(sesion, CLAVE_SESION_MAESTRA);
    if (!s) return null;
    return {id:s.id, ver:Number(s.ver), expira:Number(s.expira), maestra:!!s.maestra,
      inicio:Number(s.inicio || Date.now())};
  } catch (e) { return null; }
}

function accesoAbrirSesion(u){
  const maestra = !!u.maestro;
  SESION_ACCESO = {id:u.id, ver:Number(u.version), maestra:maestra,
    expira:maestra ? 0 : Date.now() + ACCESO_DURACION_MS, inicio:Date.now()};
  accesoGuardarSesion();
}

function accesoVerificarSesion(){
  accesoAsegurar();
  if (!SESION_ACCESO) return false;
  const u = accesoUsuarioActual();
  if (!u || !u.activo || Number(SESION_ACCESO.ver) !== Number(u.version) ||
      (SESION_ACCESO.maestra && !u.maestro)){
    SESION_ACCESO = null; accesoGuardarSesion();
    return false;
  }
  if (!SESION_ACCESO.maestra && Date.now() > Number(SESION_ACCESO.expira)){
    SESION_ACCESO = null; accesoGuardarSesion();
    ACCESO_AVISO = 'La sesión expiró. Ingrese nuevamente.';
    ACCESO_AVISO_TIPO = 'oro';
    return false;
  }
  return true;
}

function sesionActiva(){ return accesoVerificarSesion(); }

function accesoPuede(permiso){
  if (!accesoVerificarSesion()) return false;
  const u = accesoUsuarioActual();
  const rol = u ? ROLES_ACCESO[u.rol] : null;
  return !!(rol && rol.acciones.indexOf(permiso) >= 0);
}

function accesoIniciarSesion(u){
  u.ultimoAcceso = new Date().toISOString();
  u.intentos = [];
  accesoAbrirSesion(u);
  if (typeof recargarDatosSesion === 'function') recargarDatosSesion();
}

function accesoLogin(usuario, clave){
  accesoAsegurar();
  const nom = accesoNormalizarUsuario(usuario);
  const u = ACCESO.usuarios.filter(function(x){ return x.usuario === nom; })[0];
  if (!u || !u.activo){
    return {ok:false, error:'Usuario o contraseña incorrectos.'};
  }
  const ahora = Date.now();
  u.intentos = (u.intentos || []).filter(function(t){ return ahora - t < ACCESO_BLOQUEO_MS; });
  if (u.intentos.length >= ACCESO_MAX_INTENTOS){
    return {ok:false, error:'Demasiados intentos fallidos. Espere 5 minutos antes de volver a intentar.'};
  }
  if (!accesoVerificarClave(String(clave || ''), u.clave)){
    u.intentos.push(ahora);
    accesoGuardar();
    const quedan = Math.max(0, ACCESO_MAX_INTENTOS - u.intentos.length);
    return {ok:false, error:'Usuario o contraseña incorrectos.' + (quedan <= 2 ? ' Le quedan ' + quedan + ' intento(s).' : '')};
  }
  accesoIniciarSesion(u);
  accesoRegistrar('Inició sesión', u.usuario, u);
  accesoGuardar();
  return {ok:true, usuario:accesoPublico(u)};
}

function accesoInstalar(datos){
  accesoAsegurar();
  datos = datos || {};
  if (ACCESO.usuarios.length){
    return {ok:false, error:'La cuenta administradora ya existe. Inicie sesión con ella para crear más usuarios.'};
  }
  const nombre = String(datos.nombre || '').trim();
  const apellidos = String(datos.apellidos || '').trim();
  const usuario = accesoNormalizarUsuario(datos.usuario);
  const errorN = accesoValidarNombre(nombre);
  if (errorN) return {ok:false, error:errorN};
  const errorU = accesoValidarUsuario(usuario);
  if (errorU) return {ok:false, error:errorU};
  const errorC = accesoValidarClave(datos.clave);
  if (errorC) return {ok:false, error:errorC};
  if (datos.clave2 !== undefined && String(datos.clave) !== String(datos.clave2)){
    return {ok:false, error:'Las dos contraseñas no coinciden.'};
  }
  const sal = accesoHex(accesoAleatorio(16));
  const u = {
    id:'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    nombre:nombre, apellidos:apellidos, usuario:usuario, rol:'admin', activo:true, maestro:false,
    workspace:'', sal:sal, clave:accesoHashClave(datos.clave, sal, ACCESO_ITERACIONES),
    iteraciones:ACCESO_ITERACIONES, version:1, creado:new Date().toISOString(),
    ultimoAcceso:'', intentos:[]
  };
  u.workspace = u.id;
  ACCESO.espacio = u.id;
  if (typeof datosMigrarEspacio === 'function') datosMigrarEspacio(u.workspace);
  ACCESO.usuarios.push(u);
  accesoIniciarSesion(u);
  accesoRegistrar('Creó la cuenta administradora', u.usuario, u);
  accesoGuardar();
  ACCESO_AVISO = '';
  return {ok:true, usuario:accesoPublico(u)};
}

function accesoRegistrarPublico(datos){
  accesoAsegurar();
  datos = datos || {};
  if (sesionActiva()) return {ok:false, error:'Cierre la sesión antes de registrar otra cuenta.'};
  if (!ACCESO.usuarios.length) return {ok:false, error:'Primero debe existir la cuenta administradora.'};
  const nombre = String(datos.nombre || '').trim();
  const apellidos = String(datos.apellidos || '').trim();
  const usuario = accesoNormalizarUsuario(datos.usuario);
  const errorN = accesoValidarNombre(nombre);
  if (errorN) return {ok:false, error:errorN};
  const errorA = accesoValidarApellidos(apellidos);
  if (errorA) return {ok:false, error:errorA};
  const errorCorreo = accesoValidarCorreo(usuario);
  if (errorCorreo) return {ok:false, error:errorCorreo};
  const errorU = accesoValidarUsuario(usuario);
  if (errorU) return {ok:false, error:errorU};
  const errorC = accesoValidarClave(datos.clave);
  if (errorC) return {ok:false, error:errorC};
  if (String(datos.clave) !== String(datos.clave2)){
    return {ok:false, error:'Las dos contraseñas no coinciden.'};
  }
  if (ACCESO.usuarios.some(function(u){ return u.usuario === usuario; })){
    return {ok:false, error:'Ya existe una cuenta con ese correo.'};
  }
  const sal = accesoHex(accesoAleatorio(16));
  const u = {
    id:'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    nombre:nombre, apellidos:apellidos, usuario:usuario, rol:'contador', activo:true, maestro:false,
    workspace:'', sal:sal, clave:accesoHashClave(datos.clave, sal, ACCESO_ITERACIONES),
    iteraciones:ACCESO_ITERACIONES, version:1, creado:new Date().toISOString(),
    ultimoAcceso:'', intentos:[]
  };
  u.workspace = u.id;
  if (typeof carteraSembrarBlanca === 'function') carteraSembrarBlanca(u.workspace);
  ACCESO.usuarios.push(u);
  accesoIniciarSesion(u);
  accesoRegistrar('Se registró como contador', u.usuario, u);
  accesoGuardar();
  ACCESO_AVISO = '';
  ACCESO_REGISTRO = false;
  return {ok:true, usuario:accesoPublico(u)};
}

function accesoSalir(){
  const u = accesoUsuarioActual();
  if (u) accesoRegistrar('Cerró sesión', u.usuario, u);
  SESION_ACCESO = null;
  ACCESO_REGISTRO = false;
  accesoGuardarSesion();
  ACCESO_AVISO = 'Sesión cerrada correctamente.';
  ACCESO_AVISO_TIPO = 'ok';
  try { if (typeof TAB !== 'undefined') TAB = 'panel'; } catch (e) {}
}

/* -------------------------------------------------------------- usuarios */

function accesoRegistrar(accion, detalle, actor){
  accesoAsegurar();
  if (!ACCESO) return;
  ACCESO.auditoria.push({
    fecha:new Date().toISOString(),
    actor:actor ? (actor.usuario || actor.nombre || '') : (accesoActual() ? accesoActual().usuario : ''),
    accion:String(accion || ''),
    detalle:String(detalle || '')
  });
  if (ACCESO.auditoria.length > 200) ACCESO.auditoria = ACCESO.auditoria.slice(-200);
}

function accesoAplicarMaestroFirmado(usuarioId){
  accesoAsegurar();
  if (!ACCESO) return false;
  ACCESO.usuarios.forEach(function(u){
    u.maestro = !!usuarioId && u.id === usuarioId;
    if (u.maestro){ u.rol = 'admin'; u.activo = true; }
  });
  if (SESION_ACCESO){
    const u = accesoUsuarioActual();
    if (!u || !u.activo){
      SESION_ACCESO = null;
    } else {
      SESION_ACCESO.ver = Number(u.version);
      SESION_ACCESO.maestra = !!u.maestro;
      SESION_ACCESO.expira = u.maestro ? 0 : Date.now() + ACCESO_DURACION_MS;
    }
    accesoGuardarSesion();
  }
  accesoGuardar();
  return true;
}

function accesoListarUsuarios(){
  if (!accesoPuede('usuarios')) return [];
  accesoAsegurar();
  return ACCESO.usuarios.map(accesoPublico).sort(function(a, b){
    if (a.maestro !== b.maestro) return a.maestro ? -1 : 1;
    return String(a.nombre).localeCompare(String(b.nombre), 'es');
  });
}

function accesoAuditoria(limite){
  if (!accesoPuede('usuarios')) return [];
  accesoAsegurar();
  return ACCESO.auditoria.slice(-(limite || 20)).reverse();
}

function accesoCrearUsuario(datos){
  accesoAsegurar();
  if (!accesoPuede('usuarios')) return {ok:false, error:'Solo un administrador puede crear usuarios.'};
  const actor = accesoActual();
  datos = datos || {};
  const nombre = String(datos.nombre || '').trim();
  const apellidos = String(datos.apellidos || '').trim();
  const usuario = accesoNormalizarUsuario(datos.usuario);
  const rol = ROLES_ACCESO[datos.rol] ? datos.rol : null;
  const errorN = accesoValidarNombre(nombre);
  if (errorN) return {ok:false, error:errorN};
  const errorU = accesoValidarUsuario(usuario);
  if (errorU) return {ok:false, error:errorU};
  const errorC = accesoValidarClave(datos.clave);
  if (errorC) return {ok:false, error:errorC};
  if (!rol) return {ok:false, error:'Seleccione un rol válido.'};
  if (ACCESO.usuarios.some(function(u){ return u.usuario === usuario; })){
    return {ok:false, error:'Ya existe un usuario con ese identificador.'};
  }
  const sal = accesoHex(accesoAleatorio(16));
  const u = {
    id:'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    nombre:nombre, apellidos:apellidos, usuario:usuario, rol:rol, activo:true, maestro:false,
    workspace:'',
    sal:sal, clave:accesoHashClave(datos.clave, sal, ACCESO_ITERACIONES),
    iteraciones:ACCESO_ITERACIONES, version:1, creado:new Date().toISOString(),
    ultimoAcceso:'', intentos:[]
  };
  u.workspace = u.id;
  if (typeof carteraSembrarBlanca === 'function') carteraSembrarBlanca(u.workspace);
  ACCESO.usuarios.push(u);
  accesoRegistrar('Creó un usuario', u.usuario + ' · ' + ROLES_ACCESO[rol].nombre);
  accesoGuardar();
  return {ok:true, usuario:accesoPublico(u)};
}

function accesoActualizarUsuario(id, cambios){
  if (!accesoPuede('usuarios')) return {ok:false, error:'Solo un administrador puede modificar usuarios.'};
  cambios = cambios || {};
  const actor = accesoActual();
  const u = ACCESO.usuarios.filter(function(x){ return x.id === id; })[0];
  if (!u) return {ok:false, error:'El usuario no existe.'};
  if (u.maestro){
    if (cambios.rol !== undefined && cambios.rol !== 'admin') return {ok:false, error:'La cuenta principal no puede perder el rol administrador.'};
    if (cambios.activo === false) return {ok:false, error:'La cuenta principal no puede desactivarse.'};
    if (cambios.clave !== undefined) return {ok:false, error:'La contraseña de la cuenta principal solo la cambia su titular.'};
    if (actor.id !== u.id) return {ok:false, error:'La cuenta principal solo puede modificarse desde su propia sesión.'};
  }
  if (actor.id === u.id){
    if (cambios.activo === false) return {ok:false, error:'No puede desactivar su propia sesión.'};
    if (cambios.rol !== undefined && cambios.rol !== u.rol) return {ok:false, error:'No puede cambiar su propio rol.'};
  }
  if (cambios.rol !== undefined && !ROLES_ACCESO[cambios.rol]){
    return {ok:false, error:'Rol no válido.'};
  }
  let cambio = false;
  if (cambios.nombre !== undefined){
    const nombre = String(cambios.nombre).trim();
    const err = accesoValidarNombre(nombre);
    if (err) return {ok:false, error:err};
    if (nombre !== u.nombre){ u.nombre = nombre; cambio = true; }
  }
  if (cambios.rol !== undefined && cambios.rol !== u.rol){
    const activos = ACCESO.usuarios.filter(function(x){ return x.rol === 'admin' && x.activo; });
    if (u.rol === 'admin' && activos.length <= 1) return {ok:false, error:'Debe quedar al menos un administrador activo.'};
    u.rol = cambios.rol; cambio = true;
  }
  if (cambios.activo !== undefined && cambios.activo !== u.activo){
    if (u.rol === 'admin' && u.activo){
      const activos = ACCESO.usuarios.filter(function(x){ return x.rol === 'admin' && x.activo; });
      if (activos.length <= 1) return {ok:false, error:'Debe quedar al menos un administrador activo.'};
    }
    u.activo = !!cambios.activo; u.version = Number(u.version) + 1; cambio = true;
  }
  if (!cambio) return {ok:true, usuario:accesoPublico(u)};
  accesoRegistrar('Actualizó un usuario', u.usuario + (cambios.activo === false ? ' · desactivado' : (cambios.activo === true ? ' · activado' : '')), actor);
  accesoGuardar();
  return {ok:true, usuario:accesoPublico(u)};
}

function accesoRestablecerClave(id, nueva){
  if (!accesoPuede('usuarios')) return {ok:false, error:'Solo un administrador puede restablecer contraseñas.'};
  const u = ACCESO.usuarios.filter(function(x){ return x.id === id; })[0];
  if (!u) return {ok:false, error:'El usuario no existe.'};
  if (u.maestro) return {ok:false, error:'La contraseña de la cuenta principal solo la cambia su titular.'};
  const err = accesoValidarClave(nueva);
  if (err) return {ok:false, error:err};
  const sal = accesoHex(accesoAleatorio(16));
  u.sal = sal;
  u.clave = accesoHashClave(nueva, sal, ACCESO_ITERACIONES);
  u.iteraciones = ACCESO_ITERACIONES;
  u.version = Number(u.version) + 1;
  u.intentos = [];
  if (SESION_ACCESO && SESION_ACCESO.id === u.id) SESION_ACCESO.ver = u.version;
  accesoRegistrar('Restableció una contraseña', u.usuario);
  accesoGuardar();
  if (SESION_ACCESO && SESION_ACCESO.id === u.id) accesoGuardarSesion();
  return {ok:true};
}

function accesoCambiarClave(actual, nueva){
  if (!accesoVerificarSesion()) return {ok:false, error:'Inicie sesión para cambiar su contraseña.'};
  const u = accesoUsuarioActual();
  if (!accesoVerificarClave(String(actual || ''), u.clave)){
    return {ok:false, error:'La contraseña actual no es correcta.'};
  }
  const err = accesoValidarClave(nueva);
  if (err) return {ok:false, error:err};
  const sal = accesoHex(accesoAleatorio(16));
  u.sal = sal;
  u.clave = accesoHashClave(String(nueva), sal, ACCESO_ITERACIONES);
  u.iteraciones = ACCESO_ITERACIONES;
  u.version = Number(u.version) + 1;
  u.intentos = [];
  if (SESION_ACCESO) SESION_ACCESO.ver = u.version;
  accesoRegistrar('Cambió su contraseña', u.usuario, u);
  accesoGuardar();
  accesoGuardarSesion();
  return {ok:true};
}

/* ----------------------------------------------------------- interfaz */

function accesoAvisoHTML(){
  if (!ACCESO_AVISO) return '';
  const clase = ACCESO_AVISO_TIPO === 'ok' ? 'ok' : (ACCESO_AVISO_TIPO === 'oro' ? 'oro' : 'rojo');
  return '<div class="nota ' + clase + '" style="margin-bottom:14px">' + escapar(ACCESO_AVISO) + '</div>';
}

function accesoSello(){
  return '<div class="acceso-marca"><div class="logo">R</div><div><h1>REME</h1>' +
    '<small>Ajuste por inflación · Sección 31</small></div></div>';
}

function vistaAcceso(){
  accesoAsegurar();
  const instalar = !ACCESO.usuarios.length;
  const registro = !instalar && ACCESO_REGISTRO;
  let h = '<div class="acceso-fondo"><div class="acceso-caja">';
  h += accesoSello();
  h += '<span class="acceso-etiqueta">' + (instalar ? 'PRIMER USO' : (registro ? 'NUEVA CUENTA' : 'ACCESO LOCAL')) + '</span>';
  h += '<h2>' + (instalar ? 'Cree la cuenta administradora' : (registro ? 'Cree su cuenta' : 'Ingrese a REME')) + '</h2>';
  h += '<p class="acceso-intro">' + (instalar
    ? 'Esta será la cuenta administradora del sistema. Desde ella podrá crear los demás usuarios y asignarles un rol.'
    : (registro
      ? 'Regístrese con su nombre, apellidos, correo y contraseña. Podrá descargar la plantilla, cargarla y ver el ajuste y las notas. La descarga de los resultados requiere una licencia.'
      : 'Escriba su correo y contraseña para continuar. La sesión vence a las 12 horas o al cerrar el navegador.')) + '</p>';
  h += accesoAvisoHTML();
  if (instalar){
    h += '<div class="acceso-form">' +
      '<label for="setup-nombre">Nombre completo</label>' +
      '<input id="setup-nombre" class="inp" autocomplete="given-name" maxlength="80" value="' + escapar(accesoValor('setup-nombre')) + '" placeholder="Ej.: María">' +
      '<label for="setup-apellidos">Apellidos</label>' +
      '<input id="setup-apellidos" class="inp" autocomplete="family-name" maxlength="100" value="' + escapar(accesoValor('setup-apellidos')) + '" placeholder="Ej.: Pérez González">' +
      '<label for="setup-usuario">Correo o usuario</label>' +
      '<input id="setup-usuario" class="inp" autocomplete="username" maxlength="80" value="' + escapar(accesoValor('setup-usuario')) + '" placeholder="Ej.: maria@empresa.com">' +
      '<label for="setup-clave">Contraseña</label>' +
      '<input id="setup-clave" class="inp" type="password" autocomplete="new-password" maxlength="200" placeholder="Al menos 8 caracteres y un número">' +
      '<label for="setup-clave2">Repita la contraseña</label>' +
      '<input id="setup-clave2" class="inp" type="password" autocomplete="new-password" maxlength="200">' +
      '<button class="btn primario acceso-btn" data-accion="acceso-instalar">Crear cuenta administradora</button>' +
      '</div>';
    h += '<p class="acceso-pista">El perfil <b>master</b> no se hereda: se activa con una credencial firmada por el autor. Esta cuenta administra usuarios y datos, y paga las licencias de cada entidad y ejercicio.</p>';
  } else if (registro){
    h += '<div class="acceso-form">' +
      '<label for="reg-nombre">Nombre</label>' +
      '<input id="reg-nombre" class="inp" autocomplete="given-name" maxlength="80" value="' + escapar(accesoValor('reg-nombre')) + '">' +
      '<label for="reg-apellidos">Apellidos</label>' +
      '<input id="reg-apellidos" class="inp" autocomplete="family-name" maxlength="100" value="' + escapar(accesoValor('reg-apellidos')) + '">' +
      '<label for="reg-usuario">Correo electrónico</label>' +
      '<input id="reg-usuario" class="inp" type="email" autocomplete="email" maxlength="80" value="' + escapar(accesoValor('reg-usuario')) + '" placeholder="nombre@empresa.com">' +
      '<label for="reg-clave">Contraseña</label>' +
      '<input id="reg-clave" class="inp" type="password" autocomplete="new-password" maxlength="200" placeholder="Al menos 8 caracteres y un número">' +
      '<label for="reg-clave2">Repita la contraseña</label>' +
      '<input id="reg-clave2" class="inp" type="password" autocomplete="new-password" maxlength="200">' +
      '<button class="btn primario acceso-btn" data-accion="acceso-registrar">Crear mi cuenta</button>' +
      '<button class="btn acceso-btn" data-accion="acceso-volver-login" style="margin-top:8px">Ya tengo cuenta</button>' +
      '</div>';
    h += '<p class="acceso-pista">La cuenta creada tendrá el perfil <b>Contador</b>: puede cargar datos, ver resultados y activar una licencia. No administra usuarios ni puede otorgarse el perfil master.</p>';
  } else {
    h += '<div class="acceso-form">' +
      '<label for="login-usuario">Correo o usuario</label>' +
      '<input id="login-usuario" class="inp" autocomplete="username" maxlength="80" value="' + escapar(accesoValor('login-usuario')) + '" placeholder="nombre@empresa.com">' +
      '<label for="login-clave">Contraseña</label>' +
      '<input id="login-clave" class="inp" type="password" autocomplete="current-password" maxlength="200">' +
      '<button class="btn primario acceso-btn" data-accion="acceso-login">Entrar</button>' +
      '</div>';
    h += '<p class="acceso-pista">Tras 5 intentos fallidos la cuenta se bloquea 5 minutos. Los usuarios y contraseñas son locales a este navegador; no se envían a ningún servidor.</p>';
    h += '<div class="acceso-registro-atajo"><span>¿No tiene cuenta?</span> ' +
      '<button class="btn" data-accion="acceso-registro">Crear cuenta</button></div>';
  }
  h += '<div class="acceso-pie">REME · Sección 31 NIIF para las PYMES · © 2026 Alejandro Carnevali</div>';
  h += '</div></div>';
  return h;
}

function accesoCuentaHTML(){
  const u = accesoActual();
  if (!u) return '';
  const rol = ROLES_ACCESO[u.rol];
  return '<div class="acceso-cuenta">' +
    '<div class="acceso-cuenta-nombre">' + escapar(accesoNombreCompleto(u)) + '</div>' +
    '<div class="acceso-cuenta-usuario">' + escapar(u.usuario) + '</div>' +
    '<div class="acceso-cuenta-rol">' + escapar(rol ? rol.nombre : u.rol) + (u.maestro ? ' · master' : '') + '</div>' +
    '<div class="acceso-cuenta-acciones">' +
    '<button class="btn mini" data-accion="tab" data-tab="acceso">Mi cuenta</button>' +
    '<button class="btn mini peligro" data-accion="acceso-salir">Salir</button>' +
    '</div></div>';
}

function accesoOpcionesRol(seleccionado){
  return Object.keys(ROLES_ACCESO).map(function(k){
    return '<option value="' + k + '"' + (k === seleccionado ? ' selected' : '') + '>' + escapar(ROLES_ACCESO[k].nombre) + '</option>';
  }).join('');
}

function vistaAccesoApp(){
  const u = accesoActual();
  if (!u) return vistaAcceso();
  const rol = ROLES_ACCESO[u.rol];
  const admin = accesoPuede('usuarios');
  const usuarios = admin ? accesoListarUsuarios() : [];
  const activos = usuarios.filter(function(x){ return x.activo; }).length;
  let h = '<div class="kpis">';
  h += kpi('Perfil', escapar(rol ? rol.nombre : u.rol), admin ? 'Acceso total' : (u.rol === 'contador' ? 'Edita y exporta' : 'Solo lectura'), '');
  h += kpi('Sesión', u.maestro ? 'Master firmado' : 'Usuario local', u.maestro ? 'Sesión abierta en este equipo' : 'Vence a las 12 horas', '');
  if (admin) h += kpi('Usuarios', String(usuarios.length), activos + ' activo(s)', '');
  h += '</div>';

  h += accesoAvisoHTML();

  h += '<div class="card"><header><h3>Mi cuenta</h3><div class="der">' + pill(u.maestro ? 'Master firmado' : 'Usuario', u.maestro ? 'oro' : 'ok') + '</div></header><div class="cuerpo">';
  h += '<div class="acceso-resumen">' +
    '<div><span>Nombre</span><b>' + escapar(accesoNombreCompleto(u)) + '</b></div>' +
    '<div><span>Usuario</span><b>' + escapar(u.usuario) + '</b></div>' +
    '<div><span>Rol</span><b>' + escapar(rol ? rol.nombre : u.rol) + '</b></div>' +
    '<div><span>Último acceso</span><b>' + escapar(accesoFechaHora(u.ultimoAcceso)) + '</b></div>' +
    '</div>';
  h += '<p class="ayuda">' + escapar(rol ? rol.detalle : '') + '</p>';
  h += '<div class="separador"></div><h4>Cambiar mi contraseña</h4>';
  h += '<div class="grid3">' +
    '<div class="campo"><label for="clave-actual">Contraseña actual</label><input id="clave-actual" class="inp" type="password" autocomplete="current-password" maxlength="200"></div>' +
    '<div class="campo"><label for="clave-nueva">Contraseña nueva</label><input id="clave-nueva" class="inp" type="password" autocomplete="new-password" maxlength="200"></div>' +
    '<div class="campo"><label for="clave-nueva2">Repita la nueva</label><input id="clave-nueva2" class="inp" type="password" autocomplete="new-password" maxlength="200"></div>' +
    '</div>';
  h += '<p><button class="btn primario" data-accion="acceso-cambiar-clave">Actualizar mi contraseña</button></p>';
  h += '</div></div>';

  if (admin){
    h += '<div class="card"><header><h3>Agregar usuario</h3><div class="der">' + pill('Solo administradores', 'info') + '</div></header><div class="cuerpo">';
    h += '<div class="grid2">' +
      '<div class="campo"><label for="nu-nombre">Nombre</label><input id="nu-nombre" class="inp" autocomplete="off" maxlength="80" placeholder="Ej.: Pedro"></div>' +
      '<div class="campo"><label for="nu-apellidos">Apellidos</label><input id="nu-apellidos" class="inp" autocomplete="off" maxlength="100" placeholder="Ej.: Rojas"></div>' +
      '<div class="campo"><label for="nu-usuario">Usuario o correo</label><input id="nu-usuario" class="inp" autocomplete="off" maxlength="80" placeholder="Ej.: pedro@empresa.com"></div>' +
      '<div class="campo"><label for="nu-rol">Rol</label><select id="nu-rol" class="inp">' + accesoOpcionesRol('contador') + '</select></div>' +
      '<div class="campo"><label for="nu-clave">Contraseña inicial</label><input id="nu-clave" class="inp" type="password" autocomplete="new-password" maxlength="200" placeholder="Al menos 8 caracteres y un número"></div>' +
      '</div>';
    h += '<p><button class="btn primario" data-accion="acceso-crear">Crear usuario</button></p>';
    h += '<p class="ayuda">El nuevo usuario podrá entrar desde este mismo navegador. administrador: gestiona usuarios; contador: edita y reexpresa; consulta: solo lectura y exportación.</p>';
    h += '</div></div>';

    h += '<div class="card"><header><h3>Usuarios</h3><div class="der">' + pill(String(usuarios.length), 'info') + '</div></header><div class="cuerpo sin">';
    h += '<div class="envoltura-tabla"><table class="tbl compacta"><thead><tr>' +
      '<th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Último acceso</th><th>Acciones</th></tr></thead><tbody>';
    usuarios.forEach(function(x){
      const esActual = x.id === u.id;
      const protegido = x.maestro || esActual;
      h += '<tr>' +
        '<td><b>' + escapar(accesoNombreCompleto(x)) + '</b>' + (x.maestro ? ' ' + pill('master firmado', 'oro') : '') + (esActual ? ' ' + pill('sesión actual', 'ok') : '') + '</td>' +
        '<td class="mono">' + escapar(x.usuario) + '</td>' +
        '<td>' +
        (protegido
          ? '<span class="suave">' + escapar(ROLES_ACCESO[x.rol].nombre) + '</span>'
          : '<select class="inp mini" data-accion="acceso-cambiar-rol" data-id="' + escapar(x.id) + '">' + accesoOpcionesRol(x.rol) + '</select>') +
        '</td>' +
        '<td>' + pill(x.activo ? 'Activo' : 'Inactivo', x.activo ? 'ok' : 'err') + '</td>' +
        '<td class="suave">' + escapar(accesoFechaHora(x.ultimoAcceso)) + '</td>' +
        '<td>' + (protegido
          ? '<span class="suave">' + (x.maestro ? 'Master' : 'Sesión actual') + '</span>'
          : '<button class="btn mini' + (x.activo ? ' peligro' : '') + '" data-accion="acceso-toggle" data-id="' + escapar(x.id) + '">' + (x.activo ? 'Desactivar' : 'Activar') + '</button>') +
        '</td></tr>';
    });
    h += '</tbody></table></div></div></div>';

    const restablecibles = usuarios.filter(function(x){ return !x.maestro; });
    h += '<div class="card"><header><h3>Restablecer contraseña</h3></header><div class="cuerpo">';
    if (!restablecibles.length){
      h += '<p class="ayuda">Todavía no hay usuarios distintos de la cuenta administradora.</p>';
    } else {
      h += '<div class="grid2">' +
        '<div class="campo"><label for="cr-usuario">Usuario</label><select id="cr-usuario" class="inp">' +
        restablecibles.map(function(x){ return '<option value="' + escapar(x.id) + '">' + escapar(accesoNombreCompleto(x) + ' · ' + x.usuario) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="campo"><label for="cr-clave">Contraseña nueva</label><input id="cr-clave" class="inp" type="password" autocomplete="new-password" maxlength="200" placeholder="Al menos 8 caracteres y un número"></div>' +
        '</div>';
      h += '<p><button class="btn" data-accion="acceso-restablecer">Restablecer contraseña</button></p>';
      h += '<p class="ayuda">Al restablecerla se cierra la sesión de ese usuario en los demás equipos y se borran sus intentos fallidos. La contraseña de la cuenta principal no se puede restablecer desde aquí.</p>';
    }
    h += '</div></div>';

    const eventos = accesoAuditoria(12);
    h += '<div class="card"><header><h3>Actividad reciente</h3></header><div class="cuerpo">';
    if (!eventos.length) h += '<p class="ayuda">Sin movimientos registrados.</p>';
    else {
      h += '<ul class="acceso-auditoria">';
      eventos.forEach(function(e){
        h += '<li><b>' + escapar(e.accion) + '</b> · ' + escapar(e.actor) + '<span>' + escapar(accesoFechaHora(e.fecha)) + '</span>' +
          (e.detalle ? '<em>' + escapar(e.detalle) + '</em>' : '') + '</li>';
      });
      h += '</ul>';
    }
    h += '</div></div>';
  } else {
    h += '<div class="card"><header><h3>Permisos del perfil</h3></header><div class="cuerpo"><p class="ayuda">' +
      'Su perfil ' + escapar(rol ? rol.nombre : u.rol) + ' permite ' +
      (u.rol === 'contador'
        ? 'consultar, editar los estados, reexpresar, exportar y respaldar. La creación de usuarios, los cambios de rol, las desactivaciones y el restablecimiento de contraseñas quedan reservados al administrador.'
        : 'consultar y exportar la información. Los campos y las acciones que modifican datos, usuarios o configuración están deshabilitados.') +
      '</p></div></div>';
  }
  return h;
}

/* ------------------------------------------------------------- acciones */

function accesoAccion(nombre, el){
  const valor = function(id){ return accesoValor(id); };
  const dato = function(k){ return el ? el.getAttribute('data-' + k) : null; };
  switch (nombre){
    case 'acceso-instalar': {
      const r = accesoInstalar({
        nombre:valor('setup-nombre'), apellidos:valor('setup-apellidos'), usuario:valor('setup-usuario'),
        clave:valor('setup-clave'), clave2:valor('setup-clave2')
      });
      ACCESO_AVISO = r.ok ? '' : r.error;
      ACCESO_AVISO_TIPO = 'error';
      render();
      return true;
    }
    case 'acceso-registro': {
      ACCESO_REGISTRO = !!ACCESO && ACCESO.usuarios.length > 0;
      ACCESO_AVISO = '';
      render();
      return true;
    }
    case 'acceso-volver-login': {
      ACCESO_REGISTRO = false;
      ACCESO_AVISO = '';
      render();
      return true;
    }
    case 'acceso-registrar': {
      const r = accesoRegistrarPublico({
        nombre:valor('reg-nombre'), apellidos:valor('reg-apellidos'), usuario:valor('reg-usuario'),
        clave:valor('reg-clave'), clave2:valor('reg-clave2')
      });
      ACCESO_AVISO = r.ok ? '' : r.error;
      ACCESO_AVISO_TIPO = 'error';
      if (r.ok) ACCESO_REGISTRO = false;
      render();
      return true;
    }
    case 'acceso-login': {
      const r = accesoLogin(valor('login-usuario'), valor('login-clave'));
      ACCESO_AVISO = r.ok ? '' : r.error;
      ACCESO_AVISO_TIPO = 'error';
      render();
      return true;
    }
    case 'acceso-salir': {
      accesoSalir();
      render();
      return true;
    }
    case 'acceso-cambiar-clave': {
      const nueva = valor('clave-nueva'), nueva2 = valor('clave-nueva2');
      if (nueva !== nueva2){
        ACCESO_AVISO = 'Las dos contraseñas nuevas no coinciden.';
        ACCESO_AVISO_TIPO = 'error';
      } else {
        const r = accesoCambiarClave(valor('clave-actual'), nueva);
        ACCESO_AVISO = r.ok ? 'Contraseña actualizada. Use la nueva en su próximo ingreso.' : r.error;
        ACCESO_AVISO_TIPO = r.ok ? 'ok' : 'error';
      }
      render();
      return true;
    }
    case 'acceso-crear': {
      const r = accesoCrearUsuario({
        nombre:valor('nu-nombre'), apellidos:valor('nu-apellidos'), usuario:valor('nu-usuario'),
        rol:valor('nu-rol'), clave:valor('nu-clave')
      });
      ACCESO_AVISO = r.ok ? 'Usuario «' + accesoNombreCompleto(r.usuario) + '» creado con el rol ' + ROLES_ACCESO[r.usuario.rol].nombre + '.' : r.error;
      ACCESO_AVISO_TIPO = r.ok ? 'ok' : 'error';
      render();
      return true;
    }
    case 'acceso-toggle': {
      const u = accesoListarUsuarios().filter(function(x){ return x.id === dato('id'); })[0];
      if (!u){ ACCESO_AVISO = 'El usuario no existe.'; ACCESO_AVISO_TIPO = 'error'; render(); return true; }
      const r = accesoActualizarUsuario(u.id, {activo:!u.activo});
      ACCESO_AVISO = r.ok ? 'Usuario «' + accesoNombreCompleto(u) + '» ' + (u.activo ? 'desactivado' : 'activado') + '.' : r.error;
      ACCESO_AVISO_TIPO = r.ok ? 'ok' : 'error';
      if (r.ok) accesoGuardar();
      render();
      return true;
    }
    case 'acceso-cambiar-rol': {
      const id = dato('id');
      const rol = el ? el.value : '';
      const r = accesoActualizarUsuario(id, {rol:rol});
      ACCESO_AVISO = r.ok ? 'Rol actualizado.' : r.error;
      ACCESO_AVISO_TIPO = r.ok ? 'ok' : 'error';
      if (r.ok) accesoGuardar();
      render();
      return true;
    }
    case 'acceso-restablecer': {
      const r = accesoRestablecerClave(valor('cr-usuario'), valor('cr-clave'));
      ACCESO_AVISO = r.ok ? 'Contraseña restablecida. El usuario debe ingresar con la nueva.' : r.error;
      ACCESO_AVISO_TIPO = r.ok ? 'ok' : 'error';
      render();
      return true;
    }
    default:
      return false;
  }
}

/* --------------------------------------------------------- arranque / teclado */

function accesoInit(){
  ACCESO = accesoCargar();
  SESION_ACCESO = accesoRestaurarSesion();
  if (!SESION_ACCESO && !ACCESO.usuarios.length){
    ACCESO_AVISO = '';
  }
  return SESION_ACCESO;
}

function accesoEnfocar(){
  if (typeof document === 'undefined') return;
  let id = null;
  if (!sesionActiva()){
    id = accesoHayUsuarios() ? 'login-usuario' : 'setup-nombre';
  }
  if (!id) return;
  try {
    const el = document.getElementById(id);
    if (el && el.focus) el.focus();
  } catch (e) {}
}

function accesoTecla(ev){
  if (!ev || ev.key !== 'Enter') return false;
  if (sesionActiva()) return false;
  const instalando = !accesoHayUsuarios();
  const acc = instalando ? 'acceso-instalar' : (ACCESO_REGISTRO ? 'acceso-registrar' : 'acceso-login');
  if (typeof document !== 'undefined' && document.querySelector){
    const boton = document.querySelector('[data-accion="' + acc + '"]');
    if (boton){ accesoAccion(acc, boton); return true; }
  }
  return false;
}

function accionAcceso(nombre, el){
  return accesoAccion(nombre, el);
}

/* ---------------------------------------------------------------- API */

var ACCESO_API = {
  instalar: accesoInstalar,
  registrar: accesoRegistrarPublico,
  login: accesoLogin,
  salir: accesoSalir,
  actual: accesoActual,
  listar: accesoListarUsuarios,
  crear: accesoCrearUsuario,
  actualizar: accesoActualizarUsuario,
  restablecer: accesoRestablecerClave,
  cambiarClave: accesoCambiarClave,
  puede: accesoPuede,
  sesionActiva: sesionActiva,
  auditoria: accesoAuditoria,
  roles: ROLES_ACCESO,
  vista: vistaAccesoApp,
  vistaIngreso: vistaAcceso,
  cuentaHTML: accesoCuentaHTML,
  enfocar: accesoEnfocar,
  tecla: accesoTecla,
  iniciar: accesoInit,
  aplicarMaestro: accesoAplicarMaestroFirmado
};
