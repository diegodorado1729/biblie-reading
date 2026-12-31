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

    /* ---------- buscador ---------- */

    // Abreviaturas habituales, además de las del índice. En los libros numerados van sin el número.
    // Solo las usa el buscador: las citas de los planes y la lección se resuelven con las del índice.
    const HABITUALES = {
        genesis: 'gn gen ge', exodo: 'ex exo', levitico: 'lv lev le', numeros: 'nm num nu', deuteronomio: 'dt deut deu',
        josue: 'jos', jueces: 'jue jc', rut: 'rt', samuel: 's sa sam sm', reyes: 'r re rey', cronicas: 'cr cro cron',
        esdras: 'esd', nehemias: 'ne neh', ester: 'est', job: 'jb', salmos: 'sal salmo slm', proverbios: 'pr pro prov prv',
        eclesiastes: 'ec ecl ecle', cantares: 'cnt cant ct cantardeloscantares', isaias: 'is isa', jeremias: 'jr jer',
        lamentaciones: 'lm lam', ezequiel: 'ez eze ezeq', daniel: 'da dn dan', oseas: 'os', joel: 'jl', amos: 'am',
        abdias: 'ab abd', jonas: 'jon', miqueas: 'mi miq', nahum: 'na nah', habacuc: 'hab', sofonias: 'so sof',
        hageo: 'ag hag', zacarias: 'za zac', malaquias: 'ml mal', mateo: 'mt mat', marcos: 'mr mc mar mrc',
        lucas: 'lc lu luc', juan: 'jn jua', hechos: 'hch hech hec hc', romanos: 'ro rom rm', corintios: 'co cor',
        galatas: 'ga gal', efesios: 'ef efe', filipenses: 'fil flp filip', colosenses: 'col', tesalonicenses: 'ts tes tesa',
        timoteo: 'ti tim tm', tito: 'tit tt', filemon: 'flm filem', hebreos: 'he heb hb', santiago: 'stg stgo sant snt',
        pedro: 'p pe ped', judas: 'jud jd', apocalipsis: 'ap apo apoc revelacion'
    };
    let fichas = null;

    const compacto = texto => normalizar(texto).replace(/ /g, '');

    function prepararFichas() {
        if (fichas) return;
        preparar();
        fichas = libros.map(libro => {
            const completo = compacto(libro.nombre);
            const numero = /^[1-3]/.exec(completo)?.[0] || '';
            const base = completo.slice(numero.length);
            const cortas = [base, ...libro.abreviaturas.map(compacto), ...(HABITUALES[base] || '').split(' ').filter(Boolean)];
            return { libro, numero, base, completo, cortas, alias: new Set(cortas.map(corta => numero + corta)) };
        });
    }

    // Libros que corresponden a lo escrito. Más de uno: es ambiguo.
    function candidatos(numero, nombre) {
        prepararFichas();
        const exactos = fichas.filter(f => f.alias.has(numero + nombre));
        if (exactos.length) return exactos.map(f => f.libro);
        if (numero) return nombre.length < 2 ? [] : fichas.filter(f => f.completo.startsWith(numero + nombre)).map(f => f.libro);
        return fichas.filter(f => f.numero && f.cortas.includes(nombre) || nombre.length >= 2 && f.base.startsWith(nombre)).map(f => f.libro);
    }

    // "1co 13:4", "juan 3.16", "stgo 1" -> { libros, resto }. El resto queda como lo entiende analizar().
    function buscar(texto) {
        const limpio = normalizar(String(texto).replace(/(\d)\s*\.\s*(?=\d)/g, '$1:'));
        const partes = /^([1-3])?\s*([a-z][a-z ]*?)\s*(\d.*)?$/.exec(limpio);
        if (!partes) return null;
        const encontrados = candidatos(partes[1] || '', partes[2].replace(/ /g, ''));
        return encontrados.length ? { libros: encontrados, resto: partes[3] || '' } : null;
    }

    const todos = () => { preparar(); return libros; };
    const libro = id => todos().find(item => item.id === id) || null;

    return { version, analizar, buscar, capituloVecino, cargar, libros: todos, libro };
})();
