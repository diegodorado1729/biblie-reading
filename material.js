// Material propio: archivos .json que carga cada persona y quedan en IndexedDB de su navegador.
// Es el único módulo que usa IndexedDB. Todo se valida antes de guardarlo y nada se ejecuta ni se
// interpreta como HTML. Para sumar un tipo (material para maestros) alcanza con otra entrada en TIPOS.
const Material = (function () {
    'use strict';

    const BASE = 'biblie-reading-material';
    const ALMACEN = 'material';
    const APP = 'biblie-reading';
    const VERSION = 1;
    const TAMANO_MAXIMO = 10 * 1024 * 1024;
    const ESPERA_MAXIMA = 4000;

    const registros = new Map(); // id -> { id, tipo, nombre, tamano, datos }
    const oyentes = [];
    const canal = 'BroadcastChannel' in window ? new BroadcastChannel(BASE) : null;

    /* ---------- validación ---------- */

    class Invalido extends Error {}
    const exigir = (condicion, motivo) => {
        if (!condicion) throw new Invalido(motivo);
    };
    const esObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    const esTexto = v => typeof v === 'string';
    const esEntero = (v, minimo, maximo) => Number.isInteger(v) && v >= minimo && v <= maximo;
    const soloClaves = (v, ...claves) => esObjeto(v) && Object.keys(v).every(clave => claves.includes(clave));
    const esLista = (v, cada) => Array.isArray(v) && v.every(cada);
    const propio = (objeto, clave) => Object.prototype.hasOwnProperty.call(objeto, clave);

    const DANADO = 'El contenido no tiene el formato esperado.';

    function validarLibro(archivo) {
        const { planId, libro } = archivo;
        const plan = PLANES_ENCUENTRO.find(item => item.id === planId);
        const lecturas = plan && window.PLANES_DATOS[plan.id];
        exigir(lecturas, 'Es un libro que esta app no conoce.');
        exigir(soloClaves(libro, 'bloques', 'paginas') && esLista(libro.bloques, b => soloClaves(b, 't', 'x', 'n')
            && esTexto(b.t) && 'cbpsvfn'.includes(b.t) && b.t.length === 1 && esTexto(b.x)
            && (!('n' in b) || esEntero(b.n, 0, 999))) && libro.bloques.length > 0, DANADO);
        exigir(esObjeto(libro.paginas) && Object.entries(libro.paginas).every(([pagina, lugar]) => /^\d{1,4}$/.test(pagina)
            && Array.isArray(lugar) && lugar.length === 3 && esEntero(lugar[0], 0, libro.bloques.length - 1)
            && esEntero(lugar[1], 0, libro.bloques[lugar[0]].x.length) && esEntero(lugar[2], 0, 1)), DANADO);
        const conTexto = lecturas.filter(lectura => lectura.espirituprofecia);
        const sinResolver = conTexto.filter((lectura, i) => !Libros.rango(libro, lectura.espirituprofecia,
            conTexto[i + 1] && conTexto[i + 1].espirituprofecia));
        exigir(!sinResolver.length, `El libro no corresponde a este plan: ${sinResolver.length} lecturas no se encuentran en él.`);
        return { id: `libro:${planId}`, datos: libro };
    }

    const esSegmentos = v => esLista(v, s => esTexto(s) || soloClaves(s, 'texto', 'ref', 'i')
        && esTexto(s.texto) && (!('ref' in s) || esTexto(s.ref)) && (!('i' in s) || typeof s.i === 'boolean'));

    function esCampo(v, tipos) {
        return soloClaves(v, 't', 'id', 'tipo', 'renglones', 'huella', 'rotulo') && tipos.includes(v.tipo)
            && esTexto(v.id) && esTexto(v.huella) && esEntero(v.renglones, 0, 60) && (!('rotulo' in v) || esSegmentos(v.rotulo));
    }

    const CAMPOS_SUELTOS = ['renglones', 'espacio', 'opcional'];

    function esBloque(b) {
        if (!esObjeto(b)) return false;
        if (b.t === 'campo') return esCampo(b, CAMPOS_SUELTOS);
        if (!/^l\d\d-[a-z]{3}-b\d\d$/.test(b.id) || !/^[0-9a-f]{10}$/.test(b.huella)) return false;
        switch (b.t) {
            case 'parrafo':
            case 'cita':
            case 'pregunta':
            case 'reflexion': return esSegmentos(b.x) && (!('capital' in b) || typeof b.capital === 'boolean');
            case 'estudio':
            case 'memorizar': return esTexto(b.rotulo) && esSegmentos(b.x);
            case 'lista': return typeof b.ordenada === 'boolean' && esLista(b.items, esSegmentos);
            case 'dialogar': return esTexto(b.rotulo) && esLista(b.items, item => esObjeto(item)
                && esSegmentos(item.x) && esCampo(item.campo, CAMPOS_SUELTOS));
            case 'tabla': return (b.cabecera === null || esLista(b.cabecera, esSegmentos))
                && esLista(b.filas, fila => esLista(fila, celda => Array.isArray(celda)
                    ? esSegmentos(celda) : esCampo(celda, ['tabla'])) && fila.length > 0 && Array.isArray(fila[0]));
            case 'diagrama': return esSegmentos(b.titulo) && esTexto(b.descripcion)
                && esLista(b.hitos, esTexto) && b.hitos.length === 5
                && esLista(b.tramos, t => esObjeto(t) && esEntero(t.desde, 0, 4) && esEntero(t.hasta, 0, 4)
                    && esEntero(t.nivel, 0, 2) && (esTexto(t.texto) || esSegmentos(t.texto)));
            default: return false;
        }
    }

    function camposDe(bloques) {
        return bloques.flatMap(b => {
            if (b.t === 'campo') return [b];
            if (b.t === 'dialogar') return b.items.map(item => item.campo);
            if (b.t === 'tabla') return b.filas.flat().filter(celda => !Array.isArray(celda));
            return [];
        });
    }

    const firmaDeCampos = campos => JSON.stringify(campos.map(c => [c.id, c.tipo, c.renglones, c.huella]));

    function validarLeccion(archivo) {
        const { trimestre, lecciones } = archivo;
        const conocidos = window.ESCUELA || {};
        exigir(esTexto(trimestre) && propio(conocidos, trimestre),
            `Es la lección de ${esTexto(trimestre) && /^\d{4}-[1-4]$/.test(trimestre) ? trimestre : 'otro trimestre'}; esta app conoce ${Object.keys(conocidos).join(', ')}.`);
        const indice = conocidos[trimestre].lecciones;
        exigir(Array.isArray(lecciones) && lecciones.length === indice.length, DANADO);
        lecciones.forEach((leccion, i) => {
            const esperada = indice[i];
            exigir(esObjeto(leccion) && leccion.n === esperada.n && esTexto(leccion.titulo)
                && Array.isArray(leccion.dias) && leccion.dias.length === esperada.dias.length, DANADO);
            leccion.dias.forEach((dia, k) => {
                const referencia = esperada.dias[k];
                exigir(esObjeto(dia) && dia.id === referencia.id && dia.fecha === referencia.fecha
                    && esTexto(dia.titulo) && esSegmentos(dia.tituloSegmentos) && esLista(dia.bloques, esBloque), DANADO);
                exigir(firmaDeCampos(camposDe(dia.bloques)) === firmaDeCampos(referencia.campos),
                    `Las preguntas de la lección ${esperada.n} (${referencia.id}) no coinciden con las de esta versión de la app.`);
            });
        });
        return { id: `leccion:${trimestre}`, datos: { trimestre, lecciones } };
    }

    // Material para maestros: una lección por archivo.
    function validarMaestros(archivo) {
        const { trimestre, leccion, titulo, bloques } = archivo;
        const conocidos = window.ESCUELA || {};
        exigir(esTexto(trimestre) && propio(conocidos, trimestre),
            `Es material de ${esTexto(trimestre) && /^\d{4}-[1-4]$/.test(trimestre) ? trimestre : 'otro trimestre'}; esta app conoce ${Object.keys(conocidos).join(', ')}.`);
        exigir(esEntero(leccion, 1, conocidos[trimestre].lecciones.length) && esTexto(titulo)
            && Array.isArray(bloques) && bloques.length > 0, DANADO);
        const prefijo = `l${String(leccion).padStart(2, '0')}-mae-`;
        const vistos = new Set();
        const idNuevo = (id, letra) => esTexto(id) && id.startsWith(prefijo)
            && new RegExp(`^${letra}\\d\\d$`).test(id.slice(prefijo.length)) && !vistos.has(id) && Boolean(vistos.add(id));
        const esBloqueDeMaestros = b => {
            if (!esObjeto(b)) return false;
            if (b.t === 'parte' || b.t === 'subtitulo') return soloClaves(b, 't', 'x') && esSegmentos(b.x);
            if (!esTexto(b.huella) || !/^[0-9a-f]{10}$/.test(b.huella)) return false;
            if (b.t === 'campo') return b.tipo === 'opcional' && b.renglones === 0 && idNuevo(b.id, 'c');
            if (!['estudio', 'parrafo', 'pregunta'].includes(b.t) || !idNuevo(b.id, 'b') || !esSegmentos(b.x)) return false;
            return b.t === 'parrafo' && !('rotulo' in b) || esTexto(b.rotulo);
        };
        exigir(bloques.every(esBloqueDeMaestros), DANADO);
        return { id: `maestros:${trimestre}:${leccion}`, datos: { trimestre, leccion, titulo, bloques } };
    }

    const TIPOS = { libro: validarLibro, leccion: validarLeccion, maestros: validarMaestros };

    function validar(texto) {
        let archivo;
        try {
            archivo = JSON.parse(texto.replace(/^\uFEFF/, ''));
        } catch {
            throw new Invalido('El archivo está dañado o no es un .json.');
        }
        exigir(esObjeto(archivo) && archivo.app === APP, 'No es un archivo de material de Año Bíblico.');
        exigir(esTexto(archivo.tipo) && propio(TIPOS, archivo.tipo), 'Es un tipo de material que esta versión no conoce.');
        exigir(archivo.v === VERSION, 'Es de una versión del formato que esta app no conoce.');
        return { tipo: archivo.tipo, ...TIPOS[archivo.tipo](archivo) };
    }

    /* ---------- IndexedDB ---------- */

    function abrirBase() {
        return new Promise((resolver, rechazar) => {
            const pedido = indexedDB.open(BASE, 1);
            pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN, { keyPath: 'id' });
            pedido.onsuccess = () => resolver(pedido.result);
            pedido.onerror = () => rechazar(pedido.error);
            pedido.onblocked = () => rechazar(new Error('bloqueada'));
        });
    }

    // Ejecuta una operación y espera a que la transacción termine de verdad.
    async function operar(modo, accion) {
        const base = await abrirBase();
        try {
            return await new Promise((resolver, rechazar) => {
                const transaccion = base.transaction(ALMACEN, modo);
                const pedido = accion(transaccion.objectStore(ALMACEN));
                transaccion.oncomplete = () => resolver(pedido.result);
                transaccion.onabort = () => rechazar(transaccion.error || pedido.error);
            });
        } finally {
            base.close();
        }
    }

    // Vuelve a leer la base y devuelve los ids que cambiaron.
    async function releer() {
        const guardados = await operar('readonly', almacen => almacen.getAll());
        const antes = new Map(registros);
        registros.clear();
        guardados.forEach(registro => registros.set(registro.id, registro));
        const ids = new Set([...antes.keys(), ...registros.keys()]);
        return [...ids].filter(id => (antes.get(id) || {}).fecha !== (registros.get(id) || {}).fecha);
    }

    const notificar = ids => {
        if (ids.length) oyentes.forEach(oyente => oyente(ids));
    };

    let preparado = false;
    let disponible = true;
    const listo = new Promise(resolver => {
        const terminar = () => {
            if (preparado) return;
            preparado = true;
            resolver();
        };
        setTimeout(terminar, ESPERA_MAXIMA);
        releer().then(ids => {
            const tarde = preparado;
            terminar();
            if (tarde) notificar(ids);
        }).catch(error => {
            disponible = false;
            console.warn('No se pudo abrir el material guardado', error);
            terminar();
        });
    });

    if (canal) canal.onmessage = () => releer().then(notificar).catch(() => {});

    /* ---------- operaciones ---------- */

    async function cargar(fichero) {
        const falla = mensaje => ({ ok: false, nombre: fichero.name, mensaje });
        if (fichero.size > TAMANO_MAXIMO) return falla('El archivo pesa más de 10 MB.');
        let validado;
        try {
            validado = validar(await fichero.text());
        } catch (error) {
            return falla(error instanceof Invalido ? error.message : 'No se pudo leer el archivo.');
        }
        const registro = { ...validado, nombre: fichero.name.slice(0, 200), tamano: fichero.size, fecha: `${Date.now()}-${Math.random()}` };
        try {
            await operar('readwrite', almacen => almacen.put(registro));
        } catch (error) {
            return falla(error && error.name === 'QuotaExceededError'
                ? 'No hay espacio en este navegador para guardarlo.'
                : 'Este navegador no permitió guardar el archivo.');
        }
        disponible = true;
        registros.set(registro.id, registro);
        // Pide que el navegador no lo borre solo; si se niega, el archivo queda guardado igual.
        navigator.storage?.persist?.().catch(() => {});
        canal?.postMessage('cambio');
        notificar([registro.id]);
        return { ok: true, nombre: fichero.name, id: registro.id };
    }

    async function quitar(id) {
        try {
            await operar('readwrite', almacen => almacen.delete(id));
        } catch {
            return false;
        }
        registros.delete(id);
        canal?.postMessage('cambio');
        notificar([id]);
        return true;
    }

    const datos = id => (registros.has(id) ? registros.get(id).datos : null);

    return {
        TAMANO_MAXIMO, listo, cargar, quitar, validar,
        preparado: () => preparado,
        disponible: () => disponible,
        lista: () => [...registros.values()].sort((a, b) => a.id.localeCompare(b.id)),
        libro: planId => datos(`libro:${planId}`),
        leccion: trimestre => datos(`leccion:${trimestre}`),
        maestros: (trimestre, n) => datos(`maestros:${trimestre}:${n}`),
        alCambiar: oyente => oyentes.push(oyente)
    };
})();
