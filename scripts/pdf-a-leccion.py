#!/usr/bin/env python3
"""Convierte el folleto trimestral de Escuela Sabática (PDF) al formato de la web.

Uso:  python scripts/pdf-a-leccion.py <pdf> <trimestre>      (trimestre: 2027-1)
Requiere: pip install pymupdf

Genera:
  escuela/textos/<trimestre>.json y .js   texto completo (ignorados por git, no se publican)
  escuela/<trimestre>.js                  índice publicable: títulos, fechas, referencias y campos
  escuela/textos/<trimestre>-informe.txt  lo descartado, diferencias y referencias a revisar

El folleto trae un día por página: portada del libro, y por cada lección 7 páginas de sábado a viernes.
"""
import datetime
import hashlib
import json
import re
import sys

sys.dont_write_bytecode = True
import unicodedata
from collections import Counter
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from referencias_es import Resolutor  # noqa: E402

DIAS = ['sab', 'dom', 'lun', 'mar', 'mie', 'jue', 'vie']
NOMBRES = ['Sábado', 'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']
MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
         'septiembre', 'octubre', 'noviembre', 'diciembre']
ESPERADO = {'grupos': 101, 'renglones': 222, 'espacio': 30, 'tabla': 8}
ERRATAS = {(58, 'falta el nombre del día'), (70, 'Martes 4 de marzo')}
# Página del PDF -> (la primera fila es cabecera, columna que se completa)
TABLAS = {7: (True, 2), 10: (True, None), 20: (False, None), 41: (True, None), 73: (True, None)}
# Referencias que el contexto resolvería mal, revisadas a mano: día -> {fragmento: (libro, capítulo)}
CORRECCIONES = {'l04-lun': {'los vers. 10 y 12 del cap. 8': ('Daniel', 8)},
                'l05-lun': {'en el versículo 23': ('Daniel', 9)},
                'l11-vie': {'en los capítulos 13 y 14': ('Apocalipsis', 13)}}
DIAGRAMA_PAGINA, DIAGRAMA_Y = 35, (345, 428)
HITOS = ['457 a. C.', '408 a. C.', '27 d. C.', '34 d. C.', '1844']


# ---------- Texto con cursivas ----------

class Texto:
    def __init__(self, x='', cursiva=()):
        self.x = x
        self.i = list(cursiva) or [False] * len(x)

    def __add__(self, otro):
        return Texto(self.x + otro.x, self.i + otro.i)

    def __getitem__(self, corte):
        return Texto(self.x[corte], self.i[corte])

    def __len__(self):
        return len(self.x)

    def recortar(self):
        a = len(self.x) - len(self.x.lstrip())
        return self[a:len(self.x.rstrip())]

    def normalizar(self):
        salida, cursiva = [], []
        for c, i in zip(self.x, self.i):
            if c.isspace():
                c = ' '
                if salida and salida[-1] == ' ':
                    continue
            salida.append(c)
            cursiva.append(i)
        return Texto(''.join(salida), cursiva).recortar()


def unir(a, b):
    """Une dos líneas: quita el guion de corte y respeta los guiones reales."""
    a, b = a.recortar(), b.recortar()
    if not a:
        return b
    if a.x.endswith('\xad'):
        return a[:-1] + b
    if a.x.endswith(('-', '‐', '‑')):
        if len(a) > 1 and a.x[-2].isalpha() and b.x[:1].islower():
            return a[:-1] + b
        return a + b
    if a.x.endswith(('–', '—')):
        cierra = a.x.count(a.x[-1]) % 2 == 0 and len(a) > 1 and not a.x[-2].isspace()
        if not (cierra and b.x[:1].isalpha()):
            return a + b
    return a + Texto(' ', [a.i[-1] and b.i[0]]) + b


# ---------- Lectura de la página ----------

def leer_pagina(pagina):
    """Líneas visuales de la página: {x, y, x1, y1, fuente, cuerpo, t}."""
    trozos = []
    for bloque in pagina.get_text('dict', flags=pymupdf.TEXTFLAGS_TEXT)['blocks']:
        for linea in bloque['lines']:
            spans = [s for s in linea['spans'] if s['text'].strip() or s['font'] != 'FiraCode-Regular']
            texto = Texto()
            for s in spans:
                limpio = s['text'].replace('\xa0', ' ').replace('\t', ' ')
                texto += Texto(limpio, ['Italic' in s['font']] * len(limpio))
            if not texto.x.strip():
                continue
            llenos = [s for s in spans if s['text'].strip()]
            principal = next((s for s in llenos if not s['font'].startswith('Arial')), llenos[0])
            x0, y0, x1, y1 = linea['bbox']
            trozos.append({'x': x0, 'y': y0, 'x1': x1, 'y1': y1, 'base': principal['origin'][1],
                           'fuente': principal['font'], 'cuerpo': round(principal['size'], 1), 't': texto})
    trozos.sort(key=lambda l: (l['base'], l['x']))
    filas = []
    for l in trozos:
        if filas and abs(filas[-1][0]['base'] - l['base']) < 3 and l['cuerpo'] < 40 and filas[-1][0]['cuerpo'] < 40:
            filas[-1].append(l)
        else:
            filas.append([l])
    lineas = []
    for fila in filas:
        fila.sort(key=lambda l: l['x'])
        unida = dict(fila[0])
        for l in fila[1:]:
            pega = unida['t'].x.endswith(' ') or l['t'].x.startswith(' ') or l['x'] - unida['x1'] < 0.6
            unida['t'] = unida['t'] + Texto('' if pega else ' ') + l['t']
            unida['x1'] = l['x1']
            if unida['fuente'].startswith('Arial'):
                unida.update(fuente=l['fuente'], cuerpo=l['cuerpo'])
        lineas.append(unida)
    return lineas


def trazos(pagina):
    """(grupos de renglones como (y, cantidad), alturas de los cuadrados negros)."""
    ys, cuadrados = [], []
    for g in pagina.get_drawings():
        r, ancho = g['rect'], g.get('width') or 0
        if g['type'] != 's' or r.height >= 1:
            continue
        if abs(ancho - .25) < .01 and abs(r.width - 310) < 8 and r.y0 > 80:
            ys.append(r.y0)
        elif abs(ancho - 7) < .1 and abs(r.width - 6) < 1:
            cuadrados.append(r.y0)
    grupos = []
    for y in sorted(ys):
        if grupos and y - grupos[-1][-1] < 22:
            grupos[-1].append(y)
        else:
            grupos.append([y])
    return [(g[0], len(g)) for g in grupos], cuadrados


def texto_de_celda(lineas, caja):
    x0, y0, x1, y1 = caja
    dentro = [l for l in lineas if x0 - 1 <= l[0] < x1 - 1 and y0 - 1 <= (l[1] + l[3]) / 2 < y1]
    t = Texto()
    for l in sorted(dentro, key=lambda l: (l[1], l[0])):
        nueva = l[4].recortar()
        if t.x.endswith('.') and nueva.x[:1].isupper():
            t = t + Texto('\n') + nueva
        else:
            t = unir(t, nueva)
    return t


def leer_tabla(pagina, con_cabecera):
    tablas = pagina.find_tables().tables
    if len(tablas) != 1:
        sys.exit(f'Página {pagina.number + 1}: se esperaba una tabla y hay {len(tablas)}')
    trozos = []
    for bloque in pagina.get_text('dict', flags=pymupdf.TEXTFLAGS_TEXT)['blocks']:
        for linea in bloque['lines']:
            t = Texto()
            for s in linea['spans']:
                limpio = s['text'].replace('\xa0', ' ').replace('\t', ' ')
                t += Texto(limpio, ['Italic' in s['font']] * len(limpio))
            if t.x.strip():
                trozos.append((*linea['bbox'], t))
    filas = []
    for fila in tablas[0].rows:
        filas.append([texto_de_celda(trozos, c) if c else Texto() for c in fila.cells])
    cabecera = filas.pop(0) if con_cabecera else None
    return tablas[0].bbox, cabecera, filas


# ---------- Armado de bloques ----------

def clase(l):
    f, c = l['fuente'], l['cuerpo']
    if c >= 40:
        return 'capital'
    if f == 'ArnoPro-Bold':
        return 'titulo' if c > 20 else 'subtitulo'
    if f.startswith('MiloSerifPro-Bold') and c == 9.5:
        return 'pregunta'
    if f == 'MiloSerifPro-Bold' and c == 11:
        return 'dialogar'
    if c == 9.2:
        return 'lista'
    if c == 9 and f.startswith('MiloSerifPro'):
        return 'memorizar'
    if c == 9 and f.startswith('MiloPro'):
        return 'reflexion'
    if c == 9.5 and (f.startswith('MiloSerifPro') or f == 'ArialMT'):
        return 'cuerpo'
    if f == 'MiloPro' and c == 9.5:
        return 'cuerpo'
    return 'otra'


class Dia:
    def __init__(self, pagina, leccion, indice):
        self.pagina, self.leccion, self.indice = pagina, leccion, indice
        self.titulo = Texto()
        self.bloques = []


def fecha_larga(fecha):
    return f'{NOMBRES[(fecha.weekday() + 2) % 7]} {fecha.day} de {MESES[fecha.month - 1]}'


def procesar_dia(pdf, numero, informe):
    pagina = pdf[numero - 1]
    leccion, indice = divmod(numero - 2, 7)
    dia = Dia(numero, leccion + 1, indice)
    dia.sabado_impreso = None
    dia.fecha_impresa = None
    lineas = leer_pagina(pagina)
    grupos, cuadrados = trazos(pagina)

    utiles = []
    fuera = informe['fuera'].setdefault(numero, [])
    for l in lineas:
        t = l['t'].x.strip()
        caja = (l['x'] - 1, l['y'] - 1, l['x1'] + 1, l['y1'] + 1)
        if l['y'] > 588 and re.fullmatch(r'\d+', t):
            informe['descartado'].append((numero, 'número de página', t))
        elif l['y'] < 68 and l['fuente'].startswith('MiloPro'):
            informe['descartado'].append((numero, 'encabezado', re.sub(r'\s+', ' ', t)))
            m = re.search(r'(?:(\w+) )?(\d{1,2}) de (\w+)', t.replace(f'Lección {leccion + 1}', ''))
            dia.fecha_impresa = m.groups()
        elif l['fuente'] == 'MiloPro' and l['cuerpo'] == 5.2:
            informe['descartado'].append((numero, 'rótulo del QR', t))
        elif indice == 0 and l['fuente'] == 'MiloPro-Bold' and l['cuerpo'] == 11:
            m = re.match(r'Lección (\d+): Para el (\d+) de (\w+) de (\d{4})', re.sub(r'\s+', ' ', t))
            if not m or int(m[1]) != leccion + 1:
                sys.exit(f'Página {numero}: portada de lección inesperada: {t}')
            dia.sabado_impreso = datetime.date(int(m[4]), MESES.index(m[3]) + 1, int(m[2]))
            informe['descartado'].append((numero, 'pasa a metadatos', t))
        elif indice == 0 and l['fuente'] == 'MiloPro' and l['cuerpo'] == 11:
            m = re.fullmatch(r'(?:(\w+) )?(\d{1,2}) de (\w+)', t)
            dia.fecha_impresa = m.groups()
            informe['descartado'].append((numero, 'fecha impresa (se usa para verificar)', t))
        else:
            utiles.append(l)
            continue
        fuera.append(caja)
    lineas = utiles

    margen = min(l['x'] for l in lineas if clase(l) in ('titulo', 'subtitulo'))
    capital = next((l for l in lineas if clase(l) == 'capital'), None)
    if capital:
        lineas.remove(capital)
        primera = min((l for l in lineas if l['x'] > capital['x'] + 10 and l['y'] > capital['y'] - 2),
                      key=lambda l: l['y'])
        primera['t'] = capital['t'].recortar() + primera['t']
        primera['capital'] = True
        for l in lineas:
            if capital['y'] < l['y'] < capital['y1'] - 4 and l['x'] > capital['x'] + 10:
                l['x'] = margen if l is not primera else margen + 14

    elementos = [(l['y'], 1, 'linea', l) for l in lineas]
    elementos += [(y, 0, 'renglones', n) for y, n in grupos]
    informe['grupos'] += len(grupos)
    informe['renglones'] += sum(n for _, n in grupos)

    if numero in TABLAS:
        cabecera_si, columna = TABLAS[numero]
        caja, cabecera, filas = leer_tabla(pagina, cabecera_si)
        elementos = [e for e in elementos if not (e[2] == 'linea' and caja[1] - 2 <= e[0] < caja[3] - 2)]
        fuera.append(caja)
        elementos.append((caja[1], 0, 'tabla', (cabecera, filas, columna)))
    if numero == DIAGRAMA_PAGINA:
        dentro = [e for e in elementos if e[2] == 'linea' and DIAGRAMA_Y[0] <= e[0] <= DIAGRAMA_Y[1]]
        elementos = [e for e in elementos if e not in dentro]
        fuera.append((0, DIAGRAMA_Y[0], pagina.rect.width, DIAGRAMA_Y[1] + 8))
        elementos.append((DIAGRAMA_Y[0], 0, 'diagrama', [e[3]['t'] for e in sorted(dentro, key=lambda e: e[0])]))
    elementos.sort(key=lambda e: (e[0], e[1]))

    bloques = dia.bloques
    abierto = None
    anterior_y = None

    def nuevo(t_, /, **campos):
        b = {'t': t_, **campos}
        bloques.append(b)
        return b

    for y, _, tipo, dato in elementos:
        if tipo == 'renglones':
            nuevo('campo', tipo='renglones', renglones=dato)
            abierto = None
            continue
        if tipo == 'tabla':
            cabecera, filas, columna = dato
            nuevo('tabla', cabecera=cabecera, filas=filas, columna=columna)
            abierto = None
            continue
        if tipo == 'diagrama':
            nuevo('diagrama', lineas=dato)
            abierto = None
            continue

        l = dato
        t = l['t'].recortar()
        c = clase(l)
        sangria = 8 < l['x'] - margen < 22
        salto = anterior_y is not None and l['y'] - anterior_y > 17
        anterior_y = l['y']

        if '_____' in t.x:
            rotulo = Texto()
            for parte in re.finditer(r'[^_]+', t.x):
                trozo = t[parte.start():parte.end()].recortar()
                if trozo:
                    rotulo = rotulo + Texto(' ' if rotulo else '') + trozo
            nuevo('campo', tipo='espacio', renglones=1, rotulo=rotulo.normalizar())
            abierto = None
            continue
        if c == 'titulo':
            dia.titulo = unir(dia.titulo, t)
            continue
        if c == 'subtitulo':
            dia.titulo = unir(dia.titulo, t)
            continue
        if indice == 0 and l['fuente'] == 'MiloPro-Bold' and l['cuerpo'] == 9.5:
            m = re.match(r'((?:LEE PARA EL ESTUDIO DE ESTA SEMANA|(?:TEXTO )?PARA MEMORIZAR):)\s*', t.x)
            if m:
                abierto = nuevo('estudio' if m[1].startswith('LEE') else 'memorizar', rotulo=m[1],
                                x=t[m.end():])
            else:
                abierto['x'] = unir(abierto['x'], t)
            continue
        if c == 'memorizar':
            abierto['x'] = unir(abierto['x'], t)
            continue
        if c == 'dialogar':
            abierto = nuevo('dialogar', rotulo=t.x.strip(), items=[])
            continue
        if c == 'lista':
            marca = re.match(r'(\d+)\.\s+|•\s*', t.x)
            destino = bloques[-1] if bloques and bloques[-1]['t'] in ('lista', 'dialogar') else None
            if destino is None:
                destino = nuevo('lista', ordenada=bool(marca and marca[1]), items=[])
            if marca:
                destino['items'].append(t[marca.end():])
            else:
                destino['items'][-1] = unir(destino['items'][-1], t)
            abierto = destino
            continue
        if c == 'reflexion':
            empieza = any(-2 < q - l['y'] < 7 for q in cuadrados)
            if empieza or not abierto or abierto['t'] != 'reflexion':
                abierto = nuevo('reflexion', x=t)
            else:
                abierto['x'] = unir(abierto['x'], t)
            continue
        if c == 'cuerpo' and abierto and abierto['t'] == 'estudio' and not salto and not l.get('capital'):
            abierto['x'] = unir(abierto['x'], t)
            continue
        if c in ('cuerpo', 'pregunta'):
            actual = 'pregunta' if c == 'pregunta' else 'parrafo'
            if not abierto or abierto['t'] != actual or sangria or salto and actual == 'pregunta':
                abierto = nuevo(actual, x=t)
                if l.get('capital'):
                    abierto['capital'] = True
            else:
                abierto['x'] = unir(abierto['x'], t)
            continue
        sys.exit(f'Página {numero}: línea sin clasificar ({l["fuente"]} {l["cuerpo"]}): {t.x}')
    return dia


# ---------- Tipos derivados, campos y enlaces ----------

def ajustar_bloques(dia):
    salida = []
    for b in dia.bloques:
        if b['t'] in ('parrafo', 'pregunta', 'reflexion', 'estudio', 'memorizar'):
            b['x'] = b['x'].normalizar()
        elif b['t'] in ('lista', 'dialogar'):
            b['items'] = [i.normalizar() for i in b['items']]
        if b['t'] == 'parrafo':
            numerado = re.match(r'(\d+)\.\s+', b['x'].x)
            if numerado:
                if not (salida and salida[-1]['t'] == 'lista' and salida[-1].get('suelta')):
                    salida.append({'t': 'lista', 'ordenada': True, 'items': [], 'suelta': True})
                salida[-1]['items'].append(b['x'][numerado.end():])
                continue
            if b['x'].x.startswith('«') and re.search(r'»\s*\([^()]*(\([^()]*\))?[^()]*\)\.?$', b['x'].x):
                b['t'] = 'cita'
        salida.append(b)
    for b in salida:
        b.pop('suelta', None)
    dia.bloques = salida


def huella(*textos):
    base = unicodedata.normalize('NFKC', ' '.join(textos)).lower()
    return hashlib.sha1(re.sub(r'[\W_]+', '', base).encode()).hexdigest()[:10]


def numerar_campos(dia):
    prefijo = f'l{dia.leccion:02d}-{DIAS[dia.indice]}'
    cuenta = 0
    salida = []
    pregunta = ''

    def campo(tipo, renglones, base):
        nonlocal cuenta
        cuenta += 1
        return {'id': f'{prefijo}-c{cuenta:02d}', 'tipo': tipo, 'renglones': renglones, 'huella': huella(base)}

    def responde(desde):
        for b in dia.bloques[desde:]:
            if b['t'] in ('pregunta', 'reflexion', 'dialogar'):
                return False
            if b['t'] == 'campo' or b['t'] == 'tabla' and b['columna'] is not None:
                return True
        return False

    for n, b in enumerate(dia.bloques):
        if b['t'] == 'campo':
            rotulo = b.get('rotulo')
            nuevo = {'t': 'campo', **campo(b['tipo'], b['renglones'], pregunta + (rotulo.x if rotulo else ''))}
            if rotulo:
                nuevo['rotulo'] = rotulo
            salida.append(nuevo)
            continue
        salida.append(b)
        if b['t'] == 'pregunta':
            pregunta = b['x'].x
            if not responde(n + 1):
                salida.append({'t': 'campo', **campo('opcional', 0, pregunta)})
        elif b['t'] == 'reflexion':
            salida.append({'t': 'campo', **campo('opcional', 0, b['x'].x)})
        elif b['t'] == 'dialogar':
            b['items'] = [{'x': i, 'campo': campo('opcional', 0, i.x)} for i in b['items']]
        elif b['t'] == 'tabla' and b['columna'] is not None:
            for fila in b['filas']:
                fila[b['columna']] = campo('tabla', 1, pregunta + fila[0].x)
    dia.bloques = salida


def texto_del_bloque(b):
    """Texto canónico de un bloque: sobre él se calcula la huella y se miden los subrayados.

    escuela.js tiene que armarlo igual: ítems separados por salto de línea; en las tablas, celdas
    separadas por tabulación y filas por salto de línea; en el diagrama, su descripción.
    """
    t = b['t']
    if t == 'lista':
        return '\n'.join(plano(i) for i in b['items'])
    if t == 'dialogar':
        return '\n'.join(plano(i['x']) for i in b['items'])
    if t == 'tabla':
        filas = ([b['cabecera']] if b['cabecera'] else []) + b['filas']
        return '\n'.join('\t'.join(plano(c) for c in f if isinstance(c, list)) for f in filas)
    if t == 'diagrama':
        return b['descripcion']
    return plano(b['x'])


def identificar_bloques(dia):
    """Id y huella de cada bloque (los campos ya tienen los suyos)."""
    contenido = [b for b in dia.bloques if b['t'] != 'campo']
    for n, b in enumerate(contenido, 1):
        b['id'] = f'l{dia.leccion:02d}-{DIAS[dia.indice]}-b{n:02d}'
        b['huella'] = huella(texto_del_bloque(b))


def segmentos(texto, hallados):
    """[cadena | {texto, ref?, i?}] partiendo por enlaces y cursivas."""
    refs = [None] * len(texto)
    for n, (a, b, ref) in enumerate(hallados):
        for k in range(a, b):
            refs[k] = (n, ref)
    salida, k = [], 0
    while k < len(texto):
        j = k
        while j < len(texto) and refs[j] == refs[k] and texto.i[j] == texto.i[k]:
            j += 1
        trozo = {'texto': texto.x[k:j]}
        if refs[k]:
            trozo['ref'] = refs[k][1]
        if texto.i[k]:
            trozo['i'] = True
        salida.append(trozo if len(trozo) > 1 else trozo['texto'])
        k = j
    return salida


def enlazar_dia(dia, informe):
    resolutor = Resolutor(CORRECCIONES.get(f'l{dia.leccion:02d}-{DIAS[dia.indice]}', ()))
    refs = []

    def enlazar(texto, con=resolutor):
        hallados = con.buscar(texto.x)
        refs.extend(r for _, _, r in hallados if r not in refs)
        return segmentos(texto, hallados)

    titulo = enlazar(dia.titulo.normalizar())
    for b in dia.bloques:
        t = b['t']
        if t in ('parrafo', 'cita', 'pregunta', 'reflexion', 'estudio', 'memorizar'):
            b['x'] = enlazar(b['x'])
        elif t == 'lista':
            b['items'] = [enlazar(i) for i in b['items']]
        elif t == 'dialogar':
            for item in b['items']:
                item['x'] = enlazar(item['x'])
        elif t == 'campo' and 'rotulo' in b:
            b['rotulo'] = enlazar(b['rotulo'])
        elif t == 'tabla':
            # En una tabla "vers." toma el libro y capítulo de la cabecera de su columna.
            por_columna = []
            if b['cabecera']:
                for n, celda in enumerate(b['cabecera']):
                    por_columna.append(Resolutor())
                    b['cabecera'][n] = enlazar(celda, por_columna[n])
            for fila in b['filas']:
                for n, celda in enumerate(fila):
                    if isinstance(celda, Texto):
                        con = por_columna[n] if por_columna and por_columna[n].libro else resolutor
                        fila[n] = enlazar(celda, con)
            for con in por_columna:
                resolutor.dudosos += con.dudosos
                resolutor.implicitas += con.implicitas
        elif t == 'diagrama':
            armar_diagrama(dia, b, enlazar)
    perdidas = set(resolutor.correcciones) - resolutor.usadas
    if perdidas:
        sys.exit(f'CORRECCIONES ya no coincide con el texto de l{dia.leccion:02d}-{DIAS[dia.indice]} '
                 f'(pág. {dia.pagina}): no se encontró una referencia dentro de {sorted(perdidas)}. '
                 'Revisá el texto y actualizá o quitá la entrada.')
    donde = f'l{dia.leccion:02d}-{DIAS[dia.indice]} (pág. {dia.pagina})'
    for texto, pos, motivo in resolutor.dudosos:
        informe['dudosos'].append((donde, motivo, texto[max(0, pos - 50):pos + 40]))
    for texto, a, b, ref in resolutor.implicitas:
        informe['implicitas'].append((donde, texto[a:b], ref, texto[max(0, a - 60):b + 20]))
    dia.titulo_segmentos = titulo
    dia.refs = refs


def armar_diagrama(dia, bloque, enlazar):
    lineas = [t.normalizar() for t in bloque.pop('lineas')]
    crudo = ' '.join(t.x for t in lineas)
    for esperado in [*HITOS, '7 semanas', '62 semanas', '1 semana', '70 semanas = 490 años', '1810 años']:
        if esperado not in crudo:
            sys.exit(f'Diagrama: falta "{esperado}" en: {crudo}')
    periodo = Texto(crudo[crudo.index('2300 años'):])
    bloque.update({
        'titulo': enlazar(lineas[0]),
        'hitos': HITOS,
        'tramos': [
            {'desde': 0, 'hasta': 1, 'texto': '7 semanas', 'nivel': 0},
            {'desde': 1, 'hasta': 2, 'texto': '62 semanas', 'nivel': 0},
            {'desde': 2, 'hasta': 3, 'texto': '1 semana', 'nivel': 0},
            {'desde': 0, 'hasta': 3, 'texto': '70 semanas = 490 años', 'nivel': 1},
            {'desde': 3, 'hasta': 4, 'texto': '1810 años', 'nivel': 1},
            {'desde': 0, 'hasta': 4, 'texto': enlazar(periodo), 'nivel': 2},
        ],
        'descripcion': 'Línea de tiempo de 457 a. C. a 1844. De 457 a 408 a. C. hay 7 semanas; de 408 a. C. '
                       'a 27 d. C., 62 semanas; y de 27 a 34 d. C., 1 semana. En total son 70 semanas, o 490 '
                       'años. De 34 d. C. a 1844 hay 1810 años. El período completo es de 2300 años (Daniel 8:14).',
    })


# ---------- Verificación ----------

def comprimir(cadena):
    return re.sub(r'[\s_\-‐‑\xad]', '', cadena)


def plano(segs):
    return ''.join(s if isinstance(s, str) else s['texto'] for s in segs)


def textos_del_bloque(b):
    """(texto en orden de lectura, es_de_tabla_o_diagrama)"""
    t = b['t']
    if t in ('estudio', 'memorizar'):
        return b['rotulo'] + plano(b['x']), False
    if t in ('parrafo', 'cita', 'pregunta', 'reflexion'):
        return plano(b['x']), False
    if t == 'lista':
        return ''.join((f'{n}.' if b['ordenada'] else '•') + plano(i) for n, i in enumerate(b['items'], 1)), False
    if t == 'dialogar':
        return b['rotulo'] + ''.join(f'{n}.' + plano(i['x']) for n, i in enumerate(b['items'], 1)), False
    if t == 'campo':
        return plano(b.get('rotulo', [])), False
    if t == 'tabla':
        celdas = [c for fila in ([b['cabecera']] if b['cabecera'] else []) + b['filas'] for c in fila]
        return ''.join(plano(c) for c in celdas if isinstance(c, list)), True
    if t == 'diagrama':
        hitos = ''.join(b['hitos'])
        tramos = ''.join(plano(x['texto']) for x in b['tramos'])
        return plano(b['titulo']) + hitos + tramos, True
    sys.exit(f'Bloque desconocido: {t}')


def leer_en_orden(pagina, excluidas):
    """Texto de la página por posición, sin las cajas excluidas y con la letra capital en su párrafo."""
    def dentro(w):
        x, y = (w[0] + w[2]) / 2, (w[1] + w[3]) / 2
        return any(a <= x <= c and b <= y <= d for a, b, c, d in excluidas)

    palabras = [w for w in pagina.get_text('words') if not dentro(w)]
    capital = next((w for w in palabras if w[3] - w[1] > 40), None)
    filas = []
    for w in sorted((w for w in palabras if w is not capital), key=lambda w: (w[3], w[0])):
        if filas and abs(filas[-1][0][3] - w[3]) < 3.5:
            filas[-1].append(w)
        else:
            filas.append([w])
    textos = [''.join(w[4] for w in sorted(f, key=lambda w: w[0])) for f in filas]
    if capital:
        primera = next(n for n, f in enumerate(filas) if f[0][3] > capital[1] + 6 and min(w[0] for w in f) > capital[2] - 4)
        textos[primera] = capital[4] + textos[primera]
    return ''.join(textos)


def verificar(pdf, dias, informe):
    """Cada carácter del PDF está una vez y en orden, contando lo descartado."""
    errores = []
    for dia in dias:
        pagina = pdf[dia.pagina - 1]
        descartado = [d for p, _, d in informe['descartado'] if p == dia.pagina]
        salida = [(plano(dia.titulo_segmentos), False)] + [textos_del_bloque(b) for b in dia.bloques]
        todo = Counter(comprimir(''.join(t for t, _ in salida) + ''.join(descartado)))
        crudo = Counter(comprimir(pagina.get_text()))
        if todo != crudo:
            errores.append(f'pág. {dia.pagina}: sobran {dict(todo - crudo)}, faltan {dict(crudo - todo)}')
            continue
        # Orden: igualdad exacta con las palabras del PDF leídas de arriba abajo, sin tablas ni diagrama.
        obtenido = comprimir(''.join(s for s, especial in salida if not especial))
        esperado = comprimir(leer_en_orden(pagina, informe['fuera'].get(dia.pagina, [])))
        if obtenido != esperado:
            k = next((i for i, (x, y) in enumerate(zip(obtenido, esperado)) if x != y),
                     min(len(obtenido), len(esperado)))
            errores.append(f'pág. {dia.pagina}: orden distinto en "{obtenido[k - 30:k + 30]}" '
                           f'(PDF: "{esperado[k - 30:k + 30]}")')
    return errores


# ---------- Salida ----------

def texto_legible(leccion):
    def marcar(segs):
        partes = []
        for s in segs:
            if isinstance(s, str):
                partes.append(s)
                continue
            x = f'_{s["texto"]}_' if s.get('i') else s['texto']
            partes.append(x)
        return ''.join(partes)

    def campo(c):
        return f'[{c["id"]} · {c["tipo"]}' + (f' ×{c["renglones"]}' if c['tipo'] == 'renglones' else '') + ']'

    out = [f'LECCIÓN {leccion["n"]}: {leccion["titulo"]}']
    for dia in leccion['dias']:
        out += ['', f'===== {dia["fecha"]} ({dia["id"]}) — {dia["titulo"]} =====']
        for b in dia['bloques']:
            t = b['t']
            if t == 'campo':
                out.append((f'    {marcar(b["rotulo"])} ' if 'rotulo' in b else '    ') + campo(b))
                continue
            out.append('')
            if t in ('parrafo', 'cita', 'pregunta', 'reflexion'):
                out.append({'parrafo': '', 'cita': '[cita] ', 'pregunta': '[pregunta] ', 'reflexion': '■ '}[t]
                           + marcar(b['x']))
            elif t in ('estudio', 'memorizar'):
                out.append(f'{b["rotulo"]} {marcar(b["x"])}')
            elif t == 'lista':
                out += [(f'{n}. ' if b['ordenada'] else '• ') + marcar(i) for n, i in enumerate(b['items'], 1)]
            elif t == 'dialogar':
                out.append(b['rotulo'])
                out += [f'{n}. {marcar(i["x"])} {campo(i["campo"])}' for n, i in enumerate(b['items'], 1)]
            elif t == 'tabla':
                filas = ([b['cabecera']] if b['cabecera'] else []) + b['filas']
                out += ['| ' + ' | '.join(campo(c) if isinstance(c, dict) else marcar(c).replace('\n', ' / ')
                                          for c in f) + ' |' for f in filas]
            elif t == 'diagrama':
                out.append(f'[diagrama] {b["descripcion"]}')
    return '\n'.join(out) + '\n'


def escribir(ruta, contenido):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(contenido, encoding='utf-8', newline='\n')


def main():
    if len(sys.argv) != 3 or not re.fullmatch(r'\d{4}-[1-4]', sys.argv[2]):
        sys.exit(__doc__)
    ruta_pdf, trimestre = sys.argv[1:]
    raiz = Path(__file__).resolve().parent.parent
    pdf = pymupdf.open(ruta_pdf)
    if (len(pdf) - 1) % 7:
        sys.exit(f'El PDF tiene {len(pdf)} páginas: se esperaba la portada más 7 por lección.')
    informe = {'descartado': [], 'diferencias': [], 'dudosos': [], 'implicitas': [], 'grupos': 0, 'renglones': 0, 'fuera': {}}
    informe['descartado'].append((1, 'portada del folleto (imagen)', ''))

    dias = [procesar_dia(pdf, n, informe) for n in range(2, len(pdf) + 1)]
    for dia in dias:
        ajustar_bloques(dia)
        numerar_campos(dia)
        enlazar_dia(dia, informe)
        identificar_bloques(dia)
    sin_dia = set(CORRECCIONES) - {f'l{d.leccion:02d}-{DIAS[d.indice]}' for d in dias}
    if sin_dia:
        sys.exit(f'CORRECCIONES nombra días que no están en el folleto: {sorted(sin_dia)}')

    lecciones = []
    anterior = None
    for k in range(0, len(dias), 7):
        semana = dias[k:k + 7]
        estudio = semana[0].sabado_impreso
        if estudio.weekday() != 5 or anterior and estudio - anterior != datetime.timedelta(7):
            sys.exit(f'Lección {k // 7 + 1}: la fecha "Para el {estudio}" no es el sábado esperado.')
        if estudio.year != int(trimestre[:4]):
            sys.exit(f'El folleto es de {estudio.year} y se pidió el trimestre {trimestre}.')
        anterior = estudio
        leccion = {'n': k // 7 + 1, 'titulo': plano(semana[0].titulo_segmentos),
                   'sabado': estudio.isoformat(), 'dias': []}
        for i, dia in enumerate(semana):
            fecha = estudio - datetime.timedelta(7 - i)
            nombre, numero, mes = dia.fecha_impresa
            impresa = f'{nombre + " " if nombre else ""}{numero} de {mes}'
            if impresa != fecha_larga(fecha):
                informe['diferencias'].append((dia.pagina, impresa, fecha_larga(fecha)))
            leccion['dias'].append({'id': DIAS[i], 'fecha': fecha.isoformat(),
                                    'titulo': plano(dia.titulo_segmentos),
                                    'tituloSegmentos': dia.titulo_segmentos,
                                    'refs': dia.refs, 'bloques': dia.bloques})
        lecciones.append(leccion)

    errores = verificar(pdf, dias, informe)

    campos = []
    for lec in lecciones:
        for dia in lec['dias']:
            lista = []
            for b in dia['bloques']:
                if b['t'] == 'campo':
                    lista.append(b)
                elif b['t'] == 'dialogar':
                    lista += [i['campo'] for i in b['items']]
                elif b['t'] == 'tabla':
                    lista += [c for f in b['filas'] for c in f if isinstance(c, dict)]
            dia['campos'] = [{k: c[k] for k in ('id', 'tipo', 'renglones', 'huella')} for c in lista]
            campos += dia['campos']

    completo = {'app': 'biblie-reading', 'tipo': 'leccion', 'v': 1, 'trimestre': trimestre,
                'lecciones': [{**lec, 'dias': [{k: v for k, v in d.items() if k != 'campos'} for d in lec['dias']]}
                              for lec in lecciones]}
    indice = {'v': 1, 'trimestre': trimestre,
              'lecciones': [{**lec, 'dias': [{k: d[k] for k in ('id', 'fecha', 'titulo', 'refs', 'campos')}
                                             for d in lec['dias']]} for lec in lecciones]}
    compacto = json.dumps(completo, ensure_ascii=False, separators=(',', ':'))
    textos = raiz / 'escuela' / 'textos'
    escribir(textos / f'{trimestre}.json', compacto + '\n')
    escribir(textos / f'{trimestre}.js',
             '// Texto completo de la lección. No publicar ni commitear.\n'
             'window.ESCUELA_TEXTOS = window.ESCUELA_TEXTOS || {};\n'
             f"window.ESCUELA_TEXTOS['{trimestre}'] = {compacto};\n")
    escribir(raiz / 'escuela' / f'{trimestre}.js',
             'window.ESCUELA = window.ESCUELA || {};\n'
             f"window.ESCUELA['{trimestre}'] = "
             + json.dumps(indice, ensure_ascii=False, separators=(',', ':')) + ';\n')
    escribir(textos / f'{trimestre}-leccion-01.txt', texto_legible(completo['lecciones'][0]))

    tipos = Counter(c['tipo'] for c in campos)
    medidos = {'grupos': informe['grupos'], 'renglones': informe['renglones'],
               'espacio': tipos['espacio'], 'tabla': tipos['tabla']}
    resumen = [f'{len(lecciones)} lecciones, {len(dias)} días',
               'Campos: ' + ', '.join(f'{k} {v}' for k, v in sorted(tipos.items())),
               'Renglones: ' + ', '.join(f'{k} {v} (esperado {ESPERADO[k]})' for k, v in medidos.items()),
               'Bloques: ' + ', '.join(f'{k} {v}' for k, v in sorted(Counter(
                   b['t'] for d in dias for b in d.bloques).items())),
               f'Enlaces: {compacto.count(chr(34) + "ref" + chr(34) + ":")}',
               f'Verificación de texto: {"sin diferencias" if not errores else f"{len(errores)} errores"}']
    detalle = resumen + ['', 'ERRORES'] + errores
    detalle += ['', 'DIFERENCIAS DE FECHA (impresa -> calculada)']
    detalle += [f'pág. {p}: "{a}" -> "{b}"' for p, a, b in informe['diferencias']]
    detalle += ['', 'DUDOSOS (sin enlace)'] + [f'{d}: {m}: …{t}…' for d, m, t in informe['dudosos']]
    detalle += ['', 'IMPLÍCITAS (resueltas por contexto)']
    detalle += [f'{d}: "{x}" -> {r}   …{t}…' for d, x, r, t in informe['implicitas']]
    detalle += ['', 'DESCARTADO'] + [f'pág. {p}: {m}: {t}' for p, m, t in informe['descartado']]
    detalle += ['También: marcas de corte, líneas decorativas, ilustraciones y códigos QR (dibujos e imágenes).']
    escribir(textos / f'{trimestre}-informe.txt', '\n'.join(detalle) + '\n')
    print('\n'.join(resumen))
    if errores or medidos != ESPERADO:
        sys.exit('Revisar el informe: los números no coinciden o falta texto.')


if __name__ == '__main__':
    main()
