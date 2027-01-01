// Reglas de la app, sin pantalla ni red: todo lo de este archivo se prueba con `npm test`.

export const CRITERIOS = [
  ['requisitos', 'Requisitos', 40],
  ['interes', 'Interés', 20],
  ['condiciones', 'Condiciones', 20],
  ['probabilidad', 'Probabilidad', 20],
];

export const ESTADOS = {
  nueva: 'Por decidir',
  preparar: 'En preparación',
  lista: 'Lista para enviar',
  enviada: 'Enviada',
  entrevista: 'Entrevista',
  lograda: 'Lograda',
  cerrada: 'Cerrada',
  descartada: 'Descartada',
};

export const GRUPOS = [
  ['decidir', 'Por decidir', ['nueva']],
  ['preparar', 'En preparación', ['preparar']],
  ['lista', 'Listas', ['lista']],
  ['curso', 'En curso', ['enviada', 'entrevista', 'lograda']],
  ['archivo', 'Archivo', ['descartada', 'cerrada']],
];

// Desde cada estado, qué se puede hacer: [estado nuevo, texto del botón, es la acción principal].
export const ACCIONES = {
  nueva: [['preparar', 'Preparar', true], ['descartada', 'Descartar']],
  preparar: [['nueva', 'Volver a por decidir'], ['descartada', 'Descartar']],
  lista: [['enviada', 'Ya la envié', true], ['preparar', 'Pedir cambios'], ['descartada', 'Descartar']],
  enviada: [['entrevista', 'Me llamaron a entrevista', true], ['cerrada', 'No resultó']],
  entrevista: [['lograda', 'Quedé', true], ['cerrada', 'No resultó']],
  lograda: [['entrevista', 'Volver a entrevista']],
  cerrada: [['nueva', 'Reabrir']],
  descartada: [['nueva', 'Reabrir']],
};

export const RAZONES = ['No cumplo un requisito', 'Paga poco', 'Queda lejos', 'No me interesa', 'Ya cerró'];
export const TIPOS = { empleo: 'Empleo', honorarios: 'Honorarios', consultoria: 'Consultoría' };

export const puntaje = p => p?.desglose ? CRITERIOS.reduce((s, [k]) => s + (Number(p.desglose[k]) || 0), 0) : null;
export const nivel = n => n == null ? 'sin' : n >= 75 ? 'alto' : n >= 50 ? 'medio' : 'bajo';

export function hoyEnChile(ahora = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago' }).format(ahora);
}

export function dias(fecha, hoy) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return null;
  return Math.round((Date.parse(fecha) - Date.parse(hoy)) / 864e5);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fechaCorta = f => /^\d{4}-\d{2}-\d{2}/.test(f || '') ? `${+f.slice(8, 10)} ${MESES[+f.slice(5, 7) - 1]}` : '';

export function plazo(oferta, hoy) {
  const d = dias(oferta.cierre, hoy);
  if (d == null) return { texto: 'Sin fecha de cierre', urgencia: 'nada' };
  if (d < 0) return { texto: d === -1 ? 'Cerró ayer' : `Cerró el ${fechaCorta(oferta.cierre)}`, urgencia: 'vencida' };
  if (d === 0) return { texto: 'Cierra hoy', urgencia: 'ya' };
  if (d === 1) return { texto: 'Cierra mañana', urgencia: 'ya' };
  if (d <= 7) return { texto: `Cierra en ${d} días`, urgencia: d <= 3 ? 'ya' : 'pronto' };
  return { texto: `Cierra el ${fechaCorta(oferta.cierre)}`, urgencia: 'nada' };
}

/** Personas de la oferta que calzan con el filtro y el grupo. */
export function quienes(oferta, persona, grupo) {
  const estados = GRUPOS.find(g => g[0] === grupo)?.[2];
  return Object.entries(oferta.personas || {}).filter(([k, p]) =>
    (persona === 'todos' || k === persona) && (!estados || estados.includes(p.estado)));
}

export function filtrar(ofertas, { persona = 'todos', grupo, texto = '', orden = 'urgencia', hoy }) {
  const plano = t => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const busca = plano(texto).trim();
  const filas = ofertas
    .map(o => ({ o, q: quienes(o, persona, grupo) }))
    .filter(({ o, q }) => q.length && (!busca || plano([o.cargo, o.institucion, o.lugar, o.resumen].join(' ')).includes(busca)))
    .map(f => ({ ...f, max: Math.max(...f.q.map(([, p]) => puntaje(p) ?? -1)), d: dias(f.o.cierre, hoy) }));
  const porPuntaje = (a, b) => b.max - a.max || a.o.cargo.localeCompare(b.o.cargo);
  const lejos = f => f.d == null || f.d < 0 ? Infinity : f.d;
  const urgente = f => f.d != null && f.d >= 0 && f.d <= 7;
  const ordenes = {
    puntaje: porPuntaje,
    cierre: (a, b) => lejos(a) === lejos(b) ? porPuntaje(a, b) : lejos(a) - lejos(b),
    urgencia: (a, b) => urgente(b) - urgente(a) || (urgente(a) ? a.d - b.d : 0) || porPuntaje(a, b),
  };
  return filas.sort(ordenes[orden] || ordenes.urgencia);
}

export function contar(ofertas, persona) {
  return Object.fromEntries(GRUPOS.map(([g]) => [g, ofertas.filter(o => quienes(o, persona, g).length).length]));
}

export class Conflicto extends Error {}

/** Devuelve una copia con el estado cambiado. `desde` evita pisar un cambio hecho en otro teléfono. */
export function cambiarEstado(datos, { id, persona, desde, hacia, fecha, razon, nota }) {
  const copia = structuredClone(datos);
  const p = copia.ofertas.find(o => o.id === id)?.personas?.[persona];
  if (!p) throw new Conflicto('Esa oferta ya no está en la lista.');
  if (p.estado !== desde) throw new Conflicto(`Alguien ya la cambió a «${ESTADOS[p.estado] || p.estado}».`);
  p.estado = hacia;
  if (hacia === 'descartada' && razon) p.razon = razon; else delete p.razon;
  p.historial = [...(p.historial || []), { fecha, estado: hacia, por: 'app', ...(nota || razon ? { nota: nota || razon } : {}) }];
  return copia;
}

export const slug = t => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

export function enlaceSeguro(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null;
  } catch { return null; }
}

/** Oferta que alguien encontró y anota a mano; queda sin puntaje hasta que se evalúe. */
export function agregarOferta(datos, { cargo, institucion, url, cierre, notas, personas, fecha }) {
  const copia = structuredClone(datos);
  const enlace = url ? enlaceSeguro(url) : '';
  if (enlace === null) throw new Error('El enlace debe partir con https://');
  if (enlace && copia.ofertas.some(o => o.url === enlace)) throw new Conflicto('Ese aviso ya está en la lista.');
  const base = slug(`${institucion} ${cargo}`) || 'oferta';
  let id = base;
  for (let i = 2; copia.ofertas.some(o => o.id === id); i++) id = `${base}-${i}`;
  copia.ofertas.push({
    id, cargo, institucion, lugar: '', modalidad: '', tipo: 'empleo', renta: '', publicada: '', encontrada: fecha,
    cierre: cierre || '', cierreNota: '', fuente: 'Agregada a mano', url: enlace, resumen: notas || '', requisitos: [],
    personas: Object.fromEntries(personas.map(p => [p, { estado: 'nueva', desglose: null, calza: [], falta: [] }])),
  });
  return copia;
}

// ---- CV ----

/** Marca o desmarca una entrada en una versión del CV, respetando el orden del perfil. */
export function alternarEntrada(version, perfil, id, incluir) {
  const copia = structuredClone(version);
  const sec = perfil.entradas[id].seccion;
  let s = copia.secciones.find(x => x.id === sec);
  if (!incluir) {
    if (s) s.entradas = s.entradas.filter(x => x !== id);
    return copia;
  }
  if (!s) copia.secciones.push(s = { id: sec, entradas: [] });
  if (s.entradas.includes(id)) return copia;
  const orden = Object.keys(perfil.entradas);
  const i = s.entradas.findIndex(x => orden.indexOf(x) > orden.indexOf(id));
  s.entradas.splice(i < 0 ? s.entradas.length : i, 0, id);
  return copia;
}

/** ¿El PDF guardado salió de estos mismos archivos? */
export function estadoPdf(ficha, shaPerfil, shaVersion) {
  if (!ficha || ficha.fuentes?.perfil !== shaPerfil || ficha.fuentes?.version !== shaVersion) return 'compilando';
  return ficha.error ? 'error' : 'listo';
}

/** Separa **negrita**, *cursiva* y [texto](enlace) en trozos, para mostrarlos sin usar HTML. */
export function trozos(t) {
  const marca = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*(.+?)\*\*|\*(.+?)\*/g;
  const r = [];
  let pos = 0;
  for (const m of (t || '').matchAll(marca)) {
    if (m.index > pos) r.push({ t: t.slice(pos, m.index) });
    r.push(m[1] ? { t: m[1], enlace: m[2] } : m[3] ? { t: m[3], negrita: true } : { t: m[4], cursiva: true });
    pos = m.index + m[0].length;
  }
  if (pos < (t || '').length) r.push({ t: t.slice(pos) });
  return r;
}
