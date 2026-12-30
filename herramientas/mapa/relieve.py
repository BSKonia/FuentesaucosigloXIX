"""Rejilla de suelo -> publico/mapa/*.bin (int16, decímetros o centímetros).
Uso: python relieve.py <suelo.npz> <lejos.tif>"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, minimum_filter
RAIZ = Path(__file__).resolve().parents[2]; OUT = RAIZ / 'publico/mapa'
z = np.load(sys.argv[1]); s, n = z['s'], z['n'].astype(float)
# huecos (casas): se rellenan con la media ponderada cada vez más ancha
h = np.where(n > 0, s / np.maximum(n, 1), 0.0); w = (n > 0).astype(float); r = h * w; hueco = w == 0
sal = h.copy(); falta = hueco.copy()
for k in (2, 5, 12, 30):
    a, b = G(r, k), G(w, k); ok = falta & (b > .08); sal[ok] = a[ok] / b[ok]; falta &= ~ok
sal[falta] = np.median(h[w > 0])
print('rellenas', round(100 * hueco.mean(), 1), '%; sin dato', int(falta.sum()))
N = 4000
# el pueblo y el campo de 1812 no tenían cunetas ni terraplenes de carretera
fino = G(sal, 1.2); liso = G(sal, 9)
dif = np.clip(np.abs(fino - liso) / .8, 0, 1); suelo = liso + (fino - liso) * (.35 + .3 * dif)
# fuera terraplenes modernos (la circunvalación): lomos de menos de 60 m, salvo en el casco
from scipy.ndimage import grey_opening
q = suelo[::4, ::4]; ab = G(grey_opening(q, size=(16, 16)), 3)
ab = np.minimum(map_coordinates(ab, np.mgrid[0:N, 0:N] / 4., order=1, mode='nearest'), suelo)
e = np.clip((suelo - ab - .35) / .8, 0, 1); e = G(e * e * (3 - 2 * e), 3)
my, mx = np.mgrid[0:N, 0:N]; pueblo = np.clip(1.6 - np.hypot((mx - 1690) / 330, (my - 2430) / 330), 0, .6) / .6
e *= 1 - pueblo
# ... y solo junto a las carreteras modernas, trazadas a mano (metros locales)
from PIL import ImageDraw
im = Image.new('L', (N // 4, N // 4), 0); dr = ImageDraw.Draw(im)
for via in json.loads((RAIZ / 'herramientas/mapa/carreteras_modernas.json').read_text())['vias']:
    dr.line([((x + 1000) / 4, (y + 2000) / 4) for x, y in via], fill=255, width=32, joint='curve')
franja = np.clip(G(np.array(im) / 255., 4) * 1.6, 0, 1)
e *= map_coordinates(franja, np.mgrid[0:N, 0:N] / 4., order=1, mode='nearest')
suelo = suelo * (1 - e) + ab * e
print('terraplenes: rebajado hasta %.1f m en el %.1f %% de la zona' % ((e * (fino - ab)).max(), 100 * (e > .5).mean()))
# relieve lejano, 200 m, 72 x 72 km
L = np.array(Image.open(sys.argv[2])).astype(float); L[L < 0] = 600; lx0, ly1, cel = 255000, 4603000, 200
def lejos(x, y): return map_coordinates(L, [(ly1 - y) / cel - .5, (x - lx0) / cel - .5], order=1, mode='nearest')
X0, Y0 = 289000, 4565000
yy, xx = np.mgrid[0:N + 1:4, 0:N + 1:4]
g4 = G(suelo, 1.5)[np.minimum(yy, N - 1), np.minimum(xx, N - 1)]
borde = np.minimum.reduce([yy, xx, N - yy, N - xx]) / 300; t = np.clip(borde, 0, 1); t = t * t * (3 - 2 * t)
g4 = g4 * t + lejos(X0 + xx, Y0 + yy) * (1 - t)
BASE = 700
i16 = lambda a, e: np.round((a - BASE) * e).clip(-32768, 32767).astype('<i2')
i16(g4, 100).tofile(OUT / 'zona4.bin')
fx, fy, fw, fh = 290200, 4565950, 900, 1850
i16(suelo[fy - Y0:fy - Y0 + fh, fx - X0:fx - X0 + fw], 100).tofile(OUT / 'fino1.bin')
i16(L[::-1], 10).tofile(OUT / 'lejos200.bin')
O = 290000, 4567000
json.dump({'base': BASE, 'atribucion': 'LiDAR PNOA, vuelo 2025; MDT200. CC BY 4.0 scne.es',
  'zona': {'archivo': 'zona4.bin', 'x': X0 - O[0], 'y': Y0 - O[1], 'paso': 4, 'nx': 1001, 'ny': 1001, 'escala': 100},
  'fino': {'archivo': 'fino1.bin', 'x': fx - O[0] + .5, 'y': fy - O[1] + .5, 'paso': 1, 'nx': fw, 'ny': fh, 'escala': 100},
  'lejos': {'archivo': 'lejos200.bin', 'x': lx0 - O[0] + 100, 'y': ly1 - 72000 - O[1] + 100, 'paso': 200, 'nx': 360, 'ny': 360, 'escala': 10}},
  open(OUT / 'relieve.json', 'w'), ensure_ascii=False)
# contraste con el modelo de 5 m del IGN
if len(sys.argv) > 3:
    m = np.array(Image.open(sys.argv[3])).astype(float)[::-1]  # 289000.., 4565500..
    q = suelo[500 + 2:4000:5, 2:4000:5]; e = q[:700, :800] - m[:q.shape[0], :800]
    print('contra MDT05: media %.2f m, desviación %.2f m, máximo %.1f' % (e.mean(), e.std(), np.abs(e).max()))
print('altura', suelo.min().round(1), suelo.max().round(1), 'lejos', L.min(), L.max())
