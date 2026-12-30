import * as THREE from 'three';
import { C, azar, type Campo } from '../sim/campo.ts';
import type { Mapa } from '../sim/mapa.ts';
import type { Carro } from '../sim/carro.ts';
import { AMAPOLA, ASPECTO } from './aspecto.ts';
import { TABLA, type Calidad } from './calidad.ts';
/** Campo dibujado: color del suelo a cualquier distancia, y matas instanciadas solo alrededor de quien mira.
 *  Las matas no se crean ni se borran al andar: la gráfica las recoloca en una baldosa que se repite. */
/** Hasta dónde llega la flora fina: el tramo y lo que se ve desde él. */
export const RAFAGA = `float rafaga(vec2 p,float t){float u=p.x*.9+p.y*.44-t*5.2,v=-p.x*.44+p.y*.9,a=sin(u*.047+sin(v*.031)*1.4)*.5+.5,b=sin(u*.13+v*.05+2.)*.5+.5;return a*a*(.55+.45*b);}`;
/** Cuánto de lo que rodea a un punto es mies, de 0 a 1: en los bordes de la parcela ralea y baja. */
export const BORDE = /* glsl */`float borde(vec2 p){float b=0.;for(int i=0;i<4;i++){vec2 o=(i<2?vec2(1.,.35):vec2(-.35,1.))*(i%2==0?1.5:-1.5);vec4 q=datoS(p+o);if(q.a>128.&&(q.r>.5&&q.r<2.5))b+=.25;}return b;}`;
export interface Compartido { uDato: { value: THREE.Texture }; uCampo: { value: THREE.Texture }; uT: { value: number }; uOjo: { value: THREE.Vector4 }; uZona: { value: THREE.Vector3 } }

export function texturas(campo: Campo): Compartido {
  const n = campo.d.n, dato = new Uint8Array(n * n * 4), color = new Uint8Array(n * n * 4), A = ASPECTO[campo.momento], rgb = A.map((a) => [a.suelo >> 16 & 255, a.suelo >> 8 & 255, a.suelo & 255]);
  const giro = campo.d.pago.map((p) => Math.round(campo.d.giro[p] / Math.PI * 255) & 255), tono = Uint8Array.from({ length: campo.d.parcelas }, (_, k) => azar(k, 11) * 255);
  for (let k = 0, i = 0; k < n * n; k++, i += 4) {
    const c = campo.enIndice(k), p = campo.parcela[k], q = campo.tipo[k] === 0 || c === C.huerta ? .86 + tono[p] / 255 * .28 : 1, r = rgb[c]; dato[i] = c; dato[i + 1] = giro[p]; dato[i + 2] = tono[p]; dato[i + 3] = 255;
    color[i] = Math.min(255, r[0] * q); color[i + 1] = Math.min(255, r[1] * q); color[i + 2] = Math.min(255, r[2] * q); color[i + 3] = 255;
  }
  const td = new THREE.DataTexture(dato, n, n); td.needsUpdate = true;
  const tc = new THREE.DataTexture(color, n, n); tc.colorSpace = THREE.SRGBColorSpace; tc.generateMipmaps = true; tc.minFilter = THREE.LinearMipmapLinearFilter; tc.magFilter = THREE.LinearFilter; tc.anisotropy = 8; tc.needsUpdate = true;
  return { uDato: { value: td }, uCampo: { value: tc }, uT: { value: 0 }, uOjo: { value: new THREE.Vector4() }, uZona: { value: new THREE.Vector3(campo.d.x, campo.d.y, campo.d.paso) } };
}
/** Quita las matas de alrededor de un punto: el cauce, una puerta. Con `tierra`, el suelo queda pisado. */
export function despeja(u: Compartido, x: number, y: number, r: number, tierra = false): void {
  const z = u.uZona.value, d = (u.uDato.value.image as { data: Uint8Array; width: number }), c = (u.uCampo.value.image as { data: Uint8Array }).data, n = d.width, I = (x - z.x) / z.z, J = (y - z.y) / z.z, R = r / z.z;
  for (let j = Math.max(0, Math.floor(J - R)); j <= Math.min(n - 1, J + R); j++) for (let i = Math.max(0, Math.floor(I - R)); i <= Math.min(n - 1, I + R); i++) { const l = Math.hypot(i + .5 - I, j + .5 - J) / R; if (l >= 1) continue; const k = (j * n + i) * 4; d.data[k + 3] = 0; if (tierra) { const w = Math.min(1, (1 - l) / .55); [0x9f, 0x8a, 0x6a].forEach((v, q) => { c[k + q] += (v - c[k + q]) * w; }); } }
  u.uDato.value.needsUpdate = u.uCampo.value.needsUpdate = true;
}
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Geometría de una mata: posición, y 'parte' = altura relativa y si es espiga o flor. */
class Mata { p: number[] = []; q: number[] = []; t(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: number): void { for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.q.push(Math.max(0, Math.min(1, v.y)), e); } } }
function cañas(n: number, ancho: number, grueso: number, espiga: number): Mata {
  const m = new Mata(); for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = ancho * Math.sqrt((i + .5) / n), x = Math.cos(a) * r, z = Math.sin(a) * r, h = .8 + (i * .37 % 1) * .2, b = a * 1.7, dx = Math.cos(b) * grueso, dz = Math.sin(b) * grueso, tx = x + Math.cos(a) * .07, tz = z + Math.sin(a) * .07, e = h - espiga;
    m.t(V(x - dx, 0, z - dz), V(x + dx, 0, z + dz), V(tx, espiga ? e : h, tz), 0);
    if (espiga) { const w = grueso * 1.15; m.t(V(tx, e - .03, tz), V(tx + dx / grueso * w, e + espiga * .4, tz + dz / grueso * w), V(tx, h + .04, tz), 1); m.t(V(tx, e - .03, tz), V(tx, h + .04, tz), V(tx - dx / grueso * w, e + espiga * .4, tz - dz / grueso * w), 1); }
  } return m;
}
/** Haz ancho y dentado para media distancia. */
function haces(n: number, ancho: number): Mata { const m = new Mata(); for (let k = 0; k < n; k++) { const a = k * Math.PI / n + .3, c = Math.cos(a), s = Math.sin(a), D = 7; for (let i = 0; i < D; i++) { const u = (i / D - .5) * 2 * ancho, w = 2 * ancho / D, h = (.74 + (i * .61 + k * .3) % 1 * .3) * (1 - .3 * (u / ancho) ** 2), z = ((i * .77 + k * .4) % 1 - .5) * .3, X = (t: number): number => t * c - z * s, Z = (t: number): number => t * s + z * c; m.t(V(X(u + w * .2), 0, Z(u + w * .2)), V(X(u + w * .8), 0, Z(u + w * .8)), V(X(u + w * .5), h, Z(u + w * .5)), 0); m.t(V(X(u + w * .22), h - .2, Z(u + w * .22)), V(X(u + w * .78), h - .16, Z(u + w * .78)), V(X(u + w * .5), h + .03, Z(u + w * .5)), 1); } } return m; }
function arbusto(): Mata {
  const m = new Mata(), g = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'), bolas: number[][] = [[0, .5, 0, .5]];
  for (const [x, y, z, r] of bolas) for (let i = 0; i < g.count; i += 3) { const v = [0, 1, 2].map((k) => { const a = V(g.getX(i + k), g.getY(i + k), g.getZ(i + k)), s = r * (.8 + .4 * azar(Math.round(a.x * 90 + a.z * 50), Math.round(a.y * 70 + x * 9))); return V(x + a.x * s, y + a.y * s * .95, z + a.z * s); }); m.t(v[0], v[1], v[2], 0); }
  return m;
}
/** Mata con normales y con sitio dentro de la hoja, para dibujar la hoja en la gráfica: u, v y clase (0 madera, 1 hoja, 2 racimo). */
class MataVid extends Mata { n: number[] = []; h: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, uv: number[][], k: number, e: number): void { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); this.t(a, b, c, e); uv.forEach(([u, v]) => { this.n.push(n.x, n.y, n.z); this.h.push(u, v, k); }); }
  /** Rama o tronco de sección poligonal entre dos puntos. */
  palo(a: THREE.Vector3, b: THREE.Vector3, r: number, s: number, l: number, e = 2): void { const d = b.clone().sub(a).normalize(), x = V(d.y, -d.x, .3).cross(d).normalize(), y = d.clone().cross(x), q = (o: THREE.Vector3, i: number, k: number): THREE.Vector3 => o.clone().addScaledVector(x, Math.cos(i / l * 6.2832) * k).addScaledVector(y, Math.sin(i / l * 6.2832) * k); for (let i = 0; i < l; i++) { const A = q(a, i, r), B = q(a, i + 1, r), C = q(b, i + 1, s), D = q(b, i, s); this.tri(A, B, C, [[0, 0], [1, 0], [1, 1]], 0, e); this.tri(A, C, D, [[0, 0], [1, 1], [0, 1]], 0, e); } }
  /** Tronco de una pieza, con nudos y normales suaves. La corteza la dibuja la gráfica: clase 0, u por fuera de 0 a 1. */
  tronco(P: (k: number) => THREE.Vector3, R: (k: number, a: number) => number, l: number, n: number): void { const q = (i: number, j: number): THREE.Vector3 => { const k = Math.min(1, j / n), a = i / l * 6.2832; return P(k).add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(j > n ? .004 : R(k, a))).add(V(0, j > n ? .012 : 0, 0)); }, c = (i: number): THREE.Vector3 => V(Math.cos(i / l * 6.2832), .1, Math.sin(i / l * 6.2832)); for (let j = 0; j <= n; j++) for (let i = 0; i < l; i++) for (const T of [[[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 1], [1, 0]]]) { const v = T.map(([a, b]) => q(i + a, j + b)); this.t(v[0], v[1], v[2], 2); for (const [a, b] of T) { const m = c(i + a); this.n.push(m.x, m.y, m.z); this.h.push(2 + (i + a) / l * 6.2832, (j + b) / n, 0); } } }
  /** Lámina doblada por el nervio de en medio. */
  lamina(o: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, r: number, dobla: number, k: number): void { const z = x.clone().cross(y), q = (u: number, v: number): THREE.Vector3 => o.clone().addScaledVector(x, u * r).addScaledVector(y, (v + .55) * r).addScaledVector(z, (Math.abs(u) * dobla - v * v * .12) * r); if (dobla) for (const s of [-1, 1]) { const a = [0, -1], b = [s, -1], c = [s, 1], d = [0, 1], w = s > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; for (const f of [0, 3]) this.tri(q(w[f][0], w[f][1]), q(w[f + 1][0], w[f + 1][1]), q(w[f + 2][0], w[f + 2][1]), [w[f], w[f + 1], w[f + 2]], k, 0); } else { const w = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const f of [0, 3]) this.tri(q(w[f][0], w[f][1]), q(w[f + 1][0], w[f + 1][1]), q(w[f + 2][0], w[f + 2][1]), [w[f], w[f + 1], w[f + 2]], k, 0); } }
}
/** Cepa en vaso, sin espaldera: tronco retorcido, brazos con sus sarmientos y hojas por los dos lados. `fina` es la de al lado; las otras llevan menos hojas y más grandes. */
function cepa(fina: 0 | 1 | 2, racimos: boolean): MataVid {
  const m = new MataVid(), l = [4, 7, 14][fina], nT = [3, 6, 13][fina]; m.tronco((k) => V(.03 * Math.sin(k * 5.2) + .012 * Math.sin(k * 13), -.05 + k * .37, .026 * Math.sin(k * 4.1 + 1) - .02), (k, a) => (.058 - .02 * k + .026 * Math.exp(-k * 7) + .02 * Math.exp(-((k - .93) ** 2) * 60)) * (1 + .13 * Math.sin(a * 3 + k * 7) + .07 * Math.sin(a * 7 - k * 11)), l, nT);
  const S = [6, 8, 9][fina], H = [5, 11, 17][fina], g0 = [.155, .098, .076][fina];
  for (let s = 0; s < S; s++) { const r = (i: number): number => azar(s * 40 + i, 61), a = s / S * 6.283 + r(1) * .5, ab = .42 + r(2) * .26, al = .52 + r(3) * .26, e = V(Math.cos(a), 0, Math.sin(a)), P = (t: number): THREE.Vector3 => V(0, .27 + al * (1.55 * t - .85 * t * t), 0).addScaledVector(e, .03 + ab * t + .04 * Math.sin(t * 5 + s)); if (fina) { const n = fina > 1 ? 5 : 2; for (let i = 0; i < n; i++) m.palo(P(i / n), P((i + 1) / n), .010 * (1 - i / n) + .003, .010 * (1 - (i + 1) / n) + .002, 3, i ? 3 : 2); }
    for (let h = 0; h < H; h++) { const k = s * 60 + h, z = (i: number): number => azar(k, 70 + i), t = .1 + .92 * (h + z(1) * .6) / H, b = a + (h % 2 ? 1 : -1) * (.6 + z(2) * 1.5), pe = .05 + z(3) * .09, o = P(Math.min(1, t)).add(V(Math.cos(b) * pe, z(4) * .05 - .005, Math.sin(b) * pe)), cae = .25 + z(5) * 1.05, y = V(Math.cos(b) * Math.cos(cae), -Math.sin(cae), Math.sin(b) * Math.cos(cae)), x = V(-Math.sin(b), (z(6) - .5) * .7, Math.cos(b)).normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); const gr = g0 * (.62 + z(7) * .66) * (t > .85 ? .6 : 1), pie = P(Math.min(1, t)); o.sub(pie).multiplyScalar(fina > 1 ? 1 : .55).add(pie).addScaledVector(y, .25 * gr); m.lamina(o, x, y, gr, fina > 1 ? .22 + z(8) * .5 : 0, 1); if (fina > 1) m.palo(pie, o.clone().addScaledVector(y, -.42 * gr), .0026, .0018, 3, 3); }
    if (racimos && fina && s % 2) { const o = P(.3).add(V(0, -.05, 0)); for (const w of [0, 1.57]) m.lamina(o, V(Math.cos(a + w), 0, Math.sin(a + w)), V(0, -1, 0), .055, 0, 2); } }
  return m;
}
/** La hoja de vid: cinco lóbulos con dientes, nervios que salen del pezón y envés pálido. */
const HOJA_VID = /* glsl */`{vec2 q=vHoja.xy;float cl=vHoja.z,px=fwidth(q.x)+fwidth(q.y);if(cl<.5&&q.x>1.5){float u=(q.x-2.)*5.+sin(q.y*9.+q.x*3.)*.5,ti=abs(fract(u)-.5)*2.,ro=fract(sin(floor(u)*12.9+floor(q.y*7.+fract(sin(floor(u))*7.)*5.)*4.1)*437.);diffuseColor.rgb*=mix(1.,(.5+.85*smoothstep(.06,.5,ti))*(.72+.6*ro),1.-smoothstep(.4,1.5,px*5.))*vec3(1.12,1.05,.98);}if(cl>1.5){q.y=-q.y;vec2 g=q*vec2(3.2,3.6),c=floor(g),f=fract(g)-.5;float fo=1.-smoothstep(.75,.95,abs(q.x)/(.95-.7*smoothstep(-.6,1.,-q.y)));if(fo<.5||dot(f,f)>.26)discard;diffuseColor.rgb=vec3(.16,.25,.06)*(1.25-1.9*dot(f,f))*(.85+.3*fract(sin(dot(c,vec2(7.,3.)))*43.));}
 else if(cl>.5){vec2 p=q-vec2(0.,-.55);float an=atan(p.x,p.y),r=length(p),R=.0,ne=1.;for(int i=0;i<5;i++){float c=float(i-2)*1.02,L=i==2?1.5:abs(float(i-2))<1.5?1.2:.78,d=an-c;R=max(R,L*(1.-.62*min(1.,d*d*3.4)));vec2 e=vec2(sin(c),cos(c));float s=dot(p,e),w=abs(p.x*e.y-p.y*e.x);if(s>0.&&s<L)ne=min(ne,w/(.034*(1.-.7*s/L)+px*.4));
  float ra=abs(fract((s-w*.9)*4.2)-.5)/4.2;if(s>0.&&s<L&&w<s*.5)ne=min(ne,.35+ra/(.016+px*.5));}
  R*=1.-.07*abs(fract(an*5.6)*2.-1.);if(px<.7&&r>R&&!(r<.12))discard;float n=1.-smoothstep(.4,1.,ne);bool en=!gl_FrontFacing;diffuseColor.rgb*=en?vec3(1.28,1.24,1.5):vec3(1.);diffuseColor.rgb*=1.+.3*n*(1.-smoothstep(.1,.5,px))-.16*smoothstep(R*.55,R,r)*(1.-n);}}`;
/** Garbanzo y hortaliza: tallos abiertos con hojuelas a los lados. */
function planta(): Mata {
  const m = new Mata(); for (let s = 0; s < 8; s++) { const a = s * .785 + azar(s, 51) * .5, ab = .28 + azar(s, 52) * .3, h = .7 + azar(s, 53) * .3, P = (t: number): THREE.Vector3 => V(Math.cos(a) * ab * t, h * t * (1.25 - .25 * t), Math.sin(a) * ab * t), l = V(-Math.sin(a), 0, Math.cos(a)); m.t(P(0).addScaledVector(l, -.012), P(0).addScaledVector(l, .012), P(1), 0);
    for (let i = 0; i < 7; i++) { const o = P(.22 + i * .13), r = .15 - i * .009; for (const e of [-1, 1]) { const q = o.clone().addScaledVector(l, e * r).add(V(Math.cos(a) * .06, .05, Math.sin(a) * .06)); m.t(o, o.clone().lerp(q, .55).add(V(Math.cos(a) * .055, .02, Math.sin(a) * .055)), q, 0); m.t(o, q, o.clone().lerp(q, .55).add(V(-Math.cos(a) * .05, -.02, -Math.sin(a) * .05)), 0); } } }
  return m;
}
function gavilla(): Mata { const m = new Mata(); for (const [ox, oz, g] of [[0, 0, 0], [.55, .2, 1], [.15, .6, 2.2]]) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + g, b = (i + 1) / 6 * 6.283 + g, P = (t: number, r: number, y: number): THREE.Vector3 => V(ox + Math.cos(t) * r + (y - .5) * .12 * Math.cos(g), y, oz + Math.sin(t) * r + (y - .5) * .12 * Math.sin(g)); m.t(P(a, .26, 0), P(b, .26, 0), P(b, .11, .5), 0); m.t(P(a, .26, 0), P(b, .11, .5), P(a, .11, .5), 0); m.t(P(a, .11, .5), P(b, .11, .5), P((a + b) / 2, .32, 1), 1); } return m; }

interface Capa { siempre: boolean; malla: THREE.Mesh; geo: THREE.InstancedBufferGeometry; paso: number; lado: { value: number }; radio: { value: number }; r0: number; lejos: boolean; centro: { value: THREE.Vector2 }; tiene: boolean[] }
/** La baldosa solo cubre lo que se ve delante: 1,6 radios de lado, adelantada medio radio. */
const BALDOSA = 1.6, ADELANTO = .5;

export class Vegetacion {
  readonly grupo = new THREE.Group(); readonly uso: Compartido; readonly uCarro = { value: new THREE.Vector4() }; private readonly capas: Capa[] = []; private revisa = 0; /** Con la flora fina encendida, esta solo dibuja viñas y gavillas. */ readonly uAparta = { value: 0 }; private ux = 1e9; private uy = 0;
  readonly hf: THREE.DataTexture; readonly hz: THREE.DataTexture; private readonly mapa: Mapa; private readonly campo: Campo; calidad: Calidad = 'alta';
  constructor(mapa: Mapa, campo: Campo, uso: Compartido) {
    this.uso = uso; this.mapa = mapa; this.campo = campo; const A = ASPECTO[campo.momento], { fino, zona } = mapa.rel;
    const tex = (r: typeof fino, f: (x: number, y: number) => number): THREE.DataTexture => { const d = new Float32Array(r.nx * r.ny); for (let j = 0, k = 0; j < r.ny; j++) for (let i = 0; i < r.nx; i++) d[k++] = f(r.x + i * r.paso, r.y + j * r.paso); const t = new THREE.DataTexture(d, r.nx, r.ny, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.hf = tex(fino, (x, y) => mapa.altura(x, y)); this.hz = tex(zona, (x, y) => mapa.altura(x, y));
    const si = (...k: number[]) => (v: number[]): number[] => v.map((x, i) => k.includes(i) ? x : 0), altos = A.map((a) => a.alto), densos = A.map((a) => a.denso), arb = A.map((a) => a.arbusto ?? 0);
    const mies = [C.trigo, C.cebada], hierba = [C.linde, C.prado, C.era, C.vereda, C.rastrojo, C.gavillas, C.pisado, C.barbecho, C.garbanzo, C.vina, C.huerta];
    this.capa(cañas(5, .15, .0085, .13), 19, .245, si(...mies)(altos), densos, {});
    this.capa(cañas(11, .19, .0085, .06), 17, .3, si(...hierba)(altos), densos, { flores: AMAPOLA[campo.momento] });
    this.capa(haces(2, .4), 74, .86, si(...mies)(altos), densos, { hueco: 13, lejos: true });
    this.capa(haces(2, .36), 50, .9, si(C.linde, C.prado, C.pisado)(altos), densos, { flores: AMAPOLA[campo.momento], hueco: 11, lejos: true });
    this.capa(planta(), 15, .62, si(C.garbanzo, C.huerta)(arb), densos.map(() => 1), { fila: .78, paso: .55, verde: true });
    this.capa(arbusto(), 38, .62, si(C.garbanzo, C.huerta)(arb), densos.map(() => 1), { fila: .78, paso: .55, hueco: 11, verde: true, lejos: true });
    const uva = campo.momento !== '1808-mayo'; for (const [k, r, h] of [[2, 19, 0], [1, 46, 17]] as const) this.capa(cepa(k, uva), r, 1.75, si(C.vina)(arb), densos.map(() => 1), { fila: 2.2, paso: 2.2, hueco: h, verde: true, vid: true, siempre: true });
    this.capa(cepa(0, false), 130, 1.75, si(C.vina)(arb), densos.map(() => 1), { fila: 2.2, paso: 2.2, hueco: 40, verde: true, vid: true, lejos: true, siempre: true });
    if (campo.momento !== '1808-mayo') this.capa(gavilla(), 170, 7, si(C.gavillas)(A.map(() => .95)), densos.map(() => 1), { fila: 8, paso: 9, lejos: true, sombra: true, siempre: true });
  }
  private capa(m: Mata, radio: number, paso: number, altos: number[], densos: number[], o: { flores?: number; hueco?: number; fila?: number; paso?: number; verde?: boolean; /** Hojas de vid dibujadas en la gráfica. */ vid?: boolean; lejos?: boolean; sombra?: boolean; /** Se dibuja también con la flora fina. */ siempre?: boolean }): void {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('parte', new THREE.Float32BufferAttribute(m.q, 2)); if (m instanceof MataVid) { g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3)); g.setAttribute('hoja', new THREE.Float32BufferAttribute(m.h, 3)); }
    const A = ASPECTO[this.campo.momento], ur = { value: radio }, lado = { value: 1 }, centro = { value: new THREE.Vector2() }, { fino, zona } = this.mapa.rel, col = (f: (a: typeof A[0]) => number): THREE.Color[] => A.map((a) => new THREE.Color(f(a)));
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (h) => {
      Object.assign(h.uniforms, { ...this.uso, uCarro: this.uCarro, uHf: { value: this.hf }, uHz: { value: this.hz }, uF: { value: new THREE.Vector4(fino.x, fino.y, fino.nx, fino.ny) }, uZ: { value: new THREE.Vector4(zona.x, zona.y, zona.nx, zona.paso) }, uAlto: { value: altos }, uDenso: { value: densos }, uMata: { value: col((a) => o.verde ? 0x587a3e : a.mata) }, uPunta: { value: col((a) => o.verde ? 0x7ba650 : a.punta) }, uLado: lado, uRadio: ur, uCentro: centro, uFila: { value: new THREE.Vector2(o.fila ?? 0, o.paso ?? 0) }, uFlor: { value: o.flores ?? 0 }, uHueco: { value: o.hueco ?? 0 } });
      h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 parte; attribute vec4 sitio; uniform sampler2D uDato,uHf,uHz; uniform vec3 uZona; uniform vec4 uF,uZ,uOjo,uCarro; uniform float uAlto[16],uDenso[16],uLado,uRadio,uT,uFlor,uHueco; uniform vec3 uMata[16],uPunta[16]; uniform vec2 uCentro,uFila; varying vec3 vTono;${o.vid ? 'attribute vec3 hoja;varying vec3 vHoja;' : ''}
        ${RAFAGA}
        float bil(sampler2D s,vec2 q,ivec2 m){q=clamp(q,vec2(0.),vec2(m)-1.001);ivec2 i=ivec2(q);vec2 f=q-vec2(i);return mix(mix(texelFetch(s,i,0).r,texelFetch(s,i+ivec2(1,0),0).r,f.x),mix(texelFetch(s,i+ivec2(0,1),0).r,texelFetch(s,i+ivec2(1,1),0).r,f.x),f.y);}
        float alturaS(vec2 p){vec2 q=p-uF.xy;if(q.x>1.&&q.y>1.&&q.x<uF.z-2.&&q.y<uF.w-2.)return bil(uHf,q,ivec2(uF.zw));return bil(uHz,(p-uZ.xy)/uZ.w,ivec2(int(uZ.z)));}
        vec4 datoS(vec2 p){ivec2 i=ivec2(floor((p-uZona.xy)/uZona.z));if(i.x<0||i.y<0||i.x>1999||i.y>1999)return vec4(0.);return texelFetch(uDato,i,0)*255.;}
        ${BORDE}`)
        .replace('#include <begin_vertex>', `
        vec2 p=uCentro+mod(sitio.xy-uCentro,uLado)-uLado*.5; vec4 dt=datoS(p); int cod=int(dt.r+.5);
        if(uFila.x>0.){float an=dt.g/255.*PI;vec2 e=vec2(cos(an),sin(an)),f=vec2(-e.y,e.x);vec2 q=vec2((floor(dot(p,e)/uFila.y)+.5)*uFila.y,(floor(dot(p,f)/uFila.x)+.5)*uFila.x);p=e*q.x+f*q.y+(sitio.zw-.5)*.12*uFila.y;dt=datoS(p);cod=int(dt.r+.5);}
        float d=distance(p,uOjo.xy),alto=uAlto[cod]*(.86+.28*dt.b/255.)*(.84+.32*sitio.w); if(dt.a<128.)alto=0.; if(sitio.z>uDenso[cod]*(d<uRadio?1.:0.))alto=0.;
        alto*=1.-smoothstep(uRadio*.72,uRadio,d); if(uHueco>0.)alto*=smoothstep(uHueco*.5,uHueco,d);${o.fila || o.flores !== undefined || o.sombra ? '' : ' if(alto>.001){float bo=borde(p);if(fract(sitio.w*17.3)>.25+.75*bo)alto=0.;alto*=mix(.4,1.,bo)*(.88+.24*fract(sitio.w*53.7));}'}
        vec3 transformed=vec3(0.,-9999.,0.); vTono=vec3(0.);
        if(alto>.001){
        vec2 r=p-uCarro.xy; float ca=cos(uCarro.z),sa=sin(uCarro.z); vec2 lc=vec2(r.x*ca+r.y*sa,-r.x*sa+r.y*ca); if(lc.x>-1.3&&lc.x<3.7&&abs(lc.y)<.92)alto*=.16;
        float g=rafaga(p,uT),gi=sitio.z*6283.; float cg=cos(gi),sg=sin(gi); vec3 l=position; l.xz=mat2(cg,sg,-sg,cg)*l.xz;
        float an2=${o.verde || o.sombra ? 'alto' : 'min(1.,alto*2.2)'}; bool flor=uFlor>0.&&fract(sitio.w*37.)<uFlor&&cod==${C.linde}; if(uFlor>0.&&!flor&&parte.y>.5&&parte.y<1.5)l=vec3(0.);
        transformed=vec3(p.x+l.x*an2,alturaS(p)+l.y*alto-.02,-p.y+l.z*an2);
        float cede=${o.sombra ? '0.' : o.verde ? '.04' : '.34'}*l.y*l.y*alto*(g*1.15+.12*sin(uT*3.1+sitio.w*20.+p.x*.7)); transformed.x+=cede*.9; transformed.z-=cede*.44; transformed.y-=cede*.25;
        vTono=mix(uMata[cod]*.62,uPunta[cod],parte.x); if(parte.y>1.5)vTono=${o.vid ? 'parte.y>2.5?vec3(.17,.16,.05):' : ''}vec3(.12,.08,.05); ${o.vid ? 'vHoja=hoja;if(hoja.z>.5)vTono=mix(vec3(.07,.115,.028),vec3(.145,.20,.05),clamp(parte.x*.8+.4*fract(position.x*31.+position.z*17.),0.,1.))*mix(vec3(.82,.92,.95),vec3(1.22,1.06,.8),fract(sitio.w*7.3+floor(hoja.z+position.y*4.)*.37));' : ''} vTono*=.84+.3*sitio.w+.12*dt.b/255.+g*.16*parte.x; if(flor&&parte.y>.5&&fract(l.x*97.)<.6)vTono=vec3(.72,.035,.02);}`)
        .replace('#include <defaultnormal_vertex>', o.vid ? 'float gn=sitio.z*6283.;vec3 no=normal;no.xz=mat2(cos(gn),sin(gn),-sin(gn),cos(gn))*no.xz;if(hoja.z>.5&&no.y<0.)no=-no;vec3 transformedNormal=normalize(normalMatrix*normalize(no+vec3(0.,.35,0.)));' : 'vec3 transformedNormal=normalize(normalMatrix*normalize(vec3(.25,1.,-.35)+vec3(position.x,0.,position.z)*' + (o.verde || o.sombra ? '1.6' : '.7') + '));');
      h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTono;' + (o.vid ? 'varying vec3 vHoja;' : '')).replace('#include <color_fragment>', 'diffuseColor.rgb*=vTono;' + (o.vid ? HOJA_VID : '')).replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
      // La hoja deja pasar parte del sol: ninguna queda negra por el lado de la sombra
      if (o.vid) h.fragmentShader = h.fragmentShader.replace('#include <opaque_fragment>', `
#if NUM_DIR_LIGHTS>0
if(vHoja.z>.5){float a=max(0.,-dot(normal,directionalLights[0].direction));outgoingLight+=diffuseColor.rgb*vec3(1.1,1.15,.55)*directionalLights[0].color*(a*.16+.025);}
#endif
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => `mata${o.verde}${o.sombra}${o.vid}${!!o.fila}${o.flores !== undefined}`;
    const malla = new THREE.Mesh(g, mat); malla.frustumCulled = false; malla.receiveShadow = true; this.grupo.add(malla); this.capas.push({ malla, geo: g, paso, lado, radio: ur, r0: radio, lejos: !!o.lejos, siempre: !!o.siempre, centro, tiene: altos.map((a, i) => a > 0 && densos[i] > 0) });
  }
  poner(c: Calidad): void { this.calidad = c; const n = TABLA[c]; for (const k of this.capas) {
      k.radio.value = k.r0 * (k.lejos ? n.lejos : n.radio); const L = Math.ceil(k.radio.value * BALDOSA / k.paso), q = k.lejos ? Math.max(.5, n.denso) : n.denso, s = new Float32Array(Math.ceil(L * L * 1.02) * 4); let c = 0; k.lado.value = L * k.paso;
      for (let i = 0; i < L * L && c < s.length; i++) if (azar(i, 6) < q) { s.set([(i % L + azar(i, 1) * .9) * k.paso, (Math.floor(i / L) + azar(i, 2) * .9) * k.paso, azar(i, 3), azar(i, 4)], c); c += 4; }
      k.geo.dispose(); k.geo.setAttribute('sitio', new THREE.InstancedBufferAttribute(s.slice(0, c), 4)); k.geo.instanceCount = c / 4;
    } this.revisa = 0; }
  /** ¿Hay algo de esta capa cerca? Dentro de la villa casi todas se apagan. */
  private hay(k: Capa, x: number, y: number): boolean { const R = k.radio.value, e = R < 25 ? 3 : R < 60 ? 5 : 9; for (let b = -R; b <= R; b += e) for (let a = -R; a <= R; a += e) if (a * a + b * b < R * R && k.tiene[this.campo.cubierta(x + a, y + b)]) return true; return false; }
  actualizar(t: number, x: number, y: number, yaw: number, carro: Carro): void {
    this.uso.uT.value = t; this.uso.uOjo.value.set(x, y, 0, 0); this.uCarro.value.set(carro.x, carro.y, carro.a, 0); const ver = (this.revisa = (this.revisa + 1) % 20) === 1 || Math.hypot(x - this.ux, y - this.uy) > 4; if (ver) { this.ux = x; this.uy = y; }
    for (const k of this.capas) { const d = k.radio.value * ADELANTO; k.centro.value.set(x + Math.cos(yaw) * d, y + Math.sin(yaw) * d); if (ver) k.malla.visible = (k.siempre || !this.uAparta.value) && this.hay(k, x, y); }
  }
}

/** Polvo: ruedas y cascos en camino seco. */
export class Polvo {
  readonly puntos: THREE.Points; private readonly p = new Float32Array(180 * 3); private readonly e = new Float32Array(180 * 2); private readonly v = new Float32Array(180 * 3); private i = 0; private falta = 0;
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('e', new THREE.BufferAttribute(this.e, 2));
    this.puntos = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 900 } }, vertexShader: 'attribute vec2 e;varying float a;uniform float alto;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;a=e.x>0.?.2*e.x*(1.-e.x)*4.*e.y:0.;gl_PointSize=a>0.?min(220.,alto*(.25+(1.-e.x)*.9)/max(.4,-m.z)):0.;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||a<=0.)discard;gl_FragColor=vec4(.74,.64,.5,a*(1.-d)*(1.-d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); this.puntos.frustumCulled = false;
  }
  echar(x: number, y: number, z: number, k: number): void { const i = this.i = (this.i + 1) % 180; this.p.set([x + (Math.random() - .5) * .25, z + .08, -y + (Math.random() - .5) * .25], i * 3); this.v.set([(Math.random() - .3) * .5, .18 + Math.random() * .3, (Math.random() - .6) * .4], i * 3); this.e[i * 2] = 1; this.e[i * 2 + 1] = k; }
  actualizar(dt: number, c: Carro, alto: number): void {
    (this.puntos.material as THREE.ShaderMaterial).uniforms.alto.value = alto; const v = Math.abs(c.v); if (c.barro < .08 && v > .5 && (this.falta -= dt * v * (c.suelo === 'calle' ? 4 : 9)) < 0) { this.falta = 1; for (const [a, l] of [[-.15, .72], [-.15, -.72], [1.9 + Math.random() * 1.2, (Math.random() - .5) * .4]]) { const [x, y] = c.punto(a, l); this.echar(x, y, c.z, Math.min(1.2, .4 + v * .25)); } }
    for (let i = 0; i < 180; i++) if (this.e[i * 2] > 0) { this.e[i * 2] -= dt / 2.4; for (let k = 0; k < 3; k++) this.p[i * 3 + k] += this.v[i * 3 + k] * dt; } this.puntos.geometry.attributes.position.needsUpdate = this.puntos.geometry.attributes.e.needsUpdate = true;
  }
}
