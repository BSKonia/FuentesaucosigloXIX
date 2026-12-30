import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa, idx } from './comun.ts';
import { MOMENTOS, type Momento } from '../sim/campo.ts';
import { Reloj, type Ritmo } from '../sim/reloj.ts';
import { Arriero } from '../sim/arriero.ts';
import { Carro } from '../sim/carro.ts';
import { Cuadra } from '../sim/cuadra.ts';
import { Vida, type DCorral } from '../sim/vida.ts';
import { Multitud } from '../sim/multitud.ts';
import type { DCenso } from '../sim/censo.ts';
import type { DVecinos } from '../sim/vecinos.ts';
import { Trato, reparto, type DDialogos, type DTrato, type Quien } from '../sim/trato.ts';
import { guardar, lee as leePartida, restaurar } from '../sim/partida.ts';
const lee = (f: string): unknown => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8'));
const D = lee('dialogos.json') as DDialogos, T = lee('trato.json') as DTrato, R = lee('ritmo.json') as Ritmo, V = lee('vecinos.json') as DVecinos;
const crea = (momento: Momento, t?: number) => { const m = nuevoMapa(), reloj = new Reloj(R, momento); if (t !== undefined) reloj.t = t; const carro = new Carro(m, ...m.puntoEn(idx('derecha-salamanca'), 60), 0), arr = new Arriero(m), cuadra = new Cuadra(m, carro, arr), trato = new Trato(D, T, reloj, momento, cuadra.mula, carro); trato.lejos = () => 0; trato.paso(); return { m, momento, reloj, carro, arr, cuadra, trato, bestias: [cuadra.mula, cuadra.caballo] }; };
const q = (id: string, sexo: 'h' | 'm' = 'm'): Quien => ({ id, nombre: id, sexo, nino: false, semilla: id.length * 7 + id.charCodeAt(0) });

test('los textos: cuarenta personas, líneas con identificador, cortas y sin repetir', () => {
  assert.equal(D.personas.length, 40); assert.equal(new Set(D.personas.map((p) => p.id)).size, 40); const usa = [...D.personas.flatMap((p) => [p.de, p.confia]), ...Object.values(D.mias), ...Object.entries(D.comunes).flatMap(([, v]) => Array.isArray(v) ? v : Object.values(v).flat())]; for (const i of usa) assert.ok(D.lineas[i], i);
  for (const [i, l] of [...Object.entries(D.lineas), ...Object.entries(T.lineas)]) { assert.ok(l.texto && l.audio === null || typeof l.audio === 'string', i); for (const f of l.texto.split(/[.?!]+\s*/)) assert.ok(f.split(/\s+/).length <= 16, `${i}: «${f}» es larga para decirla de una vez`); }
  for (const p of D.personas) assert.ok(p.fijo ? V.vecinos.some((v) => v.id === p.id) : p.nombre && p.oficio, p.id);
});
test('los datos llevan etiqueta, y lo documentado, su ficha de HISTORIA.md', () => {
  const H = readFileSync(new URL('../HISTORIA.md', import.meta.url), 'utf8'), ids = new Set([...D.personas.map((p) => p.id)]);
  for (const s of T.sucesos) { assert.ok(['DOC', 'VER', 'INV'].includes(s.clase), s.id); if (s.clase === 'DOC') assert.ok(s.fichas.length, s.id); for (const f of s.fichas) assert.ok(H.includes(`| ${f} |`), `${s.id}: no hay ficha ${f}`); assert.ok(T.lineas[s.noticia.texto], s.id); if (s.importante) assert.ok(s.aviso, s.id); }
  for (const e of T.encargos) { assert.equal(e.clase, 'INV'); assert.ok(ids.has(e.de) && T.lineas[e.pide], e.id); for (const l of [e.desde, e.hasta]) assert.ok(l.startsWith('viaje:') ? T.salidas[l.slice(6)] : l === 'molino' || V.lugares[l], `${e.id}: ${l}`); }
  for (const m of MOMENTOS) assert.ok(T.precios[m].pan > 0);
});
test('cada nombre tiene su persona en el censo, y a cada carga se llega con el carro', () => {
  const m = nuevoMapa(), c = campo('1808-mayo'), r = new Reloj(R, '1808-mayo'), v = new Vida(m, c, []), M = new Multitud(m, c, lee('censo.json') as DCenso, (lee('corrales.json') as { corrales: DCorral[] }).corrales, r, v, []); assert.equal(reparto(D, M.gente).size, 30);
  for (const k of new Set(T.encargos.flatMap((e) => [e.desde, e.hasta]))) { if (k.startsWith('viaje:')) continue; const l = V.lugares[k] as unknown as Record<string, [number, number]>, [x, y] = T.cargas[k] ?? l.puerta ?? l.sitio; let d = 1e9; m.villa.calles.forEach((_, i) => { for (let s = 0; s < 1200; s += 2) { const p = m.puntoEn(i, s); if (!m.contacto(p[0], p[1], 1.2)) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); } }); assert.ok(d < 14, `${k}: el carro se queda a ${d.toFixed(0)} m`); }
});
test('siempre se puede acabar la charla, y nunca hay más de cinco cosas que decir', () => {
  for (const mom of MOMENTOS) { const { trato } = crea(mom, 34); for (const p of D.personas) { let s = trato.abre(q(p.id, p.sexo ?? 'h')); assert.ok(s.dice.length); for (let i = 0; i < 6; i++) { assert.ok(s.opciones.length > 0 && s.opciones.length <= 5, p.id); assert.equal(new Set(s.opciones.map((o) => o.id)).size, s.opciones.length); assert.ok(['adios', 'otra', 'ahora-no', 'nada'].includes(s.opciones.at(-1)!.id), p.id); const o = s.opciones[0]; if (o.id.startsWith('d:') || o.id === 'adios') break; s = trato.elige(o.id); } trato.deja(); } const n = trato.abre({ id: '', nombre: 'Un hombre', sexo: 'h', nino: false, semilla: 5 }); assert.ok(n.opciones.length <= 2); }
});
test('quien cumple y quien roba no reciben el mismo trato, y se corre la voz', () => {
  const { trato, reloj, carro } = crea('1808-mayo', 31); const c0 = carro.carga, b0 = trato.e.bolsa;
  trato.abre(q('petra')); trato.elige('trabajo'); trato.elige('acepto'); trato.deja(); assert.equal(trato.carga()?.que, 'cargar'); trato.cargar(); assert.ok(carro.carga > c0); assert.equal(trato.carga()?.que, 'descargar'); trato.descargar(); assert.equal(carro.carga, c0); assert.ok(trato.e.bolsa > b0); assert.equal(trato.nivel('petra'), 'costumbre');
  trato.abre(q('ines')); trato.elige('trabajo'); trato.elige('acepto'); trato.deja(); trato.cargar(); const cuantos = (): number => Object.keys(trato.e.recuerdos).length, antes = cuantos();
  for (let i = 0; i < 24 * 6; i++) { reloj.t += 1; trato.paso(); } assert.equal(trato.encargo(), null); assert.equal(carro.carga, c0); assert.equal(trato.nivel('ines'), 'rechazo'); assert.ok(cuantos() > antes, 'nadie más se ha enterado');
  const a = trato.abre(q('ines')); assert.deepEqual(a.opciones.map((o) => o.id), ['adios']); assert.match(a.dice[0].texto, /nada que hablar|tu camino|perdido/); trato.deja(); assert.ok(trato.abre(q('petra')).opciones.length > 2);
  trato.deja(); trato.e.cosas.pan = 3; assert.equal(trato.abre(q('ines')).opciones[0].id, 'perdon');
});
test('los favores se olvidan antes que los agravios, y nadie guarda más de ocho recuerdos', () => {
  const { trato, reloj } = crea('1808-mayo', 31); trato.recordar('blas', 'favor', 1.5); trato.recordar('gil', 'agravio', -1.5); reloj.t += 24 * 40; assert.equal(trato.nivel('blas'), 'desconfianza'); assert.equal(trato.nivel('gil'), 'rechazo'); for (let i = 0; i < 20; i++) trato.recordar('juana', `cosa ${i}`, .1 * i); assert.ok(trato.e.recuerdos.juana.length <= 8); assert.ok(trato.e.recuerdos.juana.some((m) => m.que === 'cosa 19'));
});
test('los cántaros se rompen, y una mentira se acaba sabiendo', () => {
  const { trato, reloj } = crea('1812-junio', 34); trato.abre(q('teresa')); trato.elige('trabajo'); trato.elige('acepto'); trato.deja(); trato.cargar(); for (let i = 0; i < 4; i++) trato.golpe(true); const b = trato.e.bolsa; assert.match(trato.descargar(), /nada/); assert.equal(trato.e.bolsa, b);
  trato.recordar('lucas', 'amigo', 1); trato.e.oidas.push('prestamo'); trato.abre(q('lucas', 'h')); const n = trato.nivel('lucas'); trato.elige('exagero'); trato.deja(); reloj.t += 60; trato.paso(); assert.notEqual(trato.nivel('lucas'), n); assert.match(trato.abre(q('lucas', 'h')).dice.map((d) => d.texto).join(' '), /no era verdad|No era así/);
});
test('una semana en el mesón se corta sola al llegar una noticia grave', () => {
  const { trato, bestias, reloj } = crea('1812-junio', 20); const s = trato.quedarse(7, bestias); assert.ok(s.cortado && s.horas < 24 * 3, `${s.horas} h`); assert.match(s.textos.join(' '), /franceses/); const t = reloj.t; const u = trato.quedarse(1, bestias); assert.ok(!u.cortado || /coja/.test(u.textos.join(' ')), u.textos.join(' ')); assert.ok(reloj.t > t && reloj.hora > 4 && reloj.hora < 6.51);
  for (const b of bestias) assert.ok(b.energia > .9 && b.sed < .3); const c = crea('1808-mayo', 20); c.trato.e.bolsa = 3; const p = c.trato.quedarse(7, c.bestias); assert.ok(p.cortado, 'sin dinero no se queda una semana');
});
test('ir y volver de Toro lleva de dos a cinco días, y la carga se entrega', () => {
  for (const mom of MOMENTOS) for (let d = 0; d < 8; d++) { const { trato, bestias, reloj, carro } = crea(mom, 32 + d * 24), c0 = carro.carga; trato.abre(q('teresa')); if (trato.elige('trabajo').opciones.length && trato.encargo() === null) trato.elige('acepto'); trato.deja(); if (trato.encargo()?.hasta !== 'viaje:toro') { trato.e.encargo = { id: 'vino-toro', estado: 'aceptado', hasta: reloj.t + 96, roto: 0 }; } trato.cargar(); const dia = reloj.dia, s = trato.viaje('toro', bestias), n = reloj.dia - dia; assert.ok(n >= 2 && n <= 5, `${n} días`); assert.equal(carro.carga, c0); assert.equal(trato.encargo(), null); assert.match(s.textos.join(' '), /Entregaste/); }
});
test('la mula coja se cura con ungüento, en la fragua o con días', () => {
  for (const k of ['curar', 'fragua', 'días']) { const { trato, reloj, cuadra } = crea('1808-mayo', 34); trato.e.mala = reloj.t; trato.paso(); assert.ok(cuadra.mula.energia <= .3); if (k === 'curar') { trato.e.cosas.remedio = 1; assert.ok(trato.curar()); } else if (k === 'fragua') { trato.abre(q('fermin', 'h')); trato.elige('mula'); trato.deja(); } else { reloj.t += 100; trato.paso(); } assert.equal(trato.e.mala, null, k); }
});
test('la partida se guarda y vuelve igual; lo que no es una partida, no entra', () => {
  const a = crea('1812-junio', 40); a.trato.recordar('blas', 'favor', 1.5); a.trato.e.cosas.pan = 2; a.carro.x += 3; a.cuadra.mula.sed = .7; const s = JSON.stringify(guardar(a)), p = leePartida(s)!; assert.ok(p); const b = crea('1812-junio', 5); restaurar(p, b); assert.equal(JSON.stringify(guardar(b)), s); assert.equal(b.trato.nivel('blas'), 'costumbre'); for (const x of [null, '', '{}', '[]', s.replace('"v":1', '"v":9'), s.replace(/"t":[\d.]+/, '"t":null')]) assert.equal(leePartida(x), null);
});
test('en el paseo no hay dinero, encargos ni sobresaltos', () => {
  const { trato, reloj } = crea('1808-mayo', 34); trato.libre = true; for (const p of D.personas) { const o = trato.abre(q(p.id)).opciones.map((x) => x.id); for (const k of ['trabajo', 'compra', 'dormir', 'posada', 'viaje', 'mula', 'regalo']) assert.ok(!o.includes(k), `${p.id}: ${k}`); trato.deja(); } for (let i = 0; i < 24 * 30; i++) { reloj.t++; assert.equal(trato.paso().length, 0); }
});
test('tres días seguidos: trabajo, sueño y vecinos que me tratan distinto', () => {
  const g = crea('1808-mayo', 7), { trato, reloj, bestias, arr } = g; let cortes = 0; void arr;
  for (let dia = 0; dia < 3; dia++) { for (const id of ['petra', 'gil', 'fermin', 'juana', 'blas']) { trato.abre(q(id, id === 'petra' || id === 'juana' ? 'm' : 'h')); if (!trato.encargo()) { const s = trato.elige('noticias'); if (s.opciones.some((o) => o.id === 'trabajo')) { trato.elige('trabajo'); trato.elige('acepto'); } } trato.deja(); if (trato.carga()?.que === 'cargar') { trato.cargar(); reloj.t += 1; trato.paso(); trato.descargar(); } } reloj.t = reloj.dia * 24 + 21; trato.paso(); if (trato.quedarse(1, bestias).cortado) { cortes++; trato.quedarse(1, bestias); } }
  assert.ok(reloj.dia >= 3); const n = D.personas.map((p) => trato.nivel(p.id)); assert.ok(n.filter((x) => x !== 'desconfianza').length >= 2, n.join(' ')); assert.ok(trato.e.bolsa > T.bolsa - 6); void cortes;
});
