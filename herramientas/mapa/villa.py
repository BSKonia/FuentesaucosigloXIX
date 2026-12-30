"""Construye publico/mapa/villa.json a partir del Catastro y de datos/calles.json.

Uso: python villa.py <carpeta con bu.json y el GML de parcelas> 
Coordenadas de salida: metros respecto a ORIGEN (x al este, y al norte), ETRS89 / UTM 30N.
"""
import json, sys, hashlib
import xml.etree.ElementTree as ET
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely import STRtree

RAIZ = Path(__file__).resolve().parents[2]
F = Path(sys.argv[1])
OX, OY = 290000, 4567000
cfg = json.loads((RAIZ / 'datos/calles.json').read_text())
edi = json.loads((RAIZ / 'datos/edificios.json').read_text())
casco = Polygon(cfg['perimetro_casco'])

def polis(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']

def al(s, a, b):  # azar repetible
    return a + (b - a) * int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xffffffff

# Edificios del casco
ed = []
for b in json.loads((F / 'bu.json').read_text()):
    p = Polygon([(x - OX, y - OY) for x, y in b['r'][0]]).buffer(0)
    for q in polis(p):
        if q.area > 12 and casco.contains(q.representative_point()): ed.append((q, b['y']))
# Parcelas: su contorno da las tapias
par = []
for e in ET.parse(F / 'cp/A.ES.SDGC.CP.49094.cadastralparcel.gml').getroot().iter():
    if e.tag.endswith('}posList'):
        v = list(map(float, e.text.split()))
        p = Polygon([(v[i] - OX, v[i + 1] - OY) for i in range(0, len(v), 2)]).buffer(0)
        if p.area < 6000 and casco.contains(p.representative_point()): par.append(p)

esp = {s['id']: s for s in cfg['singulares']}
for s in esp.values():
    c = Point(s['punto']); s['_i'] = min(range(len(ed)), key=lambda i: ed[i][0].distance(c) + (0 if ed[i][0].area > 150 else 99))
sing = {s['_i']: s for s in esp.values()}

for k in edi['casas']: ed.append((Polygon(k['p']).buffer(0), 0)); sing[len(ed) - 1] = {'alto': k['h'], 'id': k.get('id', '')}
conv = Polygon(edi['convento']['poligono'])
for i, (p, _) in enumerate(ed):
    if i not in sing and conv.contains(p.centroid): sing[i] = {'alto': edi['convento']['alto'] if p.area > 60 else 5.2, 'id': 'convento'}
for k in edi['marcas']:
    i = min((i for i in range(len(ed)) if ed[i][0].area > 30 and i not in sing), key=lambda i: ed[i][0].distance(Point(k['punto']))); sing[i] = k; print('marca', k['id'], k['punto'], 'a', round(ed[i][0].distance(Point(k['punto'])), 1), 'm,', round(ed[i][0].area), 'm2')
suelo_ed = unary_union([p for p, _ in ed])
manzanas = unary_union(par + [p for p, _ in ed]).buffer(0.4).buffer(-0.4)
calles = [(c, LineString(c['puntos'])) for c in cfg['calles']]

# Centra cada calle entre sus muros y mide el ancho libre
muros = manzanas.boundary
def centrar(l, libre):
    if libre: return l
    pts = [l.interpolate(d) for d in [i * l.length / max(2, int(l.length / 4)) for i in range(max(2, int(l.length / 4)) + 1)]]
    q = [(p.x, p.y) for p in pts]
    for _ in range(40):
        n = [q[0]]
        for i in range(1, len(q) - 1):
            x, y = q[i]; tx, ty = q[i+1][0]-q[i-1][0], q[i+1][1]-q[i-1][1]; m = (tx*tx+ty*ty)**.5 or 1; nx, ny = -ty/m, tx/m
            def rayo(s):
                r = LineString([(x, y), (x+nx*s*9, y+ny*s*9)]).intersection(manzanas)
                return 9 if r.is_empty else Point(x, y).distance(r)
            a, b = rayo(1), rayo(-1); d = max(-.4, min(.4, (a-b)/2 if a+b < 14 else 0))
            sx, sy = (q[i-1][0]+q[i+1][0])/2, (q[i-1][1]+q[i+1][1])/2
            n.append((x+nx*d+(sx-x)*.25, y+ny*d+(sy-y)*.25))
        n.append(q[-1]); q = n
    return LineString(q).simplify(.15)
sal_c = []
for c, l in calles:
    l = centrar(l, c.get('libre', False))
    an = [2 * l.interpolate(d).distance(manzanas) for d in range(1, max(2, int(l.length)), 1)]
    sal_c.append({**{k: v for k, v in c.items() if k not in ('puntos', *(['libre'] if c.get('auto') and c['id'] not in ('alameda', 'huertos') else []))}, 'puntos': [[round(x, 2), round(y, 2)] for x, y in l.coords],
                  'largo': round(l.length), 'ancho_min': round(min(an), 1), 'ancho_medio': round(sum(sorted(an)[len(an)//4:3*len(an)//4+1]) / max(1, len(sorted(an)[len(an)//4:3*len(an)//4+1])), 1)})
    print(f"{c['nombre']:28s} {l.length:5.0f} m  min {min(an):4.1f}  medio {sal_c[-1]['ancho_medio']}")

# Tapias: borde de manzana sin edificio
tap = muros.difference(suelo_ed.buffer(.7)).difference(unary_union([LineString(c['puntos']).buffer(1.3) for c in sal_c if c.get('auto') or c['id'].startswith('camino')]))   # ninguna tapia cierra una calle
tap = [t for t in (tap.geoms if hasattr(tap, 'geoms') else [tap]) if t.length > 1]
tap = [LineString([t.coords[0]] * 2) if any(t.distance(Point(q)) < .1 for q in edi.get('sin_tapia', {}).get('puntos', [])) else t for t in tap]   # se dejan vacías, sin quitarlas: mundo/villa.ts señala algunas por su número
def anillo(p, t=.12): 
    c = list(p.simplify(t).exterior.coords)[:-1]
    if not Polygon(c).exterior.is_ccw: c = c[::-1]
    return [[round(x, 2), round(y, 2)] for x, y in c]
casas = []
for i, (p, y) in enumerate(ed):
    k = f'{p.centroid.x:.0f},{p.centroid.y:.0f}'
    d = {'p': anillo(p), 'h': round(al(k, 3.0, 6.2) if p.area > 45 else al(k, 2.4, 3.4), 2)}
    if i in sing: d |= {'h': sing[i]['alto']} | ({'id': sing[i]['id']} if sing[i]['id'] else {})
    casas.append(d)
# Pozos: en ensanches, arrimados a un lado y repartidos por la villa
if not edi['pozos']['puntos']:
    casas_u = unary_union([p for p, _ in ed] + [t.buffer(.2) for t in tap]); pz = [Point(p) for p in [(650, 514), (783, 449), (597, 522), (556, 425)]]
    for c in sorted(sal_c, key=lambda c: -c['ancho_medio']):
        l = LineString(c['puntos'])
        if c['id'] in ('camino-salamanca', 'camino-fuente', 'ronda-sur', 'alameda', 'huertos', 'salida-arrabal', 'plaza-mayor'): continue
        for d in range(6, int(l.length) - 5, 4):
            a, b = l.interpolate(d), l.interpolate(d + 1); n = ((a.y - b.y), (b.x - a.x))
            for s in (1, -1):
                for e in (2.6, 3.2, 3.8, 4.4):
                    q = Point(a.x + n[0] * s * e, a.y + n[1] * s * e); m = q.distance(casas_u)
                    if 1.3 < m < 1.9 and all(LineString(k['puntos']).distance(q) > 2.4 for k in sal_c) and all(q.distance(o) > 48 for o in pz) and len(pz) < 18: pz.append(q)
    edi['pozos']['puntos'] = [[round(p.x, 1), round(p.y, 1)] for p in pz]
    g = RAIZ / 'datos/edificios.json'; g.write_text(g.read_text().replace('"puntos": []', '"puntos": ' + json.dumps(edi['pozos']['puntos'])))
for c in sal_c: c.pop('auto', None)
sal = {'origen': [OX, OY], 'atribucion': 'Parcelario: Dirección General del Catastro. Trazado contrastado con el vuelo AMS 1956-57, CC BY 4.0 scne.es',
       'casas': casas, 'tapias': [[[round(x, 2), round(y, 2)] for x, y in t.simplify(.12).coords] for t in tap],
       'calles': sal_c, 'singulares': [{k: v for k, v in s.items() if k != '_i'} for s in cfg['singulares']], 'barro': cfg['barro'], 'soportales': [s['linea'] for s in edi['soportales']], 'fuentes': [s['punto'] for s in edi['fuentes']], 'pozos': edi['pozos']['puntos'], 'iglesias': edi['iglesias']['volumenes']}
o = RAIZ / 'publico/mapa/villa.json'; o.write_text(json.dumps(sal, ensure_ascii=False, separators=(',', ':')))
print(len(casas), 'casas', len(sal['tapias']), 'tapias', o.stat().st_size // 1024, 'KB')
