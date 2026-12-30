"""Pinta el relieve fino de Derecha de Salamanca y la Plaza Mayor, y lo cose al del camino en los últimos 8 m de este.
Uso: calle.py plano_calle.bin carpeta_salida [carpeta_muestras] [templo]   (después de suelo.py). altura2.webp y suelo2.webp, con los mismos canales que las del camino."""
import sys, json, os, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import zoom, gaussian_filter as gf, map_coordinates, distance_transform_edt as edt
from concurrent.futures import ThreadPoolExecutor
Image.MAX_IMAGE_PIXELS = None; R = np.random.default_rng(1808); e = .05; EXTRA = {'norte': (516, 546, 200, 146), 'toro': (714, 502, 232, 182), 'sur': (714, 184, 218, 190), 'oeste': (456, 158, 62, 342)}   # como en sim/tramo.ts
EX = EXTRA.get(sys.argv[-1]); TE = EX or sys.argv[-1] == 'templo'; X0, Y0, WM, HM = EX or (714, 372, 178, 132) if TE else (516, 176, 200, 372); K = 5; W0, H0 = WM * 4, HM * 4; W, H = W0 * K, H0 * K; out = sys.argv[2]
p = np.fromfile(sys.argv[1], np.float32).reshape(H0, W0, 7)
sube = lambda a: np.repeat(np.repeat(a, K, 0), K, 1) if a.dtype == bool else zoom(a, K, order=1, grid_mode=True, mode='nearest').astype(np.float32)
def ruido(a):
    m, oc, sem = a; o = np.zeros((H, W), np.float32); g = np.random.default_rng(sem); am = 1.; t = 0
    for k in range(oc):
        c = max(1.2, m / e / 2 ** k); q = max(1, min(8, int(c / 5))); h_, w_ = -(-H // q), -(-W // q); n = g.standard_normal((int(H / c) + 5, int(W / c) + 5)).astype(np.float32)
        yy = (np.arange(h_, dtype=np.float32) + .5) * q / c + 1; xx = (np.arange(w_, dtype=np.float32) + .5) * q / c + 1; f = lambda v: (lambda i, u: (i.astype(int), u * u * (3 - 2 * u)))(np.floor(v), v - np.floor(v)); (i, u), (j, v) = f(yy), f(xx); u = u[:, None]; v = v[None]
        z = (n[i][:, j] * (1 - v) + n[i][:, j + 1] * v) * (1 - u) + (n[i + 1][:, j] * (1 - v) + n[i + 1][:, j + 1] * v) * u
        if q > 1: z = zoom(z, q, order=1, grid_mode=True, mode='nearest')[:H, :W]
        o += am * z; t += am; am *= .55
    return o / t * 1.35
with ThreadPoolExecutor(6) as ex: n1, n2, n3, n4, te, te2, n5 = ex.map(ruido, [(6, 3, 1), (1.3, 4, 2), (.35, 3, 3), (15, 3, 4), (.16, 2, 7), (.13, 2, 8), (2.6, 3, 9)])
# muros: sus pies juntan tierra, hierba y humedad
im = Image.new('1', (W0 * 2, H0 * 2)); dr = ImageDraw.Draw(im); v = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../publico/mapa/villa.json')))
for c in v['casas']: dr.polygon([((x - X0) * 8, (y - Y0) * 8) for x, y in c['p']], fill=1)
for t in v['tapias']: dr.line([((q[0] - X0) * 8, (q[1] - Y0) * 8) for q in (t['p'] if isinstance(t, dict) else t)], fill=1, width=3)
sol = np.asarray(im); dm = zoom((edt(~sol) / 8).astype(np.float32), 2.5, order=1, grid_mode=True, mode='nearest')
sue = p[..., 0]; kd = sube(np.minimum(p[..., 1], 14)); an = gf(p[..., 2], 4); an = sube(an); esD = gf((p[..., 6] > 0).astype(np.float32), 3); esD = sube(esD); d = p[..., 3]; d = np.where(np.abs(d) < 60, d, 60)
dp = sube(np.clip(d, -20, 20)); via = np.clip((an / 2 + .5 + .6 * n2 - kd) / .9, 0, 1) * (kd < 13); _y, _x = (np.arange(H0)[:, None] + .5) / 4 + Y0, (np.arange(W0)[None] + .5) / 4 + X0; pm = [c['puntos'] for c in v['calles'] if c['id'] == 'plaza-mayor'][0]; pd = np.full((H0, W0), 99.)
for a, b in zip(pm, pm[1:]): l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; t = np.clip(((_x - a[0]) * (b[0] - a[0]) + (_y - a[1]) * (b[1] - a[1])) / l2, 0, 1); pd = np.minimum(pd, np.hypot(_x - a[0] - t * (b[0] - a[0]), _y - a[1] - t * (b[1] - a[1])))
plaza = np.zeros((H, W), np.float32) if EX else sube(np.clip((19 - pd) / 3, 0, 1).astype(np.float32) if not TE else gf(((sue == 3) | (p[..., 1] < 15) & (np.hypot(_x - 795, _y - 428) < 34)).astype(np.float32), 6)); solar = np.clip(sube(gf(np.isin(sue, [0, 4]).astype(np.float32), 4)) * 1.6 - .3, 0, 1) * (1 - plaza)
h = .014 * n1 + .011 * n2 + .004 * n3
# reguera por el medio de la calle, por donde corre el agua sucia
ce = dp + .35 * n1 + .12 * n5; reg = np.exp(-(ce / .55) ** 2) * esD * (1 - plaza); h -= .045 * reg * (1 + .3 * n2); h += .02 * np.exp(-((np.abs(ce) - 1.3) / .8) ** 2) * esD * (1 - plaza)
# rodadas a los dos lados, cortas y rotas; en la plaza, pasadas largas de carro
tot = np.zeros_like(h)
for k, (o, am_) in enumerate([(0, .026), (.55, .013), (-.8, .010)]):
    for l in (-.76, .76):
        x = dp - o - l + .10 * n5 + .05 * n3; viva = np.clip(.35 + 1.4 * n5 * (1 if k % 2 else -1) + n1, 0, 1.2) * esD; q = np.exp(-(x / .065) ** 2) * viva; h -= am_ * q; h += am_ * .4 * viva * np.exp(-((np.abs(x) - .13) / .05) ** 2) * (1 + 1.4 * te); tot = np.maximum(tot, q)
h += np.clip(tot * 2, 0, 1) * .014 * np.clip(te2 - .1, 0, 1)
# al pie del muro: tierra amontonada, y goterón donde cae el agua del alero
h += .055 * np.exp(-dm / .28) * (1 + .5 * n2) + .02 * np.exp(-dm / 1.1); h -= .012 * np.exp(-((dm - .46) / .10) ** 2) * np.clip(.6 + n2, 0, 1.3); h += .006 * np.clip(te2, 0, 1) * np.exp(-((dm - .46) / .2) ** 2)
# huellas de gente y bestias
yy, xx = np.mgrid[-4:5, -4:5] * e
def huella(i, j, a, f, gr):
    u = (xx * np.cos(a) + yy * np.sin(a)) / gr; w = (-xx * np.sin(a) + yy * np.cos(a)) / gr; r = np.hypot(u, w * 1.1); h[j - 4:j + 5, i - 4:i + 5] += f * (-np.exp(-(r / .052) ** 4) * (1 + u * 5) + .45 * np.exp(-((r - .085) / .025) ** 2))
I, J = R.integers(6, W - 6, 260000), R.integers(6, H - 6, 260000); ok = (via[J, I] > .5) & (dm[J, I] > .5) & (R.random(260000) < np.where(np.abs(dp[J, I]) < 1.4, .8, .25))
for i, j in zip(I[ok], J[ok]): huella(i, j, R.uniform(0, 6.28), R.uniform(.004, .013), R.uniform(.6, 1.05))
# hierba: junto a los muros, en rincones y en los solares; el paso la mata
paso = np.exp(-(dp / 1.9) ** 2) * esD; hierba = np.clip(1.15 * np.exp(-dm / .22) * np.clip(.15 + 1.5 * n2 + .9 * n1, 0, 1) + .55 * np.exp(-dm / .8) * np.clip(n2 * 1.5 + n1 - .25, 0, 1), 0, 1) * (1 - .55 * plaza)
hierba = np.maximum(hierba, solar * (dm > .02) * np.clip(-.12 + .9 * n1 + .8 * n2 + .3 * n4, 0, .85)); hierba *= (1 - paso) * (1 - tot); hierba = np.maximum(hierba, via * (1 - paso) * np.clip(n2 * 1.6 + n5 * .8 - 1.05, 0, .5))
# empedrado roto (Corografía, 1802): rodales grandes en la calle y la plaza, poco en las travesías
emp = np.clip((n4 * .8 + n1 * .7 + .42 + .22 * plaza - .55 * (1 - np.maximum(esD, plaza))) * 1.7, 0, 1) * np.clip((n2 * 1.1 + n5 * .6 + .55 + .3 * n3) * 1.8, 0, 1) * np.maximum(via, plaza) * (1 - .8 * solar) * np.clip((dm - .12) * 6, 0, 1) * (1 - .8 * np.clip(np.exp(-(ce / .35) ** 2) * esD * (n5 > -.1), 0, 1))
h += gf(emp, 9) * (.016 * n1 + .012 + .006 * n2)
barro = np.clip(reg * np.clip(.42 + 1.1 * n5 + .6 * n1, 0, 1) * .9 + .55 * np.exp(-((dm - .46) / .22) ** 2) * np.clip(n5 * 1.4 + n1 - .35, 0, 1) + .8 * np.clip(n4 * 1.2 + n5 * .8 - .85, 0, 1) * np.maximum(via, plaza), 0, .9) * (1 - .6 * emp)
dentro = zoom((edt(sol) / 8 > .4).astype(np.uint8), 2.5, order=0, grid_mode=True, mode='nearest') > 0; h[dentro] = .055     # bajo las casas no se ve: liso, para que pese menos
for q in (hierba, barro, emp): q[dentro] = 0
h = gf(h, .5); Y = (np.arange(H)[:, None] + .5) * e; X = (np.arange(W)[None] + .5) * e; bo = np.minimum(np.minimum(X, WM - X), HM - Y); bo = np.minimum(bo, Y) if TE else np.minimum(bo, np.where(X > 80, np.clip(Y - 8, 0, 9), 9)); h *= np.clip(bo / 2.5, 0, 1)
az = np.where(emp > .02, .5 + .5 * emp, 0); g = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')
print('altura cm', np.percentile(h[::7, ::7] * 100, [0, 1, 50, 99, 100]).round(1), *[(n, float(a.mean().round(3))) for n, a in (('hierba', hierba), ('barro', barro), ('emp', emp))])
M = np.stack([g(gf(barro, 1)), g(hierba), g(az)], 2); A = g((h + .06) / .2); c = int(8 / e)
if EX:   # a la mitad de finura; junto a una caja anterior, su dibujo en espejo se va perdiendo en 5 m
    ya = list(EXTRA)[:list(EXTRA).index(sys.argv[-1])]; hechas = [((516, -12, 80, 196), ''), ((516, 184, 200, 364), '2'), ((714, 372, 178, 132), '3')] + [(EXTRA[k], '-' + k) for k in ya]
    q = np.asarray(Image.fromarray(M).resize((W // 2, H // 2), Image.BOX)).astype(np.float32); y, x = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32) * .1 + .05; x += X0; y += Y0
    for (a, b, w_, h_), n in hechas:
        s = np.asarray(Image.open(out + f'/suelo{n}.webp').convert('RGB'))[::-1].astype(np.float32); k = s.shape[1] / w_; dx = np.maximum(np.maximum(a - x, x - a - w_), 0); dy = np.maximum(np.maximum(b - y, y - b - h_), 0); r = np.hypot(dx, dy)
        if r.min() > 1: continue
        mx, my = np.where(x < a, 2 * a - x, np.where(x > a + w_, 2 * (a + w_) - x, x)), np.where(y < b, 2 * b - y, np.where(y > b + h_, 2 * (b + h_) - y, y)); v_ = s[np.clip((my - b) * k, 0, s.shape[0] - 1).astype(int), np.clip((mx - a) * k, 0, s.shape[1] - 1).astype(int)]; t = np.clip(r / 5, 0, 1)[..., None]; q = v_ * (1 - t) + q * t
    im = lambda a_: Image.fromarray((a_ + .5).astype('u1')[::-1]); im(np.asarray(Image.fromarray(A).resize((W // 2, H // 2), Image.BOX)).astype(np.float32)).save(out + f'/altura-{sys.argv[-1]}.webp', quality=84, method=4); im(q).resize((W // 4, H // 4), Image.BOX).save(out + f'/suelo-{sys.argv[-1]}.webp', quality=86, method=4); im(q[::4, ::4]).save(sys.argv[3] + f'/x-{sys.argv[-1]}.png'); sys.exit()
if TE:   # costura: los primeros metros repiten, en espejo, el borde de la calle principal
    s2 = np.asarray(Image.open(out + '/suelo2.webp').convert('RGB'))[::-1]; j = int((Y0 - 184) / (2 * e)); m2 = np.repeat(np.repeat(s2[j:j + H // 2, -80:][:, ::-1], 2, 0), 2, 1).astype(np.float32); t = np.clip((np.arange(160) * e - 2) / 5, 0, 1)[None, :, None]; M[:, :160] = m2 * (1 - t) + M[:, :160] * t
    Image.fromarray(A[::-1]).save(out + '/altura3.webp', quality=86, method=4); Image.fromarray(M[::-1]).resize((W // 2, H // 2), Image.BOX).save(out + '/suelo3.webp', quality=86, method=4); Image.fromarray(M[::4, ::4][::-1]).save(sys.argv[3] + '/t1.png'); Image.fromarray(A[::4, ::4][::-1]).save(sys.argv[3] + '/t2.png'); sys.exit()
# costura: el camino acaba siendo la calle
a1 = np.asarray(Image.open(out + '/altura.webp').convert('L'))[::-1].astype(np.float32).copy(); s1 = np.asarray(Image.open(out + '/suelo.webp').convert('RGB'))[::-1].astype(np.float32).copy(); w1 = a1.shape[1]; t = np.clip((np.arange(c) + .5) / (c - 20), 0, 1)[:, None]; t = t * t * (3 - 2 * t)
a1[-c:] = a1[-c:] * (1 - t) + A[:c, :w1] * t; m2 = np.asarray(Image.fromarray(M[:c, :w1]).resize((w1 // 2, c // 2), Image.BOX)).astype(np.float32); t2 = t[::2, :, None]; s1[-c // 2:] = s1[-c // 2:] * (1 - t2) + m2 * t2
f = lambda a: (a + .5).astype('u1')[::-1]
Image.fromarray(f(a1)).save(out + '/altura.webp', quality=92, method=4); Image.fromarray(f(s1)).save(out + '/suelo.webp', quality=90, method=5)
Image.fromarray(A[c:][::-1]).save(out + '/altura2.webp', quality=86, method=4); Image.fromarray(M[c:][::-1]).resize((W // 2, (H - c) // 2), Image.BOX).save(out + '/suelo2.webp', quality=86, method=4)
if len(sys.argv) > 3: q = Image.fromarray(M[::4, ::4][::-1]); q.save(sys.argv[3] + '/c1.png'); Image.fromarray(A[::4, ::4][::-1]).save(sys.argv[3] + '/c2.png')
