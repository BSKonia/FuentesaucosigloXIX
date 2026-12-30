"""Malla densa -> malla ligera, vuelta a desplegar, con color y relieve horneados. Uso: hornear.py <carpeta de trabajo> <color> <caras> <salida.webp> <relieve.webp>
En la carpeta: P, N, U (float32) e I (uint32); deja p, n, u, i y s (vértice denso más cercano)."""
import sys
from pathlib import Path
import numpy as np, xatlas, fast_simplification
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, map_coordinates
Image.MAX_IMAGE_PIXELS = None
D = Path(sys.argv[1]); r = lambda f, t, n: np.fromfile(D/f, t).reshape(-1, n); P, N, U, I = r('P', 'f4', 3), r('N', 'f4', 3), r('U', 'f4', 2), r('I', 'u4', 3).astype(int); im = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32)
_, k, inv = np.unique(np.round(P*20000).astype(int), axis=0, return_index=True, return_inverse=True); W = P[k]; F = inv.reshape(-1)[I]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
p, f = fast_simplification.simplify(W, F.astype(np.int32), target_count=int(sys.argv[3]), agg=4)
def norm(p, f):
    n = np.zeros_like(p); q = np.cross(p[f[:, 1]]-p[f[:, 0]], p[f[:, 2]]-p[f[:, 0]])
    for c in range(3): np.add.at(n, f[:, c], q)
    return n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
n = norm(p, f); L = 2048; at = xatlas.Atlas(); at.add_mesh(p, f.astype(np.uint32), n); po = xatlas.PackOptions(); po.resolution = L; po.padding = 6; po.bilinear = True; ch = xatlas.ChartOptions(); ch.max_cost = 6; at.generate(ch, po); vm, ix, uv = at[0]; p2, n2 = p[vm], n[vm]; ix = ix.astype(int); print('despliegue', at.width, at.height, at.chart_count, 'islas', len(p2), 'vértices', len(ix), 'caras')
# muestras de la malla densa
rg = np.random.default_rng(1); a = np.linalg.norm(np.cross(P[I[:, 1]]-P[I[:, 0]], P[I[:, 2]]-P[I[:, 0]]), axis=1); q = rg.choice(len(I), 4200000, p=a/a.sum()); b = rg.random((len(q), 2)); b[b.sum(1) > 1] = 1-b[b.sum(1) > 1]; b = np.c_[1-b.sum(1), b].astype(np.float32); m = lambda X: (X[I[q]]*b[..., None]).sum(1); sp, sn, su = m(P), m(N), m(U); h, w = im.shape[:2]
sc = np.stack([map_coordinates(im[..., c], [np.clip(su[:, 1]*h-.5, 0, h-1), np.clip(su[:, 0]*w-.5, 0, w-1)], order=1) for c in range(3)], 1)
# rasterizado de cada triángulo en la textura nueva
px = uv*[L, L]; T = np.full((L, L), -1); B = np.zeros((L, L, 3), 'f4')
for t, (A, Bb, C) in enumerate(px[ix]):
    x0, y0 = np.floor(np.minimum(np.minimum(A, Bb), C)-.5).astype(int).clip(0); x1, y1 = np.ceil(np.maximum(np.maximum(A, Bb), C)+.5).astype(int).clip(0, L-1); d = (Bb[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Bb[1]-A[1])
    if abs(d) < 1e-9: continue
    gx, gy = np.meshgrid(np.arange(x0, x1+1)+.5, np.arange(y0, y1+1)+.5); v = ((gx-A[0])*(C[1]-A[1])-(C[0]-A[0])*(gy-A[1]))/d; z = ((Bb[0]-A[0])*(gy-A[1])-(gx-A[0])*(Bb[1]-A[1]))/d; u = 1-v-z; o = (u > -.02) & (v > -.02) & (z > -.02); yy, xx = gy[o].astype(int), gx[o].astype(int); T[yy, xx] = t; B[yy, xx] = np.stack([u[o], v[o], z[o]], 1)
ok = T >= 0; t = T[ok]; bb = B[ok][..., None]; X = (p2[ix[t]]*bb).sum(1); nl = (n2[ix[t]]*bb).sum(1); nl /= np.linalg.norm(nl, axis=1, keepdims=True)
_, ve = cKDTree(np.c_[sp, sn*.02]).query(np.c_[X, nl*.02].astype('f4'), 6, workers=4); co = sc[ve].mean(1); nh = sn[ve].mean(1); nh /= np.maximum(np.linalg.norm(nh, axis=1, keepdims=True), 1e-6)
e1, e2 = p2[ix[:, 1]]-p2[ix[:, 0]], p2[ix[:, 2]]-p2[ix[:, 0]]; d1, d2 = uv[ix[:, 1]]-uv[ix[:, 0]], uv[ix[:, 2]]-uv[ix[:, 0]]; det = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; tu, tv = (e1*d2[:, 1:]-e2*d1[:, 1:])/det, (e2*d1[:, :1]-e1*d2[:, :1])/det
def base(v): v = v[t]; v = v-nl*(v*nl).sum(1, keepdims=True); return v/np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
tu, tv = base(tu), base(tv); tn = np.stack([(nh*tu).sum(1), (nh*tv).sum(1), np.maximum((nh*nl).sum(1), .2)], 1); tn /= np.linalg.norm(tn, axis=1, keepdims=True)
iy, xi = distance_transform_edt(~ok, return_distances=False, return_indices=True)
def llena(v, medio): o = np.zeros((L, L, 3), 'f4'); o[ok] = v; return Image.fromarray(np.clip(o[iy, xi], 0, 255).astype('u1'))
llena(co, 0).save(sys.argv[4], quality=88, method=6); llena((tn*.5+.5)*255, 0).save(sys.argv[5], quality=84, method=6)
_, s = cKDTree(P).query(p2); p2.astype('f4').tofile(D/'p'); n2.astype('f4').tofile(D/'n'); uv.astype('f4').tofile(D/'u'); ix.astype('u4').tofile(D/'i'); s.astype('u4').tofile(D/'s')
