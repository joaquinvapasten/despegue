// Arranque, conexión y estado general.

import { AlmacenDemo, AlmacenGitHub } from './almacen.js';
import { cifrar, conexion, descifrar } from './llave.js';
import { Conflicto, ESTADOS, agregarOferta, cambiarEstado, estadoPdf, hoyEnChile } from './nucleo.js';
import { avisar, boton, campo, h, icono } from './dom.js';
import { vistaOfertas } from './ofertas.js';
import { vistaCV } from './cv.js';

const raiz = document.getElementById('app');
const BLOQUEO = 30 * 60e3;
const leerRuta = () => location.hash.replace(/^#\//, '').split('/').filter(Boolean).map(decodeURIComponent);

const app = {
  almacen: null, base: null, pendientes: [], cvs: null, indice: {}, borrador: null, hayCambios: () => false,
  ruta: leerRuta(), filtros: { persona: 'todos', grupo: 'decidir', texto: '', orden: 'urgencia' },

  /** Lo guardado más los cambios que todavía van en camino. */
  get datos() {
    return this.pendientes.reduce((d, c) => { try { return c.cambio(d); } catch { return d; } }, this.base);
  },

  filtrar(f) { Object.assign(this.filtros, f); this.pintar(); },
  ocupado(si) { raiz.toggleAttribute('inert', si); raiz.classList.toggle('ocupado', si); },

  cola: Promise.resolve(),
  guardarOfertas(cambio, mensaje) {
    const c = { cambio };
    this.pendientes.push(c);
    this.pintar();
    const turno = this.cola.then(async () => {
      try {
        const nueva = await this.almacen.cambiarOfertas(cambio, mensaje);
        this.base = nueva;
        return true;
      } catch (e) {
        avisar(e.message, { error: true });
        if (e instanceof Conflicto) this.recargar();
        return false;
      } finally {
        this.pendientes = this.pendientes.filter(x => x !== c);
        this.pintar();
      }
    });
    this.cola = turno;
    return turno;
  },

  async cambiarEstado({ oferta, persona, desde, hacia, razon }) {
    const paso = (a, b, r) => d => cambiarEstado(d, { id: oferta.id, persona, desde: a, hacia: b, razon: r, fecha: hoyEnChile() });
    const nombre = this.datos.personas[persona]?.nombre || persona;
    const ok = await this.guardarOfertas(paso(desde, hacia, razon), `${ESTADOS[hacia]}: ${oferta.cargo} (${nombre})`);
    if (ok) {
      avisar(`${ESTADOS[hacia]}: ${oferta.cargo}`, {
        accion: 'Deshacer', hacer: () => this.guardarOfertas(paso(hacia, desde), `Deshacer: ${oferta.cargo} (${nombre})`),
      });
    }
  },

  async agregarOferta(d) {
    if (await this.guardarOfertas(x => agregarOferta(x, d), `Oferta agregada a mano: ${d.cargo}`)) avisar('Aviso agregado. Se evalúa en la próxima ronda.');
  },

  async recargar() {
    try {
      const [o, c, i] = await Promise.all([this.almacen.ofertas(), this.almacen.cvs(), this.almacen.indice()]);
      Object.assign(this, { base: o, indice: i, leido: Date.now() });
      if (!this.hayCambios()) { this.cvs = c; this.borrador = null; }
      this.pintar();
      this.esperarPdf();
    } catch (e) { avisar(e.message, { error: true }); }
  },

  /** Mientras falte algún PDF, pregunta cada 15 segundos (hasta 10 minutos). */
  esperarPdf() {
    clearInterval(this.reloj);
    const faltan = () => Object.entries(this.cvs || {}).some(([p, c]) => Object.entries(c.versiones).some(([v, x]) =>
      estadoPdf(this.indice[`${p}/${v}`], c.perfil.sha, x.sha) === 'compilando'));
    if (!faltan()) return;
    const fin = Date.now() + 600e3;
    this.reloj = setInterval(async () => {
      if (Date.now() > fin || !this.almacen) return clearInterval(this.reloj);
      if (document.hidden) return;
      try {
        this.indice = await this.almacen.indice();
        if (!faltan()) { clearInterval(this.reloj); avisar('Los PDF están al día.'); }
        if (this.ruta[0] === 'cv' && !this.hayCambios()) this.pintar();
      } catch { /* se reintenta en la próxima vuelta */ }
    }, this.almacen.demo ? 2000 : 15000);
  },

  bloquear() {
    clearInterval(this.reloj);
    if (this.pdfAbierto) URL.revokeObjectURL(this.pdfAbierto);
    Object.assign(this, { almacen: null, base: null, pendientes: [], cvs: null, indice: {}, borrador: null, hayCambios: () => false, pdfAbierto: null });
    document.querySelectorAll('dialog').forEach(d => d.close());
    this.pintar();
  },

  async entrar(almacen) {
    const o = await almacen.ofertas();
    Object.assign(this, { almacen, base: o, cvs: null, leido: Date.now() });
    if (!['ofertas', 'cv'].includes(this.ruta[0])) history.replaceState(null, '', '#/ofertas');
    this.ruta = leerRuta();
    this.pintar();
    try {
      [this.cvs, this.indice] = await Promise.all([almacen.cvs(), almacen.indice()]);
      this.pintar();
      this.esperarPdf();
    } catch (e) { avisar(e.message, { error: true }); }
  },

  pintar() {
    // Se conservan el foco y el cursor para que escribir en el buscador no se corte.
    const foco = document.activeElement?.id;
    const cursor = document.activeElement?.selectionStart;
    raiz.replaceChildren(...[this.almacen ? armazon(this) : entrada(this)].flat());
    if (foco && foco !== 'app') {
      const el = document.getElementById(foco);
      el?.focus({ preventScroll: true });
      if (cursor != null && el?.setSelectionRange) el.setSelectionRange(cursor, cursor);
    }
  },
};

function armazon(a) {
  const pestaña = (id, nombre) => h('a', { href: `#/${id}`, 'aria-current': a.ruta[0] === id && 'page' }, icono(id), nombre);
  const personas = [['todos', 'Los dos'], ...Object.entries(a.datos.personas).map(([k, p]) => [k, p.nombre])];
  return [
    a.almacen.demo && h('p', { clase: 'cinta' }, 'Demostración con datos inventados. ', boton('Salir', () => { a.bloquear(); location.hash = ''; }, 'boton-plano')),
    h('header', { clase: 'barra' },
      h('a', { href: '#/ofertas', clase: 'marca' }, 'Despegue'),
      h('nav', { 'aria-label': 'Principal' }, pestaña('ofertas', 'Ofertas'), pestaña('cv', 'CV')),
      h('div', { clase: 'quien', role: 'group', 'aria-label': 'De quién' }, personas.map(([k, n]) =>
        boton(n, () => a.filtrar({ persona: k }), '', { 'aria-pressed': String(a.filtros.persona === k) }))),
      h('div', { clase: 'barra-fin' },
        boton([icono('recargar'), h('span', { clase: 'oculto' }, 'Actualizar')], async () => { await a.recargar(); avisar('Actualizado.'); }, 'boton-plano boton-icono', { title: 'Actualizar' }),
        !a.almacen.demo && boton([icono('candado'), h('span', { clase: 'oculto' }, 'Cerrar con clave')], () => {
          if (!a.hayCambios() || confirm('Hay cambios sin guardar en el CV. ¿Cerrar igual?')) a.bloquear();
        }, 'boton-plano boton-icono', { title: 'Cerrar con clave' }))),
    h('main', null, a.ruta[0] === 'cv' ? vistaCV(a) : vistaOfertas(a)),
  ].filter(Boolean);
}

function entrada(a) {
  const guardada = conexion.leer();
  const error = h('p', { clase: 'error', role: 'alert' });
  const dueño = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const nuevaLlave = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
    name: 'Despegue', description: 'App de trabajo: lee y guarda los datos', expires_in: '90', contents: 'write' })}`;

  const enviar = trabajo => async e => {
    e.preventDefault();
    const b = e.target.querySelector('[type=submit]');
    error.textContent = '';
    b.disabled = true;
    try { await trabajo(Object.fromEntries(new FormData(e.target))); } catch (x) { error.textContent = x.message; b.disabled = false; }
  };

  const abrir = enviar(async f => a.entrar(new AlmacenGitHub({ repo: guardada.repo, llave: await descifrar(guardada.caja, f.clave) })));
  const conectar = enviar(async f => {
    const repo = f.repo.trim(), llave = f.llave.trim();
    if (f.clave.length < 10) throw new Error('La clave necesita al menos 10 caracteres.');
    if (f.clave !== f.repetida) throw new Error('Las dos claves no son iguales.');
    const almacen = new AlmacenGitHub({ repo, llave });
    await almacen.exigirPrivado();
    conexion.guardar({ repo, caja: await cifrar(llave, f.clave) });
    await a.entrar(almacen);
  });

  const clave = (nombre, etiqueta, auto, ayuda) => campo(etiqueta, h('input', { name: nombre, type: 'password', required: true, autocomplete: auto }), ayuda);
  return h('main', { clase: 'entrada-app' },
    h('div', { clase: 'portada' }, h('img', { src: 'recursos/icono-192.png', alt: '', width: 56, height: 56 }), h('h1', null, 'Despegue'),
      h('p', null, 'Las ofertas que calzan contigo, puntuadas, y el CV correcto para cada una.')),
    guardada ? h('form', { onsubmit: abrir }, h('h2', null, 'Abre tus datos'),
      h('input', { type: 'text', name: 'usuario', value: guardada.repo, autocomplete: 'username', clase: 'oculto', tabindex: '-1', 'aria-hidden': 'true', readonly: true }),
      clave('clave', 'Tu clave', 'current-password'), error,
      h('button', { type: 'submit', clase: 'boton boton-principal' }, 'Abrir'),
      boton('Olvidar este dispositivo', () => { if (confirm('Se borra la llave guardada aquí. Tus datos siguen en GitHub. ¿Continuar?')) { conexion.olvidar(); a.pintar(); } }, 'boton-plano'))
      : h('form', { onsubmit: conectar }, h('h2', null, 'Conecta tu repositorio'),
        campo('Repositorio de datos', h('input', { name: 'repo', required: true, autocomplete: 'username', spellcheck: 'false', value: dueño && `${dueño}/despegue-datos`, placeholder: 'usuario/repositorio' })),
        h('p', { clase: 'suave' }, h('a', { href: nuevaLlave, target: '_blank', rel: 'noopener noreferrer' }, 'Crea una llave en GitHub', icono('fuera')),
          '. En «Repository access» elige «Only select repositories» y marca solo el de datos. En permisos, «Contents» debe decir «Read and write».'),
        clave('llave', 'Llave de GitHub', 'off', 'Parte con github_pat_'),
        clave('clave', 'Inventa una clave', 'new-password', 'Al menos 10 caracteres. Cifra la llave en este dispositivo y se pide al abrir la app.'),
        clave('repetida', 'Repite la clave', 'new-password'), error,
        h('button', { type: 'submit', clase: 'boton boton-principal' }, 'Conectar')),
    h('p', { clase: 'suave' }, '¿Solo quieres mirar? ', boton('Ver la demostración', () => a.entrar(new AlmacenDemo()), 'boton-plano')));
}

window.addEventListener('hashchange', () => {
  const antes = app.ruta;
  const nueva = leerRuta();
  if (antes[0] === 'cv' && app.hayCambios() && nueva.join('/') !== antes.join('/')) {
    if (!confirm('Hay cambios sin guardar en el CV. ¿Salir igual?')) return history.replaceState(null, '', `#/${antes.join('/')}`);
  }
  if (nueva.join('/') !== antes.join('/')) { app.borrador = null; app.hayCambios = () => false; }
  app.ruta = nueva;
  app.pintar();
  if (app.almacen) {
    window.scrollTo(0, 0);
    document.querySelector(nueva[1] ? '.panel-detalle h1' : 'main')?.focus({ preventScroll: true });
  }
});
window.addEventListener('beforeunload', e => { if (app.hayCambios() || app.pendientes.length) e.preventDefault(); });

let escondida = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { escondida = Date.now(); return; }
  if (!app.almacen || app.almacen.demo) return;
  if (Date.now() - escondida > BLOQUEO && !app.hayCambios()) app.bloquear();
  else if (Date.now() - app.leido > 60e3 && !document.querySelector('dialog')) app.recargar();
});

// Si otra página la mete dentro de un marco, no se muestra nada.
if (window.top !== window.self) raiz.textContent = 'Abre la app en su propia pestaña.';
else {
  app.pintar();
  if (app.ruta[0] === 'demo') app.entrar(new AlmacenDemo());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { /* sin él la app funciona igual, solo que necesita conexión */ });
}
