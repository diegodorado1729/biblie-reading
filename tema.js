const Apariencia = (function () {
    'use strict';

    const CLAVE_TEMA = 'temaApp';
    const CLAVE_TEMA_LECTOR = 'temaOscuroLector';
    const CLAVE_TAMANO = 'tamanoLetraPreferido';
    const CLAVE_ANIMACIONES = 'animacionesApp';
    const CLAVE_COLOR = 'temaColor';
    const TEMAS = ['sistema', 'claro', 'oscuro', 'personalizado'];
    const FONDO_DE_FABRICA = { light: '#f7f5f0', dark: '#151310' };
    const FONDO_INICIAL = Paleta.SUGERENCIAS[0][1];
    const ANIMACIONES = ['sistema', 'reducidas'];
    const TAMANOS = ['muy-pequeno', 'pequeno', 'normal', 'grande', 'muy-grande', 'enorme'];
    const consultaOscuro = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const consultaMovimiento = typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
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

    // Se guarda como { v: 1, fondo, letra: null }; "letra" queda reservada.
    function colorGuardado() {
        try {
            const valor = JSON.parse(Almacen.leerPreferencia(CLAVE_COLOR));
            return (valor && valor.v === 1 && Paleta.normalizar(valor.fondo)) || FONDO_INICIAL;
        } catch {
            return FONDO_INICIAL;
        }
    }

    const textoDeColor = fondo => JSON.stringify({ v: 1, fondo, letra: null });

    let variablesPuestas = [];

    // "fondo" permite la vista previa sin guardar.
    function aplicarTema(tema, fondo) {
        temaElegido = TEMAS.includes(tema) ? tema : 'sistema';
        const raiz = document.documentElement;
        const paleta = temaElegido === 'personalizado' ? Paleta.calcular(Paleta.normalizar(fondo) || colorGuardado()) : null;
        const modo = paleta ? (paleta.oscura ? 'dark' : 'light') : resolverTema(temaElegido);
        variablesPuestas.forEach(nombre => raiz.style.removeProperty(nombre));
        variablesPuestas = paleta ? Object.keys(paleta.variables) : [];
        variablesPuestas.forEach(nombre => raiz.style.setProperty(nombre, paleta.variables[nombre]));
        raiz.classList.toggle('tema-personalizado', Boolean(paleta));
        raiz.classList.toggle('acento-tinta', Boolean(paleta && paleta.acentoConTinta));
        raiz.setAttribute('data-theme', modo);
        const barra = document.querySelector('meta[name="theme-color"]');
        if (barra) barra.content = paleta ? paleta.variables['--color-paper'] : FONDO_DE_FABRICA[modo];
    }

    function aplicarTamano(tamano) {
        const raiz = document.documentElement;
        TAMANOS.forEach(valor => raiz.classList.remove(`texto-${valor}`));
        const valido = TAMANOS.includes(tamano) ? tamano : 'normal';
        if (valido !== 'normal') raiz.classList.add(`texto-${valido}`);
    }

    function animacionesGuardadas() {
        const guardado = Almacen.leerPreferencia(CLAVE_ANIMACIONES);
        return ANIMACIONES.includes(guardado) ? guardado : 'sistema';
    }

    function aplicarAnimaciones(valor) {
        document.documentElement.classList.toggle('movimiento-reducido', valor === 'reducidas');
    }

    function movimientoReducido() {
        return document.documentElement.classList.contains('movimiento-reducido')
            || Boolean(consultaMovimiento && consultaMovimiento.matches);
    }

    function reaplicar() {
        aplicarAnimaciones(animacionesGuardadas());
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
        CLAVE_ANIMACIONES,
        CLAVE_COLOR,
        colorGuardado,
        textoDeColor,
        aplicarAnimaciones,
        animacionesGuardadas,
        movimientoReducido,
        aplicarTema,
        aplicarTamano,
        reaplicar,
        temaGuardado,
        tamanoGuardado
    };
})();
