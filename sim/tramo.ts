/** Cajas con suelo a calidad final, en metros del mapa. La primera: último tramo del camino de Salamanca y entrada a la villa. */
export const CAJA = { x: 516, y: -12, w: 80, h: 196 } as const;
/** La segunda: Derecha de Salamanca y Plaza Mayor. Empieza justo donde acaba la primera. */
export const CALLE = { x: 516, y: 184, w: 200, h: 364 } as const;
/** La tercera: la plaza de Santa María. Se mete dos metros en la segunda, donde las dos quedan lisas. */
export const TEMPLO = { x: 714, y: 372, w: 178, h: 132 } as const;
export const CAJAS = [CAJA, CALLE, TEMPLO] as const;
/** El resto de la villa, con la mitad de finura y sin hierba propia. Cada una se mete dos metros en las de antes; `m`: lo que se encoge por la izquierda, abajo, la derecha y arriba, para que no se pisen. */
export const EXTRA = [
  { id: 'norte', x: 516, y: 546, w: 200, h: 146, m: [.6, 1.3, .6, .6] }, { id: 'toro', x: 714, y: 502, w: 232, h: 182, m: [1.3, 1.3, .6, .6] },
  { id: 'sur', x: 714, y: 184, w: 218, h: 190, m: [1.3, .6, .6, 1.3] }, { id: 'oeste', x: 456, y: 158, w: 62, h: 342, m: [.6, .6, 1.3, .6] },
] as const;
const en = (c: { x: number; y: number; w: number; h: number }, x: number, y: number, m: number): boolean => x > c.x + m && x < c.x + c.w - m && y > c.y + m && y < c.y + c.h - m;
export const enTramo = (x: number, y: number, m = 0): boolean => en(CAJA, x, y, m) || en(CALLE, x, y, m) || en(TEMPLO, x, y, m) || x > CAJA.x + m && x < CAJA.x + CAJA.w - m && Math.abs(y - CALLE.y) <= m + .01;
/** Lo mismo en el sombreador: 1 dentro de alguna caja, encogida `m` metros salvo en la costura. */
export const EN_EXTRA = (p: string, m: number): string => EXTRA.map((c) => { const [a, b, d, e] = c.m.map((q) => q > 1 ? .5 : m + .5), n = (v: number): string => v.toFixed(1); return `step(${n(c.x + a)},${p}.x)*step(${p}.x,${n(c.x + c.w - d)})*step(${n(c.y + b)},${p}.y)*step(${p}.y,${n(c.y + c.h - e)})`; }).reduce((a, b) => `max(${a},${b})`);
export const EN_CAJAS = (p: string, m: number): string => `max(step(${TEMPLO.x + m}.,${p}.x)*step(${p}.x,${TEMPLO.x + TEMPLO.w - m}.)*step(${TEMPLO.y + m}.,${p}.y)*step(${p}.y,${TEMPLO.y + TEMPLO.h - m}.),max(step(${CAJA.x + m}.,${p}.x)*step(${p}.x,${CAJA.x + CAJA.w - m}.)*step(${CAJA.y + m}.,${p}.y)*step(${p}.y,${CAJA.y + CAJA.h}.),step(${CALLE.x + m}.,${p}.x)*step(${p}.x,${CALLE.x + CALLE.w - m}.)*step(${CALLE.y}.+${m}.*step(${CAJA.x + CAJA.w - m}.,${p}.x),${p}.y)*step(${p}.y,${CALLE.y + CALLE.h - m}.)))`;
