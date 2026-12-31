// Ventana de versículos. Intercepta el clic simple en cualquier enlace a BibleGateway y muestra el
// texto en la misma pantalla. El enlace conserva su dirección: Ctrl+clic o "abrir en otra pestaña"
// siguen yendo a BibleGateway.
(function () {
    'use strict';

    const ORIGEN = 'https://www.biblegateway.com/passage/';
    const ESPERA_MAXIMA = 12000;

    const dialogo = document.getElementById('dialogoBiblia');
    const titulo = document.getElementById('tituloBiblia');
    const indice = document.getElementById('indiceBiblia');
    const texto = document.getElementById('textoBiblia');
    const externo = document.getElementById('abrirRvr');
    const anterior = document.getElementById('bibliaAnterior');
    const siguiente = document.getElementById('bibliaSiguiente');

    let origen = null;
    let pedido = 0;
    let extremos = null; // { primero, ultimo } capítulos a la vista
    let reintento = null;

    function nodo(etiqueta, clase = '', contenido = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (contenido) nuevo.textContent = contenido;
        return nuevo;
    }

    function aplicarTamano() {
        texto.style.fontSize = `${1.1 * obtenerEscalaLector() / 100}rem`;
    }

    function cambiarTamano(paso) {
        const escala = Math.min(180, Math.max(80, obtenerEscalaLector() + paso));
        Almacen.guardarPreferencia(CLAVE_ESCALA_LECTOR, escala);
        aplicarEscalaLector(escala);
        aplicarTamano();
    }

    function prepararVecinos(primero, ultimo) {
        extremos = primero ? { primero, ultimo } : null;
        anterior.disabled = !extremos || !Biblia.capituloVecino(primero, -1);
        siguiente.disabled = !extremos || !Biblia.capituloVecino(ultimo, 1);
    }

    const resaltado = (rangos, c, v) => rangos.some(([c1, v1, c2, v2]) =>
        (c > c1 || c === c1 && v >= v1) && (c < c2 || c === c2 && v <= v2));

    function capituloDe(pasaje, capitulos, c) {
        const seccion = nodo('section', 'biblia__capitulo');
        seccion.dataset.libro = pasaje.libro.id;
        seccion.dataset.capitulo = c;
        const nombre = pasaje.libro.nombre === 'Salmos' ? 'Salmo' : pasaje.libro.nombre;
        seccion.append(nodo('h3', '', `${nombre} ${c}`));
        capitulos[c - 1].forEach((contenido, i) => {
            const p = nodo('p');
            p.dataset.v = `${c}:${i + 1}`;
            if (resaltado(pasaje.rangos, c, i + 1)) p.className = 'biblia__resaltado';
            p.append(nodo('sup', '', String(i + 1)), ` ${contenido}`);
            seccion.append(p);
        });
        return seccion;
    }

    function irA(elemento) {
        texto.scrollTop += elemento.getBoundingClientRect().top - texto.getBoundingClientRect().top - 8;
    }

    async function mostrar(pasajes, tituloTexto) {
        const actual = ++pedido;
        titulo.textContent = tituloTexto;
        indice.hidden = true;
        indice.replaceChildren();
        texto.replaceChildren(nodo('p', 'biblia__aviso', 'Cargando…'));
        prepararVecinos(null);
        reintento = () => mostrar(pasajes, tituloTexto);

        let libros;
        let plazo;
        try {
            libros = await Promise.race([
                Promise.all(pasajes.map(pasaje => Biblia.cargar(pasaje.libro))),
                new Promise((_, rechazar) => { plazo = setTimeout(() => rechazar(new Error('plazo')), ESPERA_MAXIMA); })
            ]);
        } catch {
            if (actual === pedido) fallar('No se pudo cargar el texto. Podés leerlo en BibleGateway.', true);
            return;
        } finally {
            clearTimeout(plazo);
        }
        if (actual !== pedido || !dialogo.open) return;

        const bloques = pasajes.map((pasaje, i) => {
            const bloque = nodo('div', 'biblia__pasaje');
            for (let c = pasaje.desde; c <= pasaje.hasta; c++) bloque.append(capituloDe(pasaje, libros[i], c));
            return bloque;
        });
        texto.replaceChildren(...bloques);
        if (pasajes.length > 1) {
            indice.hidden = false;
            indice.append(...pasajes.map((pasaje, i) => {
                const boton = nodo('button', 'boton-texto', pasaje.etiqueta);
                boton.type = 'button';
                boton.addEventListener('click', () => irA(bloques[i].querySelector('.biblia__resaltado') || bloques[i]));
                return boton;
            }));
        }
        const primero = pasajes[0];
        const ultimo = pasajes[pasajes.length - 1];
        prepararVecinos({ libro: primero.libro, capitulo: primero.desde }, { libro: ultimo.libro, capitulo: ultimo.hasta });
        texto.scrollTop = 0;
        const marca = bloques[0].querySelector('.biblia__resaltado');
        if (marca) irA(marca);
    }

    function fallar(mensaje, conReintento) {
        const aviso = nodo('p', 'biblia__aviso', mensaje);
        aviso.setAttribute('role', 'alert');
        texto.replaceChildren(aviso);
        if (conReintento) {
            const boton = nodo('button', 'boton', 'Reintentar');
            boton.type = 'button';
            boton.addEventListener('click', () => reintento());
            texto.append(boton);
        }
    }

    function abrir(cita, enlace) {
        origen = enlace;
        externo.href = enlace.href;
        aplicarTamano();
        if (!dialogo.open) {
            // Una entrada propia en el historial: "Atrás" cierra la ventana sin salir de la pantalla.
            history.pushState({ ...history.state, cita: true }, '');
            dialogo.showModal();
            titulo.focus();
        }
        const pasajes = Biblia.analizar(cita);
        if (!pasajes) {
            pedido++;
            titulo.textContent = cita;
            indice.hidden = true;
            prepararVecinos(null);
            fallar('No pudimos ubicar esta cita. Podés abrirla en BibleGateway.', false);
            return;
        }
        mostrar(pasajes, pasajes.length === 1 ? pasajes[0].etiqueta : cita);
    }

    function pasarCapitulo(paso) {
        if (!extremos) return;
        const destino = Biblia.capituloVecino(paso < 0 ? extremos.primero : extremos.ultimo, paso);
        if (!destino) return;
        const nombre = destino.libro.nombre === 'Salmos' ? 'Salmo' : destino.libro.nombre;
        const etiqueta = `${nombre} ${destino.capitulo}`;
        externo.href = urlBiblia(etiqueta);
        mostrar([{ libro: destino.libro, desde: destino.capitulo, hasta: destino.capitulo, rangos: [], etiqueta }], etiqueta);
    }

    // Abre en el lector el capítulo que está a la vista, con sus versículos resaltados.
    // Ocupa la entrada del historial de la ventana, así "Atrás" vuelve a la pantalla donde estaba.
    function leerEnLaBiblia() {
        const arriba = texto.getBoundingClientRect().top;
        const seccion = [...texto.querySelectorAll('.biblia__capitulo')].find(s => s.getBoundingClientRect().bottom > arriba + 40);
        if (!seccion) return;
        const marcados = [...seccion.querySelectorAll('.biblia__resaltado')].map(p => Number(p.dataset.v.split(':')[1]));
        let hasta = marcados[0];
        while (marcados.includes(hasta + 1)) hasta++;
        const versiculos = !marcados.length ? null : hasta > marcados[0] ? `${marcados[0]}-${hasta}` : String(marcados[0]);
        const destino = BibliaLector.ruta(Biblia.libro(seccion.dataset.libro), Number(seccion.dataset.capitulo), versiculos);
        const desde = location.hash;
        const altura = window.scrollY;
        recordarParrafo();
        history.replaceState({ interno: true, origen: desde }, '', `${location.pathname}${location.search}${destino}`);
        origen = null;
        dialogo.close();
        cambiarDeRuta();
        regreso = { hash: desde, altura };
    }

    let regreso = null;
    window.addEventListener('hashchange', () => {
        if (!regreso || location.hash !== regreso.hash) return;
        const { altura } = regreso;
        regreso = null;
        setTimeout(() => window.scrollTo(0, altura), 250);
    });

    document.getElementById('bibliaLeer').addEventListener('click', leerEnLaBiblia);
    document.getElementById('versionVentana').textContent = `${Biblia.version.nombre} · ${Biblia.version.licencia} · ${Biblia.version.fuente}`;

    document.addEventListener('click', evento => {
        const enlace = evento.target.closest?.(`a[href^="${ORIGEN}"]`);
        if (!enlace || enlace === externo || evento.defaultPrevented || evento.button !== 0
            || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
        evento.preventDefault();
        abrir(new URL(enlace.href).searchParams.get('search'), enlace);
    });

    document.getElementById('cerrarBiblia').addEventListener('click', () => dialogo.close());
    anterior.addEventListener('click', () => pasarCapitulo(-1));
    siguiente.addEventListener('click', () => pasarCapitulo(1));
    document.getElementById('bibliaMenos').addEventListener('click', () => cambiarTamano(-10));
    document.getElementById('bibliaMas').addEventListener('click', () => cambiarTamano(10));

    // Un toque afuera: el contenido llena el diálogo, así que solo el fondo tiene al diálogo como destino.
    let empezoAfuera = false;
    dialogo.addEventListener('pointerdown', evento => { empezoAfuera = evento.target === dialogo; });
    dialogo.addEventListener('click', evento => {
        if (evento.target === dialogo && empezoAfuera) dialogo.close();
    });

    dialogo.addEventListener('close', () => {
        pedido++;
        if (history.state && history.state.cita) history.back();
        if (origen && origen.isConnected) origen.focus({ preventScroll: true });
        origen = null;
    });
    window.addEventListener('popstate', () => {
        if (dialogo.open && !(history.state && history.state.cita)) dialogo.close();
    });
    window.addEventListener('hashchange', () => {
        if (dialogo.open) dialogo.close();
    });
    // Al recargar con la ventana abierta se descarta su entrada, para que "Atrás" no quede sin efecto.
    if (history.state && history.state.cita) history.back();
})();
