#!/usr/bin/env python3
"""Genera biblia/rv1909/ desde la Reina-Valera 1909 (dominio público) de eBible.org.

Uso:  python -X utf8 scripts/biblia-rv1909.py <spaRV1909_vpl.txt>
Fuente:    https://ebible.org/Scriptures/spaRV1909_vpl.zip
Licencia:  https://ebible.org/spaRV1909/copyright.htm  ("Public Domain / Dominio Público")

La edición de 1909 numera distinto de la Reina-Valera 1960 en 16 capítulos. eBible deja esos
casilleros vacíos o junta el sobrante en el último versículo. AJUSTES lo corrige sin tocar el texto:
solo dice dónde cortar un versículo y dónde unir dos. Cada punto se revisó contra la KJV, cuya
numeración (la de biblia_es.py) es la que sigue la app.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.dont_write_bytecode = True
import biblia_es  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / 'biblia' / 'rv1909'
CREDITO = '// Reina-Valera 1909. Dominio público. Fuente: eBible.org (https://ebible.org/spaRV1909/copyright.htm).\n'

# Libro -> ({(cap, vers) de la fuente: [texto donde empieza cada versículo nuevo]}, {(cap, vers) que se une al siguiente})
AJUSTES = {
    'Números': ({(13, 33): ['También vimos allí gigantes'], (30, 16): ['Estas son las ordenanzas']}, set()),
    'Jueces': ({(14, 20): ['Y la mujer de Samsón']}, {(14, 18)}),
    '1 Samuel': ({(24, 22): ['Entonces David juró']}, set()),
    '2 Samuel': ({(20, 25): ['é Ira Jaireo']}, set()),
    '1 Reyes': ({(22, 53): ['Porque sirvió á Baal']}, {(22, 43)}),
    '1 Crónicas': ({(1, 30): ['Jetur,'], (21, 30): ['Mas David no pudo']}, {(1, 31), (21, 15)}),
    '2 Crónicas': ({(33, 10): ['por lo cual Jehová trajo']}, set()),
    'Job': ({(35, 15): ['por eso Job abrió'],
             (39, 30): ['Ella habita', 'Desde allí', 'Sus pollos', 'A más de eso', '¿Es sabiduría',
                        'Y respondió Job', 'He aquí que yo soy vil', 'Una vez hablé']}, set()),
    'Oseas': ({(12, 14): ['Enojado ha Ephraim']}, set()),
    'Jonás': ({(2, 10): ['Y mandó Jehová al pez']}, set()),
    'Hechos': ({(19, 40): ['Y habiendo dicho esto']}, set()),
    '2 Corintios': ({(13, 12): ['Todos los santos']}, set()),
}

# Abreviaturas que usan los planes y que biblia_es.py no tiene.
OTRAS_ABREVIATURAS = {'Salmos': ['Sal', 'Salmo'], 'Ezequiel': ['Eze'], 'Oseas': ['Ose'], 'Nahúm': ['Na']}


def slug(nombre):
    sin_tildes = unicodedata.normalize('NFKD', nombre).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', sin_tildes.lower()).strip('-')


def leer(ruta):
    libros = {}
    for linea in Path(ruta).read_text(encoding='utf-8-sig').splitlines():
        m = re.match(r'(\w{3}) (\d+):(\d+) ?(.*)$', linea)
        if not m:
            sys.exit(f'Línea con formato inesperado: {linea[:60]!r}')
        libros.setdefault(m[1], []).append((int(m[2]), int(m[3]), re.sub(r'\s+', ' ', m[4]).strip()))
    return list(libros.values())


def ajustar(nombre, versiculos, conteos):
    """Devuelve los capítulos con la numeración de la app y la lista de versículos que cambiaron de número."""
    cortes, uniones = AJUSTES.get(nombre, ({}, set()))
    piezas = []  # (origen, texto)
    usados = set()
    pendiente = None
    for cap, vers, texto in versiculos:
        if not texto:
            continue
        partes = []
        for marca in cortes.get((cap, vers), []):
            antes, separa, despues = texto.partition(marca)
            if not separa or not antes.strip():
                sys.exit(f'AJUSTES ya no coincide con la fuente: {nombre} {cap}:{vers}, {marca!r}')
            partes.append(antes.strip())
            texto = marca + despues
        partes.append(texto)
        if (cap, vers) in cortes:
            usados.add((cap, vers))
        for parte in partes:
            if pendiente:
                piezas.append((pendiente[0], f'{pendiente[1]} {parte}'))
                pendiente = None
            else:
                piezas.append(((cap, vers), parte))
        if (cap, vers) in uniones:
            usados.add((cap, vers))
            pendiente = piezas.pop()
    if pendiente or usados != set(cortes) | uniones:
        sys.exit(f'AJUSTES de {nombre} no se aplicó entero.')

    if len(piezas) != sum(conteos):
        sys.exit(f'{nombre}: quedan {len(piezas)} versículos y se esperaban {sum(conteos)}.')
    original = ''.join(t for _, _, t in versiculos).replace(' ', '')
    if original != ''.join(t for _, t in piezas).replace(' ', ''):
        sys.exit(f'{nombre}: el texto resultante no es el de la fuente.')

    capitulos, cambiados, i = [], [], 0
    for cap, total in enumerate(conteos, 1):
        tramo = piezas[i:i + total]
        i += total
        capitulos.append([texto for _, texto in tramo])
        cambiados += [(nombre, origen, (cap, v)) for v, (origen, _) in enumerate(tramo, 1) if origen != (cap, v)]
    return capitulos, cambiados


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    fuente = leer(sys.argv[1])
    tabla = [linea.split('|') for linea in biblia_es.TABLA.strip().splitlines()]
    if len(fuente) != 66 or len(tabla) != 66:
        sys.exit(f'Se esperaban 66 libros: la fuente tiene {len(fuente)}.')

    DESTINO.mkdir(parents=True, exist_ok=True)
    indice, cambiados, capitulos_totales, versiculos_totales = [], [], 0, 0
    for versiculos, (nombre, abreviaturas, conteos) in zip(fuente, tabla):
        conteos = [int(n) for n in re.split(r'[ ,]+', conteos.strip())]
        if max(c for c, _, _ in versiculos) != len(conteos):
            sys.exit(f'{nombre}: la fuente no tiene {len(conteos)} capítulos.')
        capitulos, movidos = ajustar(nombre, versiculos, conteos)
        cambiados += movidos
        capitulos_totales += len(capitulos)
        versiculos_totales += sum(map(len, capitulos))
        clave = slug(nombre)
        alias = [a for a in abreviaturas.split() if a] + OTRAS_ABREVIATURAS.get(nombre, [])
        indice.append([clave, nombre, alias, conteos])
        datos = json.dumps(capitulos, ensure_ascii=False, separators=(',', ':'))
        (DESTINO / f'{clave}.js').write_text(
            f"{CREDITO}window.BIBLIA_RV1909 = window.BIBLIA_RV1909 || {{}};\nwindow.BIBLIA_RV1909['{clave}'] = {datos};\n",
            encoding='utf-8', newline='\n')

    (DESTINO / 'indice.js').write_text(
        f"{CREDITO}// [archivo, nombre, abreviaturas, versículos por capítulo]\n"
        f"window.BIBLIA_INDICE = {json.dumps(indice, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding='utf-8', newline='\n')

    print(f'66 libros, {capitulos_totales} capítulos, {versiculos_totales} versículos, ninguno vacío.')
    print(f'{len(cambiados)} versículos cambian de número respecto de la fuente. Por capítulo (fuente -> app):')
    por_capitulo = {}
    for nombre, origen, destino in cambiados:
        por_capitulo.setdefault((nombre, origen[0]), []).append((origen, destino))
    for (nombre, cap), pares in por_capitulo.items():
        (o1, d1), (o2, d2) = pares[0], pares[-1]
        print(f'  {nombre} {cap}: {len(pares)}  ({o1[0]}:{o1[1]} -> {d1[0]}:{d1[1]} … {o2[0]}:{o2[1]} -> {d2[0]}:{d2[1]})')


if __name__ == '__main__':
    main()
