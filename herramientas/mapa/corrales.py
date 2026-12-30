"""Cierra los huecos entre las tapias y las casas junto a los corrales con ganado: se colaban las ovejas.  corrales.py [--solo-mirar]
Añade a publico/mapa/villa.json tramos cortos ('remates'), que se dibujan y cortan el paso como las demás tapias. Hay que pasarlo después de villa.py."""
import json, sys, math
from pathlib import Path
from collections import deque
import numpy as np
R = Path(__file__).resolve().parents[2]; F = R/'publico/mapa/villa.json'; v = json.loads(F.read_text()); C = json.loads((R/'datos/corrales.json').read_text())['corrales']
v['tapias'] = v['tapias'][:len(v['tapias'])-v.get('remates', 0)]
def segs(l, cierra): return [(p[i-1], p[i]) for p in l for i in range(0 if cierra else 1, len(p))]
def cerca(p, a, b): dx, dy = b[0]-a[0], b[1]-a[1]; q = dx*dx+dy*dy or 1e-9; t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/q)); return (a[0]+dx*t, a[1]+dy*t)
def salida(c, S, r=.215, G=.12, L=60):
    """Camino más corto, a la anchura de una oveja, desde el centro hasta fuera del portillo; None si está cerrado."""
    cx, cy = c['centro']; N = int(2*L/G); lib = np.ones((N, N), bool); X = cx-L+(np.arange(N)+.5)*G; Y = cy-L+(np.arange(N)+.5)*G
    for a, b in S:
        if max(a[0], b[0]) < cx-L-1 or min(a[0], b[0]) > cx+L+1 or max(a[1], b[1]) < cy-L-1 or min(a[1], b[1]) > cy+L+1: continue
        i0, i1 = (np.clip([(min(a[0], b[0])-r-cx+L)/G-1, (max(a[0], b[0])+r-cx+L)/G+1], 0, N)).astype(int); j0, j1 = (np.clip([(min(a[1], b[1])-r-cy+L)/G-1, (max(a[1], b[1])+r-cy+L)/G+1], 0, N)).astype(int)
        gx, gy = np.meshgrid(X[i0:i1], Y[j0:j1], indexing='ij'); dx, dy = b[0]-a[0], b[1]-a[1]; q = dx*dx+dy*dy or 1e-9; t = np.clip(((gx-a[0])*dx+(gy-a[1])*dy)/q, 0, 1); lib[i0:i1, j0:j1] &= np.hypot(gx-a[0]-dx*t, gy-a[1]-dy*t) > r
    s = (N//2, N//2); f = c['fuera']; dx, dy = f[0]-c['portillo'][0], f[1]-c['portillo'][1]; l = math.hypot(dx, dy); g = (int((f[0]+dx/l*.4-cx+L)/G), int((f[1]+dy/l*.4-cy+L)/G)); de = {s: None}; Q = deque([s])
    while Q:
        u = Q.popleft()
        if abs(u[0]-g[0])+abs(u[1]-g[1]) < 4: 
            o = []
            while u: o.append((X[u[0]], Y[u[1]])); u = de[u]
            return o
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            w = (u[0]+d[0], u[1]+d[1])
            if 0 <= w[0] < N and 0 <= w[1] < N and lib[w] and w not in de: de[w] = u; Q.append(w)
    return None
ejes = segs([c['puntos'] for c in v['calles']], False)
def calle(a, b): return min(math.dist(p, cerca(p, *e)) for p in [((a[0]+b[0])/2, (a[1]+b[1])/2)] for e in ejes)
casas = segs([c['p'] for c in v['casas']], True); nuevos = []
for c in C:
    primero = None
    for vuelta in range(14):
        S = [s for s in casas+segs(v['tapias']+nuevos, False) if math.dist(cerca(c['centro'], *s), c['centro']) < 64]; o = salida(c, S)
        if primero is None: primero = o is not None
        if o is None: break
        # el paso más estrecho del camino: ahí falta un trozo de tapia
        m = None
        for p in o[::3]:
            q = sorted(((math.dist(p, k), k, (a, b)) for a, b in S for k in [cerca(p, a, b)]), key=lambda z: z[0])[:14]
            for z in q[1:]:
                a, b = q[0][1], z[1]; an = math.dist(a, b); u = (a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1])
                if u < -.6*q[0][0]*z[0] and an > .3 and (m is None or an < m[0]) and calle(a, b) > 1.4: m = (an, a, b, p)
        if m is None or m[0] > 4.2: print(c['id'], 'sigue abierto; paso más estrecho', m and round(m[0], 2), m and [round(x, 1) for x in m[3]]); break
        e = [(m[2][0]-m[1][0])/m[0]*.1, (m[2][1]-m[1][1])/m[0]*.1]; nuevos.append([[round(m[1][0]-e[0], 2), round(m[1][1]-e[1], 2)], [round(m[2][0]+e[0], 2), round(m[2][1]+e[1], 2)]])
    print(c['id'], 'abierto' if primero else 'cerrado', '->', 'cerrado' if o is None else 'ABIERTO', vuelta, 'remates')
for n in nuevos:
    p = ((n[0][0]+n[1][0])/2, (n[0][1]+n[1][1])/2); d = min(math.dist(p, cerca(p, a, b)) for a, b in ejes)
    if d < 2: print('OJO: a', round(d, 1), 'm del eje de una calle', p)
print(len(nuevos), [round(math.dist(*n), 1) for n in nuevos])
if '--solo-mirar' not in sys.argv: v['tapias'] += nuevos; v['remates'] = len(nuevos); F.write_text(json.dumps(v, ensure_ascii=False, separators=(',', ':')))
