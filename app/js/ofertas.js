// Pantalla de ofertas: lista a la izquierda, detalle a la derecha (en el celular, una a la vez).

import { ACCIONES, CRITERIOS, ESTADOS, GRUPOS, RAZONES, TIPOS, agregarOferta, contar, fechaCorta, filtrar, hoyEnChile, nivel, plazo, puntaje, quienes } from './nucleo.js';
import { boton, campo, dialogo, enlace, h, icono } from './dom.js';

const VACIOS = {
  decidir: 'No queda nada por decidir. En la próxima ronda llegan avisos nuevos.',
  preparar: 'Nada en preparación. Lo que marques con «Preparar» aparece aquí.',
  lista: 'Todavía no hay postulaciones listas para revisar.',
  curso: 'Aquí verás lo que ya se envió y las entrevistas.',
  archivo: 'El archivo está vacío.',
};

const numero = (p, grande) => {
  const n = puntaje(p);
  return h('span', { clase: `puntaje puntaje-${nivel(n)}${grande ? ' puntaje-grande' : ''}` }, n == null ? '–' : String(n));
};

/** Una barra de 100 partida en los cuatro criterios; cada tramo se llena según lo obtenido. */
function desglose(p) {
  if (!p.desglose) return h('p', { clase: 'suave' }, 'Sin evaluar todavía: se puntúa en la próxima ronda.');
  return h('dl', { clase: 'desglose' }, CRITERIOS.map(([k, nombre, max]) => {
    const lleno = h('span', { clase: 'lleno' });
    lleno.style.width = `${(p.desglose[k] / max) * 100}%`;
    const tramo = h('div', null, h('span', { clase: 'pista', 'aria-hidden': 'true' }, lleno),
      h('dt', null, nombre), h('dd', null, `${p.desglose[k]} de ${max}`));
    tramo.style.flexGrow = max;
    return tramo;
  }));
}

export function vistaOfertas(app) {
  const { datos, filtros } = app;
  const hoy = hoyEnChile();
  const cuentas = contar(datos.ofertas, filtros.persona);
  const filas = filtrar(datos.ofertas, { ...filtros, hoy });
  const elegida = datos.ofertas.find(o => o.id === app.ruta[1]);

  const fila = ({ o, q }) => {
    const pl = plazo(o, hoy);
    return h('li', null, h('a', { href: `#/ofertas/${o.id}`, clase: 'fila', 'aria-current': o === elegida && 'true' },
      h('span', { clase: 'fila-texto' },
        h('strong', null, o.cargo),
        h('span', { clase: 'suave' }, [o.institucion, o.renta].filter(Boolean).join(' · ')),
        h('span', { clase: `plazo plazo-${pl.urgencia}` }, pl.texto)),
      h('span', { clase: 'fila-puntajes' }, q.map(([k, p]) => h('span', null, numero(p), h('small', null, datos.personas[k]?.nombre || k))))));
  };

  const lista = h('section', { clase: 'panel-lista', 'aria-label': 'Ofertas' },
    h('div', { clase: 'grupos', role: 'group', 'aria-label': 'Estado' }, GRUPOS.map(([g, nombre]) =>
      boton([nombre, ' ', h('b', null, String(cuentas[g]))], () => app.filtrar({ grupo: g }), 'grupo', { 'aria-pressed': String(filtros.grupo === g) }))),
    h('div', { clase: 'herramientas' },
      h('input', { type: 'search', id: 'buscar', placeholder: 'Buscar', 'aria-label': 'Buscar en las ofertas', value: filtros.texto, oninput: e => app.filtrar({ texto: e.target.value }) }),
      h('select', { 'aria-label': 'Ordenar', value: filtros.orden, onchange: e => app.filtrar({ orden: e.target.value }) },
        h('option', { value: 'urgencia' }, 'Urgentes primero'), h('option', { value: 'puntaje' }, 'Mejor puntaje'), h('option', { value: 'cierre' }, 'Fecha de cierre')),
      boton([icono('mas'), h('span', null, 'Agregar')], () => nueva(app), '', { title: 'Agregar un aviso que encontraste' })),
    filas.length ? h('ul', { clase: 'filas' }, filas.map(fila))
      : h('p', { clase: 'vacio' }, filtros.texto ? `Nada calza con «${filtros.texto}» en este grupo.` : VACIOS[filtros.grupo]));

  return h('div', { clase: `dos-paneles${elegida ? ' con-detalle' : ''}` }, lista,
    elegida ? detalle(app, elegida, hoy) : h('section', { clase: 'panel-detalle sin-elegir' }, h('p', { clase: 'suave' }, 'Elige una oferta para ver qué calza, qué falta y qué hacer.')));
}

function detalle(app, o, hoy) {
  const pl = plazo(o, hoy);
  const personas = quienes(o, app.filtros.persona);
  const dato = (nombre, valor) => valor && h('div', null, h('dt', null, nombre), h('dd', null, valor));
  return h('article', { clase: 'panel-detalle', 'aria-labelledby': 'oferta-titulo' },
    h('a', { href: '#/ofertas', clase: 'volver' }, icono('volver'), 'Ofertas'),
    h('p', { clase: `plazo plazo-${pl.urgencia}` }, pl.texto),
    h('h1', { id: 'oferta-titulo', tabindex: '-1' }, o.cargo),
    h('p', { clase: 'institucion' }, o.institucion),
    o.url && h('p', null, enlace(o.url, 'Ver el aviso original', icono('fuera'))),
    o.resumen && h('p', null, o.resumen),
    h('dl', { clase: 'datos' }, dato('Renta', o.renta), dato('Lugar', o.lugar), dato('Modalidad', o.modalidad), dato('Tipo', TIPOS[o.tipo]),
      dato('Encontrada en', [o.fuente, fechaCorta(o.encontrada)].filter(Boolean).join(', ')), dato('Sobre el cierre', o.cierreNota)),
    personas.map(([k, p]) => h('section', { clase: 'persona', 'aria-label': app.datos.personas[k]?.nombre || k },
      h('header', null, numero(p, true), h('div', null, h('h2', null, app.datos.personas[k]?.nombre || k),
        h('p', { clase: 'suave' }, ESTADOS[p.estado] + (p.razon ? `: ${p.razon.toLowerCase()}` : '')))),
      desglose(p),
      (p.calza?.length || p.falta?.length) ? h('div', { clase: 'calce' },
        p.calza?.length > 0 && h('div', null, h('h3', null, 'Calza'), h('ul', { clase: 'si' }, p.calza.map(x => h('li', null, x)))),
        p.falta?.length > 0 && h('div', null, h('h3', null, 'Falta'), h('ul', { clase: 'no' }, p.falta.map(x => h('li', null, x))))) : null,
      p.estado === 'lista' && h('p', { clase: 'nota' }, 'Revisa el CV y la carta, y confirma la tanda en el chat con Claude. Nada se envía solo.'),
      h('div', { clase: 'acciones' }, (ACCIONES[p.estado] || []).map(([hacia, texto, principal]) =>
        boton(texto, () => mover(app, o, k, p.estado, hacia), principal ? 'boton-principal' : ''))),
      p.historial?.length > 0 && h('details', null, h('summary', null, 'Historial'),
        h('ol', { clase: 'historial' }, p.historial.toReversed().map(x => h('li', null, `${fechaCorta(x.fecha)}: ${ESTADOS[x.estado] || x.estado}${x.nota ? `. ${x.nota}` : ''}`)))))),
    o.requisitos?.length > 0 && h('section', null, h('h2', null, 'Lo que piden'), h('ul', { clase: 'requisitos' }, o.requisitos.map(x => h('li', null, x)))));
}

async function mover(app, o, persona, desde, hacia) {
  let razon;
  if (hacia === 'descartada') {
    const otra = h('input', { name: 'otra', maxlength: 120, autocomplete: 'off' });
    razon = await dialogo({
      titulo: '¿Por qué la descartas?', aceptar: 'Descartar',
      cuerpo: [h('p', { clase: 'suave' }, 'La razón sirve para que la próxima búsqueda traiga mejores avisos.'),
        h('fieldset', { clase: 'opciones' }, h('legend', { clase: 'oculto' }, 'Razón'), RAZONES.map((r, i) =>
          h('label', null, h('input', { type: 'radio', name: 'razon', value: r, checked: i === 0 }), r))),
        campo('Otra razón', otra)],
      enviar: f => f.get('otra').trim() || f.get('razon'),
    });
    if (!razon) return;
  }
  app.cambiarEstado({ oferta: o, persona, desde, hacia, razon });
}

async function nueva(app) {
  const personas = Object.entries(app.datos.personas);
  const datos = await dialogo({
    titulo: 'Agregar un aviso', aceptar: 'Agregar',
    cuerpo: [
      campo('Cargo', h('input', { name: 'cargo', required: true, maxlength: 140, autocomplete: 'off' })),
      campo('Institución', h('input', { name: 'institucion', required: true, maxlength: 140, autocomplete: 'off' })),
      campo('Enlace', h('input', { name: 'url', type: 'url', placeholder: 'https://', autocomplete: 'off' })),
      campo('Cierra el', h('input', { name: 'cierre', type: 'date' })),
      h('fieldset', { clase: 'opciones opciones-linea' }, h('legend', null, 'Para'), personas.map(([k, p]) =>
        h('label', null, h('input', { type: 'checkbox', name: 'personas', value: k, checked: app.filtros.persona === 'todos' || app.filtros.persona === k }), p.nombre))),
      campo('Notas', h('textarea', { name: 'notas', rows: 3, maxlength: 2000 }))],
    enviar: f => {
      const d = { ...Object.fromEntries(f), personas: f.getAll('personas'), fecha: hoyEnChile() };
      d.cargo = d.cargo.trim(); d.institucion = d.institucion.trim(); d.url = d.url.trim();
      if (!d.cargo || !d.institucion) throw new Error('Faltan el cargo o la institución.');
      if (!d.personas.length) throw new Error('Elige para quién es.');
      agregarOferta(app.datos, d);
      return d;
    },
  });
  if (datos) app.agregarOferta(datos);
}
