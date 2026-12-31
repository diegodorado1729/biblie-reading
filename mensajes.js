// Mensajes de la app. Los que ofrecen algo ("Deshacer") flotan abajo y se van solos; los de error se quedan.
// Todos se cierran con la ×. Hay un solo mensaje pasajero a la vez: el nuevo reemplaza al anterior.
// Usa retirarAviso, de app.js, que se llama recién al cerrar.
const Mensajes = (function () {
    'use strict';

    const DURACION = 8000;
    let actual = null; // { contenedor, caja, resta, reloj, desde, encima, volverA }
    let conTeclado = false; // el último gesto fue de teclado; un foco puesto tras un clic o un toque no frena el tiempo

    function botonCerrar(alPulsar) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'mensaje__cerrar';
        boton.setAttribute('aria-label', 'Cerrá el mensaje');
        boton.addEventListener('click', alPulsar);
        return boton;
    }

    const visible = elemento => Boolean(elemento && elemento.isConnected && elemento.getClientRects().length);

    // Lleva el foco a un lugar lógico de la pantalla, sin desplazarla.
    function enfocar(volverA) {
        const destino = [volverA && volverA(), document.getElementById('btnConfig')].find(visible);
        if (destino) destino.focus({ preventScroll: true });
    }

    function frenado() {
        const foco = document.activeElement;
        return actual.encima || document.hidden
            || conTeclado && actual.caja.contains(foco) && foco.matches(':focus-visible');
    }

    function actualizar() {
        if (!actual) return;
        const frenar = frenado();
        if (frenar && actual.reloj !== null) {
            clearTimeout(actual.reloj);
            actual.reloj = null;
            actual.resta = Math.max(0, actual.resta - (performance.now() - actual.desde));
        } else if (!frenar && actual.reloj === null) {
            actual.desde = performance.now();
            actual.reloj = setTimeout(cerrar, actual.resta);
        }
    }

    // Quita el mensaje de ese lugar. No deshace nada.
    function quitar(contenedor) {
        if (actual && actual.contenedor === contenedor) {
            clearTimeout(actual.reloj);
            actual = null;
        }
        retirarAviso(contenedor);
    }

    function cerrar() {
        if (!actual) return;
        const { contenedor, caja, volverA } = actual;
        if (caja.contains(document.activeElement)) enfocar(volverA);
        quitar(contenedor);
    }

    // acciones: [{ texto, id?, atributos? }]; las atiende quien escucha el contenedor, o su alPulsar.
    function poner(contenedor, { texto, acciones = [], duracion = DURACION, volverA }) {
        if (actual && actual.contenedor !== contenedor) quitar(actual.contenedor);
        if (actual) clearTimeout(actual.reloj);

        const caja = document.createElement('div');
        caja.className = 'deshacer__caja mensaje';
        const linea = document.createElement('span');
        linea.textContent = texto;
        caja.append(linea);
        acciones.forEach(({ texto: rotulo, id, atributos = {}, alPulsar }) => {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.textContent = rotulo;
            if (id) boton.id = id;
            Object.entries(atributos).forEach(([nombre, valor]) => boton.setAttribute(nombre, valor));
            if (alPulsar) boton.addEventListener('click', alPulsar);
            caja.append(' ', boton);
        });
        caja.append(botonCerrar(cerrar));

        const estado = { contenedor, caja, resta: duracion, reloj: null, desde: 0, encima: false, volverA };
        const encima = valor => evento => {
            if (evento.pointerType === 'touch' || actual !== estado) return;
            estado.encima = valor;
            actualizar();
        };
        caja.addEventListener('pointerenter', encima(true));
        caja.addEventListener('pointermove', encima(true));
        caja.addEventListener('pointerleave', encima(false));
        ['focusin', 'focusout'].forEach(tipo => caja.addEventListener(tipo, () => setTimeout(actualizar, 0)));
        contenedor.replaceChildren(caja);
        actual = estado;
        actualizar();
    }

    // Aviso de error: se queda hasta que lo cierren (o hasta que quien lo puso lo cambie).
    function error(contenedor, texto, { alCerrar, volverA } = {}) {
        const linea = document.createElement('span');
        linea.textContent = texto;
        const boton = botonCerrar(() => {
            if (contenedor.contains(document.activeElement)) enfocar(volverA);
            if (alCerrar) alCerrar();
            else contenedor.replaceChildren();
        });
        contenedor.replaceChildren(linea, boton);
    }

    document.addEventListener('keydown', () => { conTeclado = true; actualizar(); }, true);
    document.addEventListener('pointerdown', () => { conTeclado = false; actualizar(); }, true);
    document.addEventListener('visibilitychange', actualizar);

    return { poner, quitar, error };
})();
