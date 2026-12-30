"""Texturas de Poly Haven (CC0) a WebP, en 1024 y 512. Uso: preparar.py <carpeta con los jpg de 1k>. El orden es el de mundo/materiales.ts."""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
CAPAS = [('grey_plaster_03', 1.6), ('clay_plaster', 2), ('brick_wall_11', 3), ('sandstone_blocks_08', 3), ('yellow_stone_wall', 2), ('clay_roof_tiles_02', 2.5), ('wood_planks_dirt', 2), ('dry_ground_rocks', 4), ('cobblestone_large_01', 4)]
O, D = Path(sys.argv[1]), Path(__file__).resolve().parents[2]/'publico/tex'; D.mkdir(exist_ok=True); medias = []
for k, (n, _) in enumerate(CAPAS):
    for t, q in (('diff', 80), ('nor_gl', 82)):
        im = Image.open(O/f'{n}_{t}_1k.jpg'.replace('_1k', '')).convert('RGB').resize((1024, 1024), Image.LANCZOS)
        if t == 'diff':
            a = np.asarray(im)/255.; medias.append([round(float(v), 4) for v in np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4).mean((0, 1))])
        for l in (1024, 512): im.resize((l, l), Image.LANCZOS).save(D/f'{k}{"c" if t == "diff" else "n"}{l}.webp', quality=q, method=6)
(D/'tex.json').write_text(json.dumps({'medias': medias, 'metros': [m for _, m in CAPAS]}))
print(medias)
