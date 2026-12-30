"""LiDAR -> rejilla de 1 m con la media de los puntos de suelo (clase 2).
Uso: python suelo.py <carpeta laz> <salida.npz>"""
import sys, re, time
from pathlib import Path
from multiprocessing import Pool
import numpy as np, laspy
X0, Y0, N = 289000, 4565000, 4000   # esquina SO; fila 0 = sur
def tesela(f):
    x0, y1 = map(int, re.search(r'_(\d{3})-(\d{4})_', f.name).groups()); x0 *= 1000; y0 = (y1 - 1) * 1000
    s = np.zeros(10**6); n = np.zeros(10**6); tot = 0; cl = {}
    with laspy.open(f) as r:
        for p in r.chunk_iterator(3_000_000):
            c = np.asarray(p.classification); tot += len(c)
            m = c == 2
            i = ((np.asarray(p.y)[m] - y0).astype(int).clip(0, 999) * 1000 + (np.asarray(p.x)[m] - x0).astype(int).clip(0, 999))
            s += np.bincount(i, np.asarray(p.z)[m], 10**6); n += np.bincount(i, minlength=10**6)
    return x0, y0, s.reshape(1000, 1000).astype('f8'), n.reshape(1000, 1000).astype('i4'), tot
if __name__ == '__main__':
    t = time.time(); S = np.zeros((N, N)); C = np.zeros((N, N), 'i4'); T = 0
    with Pool(8) as p:
        for x0, y0, s, n, tot in p.imap_unordered(tesela, sorted(Path(sys.argv[1]).glob('*.laz'))):
            a, b = y0 - Y0, x0 - X0; S[a:a+1000, b:b+1000] = s; C[a:a+1000, b:b+1000] = n; T += tot
    np.savez(sys.argv[2], s=S.astype('f8'), n=C)
    print(f'{T/1e6:.0f} M puntos, {C.sum()/1e6:.0f} M de suelo, celdas con suelo {100*(C>0).mean():.1f} %, {time.time()-t:.0f} s')
