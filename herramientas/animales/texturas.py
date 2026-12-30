"""Textura que no hace falta hornear: crin y cola. Uso: texturas.py <imágenes del caballo>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
A = Path(sys.argv[1]); S = Path(__file__).resolve().parents[2]/'publico/animales'
def pelo(f, sal, n):   # color parejo; lo que cuenta es la transparencia
    m = Image.open(f).convert('RGBA').resize((n, n), Image.LANCZOS); a = np.asarray(m)[..., 3].astype(float); g = 150+70*np.sin(np.arange(n)*1.7)*np.sin(np.arange(n)*.31); o = np.zeros((n, n, 4), 'u1'); o[..., :3] = g[None, :, None].clip(0, 255); o[..., 3] = np.clip(a*1.5, 0, 255); Image.fromarray(o).save(S/sal, quality=80, method=6, exact=True)
pelo(next(A.glob('4.*')), 'crin.webp', 512)
