#!/usr/bin/env python3
"""Recorta y trata las imágenes de la portada y genera los WebP de img/portada/.
Uso: python3 scripts/portada.py <carpeta-con-los-originales>   (encuentro, sabatica, biblia y libros en .jpg)
Los originales se bajan de Wikimedia Commons; autor, licencia y enlace están en secciones.js."""
import io, os, sys
from PIL import Image, ImageEnhance

# Recorte 3:2 como fracción del original: (izquierda, arriba, ancho). El alto sale del ancho.
RECORTES = {
    'encuentro': (0.0, 0.0665, 1.0),     # Biblia y hojas
    'sabatica': (0.275, 0.225, 0.725),   # manos y Biblia, sin el teléfono
    'biblia': (0.040, 0.062, 0.920),     # sin las anotaciones de arriba ni la signatura
    'libros': (0.0, 0.055, 0.885),       # sin las letras del estante
}
TAMANOS = [(960, 640), (480, 320)]
LIMITE = 120_000

def tratar(imagen):
    """El mismo tratamiento para las cuatro: menos saturación y un velo azul del acento."""
    imagen = ImageEnhance.Color(imagen).enhance(0.62)
    imagen = ImageEnhance.Contrast(imagen).enhance(1.04)
    return Image.blend(imagen, Image.new('RGB', imagen.size, (38, 62, 104)), 0.12)

origen = sys.argv[1]
destino = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'img', 'portada')
os.makedirs(destino, exist_ok=True)
for nombre, (izquierda, arriba, ancho) in RECORTES.items():
    original = Image.open(os.path.join(origen, f'{nombre}.jpg')).convert('RGB')
    w = round(original.width * ancho)
    h = round(w * 2 / 3)
    x, y = round(original.width * izquierda), round(original.height * arriba)
    assert x + w <= original.width and y + h <= original.height, (nombre, 'el recorte se sale de la imagen')
    recorte = original.crop((x, y, x + w, y + h))
    for tamano in TAMANOS:
        final = tratar(recorte.resize(tamano, Image.LANCZOS))
        for calidad in range(82, 30, -4):
            datos = io.BytesIO()
            final.save(datos, 'WEBP', quality=calidad, method=6)
            if datos.tell() <= LIMITE:
                break
        assert datos.tell() <= LIMITE, (nombre, tamano, datos.tell())
        with open(os.path.join(destino, f'{nombre}-{tamano[0]}.webp'), 'wb') as salida:
            salida.write(datos.getvalue())
        print(f'{nombre}-{tamano[0]}.webp  {datos.tell() / 1000:.0f} KB  calidad {calidad}')
