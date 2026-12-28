const Apariencia = (function () {
    'use strict';

    const CLAVE_TEMA = 'temaApp';
    const CLAVE_TEMA_LECTOR = 'temaOscuroLector';
    const CLAVE_TAMANO = 'tamanoLetraPreferido';
    const TEMAS = ['sistema', 'claro', 'oscuro'];
    const TAMANOS = ['muy-pequeno', 'pequeno', 'normal', 'grande', 'muy-grande', 'enorme'];
    const consultaOscuro = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    let temaElegido = 'sistema';

    function temaGuardado() {
        const guardado = Almacen.leerPreferencia(CLAVE_TEMA);
        if (TEMAS.includes(guardado)) return guardado;
        return Almacen.leerPreferencia(CLAVE_TEMA_LECTOR) === 'true' ? 'oscuro' : 'sistema';
    }

    function tamanoGuardado() {
        const guardado = Almacen.leerPreferencia(CLAVE_TAMANO);
        return TAMANOS.includes(guardado) ? guardado : 'normal';
    }

    function resolverTema(tema) {
        if (tema === 'oscuro') return 'dark';
        if (tema === 'claro') return 'light';
        return consultaOscuro && consultaOscuro.matches ? 'dark' : 'light';
    }

    function aplicarTema(tema) {
        temaElegido = TEMAS.includes(tema) ? tema : 'sistema';
        document.documentElement.setAttribute('data-theme', resolverTema(temaElegido));
    }

    function aplicarTamano(tamano) {
        const raiz = document.documentElement;
        TAMANOS.forEach(valor => raiz.classList.remove(`texto-${valor}`));
        const valido = TAMANOS.includes(tamano) ? tamano : 'normal';
        if (valido !== 'normal') raiz.classList.add(`texto-${valido}`);
    }

    function reaplicar() {
        aplicarTema(temaGuardado());
        aplicarTamano(tamanoGuardado());
    }

    if (consultaOscuro) {
        const alCambiarSistema = () => { if (temaElegido === 'sistema') aplicarTema('sistema'); };
        if (typeof consultaOscuro.addEventListener === 'function') {
            consultaOscuro.addEventListener('change', alCambiarSistema);
        } else if (typeof consultaOscuro.addListener === 'function') {
            consultaOscuro.addListener(alCambiarSistema);
        }
    }

    reaplicar();

    return {
        CLAVE_TEMA,
        CLAVE_TAMANO,
        CLAVE_TEMA_LECTOR,
        aplicarTema,
        aplicarTamano,
        reaplicar,
        temaGuardado,
        tamanoGuardado
    };
})();
