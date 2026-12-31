// Formato guardado de la Escuela Sabática. Funciones puras: sin DOM ni almacenamiento.
//
// Una clave por lección, "escuela:<trimestre>:<lección>":
//   { v: 1, elementos: { <id>: elemento } }
// Cada elemento lleva "ts" (fecha de cambio, en ms). Borrar deja una marca, para que la
// combinación no resucite lo borrado.
//
// Los elementos con texto pueden llevar además:
//   anc    ts de sus versiones anteriores que salieron o entraron en un respaldo (máximo 20)
//   resp   la versión actual salió o entró en un respaldo: al editarla, su ts pasa a "anc"
// Con "anc" se distingue una continuación (gana la descendiente) de un conflicto (quedan los dos textos).
//
//   r:<campo>:<huella>   respuesta        { texto, ts }           borrada: texto ""
//   dia:<sab…vie|mae>    nota del día     { texto, ts }           borrada: texto ""   ("mae": maestros)
//   estudiado:<sab…vie>  día estudiado    { hecho, ts }
//   n:<uid>              nota de párrafo  { bloque, huella, texto, ts }
//   s:<uid>              subrayado        { bloque, huella, inicio, fin, fragmento, ts, borrado? }
//
// "bloque" y "huella" son los del JSON de texto; "inicio" y "fin" son posiciones en el texto canónico
// del bloque y "fragmento" permite comprobar que siguen apuntando a lo mismo.
const EscuelaFormato = (function () {
    'use strict';

    const VERSION = 1;
    const DIAS = ['sab', 'dom', 'lun', 'mar', 'mie', 'jue', 'vie'];
    const CLAVE = /^escuela:(\d{4}-[1-4]):([1-9]\d?)$/;
    const LARGO_MAXIMO = 100000;
    const MAXIMO_ANCESTROS = 20;
    const DIA = `(${DIAS.join('|')})`;
    // Los días y el material para maestros, que lleva respuestas, notas y subrayados pero no marca de estudio.
    const SECCION = `(${[...DIAS, 'mae'].join('|')})`;
    const TIPOS = [
        { tipo: 'respuesta', patron: new RegExp(`^r:l\\d\\d-${SECCION}-c\\d\\d:[0-9a-f]{10}$`) },
        { tipo: 'nota-dia', patron: new RegExp(`^dia:${SECCION}$`) },
        { tipo: 'estudiado', patron: new RegExp(`^estudiado:${DIA}$`) },
        { tipo: 'nota', patron: /^n:[a-z0-9]{6,24}$/ },
        { tipo: 'subrayado', patron: /^s:[a-z0-9]{6,24}$/ }
    ];
    const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
    const esTexto = valor => typeof valor === 'string' && valor.length <= LARGO_MAXIMO;
    const esAncla = e => /^l\d\d-(sab|dom|lun|mar|mie|jue|vie|mae)-b\d\d$/.test(e.bloque) && /^[0-9a-f]{10}$/.test(e.huella);

    const claveDe = (trimestre, leccion) => `escuela:${trimestre}:${leccion}`;
    const claveRespuesta = campo => `r:${campo.id}:${campo.huella}`;
    const tipoDe = id => (TIPOS.find(t => t.patron.test(id)) || {}).tipo || null;

    function esElemento(id, e) {
        if (!esObjeto(e) || !Number.isFinite(e.ts)) return false;
        if ('anc' in e && !(Array.isArray(e.anc) && e.anc.length <= MAXIMO_ANCESTROS && e.anc.every(Number.isFinite))) return false;
        if ('resp' in e && typeof e.resp !== 'boolean') return false;
        switch (tipoDe(id)) {
            case 'respuesta':
            case 'nota-dia': return esTexto(e.texto);
            case 'estudiado': return typeof e.hecho === 'boolean';
            case 'nota': return esTexto(e.texto) && esAncla(e);
            case 'subrayado': return esAncla(e) && Number.isInteger(e.inicio) && Number.isInteger(e.fin)
                && e.inicio >= 0 && e.fin > e.inicio && esTexto(e.fragmento);
            default: return false;
        }
    }

    function esValido(valor) {
        return esObjeto(valor) && valor.v === VERSION && esObjeto(valor.elementos)
            && Object.entries(valor.elementos).every(([id, e]) => esElemento(id, e));
    }

    const vacio = () => ({ v: VERSION, elementos: {} });

    const tieneTexto = e => typeof e.texto === 'string';
    const sinMarcas = ({ anc, resp, ...resto }) => resto;

    // Misma versión aunque difieran las marcas de respaldo.
    function mismaVersion(a, b) {
        if (!a || !b) return false;
        const claves = Object.keys(sinMarcas(a));
        return claves.length === Object.keys(sinMarcas(b)).length && claves.every(clave => a[clave] === b[clave]);
    }

    const unirAncestros = (...listas) => [...new Set(listas.flatMap(lista => lista || []))]
        .sort((x, y) => x - y).slice(-MAXIMO_ANCESTROS);

    function conMarcas(elemento, anc, resp) {
        const nuevo = sinMarcas(elemento);
        const ancestros = anc.filter(ts => ts !== nuevo.ts);
        if (ancestros.length) nuevo.anc = ancestros;
        if (resp) nuevo.resp = true;
        return nuevo;
    }

    const desciende = (a, b) => a.ts !== b.ts && Boolean(a.anc && a.anc.includes(b.ts));

    // Dos versiones distintas del mismo texto se conservan las dos, la más vieja primero.
    // Si una ya contiene entera a la otra, no se repite: combinar dos veces da lo mismo.
    function unirTextos(viejo, nuevo) {
        const contiene = (a, b) => `\n\n${a}\n\n`.includes(`\n\n${b}\n\n`);
        if (contiene(nuevo, viejo)) return nuevo;
        if (contiene(viejo, nuevo)) return viejo;
        return `${viejo}\n\n${nuevo}`;
    }

    // Combina dos versiones del mismo elemento. No depende del orden de los argumentos.
    function combinarElemento(a, b) {
        if (!a) return b;
        if (!b) return a;
        if (mismaVersion(a, b)) return tieneTexto(a) ? conMarcas(a, unirAncestros(a.anc, b.anc), a.resp || b.resp) : a;
        const orden = e => JSON.stringify(sinMarcas(e));
        const [viejo, nuevo] = a.ts < b.ts || a.ts === b.ts && orden(a) < orden(b) ? [a, b] : [b, a];
        // Marcas de estudio y subrayados: gana el cambio más reciente.
        if (!tieneTexto(a)) return nuevo;
        if (desciende(nuevo, viejo)) return nuevo;
        if (desciende(viejo, nuevo)) return viejo;
        const ancestros = unirAncestros(viejo.anc, nuevo.anc, [viejo.ts, nuevo.ts]);
        if (viejo.texto === nuevo.texto) return conMarcas(nuevo, ancestros, nuevo.resp);
        // Un borrado que no desciende del texto: gana el cambio más reciente.
        if (!a.texto || !b.texto) return nuevo;
        const texto = unirTextos(viejo.texto, nuevo.texto);
        if (texto === nuevo.texto) return conMarcas(nuevo, ancestros, nuevo.resp);
        if (texto === viejo.texto) return conMarcas(viejo, ancestros, viejo.resp);
        // La unión es una versión nueva, descendiente de las dos.
        return conMarcas({ ...nuevo, texto, ts: nuevo.ts + 1 }, ancestros, false);
    }

    function combinar(a, b) {
        const elementos = { ...a.elementos };
        Object.entries(b.elementos).forEach(([id, e]) => { elementos[id] = combinarElemento(elementos[id], e); });
        return { v: VERSION, elementos };
    }

    // Marca los textos de "valor" cuya versión es la que figura en "referencia" (el respaldo).
    function marcar(valor, referencia = valor) {
        const elementos = Object.fromEntries(Object.entries(valor.elementos).map(([id, e]) =>
            [id, tieneTexto(e) && mismaVersion(e, referencia.elementos[id]) ? { ...e, resp: true } : e]));
        return { v: VERSION, elementos };
    }

    // Una edición hereda los ancestros de la versión anterior, y la suma si pasó por un respaldo.
    function derivar(edicion, previo) {
        if (!previo || !tieneTexto(edicion)) return edicion;
        return conMarcas(edicion, unirAncestros(previo.anc, previo.resp ? [previo.ts] : []), false);
    }

    // Guardado desde una pestaña: "base" es lo que la pestaña había leído y "pendientes" lo que cambió.
    // Solo se combina si otra pestaña tocó el mismo elemento entretanto; si no, vale lo propio.
    function aplicarPendientes(guardado, base, pendientes) {
        const elementos = { ...guardado.elementos };
        Object.entries(pendientes).forEach(([id, mio]) => {
            const actual = elementos[id];
            if (!actual || mismaVersion(actual, base.elementos[id])) elementos[id] = derivar(mio, actual);
            // Borrar acá no pisa lo que otra pestaña escribió mientras tanto.
            else if (mio.texto === '' && actual.texto) elementos[id] = actual;
            else elementos[id] = combinarElemento(actual, derivar(mio, base.elementos[id]));
        });
        return { v: VERSION, elementos };
    }

    return {
        VERSION, DIAS, CLAVE, claveDe, claveRespuesta, tipoDe, esValido, vacio, unirTextos,
        combinarElemento, combinar, marcar, aplicarPendientes
    };
})();
