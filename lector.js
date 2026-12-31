const Libros = (function () {
    'use strict';

    const REFERENCIA = /^[A-Z]{2} (\d+)([a-z]?)(?:-(\d+)([a-z]?))?$/;
    const cargas = {};

    function cargar(planId) {
        const propio = Material.libro(planId);
        if (propio) return Promise.resolve(propio);
        if (!cargas[planId]) {
            cargas[planId] = new Promise((resolver, rechazar) => {
                const guion = document.createElement('script');
                guion.src = `libros/${encodeURIComponent(planId)}.js`;
                guion.onload = () => {
                    const libro = window.LIBROS && window.LIBROS[planId];
                    if (libro) resolver(libro);
                    else rechazar(new Error('formato'));
                };
                guion.onerror = () => rechazar(new Error('carga'));
                document.head.append(guion);
            });
            cargas[planId].catch(() => { delete cargas[planId]; });
        }
        return cargas[planId];
    }

    function analizar(referencia) {
        const partes = REFERENCIA.exec(String(referencia || '').trim());
        if (!partes) return null;
        const desde = Number(partes[1]);
        return partes[3]
            ? { desde, letraDesde: partes[2], hasta: Number(partes[3]), letraHasta: partes[4] }
            : { desde, letraDesde: partes[2], hasta: desde, letraHasta: partes[2] };
    }

    const antes = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

    // Comienzo del párrafo número "salto" (0 = letra a) contado desde una página.
    function parrafo(libro, pagina, salto) {
        const [bloque, posicion, base] = libro.paginas[pagina];
        let restan = salto;
        if (posicion > 0 && base === 1) {
            if (restan === 0) return [bloque, posicion];
            restan--;
        }
        for (let i = posicion > 0 ? bloque + 1 : bloque; i < libro.bloques.length; i++) {
            if (!'pv'.includes(libro.bloques[i].t)) continue;
            if (restan === 0) return [i, 0];
            restan--;
        }
        return [libro.bloques.length, 0];
    }

    function comienzo(libro, pagina, letra) {
        if (!libro.paginas[pagina]) return null;
        if (!letra) return libro.paginas[pagina].slice(0, 2);
        const [bloque, posicion] = parrafo(libro, pagina, letra.charCodeAt(0) - 97);
        let i = bloque;
        // El título del capítulo se lee con su primer párrafo.
        while (posicion === 0 && i > 0 && 'cb'.includes(libro.bloques[i - 1].t)) i--;
        return [i, posicion];
    }

    function final(libro, pagina, letra) {
        if (!libro.paginas[pagina]) return null;
        if (letra) return parrafo(libro, pagina, letra.charCodeAt(0) - 96);
        const siguiente = libro.paginas[pagina + 1];
        return siguiente ? siguiente.slice(0, 2) : [libro.bloques.length, 0];
    }

    // Devuelve { inicio, fin } como [bloque, posición]; el fin no se incluye.
    // Si la lectura siguiente es contigua, termina donde empieza ella: no quedan huecos ni repeticiones.
    function rango(libro, referencia, referenciaSiguiente) {
        const actual = analizar(referencia);
        if (!actual) return null;
        const inicio = comienzo(libro, actual.desde, actual.letraDesde);
        let fin = final(libro, actual.hasta, actual.letraHasta);
        if (!inicio || !fin) return null;

        const proxima = analizar(referenciaSiguiente);
        if (proxima && proxima.desde - actual.hasta >= 0 && proxima.desde - actual.hasta <= 1) {
            const tope = comienzo(libro, proxima.desde, proxima.letraDesde);
            if (tope && antes(inicio, tope)) fin = tope;
        }
        return antes(inicio, fin) ? { inicio, fin } : null;
    }

    return { cargar, analizar, rango };
})();

const VistaLibro = (function () {
    'use strict';

    const CLASES = { b: 'libro__base', v: 'libro__verso', f: 'libro__fuente', n: 'libro__nota' };

    function crear(libro) {
        const raiz = document.createElement('div');
        raiz.className = 'libro';
        const cortes = new Map();
        for (const [pagina, [bloque, posicion]] of Object.entries(libro.paginas)) {
            if (!cortes.has(bloque)) cortes.set(bloque, []);
            cortes.get(bloque).push([posicion, Number(pagina)]);
        }
        cortes.forEach(lista => lista.sort((a, b) => a[0] - b[0] || a[1] - b[1]));

        function numeroDePagina(pagina) {
            const numero = document.createElement('span');
            numero.className = 'libro__pagina';
            numero.textContent = pagina;
            numero.setAttribute('role', 'note');
            numero.setAttribute('aria-label', `Página ${pagina}.`);
            return numero;
        }

        // Escribe el tramo [desde, hasta) de un bloque, con los números de página en su lugar.
        function llenar(elemento, i, desde = 0, hasta = Infinity) {
            const texto = libro.bloques[i].x;
            const tope = Math.min(hasta, texto.length);
            let cursor = desde;
            for (const [posicion, pagina] of cortes.get(i) || []) {
                if (posicion < desde || posicion >= tope) continue;
                elemento.append(texto.slice(cursor, posicion));
                elemento.append(numeroDePagina(pagina));
                cursor = posicion;
            }
            elemento.append(texto.slice(cursor, tope));
        }

        const nodos = libro.bloques.map((bloque, i) => {
            const elemento = document.createElement(bloque.t === 'c' ? 'h3' : 'p');
            if (CLASES[bloque.t]) elemento.className = CLASES[bloque.t];
            if (bloque.t === 'c') {
                elemento.tabIndex = -1;
                const rotuloCapitulo = document.createElement('span');
                rotuloCapitulo.className = 'libro__capitulo';
                if (bloque.n) rotuloCapitulo.append(`Capítulo ${bloque.n} `);
                (cortes.get(i) || []).forEach(([, pagina]) => rotuloCapitulo.append(numeroDePagina(pagina)));
                elemento.append(rotuloCapitulo, bloque.x);
                return elemento;
            }
            llenar(elemento, i);
            return elemento;
        });
        raiz.append(...nodos);

        let deshacer = [];

        function limpiar() {
            deshacer.reverse().forEach(accion => accion());
            deshacer = [];
        }

        function rotulo(clase, texto) {
            const elemento = document.createElement('p');
            elemento.className = clase;
            elemento.textContent = texto;
            deshacer.push(() => elemento.remove());
            return elemento;
        }

        // Resalta el rango y devuelve el rótulo de inicio. Un párrafo cortado por el rango se divide en dos.
        function resaltar({ inicio, fin }, textoInicio, textoFin) {
            limpiar();
            const marcaInicio = rotulo('libro__inicio', textoInicio);
            marcaInicio.tabIndex = -1;
            const marcaFin = rotulo('libro__fin', textoFin);
            const ultimo = fin[1] > 0 ? fin[0] : fin[0] - 1;

            for (let i = inicio[0]; i <= ultimo; i++) {
                const original = nodos[i];
                const desde = i === inicio[0] ? inicio[1] : 0;
                const hasta = i === fin[0] ? fin[1] : Infinity;
                if (desde === 0 && hasta === Infinity) {
                    original.classList.add('en-lectura');
                    deshacer.push(() => original.classList.remove('en-lectura'));
                    if (i === inicio[0]) original.before(marcaInicio);
                    if (i === ultimo) original.after(marcaFin);
                    continue;
                }
                const partes = [];
                const parte = (a, b, resaltada) => {
                    const elemento = original.cloneNode(false);
                    llenar(elemento, i, a, b);
                    if (a > 0) elemento.classList.add('libro__sigue');
                    if (resaltada) elemento.classList.add('en-lectura');
                    partes.push(elemento);
                };
                if (desde > 0) parte(0, desde, false);
                if (i === inicio[0]) partes.push(marcaInicio);
                parte(desde, hasta, true);
                if (i === ultimo) partes.push(marcaFin);
                if (hasta !== Infinity) parte(hasta, Infinity, false);
                original.replaceWith(...partes);
                deshacer.push(() => {
                    partes[0].before(original);
                    partes.forEach(elemento => elemento.remove());
                });
            }
            return marcaInicio;
        }

        const capitulos = libro.bloques
            .map((bloque, i) => ({ bloque, i }))
            .filter(({ bloque }) => bloque.t === 'c')
            .map(({ bloque, i }) => ({ titulo: bloque.x, numero: bloque.n || 0, nodo: nodos[i] }));

        return { raiz, capitulos, limpiar, resaltar, nodos };
    }

    return { crear };
})();
