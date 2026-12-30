"""Capas de los muros, la madera y la teja de las casas finas: PNG de color y de normal (x, y) + altura, listas para KTX2.
Uso: fachadas.py carpeta_2k salida lado. Materiales de Poly Haven (CC0); el adobe y el tapial se componen aquí con ellos."""
import sys, numpy as np, glob, json
from PIL import Image
src, out, L = sys.argv[1], sys.argv[2], int(sys.argv[3]); rg = np.random.default_rng(7)
ab = lambda n, s, l=L: np.asarray(Image.open(glob.glob(f'{src}/{n}_{s}.*')[0]).convert('RGB').resize((l, l), 1)).astype(np.float32) / 255
def alt(n): h = ab(n, 'h')[..., 0]; a, b = np.percentile(h, [1, 99]); return np.clip((h - a) / (b - a), 0, 1)
def ruido(c, s, asp=1):   # ruido que casa por los bordes
    r = np.random.default_rng(s).normal(size=(L, L)); fx, fy = np.meshgrid(np.fft.fftfreq(L) * L, np.fft.fftfreq(L) * L); f = np.fft.fft2(r) * np.exp(-((fx * asp) ** 2 + fy ** 2) / (2 * c * c)); q = np.real(np.fft.ifft2(f)); return q / q.std()
def normal(h, k): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.sqrt(dx * dx + dy * dy + 1); return np.stack([-dx / n, dy / n], -1) * .5 + .5
capas = []
def pon(nombre, m, c, n, h): capas.append(dict(nombre=nombre, metros=m, media=[round(float(v), 4) for v in (c ** 2.2).reshape(-1, 3).mean(0)])); k = len(capas) - 1; Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{k}c.png'); Image.fromarray((np.clip(np.dstack([n, h]), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{k}n.png')
g = lambda c: c.mean(-1, keepdims=True)
# 0 cal: lechada sobre enlucido, con brochazos, cuarteo fino y roña
c = ab('white_plaster_rough_01', 'd'); h = alt('white_plaster_rough_01') * .55 + .25 + .05 * ruido(26, 1, .35) + .05 * ruido(7, 2); l = g(c); l = l / l.mean(); base = np.array([.86, .83, .755]); c0 = base * (l ** .55) * (1 + .03 * ruido(5, 3)[..., None]) ; pon('cal', 2.4, c0, normal(h, 5) * .6 + ab('white_plaster_rough_01', 'n')[..., :2] * .4, h)
# 1 barro con paja: enlucido de arcilla
def paja(n, s):
    q = np.zeros((L, L), np.float32); r = np.random.default_rng(s)
    for _ in range(n): x, y, a, w = r.random() * L, r.random() * L, r.normal(0, .9), r.uniform(.006, .02) * L; t = np.linspace(0, 1, int(w) + 2); q[(y + np.sin(a) * w * t).astype(int) % L, (x + np.cos(a) * w * t).astype(int) % L] = r.uniform(.5, 1)
    return q
p = paja(5200, 4); h = alt('clay_plaster') * .4 + .3 + .06 * ruido(12, 5) + .035 * ruido(60, 6) + p * .12; gri = np.clip(ruido(9, 7) * .5 + ruido(30, 8) * .3 - .9, 0, 1); c = np.array([.735, .645, .52]) * (1 + .028 * ruido(4, 9) + .03 * ruido(80, 10))[..., None] + p[..., None] * np.array([.16, .14, .08]); pon('barro', 2, c, normal(h, 5), h)
# 2 tapial: tongadas de un palmo, guijarros y lavado de lluvia
y = np.arange(L)[:, None] / L; on = (y * 13 + .10 * ruido(4, 11)) % 1; ton = np.exp(-(np.minimum(on, 1 - on) / .07) ** 2); e = ab('excavated_soil_wall', 'd'); de = ab('dry_ground_rocks', 'd'); he = alt('dry_ground_rocks'); l = g(e) / g(e).mean(); gu = np.clip(he * 1.6 - .75, 0, 1); h = .5 + .1 * ruido(10, 12) + .06 * ruido(45, 13) - .22 * ton * (.5 + .5 * (ruido(6, 14) > -.4)) + .3 * gu; c = np.array([.72, .61, .47]) * (l ** .5) * (1 + .05 * ruido(3, 15, .25) - .16 * ton)[..., None]; c = c * (1 - gu[..., None] * .7) + de * 1.15 * gu[..., None] * .7; pon('tapial', 2, c, normal(h, 6), h)
# 3 adobe: hiladas a soga y tizón con llagas de barro comidas
F, h, c = 18, np.zeros((L, L)), np.zeros((L, L, 3)); yy, xx = np.mgrid[0:L, 0:L] / L; yy = yy + .004 * ruido(6, 16); xx = xx + .003 * ruido(7, 17); f = np.floor(yy * F).astype(int) % F; v = (yy * F) % 1; tot = np.zeros((L, L)); ton = np.zeros((L, L)); du = np.zeros((L, L)); inc = np.zeros((L, L))
for k in range(F):
    m = f == k; n = 6 if k % 2 else 10; an = rg.uniform(.85, 1.15, n); co = np.concatenate([[0], np.cumsum(an / an.sum())]); u = (xx[m] + rg.random()) % 1; i = np.clip(np.searchsorted(co, u, side='right') - 1, 0, n - 1); w = co[i + 1] - co[i]; du[m] = np.minimum(u - co[i], co[i + 1] - u) * 2.0; ton[m] = rg.normal(0, 1, n)[i]; tot[m] = rg.uniform(0, 1, n)[i]; inc[m] = rg.normal(0, 1, n)[i] * ((u - co[i]) / w - .5)
dv = np.minimum(v, 1 - v) * 2.0 / F; di = np.minimum(du, dv); tier = np.clip((di - .004 - .003 * ruido(14, 18)) / .011, 0, 1); borra = np.clip(.75 + .75 * ruido(5, 37), .12, 1); tier = 1 - (1 - tier) * borra; p = paja(3800, 19); h = .22 + tier * (.42 + .16 * tot + .1 * inc) + .06 * ruido(16, 20) + .04 * ruido(60, 21) + p * .06; lad = np.array([.705, .59, .455]) * (1 + .10 * ton + .05 * ruido(8, 22))[..., None]; lla = np.array([.70, .60, .47]) * (1 + .05 * ruido(9, 23))[..., None]; c = lad * tier[..., None] + lla * (1 - tier[..., None]) + p[..., None] * .07; pon('adobe', 2, c, normal(h, 3.4), h)
# 4 mampostería de la zona: arenisca dorada y barro en las juntas
c = ab('rustic_stone_wall', 'd'); l = g(c); h = alt('rustic_stone_wall'); cr = c - l; pon('piedra', 2.6, (np.array([.735, .69, .61]) * (l / l.mean()) ** 1.1 + cr * .3), ab('rustic_stone_wall', 'n')[..., :2], h)
# 5 madera vieja  6 teja (barro cocido con líquenes)
c = ab('rough_wood', 'd'); l = g(c); pon('madera', 1.6, l * np.array([1.16, 1.0, .83]) * .98 + (c - l) * .5, ab('rough_wood', 'n')[..., :2], alt('rough_wood'))
li = np.clip(ruido(11, 24) * .6 + ruido(34, 25) * .5 - .75, 0, 1)[..., None]; h = .45 + .08 * ruido(40, 26) + .05 * ruido(11, 27) + .2 * li[..., 0]; c = np.array([.78, .60, .48]) * (1 + .07 * ruido(20, 28) + .08 * ruido(4, 29))[..., None]; c = c * (1 - li) + np.array([.66, .635, .52]) * li; pon('teja', .8, c, normal(h, 5), h)
# 7 cuero viejo  8 arpillera  9 esparto trenzado
c = ab('brown_leather', 'd'); l = g(c); pon('cuero', .6, np.array([.42, .30, .215]) * (l / l.mean()) ** 1.3, ab('brown_leather', 'n')[..., :2], alt('brown_leather'))
xx, yy = np.meshgrid(np.arange(L) / L, np.arange(L) / L); H = 96; wx, wy = xx + .0012 * ruido(20, 30), yy + .0012 * ruido(20, 31); hx, hy = np.abs(np.sin(np.pi * H * wx)), np.abs(np.sin(np.pi * H * wy)); par = (np.floor(wx * H) + np.floor(wy * H)) % 2; gr = .8 + .16 * ruido(40, 32, .06) * par + .16 * ruido(40, 33, 16) * (1 - par); h = np.where(par > 0, hx * (.55 + .45 * hy), hy * (.55 + .45 * hx)) * np.clip(gr, .3, 1.3); c = np.array([.75, .665, .52]) * (.66 + .42 * h + .05 * ruido(6, 34))[..., None]; pon('arpillera', .42, c, normal(h, 1.6), np.clip(h, 0, 1))
F = 16; u = (xx * F) % 1; k = np.floor(xx * F); z = (yy * 24 + np.abs(u - .5) * 2.2 * np.where(k % 2, 1, -1)) % 1; h = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1)) * (.45 + .55 * np.sin(np.pi * z) ** .6) + .05 * ruido(120, 35); c = np.array([.72, .62, .42]) * (.55 + .5 * h + .06 * ruido(30, 36))[..., None]; pon('esparto', .5, c, normal(h, 2.2), np.clip(h, 0, 1))
json.dump(capas, open(f'{out}/capas.json', 'w')); print(json.dumps(capas))
