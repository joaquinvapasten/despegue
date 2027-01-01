import test from 'node:test';
import assert from 'node:assert/strict';
import * as n from '../app/js/nucleo.js';
import { GitHub, aBase64, deBase64 } from '../app/js/github.js';
import { cifrar, descifrar } from '../app/js/llave.js';
import { ofertasDemo, perfilDemo, versionesDemo } from '../app/js/demo.js';

const HOY = '2027-01-01';
const persona = (estado, r = 30) => ({ estado, desglose: { requisitos: r, interes: 10, condiciones: 10, probabilidad: 10 } });
const datos = () => ({ ofertas: [
  { id: 'a', cargo: 'Analista', institucion: 'Uno', cierre: '2027-03-01', personas: { ana: persona('nueva', 40), beto: persona('preparar') } },
  { id: 'b', cargo: 'Encargada de género', institucion: 'Dos', cierre: '2027-01-06', personas: { ana: persona('nueva', 5) } },
  { id: 'c', cargo: 'Cerrada', institucion: 'Tres', cierre: '2026-12-30', personas: { beto: persona('nueva') } },
] });

test('el puntaje suma los cuatro criterios y los máximos dan 100', () => {
  assert.equal(n.puntaje(persona('nueva')), 60);
  assert.equal(n.puntaje({ desglose: null }), null);
  assert.equal(n.CRITERIOS.reduce((s, c) => s + c[2], 0), 100);
});

test('plazos', () => {
  const t = cierre => n.plazo({ cierre }, HOY).texto;
  assert.equal(t('2027-01-01'), 'Cierra hoy');
  assert.equal(t('2027-01-02'), 'Cierra mañana');
  assert.equal(t('2027-01-06'), 'Cierra en 5 días');
  assert.equal(t('2027-03-03'), 'Cierra el 3 mar');
  assert.equal(t('2026-12-31'), 'Cerró ayer');
  assert.equal(t(''), 'Sin fecha de cierre');
  assert.equal(n.dias('2027-04-10', '2027-04-01'), 9, 'el cambio de hora no corre los días');
});

test('la fecha de hoy es la de Chile, no la del servidor', () => {
  assert.equal(n.hoyEnChile(new Date('2027-01-02T02:00:00Z')), '2027-01-01');
});

test('filtra por persona y grupo, con lo urgente primero', () => {
  const ids = f => n.filtrar(datos().ofertas, { grupo: 'decidir', hoy: HOY, ...f }).map(x => x.o.id);
  assert.deepEqual(ids({}), ['b', 'a', 'c']);
  assert.deepEqual(ids({ orden: 'puntaje' }), ['a', 'c', 'b']);
  assert.deepEqual(ids({ orden: 'cierre' }), ['b', 'a', 'c']);
  assert.deepEqual(ids({ persona: 'beto' }), ['c']);
  assert.deepEqual(ids({ persona: 'beto', grupo: 'preparar' }), ['a']);
  assert.deepEqual(ids({ texto: 'GENERO' }), ['b'], 'busca sin importar tildes ni mayúsculas');
  assert.equal(n.contar(datos().ofertas, 'ana').decidir, 2);
});

test('cambiar el estado no toca a la otra persona y deja historial', () => {
  const d = datos();
  const r = n.cambiarEstado(d, { id: 'a', persona: 'ana', desde: 'nueva', hacia: 'descartada', razon: 'Queda lejos', fecha: HOY });
  assert.equal(r.ofertas[0].personas.ana.estado, 'descartada');
  assert.equal(r.ofertas[0].personas.ana.razon, 'Queda lejos');
  assert.equal(r.ofertas[0].personas.ana.historial.length, 1);
  assert.equal(r.ofertas[0].personas.beto.estado, 'preparar');
  assert.equal(d.ofertas[0].personas.ana.estado, 'nueva', 'el original queda igual');
  assert.throws(() => n.cambiarEstado(r, { id: 'a', persona: 'ana', desde: 'nueva', hacia: 'preparar', fecha: HOY }), n.Conflicto);
  const v = n.cambiarEstado(r, { id: 'a', persona: 'ana', desde: 'descartada', hacia: 'nueva', fecha: HOY });
  assert.equal('razon' in v.ofertas[0].personas.ana, false);
});

test('toda acción lleva a un estado que existe y que se ve en algún grupo', () => {
  for (const [desde, acciones] of Object.entries(n.ACCIONES)) {
    for (const e of [desde, ...acciones.map(a => a[0])]) {
      assert.ok(n.ESTADOS[e]);
      assert.ok(n.GRUPOS.some(g => g[2].includes(e)), e);
    }
  }
});

test('solo se aceptan enlaces web', () => {
  for (const malo of ['javascript:alert(1)', 'data:text/html,x', 'file:///c:/', 'hola', '']) assert.equal(n.enlaceSeguro(malo), null);
  assert.equal(n.enlaceSeguro('https://bne.gob.cl/ofertas/1'), 'https://bne.gob.cl/ofertas/1');
});

test('agregar un aviso: sin repetir y con id propio', () => {
  const a = { cargo: 'Analista', institucion: 'Muni Ñuñoa', url: 'https://x.cl/1', personas: ['ana'], fecha: HOY };
  const r = n.agregarOferta(datos(), a);
  assert.equal(r.ofertas.at(-1).id, 'muni-nunoa-analista');
  assert.throws(() => n.agregarOferta(r, a), n.Conflicto);
  assert.equal(n.agregarOferta(r, { ...a, url: 'https://x.cl/2' }).ofertas.at(-1).id, 'muni-nunoa-analista-2');
  assert.throws(() => n.agregarOferta(r, { ...a, url: 'javascript:alert(1)' }));
  assert.equal(n.filtrar(r.ofertas, { persona: 'ana', grupo: 'decidir', hoy: HOY }).length, 3, 'sin puntaje también se muestra');
});

test('CV: marcar y desmarcar conserva el orden del perfil', () => {
  const perfil = { entradas: { a: { seccion: 's' }, b: { seccion: 's' }, c: { seccion: 's' }, z: { seccion: 't' } } };
  const v = { secciones: [{ id: 's', entradas: ['a', 'c'] }] };
  assert.deepEqual(n.alternarEntrada(v, perfil, 'b', true).secciones[0].entradas, ['a', 'b', 'c']);
  assert.deepEqual(n.alternarEntrada(v, perfil, 'a', false).secciones[0].entradas, ['c']);
  assert.deepEqual(n.alternarEntrada(v, perfil, 'z', true).secciones[1], { id: 't', entradas: ['z'] });
  assert.deepEqual(n.alternarEntrada(v, perfil, 'a', true), v);
});

test('CV: el PDF está al día solo si salió de los mismos archivos', () => {
  const f = { fuentes: { perfil: '1', version: '2' } };
  assert.equal(n.estadoPdf(f, '1', '2'), 'listo');
  assert.equal(n.estadoPdf(f, '1', '3'), 'compilando');
  assert.equal(n.estadoPdf({ ...f, error: 'x' }, '1', '2'), 'error');
  assert.equal(n.estadoPdf(undefined, '1', '2'), 'compilando');
});

test('marcado a trozos', () => {
  assert.deepEqual(n.trozos('a **b** *c* [d](https://e.cl)'), [{ t: 'a ' }, { t: 'b', negrita: true }, { t: ' ' }, { t: 'c', cursiva: true }, { t: ' ' }, { t: 'd', enlace: 'https://e.cl' }]);
  assert.deepEqual(n.trozos('<img onerror=x>'), [{ t: '<img onerror=x>' }]);
});

test('base64 con tildes', () => assert.equal(deBase64(aBase64('ñandú – “sí”')), 'ñandú – “sí”'));

test('la llave cifrada solo abre con la clave correcta', async () => {
  const caja = await cifrar('github_pat_prueba', 'clave de prueba', 1000);
  assert.equal(JSON.stringify(caja).includes('github_pat'), false);
  assert.equal(await descifrar(caja, 'clave de prueba'), 'github_pat_prueba');
  await assert.rejects(descifrar(caja, 'otra clave'), /no es/);
});

const respuesta = (status, cuerpo) => ({ ok: status < 400, status, json: async () => cuerpo });

test('si otra persona guardó antes, se aplica sobre lo nuevo sin perder nada', async () => {
  let remoto = { lista: ['inicio'] }, sha = 1, chocar = true;
  const gh = new GitHub({ repo: 'u/r', llave: 'x', buscar: async (url, { method, body }) => {
    if (method !== 'PUT') return respuesta(200, { encoding: 'base64', content: aBase64(JSON.stringify(remoto)), sha: String(sha) });
    if (chocar) { chocar = false; remoto.lista.push('otra persona'); sha++; }
    const b = JSON.parse(body);
    if (b.sha !== String(sha)) return respuesta(409, {});
    remoto = JSON.parse(deBase64(b.content)); sha++;
    return respuesta(200, { content: { sha: String(sha) } });
  } });
  const r = await gh.cambiar('x.json', d => ({ lista: [...d.lista, 'yo'] }), 'm');
  assert.deepEqual(r.json.lista, ['inicio', 'otra persona', 'yo']);
  assert.deepEqual(remoto.lista, ['inicio', 'otra persona', 'yo']);
});

test('no se conecta a un repositorio público', async () => {
  const con = d => new GitHub({ repo: 'u/r', llave: 'x', buscar: async () => respuesta(200, d) }).exigirPrivado();
  await con({ private: true });
  await assert.rejects(con({ private: false }), /público/);
});

test('los errores de GitHub se explican', async () => {
  const con = f => new GitHub({ repo: 'u/r', llave: 'x', buscar: f }).leer('a');
  await assert.rejects(con(async () => respuesta(401, {})), /venció/);
  await assert.rejects(con(async () => { throw new TypeError('x'); }), /conexión/);
  assert.throws(() => new GitHub({ repo: 'sin-barra', llave: 'x' }), /usuario\/nombre/);
});

test('la demostración es coherente', () => {
  const p = perfilDemo();
  for (const v of Object.values(versionesDemo())) for (const s of v.secciones) for (const e of s.entradas) assert.equal(p.entradas[e].seccion, s.id);
  for (const o of ofertasDemo().ofertas) for (const x of Object.values(o.personas)) for (const [k,, max] of n.CRITERIOS) assert.ok(x.desglose[k] <= max);
});
