/** Lo que saca a la calle una tienda para que se la reconozca: tabla pintada, y género bajo un toldo donde hay sitio. INV, con base en la costumbre. */
import type { Mapa, P2 } from './mapa.ts';
import type { Multitud } from './multitud.ts';
import { puertaCerca, type Puerta } from './puertas.ts';
export interface Escaparate { que: string; puerta: Puerta; rotulo: string; /** A qué lado de la puerta va la tabla. */ tabla: 1 | -1; /** Centro del género a lo largo de la fachada, si cabe. */ genero: number | null; /** Su medio ancho. */ l: number; /** Bajo un soportal la tabla cuelga de la viga, entre dos pilares: a lo largo de la fachada y hacia fuera. */ viga: { w: number; d: number } | null }
const ROTULO: Record<string, string> = { abacera: 'ABACERÍA', carnicero: 'CARNICERÍA', panadera: 'PAN', boticario: 'BOTICA' };
/** Fondo de lo que se saca, y medio ancho: primero holgado; donde no cabe, dos sacos. */ const FONDO = .62, ANCHOS = [.72, .45];
export function escaparates(m: Mapa, mu: Multitud, locales: readonly { id: string; puerta: P2 }[] = []): Escaparate[] {
  const pil = m.pilares(), viga = (p: Puerta): Escaparate['viga'] => { const L = pil.map(([x, y]) => ({ w: -(x - p.x) * p.ny + (y - p.y) * p.nx, d: (x - p.x) * p.nx + (y - p.y) * p.ny })).filter((q) => q.d > .5 && q.d < 4.2 && Math.abs(q.w) < 6).sort((a, b) => a.w - b.w); let r: Escaparate['viga'] = null, g = 9; for (let i = 1; i < L.length; i++) { const w = (L[i - 1].w + L[i].w) / 2; if (L[i].w - L[i - 1].w < 4 && Math.abs(w) < g) { g = Math.abs(w); r = { w, d: (L[i - 1].d + L[i].d) / 2 }; } } return r; };
  const o: Escaparate[] = [], vistas = new Set<Puerta>(), B: P2[] = mu.gente.map((p) => [p.hogar.banco.x, p.hogar.banco.y]);
  for (const g of mu.gente) {
    const p = g.hogar.puerta, r = ROTULO[g.oficio]; if (!r || vistas.has(p)) continue; vistas.add(p); let s0: number | null = null, l0 = 0; const v = viga(p), R = v ? .3 : .4;
    const en = (w: number, d: number): P2 => [p.x - p.ny * w + p.nx * d, p.y + p.nx * w + p.ny * d];
    if (g.oficio !== 'boticario') for (const l of ANCHOS) for (let k = 0; k < 28; k++) {
      if (s0 !== null) break; const w = (k % 2 ? -1 : 1) * (p.an / 2 + l + .22 + (k >> 1) * .13); if (![-l, 0, l].every((e) => m.contacto(...en(w + e, .3), .45) && !m.contacto(...en(w + e, FONDO + .55), R))) continue; const [x, y] = en(w, .35);
      if (B.some(([a, b]) => Math.hypot(a - x, b - y) < l + .45) || mu.mesas.some((q) => Math.hypot(q.x - x, q.y - y) < 2.3) || mu.poyetes.some((q) => Math.hypot(q.x - x, q.y - y) < q.l + 1.1) || mu.red.n.some(([a, b]) => Math.hypot(a - x, b - y) < 1.05)) continue; s0 = w; l0 = l; m.cerrar([en(w - l, .02), en(w + l, .02), en(w + l, FONDO), en(w - l, FONDO)]);
    }
    o.push({ que: g.oficio, puerta: p, rotulo: r, tabla: s0 !== null && s0 > 0 ? -1 : 1, genero: s0, l: l0, viga: v });
  }
  for (const l of locales) o.push({ que: 'posada', puerta: puertaCerca(m, l.puerta), rotulo: l.id === 'meson' ? 'MESÓN' : 'POSADA', tabla: 1, genero: null, l: 0, viga: null });
  mu.red.poda(); return o;
}
