#!/usr/bin/env bash
# Arma la carpeta publicable: solo index.html, los .css y .js de la app, planes/, fonts/ e img/.
# Uso: bash scripts/armar-sitio.sh [carpeta-destino]   (por defecto: _sitio)
set -euo pipefail

destino="${1:-_sitio}"
# Material para maestros (escuela/maestros/). Apagado hasta que Diego confirme la autorización.
# Al activarlo hay que sacar además escuela/maestros/ de .gitignore y commitear los .js.
publicar_maestros=no
raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$raiz"

rm -rf "$destino"
mkdir -p "$destino"

cp index.html "$destino/"
cp ./*.css "$destino/"
cp ./*.js "$destino/"
cp -r planes "$destino/planes"
# pdf.js con su licencia: convierte en el navegador el PDF que cargue cada persona.
cp -r vendor "$destino/vendor"
# Reina-Valera 1909, de dominio público.
cp -r biblia "$destino/biblia"
# Escuela Sabática: índice, código y, con autorización, el texto de cada trimestre (solo el .js).
mkdir -p "$destino/escuela/textos"
cp escuela/*.js "$destino/escuela/"
cp escuela/textos/[0-9][0-9][0-9][0-9]-[1-4].js "$destino/escuela/textos/"
if [ "$publicar_maestros" = si ]; then
    mkdir -p "$destino/escuela/maestros"
    cp escuela/maestros/[0-9][0-9][0-9][0-9]-[1-4]-[0-9][0-9].js "$destino/escuela/maestros/"
fi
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

# Con la publicación apagada no puede colarse el material: ni la carpeta ni un archivo con su texto.
if [ "$publicar_maestros" != si ]; then
    colados=$(cd "$destino" && { find . -path '*maestros*'; grep -rlE "ESCUELA_MAESTROS\['[0-9]|\"tipo\": ?\"maestros\"" . || true; })
    if [ -n "$colados" ]; then
        echo "ERROR: la carpeta publicable contiene material para maestros:" >&2
        echo "$colados" >&2
        exit 1
    fi
fi

echo "Contenido de $destino:"
(cd "$destino" && find . -type f | sort)
