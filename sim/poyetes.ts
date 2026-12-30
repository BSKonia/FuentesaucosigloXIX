/** Poyetes: bancos de obra pegados a la fachada, al lado de la puerta. Que los hubiera, testimonio local (V-60); en qué casas, INV. */
import type { Mapa, P2 } from './mapa.ts';
import { az, fachadas, type Puerta } from './puertas.ts';
export interface Poyete { /** Centro, pegado al muro. */ x: number; y: number; nx: number; ny: number; /** Medio largo. */ l: number; z: number; piedra: boolean; puerta: Puerta; asientos: { x: number; y: number; a: number }[] }
/** Fondo y alto. */ export const POYETE = { f: .42, h: .45 };
export interface Estorbos { /** Portezuelas, puestos de tenderos, pozos y demás. */ puntos: readonly { x: number; y: number; r: number }[]; vias: readonly P2[][] }
export function poyetes(m: Mapa, puertas: readonly Puerta[], o: Estorbos): Poyete[] {
  const r: Poyete[] = [], todas = fachadas(m).p;
  for (const p of puertas) {
    const q = az(p.x * 3.1, p.y * 1.3), tx = -p.ny, ty = p.nx; if (q > .38) continue;
    let hecho = false, cerca: { x: number; y: number; r: number }[] | null = null; for (const l of [.55 + az(p.y, p.x) * .45, .55]) for (const s of az(p.y * 2.7, p.x) < .5 ? [1, -1] : [-1, 1]) {
      if (hecho) break; if (!cerca) cerca = o.puntos.filter((d) => Math.abs(d.x - p.x) < 7 && Math.abs(d.y - p.y) < 7); const w = s * (p.an / 2 + .38 + l), en = (u: number, d: number): P2 => [p.x + tx * (w + u) + p.nx * d, p.y + ty * (w + u) + p.ny * d], [x, y] = en(0, POYETE.f / 2);
      if (![-l, -l / 2, 0, l / 2, l].every((u) => m.contacto(...en(u, .06), .09))) continue;   // muro recto detrás
      let ok = !todas.some((d) => d !== p && Math.hypot(d.x - x, d.y - y) < d.an / 2 + l + .5) && !cerca.some((d) => Math.hypot(d.x - x, d.y - y) < d.r + l) && !r.some((d) => Math.hypot(d.x - x, d.y - y) < d.l + l + .6);
      // Delante queda calle para un carro
      for (const u of [-l, 0, l]) for (let d = .3; ok && d < POYETE.f + 3; d += .25) if (m.contacto(...en(u, d), .2)) ok = false;
      if (ok && Math.abs(m.altura(...en(-l, .3)) - m.altura(...en(l, .3))) > .22) ok = false;
      if (ok && o.vias.some((v) => v.some((a, i) => { if (Math.hypot(a[0] - x, a[1] - y) > 7) return false; const b = v[i + 1] ?? a; for (let k = 0; k < 1; k += .2) { const dx = a[0] + (b[0] - a[0]) * k - x, dy = a[1] + (b[1] - a[1]) * k - y; if (Math.hypot(Math.max(0, Math.abs(dx * tx + dy * ty) - l), Math.max(0, Math.abs(dx * p.nx + dy * p.ny) - POYETE.f / 2)) < 1.45) return true; } return false; }))) ok = false;
      if (!ok) continue; hecho = true; const n = Math.max(1, Math.floor(l * 2 / .62)), a = Math.atan2(p.ny, p.nx), asientos = Array.from({ length: n }, (_, i) => { const [X, Y] = en(-l + l * 2 * (i + .5) / n, POYETE.f * .6); return { x: X, y: Y, a }; });
      m.cerrar([en(-l, 0), en(l, 0), en(l, POYETE.f), en(-l, POYETE.f)]); r.push({ x, y, nx: p.nx, ny: p.ny, l, z: Math.max(m.altura(...en(-l, .3)), m.altura(...en(l, .3))), piedra: az(p.x, p.y * 1.9) < .55, puerta: p, asientos });
    }
  }
  return r;
}
