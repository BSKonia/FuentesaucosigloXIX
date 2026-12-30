/** Las familias de la villa: quién vive en cada casa, qué edad tiene y de qué vive. Todo sorteado, siempre igual. */
import { hueco } from './hueco.ts';
import { azar } from './campo.ts';
import type { Caminos } from './caminos.ts';
import type { Mapa } from './mapa.ts';
import { fachadas, type Puerta } from './puertas.ts';
export interface DOficio { n: number; sexo: 'h' | 'm'; que: string; gesto: string; clase: string; nota: string; taller?: boolean; tienda?: string; ropa?: string }
export interface DCenso { nota: string; familias: number; personas: number; oficios: Record<string, DOficio> }
export interface Hogar { id: number; puerta: Puerta; nudo: number; /** Sitio para estar a la puerta. */ banco: { x: number; y: number; a: number } }
export interface Alma { id: number; sexo: 'h' | 'm'; edad: number; oficio: string; hogar: Hogar }
export const CASERO = 'casa', LABRADOR = 'labrador', CRIO = 'crío', ANCIANO = 'anciano';
/** Casas con puerta a la calle a la que se llega andando. */
export function hogares(m: Mapa, c: Caminos): Hogar[] {
  const o: Hogar[] = [], F = fachadas(m), P = F.p, usadas = new Set<string>();
  for (const [i, k] of m.villa.casas.entries()) {
    if (k.id && k.id !== 'silleria') continue; const xs = k.p; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of xs) { x0 = Math.min(x0, x - .1); x1 = Math.max(x1, x + .1); y0 = Math.min(y0, y - .1); y1 = Math.max(y1, y + .1); }
    const suyas = P.filter((p) => { if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return false; for (let j = 0; j < xs.length; j++) { const [ax, ay] = xs[j], [bx, by] = xs[(j + 1) % xs.length], l = Math.hypot(bx - ax, by - ay), t = ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / l; if (t > 0 && t < l && Math.abs((p.x - ax) * (by - ay) - (p.y - ay) * (bx - ax)) / l < .02) return true; } return false; });
    if (suyas.length > 1) { const q = suyas.map((p) => [p, hueco(m, i, p) ? 0 : 1] as const).sort((a, b) => a[1] - b[1]); suyas.splice(0, suyas.length, ...q.map((e) => e[0])); }   // se vive por la puerta que tiene casa detrás
    for (const p of suyas) { const k0 = `${p.x.toFixed(1)},${p.y.toFixed(1)}`; if (usadas.has(k0) || !m.cercaCalle(p.x + p.nx, p.y + p.ny, 12)) continue; const n = c.nudo([p.x + p.nx, p.y + p.ny], 25); if (n < 0) continue; usadas.add(k0);
      let b = { x: p.x + p.nx * .8, y: p.y + p.ny * .8, a: Math.atan2(p.ny, p.nx) }; for (const e of [1.1, -1.1, 1.6, -1.6]) { const x = p.x + p.nx * .7 - p.ny * (e + Math.sign(e) * p.an * .4), y = p.y + p.ny * .7 + p.nx * (e + Math.sign(e) * p.an * .4); if (!m.contacto(x, y, .4)) { b = { x, y, a: b.a }; break; } } o.push({ id: i, puerta: p, nudo: n, banco: b }); break; }
  } return o;
}
export function censar(d: DCenso, H: Hogar[], plaza: [number, number]): Alma[] {
  const o: Alma[] = [], libre = new Set(H), quien = Object.entries(d.oficios), lejos = (h: Hogar): number => Math.hypot(h.puerta.x - plaza[0], h.puerta.y - plaza[1]), orden = [...H].sort((a, b) => azar(a.id, 301) - azar(b.id, 301)), porPlaza = [...H].sort((a, b) => lejos(a) - lejos(b));
  const oficios: string[] = quien.flatMap(([k, q]) => new Array<string>(q.n).fill(k)); let id = 0; const alta = (sexo: 'h' | 'm', edad: number, oficio: string, hogar: Hogar): void => { o.push({ id: id++, sexo, edad: Math.round(edad), oficio, hogar }); };
  // Las tiendas, cerca de la plaza; los talleres, repartidos
  for (let f = 0; f < d.familias; f++) {
    const of = oficios[f] ?? LABRADOR, q = d.oficios[of], lista = q?.tienda && of !== 'panadera' ? porPlaza : orden; let h = lista.find((x) => libre.has(x)); if (h) libre.delete(h); else h = orden[f % orden.length]; const r = (n: number): number => azar(f, 310 + n);
    const viuda = q?.sexo !== 'h' && r(0) < .09, e = 24 + r(1) * 34; if (!viuda) alta('h', e, q?.sexo === 'h' ? of : LABRADOR, h); if (of !== 'clerigo') alta('m', e - 1 - r(2) * 5, q?.sexo === 'm' ? of : viuda ? 'hilandera' : CASERO, h); if (r(3) < .24) alta(r(4) < .42 ? 'h' : 'm', 62 + r(5) * 16, ANCIANO, h);
  }
  for (let k = 0; o.length < d.personas; k++) { const f = Math.floor(azar(k, 330) * o.length * .999), p = o[f]; if (p.edad < 24 || p.edad > 60 || p.oficio === 'clerigo') continue; const e = 1 + Math.pow(azar(k, 331), 1.25) * 19; alta(azar(k, 332) < .51 ? 'h' : 'm', e, e < 14 ? CRIO : azar(k, 332) < .51 ? LABRADOR : CASERO, p.hogar); }
  return o;
}
