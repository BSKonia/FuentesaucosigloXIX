/** La partida guardada: el reloj, el carro, los animales, lo que llevo y lo que recuerdan de mí. */
import type { Arriero } from './arriero.ts';
import type { Bestia } from './bestia.ts';
import type { Momento } from './campo.ts';
import type { Carro } from './carro.ts';
import type { Cuadra } from './cuadra.ts';
import type { EstadoGuerra, Guerra } from './alto.ts';
import type { EstadoManada, Manada } from './manada.ts';
import type { Reloj } from './reloj.ts';
import type { EstadoTrato, Trato } from './trato.ts';
interface Animal { x: number; y: number; a: number; energia: number; sed: number; confianza: number }
export interface Partida { v: 1; momento: Momento; t: number; lento: boolean; carro: { x: number; y: number; a: number; carga: number; enganchada: boolean }; yo: { x: number; y: number; a: number; enCarro: boolean }; mula: Animal; caballo: Animal; atado: boolean; guardados: boolean; trato: EstadoTrato; sin?: { mula: boolean; caballo: boolean; carro: boolean }; manada?: EstadoManada; guerra?: EstadoGuerra; perro?: string }
interface Mundo { momento: Momento; reloj: Reloj; carro: Carro; arr: Arriero; cuadra: Cuadra; trato: Trato; manada?: Manada; guerra?: Guerra }
const saca = (b: Bestia): Animal => ({ x: b.x, y: b.y, a: b.a, energia: b.energia, sed: b.sed, confianza: b.confianza });
export const guardar = (m: Mundo): Partida => ({ v: 1, momento: m.momento, t: m.reloj.t, lento: m.reloj.lento, carro: { x: m.carro.x, y: m.carro.y, a: m.carro.a, carga: m.carro.carga, enganchada: m.carro.enganchada }, yo: { x: m.arr.x, y: m.arr.y, a: m.arr.a, enCarro: m.arr.enCarro }, mula: saca(m.cuadra.mula), caballo: saca(m.cuadra.caballo), atado: m.cuadra.atado, guardados: m.cuadra.guardados, trato: m.trato.guarda(), sin: { ...m.cuadra.sin }, manada: m.manada?.guarda(), guerra: m.guerra?.guarda() });
/** Comprueba que un texto es una partida de este juego. */
export function lee(s: string | null): Partida | null {
  if (!s) return null; try { const p = JSON.parse(s) as Partida, n = (...v: unknown[]): boolean => v.every((x) => typeof x === 'number' && Number.isFinite(x)); return p.v === 1 && ['1808-mayo', '1812-junio', '1812-julio'].includes(p.momento) && n(p.t, p.carro?.x, p.carro?.y, p.carro?.a, p.carro?.carga, p.yo?.x, p.yo?.y, p.yo?.a, p.mula?.x, p.mula?.y, p.mula?.a, p.caballo?.x, p.caballo?.y, p.caballo?.a, p.trato?.bolsa) && typeof p.trato.recuerdos === 'object' ? p : null; } catch { return null; }
}
export function restaurar(p: Partida, m: Mundo): void {
  const { carro: c, arr, cuadra, reloj } = m; reloj.t = p.t; reloj.lento = p.lento; c.x = p.carro.x; c.y = p.carro.y; c.a = p.carro.a; c.v = 0; c.carga = p.carro.carga; c.asentar(1); cuadra.colocar(); if (p.sin) Object.assign(cuadra.sin, p.sin); if (p.manada) m.manada?.restaura(p.manada); m.guerra?.restaura(p.guerra); c.enganchada = p.carro.enganchada; cuadra.atado = p.atado; cuadra.guardados = m.trato.guardados = !!p.guardados;
  for (const [b, a] of [[cuadra.mula, p.mula], [cuadra.caballo, p.caballo]] as const) { b.poner(a.x, a.y, a.a); b.energia = a.energia; b.sed = a.sed; b.confianza = a.confianza; } arr.montado = null; arr.enCarro = p.yo.enCarro && c.enganchada; arr.x = p.yo.x; arr.y = p.yo.y; arr.a = p.yo.a; m.trato.restaura(p.trato);
}
