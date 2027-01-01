// Lee y escribe el repositorio privado con la API de GitHub. Cada cambio queda como un commit.

const API = 'https://api.github.com';

export class ErrorGitHub extends Error {
  constructor(mensaje, estado) { super(mensaje); this.estado = estado; }
}

const MENSAJES = {
  401: 'La llave no sirve o venció. Crea una nueva en GitHub y vuelve a conectarte.',
  403: 'GitHub no dejó hacer esto: la llave no tiene permiso o se hicieron demasiadas consultas.',
  404: 'No encuentro ese archivo o repositorio. Revisa el nombre y que la llave tenga acceso a él.',
};

export const aBase64 = texto => {
  let s = '';
  for (const b of new TextEncoder().encode(texto)) s += String.fromCharCode(b);
  return btoa(s);
};
export const deBase64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

export class GitHub {
  constructor({ repo, llave, buscar = (...a) => fetch(...a) }) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new ErrorGitHub('El repositorio se escribe como usuario/nombre.');
    this.repo = repo;
    this.llave = llave;
    this.buscar = buscar;
  }

  async pedir(ruta, { aceptar = 'application/vnd.github+json', ...opciones } = {}) {
    let r;
    try {
      r = await this.buscar(`${API}/repos/${this.repo}${ruta}`, {
        cache: 'no-store',
        ...opciones,
        headers: { Accept: aceptar, Authorization: `Bearer ${this.llave}`, 'X-GitHub-Api-Version': '2022-11-28',
          ...(opciones.body && { 'Content-Type': 'application/json' }) },
      });
    } catch {
      throw new ErrorGitHub('No hay conexión con GitHub. Revisa internet e intenta de nuevo.', 0);
    }
    if (!r.ok) throw new ErrorGitHub(MENSAJES[r.status] || `GitHub respondió con un error (${r.status}).`, r.status);
    return r;
  }

  /** Los datos son personales: la app no trabaja con un repositorio que cualquiera pueda ver. */
  async exigirPrivado() {
    if (!(await (await this.pedir('')).json()).private) {
      throw new ErrorGitHub('Ese repositorio es público y cualquiera vería tus datos. Déjalo privado en GitHub antes de conectarte.');
    }
  }

  ruta(archivo) { return '/contents/' + archivo.split('/').map(encodeURIComponent).join('/'); }

  async leer(archivo) {
    const d = await (await this.pedir(this.ruta(archivo))).json();
    // Sobre 1 MB la API entrega el archivo sin contenido: se pide aparte.
    const b64 = d.encoding === 'base64' ? d.content : (await (await this.pedir(`/git/blobs/${d.sha}`)).json()).content;
    return { json: JSON.parse(deBase64(b64)), sha: d.sha };
  }

  async carpeta(ruta) {
    try {
      return await (await this.pedir(this.ruta(ruta))).json();
    } catch (e) {
      if (e.estado === 404) return [];
      throw e;
    }
  }

  async archivo(ruta) {
    return (await this.pedir(this.ruta(ruta), { aceptar: 'application/vnd.github.raw+json' })).blob();
  }

  /**
   * Aplica `cambio` sobre la versión más reciente y la guarda. Si otra persona guardó entremedio,
   * vuelve a leer y lo aplica de nuevo, así que ningún cambio ajeno se pierde.
   */
  async cambiar(archivo, cambio, mensaje) {
    for (let intento = 1; ; intento++) {
      const { json, sha } = await this.leer(archivo);
      const nuevo = cambio(json);
      const body = JSON.stringify({ message: mensaje, sha, content: aBase64(JSON.stringify(nuevo, null, 2) + '\n') });
      try {
        const r = await (await this.pedir(this.ruta(archivo), { method: 'PUT', body })).json();
        return { json: nuevo, sha: r.content.sha };
      } catch (e) {
        if (e.estado !== 409 || intento === 4) throw e;
        await new Promise(ok => setTimeout(ok, 300 * intento));
      }
    }
  }
}
