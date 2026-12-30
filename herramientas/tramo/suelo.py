"""Pinta el relieve fino del tramo: roderas, huellas de casco, surcos, terrones, hierba y barro.
Uso: suelo.py plano.bin carpeta_salida.   altura.webp: gris, de -6 a +14 cm.   suelo.webp: rojo barro, verde hierba, azul empedrado (alto) o tierra labrada (medio)."""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter as gf, map_coordinates
R = np.random.default_rng(1812); e = .05; W0, H0 = 320, 784; K = 5; W, H = W0 * K, H0 * K
p = np.fromfile(sys.argv[1], np.float32).reshape(H0, W0, 9)
sube = lambda a: zoom(a, K, order=1, grid_mode=True, mode='nearest')
def ruido(m, oct=4, sem=0):
    "ruido suave de longitud m metros, -1..1"
    o = np.zeros((H, W), np.float32); g = np.random.default_rng(sem); a = 1.; t = 0
    for k in range(oct):
        c = max(1.2, m / e / 2 ** k); n = g.standard_normal((int(H / c) + 4, int(W / c) + 4)).astype(np.float32)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); o += a * map_coordinates(n, [yy / c + 1, xx / c + 1], order=2 if c > 6 else 1); t += a; a *= .55
    return o / t
cub = p[..., 0]; sue = p[..., 1]; dc, sc, ds, ss = [p[..., k] for k in (3, 4, 5, 6)]
# las distancias con signo saltan en el eje: se suben por separado
def subeD(d): return np.where(sube(np.where(np.abs(d) < 90, d, 60 * np.sign(d))) == 0, 0, sube(np.clip(d, -60, 60)))
dc, ds = subeD(dc), subeD(ds); sc, ss = sube(sc), sube(ss)
_y, _x = np.mgrid[0:H, 0:W].astype(np.float32); _wx, _wy = [1.5 * ruido(5, 3, s) + .5 * ruido(1.2, 2, s + 1) for s in (81, 83)]   # el mosaico va en cuadros de 2 m: se deforman los bordes
_cy, _cx = (_y + _wy / e) / K - .5, (_x + _wx / e) / K - .5
_d = np.stack([_wx, -_wx * 0 + _wy, np.zeros_like(_wx)], 2)[::-1]; Image.fromarray((np.clip(_d / 6 + .5, 0, 1) * 255 + .5).astype('u1')).resize((W // 8, H // 8), Image.BOX).save(sys.argv[2] + '/desvio.webp', quality=92, method=5)   # el mismo desvío lo usa la hierba
es = lambda v: (lambda q: q * q * (3 - 2 * q))(np.clip((map_coordinates(gf(np.isin(cub, v).astype(np.float32), 2.2), [_cy, _cx], order=1, mode='nearest') - .5) * 5 + .5, 0, 1))
trigo, garb, barb, linde, prado, era, vereda = es([1, 2]), es([3]), es([5]), es([6]), es([8]), es([10]), es([7])
calle = gf(np.repeat(np.repeat((sue >= 2).astype(np.float32), K, 0), K, 1), 6)
h = np.zeros((H, W), np.float32); hierba = np.zeros_like(h); barro = np.zeros_like(h); piedra = np.zeros_like(h)
n1, n2, n3, n4 = ruido(6, 3, 1), ruido(1.3, 4, 2), ruido(.35, 3, 3), ruido(14, 3, 4)
# borde del camino, comido por la hierba: ni recto ni igual a los dos lados
borde = 2.15 + .55 * ruido(5, 3, 5) + .3 * n2
via = np.clip((borde - np.abs(dc)) / .7, 0, 1) * (1 - calle); via = via * via * (3 - 2 * via)
h += .012 * n1 + .010 * n2 + .004 * n3
# roderas: dos principales y pasadas sueltas que se cruzan
terron = ruido(.16, 2, 7)
def rodera(c, d, amp, ancho, cres):
    global h, barro
    x = d - c; q = np.exp(-(x / ancho) ** 2); b = np.exp(-((np.abs(x) - ancho * 1.75) / (ancho * .75)) ** 2); h += -amp * q + cres * b * (1 + 1.3 * terron); return q
al = np.arange(H) * e
def vaiven(m, s, a): g = np.random.default_rng(s); return a * gf(g.standard_normal(H).astype(np.float32), m / e) * np.sqrt(m / e) * 1.9
tot = np.zeros_like(h)
for k, (o, a, am) in enumerate([(0, .15, .056), (.10, .14, .026), (-.35, .30, .009), (.75, .28, .007), (-1.05, .3, .005)]):
    w = vaiven(9, 20 + k, a)[:, None] + vaiven(2.6, 40 + k, .045)[:, None]; viva = np.clip(.62 + 1.5 * ruido(9, 2, 60 + k) + .7 * ruido(2, 2, 160 + k), 0, 1.25) if k else np.clip(.86 + .75 * ruido(6, 2, 60) + .55 * ruido(1.6, 3, 160), .06, 1.3)
    for l in (-.76, .76): tot = np.maximum(tot, rodera(o + l + w, dc + .035 * n3 + .03 * n2, am * viva * via, (.05 + .025 * (k == 0)) * np.clip(1 + .9 * n1 + .5 * n2, .55, 1.7), am * .42 * viva * via * np.clip(.8 + 1.6 * n3 + n2, 0, 2)) * (1 if k < 2 else .5) * via)
# por la calle, las roderas siguen entre las piedras
wc = vaiven(8, 91, .12)[:, None]; vc = calle * np.clip((2.6 - np.abs(ds)) / .6, 0, 1)
for l in (-.76, .76): tot = np.maximum(tot, rodera(l + wc, ds, .022 * vc, .07, .006 * vc) * vc)
# el labio de la rodera se rompe en terrones y el fondo guarda polvo
te2 = ruido(.13, 2, 170); cerca_ = np.clip(tot * 2.2, 0, 1) * np.clip(1.15 - tot, 0, 1); h += cerca_ * (.020 * np.clip(te2 - .12, 0, 1) - .012 * np.clip(-te2 - .2, 0, 1)); h += via * .010 * np.clip(ruido(.2, 2, 171) - .45, 0, 1)
lomo = np.exp(-(dc / .42) ** 2) * via; h += .026 * lomo * (1 + .6 * n2); h += .035 * np.clip((np.abs(dc) - 1.5) / 1.2, 0, 1) * (1 - calle) * np.exp(-np.clip(np.abs(dc) - 2.7, 0, 9) / 1.6)
# huellas: herradura de unos 11 cm, hundida por delante
yy, xx = np.mgrid[-4:5, -4:5] * e
def huella(cx, cy, a, f, gr=1.):
    i, j = int(cx / e), int(cy / e)
    if not (5 < i < W - 5 and 5 < j < H - 5): return
    fx, fy = cx - i * e, cy - j * e; u = ((xx - fx) * np.cos(a) + (yy - fy) * np.sin(a)) / gr; v = (-(xx - fx) * np.sin(a) + (yy - fy) * np.cos(a)) / gr; r = np.hypot(u, v * 1.1)
    h[j - 4:j + 5, i - 4:i + 5] += f * (-np.exp(-(r / .052) ** 4) * (1 + u * 5) + .45 * np.exp(-((r - .085) / .025) ** 2))
eje = np.array([np.argmin(np.abs(dc[j])) if np.abs(dc[j]).min() < .1 else -1 for j in range(H)]); ej2 = np.array([np.argmin(np.abs(ds[j])) if np.abs(ds[j]).min() < .1 else -1 for j in range(H)])
for _ in range(9000):
    j = R.integers(10, H - 10); c = eje[j] if eje[j] >= 0 else ej2[j]
    if c < 0: continue
    huella(c * e + R.normal(0, .3) + (R.random() < .25) * R.normal(0, 1.1), j * e, np.pi / 2 * (1 if R.random() < .6 else -1) + R.normal(0, .25), R.uniform(.006, .019))
for _ in range(14000):   # ovejas en el prado, la era y las orillas
    x, y = R.uniform(1, 79), R.uniform(1, 195); k = int(y / e), int(x / e)
    if era[k] + prado[k] + linde[k] * .4 > R.random() and via[k] < .3: huella(x, y, R.uniform(0, 6.28), R.uniform(.004, .01), .55)
# tierra labrada
X = np.arange(W)[None] * e; Y = np.arange(H)[:, None] * e
su = lambda paso, amp, s: amp * np.sin((X + .10 * ruido(4, 2, s)) * 2 * np.pi / paso)
h += barb * (su(.62, .045, 71) + .03 * n3 + .02 * n2) + garb * (su(.7, .035, 72) + .014 * n3) + trigo * (.012 * n3 + .01 * n2)
labr = np.clip(barb + garb * .9 + trigo * .8, 0, 1)
# hierba: lindes, prado, lomo central y manchas
hierba = np.clip(linde * (1.05 + .5 * n2 + .4 * n1) + prado * (.8 + .5 * n2 + .4 * n1) + era * np.clip(.12 + .5 * n1 + .35 * n2, 0, .7) + vereda * (.4 + .5 * n2), 0, 1) * (1 - via)
hierba = np.maximum(hierba, via * (1 - tot) * np.clip(1.25 * np.exp(-(dc / .3) ** 2) * (n1 * 1.3 + n2 * .7 + .12), 0, 1))
hierba = np.maximum(hierba, via * np.clip((np.abs(dc) - 1.35) * 1.3, 0, 1) * np.clip(.35 + n2 * 1.1 + n1 * .5, 0, 1)) * (1 - tot * .95)
hierba = np.maximum(hierba, calle * np.clip((np.abs(ds) - 2.2) * .5, 0, 1) * np.clip(n2 * 1.4 + n1 * .8 - .25, 0, .8))
# barro: donde se hunde el camino y queda sombra de humedad
barro = np.clip((n4 * 1.15 + n1 * .5 - .22) * 1.6, 0, 1) * np.maximum(via, calle * .3) * np.clip(.35 + tot * 1.1 - 14 * (h - .012), 0, 1); barro = np.maximum(barro, .35 * tot * np.clip(n1 + .5, 0, 1))
# empedrado roto de la calle: rodales, más entero hacia dentro
emp = calle * np.clip((n4 * .9 + n1 * .8 + .18 + np.clip(ss / 60, 0, .25)) * 2.6, 0, 1) * np.clip((n2 * 1.1 + n1 * .5 + .42 + .5 * n3) * 3, 0, 1) * np.clip((4.2 + n1 * 1.6 + n2 - np.abs(ds)) / 1.2, 0, 1)
h += emp * (.022 * n1 + .016 * n2) + emp * .012 - .006 * calle; h = gf(h, .38)
az = np.where(emp > .02, .5 + .5 * emp, .45 * labr)
borde0 = np.minimum.reduce([X * np.ones_like(h), 80 - X * np.ones_like(h), Y * np.ones_like(h), 196 - Y * np.ones_like(h)]); h *= np.clip(borde0 / 2.5, 0, 1)
print('altura cm', np.percentile(h * 100, [0, 1, 50, 99, 100]).round(1), 'hierba', hierba.mean().round(3), 'barro', barro.mean().round(3), 'empedrado', emp.mean().round(3))
g = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('u1')[::-1]
Image.fromarray(g((h + .06) / .2)).save(sys.argv[2] + '/altura.webp', quality=90, method=4)
m = np.stack([g(gf(barro, 1)), g(hierba), g(az)], 2); Image.fromarray(m).resize((W // 2, H // 2), Image.BOX).save(sys.argv[2] + '/suelo.webp', quality=88, method=5)
Image.fromarray(m).crop((500, 1100, 1300, 1900)).save('/tmp/claude-1000/s/314907424032/scratchpad/s1.png'); Image.fromarray(g((h + .06) / .2)).crop((500, 1100, 1300, 1900)).save('/tmp/claude-1000/s/314907424032/scratchpad/s2.png')
