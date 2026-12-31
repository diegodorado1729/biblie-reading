const Almacen = (function () {
    'use strict';

    const SUFIJO_CORRUPTO = ':corrupto';
    const CLAVES_HEREDADAS = { 'patriarcas-profetas': 'progresoBiblico2026' };
    const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
    let ultimoError = null;

    function clasificarError(error) {
        if (!error) return 'otro';
        if (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
            || error.code === 22 || error.code === 1014) return 'cuota';
        if (error.name === 'SecurityError') return 'bloqueado';
        return 'otro';
    }

    function almacenamiento() {
        try {
            return window.localStorage || null;
        } catch (error) {
            return null;
        }
    }

    function leerTexto(clave) {
        const area = almacenamiento();
        if (!area) return null;
        try {
            return area.getItem(clave);
        } catch (error) {
            return null;
        }
    }

    function escribirTexto(clave, texto) {
        const area = almacenamiento();
        if (!area) {
            ultimoError = 'bloqueado';
            return false;
        }
        try {
            area.setItem(clave, texto);
            return true;
        } catch (error) {
            ultimoError = clasificarError(error);
            return false;
        }
    }

    function analizar(texto, tipo) {
        if (texto === null) return { valor: null, corrupto: false };
        let valor;
        try {
            valor = JSON.parse(texto);
        } catch (error) {
            return { valor: null, corrupto: true };
        }
        if (valor === null) return { valor: null, corrupto: false };
        if (tipo === 'listaTextos') {
            if (!Array.isArray(valor)) return { valor: null, corrupto: true };
            const textos = valor.filter(elemento => typeof elemento === 'string');
            return { valor: textos, corrupto: textos.length !== valor.length };
        }
        if (!esObjeto(valor)) return { valor: null, corrupto: true };
        if (tipo === 'agenda' && !Agenda.esValida(valor)) return { valor: null, corrupto: true };
        if (tipo === 'escuela' && !EscuelaFormato.esValido(valor)) return { valor: null, corrupto: true };
        return { valor, corrupto: false };
    }

    function leerJSON(clave, tipo) {
        const { valor } = analizar(leerTexto(clave), tipo);
        if (valor !== null) return valor;
        return tipo === 'listaTextos' ? [] : {};
    }

    function claveAgenda(planId) {
        return `agenda:${planId}`;
    }

    // null si no hay agenda o si la guardada es inválida (se trata como corrupta).
    function leerAgenda(planId) {
        return analizar(leerTexto(claveAgenda(planId)), 'agenda').valor;
    }

    function guardarAgenda(planId, agenda) {
        return escribirJSON(claveAgenda(planId), agenda, 'agenda');
    }

    function leerReinicio(planId) {
        const texto = leerTexto(`reinicio:${planId}`);
        return typeof texto === 'string' && texto ? texto : null;
    }

    function escribirJSON(clave, valor, tipo) {
        ultimoError = null;
        let texto;
        try {
            texto = JSON.stringify(valor);
        } catch (error) {
            ultimoError = 'otro';
            return false;
        }
        const previo = leerTexto(clave);
        if (previo !== null && analizar(previo, tipo).corrupto) {
            if (!escribirTexto(clave + SUFIJO_CORRUPTO, previo)) return false;
        }
        return escribirTexto(clave, texto);
    }

    function claveProgreso(planId) {
        return CLAVES_HEREDADAS[planId] || `progresoPlanEncuentro:${planId}`;
    }

    function leerProgreso(planId) {
        return leerJSON(claveProgreso(planId), 'objeto');
    }

    function registrarCambio(planId, dia, hecho) {
        const clave = `cambiosProgreso:${planId}`;
        const cambios = leerJSON(clave, 'objeto');
        cambios[String(dia)] = { hecho, ts: Date.now() };
        escribirJSON(clave, cambios, 'objeto');
    }

    function marcarDia(planId, dia, hecho) {
        const marca = Boolean(hecho);
        const progreso = leerProgreso(planId);
        progreso[String(dia)] = marca;
        if (!escribirJSON(claveProgreso(planId), progreso, 'objeto')) return false;
        registrarCambio(planId, dia, marca);
        return true;
    }

    const leerCambios = planId => leerJSON(`cambiosProgreso:${planId}`, 'objeto');

    function ultimoCambio(planId) {
        const cambios = leerJSON(`cambiosProgreso:${planId}`, 'objeto');
        return Object.values(cambios).reduce((mayor, cambio) =>
            esObjeto(cambio) && Number.isFinite(cambio.ts) ? Math.max(mayor, cambio.ts) : mayor, 0);
    }

    // Borra progreso, cambios y agenda de un plan y anota el reinicio. Todo o nada: si algo falla, restaura lo anterior.
    function reiniciarPlan(planId, ahora = new Date()) {
        ultimoError = null;
        const area = almacenamiento();
        if (!area) {
            ultimoError = 'bloqueado';
            return false;
        }
        const claveReinicio = `reinicio:${planId}`;
        const borrar = [claveProgreso(planId), `cambiosProgreso:${planId}`, claveAgenda(planId)];
        const todas = [...borrar, claveReinicio];
        const previos = todas.map(leerTexto);

        function restaurar() {
            todas.forEach((clave, i) => {
                try {
                    if (previos[i] === null) area.removeItem(clave);
                    else area.setItem(clave, previos[i]);
                } catch (error) {
                    ultimoError = ultimoError || clasificarError(error);
                }
            });
        }

        if (!escribirTexto(claveReinicio, ahora.toISOString())) {
            restaurar();
            return false;
        }
        for (const clave of borrar) {
            try {
                area.removeItem(clave);
            } catch (error) {
                ultimoError = clasificarError(error);
                restaurar();
                return false;
            }
        }
        return true;
    }

    const CLAVE_ULTIMO_PLAN = 'ultimoPlanEncuentro';

    function leerUltimoPlan() {
        const texto = leerTexto(CLAVE_ULTIMO_PLAN);
        return typeof texto === 'string' && texto ? texto : null;
    }

    function guardarUltimoPlan(planId) {
        ultimoError = null;
        return escribirTexto(CLAVE_ULTIMO_PLAN, String(planId));
    }

    // { v, elementos } de una lección; vacío si no hay nada o está dañado (se copia a ":corrupto" al escribir).
    function leerEscuela(clave) {
        return analizar(leerTexto(clave), 'escuela').valor || EscuelaFormato.vacio();
    }

    function guardarEscuela(clave, valor) {
        return escribirJSON(clave, valor, 'escuela');
    }

    function leerLugarBiblia() {
        const { valor } = analizar(leerTexto('lugarBiblia'), 'objeto');
        if (!valor || typeof valor.libro !== 'string' || !Number.isInteger(valor.capitulo) || valor.capitulo < 1) return null;
        return { libro: valor.libro, capitulo: valor.capitulo, versiculo: Number.isInteger(valor.versiculo) ? valor.versiculo : 1 };
    }

    function guardarLugarBiblia(lugar) {
        return escribirJSON('lugarBiblia', lugar, 'objeto');
    }

    // Capítulos marcados: { "genesis:1": { hecho, ts } }. El instante permite combinar respaldos.
    function leerLeidos() {
        return analizar(leerTexto('capitulosLeidos'), 'objeto').valor || {};
    }

    function marcarCapitulo(clave, hecho) {
        return escribirJSON('capitulosLeidos', { ...leerLeidos(), [clave]: { hecho, ts: Date.now() } }, 'objeto');
    }

    function claveNotas(ref) {
        return `notasLector:${ref}`;
    }

    function leerNotas(ref) {
        return leerJSON(claveNotas(ref), 'listaTextos');
    }

    function guardarNotas(ref, notas) {
        return escribirJSON(claveNotas(ref), notas, 'listaTextos');
    }

    function leerResaltados(ref) {
        return leerJSON(`resaltadosLector:${ref}`, 'listaTextos');
    }

    function guardarResaltados(ref, lista) {
        return escribirJSON(`resaltadosLector:${ref}`, lista, 'listaTextos');
    }

    function claveBorrador(ref) {
        return `borradorNota:${ref}`;
    }

    function leerBorrador(ref) {
        const texto = leerTexto(claveBorrador(ref));
        return typeof texto === 'string' ? texto : '';
    }

    function guardarBorrador(ref, texto) {
        ultimoError = null;
        if (texto) return escribirTexto(claveBorrador(ref), texto);

        const area = almacenamiento();
        if (!area) {
            ultimoError = 'bloqueado';
            return false;
        }
        try {
            area.removeItem(claveBorrador(ref));
            return true;
        } catch (error) {
            ultimoError = clasificarError(error);
            return false;
        }
    }

    function claveLugar(planId) {
        return `lugarLibro:${planId}`;
    }

    // { bloque, capitulo } o null. Se guarda el bloque visible, no píxeles: sirve con cualquier tamaño de letra.
    function leerLugarLibro(planId) {
        const { valor } = analizar(leerTexto(claveLugar(planId)), 'objeto');
        if (!valor || !Number.isInteger(valor.bloque) || valor.bloque < 0) return null;
        return { bloque: valor.bloque, capitulo: typeof valor.capitulo === 'string' ? valor.capitulo : '' };
    }

    function guardarLugarLibro(planId, lugar) {
        return escribirJSON(claveLugar(planId), { bloque: lugar.bloque, capitulo: lugar.capitulo || '' }, 'objeto');
    }

    function borrarLugarLibro(planId) {
        ultimoError = null;
        const area = almacenamiento();
        if (!area) {
            ultimoError = 'bloqueado';
            return false;
        }
        try {
            area.removeItem(claveLugar(planId));
            return true;
        } catch (error) {
            ultimoError = clasificarError(error);
            return false;
        }
    }

    // Valores en texto de las claves que acepta "permitida". Para exportar e importar respaldos.
    function volcar(permitida) {
        const area = almacenamiento();
        const volcado = {};
        if (!area) return volcado;
        try {
            for (let i = 0; i < area.length; i++) {
                const clave = area.key(i);
                if (permitida(clave)) volcado[clave] = area.getItem(clave);
            }
        } catch (error) {
            return {};
        }
        return volcado;
    }

    // Aplica [clave, texto | null] de una vez. Si algo falla, deja todo como estaba.
    // "esValido" decide si el valor que se va a pisar está dañado y hay que copiarlo a ":corrupto".
    function aplicarCambios(cambios, esValido) {
        ultimoError = null;
        const area = almacenamiento();
        if (!area) {
            ultimoError = 'bloqueado';
            return false;
        }
        const lista = [];
        cambios.forEach(([clave, texto]) => {
            const previo = leerTexto(clave);
            if (previo !== null && !esValido(clave, previo)) lista.push([clave + SUFIJO_CORRUPTO, previo]);
            lista.push([clave, texto]);
        });
        // Primero los borrados: liberan lugar para las escrituras.
        lista.sort((a, b) => (a[1] === null ? 0 : 1) - (b[1] === null ? 0 : 1));
        const previos = lista.map(([clave]) => [clave, leerTexto(clave)]);
        try {
            lista.forEach(([clave, texto]) => {
                if (texto === null) area.removeItem(clave);
                else area.setItem(clave, texto);
            });
            return true;
        } catch (error) {
            ultimoError = clasificarError(error);
            // Se vacían las claves tocadas antes de reponerlas, para que la restauración entre en la cuota.
            try {
                previos.forEach(([clave]) => area.removeItem(clave));
            } catch (otro) { /* se intenta reponer igual */ }
            previos.forEach(([clave, texto]) => {
                if (texto === null) return;
                try {
                    area.setItem(clave, texto);
                } catch (otro) {
                    ultimoError = 'restauracion';
                }
            });
            return false;
        }
    }

    const CLAVE_ULTIMO_RESPALDO = 'ultimoRespaldo';

    function leerUltimoRespaldo() {
        const texto = leerTexto(CLAVE_ULTIMO_RESPALDO);
        return texto && Number.isFinite(Date.parse(texto)) ? texto : null;
    }

    function guardarUltimoRespaldo(instante) {
        ultimoError = null;
        return escribirTexto(CLAVE_ULTIMO_RESPALDO, instante.toISOString());
    }

    function leerPreferencia(clave) {
        return leerTexto(clave);
    }

    function guardarPreferencia(clave, valor) {
        ultimoError = null;
        return escribirTexto(clave, String(valor));
    }

    return {
        CLAVE_ULTIMO_PLAN,
        CLAVE_ULTIMO_RESPALDO,
        volcar,
        aplicarCambios,
        leerUltimoRespaldo,
        leerLugarBiblia,
        guardarLugarBiblia,
        leerLeidos,
        marcarCapitulo,
        guardarUltimoRespaldo,
        claveProgreso,
        claveAgenda,
        leerAgenda,
        guardarAgenda,
        leerReinicio,
        reiniciarPlan,
        claveLugar,
        leerLugarLibro,
        guardarLugarLibro,
        borrarLugarLibro,
        ultimoCambio,
        leerCambios,
        leerUltimoPlan,
        guardarUltimoPlan,
        leerEscuela,
        guardarEscuela,
        claveNotas,
        leerProgreso,
        marcarDia,
        leerNotas,
        guardarNotas,
        leerResaltados,
        guardarResaltados,
        claveBorrador,
        leerBorrador,
        guardarBorrador,
        leerPreferencia,
        guardarPreferencia,
        ultimoError: () => ultimoError
    };
})();
