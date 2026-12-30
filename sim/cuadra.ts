/** Los animales, el carro y el arriero: quién está enganchado, atado, montado o del ronzal, y qué pasa al acercarse. */
import type { Mapa, P2 } from './mapa.ts';
import type { Carro, Orden } from './carro.ts';
import type { Arriero } from './arriero.ts';
import { Bestia, dif } from './bestia.ts';
export class Cuadra {
  /** La que tira o tiraría del carro, y el que va atado detrás. Pueden cambiar. */ mula: Bestia; caballo: Bestia;
  /** Los demás animales que se pueden coger: del pueblo, sueltos o míos de repuesto. */ otras: Bestia[] = []; /** Lo que ya no tengo. */ readonly sin = { mula: false, caballo: false, carro: false };
  /** Lo que dice quien cuida un animal ajeno cuando voy a cogerlo; null si puedo. */ permiso: (b: Bestia) => string | null = () => null;
  atado = true; /** En la cuadra del mesón: comen, beben y no se mueven. */ guardados = false; lleva: Bestia | Carro | null = null; aguas: { x: number; y: number; que: string }[] = []; rios: P2[][] = [];
  private cada = 0; private arrima = 0; readonly c: Carro; readonly ar: Arriero; private readonly m: Mapa;
  constructor(m: Mapa, c: Carro, ar: Arriero) { this.m = m; this.c = c; this.ar = ar; this.mula = new Bestia(m, 'mula'); this.caballo = new Bestia(m, 'caballo'); this.colocar(); }
  /** Al empezar: la mula en las varas y el caballo atado detrás. */
  colocar(): void { const c = this.c; this.guardados = false; c.enganchada = !this.sin.mula && !this.sin.carro; this.atado = !this.sin.caballo && !this.sin.carro; if (this.sin.carro) { this.lleva = null; this.ar.montado = null; return; } this.lleva = null; this.ar.montado = null; const [x, y] = c.punto(-3.1, 0); if (!this.sin.caballo) this.caballo.poner(x, y, c.a); if (!this.sin.mula) this.sincro(); }
  private sincro(): void { const c = this.c, u = this.mula; [u.x, u.y] = c.punto(2.62, 0); u.a = c.a; u.v = c.v; u.w = c.w; u.fase = c.fase; u.marcha = c.marcha; u.z = this.m.altura(u.x, u.y); u.esfuerzo = c.esfuerzo; }
  lejos(b: Bestia): number { let d = 1e9; for (const u of [.9, 0, -.6]) { const [x, y] = b.punto(u); d = Math.min(d, Math.hypot(x - this.ar.x, y - this.ar.y)); } return d; }
  /** A la cuadra, cada uno en su sitio. */
  guardar(sitios: [number, number, number, number][]): void { this.colocar(); this.c.enganchada = false; this.atado = false; this.guardados = true; [this.mula, this.caballo].forEach((b, i) => { const [x, y, z, a] = sitios[i]; b.poner(x, y, a); b.z = z; }); }
  /** Todos los que se pueden tocar ahora. */
  *presentes(): Generator<Bestia> { if (!this.guardados) { if (!this.sin.caballo) yield this.caballo; if (!this.sin.mula) yield this.mula; } yield* this.otras; }
  esMio(b: Bestia): boolean { return b === this.mula || b === this.caballo; }
  /** El animal que tengo a mano, si hay alguno. */
  aMano(): Bestia | null { if (this.ar.montado) return this.ar.montado; let g = 1.9, m: Bestia | null = null; for (const b of this.presentes()) { if (Math.abs(b.x - this.ar.x) > 4 || Math.abs(b.y - this.ar.y) > 4) continue; const d = this.lejos(b); if (d < g) { g = d; m = b; } } return m; }
  /** Mete un animal en las varas: el que estaba pasa a ser uno más. */
  cambiaTiro(b: Bestia): void { const i = this.otras.indexOf(b); if (i >= 0) this.otras.splice(i, 1); if (!this.sin.mula) this.otras.push(this.mula); this.mula = b; this.sin.mula = false; }
  /** El animal que se va para siempre. */
  pierde(b: Bestia): void { if (this.lleva === b) this.lleva = null; if (this.ar.montado === b) this.ar.montado = null; if (b === this.mula) { this.sin.mula = true; if (this.lleva === this.c) this.lleva = null; this.c.enganchada = false; this.ar.enCarro = false; } else if (b === this.caballo) { this.sin.caballo = true; this.atado = false; } else { const i = this.otras.indexOf(b); if (i >= 0) this.otras.splice(i, 1); } }
  agua(x: number, y: number): string { for (const p of this.aguas) if (Math.hypot(p.x - x, p.y - y) < 5) return p.que; for (const r of this.rios) for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], ex = r[i][0] - ax, ey = r[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < 5) return 'el arroyo'; } return ''; }

  /** E: montar o desmontar el caballo. Devuelve lo que hay que decir, '' si se ha hecho y null si no iba con esto. */
  montar(): string | null {
    const a = this.ar, h = a.montado ?? this.aMano(); if (!h) return null;
    if (a.montado) { if (Math.abs(h.v) > 1.2) return 'Antes hay que parar.'; for (const l of [.85, -.85]) { const [x, y] = h.punto(.1, l); if (this.m.contacto(x, y, .28) || this.m.corta(h.x, h.y, x, y)) continue; a.montado = null; a.x = x; a.y = y; a.vx = a.vy = 0; h.pedida = h.marcha = 0; this.lleva = h; return ''; } return 'Aquí no hay sitio para bajar.'; }
    if (a.enCarro || this.lejos(h) > 1.7 || h === this.mula && this.c.enganchada) return null; if (h.talla < .8) return 'Es un potro. No aguanta a nadie encima.'; if (h.miedo > .5) return 'Está asustado. Primero hay que calmarlo.'; const no = this.permiso(h); if (no !== null) return no;
    a.montado = h; if (h === this.caballo) this.atado = false; this.lleva = null; h.pedida = h.marcha = 0; h.come = 0; return '';
  }
  /** R: coger el ronzal del animal más cercano, atar el caballo al carro o soltarlo. */
  ronzal(): string {
    const a = this.ar, c = this.c; if (a.enCarro || a.montado) return '';
    if (this.lleva) { const b = this.lleva; this.lleva = null; if (b === this.caballo && !this.sin.carro) { const [x, y] = c.punto(-1.5, 0); if (Math.hypot(a.x - x, a.y - y) < 2.6) { this.atado = true; return 'Queda atado al carro.'; } } return b === c ? '' : 'Quieto aquí.'; }
    const b = this.aMano(); if (!b) return this.guardados ? 'Están en la cuadra. Los tiene Teresa.' : 'No hay ningún animal a mano.'; if (b === this.mula && c.enganchada) { this.lleva = c; return 'Vamos, mula.'; } const no = this.permiso(b); if (no !== null) return no; if (b === this.caballo) this.atado = false; this.lleva = b; b.come = 0; return '';
  }
  /** G: enganchar o desenganchar la mula. */
  enganche(): string {
    const a = this.ar, c = this.c, u = this.mula; if (a.enCarro || a.montado) return 'Hay que bajar para eso.'; if (this.sin.carro) return ''; if (this.guardados) return 'Están en la cuadra. Los tiene Teresa.'; const [vx, vy] = c.punto(2.6, 0);
    if (c.enganchada) { if (Math.abs(c.v) > .05 || c.marcha) return 'Primero, que pare.'; if (Math.hypot(a.x - vx, a.y - vy) > 2.8) return ''; this.sincro(); c.enganchada = false; this.lleva = u; return 'Fuera de varas.'; }
    if (this.arrima > 0) return ''; const n = this.lleva; if (n && n !== c && n !== u && n instanceof Bestia) { if (Math.hypot(n.x - vx, n.y - vy) > 4 || Math.hypot(a.x - vx, a.y - vy) > 4) return 'Hay que traerla hasta las varas.'; if (n.tipo === 'burro') return 'Es poca bestia para estas varas.'; if (n.tipo === 'caballo') return 'Este no ha visto unas varas en su vida.'; this.cambiaTiro(n); this.lleva = null; this.arrima = 1.4; return 'A ver cómo se te da a ti…'; }
    if (this.sin.mula) return 'No tengo mula que enganchar.'; if (Math.hypot(u.x - vx, u.y - vy) > 4 || Math.hypot(a.x - vx, a.y - vy) > 4) return 'La mula tiene que estar junto a las varas.'; this.lleva = null; this.arrima = 1.4; return 'Atrás, atrás…';
  }
  /** F junto a un animal: beber si hay agua, y si no, una palmada. */
  mano(): string | null { const b = this.aMano(); if (!b || this.ar.enCarro) return null; const q = this.agua(b.x, b.y); if (q && b.beber()) return `Bebe en ${q}.`; b.calmar(); return b.tipo === 'mula' ? 'Buena mula.' : b.tipo === 'burro' ? 'Quieta, borrica.' : 'Tranquilo, tranquilo.'; }
  /** Llevar del ronzal a la mula con el carro: anda si voy delante y para si paro. */
  guiar(dt: number, o: Orden): void {
    const c = this.c, a = this.ar; if (this.lleva !== c) return; const [hx, hy] = c.punto(3.7, 0), dx = a.x - hx, dy = a.y - hy, d = Math.hypot(dx, dy), delante = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (d > 6) { this.lleva = null; o.so = true; return; }
    this.cada -= dt; o.sigue = false; o.giro = Math.max(-1, Math.min(1, dif(Math.atan2(a.y - c.y, a.x - c.x) - c.a) * 2.2)); o.empuje = 260;
    if (delante > .5 && a.v > .25) { if (c.marcha < 1 && this.cada <= 0) { o.marcha = 1; this.cada = .6; } } else if ((a.v < .1 || delante < .1) && c.marcha > 0 && this.cada <= 0) { o.so = true; this.cada = .5; }
  }
  paso(dt: number, horas: number, montura: { giro: number; marcha?: -1 | 1; so?: boolean; animo?: boolean }): void {
    const { c, ar, mula, caballo } = this; ar.freno = 1; this.suelta(dt, horas, montura);
    if (this.guardados) { for (const b of [caballo, mula]) { b.v = b.w = 0; b.marcha = 0; b.come = 1; b.vivir(horas * 1.6, dt, 0, 1); b.sed = Math.min(b.sed, .1); b.miedo = 0; } return; }
    if (c.enganchada && !this.sin.mula) { this.sincro(); if (this.lleva === c && ar.v > .1) { const [hx, hy] = c.punto(3.7, 0); if (Math.hypot(ar.x - hx, ar.y - hy) > 2.2) ar.freno = .55; } }
    else if (this.arrima > 0) { this.arrima -= dt; const [x, y] = c.punto(2.62, 0), k = Math.min(1, dt / Math.max(dt, this.arrima)); mula.x += (x - mula.x) * k; mula.y += (y - mula.y) * k; mula.a += dif(c.a - mula.a) * k; mula.fase = (mula.fase + dt * .5) % 1; if (this.arrima <= 0) { c.enganchada = true; this.sincro(); } }
    for (const b of [caballo, mula]) {
      if (b === mula ? this.sin.mula : this.sin.caballo) continue; if (b === mula && (c.enganchada || this.arrima > 0)) { b.vivir(horas, dt, c.v, 1.5); continue; }
      if (ar.montado === b) { b.montado(dt, montura); ar.x = b.x; ar.y = b.y; ar.z = b.z; ar.v = 0; }
      else if (this.lleva === b) { b.seguir(dt, ar.x, ar.y, 1.75); if (Math.hypot(ar.x - b.x, ar.y - b.y) > 3.2) ar.freno = .4; if (b.atasco > 6) this.lleva = null; b.apartar(c); }
      else if (b === caballo && this.atado) { const [x, y] = c.punto(-1.45, 0); b.seguir(dt, x, y, 1.65); if (b.atasco > 2) { const [X, Y] = c.punto(-3.1, 0); if (!this.m.contacto(X, Y, .3)) b.poner(X, Y, c.a); } }
      else { b.quieta(dt); b.apartar(c); }
      b.vivir(horas, dt, b.v, ar.montado === b ? 1.2 : .6);
    }
    if (!this.sin.mula) c.brio = mula.brio;
  }
  /** Los demás: solo se mueve el que llevo, el que monto y el que se ha asustado. */
  private suelta(dt: number, horas: number, montura: { giro: number; marcha?: -1 | 1; so?: boolean; animo?: boolean }): void {
    const { ar, c } = this; for (const b of this.otras) {
      if (ar.montado === b) { b.montado(dt, montura); ar.x = b.x; ar.y = b.y; ar.z = b.z; ar.v = 0; b.vivir(horas, dt, b.v, 1.2); }
      else if (this.lleva === b) { b.seguir(dt, ar.x, ar.y, 1.75); if (Math.hypot(ar.x - b.x, ar.y - b.y) > 3.2) ar.freno = .4; if (b.atasco > 6) this.lleva = null; b.apartar(c); b.vivir(horas, dt, b.v, .6); }
      else { if (Math.abs(b.v) > .01 || b.desboque > 0 || b.marcha) { b.quieta(dt); b.apartar(c); } else b.come = Math.sin(this.t * .07 + b.x) > .1 ? 1 : 0; b.vivir(horas, dt, 0, 1); if (b.pienso) b.sed = Math.min(b.sed, .3); }
    } this.t += dt;
  }
  private t = 0;
}
