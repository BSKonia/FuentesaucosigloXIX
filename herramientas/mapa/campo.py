"""Mosaico de tierras alrededor de la villa. Uso: campo.py <foto 1956 de la zona, 2000x2000>
Salida: publico/mapa/campo.gzb (gzip; por celda de 2 m: tipo u8 y parcela u16) y campo.json (una letra y un giro por parcela)."""
import gzip, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G, sobel, distance_transform_edt as edt
from scipy.spatial import cKDTree
RAIZ = Path(__file__).resolve().parents[2]; N, X0, Y0, P = 2000, -1000, -2000, 2
D = json.loads((RAIZ/'datos/campo.json').read_text()); C = json.loads((RAIZ/'datos/calles.json').read_text()); V = json.loads((RAIZ/'publico/mapa/villa.json').read_text())
r = np.random.default_rng(1812)
px = lambda q: [((x-X0)/P-.5, (y-Y0)/P-.5) for x, y in q]
def mascara(f):
    im = Image.new('L', (N, N), 0); f(ImageDraw.Draw(im)); return np.array(im) > 0
Y, X = np.mgrid[0:N, 0:N]; wx, wy = X*P+X0+1., Y*P+Y0+1.
# pagos: grupos de tierras que comparten dirección; la dirección sale de las lindes de la foto
g = np.arange(-1200, 3200, 185.); s = np.array([(a+r.uniform(-70, 70), b+r.uniform(-70, 70)) for a in g for b in g-1000])
des = 9*np.sin(wy/47.)+6*np.sin(wx/31.+1), 9*np.sin(wx/53.)+6*np.sin(wy/29.+2)
pago = cKDTree(s).query(np.c_[(wx+des[0]).ravel(), (wy+des[1]).ravel()])[1].reshape(N, N)
f = G(np.array(Image.open(sys.argv[1]).convert('L'), float)[::-1], 1.5); gx, gy = sobel(f, 1), sobel(f, 0)
J = [np.bincount(pago.ravel(), v.ravel(), len(s)) for v in (gx*gx-gy*gy, 2*gx*gy)]; giro = np.arctan2(J[1], J[0])/2+np.pi/2
c, q = np.cos(giro)[pago], np.sin(giro)[pago]; dx, dy = wx-s[pago, 0], wy-s[pago, 1]; u, v = dx*c+dy*q, -dx*q+dy*c
ancho, largo, corr = r.uniform(20, 46, len(s)), r.uniform(130, 230, len(s)), r.uniform(0, 100, len(s))
i = np.floor((v+corr[pago]+4*np.sin(u/60+pago))/ancho[pago]).astype(int); j = np.floor((u+(i % 3)*17)/largo[pago]).astype(int)
_, par = np.unique(pago*10000+(i+50)*50+(j+20), return_inverse=True); par = par.reshape(N, N); n = int(par.max())+1; print('parcelas', n)
for k in D['correcciones']:   # un polígono se convierte en una tierra propia
    if 'poligono' in k: par[mascara(lambda d: d.polygon(px(k['poligono']), fill=1))] = n; k['parcela'] = n; n += 1
linde = np.zeros((N, N), bool); linde[:, 1:] |= par[:, 1:] != par[:, :-1]; linde[1:] |= par[1:] != par[:-1]
pe = np.zeros((N, N), bool); pe[:, 1:] |= pago[:, 1:] != pago[:, :-1]; pe[1:] |= pago[1:] != pago[:-1]
par_max = np.zeros((N, N), int); a, b = np.minimum(pago[:, 1:], pago[:, :-1]), np.maximum(pago[:, 1:], pago[:, :-1]); par_max[:, 1:] = a*7+b*13
vereda = pe & (par_max % 5 == 0) & (par_max > 0)
T = np.zeros((N, N), np.uint8); T[linde] = 1; T[edt(~pe) < 1.5] = 1; T[edt(~vereda) < 1.2] = 2
TIPO = {'prado': 4, 'huerta': 5, 'era': 6}
for z in D['zonas']: T[mascara(lambda d: d.polygon(px(z['puntos']), fill=1))] = TIPO[z['tipo']]
hu = T == 5; T[hu & linde] = 1
for k in D['caminos']:
    e = edt(~mascara(lambda d: d.line(px(k['puntos']), fill=1)))*P; T[(e < k['ancho']/2+2.5)] = 1; T[e < k['ancho']/2+.3] = 2
for a in D['arroyos']:
    e = edt(~mascara(lambda d: d.line(px(a['puntos']), fill=1)))*P; T[(e < 6) & (T != 2)] = 4; T[e < 1.5] = 7
for k in C['calles']:
    if k['id'].startswith('camino'):
        e = edt(~mascara(lambda d: d.line(px(k['puntos']), fill=1)))*P; m = (e < 5.6) & (T != 6); T[m] = 1; T[e < 3.4] = 8
casa = mascara(lambda d: [d.polygon(px(h['p']), fill=1) for h in V['casas']]) | mascara(lambda d: [d.line(px(t), fill=1) for t in V['tapias']])
casco = mascara(lambda d: d.polygon(px(C['perimetro_casco']), fill=1))
T[(edt(~casa)*P < 5) | casco] = 3
# cultivo de cada parcela: T trigo, C cebada, G garbanzo, B barbecho, V viña
R = D['reparto']; cuenta = np.maximum(1, np.bincount(par.ravel(), minlength=n)); cx = np.bincount(par.ravel(), wx.ravel(), n)/cuenta; cy = np.bincount(par.ravel(), wy.ravel(), n)/cuenta
pp = np.zeros(n, int); pp[par.ravel()] = pago.ravel(); hoja = r.random(len(s)) < .5; vin = np.argsort(r.random(len(s))); viñedo = np.zeros(len(s), bool); viñedo[vin[:int(len(s)*R['vina']*.75)]] = True
cerca = np.hypot(cx-680, cy-400) < 750; L = np.full(n, 'B')
for k in range(n):
    a = r.random(5)
    if (a[0] < .85) if viñedo[pp[k]] else (a[0] < R['vina']*.3): L[k] = 'V'
    elif hoja[pp[k]] ^ (a[1] < .3): L[k] = 'C' if a[2] < R['cebada_en_lo_sembrado']*(1.4 if cerca[k] else .85) else 'T'
    else: L[k] = 'G' if a[3] < R['garbanzo_en_lo_que_descansa']*(1.4 if cerca[k] else .85) else 'B'
for k in D['correcciones']:
    if 'punto' in k: x, y = k['punto']; k['parcela'] = par[int((y-Y0)//P), int((x-X0)//P)]
    L[k['parcela']] = {'trigo': 'T', 'cebada': 'C', 'garbanzo': 'G', 'barbecho': 'B', 'viña': 'V'}[k['cultivo']]
area = {k: cuenta[L == k].sum() for k in 'TCGBV'}; t = sum(area.values()); print({k: f'{v/t:.0%}' for k, v in area.items()}, 'descansa del cereal:', f"{area['B']/(area['T']+area['C']+area['B']):.0%}", 'tamaño medio ha', round(t*4/1e4/n, 2))
(RAIZ/'publico/mapa/campo.gzb').write_bytes(gzip.compress(T.tobytes()+par.astype('<u2').tobytes(), 9, mtime=0))
(RAIZ/'publico/mapa/campo.json').write_text(json.dumps({'x': X0, 'y': Y0, 'paso': P, 'n': N, 'parcelas': n, 'cultivo': ''.join(L), 'giro': [round(float(v) % np.pi, 2) for v in giro], 'pago': pp.tolist(), 'momentos': {k: v for k, v in D['momentos'].items() if k != 'nota'}, 'arroyos': [{'arboles': a['arboles'], 'puntos': a['puntos']} for a in D['arroyos']]}, separators=(',', ':')))
if len(sys.argv) > 2:
    pal = np.array([[0,0,0],[90,120,60],[215,200,170],[120,110,100],[70,130,60],[50,150,90],[225,205,150],[60,90,200],[240,230,210]], np.uint8); im = pal[T]; col = {'T': (205,170,70), 'C': (225,205,130), 'G': (110,160,70), 'B': (140,105,80), 'V': (120,60,110)}
    m = T == 0; im[m] = np.array([col[k] for k in L], np.uint8)[par[m]]; Image.fromarray(im[::-1]).crop((250, 350, 1350, 1450)).save(sys.argv[2])
