"""Saca de un cielo real de Poly Haven (CC0) una lámina de nubes: rojo = luz, verde = tapado. El sol queda en el centro.
Uso: nubes.py cielo.npy salida.webp   (cielo.npy: mitad de arriba del HDRI, fila 0 = horizonte)"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, gaussian_filter
a = np.load(sys.argv[1]); h, w, _ = a.shape; L = a.mean(2); r = a[..., 0] / np.maximum(a[..., 2], 1e-5)
r0 = gaussian_filter1d(np.percentile(r, 12, axis=1), 25)[:, None]; r1 = np.maximum(r0 + .22, .84)
al = np.clip((r - r0 * 1.12) / (r1 - r0 * 1.12), 0, 1); al = al * al * (3 - 2 * al)
iy, ix = np.unravel_index(L.argmax(), L.shape)
# junto al sol manda su resplandor: se comprime
glow = gaussian_filter(np.minimum(L, 6), 60, mode=('nearest', 'wrap')); lu = L / (.55 + .75 * glow); lu = np.clip(lu / np.percentile(lu[al > .6], 97), 0, 1) ** .6
# donde estaba el sol de la foto queda una mancha: se iguala con su alrededor
dx = (np.arange(w)[None] - ix + w // 2) % w - w // 2; dy = np.arange(h)[:, None] - iy; m = np.exp(-(np.hypot(dx * np.cos(np.pi / 2 * iy / h), dy) / 95) ** 2); lu = lu * (1 - m) + np.minimum(lu, .3) * m
y = np.arange(h)[:, None] / h; al *= np.clip(y / .03, 0, 1)
o = np.stack([lu, al, np.zeros_like(al)], 2); o = np.roll(o, w // 2 - ix, axis=1)[::-1]
Image.fromarray((o * 255 + .5).astype('u1')).save(sys.argv[2], quality=86, method=6)
