// Escuela Sabática: lista de lecciones, lectura por días y respuestas.
// Todo lo que viene de la lección o del navegador se escribe con textContent o value, nunca como HTML.
const Escuela = (function () {
    'use strict';

    const PAUSA = 700;
    const CREDITO = 'Guía de Estudio de la Biblia para la Escuela Sabática, edición para adultos. Texto incluido con autorización.';
    const INICIALES = { sab: 'S', dom: 'D', lun: 'L', mar: 'M', mie: 'M', jue: 'J', vie: 'V' };
    const NOMBRES = { sab: 'Sábado', dom: 'Domingo', lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes' };

    const CLAVE_MAESTROS = 'materialMaestros';
    const SIN_MAESTROS = 'Todavía no está el material de esta lección.';

    // clave de lección -> { base: elementos ya leídos, pendientes: cambios sin guardar }
    const memoria = new Map();
    const cargas = new Map();
    let vista = null; // { trimestre, n, dia } o { trimestre } en la lista
    let temporizador = null;
    let borrada = null;

    const contenedor = () => document.getElementById('escuelaContenido');
    const indiceDe = trimestre => (window.ESCUELA || {})[trimestre] || null;
    const trimestres = () => Object.keys(window.ESCUELA || {}).sort();
    // Material para maestros: apagado salvo que se active en Ajustes. Apagarlo no borra nada.
    const conMaestros = () => Almacen.leerPreferencia(CLAVE_MAESTROS) === 'si';
    const seccionDe = dia => (dia === 'maestros' ? 'mae' : dia);
    const nombreDe = seccion => (seccion === 'mae' ? 'maestros' : NOMBRES[seccion].toLowerCase());
    const esDeMaestros = id => id.includes('-mae-');

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    function boton(clase, texto, alPulsar) {
        const nuevo = nodo('button', clase, texto);
        nuevo.type = 'button';
        nuevo.addEventListener('click', alPulsar);
        return nuevo;
    }

    /* ---------- fechas y rutas ---------- */

    function partesDeFecha(iso) {
        const [a, m, d] = iso.split('-').map(Number);
        return new Date(a, m - 1, d);
    }

    const diaYMes = iso => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(partesDeFecha(iso));
    const fechaDeDia = dia => `${NOMBRES[dia.id]} ${diaYMes(dia.fecha)}`;

    // El sábado se abre la lección que se estudia ese día en la clase; antes o después del trimestre, nada.
    function diaAutomatico(indice, hoy) {
        if (hoy < indice.lecciones[0].dias[0].fecha) return null;
        const clase = indice.lecciones.find(leccion => leccion.sabado === hoy);
        if (clase) return { n: clase.n, dia: 'sab' };
        for (const leccion of indice.lecciones) {
            const dia = leccion.dias.find(d => d.fecha === hoy);
            if (dia) return { n: leccion.n, dia: dia.id };
        }
        return null;
    }

    const hashLista = trimestre => `#escuela/${trimestre}`;
    const hashDia = (trimestre, n, dia) => `#escuela/${trimestre}/${n}/${dia}`;
    const reemplazar = hash => history.replaceState(history.state, '', location.pathname + location.search + hash);

    // null si la ruta no es de esta sección.
    function resolver(hash, hoy) {
        if (hash !== '#escuela' && !hash.startsWith('#escuela/')) return null;
        const todos = trimestres();
        if (!todos.length) return { tipo: 'invalida' };
        if (hash === '#escuela') {
            const actual = todos.find(t => diaAutomatico(indiceDe(t), hoy));
            const trimestre = actual || todos[todos.length - 1];
            const auto = actual && diaAutomatico(indiceDe(actual), hoy);
            reemplazar(auto ? hashDia(trimestre, auto.n, auto.dia) : hashLista(trimestre));
            return auto ? { tipo: 'leccion', trimestre, ...auto } : { tipo: 'escuela', trimestre };
        }
        const [, trimestre, numero, dia, ...resto] = hash.split('/');
        const indice = indiceDe(trimestre);
        if (!indice) return { tipo: 'invalida' };
        if (numero === undefined) return { tipo: 'escuela', trimestre };
        const leccion = indice.lecciones.find(l => String(l.n) === numero);
        if (leccion && !resto.length) {
            const ruta = { tipo: 'leccion', trimestre, n: leccion.n, dia };
            if (dia === 'notas' || leccion.dias.some(d => d.id === dia) || dia === 'maestros' && conMaestros()) return ruta;
            // Apagado el ajuste, la dirección de maestros lleva al viernes.
            if (dia === 'maestros') {
                reemplazar(hashDia(trimestre, leccion.n, 'vie'));
                return { ...ruta, dia: 'vie' };
            }
        }
        reemplazar(hashLista(trimestre));
        return { tipo: 'escuela', trimestre };
    }

    /* ---------- texto completo, solo si está ---------- */

    const ESPERA_DEL_TEXTO = 12000;
    const delSitio = trimestre => (window.ESCUELA_TEXTOS || {})[trimestre] || null;
    // Vale el texto del sitio, para que las correcciones lleguen a todos; si no está, el archivo cargado.
    const textoDe = trimestre => delSitio(trimestre) || Material.leccion(trimestre);
    const textoResuelto = trimestre => Boolean(delSitio(trimestre)) || cargas.get(trimestre) === 'falta';

    // Agrega una sola vez el <script> con el texto; "presente" dice si ya está.
    function cargarGuion(clave, ruta, presente, alTerminar) {
        if (presente() || cargas.get(clave) === 'falta') {
            alTerminar();
            return;
        }
        const enCurso = cargas.get(clave);
        if (Array.isArray(enCurso)) {
            enCurso.push(alTerminar);
            return;
        }
        const espera = [alTerminar];
        cargas.set(clave, espera);
        const guion = nodo('script');
        guion.src = ruta;
        let terminado = false;
        // Con mala conexión el pedido puede no responder nunca: pasado el plazo se sigue sin texto.
        const fin = () => {
            if (terminado) return;
            terminado = true;
            clearTimeout(plazo);
            cargas.set(clave, presente() ? 'listo' : 'falta');
            if (!presente()) guion.remove();
            espera.forEach(funcion => funcion());
        };
        const plazo = setTimeout(fin, ESPERA_DEL_TEXTO);
        guion.addEventListener('load', fin);
        guion.addEventListener('error', fin);
        document.head.append(guion);
    }

    const cargarTexto = (trimestre, alTerminar) => cargarGuion(trimestre, `escuela/textos/${trimestre}.js`,
        () => delSitio(trimestre), alTerminar);

    /* ---------- material para maestros, un archivo por lección ---------- */

    const claveMaestros = (trimestre, n) => `maestros:${trimestre}:${n}`;
    const maestrosDelSitio = (trimestre, n) => (window.ESCUELA_MAESTROS || {})[`${trimestre}:${n}`] || null;
    const maestrosDe = (trimestre, n) => maestrosDelSitio(trimestre, n) || Material.maestros(trimestre, n);
    const maestrosResuelto = (trimestre, n) => Boolean(maestrosDelSitio(trimestre, n)) || cargas.get(claveMaestros(trimestre, n)) === 'falta';
    const usaMaestros = actual => actual.dia === 'maestros' || actual.dia === 'notas' && conMaestros();

    // Lo que necesita la vista antes de dibujarse.
    const vistaResuelta = actual => !actual.n || (actual.dia === 'maestros' || textoResuelto(actual.trimestre))
        && (!usaMaestros(actual) || maestrosResuelto(actual.trimestre, actual.n));

    function conMateriales(actual, alTerminar) {
        const maestros = () => {
            if (!usaMaestros(actual)) {
                alTerminar();
                return;
            }
            const { trimestre, n } = actual;
            cargarGuion(claveMaestros(trimestre, n), `escuela/maestros/${trimestre}-${String(n).padStart(2, '0')}.js`,
                () => maestrosDelSitio(trimestre, n), alTerminar);
        };
        if (actual.dia === 'maestros') maestros();
        else cargarTexto(actual.trimestre, maestros);
    }

    function reintentar() {
        guardar();
        const actual = vista;
        cargas.delete(actual.trimestre);
        contenedor().replaceChildren(nodo('p', 'esc-aviso', 'Cargando la lección…'));
        conMateriales(actual, () => {
            if (vista !== actual) return;
            dibujarVista();
            document.getElementById('tituloEscuela').focus({ preventScroll: true });
        });
    }

    /* ---------- guardado ---------- */

    function leccionGuardada(clave) {
        if (!memoria.has(clave)) memoria.set(clave, { base: Almacen.leerEscuela(clave), pendientes: {} });
        return memoria.get(clave);
    }

    const claveActual = () => EscuelaFormato.claveDe(vista.trimestre, vista.n);

    function elemento(id, clave = claveActual()) {
        const leccion = leccionGuardada(clave);
        return leccion.pendientes[id] || leccion.base.elementos[id] || null;
    }

    function estado(texto, esError = false) {
        const salida = document.getElementById('escuelaEstado');
        salida.classList.toggle('con-error', esError);
        if (esError) Mensajes.error(salida, texto, { volverA: () => document.getElementById('tituloEscuela') });
        else salida.textContent = texto;
    }

    function cambiar(id, valor, enElActo = false) {
        leccionGuardada(claveActual()).pendientes[id] = { ...valor, ts: Date.now() };
        clearTimeout(temporizador);
        if (enElActo) guardar();
        else temporizador = setTimeout(guardar, PAUSA);
    }

    function hayPendientes() {
        return [...memoria.values()].some(l => Object.keys(l.pendientes).length > 0);
    }

    function guardar() {
        clearTimeout(temporizador);
        let guardado = false;
        let fallo = false;
        memoria.forEach((leccion, clave) => {
            if (!Object.keys(leccion.pendientes).length) return;
            const nuevo = EscuelaFormato.aplicarPendientes(Almacen.leerEscuela(clave), leccion.base, leccion.pendientes);
            if (!Almacen.guardarEscuela(clave, nuevo)) {
                fallo = true;
                return;
            }
            leccion.base = nuevo;
            leccion.pendientes = {};
            guardado = true;
        });
        if (fallo) {
            estado(`No se pudo guardar. ${motivoDeFallo()} Tu texto sigue en pantalla: copialo antes de cerrar.`, true);
        } else if (guardado) {
            estado('Guardado');
            refrescarCampos();
        }
        return !fallo;
    }

    // Otra pestaña (o una importación) cambió lo guardado. Lo que está sin guardar acá se conserva.
    function alCambiarAlmacen(cambiada) {
        memoria.forEach((leccion, clave) => {
            if (cambiada !== null && cambiada !== clave) return;
            const nuevo = Almacen.leerEscuela(clave);
            Object.keys(leccion.pendientes).forEach(id => {
                if (leccion.base.elementos[id]) nuevo.elementos[id] = leccion.base.elementos[id];
                else delete nuevo.elementos[id];
            });
            leccion.base = nuevo;
        });
        if (vista && vista.n) refrescarCampos();
        else if (vista) dibujarLista();
    }

    /* ---------- campos ---------- */

    function ajustarAlto(area) {
        if (!area.getClientRects().length) return;
        area.style.height = 'auto';
        area.style.height = `${area.scrollHeight}px`;
    }

    const ajustarTodos = () => contenedor().querySelectorAll('textarea').forEach(ajustarAlto);

    // Con teclado virtual queda poco alto: el campo enfocado se mantiene entero y sin el aviso encima.
    function dejarALaVista(area) {
        const margen = parseFloat(getComputedStyle(area).scrollMarginTop) + parseFloat(getComputedStyle(area).scrollMarginBottom);
        if (area.offsetHeight + margen <= window.innerHeight) area.scrollIntoView({ block: 'nearest' });
    }

    // Renglones dibujados: un textarea que arranca con los renglones impresos y crece al escribir.
    function areaDe(id, filas, etiqueta) {
        const area = nodo('textarea', 'renglones');
        area.rows = filas;
        area.dataset.elemento = id;
        area.setAttribute('aria-label', etiqueta);
        area.value = (elemento(id) || {}).texto || '';
        area.addEventListener('input', () => {
            ajustarAlto(area);
            dejarALaVista(area);
            estado('');
            cambiar(id, { texto: area.value });
        });
        area.addEventListener('blur', () => guardar());
        return area;
    }

    function cajaDeCampo(campo, etiqueta) {
        const id = EscuelaFormato.claveRespuesta(campo);
        const caja = nodo('div', `campo campo--${campo.tipo}`);
        const abrir = () => {
            const area = areaDe(id, campo.renglones || 2, etiqueta);
            caja.replaceChildren(area);
            return area;
        };
        if (campo.tipo === 'opcional' && !(elemento(id) || {}).texto) {
            const agregar = boton('boton-texto', 'Agregar respuesta', () => {
                const area = abrir();
                ajustarAlto(area);
                area.focus();
            });
            agregar.setAttribute('aria-label', `Agregar respuesta: ${etiqueta}`);
            agregar.dataset.plegado = id;
            agregar.abrirCampo = abrir;
            caja.append(agregar);
        } else {
            abrir();
        }
        return caja;
    }

    function refrescarCampos() {
        if (!vista || !vista.n) return;
        if (vista.dia === 'notas') {
            redibujarConFoco(contenedor(), dibujarMisNotas);
            return;
        }
        contenedor().querySelectorAll('button[data-plegado]').forEach(agregar => {
            if ((elemento(agregar.dataset.plegado) || {}).texto) agregar.abrirCampo();
        });
        const leccion = leccionGuardada(claveActual());
        contenedor().querySelectorAll('textarea[data-elemento]').forEach(area => {
            const id = area.dataset.elemento;
            const texto = (elemento(id) || {}).texto || '';
            if (!leccion.pendientes[id] && area.value !== texto) area.value = texto;
        });
        const casilla = document.getElementById('casillaEstudiado');
        if (casilla) casilla.checked = Boolean((elemento(`estudiado:${vista.dia}`) || {}).hecho);
        marcarDias();
        dibujarSinUbicar();
        Anotaciones.dibujar();
        ajustarTodos();
    }

    /* ---------- texto de la lección ---------- */

    function enlace(texto, ref, clase = 'ref-texto') {
        const a = nodo('a', clase, texto);
        a.href = urlBiblia(ref);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.title = `Leé ${ref}`;
        return a;
    }

    function pintar(destino, segmentos) {
        (segmentos || []).forEach(segmento => {
            if (typeof segmento === 'string') {
                destino.append(segmento);
                return;
            }
            const parte = segmento.ref ? enlace(segmento.texto, segmento.ref) : document.createTextNode(segmento.texto);
            if (segmento.i) {
                const cursiva = nodo('em');
                cursiva.append(parte);
                destino.append(cursiva);
            } else {
                destino.append(parte);
            }
        });
        return destino;
    }

    const plano = segmentos => (segmentos || []).map(s => (typeof s === 'string' ? s : s.texto)).join('');
    const parrafo = (clase, segmentos) => pintar(nodo('p', clase), segmentos);

    function tablaDe(bloque, etiquetaDe) {
        const tabla = nodo('table', 'esc-tabla');
        // Título, versículo y un renglón: en el teléfono los dos primeros comparten línea.
        if (bloque.filas.every(f => f.length === 3 && !Array.isArray(f[2]))) tabla.classList.add('esc-tabla--renglon');
        tabla.setAttribute('role', 'table');
        const titulos = bloque.cabecera ? bloque.cabecera.map(plano) : [];
        if (bloque.cabecera) {
            const fila = nodo('tr');
            fila.setAttribute('role', 'row');
            bloque.cabecera.forEach(celda => {
                const th = pintar(nodo('th'), celda);
                th.setAttribute('role', 'columnheader');
                th.scope = 'col';
                fila.append(th);
            });
            const cabeza = nodo('thead');
            cabeza.append(fila);
            tabla.append(cabeza);
        }
        const cuerpo = nodo('tbody');
        bloque.filas.forEach(celdas => {
            const fila = nodo('tr');
            fila.setAttribute('role', 'row');
            celdas.forEach((celda, i) => {
                const td = nodo('td');
                td.setAttribute('role', 'cell');
                if (titulos[i]) td.dataset.titulo = titulos[i];
                if (Array.isArray(celda)) {
                    pintar(td, celda);
                    if (!celda.length) td.classList.add('esc-tabla__vacia');
                } else {
                    td.append(cajaDeCampo(celda, `${titulos[i]} de ${plano(celdas[0])}`));
                    etiquetaDe();
                }
                fila.append(td);
            });
            cuerpo.append(fila);
        });
        tabla.append(cuerpo);
        return tabla;
    }

    // Devuelve los nodos del día. "numero" cuenta los campos para sus etiquetas accesibles.
    function cuerpoConTexto(dia) {
        const salida = [];
        let numero = 0;
        const etiqueta = () => `Respuesta ${++numero}`;
        let reflexion = null;

        dia.bloques.forEach(bloque => {
            let nuevo;
            switch (bloque.t) {
                case 'campo': {
                    const caja = cajaDeCampo(bloque, etiqueta());
                    if (bloque.rotulo) {
                        nuevo = nodo('div', 'esc-espacio');
                        nuevo.append(parrafo('esc-espacio__rotulo', bloque.rotulo), caja);
                        caja.querySelector('textarea')?.setAttribute('aria-label', plano(bloque.rotulo));
                        break;
                    }
                    if (reflexion) {
                        reflexion.append(caja);
                        reflexion = null;
                        return;
                    }
                    nuevo = caja;
                    break;
                }
                case 'estudio':
                case 'memorizar':
                    nuevo = nodo('div', `esc-caja esc-${bloque.t}`);
                    nuevo.append(nodo('p', 'etiqueta', bloque.rotulo), parrafo('', bloque.x));
                    break;
                case 'reflexion':
                    nuevo = reflexion = nodo('div', 'esc-reflexion');
                    nuevo.append(parrafo('', bloque.x));
                    break;
                case 'lista':
                    nuevo = nodo(bloque.ordenada ? 'ol' : 'ul', 'esc-lista');
                    bloque.items.forEach(item => nuevo.append(pintar(nodo('li'), item)));
                    break;
                case 'dialogar': {
                    nuevo = nodo('section', 'esc-dialogar');
                    const lista = nodo('ol', 'esc-lista');
                    bloque.items.forEach(item => {
                        const li = nodo('li');
                        li.append(parrafo('', item.x), cajaDeCampo(item.campo, etiqueta()));
                        lista.append(li);
                    });
                    nuevo.append(nodo('h2', '', bloque.rotulo), lista);
                    break;
                }
                case 'tabla':
                    nuevo = tablaDe(bloque, etiqueta);
                    break;
                case 'diagrama':
                    nuevo = dibujarDiagrama(bloque, pintar);
                    break;
                default:
                    nuevo = parrafo({ pregunta: 'esc-pregunta', cita: 'esc-cita' }[bloque.t] || '', bloque.x);
                    if (bloque.capital) nuevo.classList.add('esc-capital');
            }
            if (bloque.t === 'campo') {
                salida.push(nuevo);
                return;
            }
            nuevo.dataset.bloque = bloque.id;
            salida.push(Anotaciones.envolver(nuevo, bloque));
        });
        return salida;
    }

    function cuerpoSinTexto(dia) {
        const cargar = boton('boton', 'Cargar mi archivo', () => {});
        cargar.dataset.cargarMaterial = '';
        const acciones = nodo('div', 'esc-pasos');
        acciones.append(boton('boton boton--principal', 'Reintentar', reintentar), cargar);
        const salida = [
            nodo('p', 'esc-aviso', 'No se pudo cargar el texto de la lección. Tus respuestas se guardan igual.'),
            nodo('p', 'esc-aviso', 'Usalo junto con tu folleto.'),
            acciones
        ];
        if (dia.refs.length) {
            const lista = nodo('ul', 'esc-versiculos');
            dia.refs.forEach(ref => {
                const li = nodo('li');
                li.append(enlace(ref, ref, 'referencia-enlace'));
                lista.append(li);
            });
            salida.push(nodo('h2', 'etiqueta', 'Versículos'), lista);
        }
        dia.campos.forEach((campo, i) => {
            const bloque = nodo('div', 'esc-numerada');
            const nombre = `Pregunta ${i + 1}`;
            bloque.append(nodo('p', 'esc-pregunta', nombre), cajaDeCampo(campo, nombre));
            salida.push(bloque);
        });
        return salida;
    }

    /* ---------- pantalla de un día ---------- */

    function vecino(indice, n, dia, paso) {
        const extra = conMaestros() || dia === 'maestros' ? ['maestros'] : [];
        const planos = indice.lecciones.flatMap(l => [...l.dias.map(d => d.id), ...extra].map(id => ({ n: l.n, dia: id })));
        return planos[planos.findIndex(d => d.n === n && d.dia === dia) + paso] || null;
    }

    function irADia(n, dia) {
        guardar();
        reemplazar(hashDia(vista.trimestre, n, dia));
        renderizarRuta();
    }

    function botonVecino(indice, paso, clase, texto, etiqueta) {
        const destino = vecino(indice, vista.n, vista.dia, paso);
        const nuevo = boton(clase, texto, () => irADia(destino.n, destino.dia));
        nuevo.setAttribute('aria-label', etiqueta);
        nuevo.dataset.foco = `paso:${paso}:${clase}`;
        nuevo.disabled = !destino;
        return nuevo;
    }

    function navegacionDeDias(indice, leccion) {
        const nav = nodo('nav', 'esc-dias');
        nav.setAttribute('aria-label', 'Días de la lección');
        leccion.dias.forEach(dia => {
            const b = boton('esc-dia', '', () => irADia(leccion.n, dia.id));
            b.dataset.dia = dia.id;
            b.dataset.foco = `dia:${dia.id}`;
            b.append(nodo('span', 'esc-dia__letra', INICIALES[dia.id]), nodo('span', 'esc-dia__marca'));
            if (dia.id === vista.dia) b.setAttribute('aria-current', 'page');
            nav.append(b);
        });
        if (conMaestros()) {
            const b = boton('esc-dia esc-dia--maestros', 'Maestros', () => irADia(leccion.n, 'maestros'));
            b.dataset.foco = 'dia:maestros';
            b.setAttribute('aria-label', 'Maestros: material de la lección');
            if (vista.dia === 'maestros') b.setAttribute('aria-current', 'page');
            nav.classList.add('esc-dias--maestros');
            nav.append(b);
        }
        return nav;
    }

    // Hoy y completados se distinguen con forma y con texto accesible, no solo con color.
    function marcarDias() {
        if (!vista || !vista.n || vista.dia === 'notas') return;
        const hoy = hoyISO();
        const leccion = indiceDe(vista.trimestre).lecciones[vista.n - 1];
        contenedor().querySelectorAll('.esc-dia[data-dia]').forEach(b => {
            const dia = leccion.dias.find(d => d.id === b.dataset.dia);
            const hecho = Boolean((elemento(`estudiado:${dia.id}`) || {}).hecho);
            const esHoy = dia.fecha === hoy;
            b.classList.toggle('es-hoy', esHoy);
            b.classList.toggle('es-hecho', hecho);
            b.querySelector('.esc-dia__marca').textContent = hecho ? '✓' : '';
            b.setAttribute('aria-label', `${fechaDeDia(dia)}${esHoy ? ', hoy' : ''}${hecho ? ', estudiado' : ''}`);
        });
    }

    function ofrecerSiguiente() {
        const caja = document.getElementById('escuelaSiguiente');
        if (!caja) return;
        const indice = indiceDe(vista.trimestre);
        const leccion = indice.lecciones[vista.n - 1];
        const siguiente = indice.lecciones[vista.n];
        caja.replaceChildren();
        caja.hidden = leccion.sabado !== hoyISO();
        if (caja.hidden) return;
        const pasos = nodo('div', 'esc-pasos');
        pasos.append(boton('boton boton--principal', 'Mis notas de la semana', () => irADia(leccion.n, 'notas')));
        if (siguiente) pasos.append(boton('boton', 'Empezar la lección siguiente', () => irADia(siguiente.n, 'sab')));
        caja.append(nodo('p', '', `Hoy se estudia en clase la lección ${leccion.n}.`), pasos);
    }

    function cambiarTamano(paso) {
        const escala = Math.min(180, Math.max(80, obtenerEscalaLector() + paso));
        if (!Almacen.guardarPreferencia(CLAVE_ESCALA_LECTOR, escala)) estado('No se pudo guardar el tamaño del texto.', true);
        aplicarTamano(escala);
        aplicarEscalaLector(escala);
    }

    function aplicarTamano(escala = obtenerEscalaLector()) {
        const lectura = contenedor().querySelector('.esc-columnas');
        if (!lectura) return;
        lectura.style.fontSize = `${1.15 * escala / 100}rem`;
        document.getElementById('escuelaEscala').textContent = `${escala}%`;
        ajustarTodos();
        Anotaciones.acomodar();
    }

    function controlDeTamano() {
        const control = nodo('div', 'esc-tamano');
        control.setAttribute('role', 'group');
        control.setAttribute('aria-label', 'Tamaño del texto');
        const menos = boton('boton boton--icono', 'A−', () => cambiarTamano(-10));
        menos.setAttribute('aria-label', 'Reducí el tamaño del texto');
        const mas = boton('boton boton--icono', 'A+', () => cambiarTamano(10));
        mas.setAttribute('aria-label', 'Aumentá el tamaño del texto');
        const valor = nodo('span', 'num');
        valor.id = 'escuelaEscala';
        control.append(menos, valor, mas);
        return control;
    }

    function casillaDeEstudiado() {
        const etiqueta = nodo('label', 'lectura-casilla esc-estudiado');
        const marco = nodo('span', 'casilla');
        const casilla = nodo('input');
        casilla.type = 'checkbox';
        casilla.id = 'casillaEstudiado';
        const id = `estudiado:${vista.dia}`;
        casilla.checked = Boolean((elemento(id) || {}).hecho);
        casilla.addEventListener('change', () => {
            cambiar(id, { hecho: casilla.checked }, true);
            marcarDias();
        });
        const tilde = nodo('span', 'casilla__tilde');
        tilde.setAttribute('aria-hidden', 'true');
        marco.append(casilla, tilde);
        etiqueta.append(marco, nodo('span', '', 'Día estudiado'));
        return etiqueta;
    }

    function notaDelDia() {
        const margen = nodo('aside', 'esc-margen');
        const id = `dia:${seccionDe(vista.dia)}`;
        const rotulo = vista.dia === 'maestros' ? 'Nota de maestros' : 'Nota del día';
        const area = areaDe(id, 4, rotulo);
        const aviso = nodo('div', 'esc-deshacer mensaje-lugar');
        aviso.setAttribute('role', 'status');
        const escribir = texto => {
            area.value = texto;
            cambiar(id, { texto }, true);
            ajustarAlto(area);
        };
        const borrar = boton('boton-texto', 'Borrar nota', () => {
            if (!area.value) return;
            borrada = area.value;
            escribir('');
            Mensajes.poner(aviso, {
                texto: 'Borraste la nota.',
                acciones: [{ texto: 'Deshacer', alPulsar: () => {
                    escribir(borrada);
                    Mensajes.quitar(aviso);
                    area.focus();
                } }],
                volverA: () => borrar
            });
            aviso.querySelector('button').focus();
        });
        margen.append(nodo('h2', 'etiqueta', rotulo), area, borrar, aviso);
        return margen;
    }

    function dibujarSinUbicar() {
        const caja = document.getElementById('escuelaSinUbicar');
        if (!caja) return;
        const leccion = indiceDe(vista.trimestre).lecciones[vista.n - 1];
        // Cada vista avisa solo de lo suyo: los días de lo de los días, maestros de lo de maestros.
        const enMaestros = vista.dia === 'maestros';
        const material = enMaestros ? maestrosDe(vista.trimestre, vista.n) : null;
        caja.replaceChildren();
        caja.hidden = true;
        if (enMaestros && !material) return;
        const campos = enMaestros ? material.bloques.filter(b => b.t === 'campo') : leccion.dias.flatMap(d => d.campos);
        const conocidas = new Set(campos.map(EscuelaFormato.claveRespuesta));
        const guardada = leccionGuardada(claveActual());
        const sueltas = Object.entries({ ...guardada.base.elementos, ...guardada.pendientes })
            .filter(([id, e]) => EscuelaFormato.tipoDe(id) === 'respuesta' && e.texto && !conocidas.has(id) && esDeMaestros(id) === enMaestros)
            .sort(([a], [b]) => a.localeCompare(b));
        const completa = enMaestros ? null : textoDe(vista.trimestre)?.lecciones[vista.n - 1];
        const bloques = enMaestros ? material.bloques : completa?.dias.flatMap(d => d.bloques);
        const perdidas = bloques ? Anotaciones.sinUbicar(bloques.filter(b => b.id && b.t !== 'campo'))
            .filter(p => esDeMaestros(p.bloque) === enMaestros) : [];
        caja.hidden = !sueltas.length && !perdidas.length;
        if (caja.hidden) return;
        if (perdidas.length) {
            caja.append(nodo('h2', '', 'Notas y subrayados sin ubicar'),
                nodo('p', 'esc-aviso', 'El párrafo cambió al actualizar la lección. Siguen guardados.'));
            perdidas.forEach(({ id, tipo, texto, bloque }) => {
                const dia = /-(sab|dom|lun|mar|mie|jue|vie|mae)-/.exec(bloque)[1];
                const item = nodo('div', 'esc-suelta');
                const borrar = boton('boton-texto', 'Borrar', () => {
                    Anotaciones.borrar(id);
                    dibujarSinUbicar();
                });
                item.append(nodo('p', 'etiqueta', `${tipo} de ${nombreDe(dia)}`), nodo('p', 'esc-suelta__texto', texto), borrar);
                caja.append(item);
            });
        }
        if (!sueltas.length) return;
        caja.append(
            nodo('h2', '', 'Respuestas sin ubicar'),
            nodo('p', 'esc-aviso', 'La pregunta cambió al actualizar la lección. Tus respuestas siguen guardadas.')
        );
        sueltas.forEach(([id, e]) => {
            const dia = /-(sab|dom|lun|mar|mie|jue|vie|mae)-/.exec(id)[1];
            const item = nodo('div', 'esc-suelta');
            item.append(nodo('p', 'etiqueta', `De ${nombreDe(dia)}`), nodo('p', 'esc-suelta__texto', e.texto));
            caja.append(item);
        });
    }

    function dibujarDia() {
        const indice = indiceDe(vista.trimestre);
        const leccion = indice.lecciones[vista.n - 1];
        const dia = leccion.dias.find(d => d.id === vista.dia);
        const completo = textoDe(vista.trimestre)?.lecciones[vista.n - 1]?.dias.find(d => d.id === vista.dia);

        const siguiente = nodo('div', 'esc-siguiente');
        siguiente.id = 'escuelaSiguiente';
        const barra = barraDeDias(indice, leccion);

        const lectura = nodo('article', 'esc-lectura');
        const encabezado = nodo('header', 'esc-encabezado');
        encabezado.append(nodo('p', 'esc-fecha', `Lección ${leccion.n} | ${fechaDeDia(dia)}`));
        const titulo = nodo('h1', vista.dia === 'sab' ? 'esc-portada' : 'esc-titulo');
        titulo.id = 'tituloEscuela';
        titulo.tabIndex = -1;
        if (completo) pintar(titulo, completo.tituloSegmentos);
        else titulo.textContent = dia.titulo;
        encabezado.append(titulo);
        if (vista.dia === 'sab') encabezado.append(nodo('p', 'esc-para', `Para el sábado ${diaYMes(leccion.sabado)}`));

        const sueltas = seccionSinUbicar();
        const pie = nodo('div', 'esc-pie');
        pie.append(casillaDeEstudiado(), pasosDelPie(indice));
        lectura.append(encabezado, ...(completo ? cuerpoConTexto(completo) : cuerpoSinTexto(dia)), sueltas, pie);
        if (completo) lectura.append(nodo('p', 'esc-credito', CREDITO));

        const columnas = nodo('div', 'esc-columnas');
        columnas.append(lectura, notaDelDia());
        contenedor().replaceChildren(siguiente, barra, enlaceAMisNotas(leccion), columnas);
        terminarDibujo();
    }

    function barraDeDias(indice, leccion) {
        const barra = nodo('div', 'esc-barra');
        barra.append(
            botonVecino(indice, -1, 'boton boton--icono esc-flecha esc-flecha--antes', '←', 'Día anterior'),
            navegacionDeDias(indice, leccion),
            botonVecino(indice, 1, 'boton boton--icono esc-flecha esc-flecha--despues', '→', 'Día siguiente'),
            controlDeTamano()
        );
        return barra;
    }

    function seccionSinUbicar() {
        const sueltas = nodo('section', 'esc-sueltas');
        sueltas.id = 'escuelaSinUbicar';
        return sueltas;
    }

    function pasosDelPie(indice) {
        const pasos = nodo('div', 'esc-pasos');
        pasos.append(
            botonVecino(indice, -1, 'boton', '← Anterior', 'Día anterior'),
            botonVecino(indice, 1, 'boton', 'Siguiente →', 'Día siguiente')
        );
        return pasos;
    }

    function enlaceAMisNotas(leccion) {
        const enlace = boton('boton-texto esc-a-notas', 'Mis notas de la semana', () => irADia(leccion.n, 'notas'));
        enlace.dataset.foco = 'misnotas';
        return enlace;
    }

    function terminarDibujo() {
        Anotaciones.dibujar();
        marcarDias();
        ofrecerSiguiente();
        dibujarSinUbicar();
        aplicarTamano();
        document.fonts?.ready.then(() => {
            ajustarTodos();
            Anotaciones.acomodar();
        });
    }

    /* ---------- pantalla de maestros ---------- */

    function cuerpoDeMaestros(bloques) {
        let numero = 0;
        return bloques.map(bloque => {
            if (bloque.t === 'campo') return cajaDeCampo(bloque, `Respuesta ${++numero}`);
            if (bloque.t === 'parte' || bloque.t === 'subtitulo') {
                return pintar(nodo(bloque.t === 'parte' ? 'h2' : 'h3', `esc-mae-${bloque.t}`), bloque.x);
            }
            let nuevo;
            if (bloque.t === 'estudio') {
                nuevo = nodo('div', 'esc-caja esc-estudio');
                nuevo.append(nodo('p', 'etiqueta', bloque.rotulo), parrafo('', bloque.x));
            } else if (bloque.rotulo) {
                // El rótulo queda fuera de la zona subrayable: el texto canónico es solo "x".
                nuevo = nodo('p', bloque.t === 'pregunta' ? 'esc-pregunta' : '');
                nuevo.append(nodo('strong', '', bloque.rotulo), ' ', pintar(nodo('span'), bloque.x));
            } else {
                nuevo = parrafo('', bloque.x);
            }
            nuevo.dataset.bloque = bloque.id;
            return Anotaciones.envolver(nuevo, bloque);
        });
    }

    function dibujarMaestros() {
        const indice = indiceDe(vista.trimestre);
        const leccion = indice.lecciones[vista.n - 1];
        const material = maestrosDe(vista.trimestre, vista.n);

        const lectura = nodo('article', 'esc-lectura');
        const encabezado = nodo('header', 'esc-encabezado');
        const titulo = nodo('h1', 'esc-titulo', leccion.titulo);
        titulo.id = 'tituloEscuela';
        titulo.tabIndex = -1;
        encabezado.append(nodo('p', 'esc-fecha', `Lección ${leccion.n} | Material para maestros`), titulo);

        let cuerpo;
        if (material) {
            cuerpo = cuerpoDeMaestros(material.bloques);
        } else {
            const cargar = boton('boton', 'Cargar mi archivo', () => {});
            cargar.dataset.cargarMaterial = '';
            const acciones = nodo('div', 'esc-pasos');
            acciones.append(cargar);
            cuerpo = [nodo('p', 'esc-aviso', SIN_MAESTROS), acciones];
        }

        const pie = nodo('div', 'esc-pie');
        pie.append(pasosDelPie(indice));
        lectura.append(encabezado, ...cuerpo, seccionSinUbicar(), pie);

        const columnas = nodo('div', 'esc-columnas');
        columnas.append(lectura);
        // Sin el material, la nota de maestros solo aparece si ya había algo escrito.
        if (material || elemento('dia:mae')?.texto) columnas.append(notaDelDia());
        contenedor().replaceChildren(barraDeDias(indice, leccion), enlaceAMisNotas(leccion), columnas);
        terminarDibujo();
    }

    const dibujarVista = () => {
        if (vista.dia === 'notas') dibujarMisNotas();
        else if (vista.dia === 'maestros') dibujarMaestros();
        else if (vista.n) dibujarDia();
        else dibujarLista();
    };

    /* ---------- mis notas de la semana ---------- */

    let destinoPendiente = null;

    function dibujarMisNotas() {
        const leccion = indiceDe(vista.trimestre).lecciones[vista.n - 1];
        const completa = textoDe(vista.trimestre)?.lecciones[vista.n - 1];
        const guardada = leccionGuardada(claveActual());
        const elementos = { ...guardada.base.elementos, ...guardada.pendientes };
        const { trimestre, n } = vista;
        contenedor().replaceChildren(MisNotas.dibujar({
            titulo: `Lección ${n}: ${leccion.titulo}`,
            grupos: MisNotas.reunir(leccion, completa, elementos, fechaDeDia,
                conMaestros() ? { material: maestrosDe(trimestre, n) } : null),
            hashDe: dia => hashDia(trimestre, n, dia),
            alIr: (dia, destino) => {
                destinoPendiente = destino;
                navegarA(hashDia(trimestre, n, dia));
            }
        }));
    }

    // Deja a la vista el lugar pedido desde "Mis notas".
    function irAlDestino() {
        const destino = destinoPendiente && contenedor().querySelector(destinoPendiente);
        destinoPendiente = null;
        if (!destino) return false;
        if (!destino.matches('textarea')) destino.tabIndex = -1;
        destino.scrollIntoView({ block: 'center' });
        destino.focus({ preventScroll: true });
        return true;
    }

    /* ---------- lista de lecciones ---------- */

    function dibujarLista() {
        const indice = indiceDe(vista.trimestre);
        const hoy = hoyISO();
        const [anio, numero] = vista.trimestre.split('-');
        const cabecera = nodo('div', 'encabezado-selector');
        const titulo = nodo('h1', '', 'Escuela Sabática');
        titulo.id = 'tituloEscuela';
        titulo.tabIndex = -1;
        cabecera.append(titulo, nodo('p', 'bajada', `${['Primer', 'Segundo', 'Tercer', 'Cuarto'][numero - 1]} trimestre de ${anio}`));

        const lista = nodo('ol', 'lista-planes');
        indice.lecciones.forEach(leccion => {
            const guardada = Almacen.leerEscuela(EscuelaFormato.claveDe(vista.trimestre, leccion.n)).elementos;
            const hechos = leccion.dias.filter(d => guardada[`estudiado:${d.id}`]?.hecho).length;
            const actual = leccion.dias.some(d => d.fecha === hoy);
            const fila = boton('franja-plan', '', () => navegarA(hashDia(vista.trimestre, leccion.n, 'sab')));
            fila.dataset.foco = `leccion:${leccion.n}`;
            const textos = nodo('span', 'texto-franja-plan');
            textos.append(
                nodo('span', 'etiqueta', `Lección ${leccion.n}`),
                nodo('span', 'nombre-franja-plan esc-nombre', leccion.titulo),
                nodo('span', 'detalle-franja-plan', `Del ${diaYMes(leccion.dias[0].fecha)} al ${diaYMes(leccion.dias[6].fecha)}`)
            );
            const meta = nodo('span', 'meta-franja-plan');
            meta.append(nodo('span', 'progreso-franja num', `${hechos} / 7`));
            if (actual) meta.append(nodo('span', 'estado-agenda', 'Esta semana'));
            fila.append(textos, meta);
            const item = nodo('li');
            item.append(fila);
            lista.append(item);
        });
        redibujarConFoco(contenedor(), () => contenedor().replaceChildren(cabecera, lista));
    }

    /* ---------- para el inicio ---------- */

    // El día de hoy durante el trimestre, haya o no algo guardado; null fuera de él.
    function paraHoy(hoy) {
        for (const trimestre of trimestres()) {
            const auto = diaAutomatico(indiceDe(trimestre), hoy);
            if (!auto) continue;
            const leccion = indiceDe(trimestre).lecciones[auto.n - 1];
            const dia = leccion.dias.find(d => d.id === auto.dia);
            const clave = EscuelaFormato.claveDe(trimestre, auto.n);
            const elementos = { ...Almacen.leerEscuela(clave).elementos, ...(memoria.get(clave)?.pendientes || {}) };
            const estudiado = d => Boolean(elementos[`estudiado:${d.id}`]?.hecho);
            return {
                trimestre, n: auto.n, dia: auto.dia,
                leccion: leccion.titulo, titulo: dia.titulo, fecha: fechaDeDia(dia),
                clase: leccion.sabado === hoy,
                hechos: leccion.dias.filter(estudiado).length,
                marcada: estudiado(dia),
                destino: hashDia(trimestre, auto.n, auto.dia)
            };
        }
        return null;
    }

    function marcarEstudiado(trimestre, n, dia, hecho) {
        guardar();
        const clave = EscuelaFormato.claveDe(trimestre, n);
        const base = Almacen.leerEscuela(clave);
        const nuevo = EscuelaFormato.aplicarPendientes(base, base, { [`estudiado:${dia}`]: { hecho, ts: Date.now() } });
        if (!Almacen.guardarEscuela(clave, nuevo)) return false;
        const enMemoria = memoria.get(clave);
        if (enMemoria && !Object.keys(enMemoria.pendientes).length) memoria.delete(clave);
        return true;
    }

    /* ---------- entrada ---------- */

    function mostrar(ruta, moverFoco) {
        const activo = document.activeElement;
        const foco = contenedor().contains(activo) ? activo.dataset.foco : null;
        const anterior = vista;
        vista = { trimestre: ruta.trimestre, n: ruta.n || null, dia: ruta.dia || null };
        const mismaVista = vista;
        borrada = null;
        estado('');
        Anotaciones.ocultar();

        const terminar = () => {
            if (vista !== mismaVista) return;
            dibujarVista();
            const cambio = !anterior || anterior.n !== vista.n || anterior.dia !== vista.dia;
            if (anterior?.n && vista.n && cambio) window.scrollTo(0, 0);
            const destino = foco && contenedor().querySelector(`[data-foco="${CSS.escape(foco)}"]:not(:disabled)`);
            if (irAlDestino()) return;
            if (destino) destino.focus({ preventScroll: true });
            else moverFoco(document.getElementById('tituloEscuela'));
        };

        if (vistaResuelta(vista)) {
            terminar();
        } else {
            contenedor().replaceChildren(nodo('p', 'esc-aviso', 'Cargando la lección…'));
            conMateriales(vista, terminar);
        }
    }

    function salir() {
        Anotaciones.ocultar();
        guardar();
        vista = null;
    }

    function cambiarDia() {
        if (!vista) return;
        if (!vista.n) {
            dibujarLista();
            return;
        }
        marcarDias();
        ofrecerSiguiente();
    }

    // Se cargó o quitó material: la vista se vuelve a armar en el mismo lugar.
    function actualizarTexto() {
        if (!vista || !vista.n) return;
        guardar();
        const actual = vista;
        conMateriales(actual, () => {
            if (vista === actual) dibujarVista();
        });
    }

    // Se prendió o apagó "Material para maestros".
    function alCambiarMaestros() {
        if (!vista || !vista.n) return;
        if (vista.dia === 'maestros' && !conMaestros()) {
            guardar();
            reemplazar(hashDia(vista.trimestre, vista.n, 'vie'));
            renderizarRuta();
        } else {
            actualizarTexto();
        }
    }

    function refrescar() {
        alCambiarAlmacen(null);
        if (vista && vista.n) {
            alCambiarMaestros(); // una importación puede haber prendido o apagado el ajuste
            aplicarTamano();
        }
    }

    Anotaciones.preparar({
        lectura: () => (vista && vista.n ? contenedor().querySelector('.esc-lectura') : null),
        elementos: () => {
            const guardada = leccionGuardada(claveActual());
            return { ...guardada.base.elementos, ...guardada.pendientes };
        },
        cambiar,
        guardar,
        ajustar: ajustarAlto
    });

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') guardar();
    });
    window.addEventListener('pagehide', () => guardar());
    window.addEventListener('beforeunload', evento => {
        if (hayPendientes() && !guardar()) evento.preventDefault();
    });
    window.addEventListener('resize', () => {
        if (!vista || !vista.n) return;
        ajustarTodos();
        if (contenedor().contains(document.activeElement) && document.activeElement.matches('textarea')) dejarALaVista(document.activeElement);
    });

    return { resolver, mostrar, salir, guardar, alCambiarAlmacen, cambiarDia, refrescar, actualizarTexto, paraHoy, marcarEstudiado, CLAVE_MAESTROS, conMaestros, alCambiarMaestros };
})();
