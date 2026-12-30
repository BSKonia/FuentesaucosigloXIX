"""Aclara las sombras pintadas en el hombro y el costado del caballo. Uso: python -I hombro.py <publico/animales> <textura de entrada> <salida.webp> [prueba.png]
Solo toca los texeles que caen en esa zona del cuerpo (y en ninguna otra, porque la textura se comparte entre los dos lados)."""
import sys, json, gzip
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
D, ENT, SAL = sys.argv[1:4]; info = json.load(open(D+'/animales.json')); b = gzip.open(D+'/animales.gzb').read(); n = info['tipos']['caballo']['niveles'][0]
P = np.frombuffer(b, 'i2', n['v']*3, n['pos']).reshape(-1, 3)/12000; U = np.frombuffer(b, 'f4', n['v']*2, n['uv']).reshape(-1, 2); I = np.frombuffer(b, 'u2', n['cuerpo'], n['ind']).reshape(-1, 3).astype(int)
im = np.asarray(Image.open(ENT).convert('RGB')).astype('f4')/255; H, W = im.shape[:2]; sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def recorre(u, f, marg=.02):
    for k, q in enumerate(u):
        x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int)+1; gx, gy = np.meshgrid(np.arange(x0, x1)+.5, np.arange(y0, y1)+.5); d = (q[1, 1]-q[2, 1])*(q[0, 0]-q[2, 0])+(q[2, 0]-q[1, 0])*(q[0, 1]-q[2, 1])
        if abs(d) < 1e-9: continue
        a = ((q[1, 1]-q[2, 1])*(gx-q[2, 0])+(q[2, 0]-q[1, 0])*(gy-q[2, 1]))/d; c = ((q[2, 1]-q[0, 1])*(gx-q[2, 0])+(q[0, 0]-q[2, 0])*(gy-q[2, 1]))/d; e = 1-a-c; m = (a > -marg) & (c > -marg) & (e > -marg)
        if m.any(): f(k, gx[m].astype(int), gy[m].astype(int), np.stack([a[m], c[m], e[m]], 1))
X, Y, Z = P.T; zona = sm(-.95, -.7, X)*sm(.86, 1.0, Y)*(1-sm(1.36, 1.44, Y-.45*np.maximum(0, X-.55)))*(1-sm(.95, 1.1, X)); T = U[I]-np.floor(U[I].mean(1))[:, None]
ar = np.linalg.norm(np.cross(P[I[:, 1]]-P[I[:, 0]], P[I[:, 2]]-P[I[:, 0]]), axis=1); e1, e2 = T[:, 1]-T[:, 0], T[:, 2]-T[:, 0]; at = np.abs(e1[:, 0]*e2[:, 1]-e1[:, 1]*e2[:, 0]); de = at/np.maximum(ar, 1e-9); sueltos = de > 12*np.median(de); print('triángulos sin desplegar bien', sueltos.sum()); T[sueltos] = 0   # unos pocos cruzan media textura
menor = np.full((H, W), 9., 'f4')
def anota(k, x, y, L): v = L@zona[I[k]]; x, y = x % W, y % H; menor[y, x] = np.minimum(menor[y, x], v)
recorre(T*[W, H], anota, .12); w = np.where(menor > 8, 0, menor); print('texeles', (w > .5).mean())
l = im@np.array([.3, .55, .15]); g = lambda v, s: gaussian_filter(v*w, s)/np.maximum(gaussian_filter(w, s), 1e-3); meta = np.percentile(l[w > .8], 62); gan = np.clip((meta/np.maximum(g(l, 14), .02))**.82, .85, 3.2); gan = gan*np.clip((meta/np.maximum(g(l*gan, 4), .02))**.6, .9, 2.2)   # primero las manchas y luego las rayas
s = gaussian_filter(w, 3)*(w > 0); tono = np.median(im[(w > .8) & (l > meta*.9)], 0); tono /= tono@np.array([.3, .55, .15])
o = im*(1+(gan-1)*s)[..., None]; lo = o@np.array([.3, .55, .15]); f = (s*np.clip((gan-1)*.8, 0, .8))[..., None]; o = o*(1-f)+lo[..., None]*tono*f; Image.fromarray((o.clip(0, 1)*255+.5).astype('u1')).save(SAL, quality=88, method=6)
if len(sys.argv) > 4:
    out = []
    for t in (im, o.clip(0, 1)):
        for s_ in (1, -1):
            q = np.stack([(X+1.05)/2.6*800, (1.95-Y)/2.*620], 1)[I]; C = np.full((620, 800, 3), .8, 'f4'); B = np.full((620, 800), -9.); nn = np.cross(P[I[:, 1]]-P[I[:, 0]], P[I[:, 2]]-P[I[:, 0]]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)+1e-12
            def pinta(k, x, y, L):
                v = (x >= 0) & (x < 800) & (y >= 0) & (y < 620); x, y, L = x[v], y[v], L[v]; z = L@(Z[I[k]]*s_); m = z > B[y, x]; x, y, L = x[m], y[m], L[m]; B[y, x] = z[m]; u = L@T[k]; C[y, x] = t[(u[:, 1] % 1*H).astype(int) % H, (u[:, 0] % 1*W).astype(int) % W]*(.6+.4*max(0, nn[k]@np.array([.3, .6, .7*s_])))
            recorre(q, pinta); out.append(C)
    Image.fromarray((np.vstack([np.hstack(out[:2]), np.hstack(out[2:])]).clip(0, 1)**.8*255).astype('u1')).save(sys.argv[4])
