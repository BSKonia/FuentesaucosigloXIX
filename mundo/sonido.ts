import type { Carro } from '../sim/carro.ts';
import type { Arriero } from '../sim/arriero.ts';
import { PATAS, PISA } from './equido.ts';
import { rafaga, type Campo } from '../sim/campo.ts';
import type { Bestia } from '../sim/bestia.ts';
import type { Ruido } from '../sim/vida.ts';
/** Todo el sonido se fabrica aquí: no hay grabaciones de nadie. Cada cosa suena desde su sitio. */
export class Sonido {
  readonly ac = new AudioContext(); private readonly sal: GainNode; private readonly ruido: AudioBuffer; private readonly rodar: { p: PannerNode; g: GainNode; f: BiquadFilterNode; g2: GainNode };
  private fases = [0, 0, 0, 0]; private giroEje = 0; private pasoPie = 0; private proxPiedra = 0; private jadeo = 0; private viento: GainNode;
  private readonly mies: { g: GainNode; f: BiquadFilterNode }; private readonly grillos: GainNode; private cerca = 0; private reloj = 0; private pajaro = 3;
  private readonly campo: Campo;
  constructor(campo: Campo) {
    this.campo = campo;
    const ac = this.ac; this.sal = ac.createGain(); this.sal.gain.value = .85; const co = ac.createDynamicsCompressor(); this.sal.connect(co).connect(ac.destination);
    this.ruido = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = this.ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const p = this.sitio(2), g = ac.createGain(), g2 = ac.createGain(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(); g.gain.value = g2.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 320; f2.type = 'bandpass'; f2.frequency.value = 1500; f2.Q.value = .7;
    this.bucle().connect(f).connect(g).connect(p); this.bucle(.73).connect(f2).connect(g2).connect(p); this.rodar = { p, g, f, g2 };
    const fv = ac.createBiquadFilter(); fv.type = 'bandpass'; fv.frequency.value = 420; fv.Q.value = .5; this.viento = ac.createGain(); this.viento.gain.value = .012; this.bucle(.31).connect(fv).connect(this.viento).connect(this.sal);
    const fm = ac.createBiquadFilter(), gm = ac.createGain(); fm.type = 'bandpass'; fm.frequency.value = 3800; fm.Q.value = .45; gm.gain.value = 0; this.bucle(.87).connect(fm).connect(gm).connect(this.sal); this.mies = { g: gm, f: fm };
    // Grillos: dos tonos muy agudos que van y vienen; en mayo, al amanecer, casi no hay
    this.grillos = ac.createGain(); this.grillos.gain.value = 0; this.grillos.connect(this.sal);
    for (const [f, r, lado] of [[4350, 31, -.7], [4720, 27, .6], [4050, 35, .1]]) { const o = ac.createOscillator(), am = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), l2 = ac.createOscillator(), g2 = ac.createGain(), lg2 = ac.createGain(), pan = ac.createStereoPanner(); o.frequency.value = f; l.frequency.value = r; lg.gain.value = .5; am.gain.value = .5; l.connect(lg).connect(am.gain); l2.type = 'square'; l2.frequency.value = r / 17; lg2.gain.value = .5; g2.gain.value = .5; l2.connect(lg2).connect(g2.gain); pan.pan.value = lado; o.connect(am).connect(g2).connect(pan).connect(this.grillos); o.start(); l.start(); l2.start(); }
  }
  /** De 0 a 1. Al cuadrado, que es como lo nota el oído. */
  volumen(v: number): void { this.sal.gain.value = .85 * v * v; }
  private bucle(v = 1): AudioBufferSourceNode { const s = this.ac.createBufferSource(); s.buffer = this.ruido; s.loop = true; s.playbackRate.value = v; s.start(); return s; }
  private sitio(ref: number, x = 0, y = 0, z = 0): PannerNode { const p = new PannerNode(this.ac, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: ref, rolloffFactor: 1, positionX: x, positionY: y, positionZ: z }); p.connect(this.sal); return p; }
  private golpe(x: number, y: number, z: number, f: number, dur: number, vol: number, q = 1, tipo: BiquadFilterType = 'bandpass', ref = 2, cuando = 0): void {
    const ac = this.ac, t = ac.currentTime + cuando, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), p = this.sitio(ref, x, y, z); s.buffer = this.ruido; b.type = tipo; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(b).connect(g).connect(p); s.start(t, Math.random() * 2, dur + .05); s.onended = () => p.disconnect();
  }
  private tono(x: number, y: number, z: number, f0: number, f1: number, dur: number, vol: number, tipo: OscillatorType = 'sine', ref = 2): void { const ac = this.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), p = this.sitio(ref, x, y, z); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15); g.gain.exponentialRampToValueAtTime(.0003, t + dur); o.connect(g).connect(p); o.start(t); o.stop(t + dur + .02); o.onended = () => p.disconnect(); }
  /** Campana de bronce: parciales con su propia caída. El sonido tarda en llegar lo que tarda de verdad. */
  campanada(x: number, y: number, z: number, dist: number, f = 392, vol = .8): void {
    const ac = this.ac, t = ac.currentTime + dist / 340, p = new PannerNode(ac, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 45, rolloffFactor: .8, positionX: x, positionY: y, positionZ: z }), aire = ac.createBiquadFilter(); aire.type = 'lowpass'; aire.frequency.value = Math.max(900, 7000 - dist * 6); p.connect(aire).connect(this.sal);
    [[.5, .5, 7], [1, .7, 5], [1.19, .55, 3.6], [1.5, .28, 2.6], [2, .6, 2.2], [2.52, .22, 1.4], [3.01, .2, 1], [4.1, .14, .6]].forEach(([r, a, d]) => { for (const de of [0, .9]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * r + de; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * vol * .22, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(p); o.start(t); o.stop(t + d + .1); } });
    setTimeout(() => p.disconnect(), 9000 + dist * 3);
  }
  /** Voz de animal: un tono con dientes de sierra que sube y baja por un filtro. */
  private voz(x: number, y: number, z: number, f: number[], dur: number, vol: number, formante: number, trem = 0): void {
    const ac = this.ac, t = ac.currentTime, o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(), p = this.sitio(4, x, y, z); o.type = 'sawtooth'; f.forEach((v, i) => i ? o.frequency.linearRampToValueAtTime(v, t + dur * i / (f.length - 1)) : o.frequency.setValueAtTime(v, t)); b.type = 'bandpass'; b.frequency.value = formante; b.Q.value = 1.6; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .12); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0003, t + dur);
    if (trem) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = trem; lg.gain.value = f[0] * .07; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); } o.connect(b).connect(g).connect(p); o.start(t); o.stop(t + dur + .02); o.onended = () => p.disconnect();
  }
  private trino(x: number, y: number, z: number, n: number, vol: number): void { const ac = this.ac, p = this.sitio(9, x, y, z); let t = ac.currentTime, ult: OscillatorNode | null = null; for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), f = 2700 + Math.random() * 2100, d = .05 + Math.random() * .07; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (.75 + Math.random() * .6), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(p); o.start(t); o.stop(t + d + .01); t += d + Math.random() * .05; ult = o; } if (ult) ult.onended = () => p.disconnect(); }
  /** Guitarra de cinco órdenes: un compás de tres por cuatro, entre dos acordes. Toque inventado, sin melodía conocida. */
  private compas = 0;
  private rasgueo(x: number, y: number, z: number): void { const ac = this.ac, p = this.sitio(4, x, y, z), n = this.compas++ % 8, A = n < 3 || n === 5 || n === 7 ? [110, 164.8, 220, 277.2, 329.6] : [82.4, 146.8, 207.7, 293.7, 329.6], pun = (f: number, t: number, v: number): void => { const o = ac.createOscillator(), h = ac.createOscillator(), g = ac.createGain(), b = ac.createBiquadFilter(); o.type = 'triangle'; h.type = 'sawtooth'; o.frequency.value = f; h.frequency.value = f * 1.002; b.type = 'lowpass'; b.frequency.setValueAtTime(2600, t); b.frequency.exponentialRampToValueAtTime(500, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0003, t + .9); o.connect(b); h.connect(b); b.connect(g).connect(p); for (const q of [o, h]) { q.start(t); q.stop(t + .95); } }, t = ac.currentTime + .03; pun(A[0], t, .13); for (const [k, e] of [[1, .42], [2, .84], [2.5, 1.05]]) A.slice(1).forEach((f, i) => pun(f, t + e + (k === 2.5 ? 3 - i : i) * .014, .05)); setTimeout(() => p.disconnect(), 2600); }
  vida(ruidos: Ruido[]): void {
    const R = Math.random;
    for (const r of ruidos) { const x = r.x, y = r.z + .8, z = -r.y;
      if (r.t === 'azada') { this.golpe(x, y - .7, z, 190, .13, 1, 1.2, 'bandpass', 5); this.golpe(x, y - .7, z, 1500, .05, .2, 2, 'bandpass', 5); }
      else if (r.t === 'hoz') this.golpe(x, y, z, 3600, .24, .3, 1.1, 'bandpass', 4); else if (r.t === 'escoba') this.golpe(x, y - .7, z, 2300, .42, .24, .7, 'bandpass', 3);
      else if (r.t === 'garrucha') this.tono(x, y + 1, z, 620 + R() * 80, 910, .8, .05, 'sawtooth', 4); else if (r.t === 'esquila') { const f = 900 + R() * 500; for (const k of [1, 1.51, 2.32]) this.tono(x, y, z, f * k, f * k * .995, .5 / k, .1 / k, 'sine', 5); }
      else if (r.t === 'balido') { const f = 330 + R() * 150; this.voz(x, y, z, [f, f * 1.08, f * .9], .75, .35, 1150, 9); } else if (r.t === 'maullido') { const f = 560 + R() * 160; this.voz(x, y, z, [f * .8, f * 1.25, f * 1.1, f * .7], .45 + R() * .3, .16, 1700); } else if (r.t === 'ronroneo') { this.voz(x, y, z, [52, 56, 50, 55, 51], 2.6, .5, 320, 24); } else if (r.t === 'ladrido') { this.voz(x, y, z, [420, 560, 260], .15, .9, 900); this.golpe(x, y, z, 1100, .1, .5, 1, 'bandpass', 4); }
      else if (r.t === 'risa') { const f = 170 + R() * 130; for (let i = 0; i < 3 + R() * 4; i++) setTimeout(() => this.voz(x, y + .3, z, [f * (1.25 - i * .05), f * .95], .11, .3, 780), i * 165); }
      else if (r.t === 'jarras') { for (let i = 0; i < 3; i++) { this.golpe(x, y, z, 1900 + R() * 900, .05, .35, 6, 'bandpass', 3, i * .07 + R() * .04); this.golpe(x, y, z, 700, .04, .2, 3, 'bandpass', 3, i * .07); } }
      else if (r.t === 'porton') { this.golpe(x, y, z, 120, .5, 1.6, .8, 'lowpass', 6); this.golpe(x, y, z, 520, .12, .7, 1.4, 'bandpass', 6, .03); this.golpe(x, y, z, 1700, .06, .35, 5, 'bandpass', 5, .45); }
      else if (r.t === 'sordo') { this.voz(x, y, z, [105, 128, 88], 1.1, .3, 210, 5); this.golpe(x, y - .5, z, 85, .35, 1.1, .7, 'lowpass', 5, 1.5); }
      else if (r.t === 'guitarra') this.rasgueo(x, y, z);
      else if (r.t === 'mugido') { const f = 95 + R() * 35; this.voz(x, y + .4, z, [f, f * 1.25, f * 1.2, f * .85], 1.5 + R() * .8, .5, 420, 5); } else if (r.t === 'gruñido') { for (let i = 0; i < 2 + R() * 3; i++) this.voz(x, y - .3, z, [85 + R() * 40, 130, 75], .14 + R() * .1, .22, 520, 28); }
      else if (r.t === 'cabra') { const f = 430 + R() * 120; this.voz(x, y, z, [f, f * 1.1, f * .85], .6, .28, 1500, 11); } else if (r.t === 'sierra') { this.golpe(x, y, z, 2100, .34, .28, 1.4, 'bandpass', 4); this.golpe(x, y, z, 1700, .3, .2, 1.4, 'bandpass', 4, .5); } else if (r.t === 'ropa') { this.golpe(x, y - .5, z, 420, .12, .7, .9, 'bandpass', 4); this.golpe(x, y - .5, z, 1900, .16, .2, .8, 'bandpass', 4); }
      else if (r.t === 'hombre' || r.t === 'mujer' || r.t === 'niño') { const f = (r.t === 'hombre' ? 112 : r.t === 'mujer' ? 205 : 330) * (.9 + R() * .2), F = [500, 700, 900, 1250]; if (r.t === 'niño' && R() < .3) this.voz(x, y + .3, z, [f * 1.4, f * 2, f * 1.5], .35 + R() * .3, .16, 1400); else this.voz(x, y + .7, z, [f, f * (1 + R() * .25), f * (.8 + R() * .3)], .12 + R() * .16, .13, F[Math.floor(R() * 4)]); }
      else if (r.t === 'gallina') { for (let i = 0; i < 1 + R() * 2; i++) this.voz(x, y, z, [520 + R() * 90, 640, 430], .11 + R() * .1, .12, 1300); } else if (r.t === 'gallo') { this.voz(x, y, z, [520, 780, 760, 900, 880, 560], 1.6, .35, 1500, 6); }
      else if (r.t === 'martillo') for (const k of [1, 2.76, 5.4]) this.tono(x, y, z, 1240 * k, 1236 * k, .6 / k, .16 / k, 'sine', 5); else if (r.t === 'botas') { for (let i = 0; i < 4; i++) this.golpe(x + R() * 3, y - .8, z + R() * 3, 210 + R() * 160, .09, .5, 1.1, 'bandpass', 6, i * .012 + R() * .03); }
      else if (r.t === 'tambor') { this.golpe(x, y + .4, z, 175, .16, 1.5, 1.8, 'bandpass', 16); this.golpe(x, y + .4, z, 1500, .07, .5, .7, 'bandpass', 16); } else if (r.t === 'tiro') { this.golpe(x, y + .6, z, 900, .5, 5, .4, 'lowpass', 18); this.golpe(x, y + .6, z, 2600, .09, 3, .5, 'bandpass', 18); this.golpe(x + 40, y, z + 40, 300, 1.3, 1.6, .5, 'lowpass', 20, .35); }
      else if (r.t === 'casco') this.golpe(x, y - .8, z, 340, .06, .4, 1.6, 'bandpass', 3); else if (r.t === 'alondra') this.trino(x, y + 1, z, 12, .1);
    }
  }
  private corre: { p: PannerNode; g: GainNode } | null = null; private piedra: { p: PannerNode; g: GainNode } | null = null;
  /** El agua más cercana y la muela, que ronca cuando muele. */
  agua(a: { x: number; y: number; z: number; d: number }, molino: { x: number; y: number; z: number; d: number; dentro: boolean }): void {
    const ac = this.ac, t = ac.currentTime; if (!this.corre) { const hacer = (f: number, q: number, v: number, ref: number): { p: PannerNode; g: GainNode } => { const b = ac.createBiquadFilter(), g = ac.createGain(), p = this.sitio(ref); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; this.bucle(v).connect(b).connect(g).connect(p); return { p, g }; }; this.corre = hacer(1150, .8, .52, 1.6); this.piedra = hacer(150, 1.1, .4, 2.5); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 1.5; lg.gain.value = .12; l.connect(lg).connect(this.piedra.g.gain); l.start(); }
    const pon = (n: { p: PannerNode; g: GainNode }, q: { x: number; y: number; z: number }, v: number): void => { n.p.positionX.setTargetAtTime(q.x, t, .2); n.p.positionY.setTargetAtTime(q.z, t, .2); n.p.positionZ.setTargetAtTime(-q.y, t, .2); n.g.gain.setTargetAtTime(v, t, .3); };
    pon(this.corre, a, a.d < 60 ? .16 : 0); pon(this.piedra!, molino, molino.d > 45 ? 0 : molino.dentro ? .8 : .22);
  }
  roce(c: Carro): void { const [x, y] = c.punto(0, 0); this.golpe(x, c.z + .7, -y, 900, .5, .5, .8); this.golpe(x, c.z + .7, -y, 260, .3, .7, 1); }
  resoplido(c: Carro): void { const [x, y] = c.punto(3.7, 0); for (let i = 0; i < 2; i++) this.golpe(x, c.z + 1.4, -y, 700 + i * 250, .32, .22, .8, 'bandpass', 2, i * .13); }
  private readonly pisa = new Map<Bestia, number[]>();
  /** Cascos de un animal suelto. */
  cascos(b: Bestia, suelo: string): void { let p = this.pisa.get(b); if (!p) this.pisa.set(b, (p = [0, 0, 0, 0])); const g = b.aire === 'galope', t = b.aire === 'trote', d = suelo === 'calle' ? 1 : suelo === 'camino' ? .7 : .35; PATAS.forEach((q, i) => { const f = (b.fase - PISA[b.aire][i] + 1) % 1; if (f < p![i] - .5 && Math.hypot(b.v, b.w) > .15) { const [x, y] = b.punto(q.x, -q.z), k = .85 + Math.random() * .35; this.golpe(x, b.z, -y, 230 * k, .09, .55 * (g ? 1.6 : t ? 1.3 : 1), 1.4); this.golpe(x, b.z, -y, (d > .6 ? 1400 : 640) * k, .035, .3 * d, 3); } p![i] = f; }); }
  /** Un cañón muy lejos: casi solo se nota. `dx`, `dz`: hacia dónde queda. */
  canon(px: number, pz: number, dx: number, dz: number): void { const q = .6 + Math.random() * .5; this.golpe(px + dx * 60, 20, pz + dz * 60, 62, 1.9, 2.6 * q, .6, 'lowpass', 40); this.golpe(px + dx * 60, 20, pz + dz * 60, 110, .8, 1.1 * q, .5, 'lowpass', 40, .08); }
  relincho(b: Bestia): void { const [x, y] = b.punto(1); if (b.tipo === 'caballo') this.voz(x, b.z + 1.6, -y, [700, 1150, 980, 1050, 620], 1.1, .4, 1500, 13); else this.voz(x, b.z + 1.5, -y, [420, 610, 380], .7, .35, 1000, 8); }
  private eco: GainNode | null = null; private gota = 2; private pisada = 0;
  /** Bajo tierra: la calle se apaga y todo suena con eco de bóveda. */
  bajoTierra(si: boolean): void { const ac = this.ac, t = ac.currentTime; if (!this.eco) { const n = Math.floor(ac.sampleRate * 1.3), b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { const k = i / n; q += ((Math.random() * 2 - 1) - q) * (.55 - .4 * k); d[i] = q * (1 - k) ** 3.2 * (i < 300 ? i / 300 : 1); } } const co = ac.createConvolver(); co.buffer = b; this.eco = ac.createGain(); this.eco.gain.value = 0; this.sal.connect(co).connect(this.eco).connect(ac.destination); }
    this.eco.gain.setTargetAtTime(si ? .9 : 0, t, .15); if (si) { for (const g of [this.viento, this.mies.g, this.grillos, this.rodar.g, this.rodar.g2, ...(this.corre ? [this.corre.g, this.piedra!.g] : [])]) g.gain.setTargetAtTime(0, t, .2); } else this.viento.gain.setTargetAtTime(.012, t, .3); }
  /** Pisadas y goteo de abajo. */
  subsuelo(dt: number, a: Arriero, moja: boolean, humedo: boolean): void { if (a.v > .3 && Math.floor(a.fase * 2) !== this.pisada) { this.pisada = Math.floor(a.fase * 2); const k = .8 + Math.random() * .4; this.golpe(a.x, a.z, -a.y, (moja ? 900 : 240) * k, moja ? .16 : .08, moja ? .3 : .26, 1.1); if (moja) this.golpe(a.x, a.z, -a.y, 2600 * k, .1, .1, .8); } if ((this.gota -= dt) <= 0) { this.gota = (humedo ? .5 : 3) + Math.random() * (humedo ? 1.6 : 7); const w = Math.random() * 6.28, r = 2 + Math.random() * 7, f = 900 + Math.random() * 900; this.tono(a.x + Math.cos(w) * r, a.z, -a.y + Math.sin(w) * r, f, f * 1.7, .07, .13, 'sine', 3); } }
  noche = 0; private autillo = 5;
  tm = 0;
  oyente(px: number, py: number, pz: number, fx: number, fy: number, fz: number): void { const l = this.ac.listener; if (l.positionX) { l.positionX.value = px; l.positionY.value = py; l.positionZ.value = pz; l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz; } else { l.setPosition(px, py, pz); l.setOrientation(fx, fy, fz, 0, 1, 0); } }
  actualizar(dt: number, c: Carro, a: Arriero): void {
    const v = Math.hypot(c.v, c.w * .72), R = this.rodar, t = this.ac.currentTime, duro = c.barro > .1 ? .25 : c.suelo === 'campo' ? .45 : c.suelo === 'calle' ? 1 : .75;
    R.p.positionX.setTargetAtTime(c.x, t, .03); R.p.positionY.setTargetAtTime(c.z + .5, t, .03); R.p.positionZ.setTargetAtTime(-c.y, t, .03);
    R.g.gain.setTargetAtTime(Math.min(.6, v * .3) * (.6 + duro * .5), t, .06); R.f.frequency.setTargetAtTime(170 + v * 130 * duro, t, .1); R.g2.gain.setTargetAtTime(Math.min(.13, v * .05) * duro, t, .06);
    if ((this.proxPiedra -= dt * v) < 0) { this.proxPiedra = .12 + Math.random() * .75; if (duro > .3) { const l = Math.random() > .5 ? .72 : -.72, [x, y] = c.punto(0, l), q = Math.random(); this.golpe(x, c.z + .1, -y, 700 + q * 2200, .05, (.1 + q * q * .5) * duro, 2.5); if (q > .72) this.golpe(x, c.z + .6, -y, 150 + q * 60, .16, .55 * duro, 2); } }
    this.giroEje += v * dt / .65; if (this.giroEje > 2.9 + Math.random() * .5) { this.giroEje = 0; const [x, y] = c.punto(0, .7), f = 480 + Math.random() * 90; if (v > .15) this.tono(x, c.z + .65, -y, f, f * 1.32, .3 / Math.max(.8, v), .035, 'sawtooth'); }
    const trota = c.marcha === 3 && v > 2.3;
    PATAS.forEach((p, i) => { const f = (c.fase + (trota ? [0, .5, .5, 0][i] : p.f)) % 1; if (f < this.fases[i] - .5 && Math.hypot(c.v, c.w * 2.75) > .12) { const [x, y] = c.punto(2.62 + p.x + .35, -p.z), k = .8 + Math.random() * .4; if (c.barro > .1) this.golpe(x, c.z, -y, 420, .16, .3, .7, 'lowpass'); else { this.golpe(x, c.z, -y, 210 * k, .09, .75 * (trota ? 1.4 : 1), 1.4); this.golpe(x, c.z, -y, (duro > .6 ? 1250 : 640) * k, .035, .3 * duro, 3); } } this.fases[i] = f; });
    if (c.esfuerzo > .85) { this.jadeo += dt; if (this.jadeo > 2.4) { this.jadeo = 0; this.resoplido(c); } }
    if (!a.enCarro && Math.floor(a.fase * 2) !== this.pasoPie) { this.pasoPie = Math.floor(a.fase * 2); if (a.v > .3) { this.golpe(a.x, a.z, -a.y, 330 + Math.random() * 120, .08, .22, .9); this.golpe(a.x, a.z, -a.y, 1900, .05, .05, .8); } }
    if ((this.reloj -= dt) < 0) { this.reloj = .2; this.cerca = this.campo.mies(a.enCarro ? c.x : a.x, a.enCarro ? c.y : a.y); }
    const X = a.enCarro ? c.x : a.x, Y = a.enCarro ? c.y : a.y, raf = rafaga(X, Y, this.tm += dt), villa = X > 440 && X < 960 && Y > 135 && Y < 700, m = this.campo.momento;
    this.mies.g.gain.setTargetAtTime(this.cerca * (.006 + raf * .07) * (m === '1808-mayo' ? .6 : 1), t, .15); this.mies.f.frequency.setTargetAtTime(2600 + raf * 2200, t, .2); this.grillos.gain.setTargetAtTime((villa ? .001 : m === '1808-mayo' ? .0008 : .005) * (1 + this.noche * 1.6), t, 1.5);
    if (this.noche > .6 && (this.autillo -= dt) < 0) { this.autillo = 2.7 + Math.random() * .25; this.tono(620, c.z + 12, -430, 1290, 1240, .28, .16, 'sine', 14); }
    if (this.noche < .7 && (this.pajaro -= dt) < 0) { this.pajaro = 2.5 + Math.random() * 6; const an = Math.random() * 6.28, D = 18 + Math.random() * 35; this.trino(X + Math.cos(an) * D, c.z + 8 + Math.random() * 14, -(Y + Math.sin(an) * D), villa ? 3 + Math.random() * 4 : 8 + Math.random() * 22, villa ? .06 : .085); }
    this.viento.gain.setTargetAtTime(.01 + .008 * Math.sin(t * .23) + .005 * Math.sin(t * .71), t, .5);
  }
}
