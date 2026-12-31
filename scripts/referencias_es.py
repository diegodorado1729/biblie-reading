"""Detecta referencias bíblicas en texto en español y las valida contra biblia_es.TABLA.

Un Resolutor se usa para un día: recuerda el último libro y capítulo citados para completar
"8:21", "vers. 32" o "cap. 8". Lo que no se puede resolver queda en `dudosos`, sin enlace.
"""
import re

from biblia_es import TABLA

LIBROS = {}
ALIAS = {}
for fila in TABLA.strip().split('\n'):
    nombre, abreviaturas, versiculos = fila.split('|')
    LIBROS[nombre] = [int(v) for v in versiculos.split(',')]
    numero, base = (nombre[0], nombre[2:]) if nombre[0].isdigit() else ('', nombre)
    for alias in [base, *abreviaturas.split()]:
        ALIAS[(numero, alias.lower())] = nombre

_ALIAS = '|'.join(sorted({re.escape(a) for _, a in ALIAS}, key=len, reverse=True))
RAYA = '[-‐‑–—]'
LIBRO = re.compile(rf'(?<![\w])(?:([123])\s)?({_ALIAS})(?![\w])\.?\s?(?=\d)', re.IGNORECASE)
ITEM = re.compile(rf'(\d{{1,3}})(?::(\d{{1,3}})(?:{RAYA}(\d{{1,3}})(?::(\d{{1,3}}))?)?|{RAYA}(\d{{1,3}}))?(?![\d])')
SUELTA = re.compile(r'(?<![\d:.,])(?=\d{1,3}:\d)')
VERS = re.compile(r'(?<![\w])(?:vers\.|versículos?)\s+(?=\d)', re.IGNORECASE)
CAP = re.compile(r'(?<![\w])(?:cap\.|capítulos?)\s+(?=\d)', re.IGNORECASE)
RANGO = re.compile(rf'(\d{{1,3}})(?:{RAYA}(\d{{1,3}}))?(?!\d|:\d)')
SEPARADOR = re.compile(r'\s*[;,]\s*(?:y\s+)?|\s+y\s+')
# Un número sin ":" solo continúa una referencia si detrás no sigue una frase.
FIN = re.compile(r'\s*(?:$|[)\];.,:?!»”—–]|y\s|del\s+cap)')
# Tras "versículo, N" el número es otro versículo aunque siga la frase, salvo que cuente otra cosa.
UNIDAD = re.compile(r'\s*(?:%|(?:por\s+ciento|mil|millones|veces|años|meses|semanas|días|horas|siglos|tardes|mañanas|personas'
                    r'|reyes|reinos|cuernos|capítulos|versículos)(?![\w]))|\.\d{3}', re.IGNORECASE)


def otro_versiculo(separador, texto, fin):
    """¿El número que termina en "fin" va tras una coma y no cuenta otra cosa?"""
    return ',' in separador and 'y' not in separador and not UNIDAD.match(texto, fin)


class Resolutor:
    def __init__(self, correcciones=()):
        # {fragmento del texto: (libro, capítulo)} para lo que el contexto no resuelve bien.
        self.correcciones = dict(correcciones)
        self.usadas = set()
        self.libro = None
        self.capitulo = None
        self.dudosos = []
        self.implicitas = []

    def _valido(self, libro, c, v=None, c2=None, v2=None):
        capitulos = LIBROS[libro]
        if not 1 <= c <= len(capitulos):
            return False
        if v is not None and not 1 <= v <= capitulos[c - 1]:
            return False
        if c2 is not None:
            if not c <= c2 <= len(capitulos):
                return False
            if v2 is not None and not 1 <= v2 <= capitulos[c2 - 1]:
                return False
            if c2 == c and v is not None and v2 is not None and v2 < v:
                return False
        return True

    def _item(self, libro, m):
        """Devuelve (ref, capítulo final, tenía versículos) o None si no existe."""
        c, v, a, b, cfin = (int(g) if g else None for g in m.groups())
        if len(LIBROS[libro]) == 1 and v is None:
            if not self._valido(libro, 1, c, 1 if cfin else None, cfin):
                return None
            return f'{libro} {c}' + (f'-{cfin}' if cfin else ''), 1, True
        if v is None:
            if not self._valido(libro, c, c2=cfin):
                return None
            return f'{libro} {c}' + (f'-{cfin}' if cfin else ''), cfin or c, False
        if b is not None:
            if not self._valido(libro, c, v, a, b):
                return None
            return f'{libro} {c}:{v}-{a}:{b}', a, True
        if not self._valido(libro, c, v, c if a else None, a):
            return None
        return f'{libro} {c}:{v}' + (f'-{a}' if a else ''), c, True

    def buscar(self, texto):
        """Lista de (inicio, fin, ref) sin solapes, en orden."""
        hallados = []
        i = 0
        while i < len(texto):
            candidatos = []
            for tipo, patron in (('libro', LIBRO), ('suelta', SUELTA), ('vers', VERS), ('cap', CAP)):
                m = patron.search(texto, i)
                if m:
                    candidatos.append((m.start(), tipo, m))
            if not candidatos:
                break
            inicio, tipo, m = min(candidatos, key=lambda c: c[0])
            if tipo in ('vers', 'cap'):
                for fragmento, (libro, capitulo) in self.correcciones.items():
                    k = texto.find(fragmento)
                    if k >= 0 and k <= inicio < k + len(fragmento):
                        self.libro, self.capitulo = libro, capitulo
                        self.usadas.add(fragmento)
            if tipo == 'libro':
                nombre = ALIAS.get((m[1] or '', m[2].lower()))
                if nombre is None:
                    i = m.start(2) + len(m[2]) if not m[1] else m.start(2)
                    continue
                i = self._cadena(texto, inicio, m.end(), nombre, hallados)
            elif tipo == 'suelta':
                if self.libro is None:
                    self.dudosos.append((texto, inicio, 'capítulo:versículo sin libro en el contexto'))
                    i = ITEM.match(texto, inicio).end()
                    continue
                antes = len(hallados)
                i = self._cadena(texto, inicio, inicio, self.libro, hallados)
                self.implicitas += [(texto, a, b, r) for a, b, r in hallados[antes:antes + 1]]
            elif tipo == 'vers':
                i = self._versiculos(texto, inicio, m.end(), hallados)
            else:
                i = self._capitulos(texto, inicio, m.end(), hallados)
        return hallados

    def _cadena(self, texto, inicio, pos, libro, hallados):
        m = ITEM.match(texto, pos)
        item = m and self._item(libro, m)
        if not item:
            self.dudosos.append((texto, inicio, f'no existe en {libro}'))
            return m.end() if m else pos + 1
        ref, capitulo, con_versiculos = item
        hallados.append((inicio, m.end(), ref))
        self.libro, self.capitulo = libro, capitulo
        fin = m.end()
        while True:
            sep = SEPARADOR.match(texto, fin)
            if not sep or LIBRO.match(texto, sep.end()):
                break
            m = ITEM.match(texto, sep.end())
            if not m:
                break
            if m[2] is not None:
                item = self._item(libro, m)
            elif ';' in sep[0] and con_versiculos:
                break
            elif UNIDAD.match(texto, m.end()):
                break
            elif not (con_versiculos and otro_versiculo(sep[0], texto, m.end())) \
                    and not FIN.match(texto, m.end()) and (con_versiculos or 'y' not in sep[0]):
                break
            elif con_versiculos:
                v, a = int(m[1]), int(m[5]) if m[5] else None
                if not self._valido(libro, capitulo, v, capitulo if a else None, a):
                    self.dudosos.append((texto, m.start(), f'versículo inexistente en {libro} {capitulo}'))
                    break
                item = f'{libro} {capitulo}:{v}' + (f'-{a}' if a else ''), capitulo, True
            else:
                item = self._item(libro, m)
            if not item:
                self.dudosos.append((texto, m.start(), f'no existe en {libro}'))
                break
            ref, capitulo, con_versiculos = item
            hallados.append((m.start(), m.end(), ref))
            self.capitulo = capitulo
            fin = m.end()
        return fin

    def _versiculos(self, texto, inicio, pos, hallados):
        m = ITEM.match(texto, pos)
        if m and m[2] is not None:
            return pos
        primero = True
        separador = ''
        while True:
            m = RANGO.match(texto, pos)
            if not m or (not primero and (UNIDAD.match(texto, m.end())
                    or not (otro_versiculo(separador, texto, m.end()) or FIN.match(texto, m.end())))):
                return pos
            v, a = int(m[1]), int(m[2]) if m[2] else None
            desde = inicio if primero else m.start()
            if self.libro is None or self.capitulo is None or not self._valido(
                    self.libro, self.capitulo, v, self.capitulo if a else None, a):
                self.dudosos.append((texto, desde, 'versículo sin capítulo claro'))
                return m.end()
            ref = f'{self.libro} {self.capitulo}:{v}' + (f'-{a}' if a else '')
            hallados.append((desde, m.end(), ref))
            if primero:
                self.implicitas.append((texto, desde, m.end(), ref))
            primero = False
            sep = SEPARADOR.match(texto, m.end())
            if not sep or LIBRO.match(texto, sep.end()):
                return m.end()
            pos = sep.end()
            separador = sep[0]

    def _capitulos(self, texto, inicio, pos, hallados):
        primero = True
        while True:
            m = RANGO.match(texto, pos)
            if not m:
                return pos
            c, fin = int(m[1]), int(m[2]) if m[2] else None
            desde = inicio if primero else m.start()
            if self.libro is None or not self._valido(self.libro, c, c2=fin):
                self.dudosos.append((texto, desde, 'capítulo sin libro claro'))
                return m.end()
            ref = f'{self.libro} {c}' + (f'-{fin}' if fin else '')
            hallados.append((desde, m.end(), ref))
            self.capitulo = fin or c
            if primero:
                self.implicitas.append((texto, desde, m.end(), ref))
            primero = False
            sep = re.compile(r'\s*,\s*|\s+y\s+(?:el\s+)?').match(texto, m.end())
            if not sep or not RANGO.match(texto, sep.end()):
                return m.end()
            pos = sep.end()
