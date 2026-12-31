// Citas bíblicas: las interpreta con los nombres y la numeración de biblia/rv1909/indice.js
// y carga el texto de cada libro solo cuando hace falta (con <script>, para que funcione con file://).
const Biblia = (function () {
    'use strict';

    const version = window.BIBLIA_VERSIONES[0];
    const cargas = {};
    let libros = null;
    let porNombre = null;

    const normalizar = texto => texto.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[.\s]+/g, ' ').trim();

    function preparar() {
        if (libros) return;
        libros = window[version.indice].map(([archivo, nombre, abreviaturas, versiculos], orden) => ({ id: archivo, archivo, nombre, abreviaturas, versiculos, orden }));
        porNombre = new Map();
        libros.forEach(libro => {
            const numero = /^([1-3]) /.exec(libro.nombre);
            [libro.nombre, ...libro.abreviaturas.map(a => (numero ? `${numero[1]} ${a}` : a))]
                .forEach(nombre => porNombre.set(normalizar(nombre), libro));
        });
    }

    const versiculoValido = (libro, c, v) => c >= 1 && c <= libro.versiculos.length && v >= 1 && v <= libro.versiculos[c - 1];

    // Partes separadas por coma dentro de un mismo libro. Devuelve los pasajes, o null si algo no existe.
    function analizarResto(libro, resto) {
        const pasajes = [];
        let actual = null;
        let capitulo = null; // capítulo en curso cuando lo que sigue a una coma son versículos
        for (const parte of resto.split(',').map(p => p.trim().replace(/(\d)[abc]\b/g, '$1'))) {
            let m = /^(\d+):(\d+)(?:\s*[-–—]\s*(?:(\d+):)?(\d+))?$/.exec(parte);
            const soloVersiculos = !m && capitulo !== null && /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(parte);
            if (m || soloVersiculos) {
                const [c1, v1, c2, v2] = m
                    ? [+m[1], +m[2], +(m[3] || m[1]), +(m[4] || m[2])]
                    : [capitulo, +soloVersiculos[1], capitulo, +(soloVersiculos[2] || soloVersiculos[1])];
                if (!versiculoValido(libro, c1, v1) || !versiculoValido(libro, c2, v2) || c2 < c1 || c2 === c1 && v2 < v1) return null;
                if (!actual || actual.desde !== c1 || actual.hasta !== c2 || !actual.rangos.length) {
                    actual = { libro, desde: c1, hasta: c2, rangos: [] };
                    pasajes.push(actual);
                }
                actual.rangos.push([c1, v1, c2, v2]);
                capitulo = c2;
                continue;
            }
            m = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(parte);
            if (!m) return null;
            const [desde, hasta] = [+m[1], +(m[2] || m[1])];
            if (desde < 1 || hasta < desde || hasta > libro.versiculos.length) return null;
            actual = { libro, desde, hasta, rangos: [] };
            pasajes.push(actual);
            capitulo = null;
        }
        return pasajes;
    }

    function etiquetaDe({ libro, desde, hasta }, resto) {
        const nombre = libro.nombre === 'Salmos' && desde === hasta ? 'Salmo' : libro.nombre;
        return resto ? `${nombre} ${resto}` : nombre;
    }

    // "Sal 65-66; 68-71; 77" -> pasajes con { libro, desde, hasta (capítulos), rangos, etiqueta }.
    // Devuelve null si alguna parte no se puede resolver.
    function analizar(cita) {
        preparar();
        const salida = [];
        let libro = null;
        for (const trozo of String(cita).split(';').map(t => t.trim()).filter(Boolean)) {
            const conNombre = /^((?:[1-3]\s*)?[^\d:;,]*[^\d:;,\s.])\.?\s*(.*)$/.exec(trozo);
            let resto = trozo;
            if (conNombre) {
                libro = porNombre.get(normalizar(conNombre[1])) || null;
                resto = conNombre[2].trim();
            }
            if (!libro) return null;
            const unico = libro.versiculos.length === 1;
            let aResolver = resto;
            if (!resto) {
                if (!unico) return null;
                aResolver = '1';
            } else if (unico && !resto.includes(':') && resto !== '1') {
                aResolver = `1:${resto}`;
            }
            const pasajes = analizarResto(libro, aResolver);
            if (!pasajes) return null;
            pasajes.forEach(pasaje => {
                const texto = pasajes.length === 1 ? resto
                    : pasaje.rangos.length ? `${pasaje.desde}:${pasaje.rangos.map(r => (r[1] === r[3] ? r[1] : `${r[1]}-${r[3]}`)).join(', ')}`
                        : `${pasaje.desde}${pasaje.hasta > pasaje.desde ? `-${pasaje.hasta}` : ''}`;
                salida.push({ ...pasaje, etiqueta: etiquetaDe(pasaje, texto) });
            });
        }
        return salida.length ? salida : null;
    }

    function capituloVecino({ libro, capitulo }, paso) {
        preparar();
        const c = capitulo + paso;
        if (c >= 1 && c <= libro.versiculos.length) return { libro, capitulo: c };
        const otro = libros[libro.orden + paso];
        return otro ? { libro: otro, capitulo: paso > 0 ? 1 : otro.versiculos.length } : null;
    }

    function cargar(libro) {
        const { archivo } = libro;
        if (!cargas[archivo]) {
            cargas[archivo] = new Promise((resolver, rechazar) => {
                const guion = document.createElement('script');
                guion.src = `${version.carpeta}/${archivo}.js`;
                const fallar = motivo => {
                    guion.remove();
                    delete cargas[archivo];
                    rechazar(new Error(motivo));
                };
                guion.onload = () => {
                    const texto = window[version.textos] && window[version.textos][archivo];
                    if (texto) resolver(texto);
                    else fallar('formato');
                };
                guion.onerror = () => fallar('carga');
                document.head.append(guion);
            });
        }
        return cargas[archivo];
    }

    const todos = () => { preparar(); return libros; };
    const libro = id => todos().find(item => item.id === id) || null;
    const libroPorNombre = texto => { preparar(); return porNombre.get(normalizar(String(texto))) || null; };

    return { version, analizar, capituloVecino, cargar, libros: todos, libro, libroPorNombre };
})();
