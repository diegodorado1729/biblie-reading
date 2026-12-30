// Formato guardado de la Escuela Sabática. Funciones puras: sin DOM ni almacenamiento.
//
// Una clave por lección, "escuela:<trimestre>:<lección>":
//   { v: 1, elementos: { <id>: elemento } }
// Cada elemento lleva "ts" (fecha de cambio, en ms). Borrar deja una marca, para que la
// combinación no resucite lo borrado.
//
//   r:<campo>:<huella>   respuesta        { texto, ts }           borrada: texto ""
//   dia:<sab…vie>        nota del día     { texto, ts }           borrada: texto ""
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
    const DIA = `(${DIAS.join('|')})`;
    const TIPOS = [
        { tipo: 'respuesta', patron: new RegExp(`^r:l\\d\\d-${DIA}-c\\d\\d:[0-9a-f]{10}$`) },
        { tipo: 'nota-dia', patron: new RegExp(`^dia:${DIA}$`) },
        { tipo: 'estudiado', patron: new RegExp(`^estudiado:${DIA}$`) },
        { tipo: 'nota', patron: /^n:[a-z0-9]{6,24}$/ },
        { tipo: 'subrayado', patron: /^s:[a-z0-9]{6,24}$/ }
    ];
    const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
    const esTexto = valor => typeof valor === 'string' && valor.length <= LARGO_MAXIMO;
    const esAncla = e => /^l\d\d-(sab|dom|lun|mar|mie|jue|vie)-b\d\d$/.test(e.bloque) && /^[0-9a-f]{10}$/.test(e.huella);

    const claveDe = (trimestre, leccion) => `escuela:${trimestre}:${leccion}`;
    const claveRespuesta = campo => `r:${campo.id}:${campo.huella}`;
    const tipoDe = id => (TIPOS.find(t => t.patron.test(id)) || {}).tipo || null;

    function esElemento(id, e) {
        if (!esObjeto(e) || !Number.isFinite(e.ts)) return false;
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

    function iguales(a, b) {
        if (a === b) return true;
        if (!a || !b) return false;
        const claves = Object.keys(a);
        return claves.length === Object.keys(b).length && claves.every(clave => a[clave] === b[clave]);
    }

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
        if (iguales(a, b)) return a;
        const [viejo, nuevo] = a.ts < b.ts || a.ts === b.ts && JSON.stringify(a) < JSON.stringify(b) ? [a, b] : [b, a];
        if (typeof a.texto === 'string' && a.texto && b.texto && a.texto !== b.texto) {
            return { ...nuevo, texto: unirTextos(viejo.texto, nuevo.texto) };
        }
        // Marcas, borrados y subrayados: gana el cambio más reciente.
        return nuevo;
    }

    function combinar(a, b) {
        const elementos = { ...a.elementos };
        Object.entries(b.elementos).forEach(([id, e]) => { elementos[id] = combinarElemento(elementos[id], e); });
        return { v: VERSION, elementos };
    }

    // Guardado desde una pestaña: "base" es lo que la pestaña había leído y "pendientes" lo que cambió.
    // Solo se combina si otra pestaña tocó el mismo elemento entretanto; si no, vale lo propio.
    function aplicarPendientes(guardado, base, pendientes) {
        const elementos = { ...guardado.elementos };
        Object.entries(pendientes).forEach(([id, mio]) => {
            const actual = elementos[id];
            if (!actual || iguales(actual, base.elementos[id])) elementos[id] = mio;
            // Borrar acá no pisa lo que otra pestaña escribió mientras tanto.
            else if (mio.texto === '' && actual.texto) elementos[id] = actual;
            else elementos[id] = combinarElemento(actual, mio);
        });
        return { v: VERSION, elementos };
    }

    return {
        VERSION, DIAS, CLAVE, claveDe, claveRespuesta, tipoDe, esValido, vacio, iguales, unirTextos,
        combinarElemento, combinar, aplicarPendientes
    };
})();
