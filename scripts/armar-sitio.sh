#!/usr/bin/env bash
# Arma la carpeta publicable: solo index.html, los .css y .js de la app, planes/, fonts/ e img/.
# Uso: bash scripts/armar-sitio.sh [carpeta-destino]   (por defecto: _sitio)
set -euo pipefail

destino="${1:-_sitio}"
raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$raiz"

rm -rf "$destino"
mkdir -p "$destino"

cp index.html "$destino/"
cp ./*.css "$destino/"
cp ./*.js "$destino/"
cp -r planes "$destino/planes"
# Reina-Valera 1909, de dominio público.
cp -r biblia "$destino/biblia"
# Escuela Sabática: índice, código y, con autorización, el texto de cada trimestre (solo el .js).
mkdir -p "$destino/escuela/textos"
cp escuela/*.js "$destino/escuela/"
cp escuela/textos/[0-9][0-9][0-9][0-9]-[1-4].js "$destino/escuela/textos/"
# Sin licencia de publicación, el sitio sale sin los libros: el lector muestra solo la ficha y las notas.
printf '\nPLANES_ENCUENTRO.forEach(plan => { plan.libro = false; });\n' >> "$destino/planes.js"
cp -r fonts "$destino/fonts"
cp -r img "$destino/img"

prohibidos=$(cd "$destino" && find . \( -iname 'PLAN.md' -o -iname '*.md' -o -iname '_archivo' -o -iname 'contra-supabase*' -o -iname '*.txt' ! -path './fonts/OFL-*.txt' -o -iname '.git*' -o -iname '.github' -o -iname 'scripts' -o -iname 'libros' -o -iname '*.json' -o -iname '_fuentes' -o -iname '*.pdf' -o -iname '*.cjs' -o -iname '*.sh' \) -print)
if [ -n "$prohibidos" ]; then
    echo "ERROR: la carpeta publicable contiene archivos que no corresponden:" >&2
    echo "$prohibidos" >&2
    exit 1
fi

echo "Contenido de $destino:"
(cd "$destino" && find . -type f | sort)
