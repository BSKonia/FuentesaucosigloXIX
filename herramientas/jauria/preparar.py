"""Perro y gato (modelos y licencias en CREDITOS.md) sobre un esqueleto común.  preparar.py <perro.glb> <gato.glb> <carpeta de texturas>
Salen publico/jauria/jauria.json, jauria.gzb, perro.webp, perro-n.webp y gato.webp. Adelante +X, arriba +Y, izquierda -Z. En reposo están de pie; las posturas las hace mundo/jauria.ts."""
import sys, json, gzip, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from leeglb import Glb
SAL = Path(__file__).resolve().parents[2]/'publico/jauria'; SAL.mkdir(exist_ok=True); PG, GG, TX = map(Path, sys.argv[1:4])
HU = ['pelvis', 'lomo', 'pecho', 'cuello', 'cabeza', 'boca', 'cola1', 'cola2', 'cola3', 'orejaI', 'orejaD']+[a+l for l in 'ID' for a in ('hombro', 'brazo', 'ante', 'mano')]+[a+l for l in 'ID' for a in ('muslo', 'pierna', 'corvejon', 'pie')]; H = {n: i for i, n in enumerate(HU)}
def une(g, t, mapa, pos):
    """Malla posada y pesos por tramo. mapa: de nombre de hueso (sin número) a tramo."""
    W = g.mundos(t); L, N, U, G, F, b = [], [], [], [], [], 0; gira = lambda p: np.stack([p[:, 2], p[:, 1], -p[:, 0]], 1); J = {}
    s = g.j['skins'][0]; nom = [g.j['nodes'][k]['name'] for k in s['joints']]; IB = g.acc(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); JM = np.array([W[k]@IB[q] for q, k in enumerate(s['joints'])])
    def tramo(n):
        for k, v in mapa.items():
            if k in n: return H[v]
        raise SystemExit(f'sin tramo: {n}')
    tr = np.array([tramo(n) for n in nom])
    for hueso, n in pos.items(): q = next(i for i, x in enumerate(nom) if n in x); J[hueso] = gira(W[s['joints'][q]][None, :3, 3])[0]
    for i, sk, p in g.piezas():
        if sk is None: continue
        A = p['attributes']; P = g.acc(A['POSITION']).astype(float); K = g.acc(A['JOINTS_0']).astype(int); w = g.acc(A['WEIGHTS_0']).astype(float); M = np.einsum('vk,vkab->vab', w, JM[K]); L.append(gira(np.einsum('vab,vb->va', M, np.c_[P, np.ones(len(P))])[:, :3])); n = gira(np.einsum('vab,vb->va', M[:, :3, :3], g.acc(A['NORMAL']).astype(float))); N.append(n/np.linalg.norm(n, axis=1, keepdims=True)); U.append(g.acc(A['TEXCOORD_0']).astype(float)); q = np.zeros((len(P), len(HU)))
        for a in range(4): np.add.at(q, (np.arange(len(P)), tr[K[:, a]]), w[:, a])
        G.append(q/q.sum(1, keepdims=True)); F.append(g.acc(p['indices']).astype(int).reshape(-1, 3)+b); b += len(P)
    return [np.concatenate(x) for x in (L, N, U, G, F)], J
paso = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
MP = {'rootJoint': 'pelvis', 'Pelvis': 'pelvis', 'Spine_01': 'lomo', 'Spine1': 'pecho', 'Spine2': 'pecho', 'Breath': 'pecho', 'Neck': 'cuello', 'Head': 'cabeza', 'U-Nose': 'cabeza', 'D-jaw': 'boca', 'Ponytail1': 'orejaD', 'Ponytail2': 'orejaI', 'Tail_': 'cola1', 'Tail1': 'cola2', 'Tail2': 'cola3', 'Tail3': 'cola3'}
for a, l in (('L', 'I'), ('R', 'D')): MP |= {f'{a}-Clavicle': 'hombro'+l, f'{a}-UpperArm': 'brazo'+l, f'{a}-Forearm': 'ante'+l, f'{a}-Hand': 'mano'+l, f'{a}-Finger': 'mano'+l, f'{a}-Thigh': 'muslo'+l, f'{a}-Calf': 'pierna'+l, f'{a}-HorseLink': 'corvejon'+l, f'{a}-Foot': 'pie'+l, f'{a}-Toe': 'pie'+l}
PP = {'pelvis': 'Spine_01', 'lomo': 'Spine1', 'pecho': 'Spine2', 'cuello': 'Neck', 'cabeza': 'Head', 'boca': 'D-jaw', 'cola1': 'Tail_', 'cola2': 'Tail1', 'cola3': 'Tail2', 'orejaD': 'Ponytail1', 'orejaI': 'Ponytail2'}
for a, l in (('L', 'I'), ('R', 'D')): PP |= {'hombro'+l: f'{a}-Clavicle', 'brazo'+l: f'{a}-UpperArm', 'ante'+l: f'{a}-Forearm', 'mano'+l: f'{a}-Hand', 'dedo'+l: f'{a}-Finger01', 'muslo'+l: f'{a}-Thigh', 'pierna'+l: f'{a}-Calf', 'corvejon'+l: f'{a}-HorseLink', 'pie'+l: f'{a}-Foot', 'punta'+l: f'{a}-Toe'}
MG = {'rootJoint': 'pelvis', 'MAIN': 'pelvis', 'ROOT': 'pelvis', 'Spine': 'lomo', 'Neck_01': 'cuello', 'Neck_02': 'cuello', 'Neck_Top': 'cabeza', 'Head': 'cabeza', 'Tail_01_02': 'cola1', 'Tail_01_03': 'cola2', 'Tail_01_04': 'cola3', 'Tail_01_05': 'cola3'}
PGA = {'pelvis': 'Spine_01', 'lomo': 'Spine_02', 'pecho': 'Spine_04', 'cuello': 'Spine_Top', 'cabeza': 'Neck_02', 'boca': 'Head', 'cola1': 'Tail_01_02', 'cola2': 'Tail_01_03', 'cola3': 'Tail_01_04', 'orejaI': 'Neck_Top', 'orejaD': 'Neck_Top'}
for a, l in (('_l_', 'I'), ('_r_', 'D')):
    MG |= {a+'Clavicle': 'hombro'+l, a+'FrontLeg_Hip': 'brazo'+l, a+'FrontLeg_Knee': 'ante'+l, a+'FrontLeg_Ankle': 'mano'+l, a+'FrontLeg_Ball': 'mano'+l, a+'FrontLeg_Toe': 'mano'+l, a+'HindLeg_Hip': 'muslo'+l, a+'HindLeg_Knee1': 'pierna'+l, a+'HindLeg_Knee2': 'corvejon'+l, a+'HindLeg_Ankle': 'pie'+l, a+'HindLeg_Ball': 'pie'+l, a+'HindLeg_Toe': 'pie'+l}
    PGA |= {'hombro'+l: a+'Clavicle', 'brazo'+l: a+'FrontLeg_Hip', 'ante'+l: a+'FrontLeg_Knee', 'mano'+l: a+'FrontLeg_Ankle', 'dedo'+l: a+'FrontLeg_Toe', 'muslo'+l: a+'HindLeg_Hip', 'pierna'+l: a+'HindLeg_Knee1', 'corvejon'+l: a+'HindLeg_Knee2', 'pie'+l: a+'HindLeg_Ankle', 'punta'+l: a+'HindLeg_Toe'}
def simplifica(P, N, U, F, caras):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); (d/'P').write_bytes(P.astype('<f4').tobytes()); (d/'A').write_bytes(np.c_[N, U, U[:, :1]*0].astype('<f4').tobytes()); (d/'I').write_bytes(F.astype('<u4').tobytes()); subprocess.run(['node', str(Path(__file__).parents[1]/'gente/simplifica.ts'), str(d), str(caras), '.05'], check=True); return np.frombuffer((d/'O').read_bytes(), '<u4').reshape(-1, 3).astype(int)
buf = bytearray(); info = {'huesos': HU, 'tipos': {}}
def mete(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for nom, f, mapa, pos, caras in (('perro', PG, MP, PP, (7000, 2300, 700)), ('gato', GG, MG, PGA, (6566, 2000, 600))):
    (P, N, U, G, F), J = une(Glb(str(f)), 4., mapa, pos)
    if nom == 'gato':   # el tronco venía de una pieza: se reparte a lo largo; y el cuello, entre el pecho y la cabeza
        # los huesos del modelo no caían sobre la malla (rodillas y pies fuera de la pata): se ponen a mano sobre su perfil y la piel se reparte por cercanía
        s0 = P[246:, 1].min(); y = P[:, 1]-s0; x = P[:, 0]; z = P[:, 2]
        JG = {'pelvis': (-.10, .235, 0), 'lomo': (-.02, .235, 0), 'pecho': (.09, .225, 0), 'cuello': (.155, .245, 0), 'cabeza': (.205, .275, 0), 'boca': (.238, .262, 0), 'cola1': (-.185, .262, 0), 'cola2': (-.265, .222, 0), 'cola3': (-.335, .155, 0)}
        PATA = {'hombro': (.115, .262, .030), 'brazo': (.158, .200, .036), 'ante': (.115, .145, .034), 'mano': (.148, .045, .027), 'dedo': (.185, .002, .026), 'muslo': (-.135, .235, .035), 'pierna': (-.088, .150, .042), 'corvejon': (-.178, .088, .030), 'pie': (-.166, .026, .026), 'punta': (-.138, .002, .026)}
        for l, sg in (('I', -1), ('D', 1)): JG |= {k+l: (a, b, c*sg) for k, (a, b, c) in PATA.items()}; JG['oreja'+l] = (.238, .335, .034*sg)
        J = {k: np.array(v)+[0, s0, 0] for k, v in JG.items()}; V = np.c_[x, y, z]; W = np.zeros_like(G)
        def dseg(a, b): a, b = np.array(JG[a]), np.array(JG[b]); d = b-a; k = np.clip(((V-a)@d)/(d@d), 0, 1); return np.linalg.norm(V-a-k[:, None]*d, axis=1)
        a, b, c, e = (paso(lo, hi, x) for lo, hi in ((-.095, .01), (.02, .11), (.125, .185), (.0, 1.))); k = paso(.150, .215, x+(y-.25)*.35); q = paso(-.150, -.205, x)*np.maximum(paso(.145, .19, y), paso(-.198, -.206, x)); q2 = paso(-.235, -.295, x); q3 = paso(-.305, -.365, x); T = 1-q
        for h, w in (('pelvis', T*(1-a)), ('lomo', T*a*(1-b)), ('pecho', T*a*b*(1-c)), ('cuello', T*a*b*c*(1-k)), ('cabeza', T*a*b*c*k), ('cola1', q*(1-q2)), ('cola2', q*q2*(1-q3)), ('cola3', q*q2*q3)): W[:, H[h]] = w
        for l, sg in (('I', -1), ('D', 1)):
            lado = paso(-.004, .010, z*sg)
            for cad, zona in ((('muslo', 'pierna', 'corvejon', 'pie', 'punta'), paso(-.02, -.06, x)), (('hombro', 'brazo', 'ante', 'mano', 'dedo'), paso(.06, .09, x)*paso(.215, .19, x))):
                D = np.stack([dseg(m+l, n+l) for m, n in zip(cad, cad[1:])], 1); alto = np.minimum(D[:, 0], D[:, 1]); del_ = cad[0] == 'hombro'
                M = lado*zona*(1-q)*np.maximum(paso(.150, .118, y), paso(.062, .026, alto)*paso(*((.262, .19) if not del_ else (.235, .165)), y)); D[:, 0] += .02*del_*(y < .2); w = np.exp(-(D-D.min(1, keepdims=True))/.007); w /= w.sum(1, keepdims=True); W *= (1-M)[:, None]
                for n_, m in enumerate(cad[:4]): W[:, H[m+l]] += M*w[:, n_]
        W[:246] = 0; W[:246, H['cabeza']] = 1; G = W/W.sum(1, keepdims=True)
        F = F[~((F >= 142) & (F < 246)).all(1)]   # puntos sueltos que traía el modelo
        for o, vc in ((slice(55, 119), .1345), (np.r_[0:55, 119:142], .389)):   # los ojos: esferas que sobresalían, con blanco alrededor del iris
            c = (P[o].min(0)+P[o].max(0))/2; P[o] = c+(P[o]-c)*.80-[.0030, 0, np.sign(c[2])*.0030]; ce = np.array([.0435, vc]); U[o] = ce+np.clip((U[o]-ce+.5) % 1-.5, -.0232, .0232)
        _, id_ = np.unique(np.round(P, 5), axis=0, return_inverse=True); id_ = id_.reshape(-1); n = id_.max()+1; ar = np.unique(np.sort(id_[np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])], 1), axis=0); W = np.zeros((n, len(HU))); W[id_] = G; gr = np.zeros(n); np.add.at(gr, ar.reshape(-1), 1); fijo = W[:, [H['cabeza'], H['boca'], H['orejaI'], H['orejaD']]].sum(1)[:, None]
        for _ in range(4): Q = np.zeros_like(W); np.add.at(Q, ar[:, 0], W[ar[:, 1]]); np.add.at(Q, ar[:, 1], W[ar[:, 0]]); W = W*fijo+(W*.4+Q/np.maximum(gr, 1)[:, None]*.6)*(1-fijo)   # sin cortes entre tramos al sentarse
        G = W[id_]; G /= G.sum(1, keepdims=True)
    s = P[:, 1].min(); P[:, 1] -= s
    for k in J: J[k] = J[k]-[0, s, 0]
    niv = []
    for cu in caras:
        ix = simplifica(P, N, U, F, cu); u, i = np.unique(ix, return_inverse=True); o = np.argsort(-G[u], 1)[:, :4]; w = np.take_along_axis(G[u], o, 1); w /= w.sum(1, keepdims=True); q = np.round(w*255).astype(int); q[:, 0] += 255-q.sum(1)
        niv.append({'v': len(u), 'i': ix.size, 'pos': mete(np.round(P[u]*16000).astype('<i2')), 'nor': mete(np.round(N[u]*127).astype('i1')), 'uv': mete((np.clip((U[u]+1)/4, 0, 1)*65535).round().astype('<u2')), 'hue': mete(o.astype('u1')), 'pes': mete(q.astype('u1')), 'ind': mete(i.reshape(-1).astype('<u2'))})
    info['tipos'][nom] = {'juntas': {k: [round(float(x), 4) for x in v] for k, v in J.items()}, 'niveles': niv}; print(nom, [(n['v'], n['i']//3) for n in niv], P.min(0).round(2), P.max(0).round(2), 'UV', U.min(0), U.max(0))
(SAL/'jauria.gzb').write_bytes(gzip.compress(bytes(buf), 9, mtime=0)); (SAL/'jauria.json').write_text(json.dumps(info, separators=(',', ':')))
for a, b, t, q in (('dog/textures/Material_40_baseColor.png', 'perro', 1024, 84), ('dog/textures/Material_40_normal.png', 'perro-n', 512, 80), ('cat/textures/material_baseColor.png', 'gato', 1024, 84)):
    m = Image.open(TX/a).convert('RGB').resize((t, t), Image.LANCZOS)
    if b == 'gato':   # el blanco que rodea cada ojo
        x = np.array(m).astype(float)
        for y0 in (.105, .36): c = x[int(y0*t):int((y0+.06)*t), int(.014*t):int(.073*t)]; k = np.clip((c.min(2)-105)/60, 0, 1)[..., None]; c[:] = c*(1-k)+np.array([58, 60, 30])*k
        m = Image.fromarray(x.astype('u1'))
    m.save(SAL/f'{b}.webp', quality=q, method=6)
