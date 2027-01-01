// Piezas de pantalla. Nunca se usa innerHTML: los avisos vienen de internet y entran siempre como texto.

import { enlaceSeguro, trozos } from './nucleo.js';

export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  let valor;
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'clase') el.className = v;
    else if (k === 'value') valor = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter(x => x != null && x !== false && x !== ''));
  if (valor !== undefined) el.value = valor;
  return el;
}

const TRAZOS = {
  ofertas: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  cv: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  candado: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  volver: 'M15 5l-7 7 7 7',
  fuera: 'M9 6H5v13h13v-4M13 5h6v6M19 5l-9 9',
  mas: 'M12 5v14M5 12h14',
  recargar: 'M19 12a7 7 0 1 1-2-5M19 4v4h-4',
  editar: 'M5 19h3L18 9l-3-3L5 16zM13 8l3 3',
};

export function icono(nombre) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('icono');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', TRAZOS[nombre]);
  s.append(p);
  return s;
}

export const boton = (texto, onclick, clase = '', props = {}) => h('button', { type: 'button', clase: `boton ${clase}`, onclick, ...props }, texto);

export function enlace(url, ...hijos) {
  const u = enlaceSeguro(url);
  return u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, ...hijos) : h('span', null, ...hijos);
}

export const marcado = texto => (texto || '').split('\n').filter(l => l.trim()).map(l => h('p', null, trozos(l).map(x =>
  x.enlace ? enlace(x.enlace, x.t) : x.negrita ? h('strong', null, x.t) : x.cursiva ? h('em', null, x.t) : x.t)));

let reloj;
/** Mensaje breve abajo, con una acción opcional como «Deshacer». */
export function avisar(texto, { accion, hacer, error = false } = {}) {
  const caja = document.getElementById('aviso');
  clearTimeout(reloj);
  const cerrar = () => caja.replaceChildren();
  caja.replaceChildren(h('div', { clase: error ? 'aviso aviso-error' : 'aviso' }, h('span', null, texto),
    accion && boton(accion, () => { cerrar(); hacer(); }, 'boton-aviso'),
    error && boton('Cerrar', cerrar, 'boton-aviso')));
  if (!error) reloj = setTimeout(cerrar, accion ? 7000 : 3500);
}

/** Abre un cuadro y espera: entrega lo que devuelva `enviar`, o null si se cierra. */
export function dialogo({ titulo, cuerpo, aceptar = 'Guardar', enviar }) {
  return new Promise(listo => {
    const error = h('p', { clase: 'error', role: 'alert' });
    let resultado = null;
    const d = h('dialog', { 'aria-labelledby': 'dlg-titulo', onclose: () => { d.remove(); listo(resultado); } },
      h('form', {
        onsubmit: e => {
          e.preventDefault();
          try {
            resultado = enviar(new FormData(e.target));
            d.close();
          } catch (x) { error.textContent = x.message; }
        },
      },
      h('h2', { id: 'dlg-titulo' }, titulo), cuerpo, error,
      h('div', { clase: 'dialogo-pie' }, boton('Cancelar', () => d.close()),
        h('button', { type: 'submit', clase: 'boton boton-principal' }, aceptar))));
    document.body.append(d);
    d.showModal();
  });
}

export const campo = (etiqueta, control, ayuda) => h('label', { clase: 'campo' }, h('span', null, etiqueta), control, ayuda && h('small', null, ayuda));
