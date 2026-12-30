// REME · autenticación del panel master con la credencial maestra firmada.
// La misma credencial ECDSA P-256 que activa el perfil master en la aplicación.
import { createPublicKey, verify } from 'node:crypto';

export const CLAVE_PUBLICA_MAESTRA = '4af7b9742f55df65b54dbe08e7f97d605d42e3ad95724a17362166977bd1f6b7b769094ac53bc4eef4d4e2fcb593c9b50046e12479fbec5a427056b97c6faf78';

export class ErrorAutorizacion extends Error {
  constructor(mensaje = 'Se requiere la credencial maestra.') {
    super(mensaje);
    this.name = 'ErrorAutorizacion';
    this.status = 401;
  }
}

function clavePublica() {
  const hex = String(process.env.REME_LICENSE_PUBLIC_KEY || CLAVE_PUBLICA_MAESTRA).trim().toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(hex)) throw new Error('REME_LICENSE_PUBLIC_KEY no es una clave P-256 de 64 bytes en hex.');
  return createPublicKey({
    key: {
      kty: 'EC', crv: 'P-256',
      x: Buffer.from(hex.slice(0, 64), 'hex').toString('base64url'),
      y: Buffer.from(hex.slice(64, 128), 'hex').toString('base64url')
    },
    format: 'jwk'
  });
}

export function verificarCredencialMaestra(token, publicaHex = null) {
  try {
    const texto = String(token || '').trim();
    const partes = texto.split('.');
    if (partes.length !== 3 || partes[0] !== 'REME1') return { ok:false, error:'Credencial maestra con formato inválido.' };
    if (!/^[0-9a-f]+$/i.test(partes[1]) || partes[1].length % 2) return { ok:false, error:'Contenido de credencial inválido.' };
    if (!/^[0-9a-f]{128}$/i.test(partes[2])) return { ok:false, error:'Firma de credencial inválida.' };
    let key;
    if (publicaHex) {
      const hex = String(publicaHex).trim().toLowerCase();
      if (!/^[0-9a-f]{128}$/.test(hex)) return { ok:false, error:'Clave pública inválida.' };
      key = createPublicKey({
        key: {
          kty: 'EC', crv: 'P-256',
          x: Buffer.from(hex.slice(0, 64), 'hex').toString('base64url'),
          y: Buffer.from(hex.slice(64, 128), 'hex').toString('base64url')
        },
        format: 'jwk'
      });
    } else {
      key = clavePublica();
    }
    const bytes = Buffer.from(partes[1], 'hex');
    const firma = Buffer.from(partes[2], 'hex');
    const valida = verify('sha256', bytes, { key, dsaEncoding: 'ieee-p1363' }, firma);
    if (!valida) return { ok:false, error:'La firma de la credencial maestra no es válida.' };
    let payload;
    try { payload = JSON.parse(bytes.toString('utf8')); } catch (e) { return { ok:false, error:'Credencial maestra ilegible.' }; }
    if (!payload || payload.v !== 1 || payload.tipo !== 'MAESTRO') return { ok:false, error:'El código no es una credencial maestra REME.' };
    return { ok:true, payload };
  } catch (error) {
    return { ok:false, error: error && error.message ? error.message : 'No se pudo verificar la credencial.' };
  }
}

export function leerCredencial(req) {
  const auth = String(req.headers && (req.headers.authorization || req.headers.Authorization) || '').trim();
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const directa = req.headers && (req.headers['x-master-token'] || req.headers['x-reme-master-token']);
  return directa ? String(directa).trim() : '';
}

export function exigirMaestro(req) {
  const token = leerCredencial(req);
  if (!token) throw new ErrorAutorizacion('Se requiere la credencial maestra firmada.');
  const v = verificarCredencialMaestra(token);
  if (!v.ok) throw new ErrorAutorizacion(v.error);
  return v.payload;
}

export function idVerificador(payload) {
  return 'master:' + String(payload && (payload.id || payload.titular) || 'reme');
}
