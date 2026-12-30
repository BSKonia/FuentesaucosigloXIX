/** Qué hay en cada trozo de campo, según el momento. No sabe nada de la pantalla. */
export type Momento = '1808-mayo' | '1812-junio' | '1812-julio';
export const MOMENTOS: Momento[] = ['1808-mayo', '1812-junio', '1812-julio'];
export interface DatosCampo { x: number; y: number; paso: number; n: number; parcelas: number; cultivo: string; giro: number[]; pago: number[]; momentos: Record<string, Record<string, Record<string, number>>>; arroyos: { arboles: number; puntos: [number, number][] }[] }
/** Códigos de cubierta. Los mismos números usa el dibujo. */
export const C = { trigo: 1, cebada: 2, garbanzo: 3, vina: 4, barbecho: 5, linde: 6, vereda: 7, prado: 8, huerta: 9, era: 10, agua: 11, rastrojo: 12, gavillas: 13, pisado: 14, camino: 15, solar: 0 } as const;
export const NOMBRES = Object.fromEntries(Object.entries(C).map(([k, v]) => [v, k])) as Record<number, string>;
const TIPO = [-1, C.linde, C.vereda, C.solar, C.prado, C.huerta, C.era, C.agua, C.camino];
export const azar = (a: number, b = 0): number => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 77, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

export class Campo {
  /** Hay franceses en la villa. En junio de 1800 el campo es el de junio, pero no. */ guerra: boolean;
  readonly d: DatosCampo; readonly momento: Momento; readonly tipo: Uint8Array; readonly parcela: Uint16Array; readonly deParcela: Uint8Array;
  constructor(d: DatosCampo, crudo: ArrayBuffer, momento: Momento) {
    const n2 = d.n * d.n; this.d = d; this.momento = momento; this.guerra = momento !== '1808-mayo'; this.tipo = new Uint8Array(crudo, 0, n2); this.parcela = new Uint16Array(crudo.slice(n2, n2 * 3)); this.deParcela = new Uint8Array(d.parcelas);
    const est = d.momentos[momento];
    for (let k = 0; k < d.parcelas; k++) {
      const l = d.cultivo[k]; let c: number = l === 'G' ? C.garbanzo : l === 'V' ? C.vina : l === 'T' ? C.trigo : l === 'C' ? C.cebada : C.barbecho;
      if (l === 'T' || l === 'C') { let r = azar(k, 3); for (const [e, p] of Object.entries(est[l === 'T' ? 'trigo' : 'cebada'])) { if ((r -= p) < 0) { if (e !== 'en_pie') c = C[e as 'gavillas']; break; } } }
      this.deParcela[k] = c;
    }
  }
  indice(x: number, y: number): number { const { d } = this, i = Math.floor((x - d.x) / d.paso), j = Math.floor((y - d.y) / d.paso); return i < 0 || j < 0 || i >= d.n || j >= d.n ? -1 : j * d.n + i; }
  enIndice(k: number): number { const t = TIPO[this.tipo[k]]; return t >= 0 ? t : this.deParcela[this.parcela[k]]; }
  cubierta(x: number, y: number): number { const k = this.indice(x, y); return k < 0 ? C.barbecho : this.enIndice(k); }
  giro(x: number, y: number): number { const k = this.indice(x, y); return k < 0 ? 0 : this.d.giro[this.d.pago[this.parcela[k]]]; }
  /** De 0 a 1: cuánta mies en pie hay alrededor. Para el sonido. */
  mies(x: number, y: number): number { let s = 0; for (let k = 0; k < 16; k++) { const r = k < 8 ? 5 : 13, a = k * Math.PI / 4 + (k < 8 ? 0 : .4), c = this.cubierta(x + Math.cos(a) * r, y + Math.sin(a) * r); if (c === C.trigo || c === C.cebada) s += k < 8 ? .08 : .045; } return s; }
}
/** Ráfagas de viento: la misma cuenta, en la mies, en el suelo lejano y en el sonido. */
export const rafaga = (x: number, y: number, t: number): number => { const u = x * .9 + y * .44 - t * 5.2, v = -x * .44 + y * .9; const a = Math.sin(u * .047 + Math.sin(v * .031) * 1.4) * .5 + .5, b = Math.sin(u * .13 + v * .05 + 2) * .5 + .5; return a * a * (.55 + .45 * b); };
