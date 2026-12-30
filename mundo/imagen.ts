import * as THREE from 'three';
import type { Luz } from './luz.ts';
/** El acabado de la imagen en las calidades alta y ultra: oclusión ambiental, bruma con haces de sol, resplandor, exposición y color. En ligera y media no se usa. */
const VERT = 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COMUN = /* glsl */`precision highp sampler2D;varying vec2 uv0;uniform mat4 iP;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
/** Media resolución. Rojo: oclusión; verde: polvo y bruma con sol entre el ojo y lo que se ve; azul: distancia. */
const AIRE = /* glsl */`${COMUN}
uniform sampler2D tD;uniform highp sampler2DShadow tS;uniform mat4 mS,iV;uniform vec2 px;uniform float esc,conS,h0,altoB,bruma,aire;uniform int cortes,tramos;
vec3 pos(vec2 u){vec4 p=iP*vec4(vec3(u,textureLod(tD,u,0.).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){float z=textureLod(tD,uv0,0.).r;vec3 P=pos(uv0);float d=length(P),r=ign(gl_FragCoord.xy);float ao=1.;
 if(z<1.&&d<160.){vec2 q=px;vec3 a=pos(uv0+vec2(q.x,0.))-P,b=P-pos(uv0-vec2(q.x,0.)),c=pos(uv0+vec2(0.,q.y))-P,e=P-pos(uv0-vec2(0.,q.y));vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(e.z)?c:e,N=normalize(cross(dx,dy)),V=-normalize(P);if(dot(N,V)<0.)N=-N;
  float R=mix(.9,2.6,smoothstep(3.,30.,d)),rp=clamp(R*esc/-P.z,.006,.16),s=0.;
  for(int i=0;i<cortes;i++){float f=(float(i)+r)*3.14159265/float(cortes);vec2 w=vec2(cos(f),sin(f));vec3 D=vec3(w,0.),O=normalize(D-V*dot(D,V)),A=normalize(cross(O,V)),Np=N-A*dot(N,A);float ln=length(Np);float n=sign(dot(O,Np))*acos(clamp(dot(Np,V)/max(ln,1e-4),-1.,1.));
   float hs[2];for(int k=0;k<2;k++){float si=k==0?-1.:1.,ch=cos(n+si*1.5708);for(int j=0;j<4;j++){float t=(float(j)+fract(r*7.31+float(j)*.618))/4.;t=t*t+.012;vec2 u=uv0+w*si*t*rp*vec2(px.x/px.y,1.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;vec3 S=pos(u)-P;float l=length(S),fa=clamp(1.-(l-R*.4)/(R*.8),0.,1.);ch=max(ch,mix(ch,dot(S/l,V),fa));}hs[k]=acos(clamp(ch,-1.,1.))*si;}
   float h1=n+max(hs[0]-n,-1.5708),h2=n+min(hs[1]-n,1.5708);s+=ln*.25*(-cos(2.*h1-n)+cos(n)+2.*h1*sin(n)-cos(2.*h2-n)+cos(n)+2.*h2*sin(n));}
  ao=mix(clamp(s/float(cortes),0.,1.),1.,smoothstep(110.,160.,d));}
 // Se camina por el rayo mirando en el mapa de sombras si a ese aire le da el sol
 float L=min(d,95.),G=0.;vec3 o=iV[3].xyz,v=normalize(mat3(iV)*P);if(conS>.5&&tramos>0){for(int i=0;i<tramos;i++){float t=(float(i)+r)/float(tramos),e=t*t*L,de=2.*t/float(tramos)*L;vec3 p=o+v*e;float n=aire+bruma*exp(-max(0.,p.y-h0)/altoB);vec4 s=mS*vec4(p,1.);float luz=1.;if(all(lessThan(abs(s.xy-.5),vec2(.5)))&&s.z<1.)luz=texture(tS,vec3(s.xy,s.z-.0004));G+=n*luz*de*exp(-n*e);}}
 gl_FragColor=vec4(ao,G,min(d,6e4),1.);}`;
const LIMPIA = /* glsl */`${COMUN}
uniform sampler2D t;uniform vec2 px;void main(){vec4 c=textureLod(t,uv0,0.);vec3 s=vec3(c.rg,1.)*.001;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec4 q=textureLod(t,uv0+vec2(float(i),float(j))*px,0.);float w=exp(-abs(q.b-c.b)/(.02*c.b+.05)*1.2);s+=vec3(q.rg,1.)*w;}gl_FragColor=vec4(s.rg/s.b,c.b,1.);}`;
const BAJA = /* glsl */`${COMUN}
uniform sampler2D t;uniform vec2 px;uniform float corte;vec3 g(vec2 o){vec3 c=textureLod(t,uv0+o*px,0.).rgb;if(!(c.r+c.g+c.b>=0.))return vec3(0.);c=min(c,vec3(60.));if(corte>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-corte)/max(l,1e-4);c/=1.+l*.04;}return c;}
void main(){vec3 s=g(vec2(0.))*4.+g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.));gl_FragColor=vec4(s/8.,1.);}`;
const SUBE = /* glsl */`${COMUN}
uniform sampler2D t,t2;uniform vec2 px;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=textureLod(t,uv0+vec2(float(i),float(j))*px,0.).rgb*(2.-abs(float(i)))*(2.-abs(float(j)));gl_FragColor=vec4(s/16.*.85+textureLod(t2,uv0,0.).rgb,1.);}`;
const FINAL = /* glsl */`${COMUN}
uniform sampler2D tC,tA,tB,tD;uniform samplerCube cielo;uniform mat4 iV;uniform vec3 sol,cSol,cNiebla;uniform vec2 px,pxA;uniform float expo,h0,altoB,bruma,aire,noche,t;
vec3 agx(vec3 c){const mat3 I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859),O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
 const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),Z=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
 c=I*(A*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
 // Más contraste y color que el AgX de fábrica, que queda lavado
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.4));l=pow(max(l,0.),1.4);c=l+(c-l)*1.2;return clamp(Z*pow(max(O*c,0.),vec3(2.2)),0.,1.);}
float hg(float c,float g){return(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796;}
void main(){vec3 c=textureLod(tC,uv0,0.).rgb;if(!(c.r+c.g+c.b>=0.&&c.r+c.g+c.b<1e6))c=vec3(.15,.12,.1);
 float z=textureLod(tD,uv0,0.).r;vec4 q=iP*vec4(vec3(uv0,z)*2.-1.,1.);vec3 P=q.xyz/q.w,o=iV[3].xyz,v=normalize(mat3(iV)*P);float d=length(P);
 vec3 s=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec2 u=(floor(uv0/pxA-.5)+vec2(float(i),float(j))+.5)*pxA;vec4 a=textureLod(tA,u,0.);float w=exp(-abs(a.b-min(d,6e4))/(.03*d+.05))+1e-4;s+=vec3(a.rg,1.)*w;}s/=s.b;
 float cs=dot(v,sol);
 if(z<1.){float lu=dot(c,vec3(.3,.6,.1))*expo,ao=mix(s.x,1.,smoothstep(.35,1.6,lu)*.55);vec3 al=clamp(c*expo*.8,0.,.8);c*=max(vec3(ao),((ao*(2.0404*al-.3324)+(-4.7951*al+.6417))*ao+(2.7552*al+.6903))*ao);}
 // Aire: densidad que baja con la altura, integrada a lo largo del rayo
 float D=min(d,3e4),k=v.y/altoB,B=bruma*exp(-max(0.,o.y-h0)/altoB)*(abs(k)<1e-5?D:(1.-exp(-clamp(k*D,-20.,60.)))/k),od=z<1.?aire*D+max(0.,B):max(0.,B)*.55,T=exp(-od);
 vec3 h=min(textureLod(cielo,vec3(v.x,max(v.y,.13),v.z),0.).rgb,vec3(3.));h=mix(cNiebla,h,.6);
 vec3 bl=vec3(1.,1.06,1.16);vec3 Tc=z<1.?exp(-od*bl):vec3(T);c=c*Tc+h*(1.-Tc);
 c+=cSol*s.y*(hg(cs,.72)*.9+hg(cs,.2)*.35);
 c+=textureLod(tB,uv0,0.).rgb*.055;
 c*=expo;
 // De noche el ojo casi no ve el color: todo tira a gris azulado, menos lo que alumbra una llama
 {float L=dot(c,vec3(.25,.65,.10)),fr=smoothstep(2.6,6.5,c.r/max(c.b,1e-4))*smoothstep(.10,.32,c.r)*smoothstep(.12,.30,c.g/max(c.r,1e-4)),k=noche*(1.-fr)*(1.-smoothstep(.5,1.6,L));c=mix(c,L*vec3(.80,.96,1.34),k*.68);}
 vec2 w=uv0-.5;c*=1.-dot(w,w)*.32;
 c=agx(c);float g=ign(gl_FragCoord.xy+fract(t)*61.)-.5;
 c=mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));c+=g*(1.6+noche*3.)/255.;gl_FragColor=vec4(c,1.);}`;
type U = Record<string, { value: unknown }>;
export class Imagen {
  activa = false; private readonly R: THREE.WebGLRenderer; private readonly esc = new THREE.Scene(); private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private readonly tri: THREE.Mesh; private rt: THREE.WebGLRenderTarget | null = null; private aire: THREE.WebGLRenderTarget[] = []; private brillo: THREE.WebGLRenderTarget[] = [];
  private readonly m: Record<'aire' | 'limpia' | 'baja' | 'sube' | 'final', THREE.ShaderMaterial>; private readonly sinSombra = new THREE.DepthTexture(1, 1);
  constructor(R: THREE.WebGLRenderer) {
    this.R = R; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    const mk = (f: string, u: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, uniforms: Object.fromEntries(u.split(' ').map((k) => [k, { value: null }])) });
    this.sinSombra.compareFunction = THREE.LessEqualCompare; this.m = { aire: mk(AIRE, 'iP tD tS mS iV px esc conS h0 altoB bruma aire cortes tramos'), limpia: mk(LIMPIA, 'iP t px'), baja: mk(BAJA, 'iP t px corte'), sube: mk(SUBE, 'iP t t2 px'), final: mk(FINAL, 'iP tC tA tB tD cielo iV sol cSol cNiebla px pxA expo h0 altoB bruma aire noche t') };
    this.tri = new THREE.Mesh(g, this.m.final); this.tri.frustumCulled = false; this.esc.add(this.tri); this.esc.matrixWorldAutoUpdate = false;
  }
  private medida(w: number, h: number): void {
    if (this.rt?.width === w && this.rt.height === h) return; this.soltar(); const D = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: D }); const o = { type: THREE.HalfFloatType, depthBuffer: false }, a = w >> 1, b = h >> 1; this.aire = [0, 1].map(() => new THREE.WebGLRenderTarget(a, b, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.brillo = [1, 2, 3, 4, 5, 6].flatMap((i) => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o)));
  }
  private soltar(): void { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); for (const r of [...this.aire, ...this.brillo]) r.dispose(); this.rt = null; this.aire = []; this.brillo = []; }
  private pasa(m: THREE.ShaderMaterial, v: Record<string, unknown>, a: THREE.WebGLRenderTarget | null): void { for (const k in v) (m.uniforms as U)[k].value = v[k]; this.tri.material = m; this.R.setRenderTarget(a); this.R.render(this.esc, this.cam); }
  /** Prepara a la vez todos los sombreadores de lo que ahora está visible, para el mismo lienzo en que se dibujará. */
  async prepara(escena: THREE.Scene, cam: THREE.PerspectiveCamera, remata = true): Promise<void> { const R = this.R; if (this.activa) { const s = R.getDrawingBufferSize(new THREE.Vector2()); this.medida(s.x, s.y); R.setRenderTarget(this.rt!); } const p = R.compileAsync(escena, cam); if (this.activa) for (const [k, m] of Object.entries(this.m)) { this.tri.material = m; R.setRenderTarget(k === 'final' ? null : k === 'aire' || k === 'limpia' ? this.aire[0] : this.brillo[0]); R.compile(this.esc, this.cam); } R.setRenderTarget(null); await p; if (!remata) return;
    // El primer uso de cada programa también cuesta (hasta 130 ms): se hace aquí, a trozos, y no al pasar por delante de una casa.
    let t = performance.now(); for (const q of [...(R.info.programs ?? [])] as unknown as { getUniforms(): unknown; getAttributes(): unknown; isReady(): boolean; program?: unknown }[]) { for (let k = 0; k < 400 && q.program && !q.isReady(); k++) { await new Promise((r) => setTimeout(r, 25)); t = performance.now(); } if (!q.program) continue; q.getUniforms(); q.getAttributes(); if (performance.now() - t > 12) { await new Promise((r) => setTimeout(r)); t = performance.now(); } } }
  /** Bajo tierra no hay bruma. */ clara = false;
  pinta(escena: THREE.Scene, cam: THREE.PerspectiveCamera, luz: Luz, fina: boolean, t: number): void {
    const R = this.R; if (!this.activa) { if (this.rt) this.soltar(); R.render(escena, cam); return; }
    const s = R.getDrawingBufferSize(new THREE.Vector2()); this.medida(s.x, s.y); const rt = this.rt!, f = escena.fog as THREE.FogExp2, fd = f.density; f.density = 0; R.setRenderTarget(rt); R.render(escena, cam); f.density = fd; const auto = R.shadowMap.autoUpdate, info = R.info.autoReset; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
    const px = new THREE.Vector2(1 / s.x, 1 / s.y), [a0, a1] = this.aire, pa = new THREE.Vector2(1 / a0.width, 1 / a0.height), sh = luz.sol.shadow, sm = sh.map?.depthTexture ?? null, b = luz.bruma, com = { iP: cam.projectionMatrixInverse, iV: cam.matrixWorld, tD: rt.depthTexture, h0: cam.position.y - 2, altoB: b.alto, bruma: this.clara ? 0 : b.baja, aire: this.clara ? 0 : b.aire };
    this.pasa(this.m.aire, { ...com, tS: sm ?? this.sinSombra, conS: sm && luz.sol.intensity > .05 ? 1 : 0, mS: sh.matrix, px, esc: cam.projectionMatrix.elements[5] * .5, cortes: fina ? 3 : 2, tramos: fina ? 20 : 12 }, a0); this.pasa(this.m.limpia, { t: a0.texture, px: pa }, a1);
    const B = this.brillo, n = B.length / 2, d = (r: THREE.WebGLRenderTarget): THREE.Vector2 => new THREE.Vector2(1 / r.width, 1 / r.height); let e: THREE.Texture = rt.texture, p = px; for (let i = 0; i < n; i++) { this.pasa(this.m.baja, { t: e, px: p, corte: i ? 0 : .9 / R.toneMappingExposure }, B[i * 2]); e = B[i * 2].texture; p = d(B[i * 2]); }
    for (let i = n - 2; i >= 0; i--) { this.pasa(this.m.sube, { t: e, t2: B[i * 2].texture, px: p }, B[i * 2 + 1]); e = B[i * 2 + 1].texture; p = d(B[i * 2 + 1]); }
    this.pasa(this.m.final, { ...com, tC: rt.texture, tA: a1.texture, tB: e, cielo: luz.sondaRT.texture, sol: luz.dir, cSol: luz.haz, cNiebla: f.color, px, pxA: pa, expo: luz.exposicion * luz.adapta, noche: luz.noche, t }, null); R.shadowMap.autoUpdate = auto; R.info.autoReset = info;
  }
}
/** Sombra que se ablanda con la distancia a lo que la hace: dura en el pie del poste, blanda en la punta. Solo donde el radio pasa de 1,5 (alta y ultra). */
export function sombrasBlandas(): void {
  const k = 'shadowmap_pars_fragment', c = THREE.ShaderChunk[k], i = c.indexOf('// Hardware PCF with LinearFilter'), a = 'if ( shadowRadius > 1.5 ) {\nvec2 tx = 1.0 / shadowMapSize; float ph = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, le = 0.0, lj = 0.0;\nfor ( int i = 0; i < 6; i ++ ) { vec2 v = vogelDiskSample( i, 6, ph ) * tx * shadowRadius * 4.5; le += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + v, shadowCoord.z - 0.0032 ) ); lj += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + v, shadowCoord.z - 0.014 ) ); }\nfloat ra = shadowRadius * ( 0.55 + 1.5 * min( 1.0, le / 3.0 ) + 3.0 * min( 1.0, lj / 3.0 ) ); shadow = 0.0;\nfor ( int i = 0; i < 14; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 14, ph ) * ra * tx, shadowCoord.z ) );\nshadow /= 14.0;\n} else {\n';
  const j = c.indexOf(') * 0.2;', i); if (i < 0 || j < 0) return; THREE.ShaderChunk[k] = c.slice(0, i) + a + c.slice(i, j) + ') * 0.2;\n}' + c.slice(j + 8);
}
