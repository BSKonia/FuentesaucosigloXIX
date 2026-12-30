/** Alguien que juega solo la historia de 1800. Lo usan las pruebas de los tres personajes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campo, nuevoMapa } from './comun.ts';
import { CasasAbiertas, type DInterior } from '../sim/interiores.ts';
import { Mision, type DMision, type Guardado, type Quienes } from '../sim/mision.ts';
import { enemigos } from '../sim/combate.ts';
import { Multitud } from '../sim/multitud.ts';
import { Reloj } from '../sim/reloj.ts';
import { Vida, type Figura } from '../sim/vida.ts';
import type { P2 } from '../sim/mapa.ts';
const lee = (f: string): never => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url)).toString()) as never;
export const D = lee('mision1800.json') as DMision;
/** Dado repetible. */
export const dado = (s: number) => (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
export const m = nuevoMapa(), ca = campo('1812-junio'), r = new Reloj(lee('ritmo.json'), '1812-junio', true), vida = new Vida(m, ca, (lee('vida.json') as { hitos: never[] }).hitos), mu = new Multitud(m, ca, lee('censo.json'), (lee('corrales.json') as { corrales: never[] }).corrales, r, vida), A = new CasasAbiertas(m, (lee('interiores.json') as { interiores: DInterior[] }).interiores, mu, vida, [120, 9, 151]);
export const interior = (id: string) => A.fijas.find((i) => i.d.id === id)!;
for (const i of A.fijas) i.cierra(false);
/** Alguien que juega solo: va al objetivo por las calles, habla, escoge y tira a lo que ve. */
export function juega(q: Quienes, prefiere: string[], semilla: number, tope = 2400): { M: Mision; seg: number; guardados: Guardado[]; mal: string[]; caidas: number; lineas: string[] } {
  const yo = { x: 672, y: 500, z: 0, v: 0, corre: false, pie: true }, guardados: Guardado[] = [], mal: string[] = [], lineas: string[] = []; let sala = '', leer = 0, ruta: P2[] | null = null, k = 0, meta = '', caidas = 0, hablaT = 0, piensa = 0;
  const M: Mision = new Mision(D, q, { mapa: m, vida, red: mu.red, campo: ca, interior, yo: () => yo, di: (t) => { lineas.push(t); }, relata: (l) => { lineas.push(...l); leer = l.length * 3; }, ocupado: () => leer > 0, coloca: (x, y) => { yo.x = x; yo.y = y; yo.z = m.pie(x, y); ruta = null; sala = ''; if (m.contacto(x, y, .2)) mal.push(`colocado en un muro ${x.toFixed(0)},${y.toFixed(0)}`); }, caballo: () => {}, luz: () => {}, recoge: () => {}, guia: () => { ruta = null; }, sala: () => sala, enCasa: () => false, infierno: { arriba: [711, 377], abajo: [711, 378], pon: () => {} }, guarda: (g) => { guardados.push({ ...g }); } }, dado(semilla));
  M.empieza(0); const dt = 1 / 10, C = M.combate; let seg = 0; const gen = (f: Figura | null, id = '', sirve?: string) => ({ id, nombre: 'x', sexo: 'h' as const, nino: false, semilla: f?.n ?? 1, ...(sirve ? { sirve } : {}) }) as never;
  const habla = (f: Figura, id = '', sirve?: string): void => { M.con = f; let p = M.abre(gen(f, id, sirve)); for (let i = 0; i < 6 && p.opciones.length; i++) { const o = [...prefiere, ...p.opciones.map((x) => x.texto)].map((t) => p.opciones.find((x) => x.texto === t)).find(Boolean)!; p = M.escoge(o.id); } hablaT = 3; };
  const V: Figura = { ...vida.vecino('hombre', 'prueba'), n: 5, x: 0, y: 0 }; vida.figuras.pop(); let v = 0;
  for (; seg < tope && !M.acabada; seg += dt) {
    if (leer > 0) leer -= dt; if (hablaT > 0) hablaT -= dt; if (M.paso(dt)) { caidas++; M.repite(); if (caidas > 14) { mal.push('cae demasiadas veces'); break; } continue; } C.sucesos.length = 0; vida.ruidos.length = 0; yo.v = 0; if (leer > 0) continue;
    // Hablar con quien toque
    const O = M.objetivo, t = (id: string): boolean => O === D.lineas[id].texto; if (hablaT <= 0) { if (t('ob-pregunta')) habla({ ...V, n: v }, `v${v++}`); else if (t('ob-roba')) { const w = v++ % 3; habla({ ...V, n: 40 + v }, `r${v}`, w === 1 ? 'abacera' : undefined); if (w === 2) M.hechos.casa ??= 1; } else if (t('ob-infierno')) sala = 'Bodega del Infierno'; else for (const [ob, n] of [['ob-amezaga', 'Domingo de Amézaga'], ['ob-periquillo', 'El Periquillo'], ['ob-jornal', 'El capataz'], ['ob-siega', ''], ['ob-posada', 'El hombre de la faja roja'], ['ob-vuelve', 'El hombre de la faja roja'], ['ob-gochicoa', 'Gochicoa'], ['ob-cabo', 'El cabo'], ['ob-vende', 'El encubridor']] as const) if (n && t(ob)) { const f = vida.figuras.find((x) => x.nombre === n && !x.bando); if (f) habla(f); else mal.push(`falta ${n}`); if (ob === 'ob-vende') sala = ''; } }
    const a = M.accion(); if (a) a.hace();
    // Pelear
    if (C.yo.bando && !M.quieta) { let b = null as null | { x: number; y: number; z: number; d: number }; for (const p of C.gente) if (enemigos(C.yo.bando, p.bando) && C.enPie(p)) { const d = Math.hypot(p.f.x - yo.x, p.f.y - yo.y); if (d < 45 && (!b || d < b.d) && C.ve(yo.x, yo.y, p.f.x, p.f.y)) b = { x: p.f.x, y: p.f.y, z: p.f.z, d }; } if (b) { if (C.yo.carga <= 0 && (piensa += dt) > .8) { piensa = 0; C.dispara([yo.x, yo.y, yo.z + 1.6], [(b.x - yo.x) / b.d, (b.y - yo.y) / b.d, (b.z + 1.1 - yo.z - 1.6) / b.d]); } if (!t('ob-huye') && !t('ob-huye-m')) continue; } }
    // Andar hacia el objetivo; en la fonda, y si no hay sitio al que ir, quieto
    const d = M.destino; if (d) { const g = `${d.x},${d.y}`; if (g !== meta || !ruta) { meta = g; ruta = mu.red.ruta([yo.x, yo.y], [d.x, d.y]); k = 1; if (!ruta) { if (!mu.red.libre([d.x, d.y], [d.x + .1, d.y], .25)) mal.push(`${d.nombre} está en un muro`); ruta = [[yo.x, yo.y], [d.x, d.y]]; } } const p = ruta?.[k] ?? (Math.hypot(d.x - yo.x, d.y - yo.y) > .4 ? [d.x, d.y] as P2 : null); if (p) { const e = Math.hypot(p[0] - yo.x, p[1] - yo.y), s = Math.min(e, 2.6 * dt); if (e < .2) k++; else { yo.x += (p[0] - yo.x) / e * s; yo.y += (p[1] - yo.y) / e * s; yo.v = 2.6; yo.z = m.pie(yo.x, yo.y); } } if (t('ob-losa')) { const [x, y] = interior('santa-maria').xy(0, 6); if (Math.hypot(d.x - yo.x, d.y - yo.y) < 1) { yo.x = x; yo.y = y; } } }
    else if (!(C.yo.bando && !M.quieta)) continue; else { const e = C.gente.filter((p) => enemigos(C.yo.bando!, p.bando) && C.enPie(p))[0]; if (e && Math.round(seg * 10) % 10 === 0 && !t('ob-aguanta') && !t('ob-asalta')) { ruta = mu.red.ruta([yo.x, yo.y], [e.f.x, e.f.y]); const p = ruta?.[1]; if (p) { const g = Math.hypot(p[0] - yo.x, p[1] - yo.y) || 1, s = Math.min(g, 2.6); yo.x += (p[0] - yo.x) / g * s; yo.y += (p[1] - yo.y) / g * s; } ruta = null; } }
  }
  const o = { M, seg, guardados, mal, caidas, lineas }; return o;
}
export const T = (id: string): string => D.lineas[id].texto;
export const prueba = (q: Quienes, nombre: string, pref: string[], semillas = [3, 77]): void => { for (const s of semillas) test(`${nombre} (${s}): llega al final, y Amézaga cae siempre`, () => {
const R = juega(q, pref, s); console.log(nombre, `${(R.seg / 60).toFixed(1)} min`, 'caídas', R.caidas, 'dinero', R.M.dinero, 'escapan', R.M.hechos.escapan ?? '-'); assert.ok(R.M.acabada, `se queda en «${R.M.titulo}»: ${R.M.objetivo} ${R.mal}`); assert.deepEqual(R.mal, []); assert.ok(R.lineas.includes(T(q === 'miñon' ? 'minon-3-b-1' : q === 'bandolero' ? 'banda-3-b-1' : 'mili-3-b-1')), 'sin emboscada'); assert.ok(R.lineas.includes(T('nota-4'))); if (R.M.hechos.escapan !== undefined) assert.equal(R.M.hechos.escapan, 2); assert.deepEqual(R.guardados.map((g) => g.escena).filter((x, i, l) => l[i - 1] !== x), [...D.escenas[q].keys(), -1]); R.M.recogeTodo(); assert.equal(vida.figuras.filter((f) => f.bando || f.hito === 'mision').length, 0);
}); };
