// La llave de GitHub se guarda cifrada con una clave que solo conoce la persona.
// Sin cifrar existe nada más que en la memoria de la página, mientras la app está abierta.

const ITERACIONES = 600_000;
const GUARDADA = 'despegue:conexion';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function derivar(clave, sal, iteraciones) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function cifrar(texto, clave, iteraciones = ITERACIONES) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await derivar(clave, sal, iteraciones);
  const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(texto));
  return { v: 1, iteraciones, sal: b64(sal), iv: b64(iv), datos: b64(datos) };
}

export async function descifrar(caja, clave) {
  const k = await derivar(clave, bytes(caja.sal), caja.iteraciones);
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(caja.iv) }, k, bytes(caja.datos)));
  } catch {
    throw new Error('Esa clave no es. Intenta de nuevo.');
  }
}

export const conexion = {
  leer() { try { return JSON.parse(localStorage.getItem(GUARDADA)); } catch { return null; } },
  guardar(c) { localStorage.setItem(GUARDADA, JSON.stringify(c)); },
  olvidar() { localStorage.removeItem(GUARDADA); },
};
