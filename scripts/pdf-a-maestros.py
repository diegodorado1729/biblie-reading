#!/usr/bin/env python3
"""Convierte el comentario para maestros de una lección (PDF) al formato de la web.

Uso:  python scripts/pdf-a-maestros.py <pdf> <trimestre>      (trimestre: 2027-1)
Requiere: pip install pymupdf

El número de lección sale del título. Genera, sin tocar las demás lecciones:
  escuela/maestros/<trimestre>-<nn>.js y .json   (ignorados por git, no se publican)
  escuela/maestros/<trimestre>-<nn>.txt          texto convertido, para revisarlo

Comprueba que las palabras de la salida sean las del PDF, todas, una vez y en orden (sin contar el
encabezado ni los números de página). Si no coinciden, no escribe nada.
"""
import importlib.util
import json
import re
import sys
from pathlib import Path

import pymupdf

sys.dont_write_bytecode = True
AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
import referencias_es  # noqa: E402
from referencias_es import Resolutor  # noqa: E402

# Abreviaturas que usa este material y la tabla común no tiene.
OTRAS_ABREVIATURAS = {'jon': 'Jonás'}
referencias_es.ALIAS.update({('', corta): libro for corta, libro in OTRAS_ABREVIATURAS.items()})
_nombres = '|'.join(sorted({re.escape(a) for _, a in referencias_es.ALIAS}, key=len, reverse=True))
referencias_es.LIBRO = re.compile(referencias_es.LIBRO.pattern.replace(referencias_es._ALIAS, _nombres), re.IGNORECASE)

# Referencias que el contexto resolvería mal, revisadas a mano: (trimestre, lección) -> {fragmento: (libro, capítulo)}
CORRECCIONES = {('2027-1', 1): {'su visión en el capítulo 7': ('Daniel', 7)}}

_especificacion = importlib.util.spec_from_file_location('pdf_a_leccion', AQUI / 'pdf-a-leccion.py')
leccion_pdf = importlib.util.module_from_spec(_especificacion)
_especificacion.loader.exec_module(leccion_pdf)
Texto, unir, segmentos, huella, plano = (leccion_pdf.Texto, leccion_pdf.unir, leccion_pdf.segmentos,
                                         leccion_pdf.huella, leccion_pdf.plano)

SALTO_DE_PARRAFO = 15  # entre renglones de un párrafo hay 12,6 puntos


def leer_lineas(pdf):
    """Renglones con su posición, texto (con cursivas) y el largo del tramo en negrita inicial."""
    lineas = []
    for numero, pagina in enumerate(pdf, 1):
        propias = []
        for bloque in pagina.get_text('dict', flags=pymupdf.TEXTFLAGS_TEXT)['blocks']:
            for linea in bloque['lines']:
                texto, negrita, sigue = Texto(), 0, True
                for s in linea['spans']:
                    limpio = s['text'].replace('\xa0', ' ').replace('\t', ' ')
                    cursiva = 'Cursiva' in s['font'] or 'Italic' in s['font']
                    texto += Texto(limpio, [cursiva] * len(limpio))
                    if 'Negrita' in s['font'] or 'Bold' in s['font']:
                        if sigue:
                            negrita = len(texto)
                        elif limpio.strip():
                            sys.exit(f'Página {numero}: negrita en medio de un renglón: {limpio!r}')
                    elif limpio.strip():
                        sigue = False
                if texto.x.strip():
                    x0, y0, x1, y1 = linea['bbox']
                    cuerpo = max(s['size'] for s in linea['spans'] if s['text'].strip())
                    propias.append({'pagina': numero, 'x': x0, 'y': y0, 'x1': x1, 't': texto,
                                    'negrita': negrita, 'cuerpo': round(cuerpo, 1),
                                    'toda_negrita': negrita >= len(texto.x.rstrip())})
        lineas += sorted(propias, key=lambda l: (l['y'], l['x']))
    return lineas


def es_numero_de_pagina(l):
    return l['y'] > 790 and re.fullmatch(r'\s*\d+\s*/\s*\d+\s*', l['t'].x)


def armar(lineas, trimestre):
    utiles = [l for l in lineas if not es_numero_de_pagina(l)]
    titulo = re.match(r'Lección (\d+):\s*(.+)', utiles[0]['t'].x.strip())
    if not titulo or utiles[0]['cuerpo'] < 14:
        sys.exit('El primer renglón no es el título "Lección N: …".')
    encabezado = [utiles.pop(0)]
    numero, nombre = int(titulo[1]), titulo[2]
    while utiles and utiles[0]['cuerpo'] > 14:
        encabezado.append(utiles.pop(0))
        nombre = f'{nombre} {encabezado[-1]["t"].x.strip()}'
    if utiles[0]['t'].x.startswith('Trimestral:'):
        fecha = re.search(r'\(es (\d{4})-0?(\d)\)', utiles[0]['t'].x)
        if not fecha or f'{fecha[1]}-{fecha[2]}' != trimestre:
            sys.exit(f'El PDF no es del trimestre {trimestre}: {utiles[0]["t"].x}')
        encabezado.append(utiles.pop(0))

    bloques, anterior = [], None
    for l in utiles:
        t = l['t'].recortar()
        item = re.match(r'(\d{1,2})\.\s+', t.x) if l['x'] > 52 else None
        if l['cuerpo'] >= 11.5 and l['toda_negrita']:
            tipo = 'parte' if re.match(r'Parte [IVX]+:', t.x) else 'subtitulo'
        elif l['toda_negrita'] and len(t.x) < 80 and not t.x.endswith(('.', ':', ',')):
            tipo = 'subtitulo'
        else:
            tipo = None
        if anterior is None:
            nuevo = True
        elif anterior['pagina'] != l['pagina']:
            # En el cambio de página no hay distancia que medir: sigue salvo que el renglón anterior cerrara corto.
            cerro = re.search(r'[.:?!»”)]\s*$', anterior['t'].x) and anterior['x1'] < 500
            nuevo = bool(tipo or item or l['negrita'] or cerro)
        else:
            nuevo = bool(tipo or item or l['negrita'] or l['y'] - anterior['y'] > SALTO_DE_PARRAFO)
        anterior = l

        if not nuevo and bloques[-1]['t'] not in ('parte', 'subtitulo'):
            bloques[-1]['x'] = unir(bloques[-1]['x'], t)
            continue
        if tipo:
            # Un encabezado largo puede ocupar dos renglones seguidos.
            if not nuevo:
                bloques[-1]['x'] = unir(bloques[-1]['x'], t)
            else:
                bloques.append({'t': tipo, 'x': t})
            continue
        bloque = {'t': 'parrafo', 'x': t}
        if item:
            bloque = {'t': 'pregunta', 'rotulo': item[0].strip(), 'x': t[item.end():]}
        elif l['negrita']:
            rotulo = t.x[:l['negrita']].strip()
            resto = t[l['negrita']:].recortar()
            if rotulo == 'Texto clave:':
                bloque = {'t': 'estudio', 'rotulo': rotulo, 'x': resto}
            elif rotulo == 'Enfoque de estudio:':
                bloque = {'t': 'estudio', 'rotulo': rotulo, 'x': resto}
            else:
                bloque = {'t': 'parrafo', 'rotulo': rotulo, 'x': resto}
        bloques.append(bloque)
    return numero, nombre, encabezado, bloques


def texto_de(bloques):
    return ' '.join(f'{b.get("rotulo", "")} {plano(b["x"])}' for b in bloques)


def verificar(pdf, encabezado, bloques):
    """Las palabras de la salida son las del PDF: mismas, en el mismo orden, sin pegar ni repetir."""
    omitidas = {(l['pagina'], round(l['y'])) for l in encabezado}
    esperado = []
    for numero, pagina in enumerate(pdf, 1):
        renglones = {}
        for w in pagina.get_text('words'):
            renglones.setdefault((w[5], w[6]), []).append(w)
        for renglon in sorted(renglones.values(), key=lambda r: (r[0][1], r[0][0])):
            texto = ' '.join(w[4] for w in renglon)
            if (numero, round(renglon[0][1])) in omitidas or renglon[0][1] > 790 and re.fullmatch(r'\d+ / \d+', texto):
                continue
            esperado += texto.split()
    obtenido = texto_de(bloques).split()
    # Un corte de renglón en guion o raya une dos trozos sin espacio; se compara sin esa junta.
    junta = lambda palabras: re.sub(r'(?<=[\-‐‑–—])\s+', '', ' '.join(palabras).replace('\xad ', ''))
    a, b = junta(esperado).split(), junta(obtenido).split()
    if a != b:
        k = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
        sys.exit(f'El texto no coincide cerca de la palabra {k}: PDF "{" ".join(a[k - 5:k + 6])}" '
                 f'/ salida "{" ".join(b[k - 5:k + 6])}"')
    return len(a)


def terminar(numero, bloques, correcciones):
    """Enlaza versículos y agrega ids, huellas y el campo de cada pregunta."""
    resolutor = Resolutor(correcciones)
    salida, cuenta, campos = [], 0, 0
    for b in bloques:
        texto = b['x'].normalizar()
        b['x'] = segmentos(texto, resolutor.buscar(texto.x))
        if b['t'] in ('parte', 'subtitulo'):
            salida.append(b)
            continue
        cuenta += 1
        b['id'] = f'l{numero:02d}-mae-b{cuenta:02d}'
        b['huella'] = huella(plano(b['x']))
        salida.append(b)
        if b['t'] == 'pregunta':
            campos += 1
            salida.append({'t': 'campo', 'id': f'l{numero:02d}-mae-c{campos:02d}', 'tipo': 'opcional',
                           'renglones': 0, 'huella': huella(plano(b['x']))})
    perdidas = set(resolutor.correcciones) - resolutor.usadas
    if perdidas:
        sys.exit(f'CORRECCIONES ya no coincide con el texto: {sorted(perdidas)}')
    if cuenta > 99 or campos > 99:
        sys.exit('Hay más de 99 bloques o preguntas: ampliá el formato de los ids.')
    return salida, resolutor


def legible(datos):
    out = [f'LECCIÓN {datos["leccion"]}: {datos["titulo"]}']
    for b in datos['bloques']:
        if b['t'] == 'campo':
            out.append(f'    [{b["id"]} · opcional]')
            continue
        marca = {'parte': '## ', 'subtitulo': '### '}.get(b['t'], '')
        texto = ''.join(s if isinstance(s, str) else (f'[{s["texto"]}]' if s.get('ref') else s['texto']) for s in b['x'])
        out += ['', marca + ' '.join(filter(None, [b.get('rotulo'), texto]))]
    return '\n'.join(out) + '\n'


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r'\d{4}-[1-4]', sys.argv[2]):
        sys.exit(__doc__)
    ruta, trimestre = sys.argv[1:]
    pdf = pymupdf.open(ruta)
    numero, titulo, encabezado, bloques = armar(leer_lineas(pdf), trimestre)
    if not 1 <= numero <= 13:
        sys.exit(f'Número de lección inesperado: {numero}')
    for bloque in bloques:
        bloque['x'] = bloque['x'].normalizar()
    crudos = [{**b, 'x': [b['x'].x]} for b in bloques]
    palabras = verificar(pdf, encabezado, crudos)
    bloques, resolutor = terminar(numero, bloques, CORRECCIONES.get((trimestre, numero), ()))

    datos = {'app': 'biblie-reading', 'tipo': 'maestros', 'v': 1, 'trimestre': trimestre,
             'leccion': numero, 'titulo': titulo, 'bloques': bloques}
    compacto = json.dumps(datos, ensure_ascii=False, separators=(',', ':'))
    base = AQUI.parent / 'escuela' / 'maestros' / f'{trimestre}-{numero:02d}'
    base.parent.mkdir(parents=True, exist_ok=True)

    def escribir(extension, contenido):
        base.with_name(base.name + extension).write_text(contenido, encoding='utf-8', newline='\n')

    escribir('.json', compacto + '\n')
    escribir('.js', '// Material para maestros. No publicar ni commitear sin autorización.\n'
                    'window.ESCUELA_MAESTROS = window.ESCUELA_MAESTROS || {};\n'
                    f"window.ESCUELA_MAESTROS['{trimestre}:{numero}'] = {compacto};\n")
    escribir('.txt', legible(datos))

    tipos = [b['t'] for b in bloques]
    print(f'Lección {numero}: {titulo}')
    print('Bloques: ' + ', '.join(f'{t} {tipos.count(t)}' for t in dict.fromkeys(tipos)))
    print(f'Verificación: {palabras} palabras del PDF, todas una vez y en orden.')
    print(f'Enlaces: {compacto.count(chr(34) + "ref" + chr(34) + ":")}')
    for texto, pos, motivo in resolutor.dudosos:
        print(f'  sin enlace ({motivo}): …{texto[max(0, pos - 40):pos + 30]}…')
    for texto, a, b, ref in resolutor.implicitas:
        print(f'  resuelta por contexto: "{texto[a:b]}" -> {ref}')


if __name__ == '__main__':
    main()
