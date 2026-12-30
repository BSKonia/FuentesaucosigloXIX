/** La hora del juego y dónde están el sol y la luna, calculados para la fecha y la latitud de la villa. */
export interface Ritmo { normal: number; lento: number; transicion: number; inicio: Record<string, { fecha: string; hora: number }>; /** Modo libre: fecha de cada época y horas entre las que vive la gente. */ libre: { dia: [number, number]; noche: [number, number]; [momento: string]: string | [number, number] }; /** Hora del sol y de la luna en cada una de las dos luces. */ sol: { dia: number; noche: number }; trabajo: { desde: number; hasta: number } }
export interface Astro { alt: number; azi: number }
const LAT = 41.23 * Math.PI / 180, G = Math.PI / 180, OBL = 23.45 * G;
export class Reloj {
  /** Horas desde la medianoche del primer día. */
  t: number; lento = true; readonly libre: boolean; private k = 1; private readonly dia0: number; private readonly r: Ritmo;
  constructor(r: Ritmo, momento: string, libre = false) { this.r = r; this.libre = libre; const i = r.inicio[momento], f = libre ? r.libre[momento] as string | undefined : undefined; this.t = libre ? r.libre.dia[0] : i.hora; if (libre) { this.lento = false; this.k = 0; } this.dia0 = Date.parse((f ?? i.fecha) + 'T00:00:00Z') / 864e5; }
  /** Solo hay dos luces: esta dice cuál toca. */
  get oscuro(): boolean { return this.hora < 5.3 || this.hora > 20.3; }
  /** En el modo libre, si se ha acabado el rato de luz de hoy o la noche. */
  get acaba(): boolean { const { dia, noche } = this.r.libre, h = this.hora; return this.libre && (h >= dia[1] && h < noche[0] || h >= noche[1] - 24 && h < dia[0] - .05); }
  /** Pasa a la mañana siguiente, o a la noche siguiente si es de noche. */
  otro(): void { const { dia, noche } = this.r.libre; this.t = this.oscuro ? this.dia * 24 + noche[0] + (this.hora > 12 ? 24 : 0) : (this.dia + 1) * 24 + dia[0]; }
  /** Del día a la noche, o de la noche al día. */
  cambia(): void { const { dia, noche } = this.r.libre; this.t = this.oscuro ? (this.dia + (this.hora > 12 ? 1 : 0)) * 24 + dia[0] : this.dia * 24 + noche[0]; }
  get hora(): number { return ((this.t % 24) + 24) % 24; }
  get dia(): number { return Math.floor(this.t / 24); }
  get fecha(): Date { return this.fechaDe(this.dia); }
  fechaDe(dia: number): Date { return new Date((this.dia0 + dia) * 864e5); }
  get normal(): number { return this.r.normal; }
  /** Minutos reales que dura ahora una hora del juego. */
  get minutosHora(): number { const s = this.k * this.k * (3 - 2 * this.k); return 1 / (s / this.r.lento + (1 - s) / this.r.normal); }
  get deDia(): boolean { return this.hora > this.r.trabajo.desde && this.hora < this.r.trabajo.hasta; }
  /** Avanza y devuelve las horas del juego que han pasado. */
  paso(dt: number): number { const q = this.lento ? 1 : 0; this.k += Math.max(-dt / this.r.transicion, Math.min(dt / this.r.transicion, q - this.k)); const s = this.k * this.k * (3 - 2 * this.k), h = dt / 60 * (s / this.r.lento + (1 - s) / this.r.normal); this.t += h; return h; }
  private ecl(l: number): { dec: number; ar: number } { return { dec: Math.asin(Math.sin(OBL) * Math.sin(l)), ar: Math.atan2(Math.cos(OBL) * Math.sin(l), Math.cos(l)) }; }
  private solLon(): number { const n = this.dia0 + this.t / 24 - 10957.5, g = (357.528 + .9856003 * n) * G; return (280.46 + .9856474 * n + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * G; }
  private donde(dec: number, H: number): Astro { const alt = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)); return { alt, azi: Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H)) }; }
  sol(): Astro { return this.donde(this.ecl(this.solLon()).dec, (this.hora - 12) * 15 * G); }
  /** 0 nueva, .5 llena. Con la luna media: puede errar unas horas. */
  get faseLuna(): number { const d = this.dia0 + this.t / 24 - 10962.76; return ((d / 29.530589) % 1 + 1) % 1; }
  luna(): Astro { const s = this.solLon(), e = this.ecl(s), l = this.ecl(s + this.faseLuna * 2 * Math.PI); return this.donde(l.dec, (this.hora - 12) * 15 * G + e.ar - l.ar); }
}
