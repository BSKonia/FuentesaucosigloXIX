/** Mesas con bancos en la calle: junto a la fachada de donde se sirve vino, y en la plaza. Dónde caben y quién se sienta. Que las hubiera: VER; cuántas y en qué sitio: INV. */
import type { Mapa, P2 } from './mapa.ts';
import { fachadas, puertaCerca, type Puerta } from './puertas.ts';
export interface Asiento { x: number; y: number; a: number; z: number }
export interface Mesa { id: number; /** De qué casa es. */ de: string; x: number; y: number; z: number; /** Hacia dónde corre a lo largo. */ a: number; /** Bancos a los dos lados, o solo contra la pared. */ doble: boolean; asientos: Asiento[]; /** Donde se pone quien sirve. */ sirve: P2 | null; naipes: boolean; /** La ocupan soldados. */ tropa: boolean }
export interface Local { id: string; puerta: P2 }
/** Medio largo y medio ancho del tablero. */ export const TABLERO = { l: 1.05, w: .36 };
const PASO = 3.5, SITIOS = [-.68, 0, .68];
/** Sitios de calle que no se pueden tapar: donde se anda y donde se saca agua. */
export interface Ocupado { nodos: readonly P2[]; otros: readonly { x: number; y: number; r: number }[]; /** Por donde van los carros de otros. */ vias?: readonly P2[][]; /** ¿Llega hasta ahí quien sirve? */ llega?: (p: P2) => boolean }
export function mesas(m: Mapa, L: Local[], centro: P2, o: Ocupado, guerra: boolean): Mesa[] {
  const r: Mesa[] = [], P = fachadas(m).p, tope = guerra ? 1 : 2;
  const lejos = (x: number, y: number, c: number, s: number, w: number): boolean => {   // rectángulo de la mesa con sus bancos
    const dentro = (q: P2, mas: number): boolean => { const dx = q[0] - x, dy = q[1] - y; return Math.abs(dx * c + dy * s) < TABLERO.l + mas && Math.abs(-dx * s + dy * c) < w + mas; };
    return !o.nodos.some((q) => dentro(q, .45)) && !P.some((p) => dentro([p.x + p.nx * .7, p.y + p.ny * .7], p.an / 2 + .55)) && !o.otros.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + 1.4) && !r.some((q) => Math.hypot(q.x - x, q.y - y) < 3.2);
  };
  // Entre el eje de la vía y la espalda de quien se sienta tiene que caber medio carro
  const enVia = (x: number, y: number, c: number, s: number, w: number): boolean => (o.vias ?? []).some((v) => v.some((q, i) => { if (Math.hypot(q[0] - x, q[1] - y) > 6) return false; const b = v[i + 1] ?? q; for (let k = 0; k < 1; k += .2) { const dx = q[0] + (b[0] - q[0]) * k - x, dy = q[1] + (b[1] - q[1]) * k - y; if (Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - TABLERO.l), Math.max(0, Math.abs(-dx * s + dy * c) - w)) < 1.9) return true; } return false; }));
  const pon = (de: string, x: number, y: number, a: number, doble: boolean, muro: 1 | -1): boolean => {
    const c = Math.cos(a), s = Math.sin(a), z = m.altura(x, y), id = r.length, asientos: Asiento[] = []; for (const l of doble ? [muro, -muro] : [muro]) for (const u of SITIOS) asientos.push({ x: x + c * u - s * l * .68, y: y + s * u + c * l * .68, a: a + (l > 0 ? -Math.PI / 2 : Math.PI / 2), z });
    let sirve: P2 | null = null; for (const u of [1.5, -1.5]) { const X = x + c * u, Y = y + s * u; if (!sirve && !m.contacto(X, Y, .3) && (!o.llega || o.llega([X, Y]))) sirve = [X, Y]; }
    const obra = m.cerrar([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]): P2 => [x + c * p * TABLERO.l - s * q * TABLERO.w, y + s * p * TABLERO.l + c * q * TABLERO.w])); if (o.llega && !(sirve && o.llega(sirve) && r.every((q) => !q.sirve || o.llega!(q.sirve)))) { m.abrir(obra); return false; } r.push({ id, de, x, y, z, a, doble, asientos, sirve, naipes: id % 3 === 1, tropa: false }); return true;
  };
  for (const l of L) {
    const p: Puerta = puertaCerca(m, l.puerta), t: P2 = [-p.ny, p.nx], a = Math.atan2(t[1], t[0]), n0 = r.length; let n = 0;
    for (let k = 0; k < 90 && n < tope; k++) { const w = (k % 2 ? -1 : 1) * (p.an / 2 + 1.7 + (k >> 1) * .3), en = (e: number, d: number): P2 => [p.x + t[0] * (w + e) + p.nx * d, p.y + t[1] * (w + e) + p.ny * d];
      if (![-.9, 0, .9].every((e) => { const [x, y] = en(e, .3); return m.contacto(x, y, .42); })) continue;   // tiene que haber pared detrás
      for (const [doble, d] of [[true, 1.32], [false, 1.02]] as const) { const [x, y] = en(0, d), fin = doble ? d + 1 : d + .4; let ok = lejos(x, y, t[0], t[1], doble ? 1 : .7);
        for (const e of [-1.05, -.5, 0, .5, 1.05]) for (let q = .5; ok && q < fin + PASO; q += .3) { const [X, Y] = en(e, q); if (m.contacto(X, Y, .24)) ok = false; } if (ok && Math.abs(m.altura(...en(-1, d)) - m.altura(...en(1, d))) > .3) ok = false;
        if (ok && enVia(x, y, t[0], t[1], doble ? .95 : .4)) ok = false;
        if (ok && o.llega && ![1.5, -1.5].some((u) => { const [X, Y] = en(u, d); return !m.contacto(X, Y, .3) && o.llega!([X, Y]); })) ok = false;
        if (ok && pon(l.id, x, y, a, doble, 1)) { n++; break; } } }
    void n0;
  }
  // En la plaza, sueltas, lejos del paso de los carros
  for (let k = 0, n = 0; k < 700 && n < (guerra ? 1 : 4); k++) { const g = k * 2.399, R = 5 + Math.sqrt(k) * 1.15, x = centro[0] + Math.cos(g) * R, y = centro[1] + Math.sin(g) * R, a = (k % 4) * .7; if (m.contacto(x, y, 1.9) || m.cercaCalle(x, y, 4.2) || m.corta(x, y, centro[0], centro[1]) || !lejos(x, y, Math.cos(a), Math.sin(a), 1) || enVia(x, y, Math.cos(a), Math.sin(a), .95)) continue; if (pon('plaza', x, y, a, true, -1)) n++; }
  if (guerra) for (const q of r) q.tropa = q.de === 'meson' || q.de === 'plaza'; return r;
}
