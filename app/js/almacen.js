// De dónde salen los datos: el repositorio privado o la demostración. Las pantallas no notan la diferencia.

import { GitHub } from './github.js';
import { ofertasDemo, perfilDemo, versionesDemo } from './demo.js';

const OFERTAS = 'datos/ofertas.json';

export class AlmacenGitHub {
  demo = false;
  constructor(config) { this.gh = new GitHub(config); }

  exigirPrivado() { return this.gh.exigirPrivado(); }
  async ofertas() { return (await this.gh.leer(OFERTAS)).json; }
  async cambiarOfertas(cambio, mensaje) { return (await this.gh.cambiar(OFERTAS, cambio, mensaje)).json; }

  /** Perfil y versiones de cada persona que ya tiene CV cargado. */
  async cvs() {
    const personas = (await this.gh.carpeta('cv')).filter(x => x.type === 'dir').map(x => x.name);
    return Object.fromEntries(await Promise.all(personas.map(async p => {
      const archivos = (await this.gh.carpeta(`cv/${p}`)).filter(x => x.name.endsWith('.json'));
      const [perfil, ...versiones] = await Promise.all([
        this.gh.leer(`perfil/${p}.json`), ...archivos.map(a => this.gh.leer(`cv/${p}/${a.name}`))]);
      return [p, { perfil, versiones: Object.fromEntries(archivos.map((a, i) => [a.name.slice(0, -5), versiones[i]])) }];
    })));
  }

  guardarPerfil(persona, cambio, mensaje) { return this.gh.cambiar(`perfil/${persona}.json`, cambio, mensaje); }
  guardarVersion(persona, v, cambio, mensaje) { return this.gh.cambiar(`cv/${persona}/${v}.json`, cambio, mensaje); }

  async indice() {
    try {
      return (await this.gh.leer('salida/indice.json')).json;
    } catch (e) {
      if (e.estado === 404) return {};
      throw e;
    }
  }

  async pdf(persona, v) {
    return new Blob([await this.gh.archivo(`salida/${persona}/${v}.pdf`)], { type: 'application/pdf' });
  }
}

/** Datos inventados, solo en memoria: al recargar la página vuelven a cero. */
export class AlmacenDemo {
  demo = true;
  #ofertas = ofertasDemo();
  #n = 1;
  #cv = { antonia: {
    perfil: { json: perfilDemo(), sha: 'p0' },
    versiones: Object.fromEntries(Object.entries(versionesDemo()).map(([k, json]) => [k, { json, sha: `v-${k}` }])),
  } };
  #indice = {};
  constructor() { this.#compilar(); }

  #compilar() {
    for (const [p, { perfil, versiones }] of Object.entries(this.#cv)) {
      for (const [v, { sha }] of Object.entries(versiones)) {
        this.#indice[`${p}/${v}`] = { fuentes: { perfil: perfil.sha, version: sha }, paginas: 1 };
      }
    }
  }

  async ofertas() { return structuredClone(this.#ofertas); }
  async cambiarOfertas(cambio) { this.#ofertas = cambio(structuredClone(this.#ofertas)); return structuredClone(this.#ofertas); }
  async cvs() { return structuredClone(this.#cv); }

  #guardar(caja, cambio) {
    caja.json = cambio(structuredClone(caja.json));
    caja.sha = `d${this.#n++}`;
    setTimeout(() => this.#compilar(), 4000);
    return structuredClone(caja);
  }
  async guardarPerfil(persona, cambio) { return this.#guardar(this.#cv[persona].perfil, cambio); }
  async guardarVersion(persona, v, cambio) { return this.#guardar(this.#cv[persona].versiones[v], cambio); }
  async indice() { return structuredClone(this.#indice); }
  async pdf() { throw new Error('En la demostración no hay PDF: los compila GitHub en el repositorio privado.'); }
}
