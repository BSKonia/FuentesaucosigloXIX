import * as THREE from 'three';
import { conLumbre } from './lumbre.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { murosRicos } from './muros.ts';
import type { Texturas } from './materiales.ts';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
/** Las tres casas del tramo, levantadas en Blender (herramientas/tramo/casas.py). Solo se descargan en las calidades con acabado. */
const CAPAS = 10, METROS = [2.4, 2, 2, 2, 2.6, 1.6, .8, .6, .42, .5];
const GLSL = /* glsl */`uniform sampler2DArray uCol,uRel;uniform float uM[${CAPAS}];
float zC(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.);}
float rC(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(zC(i),zC(i+vec2(1,0)),f.x),mix(zC(i+vec2(0,1)),zC(i+vec2(1,1)),f.x),f.y);}
float fC(vec2 p){return rC(p)*.5+rC(p*2.3+7.)*.28+rC(p*5.7+3.)*.22;}
vec2 gx,gy;
// Dos muestras cruzadas para que no se vea la repetición
vec3 cC(int k,vec2 p){float e=1./uM[k];return textureGrad(uCol,vec3(p*e,float(k)),gx*e,gy*e).rgb;}
vec3 nC(int k,vec2 p){float e=1./uM[k];vec3 n=textureGrad(uRel,vec3(p*e,float(k)),gx*e,gy*e).xyz;return vec3(n.xy*2.-1.,n.z);}
mat3 baseT(vec3 P,vec2 u,vec3 N){vec3 p=dFdx(P),q=dFdy(P);vec2 s=dFdx(u),t=dFdy(u);vec3 a=cross(q,N),b=cross(N,p),T=a*s.x+b*t.x,B=a*s.y+b*t.y;float d=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*d,B*d,N);}`;
const VERT: [string, string][] = [['#include <common>', '#include <common>\nattribute vec4 capa4;attribute vec2 metros,dato;varying vec4 vC;varying vec2 vM,vD;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvC=capa4;vM=vec2(metros.x,-metros.y)*80.;vD=dato*2.;']];
const cambia = (t: string, l: [string, string][]): string => l.reduce((a, [x, y]) => a.replace(x, y), t);
/** La sombra ambiente horneada pesa en la luz del cielo y un poco en los rincones al sol. */
const LUZ: [string, string] = ['#include <opaque_fragment>', 'outgoingLight=reflectedLight.directDiffuse*mix(1.,somb,1.)+reflectedLight.indirectDiffuse*ao+reflectedLight.directSpecular*somb*.6;\n#include <opaque_fragment>'];
export interface CasasFinas { grupo: THREE.Group; carro: Record<string, THREE.Mesh>; cuero: THREE.Material; paño: THREE.Material; zalea: THREE.Material; villa: THREE.Material; corral: THREE.Material; /** Muros por dentro de las casas abiertas. */ sala: THREE.Material }
/** Descarga lo de las casas finas. Aparte, para pedirlo al empezar. */
export const pideCasas = async (R: THREE.WebGLRenderer) => {
  const base = `${import.meta.env.BASE_URL}tramo/casas/`, kt = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).detectSupport(R), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const o = await Promise.all([gl.loadAsync(`${base}casas.glb`), gl.loadAsync(`${base}carro.glb`), kt.loadAsync(`${base}color.ktx2`), kt.loadAsync(`${base}relieve.ktx2`), fetch(`${base}casas.json`).then((r) => r.json()) as Promise<{ origen: number[]; casas: { ic: number; n: number }[]; cristales: number[][][] }>, fetch(`${base}tejas.bin`).then((r) => r.arrayBuffer())]); kt.dispose(); return o;
};
export async function casasFinas(pedido: ReturnType<typeof pideCasas>, cristal: THREE.Material, tx: Texturas): Promise<CasasFinas> {
  const [g, gc, col, rel, info, crudo] = await pedido;
  for (const t of [col, rel]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; } col.colorSpace = THREE.SRGBColorSpace; rel.colorSpace = THREE.NoColorSpace;
  const U = { uCol: { value: col }, uRel: { value: rel }, uM: { value: METROS } }, grupo = new THREE.Group(); grupo.position.set(info.origen[0], info.origen[2], -info.origen[1]); grupo.name = 'casas-finas';
  /** Muro: fábrica (tapial, adobe), zócalo de piedra y revoco que se cae a trozos con su grueso y su sombra. */
  const muro = (rev: number, tinte: number, fab: number): THREE.Material => { const m = new THREE.MeshStandardMaterial({ roughness: .96 }); m.onBeforeCompile = (h) => { Object.assign(h.uniforms, U, { uRev: { value: rev }, uTinte: { value: new THREE.Color(tinte) }, uFab: { value: new THREE.Color(fab) } }); h.vertexShader = cambia(h.vertexShader, VERT);
    h.fragmentShader = cambia(h.fragmentShader, [['#include <common>', `#include <common>\nvarying vec4 vC;varying vec2 vM,vD;uniform int uRev;uniform vec3 uTinte,uFab;float somb=1.,ao=1.;vec3 nLoc;${GLSL}
      float cubre(vec2 p){return vC.r+(fC(p*3.1)-.5)*.62+(fC(p*17.)-.5)*.16-.02;}
      float zoca(vec2 p){return vC.b+(fC(p*4.3+9.)-.5)*.5;}`],
      ['#include <color_fragment>', `gx=dFdx(vM);gy=dFdy(vM);int kF=int(vD.y*8.+.5);vec3 a=cC(kF,vM)*uFab,na=nC(kF,vM),b=cC(uRev,vM+3.7)*uTinte,nb=nC(uRev,vM+3.7),c=cC(4,vM+1.3),nc=nC(4,vM+1.3);float lejos=length(vViewPosition),cer=1.-smoothstep(18.,60.,lejos);
        // Color que cambia por paños, chorretones bajo el alero y remiendos
        float pan=fC(vM*.55+2.),cho=fC(vec2(vM.x*5.,vM.y*.35)),rem=smoothstep(.62,.66,fC(vM*.8+31.));b*=.86+.28*pan;b=mix(b,b*vec3(.93,.86,.74),rem*.8);a*=.84+.34*pan;{float pj=smoothstep(.70,.80,fC(vec2(dot(vM,vec2(.82,.57))*16.,dot(vM,vec2(-.57,.82))*170.)))+smoothstep(.72,.82,fC(vec2(dot(vM,vec2(.5,-.87))*16.,dot(vM,vec2(.87,.5))*170.)+7.));float ce2=1.-smoothstep(4.,11.,lejos);a=mix(a,vec3(.52,.42,.25),clamp(pj,0.,1.)*.55*ce2);if(uRev==1)b=mix(b,vec3(.50,.41,.26),clamp(pj,0.,1.)*.45*ce2);}c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.12,.98,.78),.6);c=mix(c,vec3(.36,.285,.19),smoothstep(.45,.95,vC.a)*.55);
        float mp=smoothstep(.42,.58,zoca(vM)+(nc.z-.5)*.35);vec3 col=mix(a,c*(.8+.3*pan),mp),n=mix(na,vec3(nc.xy*1.5,nc.z),mp);
        float r0=cubre(vM)+(.5-n.z)*.16,ed=max(fwidth(r0),.012),q=smoothstep(.5-ed,.5+ed,r0),e=.012;vec2 gr=vec2(cubre(vM+vec2(e,0.))-r0-(n.z-.5)*.16,cubre(vM+vec2(0.,e))-r0-(n.z-.5)*.16);
        float canto=(1.-smoothstep(.0,.055,abs(r0-.5)))*cer;col=mix(col,b,q);nLoc=vec3(mix(n.xy*1.35,nb.xy*1.1,q),1.);nLoc.xy-=normalize(gr+1e-5)*canto*.75;
        // El borde roto enseña el grueso, más claro, y deja una raya de sombra debajo
        col=mix(col,b*1.05,canto*q*.15);somb=1.-.5*(1.-q)*smoothstep(.36,.5,r0)*cer;
        float gri=smoothstep(.011,.002,abs(fC(vM*1.15+vec2(rC(vM*3.)*.2,0.))-.5))*smoothstep(.5,.72,fC(vM*.5+17.))*(uRev==0?1.:.5);col*=1.-.38*gri*cer*(1.-mp);
        float su=vC.a;col=mix(col,col*vec3(.72,.64,.54),clamp(su*(.95-.5*mp)*(.55+.9*fC(vM*2.1+5.)),0.,.9));col*=1.-.16*smoothstep(.5,.85,cho)*smoothstep(.02,.4,su+.25*pan);col*=vD.x;
        ao=mix(.12,1.,pow(vC.g,.8))*mix(1.,.62+.76*mix(n.z,nb.z,q),cer);diffuseColor.rgb=col;`],
      ['#include <normal_fragment_maps>', `{mat3 tb=baseT(-vViewPosition,vM,normal);normal=normalize(tb*vec3(nLoc.xy*mix(.35,1.,cer),1.));
        #if NUM_DIR_LIGHTS>0
        if(cer>0.&&q<.99){vec3 l=directionalLights[0].direction*tb;float d=.022/max(l.z,.25);float t=cubre(vM+l.xy*d*.6);somb*=1.-.75*(1.-q)*smoothstep(.49,.53,t)*cer;}
        #endif
        }`], LUZ]); }; m.customProgramCacheKey = () => 'casa-muro'; return m; };
  /** Madera, piedra y hierro sueltos. */
  const suelta = (gris: number): THREE.Material => { const pieza = new THREE.MeshStandardMaterial({ roughness: .85 }); pieza.onBeforeCompile = (h) => { Object.assign(h.uniforms, U); h.vertexShader = cambia(h.vertexShader, VERT);
    h.fragmentShader = cambia(h.fragmentShader, [['#include <common>', `#include <common>\nvarying vec4 vC;varying vec2 vM,vD;float somb=1.,ao=1.;vec3 nLoc;float rug=.9;${GLSL}`],
      ['#include <color_fragment>', `gx=dFdx(vM);gy=dFdy(vM);int k=int(vD.y*8.+.5);vec3 col;if(k==6){float o=fC(vM*22.);col=mix(vec3(.030,.027,.025),vec3(.14,.062,.028),smoothstep(.45,.75,o)*.75);nLoc=vec3(rC(vM*90.)-.5,rC(vM*90.+5.)-.5,1.)*vec3(.5,.5,1.);rug=.62;}else{vec3 n=nC(k,vM);col=cC(k,vM)*(k==5?vec3(1.22,1.08,.92):vec3(1.));nLoc=vec3(n.xy*1.3,1.);if(k==5)col=mix(col,vec3(dot(col,vec3(.34)))*vec3(1.16,1.05,.92),${gris.toFixed(2)});ao=.55+.7*n.z;col*=.82+.36*fC(vM*1.3+vD.x*40.);}col*=vD.x;ao*=mix(.32,1.,vC.g);diffuseColor.rgb=col;`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=rug;'], ['#include <normal_fragment_maps>', 'normal=normalize(baseT(-vViewPosition,vM,normal)*nLoc);'], LUZ]); }; pieza.customProgramCacheKey = () => `casa-pieza${gris}`; return pieza; }, pieza = suelta(0), carreta = suelta(.62);
  const negro = new THREE.MeshBasicMaterial({ color: 0x0b0907, side: THREE.DoubleSide }), muros: Record<string, THREE.Material> = { 120: muro(0, 0xf0dcb8, 0xffffff), 9: muro(1, 0xfff4e6, 0xfff2e2), 151: muro(0, 0xfffaf0, 0xffffff) }, tapial = muro(1, 0xf0dcb8, 0xe6dcc6);
  const nombra = (ge: THREE.BufferGeometry): void => { for (const [a, b] of [['color', 'capa4'], ['uv', 'metros'], ['uv1', 'dato']]) { const t = ge.getAttribute(a); if (t) { ge.setAttribute(b, t); ge.deleteAttribute(a); } } };
  const carro: Record<string, THREE.Mesh> = {}; gc.scene.traverse((o) => { if (o instanceof THREE.Mesh) { nombra(o.geometry as THREE.BufferGeometry); o.material = carreta; o.castShadow = o.receiveShadow = true; carro[o.name || o.parent!.name] = o; } });
  g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const [q, ic] = (o.name || o.parent!.name).split('_'); nombra(o.geometry as THREE.BufferGeometry);
    o.material = q === 'muro' ? muros[ic] ?? tapial : q === 'negro' ? negro : pieza; o.castShadow = q !== 'negro' && q !== 'hierro'; o.receiveShadow = q !== 'negro'; }); grupo.add(g.scene);
  // Cristal que se enciende de noche, compartido con el resto de la villa
  const cr = new THREE.BufferGeometry(); cr.setAttribute('position', new THREE.Float32BufferAttribute(info.cristales.flatMap((c) => [0, 1, 2, 0, 2, 3].flatMap((i) => [c[i][0], c[i][2], -c[i][1]])), 3)); grupo.add(new THREE.Mesh(cr, cristal));
  tejas(info, new Int16Array(crudo), U, grupo); return { grupo, carro, cuero: arreo(U, 'cuero'), paño: arreo(U, 'paño'), zalea: arreo(U, 'zalea'), villa: murosRicos(tx, U, GLSL), corral: arreo(U, 'madera'), sala: conLumbre(murosRicos(tx, U, GLSL)) };
}
/** Cuero, manta y zalea de los arreos: se proyectan sobre la pieza en reposo, porque sus mallas no traen coordenadas. */
function arreo(U: Record<string, { value: unknown }>, que: 'cuero' | 'paño' | 'zalea' | 'madera'): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ roughness: que === 'cuero' ? .58 : 1, vertexColors: que === 'madera', side: THREE.DoubleSide }); m.onBeforeCompile = (h) => { Object.assign(h.uniforms, U); h.vertexShader = cambia(h.vertexShader, [['#include <common>', '#include <common>\nvarying vec3 vR,vRn;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvR=position;vRn=normal;']]);
    h.fragmentShader = cambia(h.fragmentShader, [['#include <common>', `#include <common>\nvarying vec3 vR,vRn;float ao=1.,somb=1.;vec3 nLoc;vec2 vM;${GLSL}`],
      ['#include <color_fragment>', `vec3 aN=abs(vRn);vM=aN.y>aN.x&&aN.y>aN.z?vR.xz:aN.z>aN.x?vR.xy:vR.zy;gx=dFdx(vM);gy=dFdy(vM);if(dot(gx,gx)>.01||dot(gy,gy)>.01){gx=gy=vec2(.002);}vec3 c,n;`
        + (que === 'madera' ? 'bool paja=vColor.r>.38&&vColor.b<vColor.r*.55;if(paja){float w=0.;for(int i=0;i<3;i++){float a=float(i)*1.1+.4;vec2 q=vec2(dot(vM,vec2(cos(a),sin(a)))*9.,dot(vM,vec2(-sin(a),cos(a)))*120.);w=max(w,fC(q+float(i)*7.));}c=vColor.rgb*(.35+1.05*w)*(.8+.4*fC(vM*3.));n=vec3(rC(vM*90.)-.5,rC(vM*90.+5.)-.5,w);nLoc=vec3(n.xy*1.6,1.);ao=.4+.8*w;}else{c=cC(5,vM+floor(vColor.r*40.)*.37);n=nC(5,vM+floor(vColor.r*40.)*.37);c=mix(c*vec3(1.2,1.08,.95),c/vec3(.181,.122,.072)*vColor.rgb,.4);c=mix(c,vec3(dot(c,vec3(.34)))*vec3(1.14,1.05,.93),.55)*(.8+.4*fC(vM*1.7));nLoc=vec3(n.xy*1.35,1.);ao=.5+.75*n.z;}'
          : que === 'cuero' ? 'c=cC(7,vM);n=nC(7,vM);float ga=fC(vM*9.);c*=.42+.34*ga;c=mix(c,vec3(.30,.22,.15),smoothstep(.66,.92,ga)*.25);c=mix(c,vec3(.36,.29,.2),.04);nLoc=vec3(n.xy*1.2,1.);ao=.6+.5*n.z;'
          : que === 'paño' ? 'c=cC(8,vM*.8);n=nC(8,vM*.8);float x=abs(vR.x+.03);vec3 t=vec3(.40,.30,.20);t=mix(t,vec3(.30,.075,.045),step(.215,x)*step(x,.262));t=mix(t,vec3(.62,.54,.40),step(.270,x)*step(x,.282));t=mix(t,vec3(.07,.10,.16),step(.290,x)*step(x,.312));c=t*(c/vec3(.42,.34,.21))*(.8+.35*fC(vR.xy*7.));nLoc=vec3(n.xy,1.);ao=.5+.6*n.z;'
            : 'float a=fC(vM*46.),b=fC(vM*110.+3.),e=fC(vM*9.);float hh=a*.65+b*.35;c=mix(vec3(.47,.40,.29),vec3(.62,.55,.43),smoothstep(.15,.85,hh))*(.72+.45*e);n=vec3(rC(vM*70.)-.5,rC(vM*70.+9.)-.5,hh);nLoc=vec3(n.xy*.8,1.);ao=.72+.35*hh;')
        + `diffuseColor.rgb=c;`], ['#include <normal_fragment_maps>', '{vec3 nn=baseT(-vViewPosition,vM,normal)*nLoc;if(dot(nn,nn)>1e-6&&length(vViewPosition)<25.)normal=normalize(nn);}'], LUZ]); }; m.customProgramCacheKey = () => 'arreo-' + que; return m;
}
/** Teja árabe: media caña que se estrecha, con su grueso en la boca. La canal es la misma, boca arriba. */
function geoTeja(cob: boolean): THREE.BufferGeometry {
  const N = cob ? 7 : 5, p: number[] = [], n: number[] = [], u: number[] = [], ix: number[] = [], s = cob ? 1 : -1, L = .46, A = cob ? 1.42 : 1.25;
  const aro = (x: number, r: number, d: number, nx = 0): number => { const o = p.length / 3; for (let i = 0; i <= N; i++) { const a = -A + 2 * A * i / N; p.push(x, s * (Math.cos(a) * r - .055) + (cob ? 0 : -.0), Math.sin(a) * r); if (nx) n.push(nx, 0, 0); else n.push(0, Math.cos(a) * s * d, Math.sin(a) * d); u.push(Math.sin(a) * .1 + .1, x); } return o; }, une = (a: number, b: number, g: boolean): void => { for (let i = 0; i < N; i++) g ? ix.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i) : ix.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); };
  // x crece cuesta abajo
  const a = aro(-L / 2, .072, 1), b = aro(0, .083, 1), c = aro(L / 2, .094, 1); une(a, b, true); une(b, c, true); const d = aro(L / 2, .094, 1, 1), e = aro(L / 2, .078, 1, 1); une(d, e, cob); const f = aro(L / 2, .078, -1), g = aro(L / 2 - .2, .07, -1); if (cob) une(f, g, true); else { const h = aro(-L / 2, .06, -1); une(f, h, true); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setIndex(ix); return o;
}
function tejas(info: { casas: { ic: number; n: number }[] }, D: Int16Array, U: Record<string, { value: unknown }>, grupo: THREE.Group): void {
  const mat = new THREE.MeshStandardMaterial({ roughness: .93, side: THREE.DoubleSide }); mat.onBeforeCompile = (h) => { Object.assign(h.uniforms, U);
    h.vertexShader = cambia(h.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 teja;varying vec4 vT;varying vec2 vM;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvT=vec4(teja.xy,position.x,teja.w);vM=uv+teja.zw*7.;']]);
    h.fragmentShader = cambia(h.fragmentShader, [['#include <common>', `#include <common>\nvarying vec4 vT;varying vec2 vM;float ao=1.,somb=1.;vec3 nLoc;${GLSL}`],
      ['#include <color_fragment>', `gx=dFdx(vM);gy=dFdy(vM);vec3 c=cC(6,vM),n=nC(6,vM);float t=vT.x,li=clamp(vT.y*1.3-.25+(rC(vM*14.)-.5)*.9,0.,1.);c=mix(c,vec3(dot(c,vec3(.33))),.3);vec3 to=t<.5?mix(vec3(.50,.40,.34),vec3(.88,.76,.65),t*2.):mix(vec3(.88,.76,.65),vec3(1.20,1.12,.96),t*2.-1.);c*=to;if(fract(vT.w*37.7)<.2)c=mix(c,vec3(.27,.245,.205),.6);c=mix(c,vec3(.30,.27,.19)*(.7+.6*rC(vM*31.)),li*.62);
        c*=mix(.62,1.,smoothstep(-.2,.0,vT.z));ao=mix(.3,1.,smoothstep(-.14,.08,vT.z));if(vT.w<0.){c*=.62;ao*=.45;}if(!gl_FrontFacing)ao*=.35;nLoc=vec3(n.xy*.9,1.);diffuseColor.rgb=c;`],
      ['#include <normal_fragment_maps>', 'if(length(vViewPosition)<40.)normal=normalize(baseT(-vViewPosition,vM,normal)*nLoc);'], LUZ]); }; mat.customProgramCacheKey = () => 'casa-teja';
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), geos = [geoTeja(false), geoTeja(true)]; let o = 0;
  for (const c of info.casas) { for (const cob of [0, 1]) { const l: number[] = []; for (let i = o; i < o + c.n; i++) if (D[i * 8 + 5] / 100 === cob) l.push(i * 8); if (!l.length) continue; const g = geos[cob].clone(), q = new Float32Array(l.length * 4), im = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach((k, j) => { const a = D[k + 3] / 5000, i = D[k + 4] / 5000, ca = Math.cos(a), sa = Math.sin(a); X.set(ca * Math.cos(i), -Math.sin(i), -sa * Math.cos(i)); Y.set(ca * Math.sin(i), Math.cos(i), -sa * Math.sin(i)); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(D[k] / 800, D[k + 2] / 800, -D[k + 1] / 800); im.setMatrixAt(j, M); q.set([D[k + 6] / 1e4, D[k + 7] / 1e4, (j * .618) % 1, cob ? .5 + (j * .377) % .5 : -.5 - (j * .377) % .5], j * 4); });
      g.setAttribute('teja', new THREE.InstancedBufferAttribute(q, 4)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im); } o += c.n; }
}
