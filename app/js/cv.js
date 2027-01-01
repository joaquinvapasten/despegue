// Fábrica de CV: cada logro se escribe una vez en el perfil y cada versión elige cuáles lleva.

import { alternarEntrada, estadoPdf, slug } from './nucleo.js';
import { avisar, boton, campo, dialogo, enlace, h, icono, marcado } from './dom.js';

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function vistaCV(app) {
  const personas = Object.keys(app.cvs || {});
  if (!app.cvs) return h('p', { clase: 'vacio' }, 'Cargando los CV…');
  const visibles = personas.filter(p => app.filtros.persona === 'todos' || p === app.filtros.persona);
  if (!visibles.length) {
    const nombre = app.datos.personas[app.filtros.persona]?.nombre;
    return h('p', { clase: 'vacio' }, nombre ? `El CV de ${nombre} todavía no está cargado.` : 'Todavía no hay ningún CV cargado.');
  }
  const persona = visibles.includes(app.ruta[1]) ? app.ruta[1] : visibles[0];
  const cv = app.cvs[persona];
  const orden = Object.entries(cv.versiones).sort(([, a], [, b]) => (a.json.orden || 0) - (b.json.orden || 0));
  const id = cv.versiones[app.ruta[2]] ? app.ruta[2] : orden[0]?.[0];
  const abierta = app.ruta[2] === id;

  const lista = h('section', { clase: 'panel-lista', 'aria-label': 'Versiones del CV' },
    visibles.map(p => h('div', { clase: 'grupo-cv' }, h('h2', null, app.datos.personas[p]?.nombre || p),
      h('ul', { clase: 'filas' }, Object.entries(app.cvs[p].versiones).sort(([, a], [, b]) => (a.json.orden || 0) - (b.json.orden || 0)).map(([v, { json }]) =>
        h('li', null, h('a', { href: `#/cv/${p}/${v}`, clase: 'fila', 'aria-current': p === persona && v === id && 'true' },
          h('span', { clase: 'fila-texto' }, h('strong', null, json.nombre), h('span', { clase: 'suave' }, textoPdf(app, p, v)),
            !json.aprobado && h('span', { clase: 'plazo plazo-pronto' }, 'Perfil por aprobar')))))))),
    h('p', { clase: 'suave ayuda' }, 'Cada logro se escribe una sola vez. Las versiones eligen cuáles llevan y GitHub arma el PDF.'));

  return h('div', { clase: `dos-paneles${abierta ? ' con-detalle' : ''}` }, lista, id ? editor(app, persona, id) : null);
}

const ficha = (app, p, v) => app.indice?.[`${p}/${v}`];
const situacion = (app, p, v) => estadoPdf(ficha(app, p, v), app.cvs[p].perfil.sha, app.cvs[p].versiones[v].sha);

function textoPdf(app, p, v) {
  const s = situacion(app, p, v);
  const n = ficha(app, p, v)?.paginas;
  return s === 'listo' ? `PDF al día${n ? `, ${n} ${n === 1 ? 'página' : 'páginas'}` : ''}` : s === 'error' ? 'El PDF no compiló' : 'Armando el PDF…';
}

function editor(app, persona, id) {
  const cv = app.cvs[persona];
  const clave = `${persona}/${id}`;
  const b = app.borrador?.clave === clave ? app.borrador
    : (app.borrador = { clave, version: structuredClone(cv.versiones[id].json), perfil: structuredClone(cv.perfil.json) });
  const cambio = () => !igual(b.version, cv.versiones[id].json) || !igual(b.perfil, cv.perfil.json);
  app.hayCambios = cambio;

  const pie = h('div', { clase: 'pie-guardar' });
  const pintarPie = () => pie.replaceChildren(...(cambio() ? [h('span', null, 'Cambios sin guardar'),
    boton('Deshacer', () => { app.borrador = null; app.pintar(); }),
    boton('Guardar', () => guardar(app, persona, id), 'boton-principal')] : []));

  const pdf = h('div', { clase: 'pdf' });
  const estado = situacion(app, persona, id);
  const abrirPdf = async e => {
    e.target.disabled = true;
    try {
      const url = URL.createObjectURL(await app.almacen.pdf(persona, id));
      app.pdfAbierto && URL.revokeObjectURL(app.pdfAbierto);
      app.pdfAbierto = url;
      const nombre = `CV ${cv.perfil.json.nombre} - ${cv.versiones[id].json.nombre}.pdf`;
      pdf.replaceChildren(h('div', { clase: 'acciones' }, h('a', { href: url, target: '_blank', clase: 'boton' }, 'Abrir en otra pestaña'), h('a', { href: url, download: nombre, clase: 'boton' }, 'Descargar')),
        h('iframe', { src: `${url}#navpanes=0&view=FitH`, title: nombre }));
    } catch (x) { avisar(x.message, { error: true }); e.target.disabled = false; }
  };

  const secciones = Object.entries(b.perfil.secciones).map(([s, titulo]) => {
    const todas = Object.entries(b.perfil.entradas).filter(([, e]) => e.seccion === s);
    return h('section', { clase: 'seccion-cv' }, h('header', null, h('h2', null, titulo),
      boton([icono('mas'), 'Agregar'], () => editarEntrada(app, b, null, s), 'boton-plano')),
    h('ul', null, todas.map(([k, e]) => {
      const dentro = b.version.secciones.some(x => x.entradas.includes(k));
      return h('li', { clase: dentro ? 'entrada' : 'entrada entrada-fuera' },
        h('label', null, h('input', { type: 'checkbox', checked: dentro, onchange: ev => {
          b.version = alternarEntrada(b.version, b.perfil, k, ev.target.checked);
          ev.target.closest('li').classList.toggle('entrada-fuera', !ev.target.checked);
          pintarPie();
        } }), h('span', null, h('strong', null, e.titulo || e.texto), e.fecha && h('span', { clase: 'suave' }, ` ${e.fecha}`))),
        h('div', { clase: 'entrada-texto' }, e.institucion && h('div', { clase: 'suave' }, marcado(e.institucion)), e.titulo && marcado(e.texto),
          e.pendiente && h('p', { clase: 'nota' }, e.pendiente)),
        boton([icono('editar'), h('span', { clase: 'oculto' }, `Editar ${e.titulo || 'texto'}`)], () => editarEntrada(app, b, k, s), 'boton-plano boton-icono'));
    })));
  });

  pintarPie();
  return h('article', { clase: 'panel-detalle editor' },
    h('a', { href: '#/cv', clase: 'volver' }, icono('volver'), 'Versiones'),
    h('h1', { tabindex: '-1' }, b.version.nombre),
    h('p', { clase: 'suave' }, textoPdf(app, persona, id)),
    estado === 'error' && h('p', { clase: 'error' }, ficha(app, persona, id).error),
    h('div', { clase: 'acciones' }, estado === 'listo' && boton('Ver el PDF', abrirPdf, 'boton-principal')), pdf,
    !b.version.aprobado && h('div', { clase: 'nota' }, h('p', null, 'Este perfil es un borrador hecho con datos de tu CV. Léelo y corrígelo antes de usarlo.'),
      boton('Lo leí y está bien', () => { b.version.aprobado = true; app.pintar(); })),
    campo('Titular', h('input', { value: b.version.titular, maxlength: 120, oninput: e => { b.version.titular = e.target.value; pintarPie(); } })),
    campo('Perfil', h('textarea', { rows: 5, value: b.version.perfil, oninput: e => { b.version.perfil = e.target.value; pintarPie(); } })),
    secciones, pie);
}

async function editarEntrada(app, b, id, seccion) {
  const e = id ? b.perfil.entradas[id] : { seccion, titulo: '', fecha: '', institucion: '', lugar: '', texto: '' };
  const corta = ['habilidades', 'referencias'].includes(seccion);
  const linea = (nombre, k, req) => campo(nombre, h('input', { name: k, value: e[k] || '', required: req, maxlength: 300, autocomplete: 'off' }));
  const r = await dialogo({
    titulo: id ? 'Editar' : 'Agregar al perfil', aceptar: 'Listo',
    cuerpo: [e.pendiente && h('p', { clase: 'nota' }, e.pendiente),
      linea('Título', 'titulo', seccion !== 'referencias'), !corta && linea('Fecha', 'fecha'), !corta && linea('Institución', 'institucion'), !corta && linea('Lugar', 'lugar'),
      campo('Descripción', h('textarea', { name: 'texto', rows: 7, value: e.texto || '' }), 'Usa **negrita**, *cursiva* y [texto](https://enlace). El cambio vale para todas las versiones que lleven esta entrada.'),
      e.pendiente && h('label', { clase: 'casilla' }, h('input', { type: 'checkbox', name: 'resuelto' }), 'Ya está completa')],
    enviar: f => {
      const n = { ...e };
      for (const k of ['titulo', 'fecha', 'institucion', 'lugar', 'texto']) if (f.has(k)) n[k] = f.get(k).trim();
      if (!n.titulo && !n.texto) throw new Error('Escribe al menos el título o la descripción.');
      if (f.has('resuelto')) delete n.pendiente;
      return n;
    },
  });
  if (!r) return;
  let clave = id;
  if (!clave) {
    const base = slug(r.titulo) || 'entrada';
    clave = base;
    for (let i = 2; b.perfil.entradas[clave]; i++) clave = `${base}-${i}`;
  }
  b.perfil.entradas[clave] = r;
  if (!id) b.version = alternarEntrada(b.version, b.perfil, clave, true);
  app.pintar();
}

async function guardar(app, persona, id) {
  const cv = app.cvs[persona];
  const { version, perfil } = app.borrador;
  const antes = { version: cv.versiones[id].json, perfil: cv.perfil.json };
  // Si alguien cambió lo mismo en otro teléfono, no se pisa: se avisa y se recarga.
  const reemplazar = (viejo, nuevo) => actual => {
    if (!igual(actual, viejo)) throw new Error('Este CV cambió en otro dispositivo. Copia tus textos, recarga y vuelve a intentarlo.');
    return nuevo;
  };
  const nombre = app.datos.personas[persona]?.nombre || persona;
  app.ocupado(true);
  try {
    if (!igual(perfil, antes.perfil)) cv.perfil = await app.almacen.guardarPerfil(persona, reemplazar(antes.perfil, perfil), `CV de ${nombre}: perfil`);
    if (!igual(version, antes.version)) cv.versiones[id] = await app.almacen.guardarVersion(persona, id, reemplazar(antes.version, version), `CV de ${nombre}: versión ${version.nombre}`);
    app.borrador = null;
    avisar('Guardado. El PDF estará listo en unos minutos.');
    app.esperarPdf();
  } catch (e) {
    avisar(e.message, { error: true });
  } finally {
    app.ocupado(false);
    app.pintar();
  }
}
