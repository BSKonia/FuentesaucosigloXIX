/** Dónde tiene cada casa su puerta. Lo usan el dibujo, para abrir el hueco, y los vecinos, para entrar y salir. */
import type { Mapa, P2 } from './mapa.ts';
import { CUADRAS, PORTAL } from './plumillas.ts';
import { hueco } from './hueco.ts';
export const az = (x: number, y: number): number => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
export interface Vano { s: number; an: number; de: number; al: number; que: 'puerta' | 'porton' }
export interface Fachada { tapada: boolean; portico: boolean; vano: Vano | null }
/** Punto del umbral, dirección hacia la calle, ancho, alto y altura del umbral. */
export interface Puerta { x: number; y: number; nx: number; ny: number; an: number; al: number; z: number; porton: boolean }
const hechas = new WeakMap<Mapa, { f: Fachada[][]; p: Puerta[] }>();
/** Se calcula una vez, antes de que pozos y árboles añadan obstáculos. */
export function fachadas(m: Mapa): { f: Fachada[][]; p: Puerta[] } {
  const ya = hechas.get(m); if (ya) return ya; const p: Puerta[] = [], sop = m.villa.soportales ?? [];
  const B = m.villa.casas.map((c) => [Math.min(...c.p.map((q) => q[0])), Math.max(...c.p.map((q) => q[0])), Math.min(...c.p.map((q) => q[1])), Math.max(...c.p.map((q) => q[1]))]);
  /** ¿Cae el punto dentro de otra casa? Las del parcelario se tocan: esa pared es medianera y no se ve. */
  const enOtra = (ic: number, x: number, y: number): boolean => m.villa.casas.some((c, k) => { const b = B[k]; if (k === ic || x < b[0] || x > b[1] || y < b[2] || y > b[3]) return false; let d = false; for (let i = 0, j = c.p.length - 1; i < c.p.length; j = i++) { const [u, v] = c.p[i], [w, z] = c.p[j]; if (v > y !== z > y && x < (w - u) * (y - v) / (z - v) + u) d = !d; } return d; });
  const f = m.villa.casas.map((c, ic) => {
    if (c.id === 'santa-maria' || c.id === 'san-juan') return []; const alt = c.p.map((q) => m.altura(q[0], q[1])), z0 = Math.min(...alt) - .6, z1 = alt.reduce((a, b) => a + b) / alt.length + c.h, piedra = !!c.id && c.id !== 'molino', p0 = p.length; let puertas = 0;
    // Primero las paredes que dan a una calle: ahí van las puertas. Luego, las de patios y callejones
    const N = c.p.length, deCalle = c.p.map((a, i) => { const b = c.p[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = m.cercaCalle((a[0] + b[0]) / 2 + (b[1] - a[1]) / l * 2, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * 2, 9); return !!k && ((k.x - (a[0] + b[0]) / 2) * (b[1] - a[1]) - (k.y - (a[1] + b[1]) / 2) * (b[0] - a[0])) / l > .5; }), o: Fachada[] = [];
    for (const i of c.p.map((_, i) => i).sort((i, j) => +deCalle[j] - +deCalle[i] || i - j)) o[i] = ((a: P2): Fachada => {
      const b = c.p[(i + 1) % c.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nx = ty, ny = -tx, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ciega = (s: number): boolean => enOtra(ic, a[0] + tx * s + nx * .7, a[1] + ty * s + ny * .7);
      const portico = sop.some(([u, q]) => { const L = Math.hypot(q[0] - u[0], q[1] - u[1]), t = ((mx - u[0]) * (q[0] - u[0]) + (my - u[1]) * (q[1] - u[1])) / L, e = Math.abs((mx - u[0]) * (q[1] - u[1]) - (my - u[1]) * (q[0] - u[0])) / L; return t > -2 && t < L + 2 && e < 3; });
      // Bajo el soportal los postes quedan cerca: no son un muro que tape la fachada
      const tapada = l < 1.2 || [.06, .25, .5, .75, .94].every((q) => ciega(l * q)) || !!(portico ? m.contacto(mx + nx * .6, my + ny * .6, .4) : m.contacto(mx + nx * 1.3, my + ny * 1.3, 1.1)) || !m.cercaCalle(mx + nx, my + ny, 1) && m.corta(mx + nx * .4, my + ny * .4, mx + nx * 2.6, my + ny * 2.6);
      let v: Vano | null = null; if (tapada || l <= 2.6 || c.h <= 2.6) return { tapada, portico, vano: v };
      const r = az(mx, my), k = Math.max(1, Math.floor(l / 3.1));
      if (c.id === 'convento') { if (l > 9 && puertas++ < 2) v = { s: l / 2, an: 1.7, de: .05, al: 2.9, que: 'porton' }; }
      else if (piedra) { if (puertas < 2) { puertas++; v = { s: l * ((k >> 1) + .5) / k, an: l > 9 ? 2 : 1.4, de: .03, al: 2.6, que: l > 9 ? 'porton' : 'puerta' }; } }
      else if (puertas < 2 || r > .6 || l > 12 && deCalle[i]) { puertas++; v = r > .7 && l > 5 ? { s: l * (.35 + r * .25), an: 2.3, de: .02, al: 2.45, que: 'porton' } : { s: l * (.25 + r * .5), an: 1.05 + r * .2, de: .04, al: 1.98, que: 'puerta' }; }
      if (ic === PORTAL.casa && i === PORTAL.lado) v = { s: PORTAL.s + 4.4, an: 1.05, de: .04, al: 1.98, que: 'puerta' };   // al lado del portal abierto, no dentro
      if (v && [-.5, 0, .5].some((q) => ciega(v!.s + v!.an * q))) { const w = v, s = [.5, .4, .6, .3, .7, .2, .8, .12, .88].map((q) => l * q).find((s) => s - w.an / 2 > .4 && s + w.an / 2 < l - .4 && ![-.5, 0, .5].some((q) => ciega(s + w.an * q))); if (s === undefined) { v = null; puertas--; } else v = { ...w, s }; }
      if (v) { const x = a[0] + tx * v.s, y = a[1] + ty * v.s, su = Math.max(z0 + .1, m.altura(x + nx * .3, y + ny * .3)), z = su + v.de; if (v.s - v.an / 2 > .35 && v.s + v.an / 2 < l - .35 && z + v.al < z1 - .32 && !(portico && z + v.al > su + 2.5)) p.push({ x, y, nx, ny, an: v.an, al: v.al, z, porton: v.que === 'porton' }); else v = null; }
      return { tapada, portico, vano: v };
    })(c.p[i]);
    // Si por ninguna de sus puertas cabe una vivienda, se corre una por la fachada hasta donde quepa
    if ((!c.id || c.id === 'silleria') && ic !== PORTAL.casa && !CUADRAS.includes(ic) && p.length > p0 && !p.slice(p0).some((q) => hueco(m, ic, q))) {
      let hecho = false; for (let i = 0; i < N && !hecho; i++) { const v = o[i].vano; if (!v) continue; const a = c.p[i], b = c.p[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nx = ty, ny = -tx, k = p.findIndex((q, j) => j >= p0 && Math.hypot(q.x - a[0] - tx * v.s, q.y - a[1] - ty * v.s) < .01); if (k < 0) continue;
        for (let d = .5; d < l && !hecho; d += .5) for (const s of [v.s + d, v.s - d]) { if (s - v.an / 2 < .4 || s + v.an / 2 > l - .4 || [-.5, 0, .5].some((q) => enOtra(ic, a[0] + tx * (s + v.an * q) + nx * .7, a[1] + ty * (s + v.an * q) + ny * .7))) continue; const x = a[0] + tx * s, y = a[1] + ty * s, su = Math.max(z0 + .1, m.altura(x + nx * .3, y + ny * .3)), z = su + v.de; if (z + v.al >= z1 - .32 || o[i].portico && z + v.al > su + 2.5 || m.contacto(x + nx * .8, y + ny * .8, .45)) continue; const q = { ...p[k], x, y, z }; if (hueco(m, ic, q)) { p[k] = q; o[i].vano = { ...v, s }; hecho = true; break; } } }
    }
    return o;
  });
  for (const v of m.villa.iglesias ?? []) if (v.que === 'nave') { const a = v.p[3], b = v.p[0], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, sm = v.de === 'santa-maria'; p.push({ x, y, nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l, an: sm ? 2.3 : 2, al: sm ? 3.3 : 3, z: (sm ? m.altura(a[0], a[1]) : m.altura(x, y)) + .1, porton: true }); }
  const o = { f, p }; hechas.set(m, o); return o;
}
export const puertaCerca = (m: Mapa, [x, y]: P2): Puerta => fachadas(m).p.reduce((a, b) => Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a);
