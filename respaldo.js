// Respaldo: formato del archivo, validación y combinación. Funciones puras, sin DOM ni almacenamiento.
const Respaldo = (function () {
    'use strict';

    const APP = 'biblie-reading';
    const VERSION = 1;
    const TAMANO_MAXIMO = 5 * 1024 * 1024;
    const PLAN = '[a-z0-9-]{1,60}';
    const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
    const esDia = clave => /^\d{1,4}$/.test(clave);

    function leer(texto) {
        try {
            return JSON.parse(texto);
        } catch (error) {
            return undefined;
        }
    }

    const objetoDe = revisar => texto => {
        const valor = leer(texto);
        return esObjeto(valor) && revisar(valor);
    };
    const esProgreso = objetoDe(valor => Object.entries(valor).every(([dia, hecho]) => esDia(dia) && typeof hecho === 'boolean'));
    const esCambios = objetoDe(valor => Object.entries(valor).every(([dia, cambio]) =>
        esDia(dia) && esObjeto(cambio) && typeof cambio.hecho === 'boolean' && Number.isFinite(cambio.ts)));
    const esAgenda = objetoDe(valor => Agenda.esValida(valor));
    const esLugar = objetoDe(valor => Number.isInteger(valor.bloque) && valor.bloque >= 0 && typeof valor.capitulo === 'string');
    const esLugarBiblia = objetoDe(valor => typeof valor.libro === 'string' && Number.isInteger(valor.capitulo) && valor.capitulo > 0);
    const esCapitulos = objetoDe(valor => Object.entries(valor).every(([clave, marca]) =>
        /^[a-z0-9-]{1,30}:\d{1,3}$/.test(clave) && esObjeto(marca) && typeof marca.hecho === 'boolean' && Number.isFinite(marca.ts)));
    const esEscuela = objetoDe(valor => EscuelaFormato.esValido(valor));
    const esListaDeTextos = texto => {
        const valor = leer(texto);
        return Array.isArray(valor) && valor.every(elemento => typeof elemento === 'string');
    };
    const esListaDeFilas = texto => esListaDeTextos(texto) && leer(texto).every(id => new RegExp(`^(escuela|biblia|(plan|libro):${PLAN})$`).test(id));
    const esColor = texto => {
        const valor = leer(texto);
        return esObjeto(valor) && valor.v === 1 && /^#[0-9a-f]{6}$/i.test(valor.fondo) && valor.letra === null;
    };
    const esInstante = texto => /^\d{4}-\d{2}-\d{2}T/.test(texto) && Number.isFinite(Date.parse(texto));
    const unoDe = opciones => texto => opciones.includes(texto);

    // Lista de claves permitidas. Lo que no figure acá no se exporta ni se importa.
    const CLAVES = [
        { patron: /^progresoBiblico2026$/, tipo: 'progreso', plan: () => 'patriarcas-profetas', valido: esProgreso },
        { patron: new RegExp(`^progresoPlanEncuentro:(${PLAN})$`), tipo: 'progreso', valido: esProgreso },
        { patron: new RegExp(`^cambiosProgreso:(${PLAN})$`), tipo: 'cambios', valido: esCambios },
        { patron: new RegExp(`^agenda:(${PLAN})$`), tipo: 'agenda', valido: esAgenda },
        { patron: new RegExp(`^reinicio:(${PLAN})$`), tipo: 'reinicio', valido: esInstante },
        { patron: EscuelaFormato.CLAVE, tipo: 'escuela', valido: esEscuela },
        { patron: /^notasLector:[^\n]{1,200}$/, tipo: 'notas', valido: esListaDeTextos },
        { patron: /^resaltadosLector:[^\n]{1,200}$/, tipo: 'resaltados', valido: esListaDeTextos },
        { patron: /^borradorNota:[^\n]{1,200}$/, tipo: 'borrador', valido: texto => texto.length > 0 },
        { patron: new RegExp(`^lugarLibro:(${PLAN})$`), tipo: 'lugar', valido: esLugar },
        { patron: /^lugarBiblia$/, tipo: 'lugar', valido: esLugarBiblia },
        { patron: /^capitulosLeidos$/, tipo: 'capitulos', valido: esCapitulos },
        { patron: /^vistaBiblia$/, tipo: 'preferencia', valido: unoDe(['separados', 'corrido']) },
        { patron: /^ultimoPlanEncuentro$/, tipo: 'preferencia', valido: texto => new RegExp(`^${PLAN}$`).test(texto) },
        { patron: /^tamanoLetraPreferido$/, tipo: 'preferencia', valido: unoDe(['muy-pequeno', 'pequeno', 'normal', 'grande', 'muy-grande', 'enorme']) },
        { patron: /^escalaTextoLector$/, tipo: 'preferencia', valido: texto => /^\d{1,3}$/.test(texto) },
        { patron: /^temaOscuroLector$/, tipo: 'preferencia', valido: unoDe(['true', 'false']) },
        { patron: /^temaApp$/, tipo: 'preferencia', valido: unoDe(['sistema', 'claro', 'oscuro', 'personalizado']) },
        { patron: /^temaColor$/, tipo: 'preferencia', valido: esColor },
        { patron: /^materialMaestros$/, tipo: 'preferencia', valido: unoDe(['si', 'no']) },
        { patron: /^animacionesApp$/, tipo: 'preferencia', valido: unoDe(['sistema', 'reducidas']) },
        { patron: /^ocultosInicio$/, tipo: 'preferencia', valido: esListaDeFilas }
    ];

    function reglaDe(clave) {
        for (const regla of CLAVES) {
            const partes = regla.patron.exec(clave);
            if (partes) return { ...regla, planId: regla.plan ? regla.plan() : partes[1] || null };
        }
        return null;
    }

    const esPermitida = clave => reglaDe(clave) !== null;

    function esValorValido(clave, texto) {
        const regla = reglaDe(clave);
        return Boolean(regla) && typeof texto === 'string' && regla.valido(texto);
    }

    // Un valor dañado no entra al archivo: haría que el respaldo entero fuera inválido al importarlo.
    function construir(volcado, ahora) {
        const datos = {};
        const omitidas = [];
        Object.keys(volcado).filter(esPermitida).sort().forEach(clave => {
            if (esValorValido(clave, volcado[clave])) datos[clave] = volcado[clave];
            else omitidas.push(clave);
        });
        return { archivo: { app: APP, v: VERSION, exportado: ahora.toISOString(), datos }, omitidas };
    }

    const nombreDeArchivo = fechaLocal => `anio-biblico-respaldo-${fechaLocal}.json`;

    function analizar(texto) {
        const falla = error => ({ ok: false, error });
        if (typeof texto !== 'string' || texto.length > TAMANO_MAXIMO) return falla('El archivo es demasiado grande para ser un respaldo.');
        const archivo = leer(texto.replace(/^\uFEFF/, ''));
        if (archivo === undefined) return falla('El archivo está dañado o no es un respaldo (no se puede leer).');
        if (!esObjeto(archivo) || archivo.app !== APP) return falla('El archivo no es un respaldo de Año Bíblico.');
        if (Number.isInteger(archivo.v) && archivo.v > VERSION) return falla('El respaldo se hizo con una versión más nueva de la app. Actualizá la página e intentá de nuevo.');
        if (archivo.v !== VERSION || typeof archivo.exportado !== 'string' || !esInstante(archivo.exportado) || !esObjeto(archivo.datos)) {
            return falla('El respaldo tiene un formato que no se reconoce.');
        }
        const datos = {};
        let ignoradas = 0;
        for (const clave of Object.keys(archivo.datos)) {
            if (!esPermitida(clave)) {
                ignoradas++;
                continue;
            }
            if (!esValorValido(clave, archivo.datos[clave])) return falla('El respaldo tiene datos inválidos y no se importó nada.');
            datos[clave] = archivo.datos[clave];
        }
        return { ok: true, exportado: archivo.exportado, datos, ignoradas };
    }

    function claveProgresoDe(planId) {
        return planId === 'patriarcas-profetas' ? 'progresoBiblico2026' : `progresoPlanEncuentro:${planId}`;
    }

    // Estado de un plan en un origen de datos. Los valores dañados del dispositivo se tratan como ausentes.
    function planDe(datos, planId) {
        const tomar = clave => (clave in datos && esValorValido(clave, datos[clave]) ? datos[clave] : null);
        const claves = {
            progreso: claveProgresoDe(planId),
            cambios: `cambiosProgreso:${planId}`,
            agenda: `agenda:${planId}`,
            reinicio: `reinicio:${planId}`
        };
        const textos = Object.fromEntries(Object.entries(claves).map(([nombre, clave]) => [nombre, tomar(clave)]));
        const progreso = textos.progreso ? leer(textos.progreso) : {};
        const cambios = textos.cambios ? leer(textos.cambios) : {};
        const dias = {};
        new Set([...Object.keys(progreso), ...Object.keys(cambios)]).forEach(dia => {
            const hecho = progreso[dia] === true;
            // Si el cambio registrado contradice al progreso, vale el progreso y la marca queda sin fecha.
            const ts = cambios[dia] && cambios[dia].hecho === hecho ? cambios[dia].ts : null;
            dias[dia] = { hecho, ts };
        });
        return {
            claves,
            textos,
            dias,
            agenda: textos.agenda ? leer(textos.agenda) : null,
            reinicio: textos.reinicio ? Date.parse(textos.reinicio) : -Infinity
        };
    }

    function combinarDia(a, b) {
        if (!a) return b;
        if (!b) return a;
        if (a.ts !== null && b.ts !== null && a.ts !== b.ts) return a.ts > b.ts ? a : b;
        const hecho = a.hecho || b.hecho;
        const fechas = [a, b].filter(marca => marca.hecho === hecho && marca.ts !== null).map(marca => marca.ts);
        return { hecho, ts: fechas.length ? Math.max(...fechas) : null };
    }

    function iguales(a, b) {
        if (a === b) return true;
        if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
        const claves = Object.keys(a);
        return claves.length === Object.keys(b).length && claves.every(clave => clave in b && iguales(a[clave], b[clave]));
    }

    // Deja en "final" el texto que corresponde. No reescribe lo que ya significa lo mismo.
    function fijar(final, clave, valor, origenes) {
        if (valor === null) {
            delete final[clave];
            return;
        }
        const existente = origenes.find(texto => texto !== null && iguales(leer(texto), valor));
        final[clave] = existente !== undefined ? existente : JSON.stringify(valor);
    }

    function combinarPlan(final, actual, archivo, planId, agendaElegida) {
        const local = planDe(actual, planId);
        const otro = planDe(archivo, planId);
        const reinicio = Math.max(local.reinicio, otro.reinicio);

        // Un lado que no conoce el reinicio más nuevo pierde lo anterior a él: marcas viejas o sin fecha, y su agenda.
        const vigente = lado => {
            if (lado.reinicio >= reinicio) return lado;
            const dias = Object.fromEntries(Object.entries(lado.dias).filter(([, marca]) => marca.ts !== null && marca.ts > reinicio));
            return { ...lado, dias, agenda: null, recortado: true };
        };
        const a = vigente(local);
        const b = vigente(otro);

        const dias = {};
        new Set([...Object.keys(a.dias), ...Object.keys(b.dias)]).forEach(dia => { dias[dia] = combinarDia(a.dias[dia], b.dias[dia]); });

        const hayMarcas = Object.keys(dias).length > 0;
        const progreso = Object.fromEntries(Object.entries(dias).map(([dia, marca]) => [dia, marca.hecho]));
        const cambios = Object.fromEntries(Object.entries(dias).filter(([, marca]) => marca.ts !== null)
            .map(([dia, marca]) => [dia, { hecho: marca.hecho, ts: marca.ts }]));

        // Sin recorte por reinicio, una clave que tiene un solo lado se copia tal cual.
        const soloUno = nombre => (local.textos[nombre] === null) !== (otro.textos[nombre] === null);
        const sinRecorte = !a.recortado && !b.recortado;
        [['progreso', progreso, hayMarcas], ['cambios', cambios, Object.keys(cambios).length > 0]].forEach(([nombre, valor, hay]) => {
            const clave = local.claves[nombre];
            if (sinRecorte && soloUno(nombre)) final[clave] = local.textos[nombre] ?? otro.textos[nombre];
            else if (hay || sinRecorte && (local.textos[nombre] !== null || otro.textos[nombre] !== null)) {
                fijar(final, clave, valor, [local.textos[nombre], otro.textos[nombre]]);
            } else delete final[clave];
        });

        const conflicto = Boolean(a.agenda && b.agenda && !iguales(a.agenda, b.agenda));
        let lado = null;
        if (a.agenda && b.agenda) lado = conflicto && agendaElegida === 'archivo' ? otro : local;
        else if (a.agenda) lado = local;
        else if (b.agenda) lado = otro;
        if (lado) final[local.claves.agenda] = lado.textos.agenda;
        else delete final[local.claves.agenda];

        if (reinicio !== -Infinity) {
            final[local.claves.reinicio] = local.reinicio === reinicio ? local.textos.reinicio : otro.textos.reinicio;
        }

        const leidas = marcas => Object.keys(marcas).filter(dia => marcas[dia].hecho);
        const borradasPorReinicio = leidas(local.dias).filter(dia => !(dia in a.dias) && !(dias[dia] && dias[dia].hecho)).length;
        return {
            conflicto,
            borradasPorReinicio,
            fechasBorradas: Boolean(local.agenda && !a.agenda && !b.agenda)
        };
    }

    // Por capítulo gana el cambio más reciente.
    function combinarCapitulos(a, b) {
        const unidos = { ...a };
        Object.entries(b).forEach(([clave, marca]) => {
            if (!unidos[clave] || marca.ts > unidos[clave].ts) unidos[clave] = marca;
        });
        return unidos;
    }

    function unir(textoActual, textoArchivo) {
        const actual = leer(textoActual);
        const disponibles = actual.slice();
        const nuevas = leer(textoArchivo).filter(elemento => {
            const i = disponibles.indexOf(elemento);
            if (i < 0) return true;
            disponibles.splice(i, 1);
            return false;
        });
        return nuevas.length ? JSON.stringify([...actual, ...nuevas]) : textoActual;
    }

    function planesDe(...origenes) {
        const planes = new Set();
        origenes.forEach(datos => Object.keys(datos).forEach(clave => {
            const regla = reglaDe(clave);
            if (regla && ['progreso', 'cambios', 'agenda', 'reinicio'].includes(regla.tipo)) planes.add(regla.planId);
        }));
        return [...planes].sort();
    }

    // Marca como pasados por un respaldo los textos de Escuela Sabática de "datos" que están en "respaldo".
    function marcarEscuela(datos, respaldo = datos) {
        const marcado = { ...datos };
        Object.keys(respaldo).forEach(clave => {
            if (!EscuelaFormato.CLAVE.test(clave) || !(clave in datos)) return;
            if (!esValorValido(clave, datos[clave]) || !esValorValido(clave, respaldo[clave])) return;
            fijar(marcado, clave, EscuelaFormato.marcar(leer(datos[clave]), leer(respaldo[clave])), [datos[clave]]);
        });
        return marcado;
    }

    // Devuelve { datos, planes }. "datos" es el estado completo de las claves permitidas después de combinar.
    function combinar(actual, respaldo, agendas = {}) {
        const archivo = marcarEscuela(respaldo);
        const datos = { ...actual };
        const planes = {};
        planesDe(actual, archivo).forEach(planId => {
            planes[planId] = combinarPlan(datos, actual, archivo, planId, agendas[planId]);
        });
        Object.keys(archivo).forEach(clave => {
            const { tipo } = reglaDe(clave);
            if (['progreso', 'cambios', 'agenda', 'reinicio'].includes(tipo)) return;
            if (!(clave in actual) || !esValorValido(clave, actual[clave])) datos[clave] = archivo[clave];
            else if (tipo === 'notas' || tipo === 'resaltados') datos[clave] = unir(actual[clave], archivo[clave]);
            else if (tipo === 'capitulos') {
                fijar(datos, clave, combinarCapitulos(leer(actual[clave]), leer(archivo[clave])), [actual[clave], archivo[clave]]);
            } else if (tipo === 'escuela') {
                fijar(datos, clave, EscuelaFormato.combinar(leer(actual[clave]), leer(archivo[clave])), [actual[clave], archivo[clave]]);
            }
        });
        return { datos, planes };
    }

    // Lista de escrituras para pasar de "actual" a "final". null significa borrar.
    function diferencias(actual, final) {
        const claves = new Set([...Object.keys(actual), ...Object.keys(final)]);
        return [...claves].filter(clave => esPermitida(clave) && actual[clave] !== final[clave])
            .map(clave => [clave, clave in final ? final[clave] : null]);
    }

    const capitulosDe = datos => ('capitulosLeidos' in datos && esValorValido('capitulosLeidos', datos.capitulosLeidos)
        ? Object.values(leer(datos.capitulosLeidos)).filter(marca => marca.hecho).length : 0);

    function leidasDe(datos, planId) {
        return Object.values(planDe(datos, planId).dias).filter(marca => marca.hecho).length;
    }

    return {
        APP, VERSION, TAMANO_MAXIMO,
        esPermitida, esValorValido, reglaDe, construir, nombreDeArchivo, analizar, combinar, marcarEscuela, diferencias, planesDe, leidasDe, capitulosDe
    };
})();
