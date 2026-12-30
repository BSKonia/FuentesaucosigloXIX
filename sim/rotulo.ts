/** Por qué calle se va. Los nombres son los de hoy (HISTORIA.md): los de 1808 no se conocen. */
import type { Mapa } from './mapa.ts';
const TIPO = /^(Calle|Plaza|Ronda|Travesía|Camino|Campo|Campito|Arrabal|Salida|Derecha)\b/;
export const rotulo = (n: string): string => { const s = n.replace(/, final$/, ''); return TIPO.test(s) ? s : `Calle ${s}`; };
export class PorDonde {
  /** Nombre que se muestra; vacío en el campo. */
  nombre = ''; private calle = -1; private duda = 0; private readonly m: Mapa;
  constructor(m: Mapa) { this.m = m; }
  /** Devuelve true si el nombre acaba de cambiar. En los cruces espera un poco, para no bailar entre dos calles. */
  paso(dt: number, x: number, y: number): boolean {
    const c = this.m.cercaCalle(x, y, 14), va = c ? c.calle : -1; if (va === this.calle) { this.duda = 0; return false; }
    const d = this.calle < 0 ? 99 : this.m.cercaCalle(x, y, 14, this.calle)?.d ?? 99; if (c && d < c.d + 1.2) { this.duda = 0; return false; }
    if ((this.duda += dt) < (this.calle < 0 ? 0 : !c ? 2 : d < 5 ? 3 : .5)) return false; this.duda = 0; this.calle = va; const n = va < 0 ? '' : rotulo(this.m.villa.calles[va].nombre); if (n === this.nombre) return false; this.nombre = n; return true;
  }
}
