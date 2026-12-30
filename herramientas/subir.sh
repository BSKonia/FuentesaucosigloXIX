#!/bin/bash
# Sube a GitHub el estado guardado en main, sin el historial local (en él sigue el burro de origen dudoso).
# Cada subida es un commit nuevo sobre la rama local «publico».  Uso: herramientas/subir.sh "qué cambia"
set -e; cd "$(dirname "$0")/.."; M=${1:?Falta decir qué cambia}
if P=$(git rev-parse -q --verify refs/heads/publico); then C=$(git commit-tree 'main^{tree}' -p "$P" -m "$M"); else C=$(git commit-tree 'main^{tree}' -m "$M"); fi
git push github "$C:refs/heads/main"; git update-ref refs/heads/publico "$C"
