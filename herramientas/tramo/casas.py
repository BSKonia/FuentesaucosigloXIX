"""Levanta en Blender las tres casas del tramo a partir de sus planos (planos.ts) y las guarda en glTF.
Uso: blender -b --factory-startup -P casas.py -- planos.json salida
Todo sale de la semilla: mismos planos, misma casa. Coordenadas del juego: x este, y norte, z altura."""
import bpy, sys, os, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import R, O, Malla, guarda, ruido, sombra, viga
planos, OUT = json.load(open(sys.argv[sys.argv.index('--') + 1])), sys.argv[sys.argv.index('--') + 2]
O[:] = 540., 145., 804.          # origen del modelo
# Base de cada casa: capa de debajo, revoco y color. Capas: 0 cal, 1 barro, 2 tapial, 3 adobe, 4 mampostería, 5 madera
CASA = {120: dict(base=2, rev=0, zoc=1.0, cae=.50), 9: dict(base=3, rev=1, zoc=.55, cae=.40), 151: dict(base=3, rev=0, zoc=.75, cae=.36)}

def tejado(c):
    x, y, cu, cw, W, L, pend, z = c['tejado']; U = lambda q: q[..., 0] * x + q[..., 1] * y - cu; D = lambda q: -q[..., 0] * y + q[..., 1] * x - cw
    def alto(q):   # la cumbrera cede un poco entre los hastiales
        q = np.asarray(q, float); u, d = U(q), D(q); vano = np.clip(1 - (u / L) ** 2, 0, 1); com = np.clip(1 - np.abs(d) / W, 0, 1)
        return z + pend * (W - np.abs(d)) - .15 * vano * com - .035 * np.sin(u * .9 + c['ic']) * com * vano + .012 * ruido(np.stack([q[..., 0], q[..., 1], 0 * q[..., 0]], -1), 1.1, 3)
    return (x, y, cu, cw, W, L, pend), U, D, alto

cristales, tejas = [], []
def tapia(c):
    """Cerca de tapial con albardilla de teja, movida como los muros."""
    M, li = Malla(), []
    for a, b, za, zb in zip(c['p'], c['p'][1:], c['z'], c['z'][1:]):
        a, b = np.array(a), np.array(b); l = np.linalg.norm(b - a); t = (b - a) / l; N = np.array([t[1], -t[0]]); n = max(2, round(l / .13)); per = [(.24, -.4), (.235, .1), (.225, .35)] + [(.215 - .03 * q, .35 + 1.6 * q) for q in np.linspace(.09, 1, 11)]; per = per + [(-w, h) for w, h in per[::-1]]; V, C, U_ = [], [], []
        for s in np.linspace(-.1, l + .1, n + 1):
            for w, h in per: p = np.array([*(a + t * s + N * w), za + (zb - za) * s / l + h]); al = h; e = .035 * ruido(p[None], 1.3, 80)[0] + .02 * ruido(p[None], .4, 81)[0]; V.append(p + np.append(N * np.sign(w) * e, e if h > 1.5 else 0)); C.append((np.clip(.2 + .5 * ruido(p[None], .8, 82)[0], 0, 1), 1, np.clip(.5 + (.5 + .2 * ruido(p[None], .7, 83)[0] - al) * 2.6, 0, 1), np.clip(math.exp(-max(0, al) / .5), 0, 1))); U_.append((s + 30 + (9 if w < 0 else 0), h + 4))
        m = len(per); F = [(j * m + i, (j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(n) for i in range(m - 1)]; F += [tuple(range(m))[::1], tuple(n * m + i for i in range(m))[::-1]]; M.mete(V, F, C, U_, (.98, 2 / 8))
        for j in range(int(l / .2) + 1):
            for sg in (1, -1):
                for cob in (0, 1): s = (j + .5 * cob) * .2; q = a + t * s + N * sg * .15; li.append((q[0] - O[0], q[1] - O[1], za + (zb - za) * s / l + 2.03 + .055 * cob + R.normal(0, .008) - O[2], math.atan2(sg * N[1], sg * N[0]) + R.normal(0, .05), .38, cob, R.random(), R.uniform(.4, .9)))
        for s in np.arange(0, l, .36): q = a + t * s; li.append((q[0] - O[0], q[1] - O[1], za + (zb - za) * s / l + 2.17 - O[2], math.atan2(t[1], t[0]) + R.normal(0, .05), .03, 1, R.random(), .6))
    tejas.append(dict(ic=c['ic'], d=li)); return M

def casa(c):
    ic, P = c['ic'], np.array(c['p']); k = CASA[ic]; n = len(P); E, U, D, alto = tejado(c); muro, mad, pie, hie, neg = (Malla() for _ in range(5))
    lar = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); tg = (np.roll(P, -1, 0) - P) / lar[:, None]; no = np.stack([tg[:, 1], -tg[:, 0]], 1); acum = 0
    conv = [float(np.cross(np.append(tg[i - 1], 0), np.append(tg[i], 0))[2]) for i in range(n)]    # >0: esquina saliente
    for i, m in enumerate(c['muros']):
        a, b, l, t, N = P[i], P[(i + 1) % n], lar[i], tg[i], no[i]; H = m['huecos']; se = np.interp
        suelo = lambda s: np.interp(s, np.linspace(0, l, 9), m['suelo']); x3 = lambda s, z, e=0: np.stack([a[0] + t[0] * s + N[0] * e, a[1] + t[1] * s + N[1] * e, z * np.ones_like(s)], -1)
        dd = D(np.array([a, b])); cum = [l * dd[0] / (dd[0] - dd[1])] if dd[0] * dd[1] < 0 else []
        paso = .13 if m['calle'] else .5
        def lineas(ini, fin, fijos, p):
            fijos = sorted(set([ini, fin] + [f for f in fijos if ini < f < fin])); o = []
            for u, v in zip(fijos, fijos[1:]): q = max(1, round((v - u) / p)); o += list(np.linspace(u, v, q, endpoint=False))
            return np.array(o + [fin])
        S_ = lineas(0, l, [h['s'] + e * h['an'] / 2 for h in H for e in (-1, 1)] + cum + [.05, .12, l - .05, l - .12], paso); z0 = c['z0']; zt = max(alto(a[None])[0], alto(b[None])[0], *(alto((a + t * q)[None])[0] for q in cum), 0); zm = min(alto(a[None])[0], alto(b[None])[0]) - .02
        Z = np.concatenate([lineas(z0, zm, [h['z'] + e for h in H for e in (0, h['al'])], paso), np.linspace(zm, zt, max(2, round((zt - zm) / paso)) + 1)[1:] if zt - zm > .03 else []]); ns, nz = len(S_), len(Z)
        s, z = np.meshgrid(S_, Z, indexing='ij'); tope = alto(np.stack([a[0] + t[0] * S_, a[1] + t[1] * S_], -1)) - .03; z = np.minimum(z, tope[:, None]); G = x3(s, z)
        def bulto(G): return .05 * ruido(G, 3.6, ic + 5) + .045 * ruido(G, 1.7, ic) + .018 * ruido(G, .55, ic + 1) + .006 * ruido(G, .2, ic + 2)
        def mueve(G, s, z):   # abomba el muro, mata las esquinas y ensancha un poco el pie
            su = suelo(s); zo = np.clip(.5 + (k['zoc'] + .34 * ruido(G, 1.1, 30) + .08 * ruido(G, .22, 31) - (z - su)) * 5, 0, 1); e = bulto(G) + (.045 * zo * (.8 + .5 * ruido(G, .3, 33)) if m['calle'] else 0) + .05 * np.exp(-np.clip(z - su, 0, 9) / .35) * (1 if m['calle'] else 0); G = G + np.append(N, 0) * e[..., None]
            for q, v, vec in ((s, i, no[i - 1]), (l - s, (i + 1) % n, no[(i + 1) % n])):
                kk = np.exp(-(q / .10) ** 1.5); mez = kk[..., None] * .5; G = G + np.append(vec - 0 * N, 0) * (e * kk)[..., None] * .5 - np.append(N, 0) * (e * kk)[..., None] * .5
                if conv[v] > .3: G = G - np.append(N + vec, 0) * (.075 * kk * (1 + .6 * ruido(G, .3, 8)))[..., None]
            return G
        G2 = mueve(G, s, z); alt = z - suelo(s)
        # Revoco: se pierde por el pie, bajo los huecos, junto a las esquinas y donde escurre el alero
        man = .5 + .20 * ruido(G, 1.9, 20) + .30 * ruido(G, .5, 21) * (.5 + .5 * ruido(G, 2.4, 23)) + .1 * ruido(G, .16, 22); esq = np.minimum(s, l - s)
        cae = k['cae'] - .17 + .55 * np.exp(-np.clip(alt - k['zoc'], 0, 9) / .5) + .32 * np.exp(-esq / .28) * (conv[i] > .3) + .15 * np.exp(-(tope[:, None] - z) / .35)
        for h in H: cae = cae + .2 * np.exp(-((s - h['s']) / (h['an'] * .7)) ** 2) * np.exp(-np.clip(h['z'] - z, 0, 9) / .4) * (z < h['z'] + .02)
        rev = np.clip(.5 + (man - cae) * 1.7, 0, 1); zoc = np.clip(.5 + (k['zoc'] + .34 * ruido(G, 1.1, 30) + .08 * ruido(G, .22, 31) - alt) * 2.6, 0, 1)
        hum = np.clip(np.exp(-np.clip(alt, 0, 9) / .55) * (.75 + .5 * ruido(G, .9, 40)) + .35 * np.exp(-(tope[:, None] - z) / .3), 0, 1)
        idx = np.arange(ns * nz).reshape(ns, nz); F = []
        cs, cz = (S_[1:] + S_[:-1]) / 2, (Z[1:] + Z[:-1]) / 2
        for p in range(ns - 1):
            for q in range(nz - 1):
                if any(abs(cs[p] - h['s']) < h['an'] / 2 and h['z'] < cz[q] < h['z'] + h['al'] for h in H): continue
                if z[p, q + 1] - z[p, q] < 1e-4 and z[p + 1, q + 1] - z[p + 1, q] < 1e-4: continue
                F.append((idx[p, q], idx[p + 1, q], idx[p + 1, q + 1], idx[p, q + 1]))
        muro.mete(G2.reshape(-1, 3), F, np.stack([rev, np.ones_like(rev), zoc, hum], -1).reshape(-1, 4), np.stack([acum + s, z - 800], -1).reshape(-1, 2), (R.uniform(.96, 1.04), k['base'] / 8))
        Q = lambda s, z, e=0: x3(np.array([s], float), z, e)[0]; arr = np.append(t, 0); fu = np.append(N, 0)
        for h in H:
            i0, i1, j0, j1 = [int(np.argmin(abs(A - v))) for A, v in ((S_, h['s'] - h['an'] / 2), (S_, h['s'] + h['an'] / 2), (Z, h['z']), (Z, h['z'] + h['al']))]; borde = [(p, j0) for p in range(i0, i1)] + [(i1, q) for q in range(j0, j1)] + [(p, j1) for p in range(i1, i0, -1)] + [(i0, q) for q in range(j1, j0, -1)]
            FO = .27; prof = [0, .025, .1, .19, FO]; V, U_, Cc = [], [], []; pu = h['que'] in ('puerta', 'porton'); su = float(suelo(h['s']))
            for e in prof:
                acu = 0
                for r_, (p, q) in enumerate(borde + borde[:1]):
                    g = G2[p, q].copy(); lib = x3(S_[p:p + 1], Z[q], -e)[0]; w = min(1, e / FO * 1.2); g = g - fu * e; g = g * (1 - w) + lib * w; g = g + (0 if e == 0 or e == FO else .007) * ruido(g[None], .13, 9)[0] * np.append(0 * N, 1)
                    if r_: acu += math.dist(borde[(r_ - 1) % len(borde)], (p, q)) * paso
                    V.append(g); U_.append((acum + S_[p] + e, Z[q] - 800 + (e if q in (j0, j1) else 0))); Cc.append((rev[p, q], 1 - .3 * e / FO, zoc[p, q] * .6, hum[p, q]))
            nb = len(borde) + 1; muro.mete(V, [(r * nb + j, r * nb + j + 1, (r + 1) * nb + j + 1, (r + 1) * nb + j) for r in range(len(prof) - 1) for j in range(nb - 1)], Cc, U_, (1, k['base'] / 8))
            s0, s1, zz, zt_ = h['s'] - h['an'] / 2, h['s'] + h['an'] / 2, h['z'], h['z'] + h['al']; mid = h['s']; tm = R.uniform(.8, 1.1)
            # Cargadero de madera, mal escuadrado y metido en el muro
            e0 = .012 + float(bulto(Q(mid, zt_)[None])[0]); viga(mad, Q(s0 - .22 - .08 * R.random(), zt_ + .075, -.09 + e0), Q(s1 + .22 + .08 * R.random(), zt_ + .075 + R.normal(0, .012), -.09 + e0), .2, .15, seg=8, tosco=.012, tono=tm * .9)
            def tabla(M, sa, sb, za, zb, e, g=.03, **kw): viga(M, Q((sa + sb) / 2, za, e), Q((sa + sb) / 2, zb, e), sb - sa, g, up=fu, **kw)
            if pu:
                cerco = .08
                for q in (s0 + cerco / 2, s1 - cerco / 2): viga(mad, Q(q, zz, -.16), Q(q, zt_, -.16), cerco, .1, up=fu, seg=5, tosco=.006, tono=tm * .85)
                viga(mad, Q(s0, zt_ - .04, -.16), Q(s1, zt_ - .04, -.16), .1, .08, seg=4, tono=tm * .85); hojas = 2 if h['que'] == 'porton' else 1; A0, A1 = s0 + cerco, s1 - cerco; at = (A1 - A0) / hojas
                for o in range(hojas):
                    u0 = A0 + at * o + .006; ancho = at - .012; nt = max(3, round(ancho / .17)); co = np.cumsum(np.concatenate([[0], R.uniform(.75, 1.25, nt)])); co = u0 + co / co[-1] * ancho
                    for j in range(nt): tabla(mad, co[j] + .002, co[j + 1] - .002, zz + .012 + abs(R.normal(0, .012)), zt_ - .085, -.215 + R.normal(0, .003), seg=9, tosco=.004, tono=tm * R.uniform(.85, 1.12), bisel=.14)
                    for zz_ in ((.16, .5, .86) if hojas == 1 else (.12, .45, .85)):
                        zh = zz + h['al'] * zz_; viga(mad, Q(u0 + .02, zh, -.19), Q(u0 + ancho - .02, zh + R.normal(0, .008), -.19), .035, .11, seg=5, tono=tm * .92)
                        for j in range(nt):
                            for dz in (-.028, .028): cl = Q((co[j] + co[j + 1]) / 2 + R.normal(0, .008), zh + dz, -.171); r_ = .011; aro = [cl + (arr * math.cos(w) + np.array([0, 0, 1]) * math.sin(w)) * r_ for w in np.arange(6) * math.pi / 3]; hie.mete(aro + [cl + fu * .008], [(w, (w + 1) % 6, 6) for w in range(6)], (1, 1, 1, 1), (0, 0), (1, .75))
                    lado = u0 if o == 0 else u0 + ancho; sg = 1 if o == 0 else -1
                    for zz_ in (.27, .74): viga(hie, Q(lado + sg * .01, zz + h['al'] * zz_, -.194), Q(lado + sg * ancho * .62, zz + h['al'] * zz_, -.194), .012, .042, seg=4, tosco=.002, punta=1, capa=6)
                ce = Q(A1 - .1 if hojas == 1 else mid + .09, zz + 1.02, -.193); viga(hie, ce - arr * .045, ce + arr * .045, .01, .13, seg=2, tosco=.002, capa=6); viga(hie, ce + fu * .03 + np.array([0, 0, .1]), ce + fu * .035 - np.array([0, 0, .1]), .014, .014, seg=2, tosco=.001, capa=6)
                nq = 3 if hojas > 1 else 1; cc = np.linspace(s0 - .08, s1 + .08, nq + 1)     # umbral gastado
                for j in range(nq): viga(pie, Q(cc[j] + .006, zz - .06, .0), Q(cc[j + 1] - .006, zz - .06 + R.normal(0, .008), .0), .56, .16, seg=8, tosco=.014, bisel=.2, tono=R.uniform(.9, 1.05), capa=4)
                fo = [Q(s0, zz, -.235), Q(s1, zz, -.235), Q(s1, zt_, -.235), Q(s0, zt_, -.235)]; neg.mete(fo, [(0, 1, 2, 3)], (0, 0, 0, 1), (0, 0), (0, 0))
            else:
                bal = h['que'] == 'balcon'; ab = R.random(); an = h['an']; mg = .05
                fo = [Q(s0, zz, -.62), Q(s1, zz, -.62), Q(s1, zt_, -.62), Q(s0, zt_, -.62)]; de = [Q(s0, zz, -.26), Q(s1, zz, -.26), Q(s1, zt_, -.26), Q(s0, zt_, -.26)]
                neg.mete(fo + de, [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], (0, 0, 0, 1), (0, 0), (0, 0)); cristales.append((np.array(fo) + fu * .03 - O).tolist())
                for q in (s0 + mg / 2, s1 - mg / 2): viga(mad, Q(q, zz, -.2), Q(q, zt_, -.2), mg, .06, up=fu, seg=3, tono=tm)
                for q in (zz + mg / 2, zt_ - mg / 2): viga(mad, Q(s0, q, -.2), Q(s1, q, -.2), .06, mg, seg=3, tono=tm)
                # Contraventanas de tabla: una suele estar entornada
                for lado, sg, ce in ((s0 + mg, 1, ab < .72), (s1 - mg, -1, ab < .38)):
                    w = an / 2 - mg - .004; g = 0 if ce else R.uniform(1.0, 1.45)
                    for j in range(2): p0, p1 = w * j / 2 + .002, w * (j + 1) / 2 - .002; pm = (p0 + p1) / 2; ba = Q(lado + sg * pm * math.cos(g), 0, -.215 - pm * math.sin(g)); aa = arr * math.cos(g) - fu * math.sin(g) * sg; fr = np.cross(aa, [0, 0, 1]); viga(mad, ba + [0, 0, zz + mg], ba + [0, 0, zt_ - mg], p1 - p0, .022, up=fr, seg=4, tosco=.003, tono=tm * R.uniform(.88, 1.1))
                    for q in (.2, .78): pa, pb = Q(lado + sg * .02 * math.cos(g), zz + h['al'] * q, -.197 - .02 * math.sin(g)), Q(lado + sg * (w - .02) * math.cos(g), zz + h['al'] * q, -.197 - (w - .02) * math.sin(g)); viga(mad, pa, pb, .02, .06, seg=2, tono=tm)
                if not bal:
                    viga(pie if ic != 9 else mad, Q(s0 - .07, zz - .03, -.05), Q(s1 + .07, zz - .035, -.05), .2, .07, seg=5, tosco=.008, tono=.98, capa=4 if ic != 9 else 5)
                    if zz - su < 2.4:
                        nb_ = max(3, round(an / .13))
                        for j in range(1, nb_): q = s0 + an * j / nb_ + R.normal(0, .004); viga(hie, Q(q, zz - .02, -.09), Q(q + R.normal(0, .006), zt_ + .02, -.09), .016, .016, seg=4, tosco=.002, capa=6)
                        for q in (.33, .68): viga(hie, Q(s0 - .02, zz + h['al'] * q, -.09), Q(s1 + .02, zz + h['al'] * q, -.09), .02, .007, seg=3, tosco=.001, capa=6)
                else:
                    A = an / 2 + .36; 
                    for j in range(4): viga(mad, Q(mid - A, zz - .05, .07 + j * .135), Q(mid + A, zz - .05, .07 + j * .135), .13, .045, seg=6, tono=tm * R.uniform(.8, 1.05))
                    for q in (-A * .72, 0, A * .72): viga(mad, Q(mid + q, zz - .14, -.15), Q(mid + q, zz - .14, .58), .1, .13, seg=4, tosco=.01, tono=tm * .85, punta=1)
                    for q in np.linspace(-A, A, 15): viga(hie, Q(mid + q, zz - .03, .55), Q(mid + q, zz + .93, .55), .014, .014, seg=2, tosco=.002, capa=6)
                    for sg in (-A, A):
                        for q in (.14, .27, .41): viga(hie, Q(mid + sg, zz - .03, q), Q(mid + sg, zz + .93, q), .014, .014, seg=2, tosco=.002, capa=6)
                        viga(hie, Q(mid + sg, zz + .93, -.02), Q(mid + sg, zz + .93, .56), .035, .012, seg=2, capa=6)
                    viga(hie, Q(mid - A - .01, zz + .935, .55), Q(mid + A + .01, zz + .935, .55), .035, .012, seg=5, tosco=.003, capa=6); viga(hie, Q(mid - A, zz + .1, .55), Q(mid + A, zz + .1, .55), .02, .01, seg=4, capa=6)
        acum += l
    # Tejado: tabla, canes y tejas una a una
    vu = .40; V = []; PT = P
    if ic == 9:     # los quiebros de la planta quedan bajo un tejado corrido
        o_ = []
        for paso_ in (1, -1):
            m_ = []
            for q in sorted(map(tuple, P))[::paso_]:
                while len(m_) > 1 and (m_[-1][0] - m_[-2][0]) * (q[1] - m_[-2][1]) - (m_[-1][1] - m_[-2][1]) * (q[0] - m_[-2][0]) <= 0: m_.pop()
                m_.append(q)
            o_ += m_[:-1]
        PT = np.array(o_)
    tl = np.roll(PT, -1, 0) - PT; tl = tl / np.linalg.norm(tl, axis=1)[:, None]; nl = np.stack([tl[:, 1], -tl[:, 0]], 1)
    for i in range(len(PT)):
        n1, n2 = nl[i - 1], nl[i]; q = max(.35, 1 + n1 @ n2); V.append(PT[i] + (n1 + n2) / q * vu)
    V = np.array(V); e = np.array(E[:2]); pp = np.array([-E[1], E[0]]); cen = e * E[2] + pp * E[3]
    def dentro(q, poli=V):
        r = np.zeros(q.shape[:-1], bool)
        for a, b in zip(poli, np.roll(poli, 1, 0)): r ^= ((a[1] > q[..., 1]) != (b[1] > q[..., 1])) & (q[..., 0] < (b[0] - a[0]) * (q[..., 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
        return r
    import mathutils.geometry as mg_
    def parte(poli, sg):
        o = []
        for a, b in zip(poli, np.roll(poli, -1, 0)):
            da, db = sg * float(D(a)), sg * float(D(b))
            if da >= 0: o.append(a)
            if da * db < 0: o.append(a + (b - a) * da / (da - db))
        return np.array(o)
    for sg in (1, -1):
        q = parte(V, sg)
        if len(q) < 3: continue
        t2 = mg_.tessellate_polygon([[(*w, 0) for w in q]]); up = [(*w, float(alto(w[None])[0]) - .015) for w in q]; do = [(*w, float(alto(w[None])[0]) - .055) for w in q]; k_ = len(q); uv = [(float(U(w)), float(D(w))) for w in q]
        F = []
        for a, b, c_ in t2:
            v = np.cross(np.append(q[b] - q[a], 0), np.append(q[c_] - q[a], 0))[2]; a, b, c_ = (a, b, c_) if v > 0 else (a, c_, b); F += [(a, b, c_), (k_ + c_, k_ + b, k_ + a)]
        F += [(i, k_ + i, k_ + (i + 1) % k_, (i + 1) % k_) for i in range(k_)]; mad.mete(up + do, F, (1, .8, 1, 1), uv + uv, (.8, 5 / 8))
    for i, m in enumerate(c['muros']):
        if not m['calle'] or lar[i] < .8: continue
        a, t, N, l = P[i], tg[i], no[i], lar[i]; dd = D(np.array([a, a + t * l])); hor = abs(dd[0] - dd[1]) < .55 * l
        if hor:
            for j in range(max(1, round(l / .52))):
                q = a + t * (l * (j + .5) / max(1, round(l / .52)) + R.normal(0, .03)); f_ = q + N * (vu - .06 + R.normal(0, .02)); g = q - N * .25; za, zb = float(alto(g[None])[0]), float(alto(f_[None])[0]); viga(mad, (*g, za - .12), (*f_, zb - .115), .085 + R.normal(0, .008), .1, seg=3, tosco=.01, bisel=.3, tono=R.uniform(.75, 1.05), punta=.6)
    # Tejas: canal boca arriba y cobija encima
    x, y, cu, cw, W, L, pend = E; inc = math.atan(pend); an, ex = .205, .31; lista = []
    for sg in (1, -1):
        nu, nd = int((L + 1) / an), int((W + 1.2) / math.cos(inc) / ex) + 1; j, r = np.meshgrid(np.arange(-nu, nu + 1), np.arange(nd), indexing='ij')
        for cob in (0, 1):
            u = (j + .5 * cob) * an + .018 * np.sin(j * 1.7) + R.normal(0, .007, j.shape); d = (r * ex + .16 + .06 * cob) * math.cos(inc) + R.normal(0, .012, j.shape); q = cen + u[..., None] * e + sg * d[..., None] * pp; de = dentro(q) & (R.random(j.shape) > (.004 if cob else 0)); ale = dentro(q + sg * pp * (ex * .5))
            q = q[de]; zt = alto(q); gi = R.normal(0, .045, len(q)); al_ = zt + (.062 if cob else .012) + R.normal(0, .005, len(q)); tn = np.clip(.5 + .3 * ruido(np.c_[q, zt], 2.3, 60) + R.normal(0, .17, len(q)), 0, 1); mo = np.clip(.42 + .55 * ruido(np.c_[q, zt], 1.6, 61) + (.12 if sg * pp[1] > 0 else -.12), 0, 1)
            for (a, b), z_, g, t_, m_ in zip(q, al_, gi, tn, mo): lista.append((a - O[0], b - O[1], z_ - O[2], math.atan2(sg * pp[1], sg * pp[0]) + g, inc, cob, t_, m_))
    for u in np.arange(-L - .6, L + .6, .36):     # caballete
        q = cen + e * u
        if dentro(q[None])[0]: lista.append((q[0] - O[0], q[1] - O[1], float(alto(q[None])[0]) + .085 + R.normal(0, .006) - O[2], math.atan2(y, x) + R.normal(0, .035), .03, 1, R.random(), .4))
    tejas.append(dict(ic=ic, d=lista))
    if c['chimenea']:
        cx, cy, z_ = c['chimenea']; z_ = float(alto(np.array([[cx, cy]]))[0]); g = math.atan2(tg[0][1], tg[0][0]); X, Y = np.array([math.cos(g), math.sin(g)]), np.array([-math.sin(g), math.cos(g)]); A = []; hh = np.linspace(-.7, 1.0, 14)
        per = [(-1, -1), (-.5, -1), (0, -1), (.5, -1), (1, -1), (1, -.4), (1, .4), (1, 1), (.5, 1), (0, 1), (-.5, 1), (-1, 1), (-1, .4), (-1, -.4)]; np_ = len(per)
        for h_ in hh:
            w = 1 - .1 * (h_ + .7) / 1.7
            for px, py in per + per[:1]: q = np.array([cx, cy]) + X * px * .36 * w + Y * py * .29 * w; v = np.array([*q, z_ + h_]); d_ = np.array([*(q - [cx, cy]), 0]); d_ /= np.linalg.norm(d_); A.append(v + d_ * (.025 * ruido(v[None], .35, 70)[0] - .03 * (abs(px) == 1 and abs(py) == 1)))
        np1 = np_ + 1; F = [(r * np1 + j, r * np1 + j + 1, (r + 1) * np1 + j + 1, (r + 1) * np1 + j) for r in range(13) for j in range(np_)]; A = np.array(A); rv = np.clip(.62 + .5 * ruido(A, .5, 71), 0, 1); muro.mete(A, F, np.stack([rv, np.ones_like(rv), 0 * rv, np.tile(np.clip((hh + .1), 0, 1)[:, None] * .7, (1, np1)).ravel()], -1), np.stack([np.tile(np.linspace(0, 2.6, np1), 14), np.repeat(hh, np1)], -1), (1, k['base'] / 8))
        neg.mete([(*(np.array([cx, cy]) + X * p_ * .3 + Y * q_ * .24), z_ + .99) for p_, q_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], (0, 0, 0, 1), (0, 0), (0, 0))
        for p_, q_ in ((-1, -1), (1, -1), (1, 1), (-1, 1), (0, -1), (0, 1)): b_ = np.array([cx, cy]) + X * p_ * .26 + Y * q_ * .22; viga(pie, (*b_, z_ + .97), (*b_, z_ + 1.22), .11, .1, seg=2, up=(*X, 0), tosco=.006, capa=3)
        for s_ in (-1, 1):
            for j in range(4): q = np.array([cx, cy]) + X * (-.33 + .22 * j) + Y * s_ * .14; tejas[-1]['d'].append((q[0] - O[0], q[1] - O[1], z_ + 1.27 - O[2], g + s_ * math.pi / 2, .3, 1, R.random(), .7))
    return muro, mad, pie, hie, neg

bpy.ops.wm.read_factory_settings(use_empty=True); obs = []
for c in planos:
    if 'z' in c: M = tapia(c); obs.append(M.objeto(f"muro_{c['ic']}")); continue
    for nom, M in zip(('muro', 'madera', 'piedra', 'hierro', 'negro'), casa(c)):
        if M.n: ob = M.objeto(f"{nom}_{c['ic']}", nom in ('muro', 'piedra')); obs.append(ob)
    print(c['ic'], {o.name: len(o.data.polygons) for o in obs if o.name.endswith(f"_{c['ic']}")}, len(tejas[-1]['d']), 'tejas')

sombra(obs, -.05); guarda(obs, OUT + '/casas.glb')
# Tejas: 8 enteros de 16 bits cada una
con = [dict(ic=t['ic'], n=len(t['d'])) for t in tejas]; q = np.array([f for t in tejas for f in t['d']]); q[:, :3] *= 800; q[:, 3:5] *= 5000; q[:, 5] *= 100; q[:, 6:] *= 10000
open(OUT + '/tejas.bin', 'wb').write(np.round(q).astype('<i2').tobytes()); json.dump(dict(origen=O.tolist(), casas=con, cristales=np.round(cristales, 3).tolist()), open(OUT + '/casas.json', 'w')); print('tejas', len(q))
