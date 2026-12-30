/** Teclado y ratón, mando y pantalla táctil. El mando y los botones táctiles se convierten en las mismas teclas. */
const MANDO: Record<number, string> = { 0: 'Space', 1: 'KeyE', 2: 'KeyF', 3: 'KeyQ', 4: 'KeyR', 5: 'KeyG', 6: 'Menos', 7: 'Mas', 8: 'KeyT', 10: 'ShiftLeft', 11: 'KeyV', 12: 'Mas', 13: 'Menos', 14: 'KeyH', 15: 'KeyM' };
export class Entrada {
  readonly t = new Set<string>(); private readonly pul = new Set<string>(); mx = 0; my = 0; rueda = 0; activa = false; usada = false; tactil = false; pausa: () => void = () => undefined;
  /** Palanca del mando o del táctil: x a la derecha, y hacia delante. */
  px = 0; py = 0; private readonly delMando = new Set<string>(); private inicio = false; private dedo: { id: number; x: number; y: number } | null = null; private vista: { id: number; x: number; y: number } | null = null;
  constructor(lienzo: HTMLElement) {
    addEventListener('keydown', (e) => { if (!this.activa) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.pul.add(e.code); this.t.add(e.code); this.usada = true; });
    addEventListener('keyup', (e) => this.t.delete(e.code)); addEventListener('blur', () => this.t.clear());
    lienzo.addEventListener('wheel', (e) => { if (this.activa) this.rueda += Math.sign(e.deltaY); }, { passive: true });
    lienzo.addEventListener('mousemove', (e) => { if (document.pointerLockElement === lienzo) { this.mx += Math.max(-150, Math.min(150, e.movementX)); this.my += Math.max(-150, Math.min(150, e.movementY)); } });
    // Botones del ratón: el izquierdo, 0; el derecho, 2. Solo los mira quien lleva un arma
    lienzo.addEventListener('mousedown', (e) => { if (!this.activa || document.pointerLockElement !== lienzo || e.button === 1) return; const k = `Boton${e.button}`; this.pul.add(k); this.t.add(k); }); addEventListener('mouseup', (e) => this.t.delete(`Boton${e.button}`)); lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
    // Táctil: a la izquierda, palanca donde se ponga el dedo; a la derecha, mirar
    const pal = document.getElementById('palanca')!, bot = document.getElementById('botones')!; if (matchMedia('(pointer:coarse)').matches) { this.tactil = true; document.body.classList.add('tactil'); }
    lienzo.addEventListener('touchstart', (e) => { e.preventDefault(); if (!this.tactil) { this.tactil = true; document.body.classList.add('tactil'); } for (const d of e.changedTouches) { if (d.clientX < innerWidth * .45 && !this.dedo) { this.dedo = { id: d.identifier, x: d.clientX, y: d.clientY }; pal.style.cssText = `display:block;left:${d.clientX}px;top:${d.clientY}px`; } else if (!this.vista) this.vista = { id: d.identifier, x: d.clientX, y: d.clientY }; } }, { passive: false });
    lienzo.addEventListener('touchmove', (e) => { e.preventDefault(); for (const d of e.changedTouches) { if (d.identifier === this.dedo?.id) { const x = (d.clientX - this.dedo.x) / 55, y = -(d.clientY - this.dedo.y) / 55, n = Math.max(1, Math.hypot(x, y)); this.px = x / n; this.py = y / n; this.usada = true; (pal.firstElementChild as HTMLElement).style.transform = `translate(${this.px * 38}px,${-this.py * 38}px)`; } else if (d.identifier === this.vista?.id) { this.mx += (d.clientX - this.vista.x) * 2.4; this.my += (d.clientY - this.vista.y) * 2.4; this.vista.x = d.clientX; this.vista.y = d.clientY; } } }, { passive: false });
    const fin = (e: TouchEvent): void => { for (const d of e.changedTouches) { if (d.identifier === this.dedo?.id) { this.dedo = null; this.px = this.py = 0; pal.style.display = 'none'; (pal.firstElementChild as HTMLElement).style.transform = ''; } if (d.identifier === this.vista?.id) this.vista = null; } }; lienzo.addEventListener('touchend', fin); lienzo.addEventListener('touchcancel', fin);
    for (const b of bot.querySelectorAll<HTMLButtonElement>('button')) { const k = b.dataset.k!; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (k === 'pausa') { this.pausa(); return; } if (!this.activa) return; this.pul.add(k); this.t.add(k); this.usada = true; }); for (const f of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(f, () => this.t.delete(k)); }
  }
  /** Lee el mando. Se llama una vez por cuadro. */
  leer(dt: number): void {
    const g = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.mapping === 'standard'); if (!g) return; const z = (v: number): number => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84;
    if (g.buttons[9]?.pressed !== this.inicio) { this.inicio = !!g.buttons[9]?.pressed; if (this.inicio) this.pausa(); } const ya = new Set<string>(); for (const [i, k] of Object.entries(MANDO)) if (g.buttons[+i]?.pressed) ya.add(k); if (g.buttons[6]?.pressed) ya.add('Boton2'); if (g.buttons[7]?.pressed) ya.add('Boton0');
    if (!this.activa) { this.delMando.clear(); for (const k of ya) this.delMando.add(k); return; }   // lo que ya venía apretado de un menú no cuenta
    if (!this.dedo) { this.px = z(g.axes[0]); this.py = -z(g.axes[1]); } const rx = z(g.axes[2]), ry = z(g.axes[3]); this.mx += rx * Math.abs(rx) * 1250 * dt; this.my += ry * Math.abs(ry) * 900 * dt; if (this.px || this.py) this.usada = true;
    for (const k of ya) if (!this.delMando.has(k)) { this.pul.add(k); this.t.add(k); this.delMando.add(k); this.usada = true; } for (const k of this.delMando) if (!ya.has(k)) { this.t.delete(k); this.delMando.delete(k); }
  }
  pulsada(...k: string[]): boolean { return k.some((x) => this.pul.has(x)); }
  eje(mas: string[], menos: string[]): number { return +mas.some((k) => this.t.has(k)) - +menos.some((k) => this.t.has(k)); }
  /** Hacia la izquierda, de -1 a 1. */
  izq(): number { return this.eje(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']) || -this.px; }
  ade(): number { return this.eje(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) || this.py; }
  /** Olvida las teclas de este cuadro, no el ratón. */
  calla(): void { this.pul.clear(); }
  fin(): void { this.pul.clear(); this.mx = this.my = this.rueda = 0; }
}
