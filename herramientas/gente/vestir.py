"""Vecinos de 1808 a partir de la malla base de MakeHuman (CC0). Uso: vestir.py <carpeta con base.obj, default.mhskel, default_weights.mhw y los .target>
Sale publico/gente/gente.json (juntas y tramos) y gente.gzb (comprimido). Adelante +X, arriba +Y, izquierda -Z. En reposo, brazos y piernas cuelgan rectos."""
import sys, json, gzip, collections
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, map_coordinates
import subprocess, tempfile
O = Path(sys.argv[1]); SAL = Path(__file__).resolve().parents[2]/'publico/gente'; SAL.mkdir(exist_ok=True)
HUESOS = ['torso', 'cabeza', 'brazoI', 'anteI', 'brazoD', 'anteD', 'musloI', 'piernaI', 'pieI', 'musloD', 'piernaD', 'pieD', 'dedosI', 'dedosD']; NH = len(HUESOS); H = {n: i for i, n in enumerate(HUESOS)}
from PIL import Image
V = []; VT = []; G = collections.defaultdict(list); GT = collections.defaultdict(list); g = None
for l in open(O/'base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': q = [int(x.split('/')[0])-1 for x in p[1:]]; k = [[0, 1, 2], [0, 2, 3]] if len(q) == 4 and q[2] != q[3] else [[0, 1, 2]]; G[g] += [[q[i] for i in c] for c in k]; q = [int((x.split('/')+['1'])[1] or 1)-1 for x in p[1:]]; GT[g] += [[q[i] for i in c] for c in k]
V = np.array(V); VT = np.array(VT); G = {k: np.array(v) for k, v in G.items()}; GT = {k: np.array(v) for k, v in GT.items()}; N = len(V)
esq = json.load(open(O/'default.mhskel')); pes = json.load(open(O/'default_weights.mhw'))['weights']
def cual(n):
    l = 'I' if n.endswith('.L') else 'D'; padres = [n]
    while esq['bones'][padres[-1]]['parent']: padres.append(esq['bones'][padres[-1]]['parent'])
    for p in padres:
        if p.startswith('neck02') or p == 'neck03' or p == 'head': return H['cabeza']
        if p.startswith(('finger2', 'finger3', 'finger4', 'finger5')): return H['dedos'+l]
        if p.startswith(('foot',)): return H['pie'+l]
        if p.startswith('lowerleg'): return H['pierna'+l]
        if p.startswith('upperleg'): return H['muslo'+l]
        if p.startswith(('lowerarm', 'wrist')): return H['ante'+l]
        if p.startswith('upperarm'): return H['brazo'+l]
    return 0
W = np.zeros((N, NH)); PESO = {}
for n, L in pes.items():
    a = np.array(L)
    if len(a): z = np.zeros(N); z[a[:, 0].astype(int)] = a[:, 1]; PESO[n] = z
    if len(a): np.add.at(W, (a[:, 0].astype(int), cual(n)), a[:, 1])
W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True)
def objetivo(f):
    d = np.zeros((N, 3))
    for l in open(O/f):
        if l[0] != '#' and l.strip(): p = l.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
    return d
# Pieles de MakeHuman (CC0). De cada una solo se usa el recorte de la cara, el cuello y las orejas; lo demás toma su color en cada punto.
PIELES = ['middleage_lightskinned_male_diffuse', 'young_lightskinned_male_diffuse2', 'young_lightskinned_male_diffuse', 'old_lightskinned_male_diffuse', 'middleage_lightskinned_female_diffuse', 'young_lightskinned_female_diffuse', 'young_lightskinned_female_diffuse2', 'old_lightskinned_female_diffuse']; CAJA = (.77, .34, 1., .70); _P = {}
def piel_de(i):
    if i not in _P: _P[i] = np.asarray(Image.open(O/'piel'/(PIELES[i]+'.png')).convert('RGB'))
    return _P[i]
def muestrea(i, uv):
    a = piel_de(i); h, w = a.shape[:2]; c = a[np.clip(((1-uv[:, 1])*h).astype(int), 0, h-1), np.clip((uv[:, 0]*w).astype(int), 0, w-1)]/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
_R = {}
def rasgos(d):
    o = np.zeros((N, 3))
    for k, v in d.items():
        for f in ([f'l-{k[3:]}', f'r-{k[3:]}'] if k.startswith('lr-') else [k]):
            if f not in _R: _R[f] = objetivo(f'rasgos/{f}.target')
            o += _R[f]*v
    return o
CARAS = {
 'hombre': {'nose-hump-incr': .55, 'nose-scale-vert-incr': .25, 'chin-width-incr': .4, 'lr-cheek-volume-decr': .5, 'head-rectangular': .35, 'eyebrows-trans-forward': .3, 'mouth-upperlip-volume-decr': .4},
 'jornalero': {'head-square': .4, 'nose-width2-incr': .5, 'nose-volume-incr': .35, 'lr-cheek-bones-incr': .6, 'chin-prominent-incr': .4, 'lr-eye-eyefold-down': .4, 'mouth-lowerlip-volume-decr': .4},
 'viejo': {'nose-point-down': .6, 'nose-hump-incr': .6, 'lr-cheek-volume-decr': .7, 'lr-eye-bag-incr': .6, 'lr-ear-scale-incr': .6, 'mouth-angles-down': .3, 'mouth-upperlip-volume-decr': .6, 'mouth-lowerlip-volume-decr': .5},
 'mujer': {'head-oval': .4, 'mouth-angles-up': .2, 'nose-hump-incr': .3, 'lr-cheek-bones-incr': .4, 'nose-scale-vert-incr': .15, 'mouth-upperlip-volume-decr': .3, 'lr-eye-bag-incr': .2},
 'moza': {'head-oval': .5, 'mouth-angles-up': .4, 'nose-point-up': .15, 'chin-width-decr': .2, 'lr-cheek-bones-incr': .25},
 'vieja': {'nose-point-down': .5, 'lr-cheek-volume-decr': .6, 'lr-eye-eyefold-down': .5, 'mouth-angles-down': .4, 'lr-eye-bag-incr': .5, 'nose-volume-incr': .3, 'mouth-upperlip-volume-decr': .5},
 'niño': {'head-round': .4, 'mouth-angles-up': .4, 'lr-eye-scale-incr': .22, 'nose-scale-vert-decr': .35, 'lr-cheek-volume-incr': .25, 'lr-ear-wing-incr': .4, 'chin-height-decr': .2},
 'niña': {'head-oval': .35, 'mouth-angles-up': .35, 'lr-eye-scale-incr': .3, 'nose-scale-vert-decr': .05, 'chin-width-decr': .5, 'mouth-scale-horiz-incr': .15},
 'cura': {'head-oval': .3, 'head-fat-incr': .3, 'nose-greek-incr': .4, 'chin-prominent-decr': .2, 'lr-eye-bag-incr': .4},
 'chaqueta': {'head-rectangular': .5, 'nose-point-up': .1, 'chin-height-incr': .4, 'lr-cheek-bones-incr': .5, 'mouth-scale-horiz-incr': .3}, 'labrador': {'head-round': .5, 'nose-volume-incr': .5, 'nose-width2-incr': .4, 'head-fat-incr': .4, 'chin-width-incr': .3}, 'manta': {'head-oval': .5, 'nose-hump-incr': .8, 'lr-cheek-volume-decr': .8, 'chin-prominent-incr': .5, 'lr-eye-bag-incr': .4},
 'mantona': {'head-round': .4, 'nose-volume-incr': .4, 'head-fat-incr': .4, 'lr-eye-bag-incr': .3, 'mouth-angles-down': .15},
 'miñon': {'nose-greek-incr': .3, 'chin-width-incr': .4, 'lr-cheek-bones-incr': .3, 'head-rectangular': .3}, 'bandolero': {'nose-hump-incr': .5, 'lr-cheek-bones-incr': .5, 'chin-prominent-incr': .4, 'lr-cheek-volume-decr': .4}, 'miliciano': {'nose-point-up': .2, 'chin-height-incr': .2, 'head-oval': .4},
 'infante': {'nose-hump-incr': .3, 'lr-cheek-bones-incr': .5, 'chin-prominent-incr': .3, 'lr-cheek-volume-decr': .5}, 'casaca': {'head-rectangular': .4, 'nose-point-up': .2, 'chin-width-incr': .3, 'chin-height-incr': .2}, 'oficial': {'nose-greek-incr': .5, 'nose-hump-incr': .3, 'head-oval': .3, 'chin-prominent-incr': .4},
}
# Dos direcciones de cambio que cada persona mezcla a su manera, hacia un lado o hacia el otro
MEZCLA = [{'nose-hump-incr': .9, 'nose-scale-vert-incr': .5, 'lr-cheek-volume-decr': .9, 'chin-prominent-incr': .7, 'head-rectangular': .5, 'forehead-nubian-incr': .4, 'nose-point-down': .5}, {'head-fat-incr': .8, 'nose-width2-incr': .8, 'nose-volume-incr': .6, 'chin-width-incr': .7, 'lr-eye-height2-decr': .5, 'mouth-scale-horiz-incr': .6, 'eyebrows-trans-down': .6, 'lr-cheek-bones-incr': .5}]
junta = lambda P, n, e='head': P[esq['joints'][esq['bones'][n][e]]].mean(0)
def giro(a, b):
    a, b = a/np.linalg.norm(a), b/np.linalg.norm(b); v = np.cross(a, b); c = a@b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3)+K+K@K/(1+c)
def normales(P, F):
    n = np.zeros_like(P); f = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], f)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def lineal(h): c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255])/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
def ruido(P, e, s=0): return np.sin(P[:, 0]*e*1.3+s)*np.sin(P[:, 1]*e+s*2.1)*np.sin(P[:, 2]*e*1.7+s*.7)
paso = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

def eje(a, g):
    c, s = np.cos(g), np.sin(g); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3)+K*s+K@K*(1-c)
def cierra(P):
    """Dobla los dedos falange a falange: mano floja, a medio cerrar. Devuelve también el centro del puño y el eje de los nudillos."""
    P0 = P; D = np.zeros_like(P); puno = {}
    for l, s in (('I', '.L'), ('D', '.R')):
        nud = [junta(P0, f'finger{k}-1{s}') for k in (2, 3, 4, 5)]; a = nud[3]-nud[0]; a /= np.linalg.norm(a); mu = junta(P0, 'wrist'+s); largo = np.mean(nud, 0)-mu; largo /= np.linalg.norm(largo); pul = junta(P0, 'finger1-3'+s)-mu
        nor = np.cross(a, largo); nor *= np.sign(nor@(pul-largo*(pul@largo)-a*(pul@a))) or 1; centro = np.mean(nud, 0)+nor*.032-largo*.006; sg = min((1, -1), key=lambda q: np.linalg.norm(nud[1]+eje(a, q*1.3)@(junta(P0, 'finger3-3'+s)-nud[1])-centro))
        for k in range(1, 6):
            R, o = np.eye(3), np.zeros(3)
            for j, g in enumerate((.5, 1.0, .6) if k > 1 else (.25, .35, .5)):
                h = f'finger{k}-{j+1}{s}'; q = junta(P0, h); g += (k-3)*.06*(k > 1)
                if k > 1: E = eje(a, sg*g)
                else: d = junta(P0, h, 'tail')-q; b = np.cross(d, R.T@(centro-(R@q+o))); b /= np.linalg.norm(b); E = eje(b, g)
                R2 = R@E; o = R@q+o-R2@q; R = R2
                if h in PESO: D += PESO[h][:, None]*(P0@R.T+o-P0)
        puno[l] = (centro, a*sg, np.mean(nud, 0))
    return P0+D, puno

def cuerpo(sexo, viejo, nino=False, nom='hombre'):
    bebe = .08 if nom == 'niña' else .22
    P = V+(objetivo(f'caucasian-{sexo}-child.target')*(1-bebe)+objetivo(f'caucasian-{sexo}-baby.target')*bebe if nino else objetivo(f'caucasian-{sexo}-young.target')*(1-viejo)+objetivo(f'caucasian-{sexo}-old.target')*viejo)+rasgos(CARAS[nom]); P = P*.1; esc = 1
    if nino: al = np.ptp(P[np.unique(G['body'])][:, 1]); esc = (1.748 if sexo == 'male' else 1.64)/al; P = P*esc
    P, puno = cierra(P/esc); P = P*esc; puno = {k: (v[0]*esc, v[1], v[2]*esc) for k, v in puno.items()}
    suelo = P[np.unique(G['body'])][:, 1].min(); P = P-[0, suelo, 0]; J = {}; puno = {k: (v[0]-[0, suelo, 0], v[1], v[2]-[0, suelo, 0]) for k, v in puno.items()}
    for l, s in (('I', '.L'), ('D', '.R')):
        J['brazo'+l] = junta(P, 'upperarm01'+s); J['ante'+l] = junta(P, 'lowerarm01'+s); J['mano'+l] = junta(P, 'wrist'+s); J['muslo'+l] = junta(P, 'upperleg01'+s); J['pierna'+l] = junta(P, 'lowerleg01'+s); J['pie'+l] = junta(P, 'foot'+s)
    J['cabeza'] = junta(P, 'neck02'); J['torso'] = (J['musloI']+J['musloD'])/2
    # Reposo: cada tramo mira hacia abajo desde su junta
    M = [(np.eye(3), np.zeros(3))]*NH; J2 = dict(J); ab = np.array([0, -1., 0])
    for l in 'ID':
        for a, b, c in (('brazo', 'ante', 'mano'), ('muslo', 'pierna', 'pie')):
            R = giro(J[b+l]-J[a+l], ab); M[H[a+l]] = (R, J[a+l]-R@J[a+l]); J2[b+l] = J[a+l]+ab*np.linalg.norm(J[b+l]-J[a+l]); R2 = giro(J[c+l]-J[b+l], ab); M[H[b+l]] = (R2, J2[b+l]-R2@J[b+l]); J2[c+l] = J2[b+l]+ab*np.linalg.norm(J[c+l]-J[b+l])
        R, o = M[H['ante'+l]]; M[H['dedos'+l]] = (R, o); J2['puno'+l], J2['dedos'+l] = R@puno[l][0]+o, R@puno[l][2]+o; EJES[l] = R@puno[l][1]
        M[H['pie'+l]] = (np.eye(3), J2['pie'+l]-J['pie'+l])
    Q = sum(W[:, i:i+1]*(P@M[i][0].T+M[i][1]) for i in range(NH)); suelo = Q[np.unique(G['body'])][:, 1].min()
    m = lambda p: np.stack([p[..., 2], p[..., 1]-suelo, -p[..., 0]], -1)
    J3 = {k: m(v) for k, v in J2.items()}
    for l in 'ID': J3['eje'+l] = np.array([EJES[l][2], EJES[l][1], -EJES[l][0]])
    dm = [np.stack([d[:, 2], d[:, 1], -d[:, 0]], -1)*.1*esc*(.3 if nino else 1) for d in map(rasgos, MEZCLA)]; return m(Q), J3, W.copy(), esc, dm

def funda(P, cx, y0, y1, sa, sy, tapa=0):
    """Tela tirante alrededor de un bulto: radio por ángulo y altura, con los huecos salvados. Devuelve r(ang, y)."""
    NA, NY = 72, 44; a = np.arctan2(P[:, 2], P[:, 0]-cx); rr = np.hypot(P[:, 0]-cx, P[:, 2]); g = np.zeros((NY, NA)); ia = np.floor((a/(2*np.pi)+.5)*NA).astype(int) % NA; iy = np.clip(((P[:, 1]-y0)/(y1-y0)*(NY-1)).round().astype(int), 0, NY-1); np.maximum.at(g, (iy, ia), rr)
    for _ in range(12): v = g == 0; g[v] = np.maximum(np.maximum(np.roll(g, 1, 1), np.roll(g, -1, 1)), np.maximum(np.roll(g, 1, 0), np.roll(g, -1, 0)))[v]
    b = g; g = maximum_filter1d(g, int(sa*NA/6.283*1.5)|1, axis=1, mode='wrap'); g = gaussian_filter1d(gaussian_filter1d(g, sa*NA/6.283, axis=1, mode='wrap'), sy/(y1-y0)*(NY-1), axis=0, mode='nearest'); g = np.maximum(g*.985, b)
    g = gaussian_filter1d(gaussian_filter1d(g, 1.2, axis=1, mode='wrap'), 1, axis=0, mode='nearest'); return lambda an, y: map_coordinates(np.c_[g, g[:, :1]], [np.clip((y-y0)/(y1-y0)*(NY-1), 0, NY-1), ((an/(2*np.pi)+.5)*NA-.5) % NA], order=1)

EJES = {}
class Ropa:
    def __init__(s): s.P, s.N, s.C, s.W, s.F, s.E, s.n = [], [], [], [], [], [], 0; s.K = []; s.k = 0; s.mecha = 0; s.quita = None
    def pon(s, P, F, col, W, zona=0, nor=None, uv=None):
        """zona: 0 fijo, 1 prenda que cambia de color, 2 piel, 2.25 sombrero, 2.5 ojo. uv: sitio en la piel y su color."""
        if not len(F): return
        if s.quita: zona = s.quita
        u, i = np.unique(F, return_inverse=True); F = i.reshape(-1, 3); P, W = P[u], W[u]; n = normales(P, F) if nor is None else nor[u]; c = col[u] if col.ndim == 2 else np.repeat(col[None], len(u), 0)
        s.P.append(P); s.N.append(n); s.C.append(np.c_[c, np.full(len(u), zona)]); s.W.append(W); s.F.append(F+s.n); s.n += len(u); s.k += 1; s.K.append(np.tile([s.k, s.mecha], (len(u), 1))); s.E.append(np.tile([-1., -1, 1, 1, 1], (len(u), 1)) if uv is None else uv[u])
    def fin(s): return [np.concatenate(x) for x in (s.P, s.N, s.C, s.W, s.F, s.E)]

def recorta(P, F, s, *otros):
    """Corta la malla por s = 0 y se queda con s > 0: bordes limpios en vez de dientes."""
    ex = [P, *otros]; nuevos = [[] for _ in ex]; b = len(P); caras = []; hecho = {}
    def medio(i, j):
        k = (min(i, j), max(i, j))
        if k not in hecho:
            t = s[i]/(s[i]-s[j]); hecho[k] = b+len(hecho)
            for a, q in zip(ex, nuevos): q.append(a[i]*(1-t)+a[j]*t)
        return hecho[k]
    for f in F:
        d = [i for i in range(3) if s[f[i]] > 0]
        if len(d) == 3: caras.append(list(f))
        elif len(d) == 1: i = d[0]; a, p, q = f[i], f[(i+1) % 3], f[(i+2) % 3]; caras.append([a, medio(a, p), medio(a, q)])
        elif len(d) == 2: i = ({0, 1, 2}-set(d)).pop(); a, p, q = f[i], f[(i+1) % 3], f[(i+2) % 3]; m, n = medio(a, p), medio(a, q); caras += [[m, p, q], [m, q, n]]
    return (np.array(caras, int).reshape(-1, 3), *[np.concatenate([a, np.array(q).reshape(-1, *a.shape[1:])]) for a, q in zip(ex, nuevos)])

def borde(P, F, n, W, C, dentro):
    """Dobladillo: cierra el grueso de la tela en cada orilla."""
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); d = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); _, i, c = np.unique(e, axis=0, return_index=True, return_counts=True); d = d[i[c == 1]]
    if not len(d): return None
    a, b = d.T; Pi = P-n*dentro; Pm = P+n*.0025-0; m = len(d); PP = np.concatenate([P[a], P[b], Pi[a], Pi[b]]); k = np.arange(m); FF = np.concatenate([np.c_[k+m, k, k+2*m], np.c_[k+m, k+2*m, k+3*m]]); return PP, FF, np.concatenate([W[a], W[b], W[a], W[b]]), np.concatenate([C[a]*.88, C[b]*.88, C[a]*.55, C[b]*.55])

ZT = [0]
def torno(R, per, o, col, sx=1.12, sz=.98, inc=-.1, n=36, hueso=1, corte=None):
    """Pieza de revolución: per son pares (alto, radio) de abajo arriba."""
    a = np.arange(n)/n*2*np.pi; pp = np.array([[o[0]+np.cos(t)*r*sx, o[1]+h, o[2]+np.sin(t)*r*sz] for h, r in per for t in a]); pp[:, 1] += (pp[:, 0]-o[0])*inc
    ff = np.array([q for i in range(len(per)-1) for j in range(n) for q in ([i*n+j, (i+1)*n+j, i*n+(j+1) % n], [i*n+(j+1) % n, (i+1)*n+j, (i+1)*n+(j+1) % n])]); w = np.zeros((len(pp), NH)); w[:, hueso] = 1; R.pon(pp, ff, lineal(col)*(1+.1*ruido(pp, 60)[:, None]), w, ZT[0])
def bloque(R, c, d, col, hueso=0, giro_=0., zona=0, bisel=.012):
    """Caja con cantos matados. c, centro; d, medidas."""
    c, h = np.array(c, float), np.array(d)/2; P, F = [], []; cg, sg = np.cos(giro_), np.sin(giro_)
    for e in range(3):
        for s in (-1, 1):
            u, v = (e+1) % 3, (e+2) % 3; b = len(P); N = 4
            for i in range(N):
                for j in range(N):
                    p = np.zeros(3); a, q = i/(N-1)*2-1, j/(N-1)*2-1; p[u], p[v] = a*h[u], q*h[v]; p[e] = s*(h[e]-(bisel if max(abs(a), abs(q)) > .99 else 0)); P.append(p)
            for i in range(N-1):
                for j in range(N-1): k = b+i*N+j; q = [[k, k+N, k+N+1], [k, k+N+1, k+1]]; F += q if s > 0 else [x[::-1] for x in q]
    P = np.array(P); P = np.c_[P[:, 0]*cg-P[:, 1]*sg, P[:, 0]*sg+P[:, 1]*cg, P[:, 2]]+c; w = np.zeros((len(P), NH)); w[:, hueso] = 1; R.pon(P, np.array(F), np.repeat(lineal(col)[None], len(P), 0)*(1+.12*ruido(P, 40)[:, None]), w, zona)
def rollo(R, a, b, r, col, hueso=0, n=12, zona=0):
    """Cilindro de puntas romas entre dos puntos: manta, vaina, pompón."""
    a, b = np.array(a, float), np.array(b, float); t = (b-a)/np.linalg.norm(b-a); u = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(t, u); L = [(0, .02), (0, .8), (.04, 1), (.35, 1.03), (.65, 1.03), (.96, 1), (1, .8), (1, .02)]; an = np.arange(n)/n*2*np.pi
    P = np.array([a+(b-a)*q+(u*np.cos(k)+v*np.sin(k))*r*m for q, m in L for k in an]); F = np.array([q for i in range(len(L)-1) for j in range(n) for q in ([i*n+j, (i+1)*n+j, i*n+(j+1) % n], [i*n+(j+1) % n, (i+1)*n+j, (i+1)*n+(j+1) % n])])
    nn = normales(P, F); F = F[:, ::-1] if ((P-(a+b)/2)*nn).sum() < 0 else F; w = np.zeros((len(P), NH)); w[:, hueso] = 1; R.pon(P, F, np.repeat(lineal(col)[None], len(P), 0)*(1+.12*ruido(P, 50)[:, None]), w, zona)

def uniforme(R, u, prenda, J, Q, y, rel, brazo, dom, pli, cxT, ang1, hy, cy, ox, oy, mano, wa):
    """Casaca (toma el tinte de cada nación), vueltas, correaje, pantalón, mochila y chacó. Hechuras de campaña, VER."""
    of = u == 'oficial'; rojo = u == 'casaca'; x, z = Q[:, 0]-cxT, Q[:, 2]; at = x < .0; ym = mano('I')+.012; ro = J['piernaI'][1]; bl = np.full(3, .8); hY0 = J['brazoI'][1]
    vuelta = lineal(0xc3b48a if rojo else 0x7c2a24); cinta = lineal(0xc9c1ae); pant = lineal(0x5f5f63 if rojo else 0xb0a48c if not of else 0x9c927e); ora = lineal(0xa4803c)
    # faldones: cuelgan por detrás de los muslos
    faldon = np.where(brazo, -1, np.where(rel < .03, np.minimum(np.minimum(rel+.36, np.where(at, .02-x-.01-.12*np.clip(-rel-.1, 0, 1), -1)), 1), 1)); cuerpo_ = np.minimum(cy-.004-y, rel+.36)
    prenda(np.where(brazo, -1, np.minimum(.075-rel, y-.105)), .021+.010*pli+.012*paso(.4, .12, y)+.005*np.sin(np.arctan2(np.abs(z)-J['musloD'][2], x)*6+y*11), pant, 0, None, .16, base=1)
    prenda(np.where(brazo, -1, .10+.02*np.clip(-(Q[:, 0]-J['pieI'][0])*8, -1, 1)-y), .013, lineal(0x2b231d))
    if of: prenda(np.where(brazo, -1, ro-.02-y), .030+.004*np.sin(y*60), lineal(0x1d1916))
    prenda(np.where(brazo, y-ym, np.where(rel < .03, faldon, np.minimum(cuerpo_, 1))), np.where(brazo, .007, .015+.003*pli+.012*paso(.02, -.2, rel)), bl, 1, None, .1, base=1)
    prenda(np.where(brazo, np.minimum(y-ym+.004, ym+.075-y), -1), .013, vuelta, base=1)
    prenda(np.where(brazo, -1, np.where(dom <= 1, np.minimum(cy+.022-y, y-(cy-.048)), -1)), .017, vuelta, base=1)
    if of:
        prenda(np.where(brazo, -1, np.minimum(rel-.02, .13-rel)), .024+.003*np.sin(y*190), lineal(0x6e2420), base=1)
        for s in (-1, 1): c = J['brazoD' if s > 0 else 'brazoI']; bloque(R, [c[0]-.005, hY0+.045, s*(abs(c[2])-.012)], [.105, .022, .10], 0xa4803c, bisel=.006)
        for i in range(7): rollo(R, [cxT+.128-.004*i*0, hy+.16+i*.045, .028], [cxT+.142, hy+.16+i*.045, .028], .009, 0xa4803c, n=8)
        rollo(R, [cxT-.03, hy+.02, -.205], [cxT-.42, hy-.62, -.27], .016, 0x2a2522); rollo(R, [cxT-.02, hy+.035, -.205], [cxT+.09, hy+.09, -.20], .013, 0xa4803c)
        # sombrero de dos picos
        n = 44; a = np.arange(n)/n*2*np.pi; o = [ox-.092, oy+.05]; torno(R, [(0, .112), (.05, .109), (.085, .08), (.095, .0)], [o[0], o[1], 0], 0x1b1917)
        P = np.array([[o[0]+np.cos(k)*(.118+q*.02), o[1]-.012+q*(.045+.155*(1-abs(np.sin(k))**1.6)), np.sin(k)*(.122+.10*abs(np.sin(k))**3*(1-.15*q))] for q in np.linspace(0, 1, 5) for k in a]); F = np.array([q for i in range(4) for j in range(n) for q in ([i*n+j, (i+1)*n+j, i*n+(j+1) % n], [i*n+(j+1) % n, (i+1)*n+j, (i+1)*n+(j+1) % n])]); w = np.zeros((len(P), NH)); w[:, 1] = 1
        R.pon(P, F, lineal(0x1b1917)*(1+.1*ruido(P, 50)[:, None]), w); R.pon(P*[1, 1, 1]-[.0, 0, 0], F[:, ::-1], lineal(0x100e0d)*np.ones((len(P), 1)), w); rollo(R, [o[0]+.135, o[1]+.10, .05], [o[0]+.139, o[1]+.10, .05], .024, 0x9a2f28 if not rojo else 0x1b1917, 1)
        return
    T_ = np.unique(G['helper-tights']); T_ = T_[(~brazo)[T_] & (dom[T_] <= 1)]; frente = lambda yy, zz, s=1: float((s*(Q[T_, 0]-cxT))[(np.abs(Q[T_, 1]-yy) < .03) & (np.abs(Q[T_, 2]-zz) < .025)].max(initial=.09))+cxT*s
    boton = lambda yy, zz, sale, c=0xb08a3c, rr=.0075: rollo(R, [frente(yy, zz)+sale, yy, zz], [frente(yy, zz)+sale+.006, yy, zz], rr, c, n=8)
    if not rojo:   # solapas blancas con vivos y botones, chaleco que asoma, galones de lana en el hombro
        an_ = .042+.040*paso(.20, .46, rel); prenda(np.where(brazo | (x < 0), -1, np.minimum(np.minimum(an_+.006-np.abs(z), rel-.20), cy-.047-y)), .0185+.003*pli, vuelta, base=1, orla=False); prenda(np.where(brazo | (x < 0), -1, np.minimum(np.minimum(an_-np.abs(z), rel-.206), cy-.053-y)), .021+.003*pli, lineal(0xcfc8b6), base=1)
        for k in range(6):
            h0 = hy+.225+k*.046; zz = .030+.040*float(paso(.20, .46, h0-hy))
            for s in (-1, 1): boton(h0, s*zz, .0265)
    else:   # presillas blancas de dos en dos sobre el pecho
        for k in range(8):
            h0 = hy+.13+k*.043+(.007 if k % 2 else -.007); an_ = .062+.02*float(paso(.1, .4, h0-hy)); L = [np.array([frente(h0, q)+.021, h0, q]) for q in np.linspace(-an_, an_, 9)]; [rollo(R, a_, b_, .0055, 0xd8d2c2, 0, 6) for a_, b_ in zip(L, L[1:])]; boton(h0, 0., .026, 0xa9a699)
    for s in (-1, 1):   # hombreras con flequillo
        c = J['brazoD' if s > 0 else 'brazoI']; col_ = 0x7c2a24 if not rojo else 0xd0c8b4; bloque(R, [c[0]-.004, hY0+.046, s*(abs(c[2])-.026)], [.056, .012, .105], col_ if rojo else 0x27324d, bisel=.004); rollo(R, [c[0]-.036, hY0+.030, s*(abs(c[2])+.032)], [c[0]+.030, hY0+.030, s*(abs(c[2])+.032)], .017, col_, n=10)
    # vueltas de los faldones
    prenda(np.where(brazo | (dom > 11), -1, np.minimum(np.minimum(np.where(rel < .0, faldon, -1), .022-np.abs(np.abs(z)-.055-.18*np.clip(-rel, 0, 1))), .0-rel)), .030+.012*paso(.02, -.2, rel), lineal(0xcfc8b6) if rojo else vuelta, base=1, orla=False)
    hb = hy+.27; bloque(R, [frente(hb, 0)+.036, hb, 0], [.012, .062, .05], 0xa98238 if rojo else 0xc4bca9, bisel=.004)
    for s in (-1, 1):   # correas cruzadas
        prenda(np.where(brazo | (dom > 1), -1, np.minimum(np.minimum(.027-np.abs(z-s*(rel-.27)*.46)*.91, cy-.05-y), rel-.02)), .0285+.002*pli, cinta, base=1)
    es = np.array([-.0, 0]); xb = cxT-.128   # espalda
    R.quita = 2.3
    bloque(R, [xb-.075, hy+.345, 0], [.115, .285, .33], 0x6a4a32 if not rojo else 0x2a2826, giro_=-.05); bloque(R, [xb-.075+.006, hy+.40, 0], [.128, .17, .342], 0x7a583c if not rojo else 0x34312e, giro_=-.05)
    rollo(R, [xb-.07, hy+.545, -.215], [xb-.07, hy+.545, .215], .058, 0x877d6c if not rojo else 0x6d6c69); [rollo(R, [xb-.012, hy+.50, s*.1], [xb-.135, hy+.50, s*.1], .063, 0x3a2c20, n=10) for s in ()]
    for s in (-.11, .11): bloque(R, [xb-.070, hy+.50, s], [.135, .30-.17, .022], 0xc0b7a2, giro_=-.05, bisel=.004)
    bloque(R, [cxT-.125, hy-.015, .115], [.075, .145, .20], 0x1d1a18, giro_=.08); bloque(R, [cxT-.166, hy-.03, .115], [.006, .05, .05], 0xa98238, bisel=.002); [bloque(R, [xb-.146, hy+.36, q], [.012, .26, .02], 0xc0b7a2 if not rojo else 0x5a4632, giro_=-.05, bisel=.003) for q in (-.1, 0, .1)]; [rollo(R, [xb-.152, hy+.27, q-.012], [xb-.152, hy+.27, q+.012], .010, 0xb08a3c, n=6) for q in (-.1, 0, .1)]; rollo(R, [cxT+.02, hy-.02, -.235], [cxT+.02, hy-.02, -.262], .075, 0x6f5738 if not rojo else 0x5d6f86, n=16); rollo(R, [cxT-.03, hy-.02, -.20], [cxT-.12, hy-.36, -.215], .013, 0x241f1b, n=8); bloque(R, [cxT-.02, hy-.05, -.215], [.17, .16, .055], 0xa99c80, giro_=.05)
    o = [ox-.092, oy+.052, 0]
    if rojo: torno(R, [(-.01, .108), (.02, .112), (.10, .108), (.178, .106), (.183, .098), (.18, .0)], o, 0x1a1817); torno(R, [(.0, .1135), (.022, .1135)], o, 0x8a8268)
    else: torno(R, [(-.01, .109), (.02, .112), (.09, .115), (.155, .124), (.166, .127), (.170, .121), (.160, .0)], o, 0x1c1a19); torno(R, [(.150, .1255), (.170, .1295)], o, 0x2e2a26); torno(R, [(.0, .1135), (.02, .1138)], o, 0x2e2a26)
    n = 18; a = np.linspace(-1.15, 1.15, n); P = np.array([[o[0]+np.cos(k)*r*1.12, o[1]+h-.012-np.cos(k)*.012, np.sin(k)*r*.98] for r, h in ((.106, .0), (.135, -.012), (.160, -.026), (.158, -.031), (.106, -.008)) for k in a]); F = np.array([q for i in range(4) for j in range(n-1) for q in ([i*n+j, i*n+j+1, (i+1)*n+j], [i*n+j+1, (i+1)*n+j+1, (i+1)*n+j])]); nn = normales(P, F); w = np.zeros((len(P), NH)); w[:, 1] = 1; R.pon(P, F if nn[:n, 1].mean() > 0 else F[:, ::-1], np.repeat(lineal(0x171513)[None], len(P), 0), w)
    xf = o[0]+.112*1.12; bloque(R, [xf+.004, o[1]+.075, 0], [.012, .075, .07], 0xa4803c, 1, bisel=.004); rollo(R, [xf+.012, o[1]+.165, 0], [xf+.012, o[1]+.215, 0], .017, 0x9a2f28 if not rojo else 0xb8b2a4, 1, 8)
    # chacó: escarapela, cordones trenzados que cuelgan delante y carrilleras de escamas
    e0 = np.array([xf+.010, o[1]+.138, 0]); [rollo(R, e0+[k*.003, 0, 0], e0+[k*.003+.004, 0, 0], rr, cc, 1, 14) for k, (rr, cc) in enumerate([(.026, 0x8a2f28 if not rojo else 0x14120f), (.018, 0xd8d2c4 if not rojo else 0x14120f), (.010, 0x27406e if not rojo else 0xb08a3c)])]
    for d_, h_ in ((.045, .118), (.062, .112)):
        q = np.linspace(-1.35, 1.35, 15); L = [np.array([o[0]+np.cos(k)*.122*1.12+.002, o[1]+h_-d_*np.cos(k*1.12)**2-np.cos(k)*.012, np.sin(k)*.122*.98]) for k in q]; [rollo(R, a_, b_, .0042, 0xd6cfbd, 1, 6) for a_, b_ in zip(L, L[1:])]
    for s in (-1, 1): rollo(R, [o[0]+.03, o[1]+.11, s*.118], [o[0]+.035, o[1]+.035, s*.128], .010, 0xd6cfbd, 1, 8)
    for s in (-1, 1): rollo(R, [ox-.045, o[1]+.0, s*.083], [ox+.002, oy-.105, s*.03], .006, 0xa4803c, 1, 6)
    R.quita = None

# Trajes de junio de 1800. Miñón: figurín de la Academia de Arkaute fotografiado por La Reguera, VER. Bandolero y miliciano: hechuras de la época, INV.
OCHO = {'miñon': dict(chaleco=0x76839a, chaqueta=0x5e4f3e, faja=0x4a3020, calzon=0x3a3028, media=0x3f4f66, pie=0x35435a), 'bandolero': dict(chaleco=0x5a2a22, chaqueta=0x2d2622, faja=0x8a2f26, calzon=0x3b332b, media=0xb3a994, pie=0x3a2a1e), 'miliciano': dict(chaleco=0xb9b09a, chaqueta=0x6a5b48, faja=0x4a3524, calzon=0x7d705c, media=0x8f8672, pie=0x241d18)}
def arreos(R, u, prenda, J, Q, y, rel, brazo, dom, pli, cxT, hy, cy, mano):
    """Lo que va encima del traje: correas, bolsas, cuerda, botones, armas al cinto."""
    T_ = np.unique(G['helper-tights']); T_ = T_[(~brazo)[T_] & (dom[T_] <= 1)]; hY0 = J['brazoI'][1]
    fr = lambda yy, zz, s=1: float((s*(Q[T_, 0]-cxT))[(np.abs(Q[T_, 1]-yy) < .03) & (np.abs(Q[T_, 2]-zz) < .025)].max(initial=.09))*s+cxT
    boton = lambda yy, zz, sale, c, rr=.0085: rollo(R, [fr(yy, zz)+sale, yy, zz], [fr(yy, zz)+sale+.007, yy, zz], rr, c, n=8)
    if u == 'miñon':
        for k in range(4):
            h0 = hy+.17+k*.068; zz = .086+.030*float(paso(.05, .38, h0-hy)); [boton(h0, s*zz, .030, 0xb9b8b4) for s in (-1, 1)]
        for k in range(3): boton(hy+.185+k*.05, 0., .018, 0xb0a88f, .0065)
        for s in (-1, 1): prenda(np.where(brazo, -1, np.minimum(np.minimum(.019-np.abs(Q[:, 2]-s*.118), rel-.13), cy-.02-y)), .0315+.002*pli, lineal(0xd6d0c2), base=1, orla=False)   # tirantes de la mochila
        prenda(np.where(brazo | (dom > 1), -1, np.minimum(np.minimum(.011-np.abs(Q[:, 2]+(rel-.29)*.42)*.92, cy-.05-y), rel-.12)), .034+.002*pli, lineal(0x4a3020), base=1, orla=False)
        prenda(np.where(brazo, -1, np.minimum(rel-.085, .125-rel)), .036+.002*pli, lineal(0x432b1d), base=1)   # cinto
        bloque(R, [fr(hy+.105, 0)+.043, hy+.105, 0], [.010, .052, .058], 0xa98a45, bisel=.004)
        for s in (-1, 1): c = [fr(hy+.06, s*.085)+.050, hy+.062, s*.092]; rollo(R, [c[0], c[1]+.042, c[2]], [c[0], c[1]-.050, c[2]], .033, 0x7a4c2c, n=12); rollo(R, [c[0], c[1]+.056, c[2]], [c[0], c[1]+.036, c[2]], .020, 0x66402a, n=10)
        a = np.linspace(0, 2*np.pi, 19); L = [np.array([cxT+.045, hy-.095+np.cos(q)*.085, .188+np.sin(q)*.010])+np.array([np.sin(q)*.036, 0, 0]) for q in a]; [rollo(R, p, q, .013, 0xb9a77f, 0, 8) for p, q in zip(L, L[1:])]   # cuerda para atar presos
        rollo(R, [cxT+.02, hy+.10, -.205], [cxT-.10, hy-.31, -.225], .015, 0x3d281c, n=8); rollo(R, [cxT+.022, hy+.15, -.203], [cxT+.018, hy+.09, -.205], .012, 0xa9a9a6, n=8)   # bayoneta
        prenda(np.where(brazo, -1, np.where(dom <= 1, np.minimum(cy+.020-y, y-(cy-.034)), -1)), .013, lineal(0x2e343e), base=1); bloque(R, [fr(cy-.075, 0)+.020, cy-.085, 0], [.018, .085, .040], 0x2e343e, giro_=.12, bisel=.006)
        prenda(np.where(brazo, -1, .034-y), .0165, lineal(0xa99a72))
    elif u == 'bandolero':
        for k in range(5): h0 = hy+.17+k*.055; zz = .080+.026*float(paso(.05, .38, h0-hy)); [boton(h0, s*zz, .031, 0xa9a9a6, .0075) for s in (-1, 1)]
        c = [fr(hy+.10, .055)+.034, hy+.10, .055]; rollo(R, [c[0]+.012, c[1]+.075, c[2]+.035], [c[0]+.004, c[1]-.015, c[2]-.005], .016, 0x4a2f1c, n=8); rollo(R, [c[0]+.004, c[1]-.01, c[2]-.004], [c[0]-.01, c[1]-.10, c[2]-.05], .011, 0x5a5a58, n=8)   # pistola en la faja
        c = [fr(hy+.10, -.06)+.034, hy+.10, -.06]; rollo(R, [c[0]+.008, c[1]+.085, c[2]-.012], [c[0]+.004, c[1]+.01, c[2]], .012, 0x2a1d14, n=8)   # navaja
        prenda(np.where(brazo, -1, np.where(dom <= 1, np.minimum(cy+.022-y, y-(cy-.040)), -1)), .014, lineal(0x7a2a22), base=1)
        ro = J['piernaI'][1]; prenda(np.where(brazo, -1, np.minimum(ro-.03-y, y-.05)), .019+.0025*pli, lineal(0x5a3a22), 0, None, .2)
    else:
        for k in range(5): h0 = hy+.17+k*.055; [boton(h0, s*(.080+.026*float(paso(.05, .38, h0-hy))), .031, 0xa98a45, .0075) for s in (-1, 1)]
        prenda(np.where(brazo, -1, np.where(dom <= 1, np.minimum(cy+.024-y, y-(cy-.044)), -1)), .017, lineal(0x7c2a24), base=1); ym = mano('I')+.045
        prenda(np.where(brazo, np.minimum(y-ym+.004, ym+.07-y), -1), .018, lineal(0x7c2a24), base=1)
        prenda(np.where(brazo | (dom > 1), -1, np.minimum(np.minimum(.025-np.abs(Q[:, 2]-(rel-.27)*.46)*.91, cy-.05-y), rel-.02)), .0335+.002*pli, lineal(0xc9c1ae), base=1)
        bloque(R, [cxT-.10, hy-.0, .150], [.075, .13, .16], 0x1d1a18, giro_=.08); ro = J['piernaI'][1]; prenda(np.where(brazo, -1, np.minimum(ro-.02-y, y-.05)), .017+.002*pli, lineal(0x201b18), 0, None, .1)
def vestir(sexo, viejo, gorro, manton=False, barba=False, nino=False, fieltro=0x2e2722, tropa=None, piel_=0, sotana=False, nom='hombre', traje=''):
    Q, J, W, esc, MZ = cuerpo(sexo, viejo, nino, nom); az = np.random.default_rng(7); mu = sexo == 'female'; R = Ropa(); hy, cy = J['torso'][1], J['cabeza'][1]; mayor = viejo > .6; piel = lineal(0xd6a98a if not mayor else 0xcc9c7c); nb = normales(Q, G['body']); nt = normales(Q, G['helper-tights'])
    dom = W.argmax(1); mano = lambda l: J['mano'+l][1]
    # --- piel: cabeza, cuello y manos
    B = G['body']; ojo = np.array([Q[np.unique(G[f'helper-{l}-eye'])].mean(0) for l in 'lr']); oy, ox = ojo[:, 1].mean(), ojo[:, 0].mean()
    y = Q[:, 1]; cara = (Q-np.array([ox, oy, 0]))/esc; vale = (dom == 1) | ((dom == 0) & (y > cy-.2)); ante = np.isin(dom, [H['anteI'], H['anteD'], H['dedosI'], H['dedosD']]); vale |= ante & (y < mano('I')+(.1 if not mu else .16)); vale |= nino & np.isin(dom, [H[k+l] for k in ('pierna', 'pie') for l in 'ID']) & (y > .05)
    dentro = (np.abs(cara[:, 2]) < .024) & (cara[:, 0] < -.0) & (cara[:, 0] > -.1) & (cara[:, 1] < -.03) & (cara[:, 1] > -.12) & (dom == 1) & (y > cy+.03)   # interior de la boca
    f = B[vale[B].all(1) & ~dentro[B].any(1)]; c = np.repeat(piel[None], N, 0)
    ceja = np.exp(-((cara[:, 1]-.021+np.abs(np.abs(cara[:, 2])-.034)*.18)/.0062)**2)*paso(.008, .016, np.abs(cara[:, 2]))*paso(.058, .044, np.abs(cara[:, 2]))*(cara[:, 0] > -.03)*(1. if not mu else .85)*(.65 if nino else 1); pelo = lineal(0x2c211a if not mayor else 0x8d8880)
    boca = np.exp(-((cara[:, 1]+.066)/.0075)**2-(cara[:, 2]/.024)**2)*(cara[:, 0] > .0); c = np.repeat(np.array([[1., .95, .89]] if not mu and not nino else [[1., .94, .89]]), N, 0)*(1.02 if sotana else 1); c = c*(1-ceja[:, None]*.92)+pelo*1.2*ceja[:, None]*.92
    # raya del párpado: donde la piel toca el ojo por arriba
    for k in range(2): E0 = np.unique(G[f'helper-{"lr"[k]}-eye']); rk = np.linalg.norm(Q[E0]-ojo[k], axis=1).max(); dk = Q-ojo[k]; q = np.linalg.norm(dk, axis=1)/rk; pest = np.exp(-((q-1.02)/.075)**2)*(dk[:, 1] > -.1*rk)*(dk[:, 0] > .3*rk); c = c*(1-pest[:, None]*(.72 if mu or nino else .6))
    if not mu:
        som = paso(-.035, -.06, cara[:, 1])*paso(-.05, -.02, cara[:, 0])*(dom == 1)*(1-boca)*paso(-.15, -.115, cara[:, 1])*(not nino); c = c*(1-som[:, None]*(.86 if barba else .2))+(pelo*1.2 if barba else lineal(0x4a4038))*som[:, None]*(.86 if barba else .2)
    linp = np.maximum(np.where(cara[:, 1] < .01, (-.062 if mu else -.088), (-.030 if mu else -.055))-cara[:, 0], cara[:, 1]-(.054 if mu else .062)); nace = paso(-.012, .003, np.where(dom == 1, np.minimum(linp, cara[:, 1]+.062), -1)); c = c*(1-nace[:, None]*.8)+pelo*.7*nace[:, None]*.8
    # cada punto con su sitio en la piel; los de fuera del recorte llevan el color puesto
    ft = GT['body'][vale[B].all(1) & ~dentro[B].any(1)]; uv = VT[ft]; den = ((uv[..., 0] > CAJA[0]+.004) & (1-uv[..., 1] > CAJA[1]+.004) & (1-uv[..., 1] < CAJA[3]-.004)).all(1); cl = np.repeat(den[:, None], 3, 1); par, ix = np.unique(np.stack([f.ravel(), ft.ravel(), cl.ravel()], 1), axis=0, return_inverse=True); v_, t_, d_ = par.T; tx = muestrea(piel_, VT[t_]); cc = np.where(d_[:, None] > 0, c[v_], c[v_]*tx)
    e_ = np.c_[np.where(d_ > 0, (VT[t_, 0]-CAJA[0])/(CAJA[2]-CAJA[0]), -1), np.where(d_ > 0, (1-VT[t_, 1]-CAJA[1])/(CAJA[3]-CAJA[1]), -1), np.where(d_[:, None] > 0, tx, 1)]; R.pon(Q[v_], ix.reshape(-1, 3), cc, W[v_], 2, nb[v_], e_)
    for l, k in (('l', 0), ('r', 1)):
        E = G[f'helper-{l}-eye']; p, e = Q.copy(), E
        for _ in range(2):   # más vértices para que el iris salga redondo
            T = p[e]; mids = np.stack([(T[:, i]+T[:, (i+1) % 3])/2 for i in range(3)], 1); b = len(p); p = np.concatenate([p, mids.reshape(-1, 3)]); ix = b+np.arange(len(e)*3).reshape(-1, 3); e = np.concatenate([np.stack([e[:, 0], ix[:, 0], ix[:, 2]], 1), np.stack([ix[:, 0], e[:, 1], ix[:, 1]], 1), np.stack([ix[:, 2], ix[:, 1], e[:, 2]], 1), ix])
        d = p-ojo[k]; r = np.linalg.norm(d[np.unique(E)], axis=1).max(); a = np.hypot(d[:, 1], d[:, 2])/r; co = np.where((a < .22)[:, None], .01, np.where((a < .47)[:, None], lineal(0x6a4a2e)*(1.35-np.clip(a/.47, 0, 1)*.9)[:, None], lineal(0xd8d0c6)*(1-.35*np.clip((a-.5)/.5, 0, 1))[:, None])); w = np.zeros((len(p), NH)); w[:, 1] = 1; nn = d/np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); R.pon(p, e, co, w, 2.5, nn)
    # --- cuero cabelludo: pelo o pañuelo
    atras = paso(.052, .02, Q[:, 0]-ox+.055-np.clip(cara[:, 1]-.03, 0, .06)*1.0)
    cab = (dom == 1) & (cara[:, 1] > -.075) & (linp > -.004)
    if gorro == 'pañuelo': cab = (dom == 1) & (cara[:, 1] > (-.12 if mu else -.02)) & ((cara[:, 0] < (-.045 if mu else -.05)) | (cara[:, 1] > .05))
    oreja = (np.abs(cara[:, 2]) > .068) & (cara[:, 1] < .022) & (cara[:, 1] > -.05) & (cara[:, 0] > -.115)
    if gorro != 'pañuelo': cab &= ~oreja
    cana = mayor; ce = np.array([ox-.09*esc, oy+.02*esc, 0]); hd = np.unique(B[(dom == 1)[B].all(1)]); dh = Q[hd]-ce; rh = np.linalg.norm(dh, axis=1); kh = cKDTree(dh/rh[:, None]); un = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
    def radio(D): s = D.shape[:-1]; d, i = kh.query(D.reshape(-1, 3), 6); w = 1/(d+.02); return ((rh[i]*w).sum(1)/w.sum(1)).reshape(s)
    def mechas(D, an, sube, tono=pelo, claro=.28, P=None, NP=None):
        """Mechones: cintas abombadas que siguen el cráneo. D son direcciones desde el centro de la cabeza, (mechón, paso, 3)."""
        L, m = (P if D is None else D).shape[:2]; D = NP if D is None else un(D); p = P if P is not None else ce+D*(radio(D)+sube)[..., None]; tg = un(np.gradient(p, axis=1)); n = un(D-tg*(D*tg).sum(-1, keepdims=True)); b = np.cross(n, tg); u = np.linspace(0, 1, m); w = (np.minimum(1, .55+u*3)*np.minimum(1, (1-u)*2.6+.12))[None, :, None]*np.asarray(an).reshape(-1, 1, 1)*esc
        PP = np.stack([p-b*w-n*.0015, p+n*w*.42, p+b*w-n*.0015], 2); NN = np.stack([un(n-b*.9), n, un(n+b*.9)], 2); k = np.arange(L*m*3).reshape(L, m, 3); A = lambda a, b, c, d: np.concatenate([np.stack([a, c, b], -1).reshape(-1, 3), np.stack([a, d, c], -1).reshape(-1, 3)])
        FF = np.concatenate([A(k[:, :-1, i], k[:, :-1, i+1], k[:, 1:, i+1], k[:, 1:, i]) for i in (0, 1)]); t1 = (1+claro*(az.random((L, 1, 1))*2-1))*np.stack([np.full((L, m), .62), np.full((L, m), 1.15), np.full((L, m), .62)], 2)*(.7+.3*np.minimum(1, u*3))[None, :, None]; ww = np.zeros((L*m*3, NH)); ww[:, 1] = 1
        R.mecha = 1 if P is None else 2; R.pon(PP.reshape(-1, 3), FF, np.clip(tono*t1.reshape(-1, 1), 0, 1), ww, .06 if mayor else .1, NN.reshape(-1, 3)); R.mecha = 0
    arco = lambda a, b, m: (lambda u: a[:, None]*(1-u)+b[:, None]*u)(np.linspace(0, 1, m)[None, :, None]); baja = lambda D: un(np.array([-.25, -1, 0])-D*(D@np.array([-.25, -1, 0]))[:, None])
    fc = B[cab[B].all(1)]; gr = (.02 if gorro == 'pañuelo' else .009 if mu else .005)*esc; p = Q+nb*gr
    if gorro == 'pañuelo':   # alisa: las orejas quedan debajo
        d = p-ce; rad = np.linalg.norm(d, axis=1); dire = d/rad[:, None]; u = np.unique(fc); k = cKDTree(dire[u]); _, ve = k.query(dire[u], 110); rr = rad.copy(); on = np.sin(np.arctan2(np.abs(p[u, 2]), p[u, 1]-oy)*7+p[u, 0]*46); rr[u] = np.percentile(rad[u][ve], 66, axis=1)+(.012 if mu else .008)+.0032*on+.002*np.sin(p[u, 1]*120+p[u, 0]*60); p = ce+dire*rr[:, None]
    ctel = (lineal(0x857a70) if mayor else lineal(0xd9cbb0) if mu else lineal(0xb9a27e)) if gorro == 'pañuelo' else pelo*.55
    sf = np.where(dom == 1, np.minimum(cara[:, 1]+(.075 if mu else .02), np.maximum((-.062 if mu else -.05)-cara[:, 0], cara[:, 1]-(.066 if mu else .05))), -1) if gorro == 'pañuelo' else np.where(oreja | (dom != 1), -.01, np.minimum(cara[:, 1]+.066, linp))
    if gorro == 'pañuelo': ce_ = Q+nb*(.0095*esc); q = paso(.0, .045, sf)[:, None]; p = ce_*(1-q)+p*q
    fk, pk, wk, nk = recorta(p, B[(dom <= 1)[B].all(1)], sf, W, nb); ck = np.repeat(ctel[None], len(pk), 0)*(1+.1*ruido(pk, 160)[:, None]); ra_ = un(pk-ce); bo_ = (paso(.055, .07, np.abs(pk[:, 2])/esc)*paso(.06, .03, (pk[:, 1]-oy)/esc)*.9)[:, None]; R.pon(pk, fk, ck, wk, .3 if gorro == 'pañuelo' else .06 if mayor else .1, un(normales(pk, fk)*(1-bo_)+ra_*bo_) if gorro == 'pañuelo' else None)
    if gorro == 'pañuelo':
        q = borde(pk, fk, nk, wk, ck, .006); R.pon(q[0], q[1], q[3], q[2], .3)
    if gorro == 'pañuelo' and mu:
        # la punta de atrás, caída sobre la espalda
        T0 = G['helper-tights']; esp = Q[np.unique(T0[(dom <= 1)[T0].all(1)])]; nu, nv = 13, 9; uu, vv = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv)); yy = oy-.055-vv*.21; lom = lambda y0: esp[(np.abs(esp[:, 1]-y0) < .025) & (np.abs(esp[:, 2]) < .07)][:, 0].min(initial=J['cabeza'][0]-.06)
        x0 = ce[0]-.098; xs = np.array([[min(x0+.012+v*.03, lom(oy-.055-v*.21)-.034) for _ in range(nu)] for v in np.linspace(0, 1, nv)]); zz = uu*(.35+.65*np.abs(np.clip(vv-.18, -.18, .3)/.3))*(1-np.clip(vv-.45, 0, 1)*1.75)*.066; xx = xs+np.abs(uu)**2*(1-vv)*.075+.006*np.sin(uu*9+vv*2); pp = np.stack([xx, yy, zz], -1).reshape(-1, 3); k = np.arange(nu*nv).reshape(nv, nu); ff = np.concatenate([np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:]], -1).reshape(-1, 3), np.stack([k[:-1, :-1], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 3)]); nn = normales(pp, ff)
        if nn[:, 0].mean() > 0: ff = ff[:, ::-1]
        w = np.zeros((len(pp), NH)); w[:, 1] = 1-vv.ravel(); w[:, 0] = vv.ravel(); R.pon(pp, ff, np.repeat(ctel[None]*.95, len(pp), 0), w, .3)
    cu = np.unique(B[(cab & ~oreja & (cara[:, 1] > (-.035 if mu else -.062)) & (linp > .002))[B].all(1)]); du = un(Q[cu]-ce)
    if mu:   # raya al medio y recogido atrás
        mo = un(np.array([[-.93, -.12, 0.]])); fr = np.unique(B[((dom == 1) & (cara[:, 1] > .035) & (cara[:, 0] < .02) & (cara[:, 0] > -.1) & ((cara[:, 1] > .062) | (cara[:, 0] < -.045)))[B].all(1)]); a = un(Q[az.choice(fr if gorro else np.concatenate([fr, fr, cu]), 300 if gorro else 880)]-ce+az.normal(0, .003, (300 if gorro else 880, 3))); D = arco(a, np.repeat(mo, len(a), 0)+az.normal(0, .05, a.shape), 9); u = np.sin(np.linspace(0, 1, 9)*np.pi)[None, :]; la = np.where(np.abs(a[:, 2]) < .02, np.sign(az.random(len(a))-.5), np.sign(a[:, 2]))[:, None]; D = un(D); D[..., 2] += la*u*.42; D[..., 1] -= u*.10; mechas(D, az.uniform(.0017, .0034, len(a)), az.uniform(*((.003, .0062) if gorro else (.0085, .0125)), (len(a), 1))*esc, claro=.2)
        if not gorro:   # rodete de trenza
            c0 = ce+mo[0]*(radio(mo)[0]+.018*esc); nuca = np.array([ce[0]-(radio(mo)[0]+.006*esc), cy+.03*esc, 0])
            for v in range(3):
                q = np.linspace(0, 2*np.pi*2.1, 64); rr = (.036-.0105*q/(2*np.pi))*esc; f0 = q*4.5+v*2.094; e1 = un(np.cross(mo[0], [0, 0, 1.])); e2 = np.cross(mo[0], e1); cen = c0+(e1*(np.cos(q)*(rr+.0055*esc*np.cos(f0)))[:, None]+e2*(np.sin(q)*(rr+.0055*esc*np.cos(f0)))[:, None])+mo[0]*((.006*np.sin(f0*2)+.006*q/6.28)*esc)[:, None]
                if nino: h = np.linspace(0, 1, 64); f0 = h*26+v*2.094; g0 = (.013-.006*h)*esc; cen = nuca+np.stack([np.minimum(-.004*esc-.012*h*esc, 0)+g0*.55*np.sin(f0*2), .055*esc*np.maximum(0, .22-h)/.22-h*.23*esc, g0*np.cos(f0)], -1)
                tg = un(np.gradient(cen, axis=0)); n1 = un(np.cross(tg, mo[0])); n2 = np.cross(tg, n1); g = np.arange(6)/6*2*np.pi; pp = cen[:, None]+(n1[:, None]*np.cos(g)[None, :, None]+n2[:, None]*np.sin(g)[None, :, None])*(.0085 if nino else .0078)*esc; nn = un(pp-cen[:, None]); k = np.arange(64*6).reshape(64, 6); k2 = np.roll(k, -1, 1); ff = np.concatenate([np.stack([k[:-1], k2[:-1], k2[1:]], -1).reshape(-1, 3), np.stack([k[:-1], k2[1:], k[1:]], -1).reshape(-1, 3)]); nt0 = normales(pp.reshape(-1, 3), ff)
                if (nt0*nn.reshape(-1, 3)).sum() < 0: ff = ff[:, ::-1]
                w = np.zeros((64*6, NH)); w[:, 1] = 1; b0 = np.clip((cy-.02-pp.reshape(-1, 3)[:, 1])/.1, 0, 1)*nino; w[:, 0] = b0; w[:, 1] = 1-b0; R.pon(pp.reshape(-1, 3), ff, np.repeat(pelo[None]*(.85+.2*v), 64*6, 0), w, .1, nn.reshape(-1, 3))
    else:
        cual_ = cu if gorro != 'pañuelo' else cu[cara[cu, 1] < -.0]; n = 1250 if nino else (850 if barba else 1150) if gorro != 'pañuelo' and not tropa and traje not in OCHO else 560 if tropa else 170 if traje in OCHO else 360
        cual_ = cual_[cara[cual_, 1] > (-.02 if nino else -.036)]; a = un(Q[az.choice(cual_, n)]-ce+az.normal(0, .004, (n, 3))); cor = un(np.array([-.35, 1, .05])); d = un(a-cor); d = d-a*(d*a).sum(1, keepdims=True); d = un(d+az.normal(0, .35 if nino else .16, a.shape)); la = az.uniform(.28, .5, n) if nino else az.uniform(.16, .3, n)
        D = a[:, None]+d[:, None]*(np.linspace(0, 1, 5)[None, :, None]*la[:, None, None]); mechas(D, az.uniform(.0014, .0029, n), (az.uniform(.0035, .0065, (n, 1))+(.0035 if nino else .0015)*np.sin(np.linspace(.3, 2.9, 5))[None])*esc)
        if barba:
            tb = f[((som > .45) & (cara[:, 1] < -.04))[f].mean(1) > .6]; NB = 2300 if tropa else 340 if traje in OCHO else 2650; ar_ = np.linalg.norm(np.cross(Q[tb[:, 1]]-Q[tb[:, 0]], Q[tb[:, 2]]-Q[tb[:, 0]]), axis=1); tq = tb[az.choice(len(tb), NB, p=ar_/ar_.sum())]; b_ = az.dirichlet((1, 1, 1), NB); a = (Q[tq]*b_[..., None]).sum(1); n0 = un((nb[tq]*b_[..., None]).sum(1)); d = np.array([-.12, -1, 0])+az.normal(0, .2, a.shape); d = un(d-n0*(d*n0).sum(1, keepdims=True)); u_ = np.linspace(0, 1, 3)[None, :, None]; pb = a[:, None]+d[:, None]*u_*az.uniform(.004, .0095, (NB, 1, 1))*esc+n0[:, None]*(.0006+u_**1.5*az.uniform(.0006, .003, (NB, 1, 1)))*esc; mechas(None, az.uniform(.0006, .0012, NB)*(2. if traje in OCHO else 1), None, pelo*1.3, .45, pb, np.repeat(n0[:, None], 3, 1))
    if gorro == 'montera': ZT[0] = 2.25; o = [ox-.092, oy+.044, 0]; torno(R, [(-.004, .114), (.03, .117), (.06, .113), (.095, .098), (.125, .062), (.138, .02), (.140, .0)], o, 0x2b2522); torno(R, [(-.008, .115), (-.004, .127), (.030, .131), (.050, .131), (.053, .125), (.030, .118)], o, 0x221d1b, sz=1.0); ZT[0] = 0
    if gorro == 'sombrero' and not tropa:
        n = 40; per = [(.0, .112), (.05, .108), (.095, .104), (.112, .085), (.116, .0)] if fieltro == 0x2e2722 else [(.0, .112), (.045, .107), (.08, .092), (.102, .062), (.110, .03), (.112, .0)]; alas = [(.0, .112), (-.004, .15), (.0, .19), (.012, .222), (.016, .224), (.004, .19), (.0, .15), (.004, .113)]; o = np.array([ox-.092, oy+.044, 0])
        if traje == 'miñon': per = [(.0, .112), (.05, .1105), (.095, .114), (.128, .120), (.136, .116), (.138, .0)]; alas = [(.0, .112), (-.002, .135), (.006, .158), (.018, .172), (.022, .173), (.010, .156), (.003, .135), (.004, .113)]
        for pf, inv in ((per, 0), (alas, 1)):
            a = np.arange(n)/n*2*np.pi; pp = np.array([[o[0]+np.cos(t)*r*1.12, o[1]+h+(.016*np.cos(2*t) if inv and r > .13 else 0)*-1*(r-.112)/.11+np.sin(np.arctan2(0, 1)), np.sin(t)*r*.98] for h, r in pf for t in a]); pp[:, 1] += (pp[:, 0]-o[0])*-.1
            ff = [[i*n+j, i*n+(j+1) % n, (i+1)*n+j] for i in range(len(pf)-1) for j in range(n)]+[[i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(pf)-1) for j in range(n)]; ff = np.array(ff)[:, ::-1]; w = np.zeros((len(pp), NH)); w[:, 1] = 1; R.pon(pp, ff, lineal(fieltro)*(1+.16*ruido(pp, 60)[:, None]), w, 2.25)
        pp = []; [pp.append([o[0]+np.cos(t)*.1135*1.12, o[1]+h-np.cos(t)*.1135*.112, np.sin(t)*.1135*.98]) for h in (.004, .03) for t in a]; pp = np.array(pp); ff = np.array([[j, j+n, (j+1) % n] for j in range(n)]+[[(j+1) % n, j+n, (j+1) % n+n] for j in range(n)]); w = np.zeros((2*n, NH)); w[:, 1] = 1; R.pon(pp, ff, lineal(0x14110f), w, 2.25)
    # --- ropa, sobre las mallas de ayuda
    WR = W.copy()
    for l in 'ID': WR[:, H['ante'+l]] += WR[:, H['dedos'+l]]; WR[:, H['dedos'+l]] = 0
    cxT = J['torso'][0]; ang1 = np.arctan2(Q[:, 2], Q[:, 0]-cxT); wb = W[:, [2, 3, 4, 5, H['dedosI'], H['dedosD']]].sum(1); hY1 = J['brazoI'][1]; TT = np.unique(G['helper-tights']); tr = TT[(wb[TT] < .25) & (Q[TT, 1] > hy-.16) & (Q[TT, 1] < hY1+.03) & (dom[TT] != 1)]
    fT = funda(Q[tr], cxT, hy-.16, hY1+.03, .55 if mu else .38, .05 if mu else .035); r0 = np.hypot(Q[:, 0]-cxT, Q[:, 2]); QS = Q.copy(); k = paso(hY1-.005, hY1-.075, y)*np.clip(1-wb*2.2, 0, 1)*(dom != 1)*paso(hy-.2, hy-.1, y); rn = r0*(1-k)+np.maximum(fT(ang1, y), r0)*k; QS[:, 0] = cxT+(Q[:, 0]-cxT)*rn/np.maximum(r0, 1e-6); QS[:, 2] = Q[:, 2]*rn/np.maximum(r0, 1e-6)
    ka = .82 if nino or mu else 1.
    for l in 'ID':   # mangas de lienzo: anchas, fruncidas en el hombro y el puño
        sel = dom >= 0; b_ = W[:, [H['brazo'+l], H['ante'+l], H['dedos'+l]]].sum(1); ax, az_ = J['brazo'+l][0], J['brazo'+l][2]; dx, dz = Q[:, 0]-ax, Q[:, 2]-az_; ra = np.hypot(dx, dz)+1e-6; an = np.arctan2(dz, dx); ym0 = mano('I')+(.014 if not mu else .115)
        alto_ = np.clip((y-ym0)/(hY1-ym0), 0, 1); perfil = (.041+.034*paso(0, .16, alto_)-.006*paso(.5, 1, alto_))*ka*(.92 if not mu else 1.0)+(.0035+.004*np.exp(-((alto_-.12)/.1)**2)+.004*np.exp(-((alto_-.9)/.12)**2))*np.sin(an*11+np.sin(y*21)*1.2)+.0035*np.sin(y*46+an*2+(l == 'I'))
        k = np.clip((b_-.45)/.4, 0, 1)*paso(hY1-.02, hY1-.12, y); f_ = (ra*(1-k)+np.maximum(perfil, ra+.004)*k)/ra; QS[:, 0] += dx*(f_-1); QS[:, 2] += dz*(f_-1)
    T = G['helper-tights']; nS = normales(QS, T); brazo = np.isin(dom, [2, 3, 4, 5, H['dedosI'], H['dedosD']]); wa = W[:, [2, 3, 4, 5, H['dedosI'], H['dedosD']]].sum(1); rel = y-hy; arr = 1+.0*y; pli = ruido(Q, 38)*.5+ruido(Q, 71, 2)*.5
    def orilla(q, z): R.mecha = 3; R.pon(q[0], q[1], q[3], q[2], z); R.mecha = 0
    def prenda(s, sale, col, zona=0, w=None, sucio=.1, orla=True, base=None):
        s = np.asarray(s)*np.ones(N); sa = np.asarray(sale)*np.ones(N); c = np.repeat(col[None], N, 0)*(1+sucio*ruido(Q, 24, 1)[:, None]); fk, pk, wk, nk, ck, sk = recorta(Q if base is None else QS, T, s, WR if w is None else w, nt if base is None else nS, c, sa); nk = un(nk); pk = pk+nk*sk[:, None]; R.pon(pk, fk, ck, wk, zona); q = borde(pk, fk, nk, wk, ck, np.maximum(sk-.003, .004)[:, None]) if orla else None
        if q: orilla(q, zona)
    sinb = np.where(brazo, -1., 1.); ceñ = lambda h: np.clip(wa*1.6-.3, 0, 1)*paso(.085, .0, y-h)   # la boca de la manga se ciñe al brazo
    codo = np.exp(-((y-J['anteI'][1])/.09)**2); puno = paso(mano('I')+.05, mano('I')+.1, y)
    if tropa: uniforme(R, tropa, prenda, J, Q, y, rel, brazo, dom, pli, cxT, ang1, hy, cy, ox, oy, mano, wa)
    else:
        hY0 = J['brazoI'][1]; ym = mano('I')+(.014 if not mu else .115); esc_ = np.where(Q[:, 0] > J['cabeza'][0]-.01, np.abs(Q[:, 2])-np.clip(y-(cy-(.10 if not mu else .13)), 0, 1)*(.30 if not mu else .55), 1); prenda(np.where(brazo, y-ym, np.minimum(np.minimum(np.where(dom <= 1, rel+.02, -1), cy+(.024 if not mu else -.012)-y), esc_)), np.where(brazo, .004, .007+.002*pli+.002*paso(cy-.03, cy+.02, y)), lineal(0xcfc6b2) if not sotana else lineal(0x1d1b1c), base=1)
        abre = np.where(Q[:, 0]-J['torso'][0] > .0, np.abs(Q[:, 2])-(.022+.055*paso(.2, .5, rel) if not mu else .012+.075*paso(.36, .46, rel)), 1); hz, hY = J['brazoD'][2], J['brazoI'][1]
        sisa = np.minimum(hz+.010-np.abs(Q[:, 2]), (y-(hY-.095))*wa+.05*(1-wa)); s = np.where((dom >= 6) & ~brazo, rel-(.03 if not mu else -.005), np.minimum(np.minimum(abre, rel-(.03 if not mu else -.005)), np.minimum(cy-y, sisa))); s = np.where((dom == 1) & (s > 0), cy-y, s); cv = np.repeat(lineal(0xffffff)[None]*.8 if not sotana else lineal(0x1d1b1c)[None], N, 0)*(1+.1*ruido(Q, 24, 1)[:, None]); sv = .0085+.0075*np.where(np.abs(Q[:, 2]) > hz-.05, paso(.0, .055, sisa), 1); fk, pk, wk, nk, ck, sk = recorta(QS, T, s, WR, nS, cv, sv); nk = un(nk); pk = pk+nk*(sk+.0025*ruido(pk, 30)*(sk > .013))[:, None]; zc = 0 if sotana or traje in OCHO else 1.7 if traje == 'chaqueta' else 1; oc = OCHO.get(traje, {}); cv = cv if not oc else cv*0+lineal(oc['chaleco'])*(1+.1*ruido(Q, 24, 1)[:, None])
        if oc: s = np.where((dom >= 6) & ~brazo, -1, s); fk, pk, wk, nk, ck, sk = recorta(QS, T, s, WR, nS, cv, sv); nk = un(nk); pk = pk+nk*sk[:, None]
        if traje != 'labrador': R.pon(pk, fk, ck, wk, zc); q = borde(pk, fk, nk, wk, ck, sk[:, None]+.004); orilla(q, zc)
        if traje == 'chaqueta' or oc:   # corta, abierta y con manga larga
            ab_ = np.where(Q[:, 0]-J['torso'][0] > 0, np.abs(Q[:, 2])-(.062+.030*paso(.2, .45, rel)), 1); prenda(np.where(brazo, y-(mano('I')+.045), np.where(dom >= 6, -1, np.minimum(np.minimum(ab_, rel-.115), cy+.006-y))), np.where(brazo, .0125+.004*codo*np.sin(y*150), .0235+.003*pli+.003*np.sin(ang1*17)*paso(.3, .12, rel)), lineal(oc.get('chaqueta', 0xffffff))*(1 if oc else .8), 0 if oc else 1, None, .14, base=1)
        if not mu and not sotana:
            prenda(np.where(brazo, -1, np.minimum(rel-.015, .15-rel)), .026+.0035*np.sin(y*230+Q[:, 2]*22)+.002*pli, lineal(oc.get('faja', 0x642d27)), 0 if oc else 1.3, base=1) if not nino and traje != 'miñon' else None
            ro = J['piernaI'][1]; prenda(np.where(brazo, -1, np.minimum(.06-rel, y-(ro-.085))), .020+(.026*paso(ro-.08, ro+.06, y)+.009*np.sin(np.arctan2(np.abs(Q[:, 2])-J['musloD'][2], Q[:, 0]-cxT)*7+y*9)*paso(ro+.02, ro-.05, y)+.010*pli)*paso(-.01, -.09, rel), lineal(oc.get('calzon', 0x51463a)), 0 if oc else 1.2, None, .14, base=1)
            prenda(np.where(brazo, -1, ro-.03-y), .008+.0035*pli+.002*np.sin(y*150), lineal(oc.get('media', 0xb3a994)), 0 if oc else 1.4, orla=False) if not nino else None; prenda(np.where(brazo, -1, np.minimum(ro-.035-y, y-.045)), .0165+.0025*pli+.004*paso(.12, .06, y)+.003*paso(ro-.07, ro-.04, y), lineal(0x5b4430), 0, None, .16) if traje in ('labrador', 'manta') else None; prenda(np.where(brazo, -1, .085+.02*np.clip(-(Q[:, 0]-J['pieI'][0])*8, -1, 1)-y), .012, lineal(oc.get('pie', 0x4a3626)))
            if oc: arreos(R, traje, prenda, J, Q, y, rel, brazo, dom, pli, cxT, hy, cy, mano)
        else:
            prenda(np.where(brazo, -1, .4-y), .008, lineal(0xa39a88), orla=False) if not nino else None; prenda(np.where(brazo, -1, .085+.02*np.clip(-(Q[:, 0]-J['pieI'][0])*8, -1, 1)-y), .012, lineal(0x3c2d22))
            K = G['helper-skirt']; KK = np.unique(K); ang = np.arctan2(Q[:, 2], Q[:, 0]-cxT); cz = cxT; yt = Q[KK, 1].max(); fK = funda(Q[KK], cxT, Q[KK, 1].min(), yt, .9, .07); h = paso(yt-.01, .12, y); hc = paso(yt, yt-.16, y); s = Q.copy(); lob = np.sin(ang*14+np.sin(ang*3)*.9); rs = ((fT(ang, y)+.026)*(1-hc)+(fK(ang, y)+.034)*hc)*(1+.36*h)+(.004+.020*h)*hc*lob+.006*h*np.sin(ang*31); s[:, 0] = cz+np.cos(ang)*rs; s[:, 2] = np.sin(ang)*rs; s[:, 1] = np.where(y < .5, y-(.5-y)*.02, y)
            w = W.copy(); mz = .5+.5*np.tanh(-Q[:, 2]/.12); base = np.clip((hy-y)/.45, 0, 1)*.88
            w[:] = 0; w[:, 0] = 1-base; bajo = paso(hy-.35, hy-.75, y)*base*.6; w[:, H['musloI']] = (base-bajo)*mz; w[:, H['musloD']] = (base-bajo)*(1-mz); w[:, H['piernaI']] = bajo*mz; w[:, H['piernaD']] = bajo*(1-mz)
            R.pon(s, K, np.repeat(lineal(0xffffff)[None]*.8 if not sotana else lineal(0x1d1b1c)[None], N, 0)*(1+.17*lob*hc+.1*ruido(Q, 20))[:, None], w, 0 if sotana else 1.1)
            if sotana:
                prenda(np.where(brazo, -1, np.where(dom <= 1, np.minimum(cy+.016-y, y-(cy-.014)), -1)), .013, lineal(0xe6e1d6), base=1)
                for q in range(12): h0 = hy+.05+q*.04; rollo(R, [fT(np.zeros(1), np.array([h0]))[0]+cxT+.018, h0, 0], [fT(np.zeros(1), np.array([h0]))[0]+cxT+.026, h0, 0], .006, 0x0c0b0b, n=6)
            md = np.minimum(1.0-np.abs(ang), (y-.2)*2); ss = s.copy(); ss[:, 0] += np.cos(ang)*(.010+.014*h); ss[:, 2] += np.sin(ang)*(.010+.014*h)
            if not sotana: fk, pk, wk = recorta(ss, K[(np.abs(ang) < 1.7)[K].all(1)], md, w); R.pon(pk, fk, np.repeat(lineal(0xa89d86)[None], len(pk), 0)*(1+.1*ruido(pk, 30)+.12*np.sin(np.arctan2(pk[:, 2], pk[:, 0]-cxT)*14))[:, None], wk, 1.5)
            n = 48; a = np.arange(n)/n*2*np.pi; pp = []   # cinturilla
            for h_, d_ in ((yt-.026, .026), (yt-.024, .031), (yt+.002, .027), (yt+.004, .010)): q = fT(a, np.full(n, min(h_, yt)))+d_+.003; pp.append(np.stack([cxT+np.cos(a)*q, np.full(n, h_), np.sin(a)*q], -1))
            pp = np.concatenate(pp); ff = np.array([[i*n+j, (i+1)*n+j, i*n+(j+1) % n] for i in range(3) for j in range(n)]+[[i*n+(j+1) % n, (i+1)*n+j, (i+1)*n+(j+1) % n] for i in range(3) for j in range(n)]); w1 = np.zeros((len(pp), NH)); w1[:, 0] = 1; R.pon(pp, ff, np.repeat(lineal(0x8f846e if not sotana else 0x100f0f)[None], len(pp), 0), w1, 0 if sotana else 1.5)
            if gorro and not manton: prenda(np.where(np.isin(dom, [3, 5, H['dedosI'], H['dedosD']]), -1, np.minimum(np.minimum(cy-.012-y, np.where(brazo, y-(hY0-.035), rel-.30+np.where(Q[:, 0] > cxT, 1.75, 1.3)*np.clip(.13-np.abs(Q[:, 2]), 0, .13))), np.where(Q[:, 0] > J['cabeza'][0]-.01, np.abs(Q[:, 2])-np.clip(y-(cy-.12), 0, 1)*.62, 1))), (.024+.005*pli+.003*np.sin(ang1*26))*(1-ceñ(hY0-.035))+.0105*ceñ(hY0-.035), lineal(0xd9cbb0)*.95, .3, None, .12, base=1)
            if manton: prenda(np.where(np.isin(dom, [3, 5, H['dedosI'], H['dedosD']]), -1, np.minimum(cy+.02-y, np.where(brazo, y-(J['anteI'][1]+.06), rel-.15-.10*np.clip(np.abs(Q[:, 2])*6-.2, 0, 1)*0+.22*np.clip(.06-np.abs(Q[:, 2]), 0, .06)))), (.030+.008*pli+.005*np.sin(ang1*24))*(1-ceñ(J['anteI'][1]+.06)*.8)+.012*ceñ(J['anteI'][1]+.06)*.8, lineal(0x5d564f), 1.6, None, .2, base=1)
    if traje == 'manta':   # manta doblada al hombro izquierdo, por delante y por detrás
        z0 = J['brazoI'][2]*.60; tq = np.unique(T[(dom == 0)[T].all(1)]); TQ = QS[tq]; TQ = TQ[np.abs(TQ[:, 2]-z0) < .055]; ys = np.linspace(hy+.02, hY1+.01, 14); sup = lambda y_, s_: s_*(s_*TQ[np.abs(TQ[:, 1]-y_) < .03][:, 0]).max(); de = gaussian_filter1d(np.array([sup(v, 1) for v in ys]), 1.2); tr_ = gaussian_filter1d(np.array([sup(v, -1) for v in ys]), 1.2); alto_ = TQ[:, 1].max()+.03
        cam = np.concatenate([np.stack([de+.030, ys], 1), np.stack([np.linspace(de[-1]+.02, tr_[-1]-.02, 7)[1:-1], alto_+.012*np.sin(np.linspace(0, np.pi, 7))[1:-1]], 1), np.stack([tr_-.030, ys], 1)[::-1]]); cam = gaussian_filter1d(cam, .8, axis=0, mode='nearest'); m_ = len(cam); tg = un(np.gradient(cam, axis=0)); nr = np.stack([tg[:, 1], -tg[:, 0]], 1); L_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cam, axis=0), axis=1))]
        nz = 15; zz = np.linspace(-1, 1, nz); pp = np.array([[c_[0]+n_[0]*(.013*(1-abs(q)**4)+.004*np.sin(q*8+l_*5)), c_[1]+n_[1]*(.013*(1-abs(q)**4)+.004*np.sin(q*8+l_*5)), z0+q*.078*(1+.05*np.sin(l_*9))] for c_, n_, l_ in zip(cam, nr, L_) for q in zz]); k = np.arange(m_*nz).reshape(m_, nz); ff = np.concatenate([np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:]], -1).reshape(-1, 3), np.stack([k[:-1, :-1], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 3)]); nn = normales(pp, ff)
        if (nn*np.repeat(np.c_[nr, np.zeros(m_)], nz, 0)).sum() < 0: ff = ff[:, ::-1]; nn = -nn
        ll = np.repeat(L_, nz); fin_ = np.minimum(ll, L_[-1]-ll); ray = ((np.abs(fin_-.07) < .012) | (np.abs(fin_-.11) < .006) | (np.abs(np.abs(np.tile(zz, m_))-.8) < .05)); cm = np.where(ray[:, None], lineal(0x3a322b), lineal(0x8f8069))*(1+.12*ruido(pp, 60)[:, None]); w = np.zeros((len(pp), NH)); w[:, 0] = 1; R.pon(pp, ff, cm, w, 1.6); q = borde(pp, ff, nn, w, cm, .022); orilla(q, 1.6)
    P, Nn, C, Ww, F, E = R.fin(); K_ = np.concatenate(R.K)
    if gorro in ('sombrero', 'montera'):   # nada de la cabeza asoma por la copa
        o = np.array([ox-.092, oy+(.052 if tropa else .044), 0]); p = P-o; h = p[:, 1]+p[:, 0]*.1; pr = np.array([(-.02, .125), (.0, .110), (.05, .106), (.095, .103), (.112, .082), (.118, .0)] if fieltro == 0x2e2722 or tropa or gorro == 'montera' else [(-.02, .125), (.0, .110), (.045, .105), (.08, .090), (.102, .060), (.112, .0)]); rr = np.hypot(p[:, 0]/1.12, p[:, 2]/.98); pelo_ = (np.abs(C[:, 3]-.1) < .001) | (np.abs(C[:, 3]-.06) < .001); to = (h > -.016) & (pelo_ | (C[:, 3] == 2)); top = np.where(pelo_, .108, .102); h2 = np.minimum(h, top-.004); lim = np.interp(h2, pr[:, 0], pr[:, 1])-np.where(pelo_, .006, .009); k = np.where(to, np.minimum(1, lim/np.maximum(rr, 1e-6)), 1); P[:, 0] = o[0]+p[:, 0]*k; P[:, 2] = p[:, 2]*k; P[:, 1] = np.where(to, P[:, 1]-(h-h2), P[:, 1])
    # la mezcla de rasgos alcanza a la piel y a lo que va pegado a ella; el ojo se mueve entero y el sombrero no
    hv = np.unique(B[(dom == 1)[B].all(1)]); kd, ki = cKDTree(Q[hv]).query(P); f_ = (Ww[:, 1]*paso(.09, .02, kd)*paso(.075, .03, (P[:, 1]-oy)/esc)*(np.abs(C[:, 3]-2.25) > .01))[:, None]; M_ = []
    for d in MZ:
        z = d[hv][ki]*f_
        for k in range(2): s = (C[:, 3] == 2.5) & (np.linalg.norm(P-ojo[k], axis=1) < .02*esc); z[s] = d[hv][np.linalg.norm(Q[hv]-ojo[k], axis=1) < .02*esc].mean(0)
        M_.append(z)
    E = np.c_[E, M_[0], M_[1]]
    # sombra propia aproximada: cuánta malla hay delante de cada punto
    k = cKDTree(P); _, ve = k.query(P, 48, distance_upper_bound=.09); ok = ve < len(P); vv = np.where(ok, ve, 0); d = P[vv]-P[:, None]; ds = np.linalg.norm(d, axis=2)+1e-6; oc = (np.clip((d*Nn[:, None]).sum(2)/ds-.25, 0, 1)*ok*(ds > .004)).sum(1)/np.maximum(ok.sum(1), 1); C[:, :3] *= np.clip(1-1.15*oc, np.where(C[:, 3] == 2, .8, np.where((C[:, 3] == .1) | (C[:, 3] == .06), .82, np.where((P[:, 1] < hy+.06) & (np.abs(P[:, 2]) < .09), .80, .5))), 1)[:, None]
    return P, Nn, C, Ww, F, E, J, K_

CARAS_NIVEL = (13000, 4200, 1300)
def tapado(P, Nn, C, Ww, F, K):
    """Qué puntos quedan debajo de otra prenda, y cuáles de ellos lejos de cualquier orilla: esos no se ven nunca."""
    ropa = np.isin(K[:, 1], (0, 3)) & (np.abs(C[:, 3]-2) > .01) & (np.abs(C[:, 3]-2.25) > .06) & (np.abs(C[:, 3]-2.5) > .01) & (C[:, 3] != .1) & (C[:, 3] != .06); io = np.flatnonzero(ropa); k = cKDTree(P[io]); d, v = k.query(P+Nn*.012, 40, distance_upper_bound=.034); ok = v < len(io); vv = io[np.where(ok, v, 0)]; D = P[vv]-P[:, None]; a = (D*Nn[:, None]).sum(2); lat = np.linalg.norm(D-a[..., None]*Nn[:, None], axis=2)
    mismo = (Ww[vv]*Ww[:, None]).sum(2) > .35*np.linalg.norm(Ww[vv], axis=2)*np.linalg.norm(Ww, axis=1)[:, None]; cubre = (ok & (a > .0012) & (lat < .013) & (K[vv, 0] != K[:, None, 0]) & mismo & ((Nn[vv]*Nn[:, None]).sum(2) > .2)).any(1) & (np.abs(C[:, 3]-2.25) > .06) & (C[:, 3] != 2.5)
    hondo = cubre.copy(); fuera = np.flatnonzero(~cubre)
    for p in np.unique(K[:, 0]):   # a tres centímetros o más de lo que se ve de su misma pieza
        s = np.flatnonzero(K[:, 0] == p); u = s[~cubre[s]]
        if len(u): hondo[s] &= cKDTree(P[u]).query(P[s])[0] > .03
    return cubre, hondo
def niveles(P, Nn, C, Ww, F, E, K):
    """Cada nivel conserva las prendas enteras. Lo tapado se quita, y lo que casi asoma se hunde un poco; de cerca, mechón a mechón, y de lejos, el casco de pelo."""
    cubre, hondo = tapado(P, Nn, C, Ww, F, K); F = F[~hondo[F].all(1)]; sal = [compacta(P, Nn, C, Ww, F, E)]; C2 = C.copy(); C2[:, :3] *= E[:, 2:5]; E2 = E.copy(); E2[:, :2] = -1; E2[:, 2:5] = 1; me = K[F[:, 0], 1]
    for nv, cu in enumerate(CARAS_NIVEL):
        P2 = P-Nn*(cubre*(.0025, .005, .009)[nv])[:, None]; F2 = F[np.isin(me, (0, 3) if nv == 0 else (0,))]
        ix = simplifica(P2, Nn, C2, F2, cu, (.004, .012, .03)[nv])
        if nv == 0:   # un mechón de cada cuatro, más ancho
            s = np.flatnonzero(K[:, 1] == 1)
            if len(s): m = P2[s].reshape(-1, 3, 3); m[:] = m[:, 1:2]+(m-m[:, 1:2])*2.1; P2[s] = m.reshape(-1, 3); fm = F[me == 1]; pas = {15: 5, 27: 9}; lar = 27 if sexo_mu(K, F, me) else 15; ix = np.concatenate([ix, fm[(((fm[:, 0]-s[0])//lar) % 4) == 0]])
        sal.append(compacta(P2, Nn, C2, Ww, ix, E2))
    return sal
def sexo_mu(K, F, me): return MU[0]
MU = [False]
def compacta(P, Nn, C, Ww, F, E): u, i = np.unique(F, return_inverse=True); return P[u], Nn[u], C[u], Ww[u], i.reshape(-1, 3), E[u]
def simplifica(P, Nn, C, F, caras, error):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); at = np.c_[Nn, np.clip(C[:, :3], 0, 1)**(1/2.2)]; (d/'P').write_bytes(P.astype('<f4').tobytes()); (d/'A').write_bytes(at.astype('<f4').tobytes()); (d/'I').write_bytes(F.astype('<u4').tobytes()); subprocess.run(['node', str(Path(__file__).with_name('simplifica.ts')), str(d), str(caras), str(error)], check=True); return np.frombuffer((d/'O').read_bytes(), '<u4').reshape(-1, 3).astype(int)
TIPOS = [('hombre', 'male', .15, 'sombrero', {'piel_': 0}), ('jornalero', 'male', .3, 'sombrero', {'barba': True, 'fieltro': 0x75644c, 'piel_': 1}), ('viejo', 'male', 1, 'sombrero', {'barba': True, 'piel_': 3}), ('mujer', 'female', .3, 'pañuelo', {'piel_': 4}), ('moza', 'female', .0, '', {'piel_': 5}), ('niño', 'male', 0, '', {'nino': True, 'piel_': 6}), ('niña', 'female', 0, '', {'nino': True, 'piel_': 5}), ('vieja', 'female', 1, 'pañuelo', {'manton': True, 'piel_': 7}), ('cura', 'male', .5, '', {'sotana': True, 'piel_': 0}),
    ('chaqueta', 'male', .2, 'montera', {'traje': 'chaqueta', 'piel_': 2}), ('labrador', 'male', .35, 'pañuelo', {'traje': 'labrador', 'piel_': 1}), ('manta', 'male', .7, 'sombrero', {'traje': 'manta', 'fieltro': 0x75644c, 'piel_': 3}), ('mantona', 'female', .4, '', {'manton': True, 'piel_': 4})]
TROPA = [('infante', 'male', .2, 'sombrero', {'tropa': 'infante', 'barba': True, 'piel_': 1}), ('casaca', 'male', .15, 'sombrero', {'tropa': 'casaca', 'piel_': 2}), ('oficial', 'male', .4, 'sombrero', {'tropa': 'oficial', 'piel_': 0})]
BANDAS = [('miñon', 'male', .2, 'sombrero', {'traje': 'miñon', 'fieltro': 0x17181a, 'piel_': 0}), ('bandolero', 'male', .3, 'sombrero', {'traje': 'bandolero', 'barba': True, 'piel_': 1}), ('miliciano', 'male', .35, 'sombrero', {'traje': 'miliciano', 'fieltro': 0x2e2722, 'piel_': 2})]
def fabrica(T):
    P, Nn, C, Ww, F, E, J, K = vestir(T[1], T[2], T[3], nom=T[0], **T[4]); MU[0] = T[1] == 'female'; return J, float(P[:, 1].max()), niveles(P, Nn, C, Ww, F, E, K)
from multiprocessing import Pool
def saca(TIPOS, nombre):
    buf = bytearray(); info = {'huesos': HUESOS, 'tipos': {}}
    def mete(a):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(a.tobytes()); return o
    with Pool(4) as pool: HECHOS = pool.map(fabrica, TIPOS, 1)
    for (nom, *_, op), (J, alto, mallas) in zip(TIPOS, HECHOS):
        niveles = []
        for nv, m in enumerate(mallas):
            p, n, c, w, f, e = m; ix = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, ix, 1); ww /= ww.sum(1, keepdims=True); q = np.round(ww*255).astype(int); q[:, 0] += 255-q.sum(1)
            niveles.append({'v': len(p), 'i': f.size, 'pos': mete(np.round(p*16000).astype('<i2')), 'nor': mete(np.round(n*127).astype('i1')), 'col': mete(np.round(np.c_[np.clip(c[:, :3], 0, 1)**(1/2.2)*255, c[:, 3]*100]).astype('u1')), 'hue': mete(ix.astype('u1')), 'pes': mete(q.astype('u1')), 'ind': mete(f.astype('<u2'))}); assert len(p) < 65536, len(p)
            if nv < 2: niveles[-1]['mez'] = [mete(np.round(np.c_[np.clip(e[:, k:k+3]/.03, -1, 1)*127, np.zeros(len(p))]).astype('i1')) for k in (5, 8)]
            if nv == 0: s = e[:, 0] >= 0; niveles[-1]['piel'] = mete(np.round(np.c_[np.where(s, e[:, 0], 0)*65535, np.where(s, e[:, 1], 0)*65535, np.full(len(p), op['piel_']), np.where(s, 0, 65535)]).astype('<u2'))
        info['tipos'][nom] = {'juntas': {k: [round(float(x), 4) for x in v] for k, v in J.items()}, 'niveles': niveles}; print(nom, [(l['v'], l['i']//3) for l in niveles], 'alto', round(alto, 2))
    (SAL/f'{nombre}.gzb').write_bytes(gzip.compress(bytes(buf), 9, mtime=0)); (SAL/f'{nombre}.json').write_text(json.dumps(info, separators=(',', ':'))); print(nombre, len(buf)//1024, 'KB')
if len(sys.argv) < 3 or sys.argv[2] == 'gente': saca(TIPOS, 'gente')
if len(sys.argv) < 3 or sys.argv[2] == 'tropa': saca(TROPA, 'tropa')
if len(sys.argv) < 3 or sys.argv[2] == 'bandas': saca(BANDAS, 'bandas')
if len(sys.argv) > 2 and sys.argv[2] == 'pieles':   # las ocho caras, una bajo otra
    ims = [Image.fromarray(piel_de(i)).crop([round(c*2048) for c in CAJA]).resize((472, 736), Image.LANCZOS) for i in range(8)]; o = Image.new('RGB', (472, 736*8)); [o.paste(q, (0, 736*i)) for i, q in enumerate(ims)]; o.save(SAL/'pieles.webp', quality=88, method=6)
