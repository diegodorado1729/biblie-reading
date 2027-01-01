#!/usr/bin/env python3
"""Convierte un PDF de EGW Writings al formato libros/<planId>.js que usa el lector.

Uso:  python3 scripts/pdf-a-libro.py <libro.pdf> <planId>
      python3 scripts/pdf-a-libro.py --json <planId>     (solo el .json, desde el .js ya convertido)
Genera libros/<planId>.js y libros/<planId>.json (este último se carga desde "Mi material").
Requiere: pip install pymupdf

libro-pdf.js hace lo mismo en el navegador: un cambio acá va también allá.

El resultado contiene el texto completo del libro: libros/ está en .gitignore y no se
publica hasta tener la licencia por escrito.

bloques: [{ t: tipo, x: texto }]
  c = título de capítulo (n = número)   b = base bíblica   p = párrafo   s = sigue tras un verso
  v = verso (líneas separadas por \\n)   f = fuente de una cita   n = nota al pie
paginas: { página impresa: [bloque, posición, base] }
  base = 1 si la letra "a" es el párrafo que viene de la página anterior;
  base = 0 si "a" es el primer párrafo que empieza en la página.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

LIG = {'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬀ': 'ff', 'ﬃ': 'ffi', 'ﬄ': 'ffl', '\u00a0': ' ', '\u00ad': '-'}
IZQ, SANGRIA = 72.0, 93.1


def limpiar(texto):
    for viejo, nuevo in LIG.items():
        texto = texto.replace(viejo, nuevo)
    return re.sub(r'\s+', ' ', texto)


def leer_lineas(pdf):
    for n, pagina in enumerate(pymupdf.open(pdf)):
        lineas, marcas = [], []
        for bloque in pagina.get_text('dict')['blocks']:
            for linea in bloque.get('lines', []):
                tramos = [s for s in linea['spans'] if s['text']]
                texto = limpiar(''.join(s['text'] for s in tramos))
                if not texto.strip():
                    continue
                x0, y0, x1, _ = linea['bbox']
                # Un asterisco volado (y el espacio que lo sigue) sube el borde del renglón. Para ubicar las marcas
                # de página se usa la altura de lo que está sobre la línea de base.
                base = max(s['origin'][1] for s in tramos)
                en_base = [s['bbox'][1] for s in tramos if base - s['origin'][1] < 0.5 and s['text'].strip()]
                y_marca = min(en_base) if any(base - s['origin'][1] >= 0.5 for s in tramos) else y0
                medida = max(s['size'] for s in tramos if s['text'].strip())
                marca = re.fullmatch(r'\s*\[(\d+)\]\s*', texto)
                if marca and (x0 < 62 or x0 > 460):
                    marcas.append((y0, int(marca[1])))
                    continue
                if y0 < 66 and medida < 12.5:
                    continue
                if y0 > 735 and re.fullmatch(r'[\dIVX ]+', texto.strip()):
                    continue
                lineas.append({'n': n, 'x': x0, 'y': y0, 'y_marca': y_marca, 'm': medida, 'negrita': 'Medi' in tramos[0]['font'],
                               't': texto.strip(), 'marca': None})
        lineas.sort(key=lambda l: (round(l['y']), l['x']))
        unidas = []
        for l in lineas:
            if unidas and abs(unidas[-1]['y'] - l['y']) < 5 and l['x'] > unidas[-1]['x']:
                unidas[-1]['t'] += ' ' + l['t']
            else:
                unidas.append(l)
        for y, numero in marcas:
            cerca = min(unidas, key=lambda l: abs(l['y_marca'] - y), default=None)
            if cerca is None:
                print(f'Aviso: marca [{numero}] en una página sin texto ({n + 1} del PDF); se omite', file=sys.stderr)
                continue
            if abs(cerca['y_marca'] - y) <= 5:
                cerca['marca'] = numero
            else:
                # Entre dos bloques: la página nueva empieza en el que sigue.
                arriba = [l for l in unidas if l['y_marca'] < y]
                arriba[-1]['marca_fin'] = numero
        yield from unidas


def unir(a, b):
    if not a:
        return b
    if a.endswith('—'):
        return a + b
    if a.endswith('-'):
        if re.search(r'\d-$', a):
            return a + b
        return a[:-1] + b if b[:1].islower() else a + b
    return a + ' ' + b


def separada(lineas, k):
    a, b = lineas[k - 1], lineas[k]
    return a['n'] == b['n'] and b['y'] - a['y'] > 22


def es_verso(lineas, k, ult):
    """Una línea con sangría de párrafo es verso si alterna con líneas más sangradas."""
    sigue = lineas[k + 1] if k + 1 < len(lineas) else None
    pegada = sigue and (sigue['n'] != lineas[k]['n'] or sigue['y'] - lineas[k]['y'] < 22)
    if pegada and 95 < sigue['x'] < 200 and sigue['m'] > 12.5 and not sigue['negrita']:
        return True
    if ult['t'] != 'v' or separada(lineas, k):
        return False
    return lineas[k - 1]['n'] == lineas[k]['n'] or not (pegada and sigue['x'] < 78)


def convertir(pdf):
    bloques, pendientes, notas = [], [], []
    dentro, titulo_abierto = False, False
    capitulo = -1

    lineas = list(leer_lineas(pdf))
    for k, l in enumerate(lineas):
        if l['negrita'] and l['m'] > 16:
            t = l['t']
            m = re.match(r'(Prefacio|Introducción—|Capítulo (\d+)—)(.*)$', t)
            if re.match(r'Apéndice|Índice', t):
                dentro = False
                continue
            if m:
                dentro = True
                bloques.extend(notas); notas = []
                numero = int(m[2]) if m[2] else 0
                bloques.append({'t': 'c', 'x': m[3] or 'Prefacio', 'n': numero, 'y': l['y'], 'pag': l['n']})
                titulo_abierto = True
                continue
            if dentro and titulo_abierto:
                bloques[-1]['x'] = unir(bloques[-1]['x'], t)
                continue
        titulo_abierto = False
        if not dentro:
            continue
        ult = bloques[-1]
        if l['m'] < 12.5:
            if l['t'].startswith('*'):
                notas.append({'t': 'n', 'x': l['t'][1:].strip()})
            else:
                notas[-1]['x'] = unir(notas[-1]['x'], l['t'])
            continue
        if ult['t'] == 'c' and l['t'].startswith('Este capítulo está basado'):
            bloques.append({'t': 'b', 'x': l['t']})
            continue
        if ult['t'] == 'b' and l['x'] > 95:
            ult['x'] = unir(ult['x'], l['t'])
            continue
        if l['x'] < 78:
            if ult['t'] in 'ps':
                b, inicio = ult, len(ult['x'])
                b['x'] = unir(b['x'], l['t'])
            else:
                b, inicio = {'t': 's', 'x': l['t']}, 0
                bloques.append(b)
        elif l['x'] < 95 and not es_verso(lineas, k, ult):
            b, inicio = {'t': 'p', 'x': l['t']}, 0
            bloques.append(b)
        elif ult['t'] in 'vf' and not separada(lineas, k):
            b, inicio = ult, len(ult['x']) + 1
            if ult['t'] == 'v' and not re.search(r'[a-záéíóúüñ]-$', ult['x']):
                b['x'] += '\n' + l['t']
            else:
                b['x'] = unir(b['x'], l['t'])
        else:
            b, inicio = {'t': 'f' if l['x'] > 200 else 'v', 'x': l['t']}, 0
            bloques.append(b)
        if l.get('marca_fin'):
            pendientes.append((l['marca_fin'], b, len(b['x']), None))
        if l['marca']:
            pendientes.append((l['marca'], b, inicio, len(b['x'])))
    bloques.extend(notas)
    return bloques, pendientes


def ubicar_paginas(bloques, pendientes):
    """La marca señala la línea donde cambia la página. Si es la última del bloque, la página empieza en el siguiente."""
    indice = {id(b): i for i, b in enumerate(bloques)}
    paginas = {}
    for numero, b, inicio, fin in pendientes:
        i = indice[id(b)]
        if fin is None or fin >= len(b['x']) - 1:
            j = i + 1
            while j < len(bloques) and bloques[j]['t'] == 'n':
                j += 1
            paginas[numero] = [min(j, len(bloques) - 1), 0]
        else:
            texto = b['x']
            while inicio > 0 and not texto[inicio - 1].isspace():
                inicio -= 1
            paginas[numero] = [i, inicio]
    return paginas


def primer_bloque(bloques, tipo_titulo):
    return next(i for i, b in enumerate(bloques) if b['t'] == 'c' and tipo_titulo(b))


def nuevos_en(bloques, paginas, numero):
    """Párrafos y versos que empiezan en la página."""
    i, pos = paginas[numero]
    j, fin = paginas.get(numero + 1, [len(bloques), 0])
    return [k for k in range(i, min(j + (1 if fin else 0), len(bloques)))
            if bloques[k]['t'] in 'pv' and not (k == i and pos)]


def leer_plan(ruta):
    return re.findall(r'espirituprofecia:\s*"[A-Z]{2} (\d+)([a-z]?)(?:-(\d+)([a-z]?))?"', ruta.read_text(encoding='utf-8'))


def base_de_letras(bloques, paginas, plan):
    """Deduce del plan si la letra "a" cuenta el párrafo que viene de la página anterior."""
    maxima = {}
    for a, la, b, lb in plan:
        for numero, letra in ((a, la), (b, lb)):
            if letra and int(numero) in paginas:
                maxima[int(numero)] = max(maxima.get(int(numero), 0), ord(letra) - 96)
    finales = [(int(b or a), ord(lb or la) - 96) for (a, la, b, lb), sig in zip(plan, plan[1:])
               if (lb if b else la) and int(sig[0]) == int(b or a) + 1]
    cuenta = lambda n: len(nuevos_en(bloques, paginas, n))
    con = sum(cuenta(n) + 1 == l for n, l in finales if paginas[n][1])
    sin = sum(cuenta(n) == l for n, l in finales if paginas[n][1])
    base = 1 if con > sin else 0
    sueltas = [n for n, l in maxima.items() if not base and paginas[n][1] and cuenta(n) < l]
    print(f'Letras: {sin} páginas confirman "a" = primer párrafo nuevo y {con} "a" = párrafo que continúa. Base {base}.')
    if sueltas:
        print(f'Páginas con la otra regla (la letra citada no existiría): {sorted(sueltas)}')
    return {n: (1 if n in sueltas else base) for n in paginas}


RAIZ = Path(__file__).resolve().parent.parent


def escribir_json(plan_id, libro):
    """Archivo que se carga desde "Mi material". Tiene el texto completo: no se publica."""
    destino = RAIZ / 'libros' / f'{plan_id}.json'
    datos = {'app': 'biblie-reading', 'tipo': 'libro', 'v': 1, 'planId': plan_id, 'libro': libro}
    destino.write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(f'{destino}: {destino.stat().st_size // 1024} KB')


def desde_js(plan_id):
    """Genera el .json a partir del libros/<planId>.js ya convertido, sin volver a leer el PDF."""
    texto = (RAIZ / 'libros' / f'{plan_id}.js').read_text(encoding='utf-8')
    marca = f"window.LIBROS['{plan_id}'] = "
    escribir_json(plan_id, json.loads(texto[texto.index(marca) + len(marca):].strip().removesuffix(';')))


def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--json':
        return desde_js(sys.argv[2])
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    pdf, plan_id = sys.argv[1:]
    raiz = RAIZ
    bloques, pendientes = convertir(pdf)
    paginas = ubicar_paginas(bloques, pendientes)
    paginas.setdefault(5, [0, 0])
    primero = primer_bloque(bloques, lambda b: b['x'] != 'Prefacio')
    paginas[11] = [primero, 0]
    plan = leer_plan(raiz / 'planes' / f'{plan_id}.js')
    base = base_de_letras(bloques, paginas, plan)

    orden = [paginas[n] for n in sorted(paginas)]
    if orden != sorted(orden):
        sys.exit('Las páginas no quedaron en orden.')
    faltan = [n for n in range(11, max(paginas) + 1) if n not in paginas]
    if faltan:
        sys.exit(f'Faltan páginas: {faltan}')

    limpios = []
    for b in bloques:
        limpio = {'t': b['t'], 'x': b['x']}
        if b['t'] == 'c' and b['n']:
            limpio['n'] = b['n']
        limpios.append(limpio)
    libro = {'bloques': limpios, 'paginas': {str(n): [*paginas[n], base[n]] for n in sorted(paginas)}}
    destino = raiz / 'libros' / f'{plan_id}.js'
    destino.parent.mkdir(exist_ok=True)
    destino.write_text('// Texto con derechos de Ellen G. White Estate. No publicar sin licencia escrita.\n'
                       'window.LIBROS = window.LIBROS || {};\n'
                       f"window.LIBROS['{plan_id}'] = {json.dumps(libro, ensure_ascii=False, separators=(',', ':'))};\n",
                       encoding='utf-8', newline='\n')
    print(f'{destino}: {len(limpios)} bloques, páginas {min(paginas)}-{max(paginas)}, {destino.stat().st_size // 1024} KB')
    escribir_json(plan_id, libro)


if __name__ == '__main__':
    main()
