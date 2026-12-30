"""Junta capturas en una hoja: hoja.py salida.jpg columnas ancho archivo..."""
import sys; from PIL import Image
s, k, w, *F = sys.argv[1:]; k, w = int(k), int(w); I = [Image.open(f).convert('RGB') for f in F]; I = [i.resize((w, round(i.height*w/i.width))) for i in I]; h = max(i.height for i in I)
o = Image.new('RGB', (k*(w+4), -(-len(I)//k)*(h+4)))
for n, i in enumerate(I): o.paste(i, (n % k*(w+4), n//k*(h+4)))
o.save(s, quality=88)
