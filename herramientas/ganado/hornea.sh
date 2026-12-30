#!/bin/sh
# Vuelve a desplegar y hornear un animal: hornea.sh <python> <carpeta de trabajo> <nombre> <caras> <publico/ganado> <textura original>
set -e; D="$2/$3-h"; mkdir -p "$D"; for a in P N U I; do cp "$2/$3.$a" "$D/$a"; done
"$1" -I "$(dirname "$0")/../animales/hornear.py" "$D" "$6" "$4" "$5/$3.webp" "$5/$3-n.webp"
"$1" -I - "$2" "$3" <<'P'
import sys, numpy as np
from pathlib import Path
O, n = Path(sys.argv[1]), sys.argv[2]; D = O/f'{n}-h'; G = np.fromfile(O/f'{n}.G', 'f4').reshape(-1, 8); G[np.fromfile(D/'s', 'u4')].tofile(O/f'{n}.G')
for a, b in zip('PNUI', 'pnui'): (O/f'{n}.{a}').write_bytes((D/b).read_bytes())
P
