"""Empaqueta materiales de Poly Haven (CC0) para el tramo: {k}c.webp color y {k}n.webp normal (x, y) + altura.
Uso: materiales.py carpeta_2k salida lado nombre=metros ..."""
import sys, json, glob, numpy as np
from PIL import Image
src, out, L = sys.argv[1], sys.argv[2], int(sys.argv[3]); info = []
ab = lambda n, s: Image.open(glob.glob(f'{src}/{n}_{s}.*')[0])
for k, a in enumerate(sys.argv[4:]):
    n, m = a.split('='); c = ab(n, 'd').convert('RGB').resize((L, L), Image.LANCZOS); nm = np.asarray(ab(n, 'n').convert('RGB').resize((L, L), Image.LANCZOS)).copy()
    h = np.asarray(ab(n, 'h').resize((L, L), Image.LANCZOS)).astype(np.float32); h = h[..., 0] if h.ndim == 3 else h; lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / (hi - lo), 0, 1); nm[..., 2] = h * 255 + .5
    c.save(f'{out}/{k}c.webp', quality=80, method=6); Image.fromarray(nm).save(f'{out}/{k}n.webp', quality=84, method=6)
    v = (np.asarray(c).astype(np.float32) / 255); v = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4).reshape(-1, 3).mean(0); info.append(dict(nombre=n, metros=float(m), media=[round(float(q), 4) for q in v], alturaMedia=round(float(h.mean()), 3)))
json.dump(info, open(f'{out}/info.json', 'w'), indent=1); print(json.dumps(info))
