import * as THREE from 'three';
/** Luz rebotada: una rejilla de puntos, calculada de antemano con el propio juego (mundo/hornea.ts), que dice cuánta luz llega de cada lado.
 *  Donde hay rejilla, sustituye a la luz ambiente. Cada punto guarda los armónicos de orden 0 y 1 (rgb), la altura del suelo y cuánto vale: lejos de las calles no se calcula y sigue la luz ambiente. */
export const CAPAS = 4, PASO = 2;
/** Metros sobre el suelo de cada capa; la inversa está en el sombreador. */
export const alto = (k: number): number => 1.5 * (2 ** (.4 + .9 * k) - 1);
export interface Caja { x: number; y: number; nx: number; ny: number }
const fijo = <T extends { clone(): unknown }>(v: T): T => { (v as { clone(): unknown }).clone = () => v; return v; };   // three clona los valores iniciales de cada material; así todos comparten estos
const vacia = (): THREE.Data3DTexture => { const t = new THREE.Data3DTexture(new Uint16Array(4), 1, 1, 1); t.type = THREE.HalfFloatType; t.needsUpdate = true; return t; };
const U = { uGiC: { value: fijo(new THREE.Vector4(0, 0, 1, 1)) }, /** Cuánto manda, ganancia, y parte de la luz ambiente de siempre que se conserva: sin ella las sombras salen más negras que en una foto. */ uGiF: { value: fijo(new THREE.Vector4(0, 1.3, .22, 0)) }, tGi: { value: fijo(vacia()) as THREE.Data3DTexture } };
/** Hay que llamarla antes de crear ningún material. */
export function instalarRebote(): void {
  const C = THREE.ShaderChunk; for (const k of ['physical', 'standard', 'lambert'] as const) Object.assign(THREE.ShaderLib[k].uniforms, U);
  C.lights_pars_begin = C.lights_pars_begin.replace('uniform vec3 ambientLightColor;', `uniform vec3 ambientLightColor;
uniform highp sampler3D tGi;uniform vec4 uGiC,uGiF;
vec3 rebote(vec3 antes,vec3 nV,vec3 vP){
  if(uGiF.x<=0.)return antes;vec3 n=inverseTransformDirection(nV,viewMatrix),p=cameraPosition+(-vP)*mat3(viewMatrix)+n*.7;
  vec2 u=vec2(p.x-uGiC.x,-p.z-uGiC.y)/uGiC.zw,b=min(u,1.-u)*uGiC.zw;float k=clamp(min(b.x,b.y)/6.,0.,1.)*uGiF.x;if(k<=0.)return antes;
  float h=max(0.,p.y-texture(tGi,vec3(u,.5/${CAPAS * 4}.)).a),w=(clamp((log2(1.+h/1.5)-.4)/.9,0.,${CAPAS - 1}.)+.5)/${CAPAS * 4}.;k*=1.-smoothstep(16.,30.,h);
  vec4 xp=texture(tGi,vec3(u,w+.25));k*=xp.a;if(k<=0.)return antes;vec3 a=texture(tGi,vec3(u,w)).rgb,x=xp.rgb,y=texture(tGi,vec3(u,w+.5)).rgb,z=texture(tGi,vec3(u,w+.75)).rgb;
  vec3 g=max(vec3(0.),a*.8862+(x*n.x+y*n.y+z*n.z)*1.0233)*uGiF.y+antes*uGiF.z;
  // Sombra más fría: la piedra dorada no debe parecer encendida. Lo que alumbra una llama conserva su color
  float L=dot(g,vec3(.3,.59,.11));g=mix(mix(g,L*vec3(.90,.99,1.17),.42)*(1.08+.22*max(n.y,0.)),mix(L*vec3(.80,.98,1.30)*.64,g,smoothstep(2.4,4.5,g.r/max(g.b,1e-6))),uGiF.w);return mix(antes,g,k);}`);
  const f = 'getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', i = C.lights_fragment_begin.indexOf(f), j = C.lights_fragment_begin.indexOf('#endif', i);
  if (i < 0 || j < 0) throw new Error('Rebote: ha cambiado three.js'); C.lights_fragment_begin = `${C.lights_fragment_begin.slice(0, j + 6)}\n\tirradiance = rebote( irradiance, geometryNormal, vViewPosition );\n${C.lights_fragment_begin.slice(j + 6)}`;
}
/** El archivo guarda un octeto por valor, como diferencia con el punto de al lado: el logaritmo de la luz media y, para cada eje, su parte de ella. Lo escribe herramientas/luz.ts. */
export const LOG = 12, SUELO = 1e-5, EJE = 1.75;
function abre(b: Uint8Array): [Caja, Uint16Array] {
  const [x, y, nx, ny] = new Float32Array(b.buffer, 0, 4), N = nx * ny, d = new Uint16Array(N * CAPAS * 16), H = THREE.DataUtils.toHalfFloat, lu = Float32Array.from({ length: 256 }, (_, i) => i ? SUELO * 2 ** (i / LOG) : 0); let p = 16;
  const plano = (): Uint8Array => { const o = b.subarray(p, (p += N)); for (let i = 1; i < N; i++) o[i] = o[i] + o[i - 1] & 255; return o; }, z0 = new Float32Array(b.buffer, p, 1)[0]; p += 4; const alta = plano(), baja = plano(), z = new Uint16Array(N); for (let i = 0; i < N; i++) z[i] = H(z0 + (alta[i] * 256 + baja[i]) * .01);
  for (let k = 0; k < CAPAS; k++) { const w = plano(), en = (h: number, i: number): number => ((h * CAPAS + k) * N + i) * 4; for (let i = 0; i < N; i++) { d[en(0, i) + 3] = d[en(2, i) + 3] = d[en(3, i) + 3] = z[i]; d[en(1, i) + 3] = w[i] ? H(w[i] / 255) : 0; }
    for (let r = 0; r < 3; r++) { const m = plano(), v = new Float32Array(N); for (let i = 0; i < N; i++) if (w[i]) d[en(0, i) + r] = H(v[i] = lu[m[i]]); for (let h = 1; h < 4; h++) { const q = plano(); for (let i = 0; i < N; i++) if (w[i]) d[en(h, i) + r] = H((q[i] - 128) / 127 * EJE * v[i]); } } }
  return [{ x, y, nx, ny }, d];
}
export class Rebote {
  caja: Caja | null = null;
  get fuerza(): number { return U.uGiF.value.x; } set fuerza(v: number) { U.uGiF.value.x = this.caja ? v : 0; }
  get ajuste(): [number, number] { return [U.uGiF.value.y, U.uGiF.value.z]; } set ajuste(v: [number, number]) { U.uGiF.value.y = v[0]; U.uGiF.value.z = v[1]; }
  /** Cambia el contenido sin cambiar la textura: los materiales ya hechos apuntan a ella. */
  pon(c: Caja, d: Uint16Array): void { const t = U.tGi.value; t.dispose(); t.image = { data: d, width: c.nx, height: c.ny, depth: CAPAS * 4 }; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.caja = c; U.uGiC.value.set(c.x - PASO / 2, c.y - PASO / 2, c.nx * PASO, c.ny * PASO); }
  private readonly hechas = new Map<string, [Caja, Uint16Array]>(); private puesta = '';
  /** Trae un archivo de publico/luz. Si falta, el juego sigue con la luz ambiente de siempre. */
  async trae(url: string, n = url): Promise<void> { const r = await fetch(url).catch(() => null); if (!r?.ok || (r.headers.get('content-type') ?? '').includes('html')) return; const [c, d] = abre(new Uint8Array(await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); this.hechas.set(n, [c, d]); }
  /** Pone la de esa hora, o la quita. */
  usa(n: string, si: boolean): void { const h = si ? this.hechas.get(n) : undefined; if (h && this.puesta !== n) { this.pon(...h); this.puesta = n; U.uGiF.value.w = n === 'noche' ? 1 : 0; } this.fuerza = h ? 1 : 0; }
}
