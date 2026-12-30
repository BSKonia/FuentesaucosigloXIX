import * as THREE from 'three';
/** Materiales fotografiados (Poly Haven, CC0), en una sola textura por capas. El orden es el de herramientas/tex/preparar.py. */
export const CAPA = { revoco: 0, barro: 1, ladrillo: 2, silleria: 3, mamposteria: 4, teja: 5, madera: 6, tierra: 7, empedrado: 8, /** Adobe: las hiladas de la capa 2, más grandes y con el color y la paja del barro. No gasta textura. */ adobe: 9 } as const;
const N = 9;
export interface Texturas { uTex: { value: THREE.DataArrayTexture }; uNor: { value: THREE.DataArrayTexture }; uMedia: { value: THREE.Vector3[] }; uEsc: { value: number[] }; uFino: { value: number } }
export async function cargarTexturas(l: 512 | 1024): Promise<Texturas> {
  const base = `${import.meta.env.BASE_URL}tex/`, info = await fetch(`${base}tex.json`).then((r) => r.json()) as { medias: number[][]; metros: number[] };
  const una = async (tipo: 'c' | 'n'): Promise<THREE.DataArrayTexture> => {
    const datos = new Uint8Array(l * l * 4 * N);
    await Promise.all(Array.from({ length: N }, async (_, k) => {
      const im = await createImageBitmap(await fetch(`${base}${k}${tipo}${l}.webp`).then((r) => r.blob()), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = l;
      const g = c.getContext('2d', { willReadFrequently: true })!; g.translate(0, l); g.scale(1, -1); g.drawImage(im, 0, 0); im.close(); datos.set(g.getImageData(0, 0, l, l).data, k * l * l * 4);
    }));
    const t = new THREE.DataArrayTexture(datos, l, l, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = l === 512 ? 2 : 8;
    if (tipo === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const [c, n] = await Promise.all([una('c'), una('n')]);
  return { uTex: { value: c }, uNor: { value: n }, uMedia: { value: info.medias.map((m) => new THREE.Vector3(...m)) }, uEsc: { value: info.metros.map((m) => 1 / m) }, uFino: { value: 1 } };
}
/** Funciones comunes de los sombreadores: capa en color relativo a su media, ruido y relieve. */
export const GLSL_CAPAS = `uniform sampler2DArray uTex,uNor;uniform vec3 uMedia[${N}];uniform float uEsc[${N}],uFino;
float azarV(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.);}
float ruidoV(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(azarV(i),azarV(i+vec2(1,0)),f.x),mix(azarV(i+vec2(0,1)),azarV(i+vec2(1,1)),f.x),f.y);}
float manchas(vec2 p){if(uFino<.5)return ruidoV(p*1.4)*.42+ruidoV(p*4.3+3.)*.2+.19;return ruidoV(p)*.55+ruidoV(p*2.3+7.)*.28+ruidoV(p*6.1+3.)*.17;}
vec3 capaC(int k,vec2 u,vec2 a,vec2 b){if(k==9){vec2 s=vec2(.46,.36)*uEsc[2];vec3 h=textureGrad(uTex,vec3(u*s,2.),a*s,b*s).rgb/uMedia[2];float e=uEsc[1],g=dot(h,vec3(.4,.4,.2));vec3 q=textureGrad(uTex,vec3(u*e,1.),a*e,b*e).rgb/uMedia[1];float pj=uFino>.5?smoothstep(.8,.95,ruidoV(vec2(u.x*17.+ruidoV(u*5.)*3.,u.y*85.)))*smoothstep(.05,.005,length(a)+length(b)):0.;float tp=smoothstep(.35,.7,ruidoV(u*.8)*.65+ruidoV(u*3.1)*.35);return q*vec3(.95,.88,.8)*mix(vec3(1.),vec3(g),mix(uFino>.5?.38:.2,.06,tp))*(1.+.3*pj);}float e=uEsc[k];return textureGrad(uTex,vec3(u*e,float(k)),a*e,b*e).rgb/uMedia[k];}
vec2 capaN(int k,vec2 u,vec2 a,vec2 b){if(k==9){vec2 s=vec2(.46,.36)*uEsc[2];return(textureGrad(uNor,vec3(u*s,2.),a*s,b*s).xy*2.-1.)*.42;}float e=uEsc[k];return textureGrad(uNor,vec3(u*e,float(k)),a*e,b*e).xy*2.-1.;}
vec3 relieveV(vec3 P,vec2 u,vec3 N,vec2 n){vec3 p=dFdx(P),q=dFdy(P);vec2 s=dFdx(u),t=dFdy(u);vec3 a=cross(q,N),b=cross(N,p),T=a*s.x+b*t.x,B=a*s.y+b*t.y;float d=max(dot(T,T),dot(B,B));return d==0.?N:normalize((T*n.x+B*n.y)*inversesqrt(d)+N);}`;
/** Muros, tejados y madera. `mat`: capa, capa de debajo, desgaste del revoco (0-255) y altura sobre el suelo (×20). */
export function materialVilla(tx: Texturas): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, side: THREE.DoubleSide });
  m.onBeforeCompile = (h) => {
    Object.assign(h.uniforms, tx);
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat;attribute vec2 metros;flat varying vec3 vMat;varying float vAlt;varying vec2 vMet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=mat.xyz;vAlt=mat.w/20.;vMet=metros;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>\nflat varying vec3 vMat;varying float vAlt;varying vec2 vMet;${GLSL_CAPAS}`)
      .replace('#include <color_fragment>', `vec2 ga=dFdx(vMet),gb=dFdy(vMet),nV=vec2(0.);int kA=int(vMat.x+.5),kB=int(vMat.y+.5);float des=vMat.z/255.,man=manchas(vMet*.45+floor(vMat.z));
        vec3 cA=capaC(kA,vMet,ga,gb)*vColor.rgb;float pelado=0.;
        if(des>.01){float u=1.-des*.62-.3*exp(-vAlt*1.6);pelado=smoothstep(u,u+.035,man+.12*(ruidoV(vMet*9.)-.5));}
        if(pelado>0.){vec3 t=kB==1||kB==9?vec3(.36,.262,.17):kB==2?vec3(.36,.2,.12):vec3(.4,.31,.2);cA=mix(cA,capaC(kB,vMet,ga,gb)*t,pelado);}
        if(uFino>.5){nV=capaN(kA,vMet,ga,gb);if(pelado>0.)nV=mix(nV,capaN(kB,vMet,ga,gb),pelado)+vec2(0.);}
        if(kA==5){float li=manchas(vMet*.7);cA=mix(cA,vec3(dot(cA,vec3(.33)))*vec3(1.12,1.,.8),.38+.4*li);cA*=.78+.5*li;}else if(kA==6)cA=mix(cA,vColor.rgb,.38);else cA*=.9+.2*man;
        cA*=mix(.58,1.,smoothstep(0.,.95,vAlt+.55*man));diffuseColor.rgb*=cA;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uFino>.5)normal=relieveV(-vViewPosition,vMet,normal,nV*1.25);');
  }; return m;
}
/** Hilera de tejas asomando en el alero: una cinta recortada en arcos. */
export function materialAlero(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, alphaTest: .5 });
  m.onBeforeCompile = (h) => {
    h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 metros;varying vec2 vMet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMet=metros;');
    h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMet;').replace('#include <color_fragment>', `float fx=fract(vMet.x/.23)*2.-1.,ar=sqrt(max(0.,1.-fx*fx)),yy=vMet.y;diffuseColor.a=yy<ar?1.:0.;diffuseColor.rgb*=vColor.rgb*(.75+.4*fract(sin(floor(vMet.x/.23)*12.9)*4375.5))*(yy<ar-.3?.16:1.);`);
  }; return m;
}
