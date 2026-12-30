/** Perros y gatos: por dónde andan y qué hacen. Cómo se colocan las patas es cosa de mundo/jauria.ts. */
import type { Mapa } from './mapa.ts';
import type { Carro } from './carro.ts';
import type { Figura, Ruido } from './vida.ts';
export type Hace = 'echa' | 'sienta' | 'ovillo' | 'olfatea' | 'estira' | 'lame' | 'rasca';
const dif = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), azar = (i: number, s: number): number => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); }, tope = (x: number, m: number): number => Math.max(-m, Math.min(m, x));
interface Mundo { mapa: Mapa; figuras: Figura[]; suena(t: Ruido['t'], f: Figura): void; alarma: { x: number; y: number } | null; deNoche: boolean }
export class Compania {
  private readonly w: Mundo; private readonly antes = { x: 0, y: 0, v: 0, quieto: 0 };
  constructor(w: Mundo) { this.w = w; }
  /** Una vez por paso: a qué velocidad va el jugador. */
  mira(dt: number, x: number, y: number): void { const p = this.antes, d = Math.hypot(x - p.x, y - p.y); if (dt > 0) p.v += ((d > 20 ? 0 : d / dt) - p.v) * Math.min(1, dt * 5); p.quieto = p.v < .15 ? p.quieto + dt : 0; p.x = x; p.y = y; }
  private libre(x: number, y: number): boolean { return !this.w.mapa.contacto(x, y, .2); }
  private avanza(f: Figura, dt: number): void { if (f.v <= 0) return; const l = f.v * dt, x = f.x + Math.cos(f.a) * l, y = f.y + Math.sin(f.a) * l; if (this.libre(x, y)) { f.x = x; f.y = y; } else f.v *= .5; }
  private frena(f: Figura, dt: number): void { f.v = Math.max(0, f.v - 6 * dt); this.avanza(f, dt); }
  /** Se levanta antes de echar a andar. Dice si ya está de pie. */
  private enPie(f: Figura, dt: number): boolean { if (f.hace && f.hace !== 'olfatea') { f.pausa = f.hace === 'echa' || f.hace === 'ovillo' ? .75 : .4; } f.hace = undefined; if ((f.pausa ?? 0) > 0) { f.pausa! -= dt; f.v = 0; return false; } return true; }
  /** Hacia un sitio, ganando y perdiendo velocidad poco a poco y rodeando lo que haya. Dice si ha llegado. */
  va(f: Figura, dt: number, tx: number, ty: number, v: number, cerca: number): boolean {
    const d = Math.hypot(tx - f.x, ty - f.y); if (d <= cerca) { this.frena(f, dt); return true; } if (!this.enPie(f, dt)) return false;
    let r = Math.atan2(ty - f.y, tx - f.x); const ve = .45 + f.v * .22, L = Math.min(ve, d), ve2 = (a: number): boolean => this.libre(f.x + Math.cos(a) * L, f.y + Math.sin(a) * L); if (!ve2(r)) { const s = f.n % 2 ? 1 : -1; for (const k of [.5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) if (ve2(r + k * s)) { r += k * s; break; } }
    const q = dif(r - f.a); f.a += tope(q * Math.min(1, dt * 9), (3.2 + 2.2 / (1 + f.v)) * dt); const quiere = v * Math.max(.18, 1 - Math.abs(q) * .75) * Math.min(1, .3 + d / (v * .7 + .01)); f.v += Math.max(-7 * dt, Math.min(4.5 * dt, quiere - f.v)); this.avanza(f, dt); return false;
  }
  private encara(f: Figura, dt: number, x: number, y: number): void { f.a += tope(dif(Math.atan2(y - f.y, x - f.x) - f.a), 2.4 * dt); }
  private ladra(f: Figura, dt: number, cada: number, n: number): void { const k = Math.floor(f.reloj / .42); if (k !== Math.floor((f.reloj - dt) / .42) && k % cada < n) { f.ladra = .26; this.w.suena('ladrido', f); } }
  perro(f: Figura, dt: number, c: Carro, dJ: number, ox: number, oy: number): void {
    const w = this.w; if (f.ladra) f.ladra = Math.max(0, f.ladra - dt); if (f.saludo) f.saludo = Math.max(0, f.saludo - dt);
    if (f.conmigo) {
      if (dJ > 40) { f.x = ox - 3; f.y = oy; if (w.mapa.contacto(f.x, f.y, .3)) { f.x = ox; f.y = oy; } }
      if (f.meta) { this.va(f, dt, f.meta.x, f.meta.y, Math.min(6.2, 1.5 + Math.hypot(f.meta.x - f.x, f.meta.y - f.y)), .5); this.ladra(f, dt, 7, 2); return; }
      if (w.alarma && Math.hypot(w.alarma.x - f.x, w.alarma.y - f.y) < 40) this.ladra(f, dt, 11, 3);
      // Al parar, se sienta a esperar; andando, va a un lado, y a ratos se adelanta y olisquea
      if (this.antes.quieto > 2.5 && dJ < 3) { this.frena(f, dt); if (f.v < .05) { this.encara(f, dt, ox, oy); f.hace = this.antes.quieto > 25 ? 'echa' : this.antes.quieto > 5 ? 'sienta' : undefined; } return; }
      const lado = f.n % 2 ? 1 : -1, k = Math.floor(f.reloj / 9), del = azar(f.n, k) > .6 ? 3.2 : -.4, a = this.antes.v > .3 ? this.rumbo(ox, oy) : f.reloj * .1 + f.n, tx = ox + Math.cos(a) * del - Math.sin(a) * lado * 1.5, ty = oy + Math.sin(a) * del + Math.cos(a) * lado * 1.5, d = Math.hypot(tx - f.x, ty - f.y); this.va(f, dt, tx, ty, Math.min(8, Math.max(this.antes.v, .9) + Math.max(0, d - .8) * .9), .7); return;
    }
    if (f.saludo) { this.frena(f, dt); this.encara(f, dt, ox, oy); f.hace = f.saludo > .5 ? 'sienta' : undefined; return; }
    const al = w.alarma, dA = al ? Math.hypot(al.x - f.x, al.y - f.y) : 1e9; if (al && dA < 95) { f.tenso = 1; if (dA < 16) this.va(f, dt, f.x - (al.x - f.x) / dA * 4, f.y - (al.y - f.y) / dA * 4, 1.8, .3); else { this.frena(f, dt); if (this.enPie(f, dt)) this.encara(f, dt, al.x, al.y); } this.ladra(f, dt, 9 + f.n % 7, 3); return; }
    const dc = Math.hypot(f.x - c.x, f.y - c.y); if (!f.llamado && dc < 16 && Math.abs(c.v) > .3 && f.n % 3) { f.llamado = 1; f.reloj = 0; } if (f.llamado === 1 && (f.reloj > 26 || dJ > 45)) f.llamado = 2; if (f.llamado === 2 && dJ > 120) f.llamado = 0;
    if (f.llamado === 1) { f.tenso = 1; const [tx, ty] = c.punto(1.4 + Math.sin(f.reloj * .8) * 1.2, f.n % 2 ? 1.9 : -1.9); this.va(f, dt, tx, ty, Math.min(5, .6 + Math.abs(c.v) * .6 + Math.hypot(tx - f.x, ty - f.y) * 1.1), .35); if (f.reloj < 14) this.ladra(f, dt, 12, 3); return; } f.tenso = 0;
    // Corre detrás de un gato que pase cerca, y vuelve
    if ((f.caza ?? 0) > 0 && f.presa) { f.caza! -= dt; f.tenso = 1; if (f.presa.sobre || f.caza! < .8) { this.frena(f, dt); this.encara(f, dt, f.presa.x, f.presa.y); this.ladra(f, dt, 5, 2); } else this.va(f, dt, f.presa.x, f.presa.y, 5, .9); if (f.caza! <= 0) { f.presa = undefined; f.caza = -40 - azar(f.n, 9) * 60; } return; } if ((f.caza ?? 0) < 0) f.caza = Math.min(0, f.caza! + dt);
    if (!f.caza && !w.deNoche && f.raza && f.raza !== 'mastin' && dJ < 45) for (const g of w.figuras) if (g.t === 'gato' && !g.fuera && Math.abs(g.x - f.x) < 6 && Math.abs(g.y - f.y) < 6 && g.v > .2 && !w.mapa.corta(f.x, f.y, g.x, g.y)) { f.presa = g; f.caza = 4.5; return; }
    // A lo suyo: echado, sentado, rascándose, de paseo olisqueando, o de vuelta a su puerta
    const ciclo = (f.reloj * .008 + f.n * .37) % 1, pasea = ciclo > .45 && ciclo < .8 && !w.deNoche && f.raza !== undefined, T = 9 + f.n % 5, k = Math.floor(f.reloj / T), u = f.reloj / T - k, r = azar(f.n, k + 90);
    if (pasea) { const tx = f.x0 + (azar(f.n, k) - .5) * 26, ty = f.y0 + (azar(f.n, k + 500) - .5) * 26; if (Math.hypot(tx - f.x, ty - f.y) > .6 && !w.mapa.corta(f.x, f.y, tx, ty)) { this.va(f, dt, tx, ty, r > .7 ? 2.3 : 1.05, .5); if (r < .3 && u > .3 && u < .55 && f.v < 1.2) f.hace = 'olfatea'; } else { this.frena(f, dt); f.hace = r < .6 ? 'olfatea' : r < .8 ? 'sienta' : undefined; } return; }
    if (Math.hypot(f.x0 - f.x, f.y0 - f.y) > .8) { this.va(f, dt, f.x0, f.y0, 1.3, .6); return; }
    this.frena(f, dt); const h: Hace | undefined = w.deNoche ? (r < .75 ? 'ovillo' : 'echa') : r < .42 ? 'echa' : r < .6 ? 'ovillo' : r < .84 ? 'sienta' : r < .92 ? u < .4 ? 'rasca' : 'sienta' : u < .3 ? 'estira' : undefined; f.hace = h;
    if (w.deNoche && azar(f.n, Math.floor(f.reloj / 20)) > .93) this.ladra(f, dt, 7, 3);
  }
  private ru = 0; private rumbo(x: number, y: number): number { const p = this.ant2, d = Math.hypot(x - p.x, y - p.y); if (d > .5) { this.ru = Math.atan2(y - p.y, x - p.x); p.x = x; p.y = y; } return this.ru; } private readonly ant2 = { x: 0, y: 0 };
  gato(f: Figura, dt: number, dJ: number, ox: number, oy: number): void {
    const w = this.w, T = 13 + f.n % 9, k = Math.floor(f.reloj / T), u = f.reloj / T - k, r = azar(f.n, k + 40), cada = (s: number): boolean => Math.floor(f.reloj / s) !== Math.floor((f.reloj - dt) / s); if (f.saludo) f.saludo = Math.max(0, f.saludo - dt);
    if (dJ < 9 && cada(19 + f.n % 17) && azar(f.n, Math.floor(f.reloj)) > .5) { f.ladra = .5; w.suena('maullido', f); } if (f.ladra) f.ladra = Math.max(0, f.ladra - dt);
    if (f.sobre) { f.v = 0; f.hace = r < .35 ? 'ovillo' : r < .6 ? 'echa' : r < .85 || dJ < 6 ? 'sienta' : 'lame'; return; }
    if (f.saludo) { this.frena(f, dt); this.encara(f, dt, ox, oy); f.hace = undefined; return; }
    // Huye de los perros y de quien llega con prisa
    let ax = 0, ay = 0, susto = false; if (dJ < 4.5 && this.antes.v > 2.6) { ax = f.x - ox; ay = f.y - oy; susto = true; } if (dJ < 60) for (const g of w.figuras) if (g.t === 'perro' && !g.fuera && g.v > .8 && Math.abs(g.x - f.x) < 5 && Math.abs(g.y - f.y) < 5) { ax += f.x - g.x; ay += f.y - g.y; susto = true; }
    if (susto) { f.huye = 2; const l = Math.hypot(ax, ay) || 1; let a = Math.atan2(ay / l, ax / l); for (const q of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8]) if (!w.mapa.corta(f.x, f.y, f.x + Math.cos(a + q) * 4, f.y + Math.sin(a + q) * 4)) { a += q; break; } f.meta = { x: f.x + Math.cos(a) * 6, y: f.y + Math.sin(a) * 6 }; }
    f.tenso = (f.huye ?? 0) > 0 ? 1 : 0; if ((f.huye ?? 0) > 0 && f.meta) { f.huye! -= dt; if (f.hace) f.pausa = 0; f.hace = undefined; f.pausa = 0; this.va(f, dt, f.meta.x, f.meta.y, 5, .5); return; } f.meta = undefined;
    const lejos = Math.hypot(f.x0 - f.x, f.y0 - f.y), anda = r > (w.deNoche ? .45 : .72); if (anda || lejos > 14) { const tx = lejos > 14 ? f.x0 : f.x0 + (azar(f.n, k) - .5) * 16, ty = lejos > 14 ? f.y0 : f.y0 + (azar(f.n, k + 300) - .5) * 16; if (Math.hypot(tx - f.x, ty - f.y) > .5 && !w.mapa.corta(f.x, f.y, tx, ty)) { this.va(f, dt, tx, ty, .75, .4); return; } }
    this.frena(f, dt); if (f.v < .05) f.hace = u < .12 ? 'estira' : r < .3 ? 'ovillo' : r < .45 ? 'echa' : r < .62 ? 'lame' : 'sienta';
  }
}
