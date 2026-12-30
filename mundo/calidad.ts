/** Los cuatro niveles de calidad, en una sola tabla, y cómo se elige uno al arrancar. */
export type Calidad = 'ligera' | 'media' | 'alta' | 'ultra';
export const NIVELES: Calidad[] = ['ligera', 'media', 'alta', 'ultra'];
export interface Nivel {
  /** Fps que se buscan. */ fps: number;
  /** Mies y hierba: radio y densidad de cerca, radio de lejos. */ radio: number; denso: number; lejos: number;
  /** Millones de píxeles como mucho, y escala máxima. */ mpx: number; escala: number;
  /** Lado del mapa de sombras, metros que abarca a cada lado y cada cuántos cuadros se rehace. */ sombra: number; sombraR: number; cada: number;
  /** Acabado de la imagen: 0 ninguno, 1 normal, 2 fino. */ acabado: number; terreno: number; fino: boolean; cielo: number;
  /** Metros hasta donde se ven rejas y molduras, árboles enteros y gente entera. */ menudo: number; arboles: number; gente: number; genteDesde: number; /** Personas a la vez, como mucho. */ tope: number; animales: number;
  sombraMenudo: boolean; sombraArboles: boolean;
}
export const TABLA: Record<Calidad, Nivel> = {
  ligera: { fps: 30, radio: .6, denso: .3, lejos: .5, mpx: .8, escala: 1.5, sombra: 1024, sombraR: 55, cada: 3, acabado: 0, terreno: .8, fino: false, cielo: 512, menudo: 14, arboles: -99, gente: 14, genteDesde: 1, tope: 90, animales: 0, sombraMenudo: false, sombraArboles: false },
  media: { fps: 30, radio: .85, denso: .6, lejos: .85, mpx: 2.1, escala: 1.5, sombra: 2048, sombraR: 55, cada: 1, acabado: 0, terreno: 1.25, fino: true, cielo: 1024, menudo: 60, arboles: 35, gente: 60, genteDesde: 0, tope: 200, animales: 20, sombraMenudo: false, sombraArboles: true },
  alta: { fps: 60, radio: 1, denso: 1, lejos: 1, mpx: 4.7, escala: 1.5, sombra: 4096, sombraR: 55, cada: 1, acabado: 1, terreno: 1.25, fino: true, cielo: 1024, menudo: 130, arboles: 95, gente: 75, genteDesde: 0, tope: 360, animales: 20, sombraMenudo: true, sombraArboles: true },
  ultra: { fps: 60, radio: 1.55, denso: 1, lejos: 1.6, mpx: 8.3, escala: 2, sombra: 8192, sombraR: 85, cada: 1, acabado: 2, terreno: 1.9, fino: true, cielo: 2048, menudo: 260, arboles: 210, gente: 140, genteDesde: 0, tope: 520, animales: 45, sombraMenudo: true, sombraArboles: true },
};
export const escalaDe = (n: Nivel, dpr: number, w: number, h: number): number => Math.max(.5, Math.min(n.escala, dpr, Math.sqrt(n.mpx * 1e6 / (w * h))));
/** El sitio donde se mide no es el más pesado: en la villa se tarda más. */
const MARGEN = 1.35;
/** Busca el nivel más alto que va con holgura. Empieza por `primero` y desde ahí sube o baja, para no preparar niveles que no hacen falta. `mide` da milisegundos por cuadro. */
export async function elegir(mide: (c: Calidad) => number | Promise<number>, techo: Calidad = 'ultra', primero: Calidad = 'media'): Promise<{ nivel: Calidad; ms: Partial<Record<Calidad, number>> }> {
  const ms: Partial<Record<Calidad, number>> = {}, va = async (i: number): Promise<boolean> => { const c = NIVELES[i], t = ms[c] = await mide(c); return t * MARGEN <= 1000 / TABLA[c].fps * .85; };
  let i = NIVELES.indexOf(primero); const fin = NIVELES.indexOf(techo); if (await va(i)) { while (i < fin && await va(i + 1)) i++; } else { i--; while (i > 0 && !(await va(i))) i--; }
  return { nivel: NIVELES[i], ms };
}
