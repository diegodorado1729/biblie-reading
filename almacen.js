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

    function leerPreferencia(clave) {
        return leerTexto(clave);
    }

    function guardarPreferencia(clave, valor) {
        ultimoError = null;
        return escribirTexto(clave, String(valor));
    }

    return {
        CLAVE_ULTIMO_PLAN,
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
        leerUltimoPlan,
        guardarUltimoPlan,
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
