// Sección Biblia: entrada (#biblia), libro (#biblia/<libro>) y lector (#biblia/<libro>/<capítulo>[/<versículos>]).
// El texto, los nombres y la numeración salen de Biblia (biblia.js). Todo se escribe con textContent.
// Usa funciones de app.js, que se llaman recién al navegar.
const BibliaLector = (function () {
    'use strict';

    const CLAVE_VISTA = 'vistaBiblia';
    const PRIMERO_DEL_NUEVO = 'mateo';
    const elemento = id => document.getElementById(id);

    const entrada = elemento('bibliaContenido');
    const lector = elemento('lectorBiblia');
    const titulo = elemento('tituloCapitulo');
    const contenido = elemento('contenidoBiblia');
    const casilla = elemento('casillaCapitulo');
    const selectorLibro = elemento('bibliaLibro');
    const selectorCapitulo = elemento('bibliaCapitulo');
    const botonVista = elemento('bibliaVista');

    let actual = null; // { libro, capitulo, versiculos } en el lector
    let libroAbierto = null; // libro a la vista en la página de libro
    let pedido = 0;
    let temporizador = null;
    let listo = false; // el texto ya está y el lugar se puede guardar
    let movido = false; // ya se desplazó el texto a mano

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    function boton(clase, texto, alPulsar) {
        const nuevo = nodo('button', clase, texto);
        nuevo.type = 'button';
        if (alPulsar) nuevo.addEventListener('click', alPulsar);
        return nuevo;
    }

    const ruta = (libro, capitulo, versiculos) =>
        `#biblia${libro ? `/${libro.id}` : ''}${capitulo ? `/${capitulo}` : ''}${versiculos ? `/${versiculos}` : ''}`;
    const nombreCapitulo = (libro, capitulo) => `${libro.nombre === 'Salmos' ? 'Salmo' : libro.nombre} ${capitulo}`;
    const vista = () => (Almacen.leerPreferencia(CLAVE_VISTA) === 'corrido' ? 'corrido' : 'separados');
    const textoDeVersion = () => {
        const { nombre, licencia, fuente } = Biblia.version;
        return `${nombre} · ${licencia} · ${fuente}`;
    };

    // Capítulos leídos de cada libro: { genesis: 3, ... }
    function cuentaDeLeidos(leidos) {
        const cuenta = {};
        Object.entries(leidos).forEach(([clave, marca]) => {
            if (!marca.hecho) return;
            const id = clave.split(':')[0];
            cuenta[id] = (cuenta[id] || 0) + 1;
        });
        return cuenta;
    }

    // "#biblia...": devuelve la ruta, o null si no es de esta sección.
    function resolver(hash) {
        const partes = /^#biblia(?:\/([a-z0-9-]+)(?:\/(\d+)(?:\/(\d+(?:-\d+)?))?)?)?$/.exec(hash);
        if (!partes) return null;
        const [, id, numero, versiculos] = partes;
        if (!id) return { tipo: 'biblia' };
        const libro = Biblia.libro(id);
        if (!libro) return { tipo: 'invalida' };
        if (!numero) return { tipo: 'bibliaLibro', libro };
        const capitulo = Number(numero);
        if (capitulo < 1 || capitulo > libro.versiculos.length) return { tipo: 'invalida' };
        return { tipo: 'bibliaCapitulo', libro, capitulo, versiculos: versiculos || null };
    }

    /* ---------- entrada y libro ---------- */

    // Un libro solo abre su página; con capítulo o versículo, el lector.
    function destinoDe(libro, resto) {
        if (!resto) return libro.versiculos.length === 1 ? ruta(libro, 1) : ruta(libro);
        const pasajes = Biblia.analizar(`${libro.nombre} ${resto}`);
        if (!pasajes) return null;
        const { libro: del, desde, rangos } = pasajes[0];
        if (!rangos.length) return ruta(del, desde);
        const [c1, v1, c2, v2] = rangos[0];
        const hasta = c2 > c1 ? del.versiculos[c1 - 1] : v2;
        return ruta(del, c1, hasta > v1 ? `${v1}-${hasta}` : String(v1));
    }

    function buscador() {
        const forma = nodo('form', 'biblia-buscar');
        const etiqueta = nodo('label', '', 'Ir a una cita');
        etiqueta.htmlFor = 'bibliaCita';
        const campo = nodo('input');
        campo.id = 'bibliaCita';
        campo.type = 'text';
        campo.autocomplete = 'off';
        campo.enterKeyHint = 'go';
        campo.placeholder = 'Juan 3:16 o sal 23';
        campo.dataset.foco = 'cita';
        const error = nodo('p', 'biblia-buscar__error');
        error.setAttribute('role', 'alert');
        const ir = boton('boton', 'Ir');
        ir.type = 'submit';
        const linea = nodo('div', 'biblia-buscar__linea');
        linea.append(campo, ir);
        forma.append(etiqueta, linea, error);
        const opciones = nodo('div', 'biblia-buscar__opciones');
        opciones.setAttribute('role', 'status');
        forma.append(opciones);
        campo.addEventListener('input', () => {
            error.textContent = '';
            opciones.replaceChildren();
        });
        const noEncontrada = () => { error.textContent = 'No encontramos esa cita. Probá con «Juan 3:16» o «sal 23».'; };
        const abrirCita = (libro, resto) => {
            const destino = destinoDe(libro, resto);
            if (destino) navegarA(destino);
            else noEncontrada();
        };
        forma.addEventListener('submit', evento => {
            evento.preventDefault();
            if (!campo.value.trim()) return;
            opciones.replaceChildren();
            const hallado = Biblia.buscar(campo.value);
            if (!hallado) noEncontrada();
            else if (hallado.libros.length === 1) abrirCita(hallado.libros[0], hallado.resto);
            else {
                opciones.append(nodo('p', '', '¿Cuál buscás?'), ...hallado.libros.map(libro =>
                    boton('boton', `${libro.nombre} ${hallado.resto}`.trim(), () => abrirCita(libro, hallado.resto))));
            }
        });
        return forma;
    }

    function dibujarEntrada() {
        const cabecera = nodo('div', 'encabezado-selector');
        const h1 = nodo('h1', '', 'Biblia');
        h1.id = 'tituloBibliaSeccion';
        h1.tabIndex = -1;
        cabecera.append(h1, nodo('p', 'biblia__version', textoDeVersion()));
        const aviso = nodo('div', 'aviso-lugar');
        Avisos.en(aviso, 'biblia');
        const partes = [cabecera, aviso];

        const lugar = Almacen.leerLugarBiblia();
        const libroDelLugar = lugar && Biblia.libro(lugar.libro);
        if (libroDelLugar) {
            const seguir = boton('boton boton--principal biblia-seguir', `Seguí leyendo: ${nombreCapitulo(libroDelLugar, lugar.capitulo)}`,
                () => navegarA(ruta(libroDelLugar, lugar.capitulo)));
            seguir.dataset.foco = 'seguir';
            partes.push(seguir);
        }
        partes.push(buscador());

        const cuenta = cuentaDeLeidos(Almacen.leerLeidos());
        const todos = Biblia.libros();
        const corte = todos.findIndex(libro => libro.id === PRIMERO_DEL_NUEVO);
        [['Antiguo Testamento', todos.slice(0, corte)], ['Nuevo Testamento', todos.slice(corte)]].forEach(([nombre, libros]) => {
            const lista = nodo('ul', 'biblia-libros');
            libros.forEach(libro => {
                const item = nodo('li');
                const abrir = boton('biblia-libros__libro', '', () => navegarA(ruta(libro)));
                abrir.dataset.foco = `libro:${libro.id}`;
                abrir.append(nodo('span', '', libro.nombre));
                if (cuenta[libro.id]) abrir.append(nodo('span', 'biblia-libros__avance num', `${cuenta[libro.id]} / ${libro.versiculos.length}`));
                item.append(abrir);
                lista.append(item);
            });
            partes.push(nodo('h2', 'etiqueta', nombre), lista);
        });
        entrada.replaceChildren(...partes);
    }

    function dibujarLibro(libro) {
        const leidos = Almacen.leerLeidos();
        const hechos = cuentaDeLeidos(leidos)[libro.id] || 0;
        const total = libro.versiculos.length;
        const cabecera = nodo('div', 'encabezado-selector');
        const h1 = nodo('h1', '', libro.nombre);
        h1.id = 'tituloBibliaSeccion';
        h1.tabIndex = -1;
        const avance = nodo('p', 'bajada num', `${hechos} de ${total} ${total === 1 ? 'capítulo leído' : 'capítulos leídos'}`);
        const barra = nodo('div', 'biblia-avance');
        barra.setAttribute('aria-hidden', 'true');
        const relleno = nodo('div');
        relleno.style.transform = `scaleX(${hechos / total})`;
        barra.append(relleno);
        cabecera.append(h1, avance, barra);

        const grilla = nodo('ol', 'biblia-capitulos');
        for (let c = 1; c <= total; c++) {
            const leido = Boolean(leidos[`${libro.id}:${c}`]?.hecho);
            const item = nodo('li');
            const abrir = boton(`biblia-capitulos__capitulo num${leido ? ' es-leido' : ''}`, String(c), () => navegarA(ruta(libro, c)));
            abrir.dataset.foco = `capitulo:${c}`;
            abrir.setAttribute('aria-label', `Capítulo ${c}${leido ? ', leído' : ''}`);
            item.append(abrir);
            grilla.append(item);
        }
        entrada.replaceChildren(cabecera, grilla);
    }

    // Entrada o página de libro.
    function mostrarSeccion(destino) {
        const venia = libroAbierto;
        const anterior = actual;
        salirDelLector();
        mostrarPantalla('biblia');
        libroAbierto = destino.libro || null;
        elemento('btnVolverInicio').classList.toggle('oculto', Boolean(libroAbierto));
        elemento('btnVolverBiblia').classList.toggle('oculto', !libroAbierto);
        redibujarConFoco(entrada, () => (libroAbierto ? dibujarLibro(libroAbierto) : dibujarEntrada()));
        window.scrollTo(0, 0);
        // Al volver, el foco cae en lo que se dejó.
        const foco = libroAbierto ? anterior && anterior.libro === libroAbierto && `capitulo:${anterior.capitulo}`
            : venia && `libro:${venia.id}`;
        moverFocoTrasNavegar((foco && entrada.querySelector(`[data-foco="${foco}"]`)) || elemento('tituloBibliaSeccion'));
    }

    /* ---------- lector ---------- */

    function aplicarTamano() {
        contenido.style.fontSize = `${1.15 * obtenerEscalaLector() / 100}rem`;
        elemento('bibliaEscala').textContent = `${obtenerEscalaLector()}%`;
    }

    function cambiarTamano(paso) {
        const ancla = primerVersiculoVisible();
        const escala = Math.min(180, Math.max(80, obtenerEscalaLector() + paso));
        if (!Almacen.guardarPreferencia(CLAVE_ESCALA_LECTOR, escala)) avisarFalloDeGuardado('el tamaño del texto', true);
        aplicarEscalaLector(escala);
        aplicarTamano();
        irAlVersiculo(ancla);
    }

    function primerVersiculoVisible() {
        const arriba = contenido.getBoundingClientRect().top;
        // El primero que empieza a la vista: en texto corrido, el anterior suele terminar en el mismo renglón.
        const versiculos = [...contenido.querySelectorAll('[data-v]')];
        const versiculo = versiculos.find(v => v.getBoundingClientRect().top >= arriba - 4) || versiculos[versiculos.length - 1];
        return versiculo ? Number(versiculo.dataset.v) : 1;
    }

    function irAlVersiculo(numero) {
        const versiculo = contenido.querySelector(`[data-v="${numero}"]`);
        if (!versiculo || numero <= 1) {
            contenido.scrollTop = 0;
            return;
        }
        contenido.scrollTop += versiculo.getBoundingClientRect().top - contenido.getBoundingClientRect().top - 8;
    }

    function guardarLugar() {
        clearTimeout(temporizador);
        // Una consulta (ruta con versículos) no pisa la lectura en curso.
        if (!actual || !listo || actual.consulta) return;
        const lugar = { libro: actual.libro.id, capitulo: actual.capitulo, versiculo: primerVersiculoVisible() };
        if (!Almacen.guardarLugarBiblia(lugar)) avisarFalloDeGuardado('el lugar donde quedaste', true);
    }

    function salirDelLector() {
        if (!actual) return;
        guardarLugar();
        actual = null;
        listo = false;
        pedido++;
    }

    function marcarCasillas() {
        if (!actual) return;
        const hecho = Boolean(Almacen.leerLeidos()[`${actual.libro.id}:${actual.capitulo}`]?.hecho);
        casilla.checked = hecho;
        const fin = contenido.querySelector('.biblia-fin input');
        if (fin) fin.checked = hecho;
    }

    function marcar(evento) {
        const hecho = evento.target.checked;
        if (actual && Almacen.marcarCapitulo(`${actual.libro.id}:${actual.capitulo}`, hecho)) {
            ocultarAvisoAlmacen();
            if (hecho && actual.consulta) adoptarConsulta();
            marcarCasillas();
        } else {
            evento.target.checked = !hecho;
            avisarFalloDeGuardado('el capítulo leído', true);
        }
    }

    // Marcar como leído un capítulo consultado lo convierte en tu lectura.
    function adoptarConsulta() {
        actual.consulta = false;
        history.replaceState(history.state, '', `${location.pathname}${location.search}${ruta(actual.libro, actual.capitulo)}`);
        guardarLugar();
        ofrecerVuelta();
    }

    // Mientras dura la consulta se ofrece volver a la lectura guardada.
    function ofrecerVuelta() {
        const lugar = actual && actual.consulta && Almacen.leerLugarBiblia();
        const libro = lugar && Biblia.libro(lugar.libro);
        const volver = elemento('bibliaVolverLectura');
        volver.hidden = !libro;
        if (libro) volver.textContent = `Volver a tu lectura: ${nombreCapitulo(libro, lugar.capitulo)}`;
    }

    // Pasar de capítulo reemplaza la entrada del historial: "Volver" no retrocede capítulo por capítulo.
    function irACapitulo(libro, capitulo) {
        guardarLugar();
        history.replaceState(history.state, '', `${location.pathname}${location.search}${ruta(libro, capitulo)}`);
        cambiarDeRuta();
        titulo.focus({ preventScroll: true });
    }

    function pasarCapitulo(paso) {
        const vecino = actual && Biblia.capituloVecino(actual, paso);
        if (vecino) irACapitulo(vecino.libro, vecino.capitulo);
    }

    function pie() {
        const fin = nodo('div', 'biblia-fin');
        const etiqueta = nodo('label', 'lectura-casilla');
        const marco = nodo('span', 'casilla');
        const entradaMarca = nodo('input');
        entradaMarca.type = 'checkbox';
        entradaMarca.addEventListener('change', marcar);
        const tilde = nodo('span', 'casilla__tilde');
        tilde.setAttribute('aria-hidden', 'true');
        marco.append(entradaMarca, tilde);
        etiqueta.append(marco, nodo('span', '', 'Capítulo leído'));
        const vecinos = nodo('div', 'biblia-fin__vecinos');
        [[-1, '← ', ''], [1, '', ' →']].forEach(([paso, antes, despues]) => {
            const vecino = Biblia.capituloVecino(actual, paso);
            if (vecino) vecinos.append(boton('boton', `${antes}${nombreCapitulo(vecino.libro, vecino.capitulo)}${despues}`, () => pasarCapitulo(paso)));
        });
        fin.append(etiqueta, vecinos);
        return fin;
    }

    function dibujarTexto(versos) {
        const [desde, hasta] = actual.versiculos ? actual.versiculos.split('-').map(Number) : [0, 0];
        const corrido = vista() === 'corrido';
        const caja = nodo('div', `biblia-capitulo biblia-capitulo--${vista()}`);
        const lista = corrido ? nodo('p') : caja;
        versos.forEach((texto, i) => {
            const numero = i + 1;
            const verso = nodo(corrido ? 'span' : 'p', desde && numero >= desde && numero <= (hasta || desde) ? 'biblia__resaltado' : '');
            verso.dataset.v = numero;
            verso.append(nodo('sup', '', String(numero)), ` ${texto}`);
            lista.append(verso);
            if (corrido) lista.append(' ');
        });
        if (corrido) caja.append(lista);
        contenido.replaceChildren(caja, pie());
        marcarCasillas();
    }

    function actualizarVista() {
        const corrido = vista() === 'corrido';
        botonVista.textContent = corrido ? 'Ver por versículos' : 'Texto corrido';
    }

    function llenarSelectores() {
        const { libro, capitulo } = actual;
        if (!selectorLibro.options.length) {
            selectorLibro.append(...Biblia.libros().map(l => new Option(l.nombre, l.id)));
        }
        selectorLibro.value = libro.id;
        selectorCapitulo.replaceChildren(...libro.versiculos.map((_, i) => new Option(String(i + 1), String(i + 1))));
        selectorCapitulo.value = String(capitulo);
        elemento('bibliaAntes').disabled = !Biblia.capituloVecino(actual, -1);
        elemento('bibliaDespues').disabled = !Biblia.capituloVecino(actual, 1);
    }

    async function mostrarCapitulo({ libro, capitulo, versiculos }) {
        salirDelLector();
        const este = ++pedido;
        const guardado = Almacen.leerLugarBiblia();
        actual = { libro, capitulo, versiculos, consulta: Boolean(versiculos) };
        mostrarPantalla('lectorBiblia');
        ofrecerVuelta();
        window.scrollTo(0, 0);
        titulo.textContent = nombreCapitulo(libro, capitulo);
        elemento('versionCapitulo').textContent = Biblia.version.nombre;
        llenarSelectores();
        actualizarVista();
        aplicarTamano();
        marcarCasillas();
        const cargando = nodo('p', 'biblia__aviso', 'Cargando…');
        cargando.setAttribute('role', 'status');
        contenido.replaceChildren(cargando);
        contenido.scrollTop = 0;
        moverFocoTrasNavegar(titulo);

        let capitulos;
        try {
            capitulos = await Biblia.cargar(libro);
        } catch {
            if (este !== pedido) return;
            const error = nodo('p', 'biblia__aviso', 'No se pudo cargar el texto.');
            error.setAttribute('role', 'alert');
            contenido.replaceChildren(error, boton('boton', 'Reintentar', () => mostrarCapitulo({ libro, capitulo, versiculos })));
            return;
        }
        if (este !== pedido) return;
        dibujarTexto(capitulos[capitulo - 1]);
        const inicio = versiculos ? Number(versiculos.split('-')[0])
            : guardado && guardado.libro === libro.id && guardado.capitulo === capitulo ? guardado.versiculo : 1;
        movido = false;
        irAlVersiculo(inicio);
        // Las fuentes pueden terminar de cargar después y correr el texto: se vuelve a anclar si todavía no leíste.
        if (document.fonts) await document.fonts.ready;
        if (este !== pedido) return;
        if (!movido) irAlVersiculo(inicio);
        listo = true;
        guardarLugar();
    }

    function mostrar(destino) {
        if (destino.tipo === 'bibliaCapitulo') mostrarCapitulo(destino);
        else mostrarSeccion(destino);
    }

    // Se pasó a una pantalla de otra sección.
    function salir() {
        salirDelLector();
        libroAbierto = null;
        elemento('btnVolverBiblia').classList.add('oculto');
    }

    // Otra pestaña o un respaldo cambiaron lo guardado.
    function refrescar() {
        if (actual) {
            marcarCasillas();
            ofrecerVuelta();
        } else if (pantallaActual === 'biblia') redibujarConFoco(entrada, () => (libroAbierto ? dibujarLibro(libroAbierto) : dibujarEntrada()));
    }

    // Fila de "Para hoy": la lectura libre, sin casilla.
    function paraHoy() {
        const lugar = Almacen.leerLugarBiblia();
        const libro = lugar && Biblia.libro(lugar.libro);
        if (!libro) return null;
        const leidos = Object.values(Almacen.leerLeidos()).filter(marca => marca.hecho).length;
        return {
            destino: ruta(libro, lugar.capitulo),
            texto: `Seguí en: ${nombreCapitulo(libro, lugar.capitulo)}`,
            leidos
        };
    }

    casilla.addEventListener('change', marcar);
    elemento('bibliaVolverLectura').addEventListener('click', () => {
        const lugar = Almacen.leerLugarBiblia();
        const libro = lugar && Biblia.libro(lugar.libro);
        if (libro) irACapitulo(libro, lugar.capitulo);
    });
    selectorLibro.addEventListener('change', () => irACapitulo(Biblia.libro(selectorLibro.value), 1));
    selectorCapitulo.addEventListener('change', () => irACapitulo(actual.libro, Number(selectorCapitulo.value)));
    elemento('bibliaAntes').addEventListener('click', () => pasarCapitulo(-1));
    elemento('bibliaDespues').addEventListener('click', () => pasarCapitulo(1));
    elemento('bibliaReducir').addEventListener('click', () => cambiarTamano(-10));
    elemento('bibliaAumentar').addEventListener('click', () => cambiarTamano(10));
    botonVista.addEventListener('click', () => {
        const ancla = primerVersiculoVisible();
        if (!Almacen.guardarPreferencia(CLAVE_VISTA, vista() === 'corrido' ? 'separados' : 'corrido')) {
            avisarFalloDeGuardado('la forma de ver el texto', true);
            return;
        }
        actualizarVista();
        if (!listo) return;
        Biblia.cargar(actual.libro).then(capitulos => {
            dibujarTexto(capitulos[actual.capitulo - 1]);
            irAlVersiculo(ancla);
        });
    });
    contenido.addEventListener('scroll', () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(guardarLugar, 300);
    }, { passive: true });
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(tipo => contenido.addEventListener(tipo, () => { movido = true; }, { passive: true }));
    window.addEventListener('pagehide', guardarLugar);
    // Vuelve a donde estaba (otra sección); si se entró directo por un enlace, va al libro.
    elemento('cerrarCapitulo').addEventListener('click', () => {
        if (history.state && history.state.interno) history.back();
        else volverA(ruta(actual.libro));
    });
    elemento('btnVolverBiblia').addEventListener('click', () => volverA('#biblia'));

    return { resolver, mostrar, salir, refrescar, paraHoy, ruta };
})();
