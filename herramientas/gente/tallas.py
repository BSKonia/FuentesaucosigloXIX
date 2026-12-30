"""Cabezas, manos y crucificado para las imágenes de las iglesias, talladas a partir de la malla base de MakeHuman (CC0).
Uso: tallas.py <carpeta mh> [prueba.png]   Sale publico/gente/tallas.gzb: por pieza, vértices (décimas de milímetro), caras y color. Adelante +X, arriba +Y, lado Z; origen en la base del cuello, en la muñeca o en los pies."""
import sys, json, gzip
from pathlib import Path
A = Path(__file__).resolve().parent/'vestir.py'; T = open(A).read(); g_ = {'__file__': str(A), '__name__': 'vestir'}; exec(compile(T[:T.index('\nTIPOS = [')], str(A), 'exec'), g_); globals().update({k: v for k, v in g_.items() if not k.startswith('__')})
CARAS['santo'] = {'nose-hump-incr': .25, 'nose-scale-vert-incr': .2, 'head-oval': .5, 'lr-cheek-volume-decr': .7, 'lr-cheek-bones-incr': .4}; CARAS['virgen'] = {'head-oval': .7, 'mouth-angles-up': .1, 'chin-width-decr': .3, 'nose-greek-incr': .3}
CARNE, LABIO = lineal(0xd3a585), lineal(0xa8604e)
def aligera(P, F, C, n):
    if len(F) <= n: u = np.unique(F); m = -np.ones(len(P), int); m[u] = np.arange(len(u)); return P[u], m[F], C[u]
    u = np.unique(F); m = -np.ones(len(P), int); m[u] = np.arange(len(u)); q, f = fast_simplification.simplify(P[u].astype('f4'), m[F].astype('i4'), target_count=n); return q.astype(float), f, C[u][cKDTree(P[u]).query(q)[1]]
def junta_(L):
    p, f, c, b = [], [], [], 0
    for P, F, C in L: p.append(P); f.append(F+b); c.append(np.broadcast_to(C, P.shape)); b += len(P)
    return np.concatenate(p), np.concatenate(f), np.concatenate(c)
def tela(n, m, fn, col):
    P = np.array([[fn(i/(n-1), j/(m-1)) for i in range(n)] for j in range(m)]).reshape(-1, 3); q = [(j*n+i) for j in range(m-1) for i in range(n-1)]; F = np.array([[a, a+1, a+n+1] for a in q]+[[a, a+n+1, a+n] for a in q]); return P, F, np.broadcast_to(col, P.shape)
def cabeza(sexo, viejo, nom, pelo, barba, melena, corona, caras):
    Q, J, W, esc, MZ = cuerpo(sexo, viejo, False, nom); B = G['body']; dom = W.argmax(1); mu = sexo == 'female'; ojo = np.array([Q[np.unique(G[f'helper-{l}-eye'])].mean(0) for l in 'lr']); oy, ox = ojo[:, 1].mean(), ojo[:, 0].mean(); cara = Q-np.array([ox, oy, 0]); x, y, z = cara.T; cy = J['cabeza'][1]; O_ = np.array([J['cabeza'][0], cy-.035, 0]); nb = normales(Q, B)
    vale = (dom == 1) | ((dom == 0) & (Q[:, 1] > cy-.06) & (np.hypot(Q[:, 0]-J['cabeza'][0], z) < .085)); dentro = (np.abs(z) < .024) & (x < 0) & (x > -.1) & (y < -.03) & (y > -.12) & (dom == 1) & (Q[:, 1] > cy+.03); F = B[vale[B].all(1) & ~dentro[B].any(1)]
    P = Q.copy(); C = np.repeat(CARNE[None], len(Q), 0); pl = lineal(pelo); rizo = lambda k: np.sin(z*95+y*k+x*60)*.5+np.sin(y*150+z*40)*.5
    # nacimiento del pelo, tonsura y barba: la gubia deja mechones
    lin = np.maximum(np.where(y < .01, -.062 if mu else -.088, -.030 if mu else -.050)-x, y-(.068 if mu else .064)); ore = (np.abs(z) > .066) & (y < .022) & (y > -.05) & (x > -.115); h = paso(-.002, .010, lin)*(dom == 1)*(y > -.085)*~ore
    if corona: h = h*(1-paso(.082, .092, y+.018*(x < -.1)))
    P += nb*(h*(.013+.0045*rizo(70)))[:, None]; b = np.zeros(len(Q))
    if barba: bo = np.exp(-((y+.066)/.0085)**2-(z/.027)**2)*(x > -.02); b = paso(-.040, -.052, y-.55*np.maximum(np.abs(z)-.03, 0))*paso(-.085, -.055, x)*(dom == 1)*(1-bo)*paso(-.150, -.118, y); P += (nb*.010+np.array([.10, -.42, 0])*barba*.05*paso(-.085, -.118, y)[:, None])*b[:, None]*(1+.22*rizo(40))[:, None]
    m = np.maximum(h, b)[:, None]; C = C*(1-m)+pl*(.82+.35*(rizo(70)[:, None]*.5+.5))*m
    ce = np.exp(-((y-.021+np.abs(np.abs(z)-.034)*.18)/.0055)**2)*paso(.008, .016, np.abs(z))*paso(.058, .044, np.abs(z))*(x > -.03); C = C*(1-.8*ce[:, None])+pl*.8*ce[:, None]; la = np.exp(-((y+.066)/.0075)**2-(z/.024)**2)*(x > 0); C = C*(1-.8*la[:, None])+LABIO*.8*la[:, None]; me = np.exp(-((y+.03)/.018)**2-((np.abs(z)-.045)/.02)**2)*(x > -.05); C = C*(1-me[:, None]*np.array([0, .16, .18]))
    L = [aligera(P, F, C, 4200)]
    for k, l in enumerate('lr'):
        E = G[f'helper-{l}-eye']; p, e = Q.copy(), E; T_ = p[e]; mids = np.stack([(T_[:, i]+T_[:, (i+1) % 3])/2 for i in range(3)], 1); n0 = len(p); p = np.concatenate([p, mids.reshape(-1, 3)]); ix = n0+np.arange(len(e)*3).reshape(-1, 3); e = np.concatenate([np.stack([e[:, 0], ix[:, 0], ix[:, 2]], 1), np.stack([ix[:, 0], e[:, 1], ix[:, 1]], 1), np.stack([ix[:, 2], ix[:, 1], e[:, 2]], 1), ix]); d = p-ojo[k]; r = np.linalg.norm(d[np.unique(E)], axis=1).max(); a = np.hypot(d[:, 1]+.12*r, d[:, 2])/r; L.append(aligera(p, e[(d[e][..., 0] > 0).all(1)], np.where((a < .45)[:, None], lineal(0x2e2018), lineal(0xddd3c4)), 9999))
    if melena:
        cx = ox-.085; L.append(tela(30, 10, lambda i, j: (lambda a, yy, w: np.array([cx+np.cos(a)*(.108+.012*j+w-.03*max(0, 1-j*5)), oy+yy, np.sin(a)*(.086+.024*j+w-.03*max(0, 1-j*5))]))(np.radians(78+204*i), .05-(.05+.20)*j, .0055*np.sin(i*44+j*7)), pl*.9)); q = L[-1]; L[-1] = (q[0], np.r_[q[1], q[1][:, ::-1]], pl*(.8+.3*np.sin(q[0][:, 2:3]*120)))
    P, F, C = junta_(L); return P-O_, F, C
def mano():
    P = (V+objetivo('caucasian-male-young.target'))*.1; m = junta(P, 'wrist.L'); d = junta(P, 'finger3-1.L')-m; d /= np.linalg.norm(d); t = junta(P, 'finger2-1.L')-junta(P, 'finger5-1.L'); n = np.cross(t, d); n /= np.linalg.norm(n); n = n if n[1] < 0 else -n; t = np.cross(d, n); q = P-m; B = G['body']; w = sum(v for k, v in PESO.items() if k.endswith('.L') and k.startswith(('finger', 'metacarpal', 'wrist'))); F = B[((w > .45)[B]).all(1)]
    # eje largo hacia arriba y palma hacia +Z
    P2 = np.stack([q@t, q@d, q@n], 1); F = F if np.linalg.det(np.stack([t, d, n])) > 0 else F[:, ::-1]; return aligera(P2, F, np.repeat(CARNE[None], len(P2), 0), 700)
def cristo():
    P = (V+objetivo('caucasian-male-young.target')*.7+objetivo('caucasian-male-old.target')*.3+rasgos(CARAS['santo']))*.1; W_ = W.copy(); palma = {}; mw = {l: sum(v for k, v in PESO.items() if k.endswith(s) and k.startswith(('finger', 'metacarpal'))) for l, s in (('I', '.L'), ('D', '.R'))}
    for l in 'ID': t_ = np.clip(mw[l], 0, 1)*W_[:, H['ante'+l]]; W_[:, H['ante'+l]] -= t_; W_[:, H['dedos'+l]] += t_
    Mr = {i: (np.eye(3), np.zeros(3)) for i in range(NH)}
    for l, s in (('I', '.L'), ('D', '.R')):
        sg = 1 if l == 'I' else -1; a, c, e = junta(P, 'upperarm01'+s), junta(P, 'lowerarm01'+s), junta(P, 'wrist'+s); R = giro(c-a, np.array([sg*.93, .36, 0])); o = a-R@a; R2 = giro(R@(e-c), np.array([sg*.95, .30, .04]))@R; c2 = R@c+o; Mr[H['brazo'+l]] = (R, o); gx = lambda t: np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]]); ax = giro(np.array([sg*.95, .30, .04]), np.array([sg, 0, 0])); vu = lambda t: ax.T@gx(t)@ax@R2; Ra, Rm = vu(-.6), vu(-1.35); Mr[H['ante'+l]] = (Ra, c2-Ra@c); mn = Ra@e+c2-Ra@c; Mr[H['dedos'+l]] = (Rm, mn-Rm@e); palma[l] = Rm@junta(P, 'finger3-1'+s)+mn-Rm@e
        a, c, e = junta(P, 'upperleg01'+s), junta(P, 'lowerleg01'+s), junta(P, 'foot'+s); R = giro(c-a, np.array([-sg*.09, -1, .16])); o = a-R@a; R2 = giro(R@(e-c), np.array([-sg*.075, -1, -.20]))@R; c2 = R@c+o; e2 = R2@e+c2-R2@c; Rp = giro(np.array([0, 0, 1.]), np.array([0, -.85, .55])); Mr[H['muslo'+l]] = (R, o); Mr[H['pierna'+l]] = (R2, c2-R2@c); Mr[H['pie'+l]] = (Rp, e2-Rp@e)
    n = junta(P, 'neck02'); t = .42; R = np.array([[1, 0, 0], [0, np.cos(t), -np.sin(t)], [0, np.sin(t), np.cos(t)]]); u = .22; R = np.array([[np.cos(u), np.sin(u), 0], [-np.sin(u), np.cos(u), 0], [0, 0, 1]])@R; Mr[H['cabeza']] = (R, n-R@n)
    pon = lambda p, w: sum(w[:, i:i+1]*(p@Mr[i][0].T+Mr[i][1]) for i in range(NH)); ojo = np.array([P[np.unique(G[f'helper-{l}-eye'])].mean(0) for l in 'lr']).mean(0); x, y, z = P[:, 2]-ojo[2], P[:, 1]-ojo[1], P[:, 0]; B = G['body']; nb = normales(P, B); dom = W_.argmax(1); pl = lineal(0x2a1b12); lin = np.maximum(np.where(y < .01, -.085, -.048)-x, y-.062); h = paso(-.002, .010, lin)*(dom == 1)*(y > -.10); b = paso(-.045, -.055, y-.5*np.maximum(np.abs(z)-.03, 0))*paso(-.085, -.055, x)*(dom == 1)*paso(-.15, -.118, y); q = P+nb*(np.maximum(h*.016, b*.012)*(1+.3*np.sin(z*95+y*70)))[:, None]; m = np.maximum(h, b)[:, None]
    C = np.repeat((CARNE*np.array([1.02, 1., .96]))[None], len(P), 0)*(1-m)+pl*m; dentro = (np.abs(z) < .024) & (x < 0) & (x > -.1) & (y < -.03) & (y > -.12) & (dom == 1); Q = pon(q, W_); F = B[~dentro[B].any(1)]
    heri = lambda c, r: np.exp(-(np.linalg.norm(Q-c, axis=1)/r)**2)[:, None]
    mu = [palma['I'], palma['D']]; pe = [Mr[H['pie'+l]][0]@(junta(P, 'foot'+s)+[0, -.03, .08])+Mr[H['pie'+l]][1] for l, s in (('I', '.L'), ('D', '.R'))]; co = junta(P, 'upperarm01.R')*[.62, 1, 1]+[0, -.24, .10]
    for c, r in [(mu[0], .022), (mu[1], .022), (pe[0], .025), (pe[1], .025), (co, .024)]: k = heri(c, r)*.85; C = C*(1-k)+lineal(0x6d140e)*k
    L = [aligera(Q, F, C, 5200)]
    # paño: faja con pliegues y una punta que cuelga a un lado
    ca = (junta(P, 'upperleg01.L')+junta(P, 'upperleg01.R'))/2; li = lineal(0xe2d9c6); tr = np.unique(F[(np.isin(dom, [0, H['musloI'], H['musloD']]))[F].all(1)]); K = Q[tr]
    def rad(a, yy): d = np.array([np.sin(a), np.cos(a)]); s = K[np.abs(K[:, 1]-yy) < .025][:, [0, 2]]-ca[[0, 2]]; return (s@d).max() if len(s) else .15
    def pano(i, j): a = i*2*np.pi; yy = ca[1]+.085-(.27+.03*np.sin(a*2+1))*j; r = rad(a, yy)+.012+.007*np.sin(a*3+j*17)+.004*np.sin(a*9-j*23); return np.array([ca[0]+np.sin(a)*r, yy, ca[2]+np.cos(a)*r])
    p = tela(44, 14, pano, li); L.append((p[0], np.r_[p[1], p[1][:, ::-1]], p[2])); r0 = rad(1.45, ca[1]+.05); p = tela(9, 12, lambda i, j: np.array([ca[0]+r0+.012+.03*np.sin(j*3)+.012*np.sin(i*14), ca[1]+.09-.36*j, ca[2]+.02+(i-.5)*(.05+.10*j)]), li*.95); L.append((p[0], np.r_[p[1], p[1][:, ::-1]], p[2]))
    # corona de espinas
    cc = pon(np.array([ojo+[0, .066, -.085]]), np.eye(NH)[[1]])[0]; Rc = Mr[H['cabeza']][0]; rng = np.random.default_rng(4)
    for v in range(3): p = tela(28, 6, lambda i, j: cc+Rc@(lambda a, b: np.array([np.sin(a)*(.088+.009*np.cos(b)), .012*np.sin(a*4+v*2.1)+.009*np.sin(b), np.cos(a)*(.108+.009*np.cos(b))]))(i*2*np.pi, j*2*np.pi), lineal(0x3a3018)); L.append(p)
    P, F, C = junta_(L); P = np.stack([P[:, 2], P[:, 1], -P[:, 0]], 1); al = P[:, 1].min(); return P-[ca[2], al, -ca[0]], F, C
piezas = {'barbado': cabeza('male', .45, 'santo', 0x3a2417, 1.3, True, False, 0), 'joven': cabeza('male', .05, 'santo', 0x4a2e1a, 0, True, False, 0), 'fraile': cabeza('male', .6, 'hombre', 0x33261c, .5, False, True, 0), 'virgen': cabeza('female', .1, 'virgen', 0x4a2c1a, 0, False, False, 0), 'mano': mano(), 'cristo': cristo()}
def patina(P, F, C):
    """Sombra pintada en los huecos y claro en lo que sobresale, como la veladura de una talla: dentro de la iglesia hay poca luz y sin esto la cara se ve plana."""
    n = normales(P, F); t = cKDTree(P); h = np.zeros(len(P)); r = .5*(P[:, 1].max()-P[:, 1].min()) if len(P) < 500 else .3
    for d, w in ((.010, 9.), (.026, 3.2)):
        for i, v in enumerate(t.query_ball_point(P, d)): h[i] += w*((P[v].mean(0)-P[i])@n[i])/d
    l = .80+.24*np.clip(n@np.array([.45, .85, .25]), -.6, 1); return np.clip(C*(l*np.clip(1-.42*h, .42, 1.16))[:, None], 0, 1)
o = {}
for n, (P, F, C) in piezas.items(): C = patina(P, F, C); piezas[n] = (P, F, C); s = np.where(C <= .0031308, C*12.92, 1.055*np.clip(C, 0, 1)**(1/2.4)-.055); o[n] = {'p': np.round(P*1e4).astype(int).ravel().tolist(), 'f': F.astype(int).ravel().tolist(), 'c': [int(r) << 16 | int(g) << 8 | int(b) for r, g, b in np.clip(s*255, 0, 255)]}; print(n, len(P), len(F), P.min(0).round(2), P.max(0).round(2))
z = gzip.compress(json.dumps(o, separators=(',', ':')).encode(), 9, mtime=0); (SAL/'tallas.gzb').write_bytes(z); print('gzb', len(z))
if len(sys.argv) > 2:
    from PIL import ImageDraw
    im = Image.new('RGB', (1800, 1300), (60, 60, 66)); d = ImageDraw.Draw(im)
    for k, (n, (P, F, C)) in enumerate(piezas.items()):
        for v, an in enumerate((.35, 1.35)):
            c = np.array([np.cos(an), 0, np.sin(an)]); r = np.array([-np.sin(an), 0, np.cos(an)]); T3 = P[F]; nn = np.cross(T3[:, 1]-T3[:, 0], T3[:, 2]-T3[:, 0]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12); e = 1250 if n != 'cristo' else 320; e = 1500 if n == 'mano' else e; ox = 150+300*(k*2+v if k < 3 else (k-3)*2+v); oy = 520 if k < 3 else 1180; col = C[F].mean(1); lu = np.clip(nn@np.array([.5, .7, .4])/.95, 0, 1)*.8+.25
            for i in np.argsort((T3@c).mean(1)):
                if nn[i]@c <= 0: continue
                d.polygon([(ox+q@r*e, oy-q[1]*e) for q in T3[i]], fill=tuple(int(255*min(1, max(0, w))**.4545) for w in col[i]*lu[i]))
    im.save(sys.argv[2])
