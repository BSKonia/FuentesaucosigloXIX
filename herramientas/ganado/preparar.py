"""Vaca, carnero y gallina de Sketchfab (ver CREDITOS.md) -> mallas con pesos para animarlas en el sombreador.
Uso: python -I preparar.py <carpeta con vaca.glb, carnero.glb, gallina.glb[, cerdo.glb]> <carpeta de trabajo> <publico/ganado>
Ejes de salida: adelante +X, arriba +Y, derecha +Z; metros. Dos ternas de pesos: patas (muslo, caña, casco, cuál) y resto (cuello, cabeza, cola, oreja)."""
import sys, json, struct, io
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
DE, OBRA, SAL = map(Path, sys.argv[1:4]); OBRA.mkdir(parents=True, exist_ok=True)
def lee(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20+n]); B = b[28+n:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; w = np.dtype(t).itemsize*c; s = v.get('byteStride', 0) or w
        r = np.frombuffer(B, 'u1', s*(a['count']-1)+w, o); return np.frombuffer(r[np.arange(a['count'])[:, None]*s+np.arange(w)].tobytes(), t).reshape(-1, c)
    p = g['meshes'][0]['primitives'][0]; A = p['attributes']; m = g['materials'][p.get('material', 0)]; ti = m.get('pbrMetallicRoughness', {}).get('baseColorTexture', {}).get('index', 0); v = g['bufferViews'][g['images'][g['textures'][ti]['source']]['bufferView']]; im = Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']]))
    return acc(A['POSITION']).astype('f8'), acc(A['NORMAL']).astype('f8'), acc(A['TEXCOORD_0']).astype('f8'), acc(p['indices']).reshape(-1, 3).astype(int), im
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def suelta(P, F, n): e = np.r_[F[:, [0, 1]], F[:, [1, 2]]]; return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1]
def sin_cuernos(P, N, U, I):
    """Corta los cuernos por la base y tapa el hueco con un copete de lana: así salen las ovejas del mismo modelo."""
    _, k, inv = np.unique(np.round(P*1e4).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); W = P[k]; F = inv[I]; cu = np.zeros(len(I), bool); E = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]
    for c, s in ((.409, .765, -.050), (.422, .755, -.165)), ((.297, .76, .052), (.319, .70, .119)):
        v = np.linalg.norm(W-np.array(c), axis=1) > .06; e = v[E[:, 0]] & v[E[:, 1]]; l = connected_components(coo_matrix((np.ones(e.sum()), (E[e, 0], E[e, 1])), shape=(len(W),)*2), directed=False)[1]; m = l == l[np.argmin(np.linalg.norm(W-np.array(s), axis=1))]
        if m.sum() < 3000: cu |= m[F].any(1)
    C = W[F]; cu |= ((C[..., 1] > .757) & (C[..., 0] > .22) & (np.abs(C[..., 2]) < .12)).any(1)
    for _ in range(3):
        l = suelta(W, F[~cu], len(W)); g = np.bincount(l).argmax()
        for q in np.unique(l[F[~cu]]):
            w = W[l == q]
            if q != g and (np.ptp(w, axis=0).max() > .05 or len(w) < 40): cu |= (l == q)[F].all(1)
    I = I[~cu]; T = P[I]; a = np.linalg.norm(np.cross(T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]), axis=1); cen = T.mean(1); la = np.where((np.abs(cen[:, 0]) < .2) & (cen[:, 1] > .45) & (a > np.median(a)))[0]; rg = np.random.default_rng(3)
    p, n, u, f = [], [], [], []; NU, NV = 14, 7; o = np.array([.35, .722, .0]); r = np.array([.088, .042, .07])
    def pt(i, j): a = i/NU*6.2832; b = j/NV*1.75; d = np.array([np.cos(a)*np.sin(b), np.cos(b), np.sin(a)*np.sin(b)]); b2 = 1+.07*np.sin(i*2.4+j*1.7)*np.sin(b); return o+d*r*b2, d
    for i in range(NU):
        for j in range(NV):
            for q in ([(i, j), (i, j+1), (i+1, j+1)], [(i, j), (i+1, j+1), (i+1, j)]):
                if j == 0 and q[2] == (i+1, 0): continue
                t = I[la[rg.integers(len(la))]]; b = len(P)+len(p)
                for (x, y), v in zip(q, t): z, d = pt(x % NU, y); p.append(z); n.append(d); u.append(U[v])
                f.append([b, b+2, b+1])
    return np.r_[P, p], np.r_[N, n], np.r_[U, u], np.r_[I, f]
def endereza(f, P, N, U, I):
    """El cerdo viene en diagonal, con matrices de por medio y pocas caras: se pone de frente a +X y se redondea partiendo cada cara en cuatro."""
    b = open(f, 'rb').read(); nd = json.loads(b[20:20+struct.unpack('<I', b[12:16])[0]])['nodes']; M = np.eye(4); i = 0
    while True:
        M = M@np.array(nd[i].get('matrix', np.eye(4).ravel())).reshape(4, 4).T
        if 'mesh' in nd[i]: break
        i = nd[i]['children'][0]
    A = M[:3, :3]; P = P@A.T+M[:3, 3]; N = N@np.linalg.inv(A); N /= np.linalg.norm(N, axis=1, keepdims=True)
    if np.linalg.det(A) < 0: I = I[:, ::-1]
    q = P[:, [0, 2]]-P[:, [0, 2]].mean(0); d = np.linalg.eigh(q.T@q)[1][:, 1]; d = d*np.sign(d[0]); R = np.array([[d[0], 0, d[1]], [0, 1, 0], [-d[1], 0, d[0]]]); P, N = P@R.T, N@R.T
    P[:, 1] -= P[:, 1].min(); P *= .62/P[:, 1].max(); pie = P[:, 1] < .05; P[:, 0] -= (P[pie, 0].min()+P[pie, 0].max())/2; P[:, 2] -= np.median(P[pie, 2])
    e = np.sort(np.r_[I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]], 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(3, -1)+len(P); a, b = u.T; m = (P[a]+P[b])/2; pr = lambda x, k: x-((x-P[k])*N[k]).sum(1, keepdims=True)*N[k]; m = m*.35+.65*(pr(m, a)+pr(m, b))/2; n = N[a]+N[b]; n = np.where(np.linalg.norm(n, axis=1, keepdims=True) < .2, N[a], n); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    return np.r_[P, m], np.r_[N, n], np.r_[U, (U[a]+U[b])/2], np.r_[np.c_[I[:, 0], inv[0], inv[2]], np.c_[I[:, 1], inv[1], inv[0]], np.c_[I[:, 2], inv[2], inv[1]], inv.T]
gira = lambda v: np.stack([v[:, 2], v[:, 1], -v[:, 0]], 1)
# alturas en unidades del modelo. d/t: delantera y trasera; giro, codo (rodilla o corvejón) y menudillo; arriba: dónde deja de mover el cuerpo
E = {
 'vaca': dict(glb='vaca', cruz=1.32, alza=.605, d=(.36, .165, .055), t=(.42, .205, .06), arriba=((.40, .25), (.46, .27)), cuello=((.27, .47), (.40, .585)), cola=(-.435, .60)),
 'oveja': dict(glb='carnero', cruz=.70, alza=.69, d=(.34, .16, .055), t=(.42, .235, .055), arriba=((.33, .235), (.36, .25)), cuello=((.27, .52), (.375, .69)), cola=None),
 'carnero': dict(glb='carnero', cruz=.76, alza=.69, d=(.34, .16, .055), t=(.42, .235, .055), arriba=((.33, .235), (.36, .25)), cuello=((.27, .52), (.375, .69)), cola=None),
 'gallina': dict(glb='gallina', cruz=.40, alza=1.0, d=None, t=(.36, .165, .03), arriba=(None, (.42, .26)), cuello=((.15, .62), (.30, .90)), cola=(-.27, .52)),
 'cerdo': dict(glb='cerdo', cruz=.74, alza=.62, d=(.27, .125, .045), t=(.30, .165, .05), arriba=((.27, .18), (.32, .20)), cuello=((.35, .36), (.47, .36)), cola=None),
 'cabra': dict(glb='cabra', cruz=.72, alza=.82, d=(.42, .235, .07), t=(.44, .27, .07), arriba=((.38, .30), (.42, .32)), cuello=((.40, .66), (.70, .90)), cola=(-.47, .70)),
}
info = {}; hechas = set()
for n, e in E.items():
    f = DE/f"{e['glb']}.glb"
    if not f.exists(): print(n, 'falta'); continue
    P, N, U, I, im = lee(f)
    if n == 'gallina': P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)/50; N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    elif n == 'cerdo': P, N, U, I = endereza(f, P, N, U, I)
    elif n == 'cabra': P, N = gira(P)/100, gira(N); P[:, 0] += .02; P[:, 1] -= P[:, 1].min()
    else: P, N = gira(P), gira(N)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    if n == 'oveja': P, N, U, I = sin_cuernos(P, N, U, I)
    X, Y, Z = P.T; G1 = np.zeros((len(P), 4)); G2 = np.zeros((len(P), 4)); J = {}
    # patas: el centro de cada casco y, hacia arriba, el eje de la pata
    pie = Y < (.03 if n == 'gallina' else .05); L = [('t', -1), ('d', -1), ('t', 1), ('d', 1)]; mejor = np.full(len(P), 9.); w = []
    for k, (q, s) in enumerate(L):
        if e[q] is None: w.append(None); continue
        if n == 'gallina': m = pie & (Z*s > 0)
        else: m = pie & ((X > 0) == (q == 'd')); zc = np.median(Z[m]); m &= (Z-zc)*s > 0
        c = np.array([np.median(X[m]), np.median(Z[m])]); ys = np.arange(.03, e[q][0]+.03, .03); eje = []
        for y in ys:
            r = (np.abs(Y-y) < .02) & (np.hypot(X-c[0], Z-c[1]) < (.075 if y < .25 else .06)); 
            if r.sum() > 6 and y < e['arriba'][q == 't'][1]+.02: c = c*.3+.7*np.array([(X[r].min()+X[r].max())/2, (Z[r].min()+Z[r].max())/2])
            eje.append(c.copy())
        eje = np.array(eje); ex, ez = np.interp(Y, ys, eje[:, 0]), np.interp(Y, ys, eje[:, 1]); d = np.hypot(X-ex, Z-ez); g = e[q]; J['TDTD'[k]+'IIDD'[k]] = [[float(np.interp(y, ys, eje[:, 0])), y, float(np.interp(y, ys, eje[:, 1]))] for y in g]
        a0, a1 = e['arriba'][q == 't']; h = sm(a0, a1, Y)*(1-sm(.07, .15, d)*(1 if n == 'cerdo' else sm(a1-.03, a1+.02, Y))); w.append((d, h, sm(g[1]+.03, g[1]-.03, Y), sm(g[2]+.015, g[2]-.015, Y)))
    D = np.stack([x[0] if x else np.full(len(P), 9.) for x in w]); el = D.argmin(0)
    for k, x in enumerate(w):
        if x: m = el == k; G1[m, 0], G1[m, 1], G1[m, 2] = x[1][m], x[2][m], x[3][m]
    G1[:, 3] = el/3*1.0
    # cuello y cabeza: a lo largo de la línea que va de la base a la nuca
    (bx, by), (nx, ny) = e['cuello']; l2 = (nx-bx)**2+(ny-by)**2; t = ((X-bx)*(nx-bx)+(Y-by)*(ny-by))/l2; G2[:, 0] = sm(-.15, 1., t)*(X > bx-.12); G2[:, 1] = sm(.9, 1.25, t) if n != 'gallina' else sm(.8, 1.1, t); 
    if n == 'cerdo': G2[:, :2] *= (1-G1[:, :1])   # las manos no siguen al cuello
    if n == 'cabra': cb = np.maximum(sm(.60, .66, X)*sm(.60, .66, Y), (Y > .98)*1.); G2[:, 1] = np.maximum(G2[:, 1], cb*sm(.62, .74, X+.35*np.maximum(Y-.95, 0)*3)); G2[:, 0] = np.maximum(G2[:, 0], cb); G2[:, :2] *= (1-G1[:, :1])
    if n == 'vaca': cb = sm(.355, .40, X)*sm(.40, .46, Y); G2[:, 1] = np.maximum(G2[:, 1], cb); G2[:, 0] = np.maximum(G2[:, 0], cb)
    if n in ('oveja', 'carnero'): hz = Z.copy(); cb = sm(.38, .42, X)*sm(.55, .60, Y); G2[:, 1] = np.maximum(G2[:, 1], cb); G2[:, 0] = np.maximum(G2[:, 0], cb)
    if n == 'carnero':   # los cuernos van con la cabeza aunque caigan sobre el cuello
        _, k0, iv = np.unique(np.round(P*1e4).astype(int), axis=0, return_index=True, return_inverse=True); q = (np.abs(Z) > .06) & (Y > .60) & (X > .2) & (X < .52); c = np.asarray(im.convert('RGB'))/255.; H, W0 = c.shape[:2]; co = c[(U[:, 1]*H).astype(int).clip(0, H-1), (U[:, 0]*W0).astype(int).clip(0, W0-1)]; ra = np.minimum(np.linalg.norm(P-np.array([.33, .72, .10]), axis=1), np.linalg.norm(P-np.array([.42, .72, -.10]), axis=1)); q &= ra < .13; q &= Y > .625; G2[q, 0] = 1; G2[q, 1] = 1
    if e['cola']: cx, cy = e['cola']; G2[:, 2] = (sm(cx+.01, cx-.02, X)*sm(cy, cy-.15, Y)) if n == 'vaca' else sm(cx+.02, cx-.05, X)*sm(.55, .62, Y) if n == 'cabra' else sm(cx+.05, cx-.05, X)*sm(.3, .36, Y)
    k = e['cruz']/e['alza']; P = P*k; J = {a: [[round(float(v)*k, 4) for v in q] for q in b] for a, b in J.items()}; info[n] = dict(patas=J, cuello=[round(v*k, 4) for v in e['cuello'][0]], nuca=[round(v*k, 4) for v in e['cuello'][1]], cola=[round(v*k, 4) for v in e['cola']] if e['cola'] else None, tex=n)
    for a, v, ty in (('P', P, 'f4'), ('N', N, 'f4'), ('U', U, 'f4'), ('G', np.c_[G1, G2], 'f4'), ('I', I, 'u4')): v.astype(ty).tofile(OBRA/f'{n}.{a}')
    if e['glb'] not in hechas: hechas.add(e['glb']); im.save(SAL/f"{e['glb']}.webp", quality=84, method=6); print('  textura', im.size, im.mode, (SAL/f"{e['glb']}.webp").stat().st_size)
    print(n, len(P), len(I), 'alto', round(float(P[:, 1].max()), 2), 'largo', round(float(np.ptp(P[:, 0])), 2), {a: b[0] for a, b in J.items()})
(OBRA/'info.json').write_text(json.dumps(info))
