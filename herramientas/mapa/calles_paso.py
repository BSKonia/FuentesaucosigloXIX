"""Traza las calles de datos/calles_paso.json por el centro del hueco entre manzanas y las pone en datos/calles.json ("auto": true).
Uso: python calles_paso.py <foto 1956 del casco, x 400-1000, y 100-700> [plano.jpg]    Después, ejecutar villa.py."""
import json, sys, heapq, math
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from shapely.geometry import LineString
R = Path(__file__).resolve().parents[2]; foto = Image.open(sys.argv[1]).convert('L'); luz = np.asarray(foto).astype(float)
cfg = json.loads((R/'datos/calles.json').read_text()); V = json.loads((R/'publico/mapa/villa.json').read_text()); pasos = json.loads((R/'datos/calles_paso.json').read_text())['calles']
X0, Y0, P, N = 380, 60, .5, 1400; im = Image.new('L', (N, N), 0); d = ImageDraw.Draw(im); px = lambda q: [((x-X0)/P, (y-Y0)/P) for x, y in q]
for h in V['casas']: d.polygon(px(h['p']), fill=1)
for t in V['tapias']: d.line(px(t), fill=1, width=2)
dist = distance_transform_edt(np.asarray(im) == 0)*P; coste = np.where(dist < .7, 4000, 1 + 14/np.maximum(dist, .7)**1.7*(dist < 6))
def cerca(p):
    x, y = int((p[0]-X0)/P), int((p[1]-Y0)/P); r = 10; v = dist[y-r:y+r+1, x-r:x+r+1]; q = np.where(v < .8, -99, np.minimum(v, 3)) - np.hypot(*np.mgrid[-r:r+1, -r:r+1])*P*.5; j, i = np.unravel_index(q.argmax(), q.shape); return x+i-r, y+j-r
def ruta(a, b):
    c = {a: 0}; de = {}; m = [(0, a)]; lim = 60
    x0, x1, y0, y1 = min(a[0], b[0])-lim, max(a[0], b[0])+lim, min(a[1], b[1])-lim, max(a[1], b[1])+lim
    while m:
        k, u = heapq.heappop(m)
        if u == b: break
        if k > c[u]: continue
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                w = (u[0]+i, u[1]+j)
                if (i or j) and x0 <= w[0] <= x1 and y0 <= w[1] <= y1:
                    n = k + coste[w[1], w[0]]*math.hypot(i, j)
                    if n < c.get(w, 1e18): c[w] = n; de[w] = u; heapq.heappush(m, (n, w))
    r = [b]
    while r[-1] != a: r.append(de[r[-1]])
    return r[::-1]
sal = [c for c in cfg['calles'] if not c.get('auto')]
for i, nom, q in pasos:
    n = [cerca(p) for p in q]; r = [n[0]]
    for a, b in zip(n, n[1:]): r += ruta(a, b)[1:]
    s = np.array([(X0+x*P+P/2, Y0+y*P+P/2) for x, y in r])
    for _ in range(30): s[1:-1] = (s[:-2]+s[1:-1]*2+s[2:])/4
    an = [2*dist[y, x] for x, y in r]; k = [luz[max(0, int((700-y)/.3)-4):int((700-y)/.3)+5, max(0, int((x-400)/.3)-4):int((x-400)/.3)+5] for x, y in s if 402 < x < 998 and 102 < y < 698]; m = float(np.mean([v.max() > 170 for v in k])) if k else 0
    c = {'id': i, 'nombre': nom, 'clase': 'VER' if m > .8 else 'INV', 'nombre_clase': 'VER', 'nota': f'Por el hueco entre manzanas de hoy; en la foto de 1956 se ve abierta en el {m*100:.0f} %', 'auto': True, 'libre': True, 'ancho': round(float(min(9, np.median(an))), 1), 'puntos': [[round(x, 1), round(y, 1)] for x, y in LineString(s).simplify(.25).coords]}
    sal.append(c); print(f"{nom:26s} {c['clase']} {m*100:4.0f}%  mín {min(an):4.1f}  medio {np.median(an):4.1f}")
cfg['calles'] = sal
(R/'datos/calles.json').write_text('{\n' + ',\n'.join(f' {json.dumps(k)}: ' + ('[\n' + ',\n'.join('  ' + json.dumps(c, ensure_ascii=False) for c in v) + '\n ]' if k in ('calles', 'singulares', 'barro') else json.dumps(v, ensure_ascii=False)) for k, v in cfg.items()) + '\n}\n')
if len(sys.argv) > 2:
    f = foto.convert('RGB'); D = ImageDraw.Draw(f); Q = lambda q: [((x-400)/.3, (700-y)/.3) for x, y in q]
    for h in V['casas']: D.line(Q(h['p']+h['p'][:1]), fill=(0, 200, 255))
    for c in sal: D.line(Q(c['puntos']), fill=(255, 60, 0) if c.get('auto') else (255, 220, 0), width=5)
    f.save(sys.argv[2], quality=88)
