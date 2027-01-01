// Convierte en el navegador el PDF oficial de un libro al mismo formato que libros/<planId>.json.
// Es la versión en JavaScript de scripts/pdf-a-libro.py: un cambio en uno va también en el otro.
// El PDF se lee en memoria: no se sube a ningún lado ni se guarda. pdf.js se carga recién al usarlo.
const LibroPDF = (function () {
    'use strict';

    const PDFJS = 'vendor/pdfjs/pdf.min.js';
    const TRABAJADOR = 'vendor/pdfjs/pdf.worker.min.js';
    const TAMANO_MAXIMO = 40 * 1024 * 1024;

    // Los dos libros que se reconocen, por lo que dice su portada (no por el nombre del archivo).
    const LIBROS = [
        { planId: 'patriarcas-profetas', titulo: 'Patriarcas y Profetas', anio: 1954, portada: /patriarcas\s+y\s+profetas/i },
        { planId: 'profetas-reyes', titulo: 'Profetas y Reyes', anio: 1957, portada: /profetas\s+y\s+reyes/i }
    ];
    const LOS_DOS = 'Patriarcas y Profetas (1954) o Profetas y Reyes (1957), en el PDF en castellano del White Estate';

    class Rechazo extends Error {}
    class Cancelado extends Error {}

    /* ---------- pdf.js ---------- */

    let carga = null;

    const guion = ruta => new Promise((resolver, rechazar) => {
        const nuevo = document.createElement('script');
        nuevo.src = ruta;
        nuevo.onload = resolver;
        nuevo.onerror = () => {
            nuevo.remove();
            rechazar(new Rechazo('No se pudo cargar el lector de PDF. Revisá la conexión y probá de nuevo.'));
        };
        document.head.append(nuevo);
    });

    function cargarPdfjs() {
        if (!carga) {
            carga = (async () => {
                await guion(PDFJS);
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = TRABAJADOR;
                // Abierta con file://, el navegador no permite el trabajador: se carga en la misma página.
                if (location.protocol === 'file:') await guion(TRABAJADOR);
                return window.pdfjsLib;
            })();
            carga.catch(() => { carga = null; });
        }
        return carga;
    }

    /* ---------- líneas de una página, como las entrega PyMuPDF ---------- */

    const LIGADURAS = { 'ﬁ': 'fi', 'ﬂ': 'fl', 'ﬀ': 'ff', 'ﬃ': 'ffi', 'ﬄ': 'ffl', '\u00a0': ' ', '\u00ad': '-' };
    const limpiar = texto => texto.replace(/[ﬁﬂﬀﬃﬄ\u00a0\u00ad]/g, c => LIGADURAS[c]).replace(/\s+/g, ' ');

    // "trozos": { x, base, medida, ancho, texto, negrita, ascendente }
    function lineasDePagina(trozos, n) {
        // Un renglón son los trozos sobre la misma línea de base.
        const renglones = [];
        trozos.forEach(trozo => {
            const renglon = renglones.find(r => Math.abs(r.base - trozo.base) < 0.5);
            if (renglon) renglon.trozos.push(trozo);
            else renglones.push({ base: trozo.base, trozos: [trozo] });
        });
        // El asterisco de una nota va volado: su línea de base queda apenas arriba de la de su renglón.
        for (let i = renglones.length - 1; i >= 0; i--) {
            const volado = renglones[i];
            if (!volado.trozos.every(trozo => trozo.medida < 12.5)) continue;
            const propio = renglones.find(r => r !== volado && r.base > volado.base && r.base - volado.base < 7
                && r.trozos.some(trozo => trozo.medida >= 12.5));
            if (!propio) continue;
            volado.trozos.forEach(trozo => { trozo.volado = true; });
            propio.trozos.push(...volado.trozos);
            renglones.splice(i, 1);
        }

        let lineas = [];
        const marcas = [];
        renglones.forEach(renglon => {
            renglon.trozos.sort((a, b) => a.x - b.x);
            // La marca de página va suelta en el margen: se separa antes de armar el renglón.
            const resto = renglon.trozos.filter(trozo => {
                const marca = /^\s*\[(\d+)\]\s*$/.exec(trozo.texto);
                if (!marca || !(trozo.x < 62 || trozo.x > 460)) return true;
                marcas.push([trozo.base - trozo.ascendente * trozo.medida, Number(marca[1])]);
                return false;
            });
            const llenos = resto.filter(trozo => trozo.texto.trim());
            if (!llenos.length) return;
            const primero = llenos[0];
            const medida = Math.max(...llenos.map(trozo => trozo.medida));
            const texto = limpiar(resto.map(trozo => trozo.texto).join('')).trim();
            let y = Math.min(...llenos.map(trozo => trozo.base - trozo.ascendente * trozo.medida));
            // Igual que PyMuPDF: el espacio que sigue a un asterisco volado tiene el tamaño del texto a la altura del
            // asterisco, y sube el borde del renglón. Ese borde se usa para separar párrafos, no para las marcas.
            resto.forEach((trozo, i) => {
                if (trozo.volado && /^\s/.test(resto[i + 1]?.texto || '')) y = Math.min(y, trozo.base - trozo.ascendente * medida);
            });
            if (y < 66 && medida < 12.5) return;
            if (y > 735 && /^[\dIVX ]+$/.test(texto)) return;
            // Para ubicar las marcas de página, lo volado no cuenta: vale la altura de lo que está sobre la línea de base.
            const yMarca = Math.min(...llenos.filter(trozo => !trozo.volado).map(trozo => trozo.base - trozo.ascendente * trozo.medida));
            lineas.push({ n, x: primero.x, y, yMarca: Number.isFinite(yMarca) ? yMarca : y, m: medida, negrita: primero.negrita, t: texto, marca: null });
        });
        lineas = lineas.sort((a, b) => Math.round(a.y) - Math.round(b.y) || a.x - b.x);

        const unidas = [];
        lineas.forEach(linea => {
            const anterior = unidas[unidas.length - 1];
            if (anterior && Math.abs(anterior.y - linea.y) < 5 && linea.x > anterior.x) anterior.t += ` ${linea.t}`;
            else unidas.push(linea);
        });

        marcas.forEach(([y, numero]) => {
            if (!unidas.length) return;
            const cerca = unidas.reduce((a, b) => (Math.abs(b.yMarca - y) < Math.abs(a.yMarca - y) ? b : a));
            if (Math.abs(cerca.yMarca - y) <= 5) {
                cerca.marca = numero;
            } else {
                // Entre dos bloques: la página nueva empieza en el que sigue.
                const arriba = unidas.filter(linea => linea.yMarca < y);
                if (arriba.length) arriba[arriba.length - 1].marcaFin = numero;
            }
        });
        return unidas;
    }

    async function trozosDePagina(pdfjs, documento, numero) {
        const pagina = await documento.getPage(numero);
        const contenido = await pagina.getTextContent();
        // Los nombres de las fuentes (para saber cuál es negrita) llegan con la lista de dibujo.
        if (Object.keys(contenido.styles).some(id => !pagina.commonObjs.has(id))) await pagina.getOperatorList();
        const alto = pagina.view[3];
        const trozos = contenido.items.filter(item => item.str).map(item => {
            const fuente = pagina.commonObjs.has(item.fontName) ? pagina.commonObjs.get(item.fontName) : null;
            return {
                x: item.transform[4], base: alto - item.transform[5], medida: Math.abs(item.transform[3]),
                texto: item.str, negrita: Boolean(fuente && String(fuente.name).includes('Medi')),
                ascendente: contenido.styles[item.fontName].ascent || 0.678
            };
        });
        pagina.cleanup();
        return trozos;
    }

    /* ---------- de líneas a bloques ---------- */

    function unir(a, b) {
        if (!a) return b;
        if (a.endsWith('—')) return a + b;
        if (a.endsWith('-')) {
            if (/\d-$/.test(a)) return a + b;
            return /^\p{Ll}/u.test(b) ? a.slice(0, -1) + b : a + b;
        }
        return `${a} ${b}`;
    }

    // Python cuenta las posiciones en caracteres y JavaScript en unidades UTF-16: en estos libros coinciden.
    const separada = (lineas, k) => lineas[k - 1].n === lineas[k].n && lineas[k].y - lineas[k - 1].y > 22;

    // Una línea con sangría de párrafo es verso si alterna con líneas más sangradas.
    function esVerso(lineas, k, ultimo) {
        const sigue = lineas[k + 1];
        const pegada = Boolean(sigue) && (sigue.n !== lineas[k].n || sigue.y - lineas[k].y < 22);
        if (pegada && sigue.x > 95 && sigue.x < 200 && sigue.m > 12.5 && !sigue.negrita) return true;
        if (ultimo.t !== 'v' || separada(lineas, k)) return false;
        return lineas[k - 1].n === lineas[k].n || !(pegada && sigue.x < 78);
    }

    function convertir(lineas) {
        const bloques = [];
        const pendientes = [];
        let notas = [];
        let dentro = false;
        let tituloAbierto = false;

        lineas.forEach((l, k) => {
            if (l.negrita && l.m > 16) {
                const t = l.t;
                const m = /^(Prefacio|Introducción—|Capítulo (\d+)—)(.*)$/.exec(t);
                if (/^(Apéndice|Índice)/.test(t)) {
                    dentro = false;
                    return;
                }
                if (m) {
                    dentro = true;
                    bloques.push(...notas);
                    notas = [];
                    bloques.push({ t: 'c', x: m[3] || 'Prefacio', n: m[2] ? Number(m[2]) : 0 });
                    tituloAbierto = true;
                    return;
                }
                if (dentro && tituloAbierto) {
                    bloques[bloques.length - 1].x = unir(bloques[bloques.length - 1].x, t);
                    return;
                }
            }
            tituloAbierto = false;
            if (!dentro) return;
            const ultimo = bloques[bloques.length - 1];
            if (l.m < 12.5) {
                if (l.t.startsWith('*')) notas.push({ t: 'n', x: l.t.slice(1).trim() });
                else if (notas.length) notas[notas.length - 1].x = unir(notas[notas.length - 1].x, l.t);
                else throw new Rechazo('Este PDF no tiene la disposición esperada.');
                return;
            }
            if (ultimo.t === 'c' && l.t.startsWith('Este capítulo está basado')) {
                bloques.push({ t: 'b', x: l.t });
                return;
            }
            if (ultimo.t === 'b' && l.x > 95) {
                ultimo.x = unir(ultimo.x, l.t);
                return;
            }
            let bloque;
            let inicio;
            if (l.x < 78) {
                if ('ps'.includes(ultimo.t)) {
                    bloque = ultimo;
                    inicio = ultimo.x.length;
                    bloque.x = unir(bloque.x, l.t);
                } else {
                    bloque = { t: 's', x: l.t };
                    inicio = 0;
                    bloques.push(bloque);
                }
            } else if (l.x < 95 && !esVerso(lineas, k, ultimo)) {
                bloque = { t: 'p', x: l.t };
                inicio = 0;
                bloques.push(bloque);
            } else if ('vf'.includes(ultimo.t) && !separada(lineas, k)) {
                bloque = ultimo;
                inicio = ultimo.x.length + 1;
                if (ultimo.t === 'v' && !/[a-záéíóúüñ]-$/.test(ultimo.x)) bloque.x += `\n${l.t}`;
                else bloque.x = unir(bloque.x, l.t);
            } else {
                bloque = { t: l.x > 200 ? 'f' : 'v', x: l.t };
                inicio = 0;
                bloques.push(bloque);
            }
            if (l.marcaFin) pendientes.push([l.marcaFin, bloque, bloque.x.length, null]);
            if (l.marca) pendientes.push([l.marca, bloque, inicio, bloque.x.length]);
        });
        bloques.push(...notas);
        return { bloques, pendientes };
    }

    // La marca señala la línea donde cambia la página. Si es la última del bloque, la página empieza en el siguiente.
    function ubicarPaginas(bloques, pendientes) {
        const indice = new Map(bloques.map((bloque, i) => [bloque, i]));
        const paginas = new Map();
        pendientes.forEach(([numero, bloque, inicio, fin]) => {
            const i = indice.get(bloque);
            if (fin === null || fin >= bloque.x.length - 1) {
                let j = i + 1;
                while (j < bloques.length && bloques[j].t === 'n') j++;
                paginas.set(numero, [Math.min(j, bloques.length - 1), 0]);
            } else {
                while (inicio > 0 && !/\s/.test(bloque.x[inicio - 1])) inicio--;
                paginas.set(numero, [i, inicio]);
            }
        });
        return paginas;
    }

    // Párrafos y versos que empiezan en la página.
    function nuevosEn(bloques, paginas, numero) {
        const [i, posicion] = paginas.get(numero);
        const [j, fin] = paginas.get(numero + 1) || [bloques.length, 0];
        const salida = [];
        for (let k = i; k < Math.min(j + (fin ? 1 : 0), bloques.length); k++) {
            if ('pv'.includes(bloques[k].t) && !(k === i && posicion)) salida.push(k);
        }
        return salida;
    }

    // Deduce de las lecturas del plan si la letra "a" cuenta el párrafo que viene de la página anterior.
    function baseDeLetras(bloques, paginas, referencias) {
        const plan = referencias.map(texto => /^[A-Z]{2} (\d+)([a-z]?)(?:-(\d+)([a-z]?))?$/.exec(texto))
            .filter(Boolean).map(m => [m[1], m[2], m[3] || '', m[4] || '']);
        const orden = letra => letra.charCodeAt(0) - 96;
        const maxima = new Map();
        plan.forEach(([a, la, b, lb]) => [[a, la], [b, lb]].forEach(([numero, letra]) => {
            if (letra && paginas.has(Number(numero))) {
                maxima.set(Number(numero), Math.max(maxima.get(Number(numero)) || 0, orden(letra)));
            }
        }));
        const finales = plan.slice(0, -1).filter(([a, la, b, lb], i) => (b ? lb : la)
            && Number(plan[i + 1][0]) === Number(b || a) + 1)
            .map(([a, la, b, lb]) => [Number(b || a), orden(lb || la)]);
        const cuenta = n => nuevosEn(bloques, paginas, n).length;
        const conResto = finales.filter(([n]) => paginas.has(n) && paginas.get(n)[1]);
        const con = conResto.filter(([n, l]) => cuenta(n) + 1 === l).length;
        const sin = conResto.filter(([n, l]) => cuenta(n) === l).length;
        const base = con > sin ? 1 : 0;
        const sueltas = new Set([...maxima].filter(([n, l]) => !base && paginas.get(n)[1] && cuenta(n) < l).map(([n]) => n));
        return numero => (sueltas.has(numero) ? 1 : base);
    }

    function armarLibro(lineas, referencias) {
        const { bloques, pendientes } = convertir(lineas);
        const titulo = bloques.findIndex(b => b.t === 'c' && b.x !== 'Prefacio');
        const incompleto = () => new Rechazo('Al PDF le faltan partes: no se pudo armar el libro completo. Bajalo de nuevo del White Estate.');
        if (titulo < 0) throw incompleto();
        const paginas = ubicarPaginas(bloques, pendientes);
        if (!paginas.has(5)) paginas.set(5, [0, 0]);
        paginas.set(11, [titulo, 0]);
        const base = baseDeLetras(bloques, paginas, referencias);
        const numeros = [...paginas.keys()].sort((a, b) => a - b);
        const enOrden = numeros.every((n, i) => {
            if (!i) return true;
            const [a, b] = [paginas.get(numeros[i - 1]), paginas.get(n)];
            return a[0] < b[0] || a[0] === b[0] && a[1] <= b[1];
        });
        for (let n = 11; n <= numeros[numeros.length - 1]; n++) if (!paginas.has(n)) throw incompleto();
        if (!enOrden) throw incompleto();
        return {
            bloques: bloques.map(b => (b.t === 'c' && b.n ? { t: b.t, x: b.x, n: b.n } : { t: b.t, x: b.x })),
            paginas: Object.fromEntries(numeros.map(n => [String(n), [...paginas.get(n), base(n)]]))
        };
    }

    /* ---------- reconocer y convertir un archivo ---------- */

    function reconocer(portada) {
        const libro = LIBROS.find(item => item.portada.test(portada));
        const titulo = portada.replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!libro) {
            throw new Rechazo(`Este PDF no es ninguno de los dos libros${titulo ? ` (empieza con “${titulo}”)` : ''}. Se necesita ${LOS_DOS}.`);
        }
        const anio = /\b(1[89]\d\d|20\d\d)\b/.exec(portada);
        if (!anio || Number(anio[1]) !== libro.anio || !/White/.test(portada)) {
            throw new Rechazo(`Es ${libro.titulo}, pero no la edición que usa el plan${anio ? ` (dice ${anio[1]})` : ''}. Se necesita la de ${libro.anio}, en el PDF del White Estate.`);
        }
        return libro;
    }

    /*
     * Devuelve { planId, libro }. "referencias(planId)" da las del plan ("PP 44", "PR 15b-17a").
     * "avance(pagina, total)" se llama por página; "senal" es un AbortSignal para cancelar.
     */
    async function leer(fichero, { referencias, avance = () => {}, senal }) {
        const seguir = () => { if (senal?.aborted) throw new Cancelado(); };
        if (fichero.size > TAMANO_MAXIMO) throw new Rechazo(`El PDF pesa más de 40 MB. Se necesita ${LOS_DOS}.`);
        const pdfjs = await cargarPdfjs();
        seguir();
        const datos = new Uint8Array(await fichero.arrayBuffer());
        const tarea = pdfjs.getDocument({ data: datos, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
        const cortar = () => tarea.destroy();
        senal?.addEventListener('abort', cortar);
        try {
            const documento = await tarea.promise;
            const total = documento.numPages;
            // La portada está en las primeras páginas: se mira antes de leer todo.
            let portada = '';
            for (let n = 1; n <= Math.min(4, total) && !portada.trim(); n++) {
                portada = (await trozosDePagina(pdfjs, documento, n)).map(t => t.texto).join(' ');
                seguir();
            }
            if (!portada.trim()) throw new Rechazo(`El PDF no tiene texto (¿es un escaneo?). Se necesita ${LOS_DOS}.`);
            const { planId } = reconocer(portada);
            const lineas = [];
            let ultimaPausa = performance.now();
            for (let n = 1; n <= total; n++) {
                lineas.push(...lineasDePagina(await trozosDePagina(pdfjs, documento, n), n - 1));
                seguir();
                avance(n, total);
                // Sin trabajador (file://) hay que soltar la página de a ratos para que responda.
                if (performance.now() - ultimaPausa > 50) {
                    await new Promise(resolver => setTimeout(resolver, 0));
                    ultimaPausa = performance.now();
                    seguir();
                }
            }
            return { planId, libro: armarLibro(lineas, referencias(planId)) };
        } catch (error) {
            if (senal?.aborted || error instanceof Cancelado) throw new Cancelado();
            if (error instanceof Rechazo) throw error;
            if (error?.name === 'PasswordException') throw new Rechazo(`El PDF tiene contraseña. Se necesita el PDF original, sin contraseña: ${LOS_DOS}.`);
            if (error?.name === 'InvalidPDFException') throw new Rechazo('El archivo está dañado o no es un PDF. Bajalo de nuevo del White Estate.');
            console.warn('No se pudo convertir el PDF', error);
            throw new Rechazo('No se pudo leer el PDF. Puede estar dañado: bajalo de nuevo del White Estate.');
        } finally {
            senal?.removeEventListener('abort', cortar);
            tarea.destroy();
        }
    }

    return { leer, Rechazo, Cancelado };
})();
