"""Texturas del caballo de tiro. Uso: tiro.py <modelo.glb> <carpeta de salida>"""
import io, json, struct, sys
from PIL import Image
b = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
def im(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
im(0).resize((1024, 1024), Image.LANCZOS).save(sys.argv[2] + '/tiro.webp', quality=84); im(2).resize((1024, 1024), Image.LANCZOS).save(sys.argv[2] + '/tiro-n.webp', quality=84)
