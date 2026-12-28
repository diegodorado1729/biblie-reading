const DIAS_POR_PAGINA = 7;
const CLAVE_ESCALA_LECTOR = 'escalaTextoLector';
let planActual = null;
let planAnual = [];
let semanaActual = 0;
let ultimaMarca = null;
let referenciaActualLector = '';
let rutaInicial = true;
let ultimoPlanId = null;
let pantallaPrevia = null;
let pantallaActual = null;
let notasMostradas = [];
let fallaBorrador = false;
let cerrandoPorAtras = false;
let temporizadorAviso = null;

const marca = document.getElementById('marca');
const pantallaInicio = document.getElementById('pantallaInicio');
const tituloInicio = document.getElementById('tituloInicio');
const listaSecciones = document.getElementById('listaSecciones');
const continuarLectura = document.getElementById('continuarLectura');
const continuarContenido = document.getElementById('continuarContenido');
const btnVolverInicio = document.getElementById('btnVolverInicio');
const selectorPlanes = document.getElementById('selectorPlanes');
const tituloSelector = document.getElementById('tituloSelector');
const listaPlanes = document.getElementById('listaPlanes');
const pantallaApp = document.getElementById('pantallaApp');
const cabeceraPlan = document.getElementById('cabeceraPlan');
const tituloPlan = document.getElementById('tituloPlan');
const btnVolverPlanes = document.getElementById('btnVolverPlanes');
const contenedorLecturas = document.getElementById('listaLecturas');
const barraProgreso = document.getElementById('barraProgreso');
const porcentajeTexto = document.getElementById('porcentajeTexto');
const proximaLectura = document.getElementById('proximaLectura');
const etiquetaProxima = document.getElementById('etiquetaProxima');
const proximaContenido = document.getElementById('proximaContenido');
const proximaDia = document.getElementById('proximaDia');
const proximaTitulo = document.getElementById('proximaTitulo');
const proximaReferencias = document.getElementById('proximaReferencias');
const btnMarcarSiguiente = document.getElementById('btnMarcarSiguiente');
const mensajeCompleto = document.getElementById('mensajeCompleto');
const avisoDeshacer = document.getElementById('avisoDeshacer');
const btnAnterior = document.getElementById('btnAnterior');
const btnSiguiente = document.getElementById('btnSiguiente');
const selectorSemana = document.getElementById('selectorSemana');
const totalSemanasTexto = document.getElementById('totalSemanas');
const indicadorSemana = document.getElementById('indicadorSemana');
const btnConfig = document.getElementById('btnConfig');
const menuConfig = document.getElementById('menuConfig');
const selectorTamano = document.getElementById('selectorTamano');
const selectorTema = document.getElementById('selectorTema');
const lectorEspiritu = document.getElementById('lectorEspiritu');
const cerrarLector = document.getElementById('cerrarLector');
const tituloLector = document.getElementById('tituloLector');
const referenciaLector = document.getElementById('referenciaLector');
const contenidoLector = document.getElementById('contenidoLector');
const escalaTexto = document.getElementById('escalaTexto');
const cuerpoLector = document.querySelector('.cuerpo-lector');
const nuevaNota = document.getElementById('nuevaNota');
const listaNotas = document.getElementById('listaNotas');
const estadoLector = document.getElementById('estadoLector');
const herramientasLector = document.getElementById('herramientasLector');
const selectorCapitulo = document.getElementById('selectorCapitulo');
const irALectura = document.getElementById('irALectura');
const botonNotas = document.getElementById('botonNotas');
const panelNotas = document.getElementById('panelNotas');
const cargandoLibro = document.getElementById('cargandoLibro');
const sinLibro = document.getElementById('sinLibro');
const textoLibro = document.getElementById('textoLibro');
const avisoAlmacen = document.getElementById('avisoAlmacen');

function progresoActual() {
    return Almacen.leerProgreso(planActual.id);
}

function mostrarEstadoLector(texto, esError = false) {
    estadoLector.textContent = texto;
    estadoLector.classList.toggle('con-error', esError);
    if (esError) mostrarNotas(true);
}

function avisarFalloDeGuardado(que) {
    const motivos = {
        cuota: 'El almacenamiento del navegador está lleno.',
        bloqueado: 'El navegador bloquea el almacenamiento de este sitio.'
    };
    const motivo = motivos[Almacen.ultimoError()] || '';
    const texto = `No se pudo guardar ${que}. ${motivo}`.trim();

    if (lectorEspiritu.open) {
        mostrarEstadoLector(texto, true);
        return;
    }

    avisoAlmacen.textContent = texto;
    avisoAlmacen.hidden = false;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(ocultarAvisoAlmacen, 10_000);
}

function ocultarAvisoAlmacen() {
    clearTimeout(temporizadorAviso);
    avisoAlmacen.hidden = true;
}

function escaparHtml(texto) {
    return String(texto)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

function crearEnlaceReferencia(referencia, tipo, titulo = '') {
    if (!referencia) return '';

    const texto = String(referencia).trim();
    if (tipo === 'biblia') {
        const url = new URL('https://www.biblegateway.com/passage/');
        url.searchParams.set('search', texto);
        url.searchParams.set('version', 'RVR1960');
        return `<a class="referencia-enlace" href="${escaparHtml(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="Abrí ${escaparHtml(texto)} en BibleGateway, Reina-Valera 1960">${escaparHtml(texto)}</a>`;
    }

    return `<button class="referencia-enlace boton-referencia" type="button" data-referencia="${escaparHtml(texto)}" data-titulo="${escaparHtml(titulo)}" aria-label="Abrí ${escaparHtml(texto)} de Elena de White para tus notas">${escaparHtml(texto)}</button>`;
}

function planDisponible(plan) {
    const datos = window.PLANES_DATOS[plan.id];
    return Boolean(plan.disponible && Array.isArray(datos) && datos.length > 0);
}

function ultimoDiaDe(datos) {
    return datos.reduce((mayor, lectura) => Math.max(mayor, Number(lectura.dia)), 0);
}

function hechosDelPlan(plan) {
    const progreso = Almacen.leerProgreso(plan.id);
    return window.PLANES_DATOS[plan.id].filter(lectura => progreso[lectura.dia] === true).length;
}

function estadoDelPlan(plan, hechos) {
    const datos = window.PLANES_DATOS[plan.id];
    if (plan.parcial) return `Disponible hasta el día ${ultimoDiaDe(datos)}`;
    return hechos === datos.length ? 'Completado' : 'Disponible';
}

// Vuelve a dibujar una lista sin quitarle el foco al botón que lo tenía.
function redibujarConFoco(contenedor, dibujar) {
    const activo = document.activeElement;
    const foco = contenedor.contains(activo) && activo.dataset ? activo.dataset.foco : null;
    dibujar();
    const nuevo = foco && contenedor.querySelector(`[data-foco="${CSS.escape(foco)}"]`);
    if (nuevo && !nuevo.disabled) nuevo.focus();
}

function renderizarPlanes() {
    redibujarConFoco(listaPlanes, dibujarPlanes);
}

function dibujarPlanes() {
    listaPlanes.innerHTML = PLANES_ENCUENTRO.map(plan => {
        const disponible = planDisponible(plan);
        let meta = '<span class="estado-franja-plan">En preparación</span>';

        if (disponible) {
            const hechos = hechosDelPlan(plan);
            const total = window.PLANES_DATOS[plan.id].length;
            meta = `<span class="progreso-franja num">${hechos} / ${total}</span><span class="estado-franja-plan">${estadoDelPlan(plan, hechos)}</span>`;
        }

        return `
            <li>
                <button class="franja-plan${disponible ? '' : ' plan-en-preparacion'}"
                        type="button" data-plan="${plan.id}" data-foco="plan:${plan.id}" ${disponible ? '' : 'disabled'}>
                    <span class="nombre-franja-plan">${escaparHtml(plan.titulo)}</span>
                    <span class="meta-franja-plan">${meta}</span>
                </button>
            </li>
        `;
    }).join('');
}

function ocultarDeshacer() {
    ultimaMarca = null;
    avisoDeshacer.innerHTML = '';
}

function moverFocoTrasNavegar(destino) {
    if (rutaInicial || !destino) return;
    const activo = document.activeElement;
    const visible = activo && activo !== document.body && activo.getClientRects().length > 0;
    if (!visible) destino.focus();
}

function planParaContinuar() {
    const disponibles = PLANES_ENCUENTRO.filter(planDisponible);
    const guardado = Almacen.leerUltimoPlan();
    const ultimo = disponibles.find(plan => plan.id === guardado);
    if (ultimo) return ultimo;
    return disponibles
        .filter(plan => hechosDelPlan(plan) > 0)
        .reduce((mejor, plan) => (!mejor || Almacen.ultimoCambio(plan.id) > Almacen.ultimoCambio(mejor.id) ? plan : mejor), null);
}

function filaDeContinuar(plan) {
    const datos = window.PLANES_DATOS[plan.id];
    const hechos = hechosDelPlan(plan);
    const progreso = Almacen.leerProgreso(plan.id);
    const proxima = datos.find(lectura => progreso[lectura.dia] !== true);
    let detalle;
    let estado = '';
    if (proxima) {
        detalle = `<span class="detalle-dia num">Día ${escaparHtml(proxima.dia)}</span>${proxima.titulo ? `<span class="detalle-titulo">${escaparHtml(proxima.titulo)}</span>` : ''}`;
    } else {
        detalle = `<span class="detalle-titulo">${plan.parcial ? `Completaste las lecturas disponibles (hasta el día ${ultimoDiaDe(datos)})` : 'Completaste el plan'}</span>`;
        estado = `<span class="estado-franja-plan">${plan.parcial ? 'Completado hasta el día ' + ultimoDiaDe(datos) : 'Completado'}</span>`;
    }
    return `
        <li>
            <button class="franja-plan" type="button" data-continuar="${plan.id}" data-foco="continuar">
                <span class="texto-franja-plan">
                    <span class="nombre-franja-plan">${escaparHtml(plan.titulo)}</span>
                    <span class="detalle-franja-plan">${detalle}</span>
                </span>
                <span class="meta-franja-plan"><span class="progreso-franja num">${hechos} / ${datos.length}</span>${estado}</span>
            </button>
        </li>
    `;
}

function renderizarInicio() {
    redibujarConFoco(pantallaInicio, () => {
        const plan = planParaContinuar();
        continuarLectura.hidden = !plan;
        continuarContenido.innerHTML = plan ? filaDeContinuar(plan) : '';
        listaSecciones.innerHTML = SECCIONES.map(seccion => `
            <li>
                <button class="franja-plan${seccion.disponible ? '' : ' plan-en-preparacion'}" type="button" data-seccion="${seccion.id}" data-foco="seccion:${seccion.id}" ${seccion.disponible ? '' : 'disabled'}>
                    <span class="texto-franja-plan">
                        <span class="nombre-franja-plan">${escaparHtml(seccion.titulo)}</span>
                        <span class="detalle-franja-plan">${escaparHtml(seccion.descripcion)}</span>
                    </span>
                    <span class="meta-franja-plan"><span class="estado-franja-plan">${seccion.disponible ? 'Disponible' : 'En preparación'}</span></span>
                </button>
            </li>
        `).join('');
    });
}

function mostrarPantalla(nombre) {
    pantallaPrevia = pantallaActual;
    pantallaActual = nombre;
    pantallaInicio.classList.toggle('oculto', nombre !== 'inicio');
    selectorPlanes.classList.toggle('oculto', nombre !== 'encuentro');
    pantallaApp.classList.toggle('oculto', nombre !== 'plan');
    cabeceraPlan.classList.toggle('oculto', nombre !== 'plan');
    marca.classList.toggle('oculto', nombre === 'plan');
    btnVolverPlanes.classList.toggle('oculto', nombre !== 'plan');
    btnVolverInicio.classList.toggle('oculto', nombre !== 'encuentro');
}

function salirDelPlan() {
    planActual = null;
    planAnual = [];
    semanaActual = 0;
    ocultarDeshacer();
}

function mostrarInicio() {
    mostrarPantalla('inicio');
    salirDelPlan();
    renderizarInicio();
    const destino = pantallaPrevia === 'encuentro' ? listaSecciones.querySelector('button[data-seccion="encuentro"]')
        : pantallaPrevia === 'plan' ? continuarContenido.querySelector('button') : null;
    moverFocoTrasNavegar(destino || tituloInicio);
}

function mostrarPlan(plan) {
    planActual = plan;
    ultimoPlanId = plan.id;
    Almacen.guardarUltimoPlan(plan.id);
    planAnual = window.PLANES_DATOS[plan.id];
    semanaActual = 0;
    ocultarDeshacer();
    selectorSemana.innerHTML = '';
    tituloPlan.textContent = plan.titulo;
    mostrarPantalla('plan');
    calcularSemanaInicial();
    cargarLecturas();
    actualizarProxima();
    moverFocoTrasNavegar(tituloPlan);
}

function mostrarSelector() {
    mostrarPantalla('encuentro');
    salirDelPlan();
    renderizarPlanes();
    moverFocoTrasNavegar(
        listaPlanes.querySelector(`button[data-plan="${ultimoPlanId}"]`) || tituloSelector
    );
}

function idDeRuta() {
    const coincidencia = /^#plan\/([^/?#]+)$/.exec(location.hash);
    if (!coincidencia) return null;
    try {
        return decodeURIComponent(coincidencia[1]);
    } catch {
        return null;
    }
}

function limpiarHash() {
    history.replaceState(history.state, '', location.pathname + location.search);
}

function resolverRuta() {
    if (!location.hash) return { tipo: 'inicio' };
    if (location.hash === '#encuentro') return { tipo: 'encuentro' };
    const id = idDeRuta();
    const plan = id === null ? null : PLANES_ENCUENTRO.find(item => item.id === id);
    if (plan && planDisponible(plan)) return { tipo: 'plan', plan };
    return { tipo: 'invalida' };
}

function renderizarRuta() {
    if (lectorEspiritu.open) lectorEspiritu.close();

    let ruta = resolverRuta();
    if (ruta.tipo === 'invalida') {
        limpiarHash();
        ruta = { tipo: 'inicio' };
    }

    if (ruta.tipo === 'plan') {
        if (!planActual || planActual.id !== ruta.plan.id) mostrarPlan(ruta.plan);
    } else if (ruta.tipo === 'encuentro') {
        mostrarSelector();
    } else {
        mostrarInicio();
    }
    rutaInicial = false;
}

// Avanza a otra pantalla guardando de dónde viene, para que "volver" sepa si puede usar Atrás.
function navegarA(hash) {
    const origen = location.hash;
    location.hash = hash;
    history.replaceState({ interno: true, origen }, '');
}

// Si la pantalla de destino es la entrada anterior del historial, retrocede.
// Si no (enlace directo), la reemplaza: Atrás no reabre la pantalla que se deja.
function volverA(destino) {
    const estado = history.state;
    if (estado && estado.interno && estado.origen === destino) {
        history.back();
        return;
    }
    history.replaceState(estado, '', location.pathname + location.search + destino);
    renderizarRuta();
}

function totalSemanas() {
    return Math.ceil(planAnual.length / DIAS_POR_PAGINA);
}

function semanaDelDia(dia) {
    const indice = planAnual.findIndex(lectura => Number(lectura.dia) === Number(dia));
    return indice < 0 ? 0 : Math.floor(indice / DIAS_POR_PAGINA);
}

function proximaPendiente(progreso = progresoActual()) {
    return planAnual.find(lectura => progreso[lectura.dia] !== true) || null;
}

function calcularSemanaInicial() {
    const pendiente = proximaPendiente();
    semanaActual = pendiente
        ? semanaDelDia(pendiente.dia)
        : Math.max(0, totalSemanas() - 1);
}

function actualizarProgreso() {
    const progreso = progresoActual();
    const diasCompletados = planAnual.filter(lectura => progreso[lectura.dia] === true).length;
    const porcentaje = planAnual.length
        ? Math.floor((diasCompletados / planAnual.length) * 100)
        : 0;

    barraProgreso.value = porcentaje;
    porcentajeTexto.textContent = `${porcentaje}% (${diasCompletados} / ${planAnual.length})`;
}

function actualizarProxima() {
    const lectura = proximaPendiente();
    const teniaFoco = proximaContenido.contains(document.activeElement);

    if (!lectura) {
        proximaContenido.classList.add('oculto');
        mensajeCompleto.hidden = false;
        etiquetaProxima.textContent = 'Progreso';
        mensajeCompleto.textContent = planActual.parcial
            ? `Completaste las lecturas disponibles (hasta el día ${ultimoDiaDe(planAnual)})`
            : 'Completaste el plan';
        if (teniaFoco) proximaLectura.focus();
        return;
    }

    mensajeCompleto.hidden = true;
    proximaContenido.classList.remove('oculto');
    etiquetaProxima.textContent = 'Próxima lectura';
    proximaDia.textContent = `Día ${lectura.dia}`;
    proximaTitulo.textContent = lectura.titulo || '';
    const referencias = [];
    if (lectura.lecturabiblica) {
        referencias.push(`<li><span class="rotulo">Biblia</span>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}</li>`);
    }
    if (lectura.espirituprofecia) {
        referencias.push(`<li><span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', lectura.titulo || `Lectura del día ${lectura.dia}`)}</li>`);
    }
    proximaReferencias.innerHTML = referencias.join('');
    btnMarcarSiguiente.dataset.dia = String(lectura.dia);
}

function actualizarControles() {
    const total = totalSemanas();
    if (selectorSemana.options.length !== total) {
        selectorSemana.innerHTML = Array.from({ length: total }, (_, indice) =>
            `<option value="${indice}">${indice + 1}</option>`).join('');
    }
    selectorSemana.value = String(semanaActual);
    totalSemanasTexto.textContent = total ? `de ${total}` : '';
    indicadorSemana.textContent = total ? `Semana ${semanaActual + 1} de ${total}` : 'Sin datos';
    btnAnterior.setAttribute('aria-disabled', String(semanaActual === 0));
    btnSiguiente.setAttribute('aria-disabled', String(semanaActual >= total - 1));
}

function cargarLecturas() {
    const progreso = progresoActual();
    const inicio = semanaActual * DIAS_POR_PAGINA;
    const lecturasSemana = planAnual.slice(inicio, inicio + DIAS_POR_PAGINA);

    contenedorLecturas.innerHTML = lecturasSemana.map(lectura => {
        const completado = progreso[lectura.dia] === true;
        const titulo = lectura.titulo || '';
        return `
            <div class="dia-lectura${completado ? ' completado' : ''}" id="fila-${lectura.dia}">
                <div class="celda-dia">
                    <input type="checkbox" id="dia${lectura.dia}" data-dia="${lectura.dia}" ${completado ? 'checked' : ''}>
                    <label for="dia${lectura.dia}">Día ${lectura.dia}</label>
                </div>
                <div class="celda${lectura.lecturabiblica ? '' : ' celda--vacia'}">
                    <span class="rotulo">Lectura bíblica</span>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}
                </div>
                <div class="celda${lectura.espirituprofecia ? '' : ' celda--vacia'}">
                    <span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', titulo || `Lectura del día ${lectura.dia}`)}
                </div>
                <div class="celda celda-titulo${titulo ? '' : ' celda--vacia'}">${titulo ? `<em>${escaparHtml(titulo)}</em>` : ''}</div>
            </div>
        `;
    }).join('');

    actualizarProgreso();
    actualizarControles();
}

function sincronizarProgresoVisible() {
    const progreso = progresoActual();
    contenedorLecturas.querySelectorAll('input[data-dia]').forEach(casilla => {
        const hecho = progreso[casilla.dataset.dia] === true;
        casilla.checked = hecho;
        casilla.closest('.dia-lectura').classList.toggle('completado', hecho);
    });
    actualizarProgreso();
}

function aplicarMarca(dia, hecho) {
    const antes = proximaPendiente();
    if (!Almacen.marcarDia(planActual.id, dia, hecho)) {
        avisarFalloDeGuardado('tu progreso');
        return null;
    }
    ocultarAvisoAlmacen();

    const despues = proximaPendiente();
    let avanzo = null;
    if (antes && despues) {
        const origen = semanaDelDia(antes.dia);
        const destino = semanaDelDia(despues.dia);
        if (semanaActual === origen && destino > origen) {
            semanaActual = destino;
            avanzo = { origen, destino };
        }
    }
    return { antes, despues, avanzo };
}

function mostrarDeshacer(dia) {
    avisoDeshacer.innerHTML = `
        <div class="deshacer__caja">
            <span>Día ${dia} marcado como leído.</span>
            <button id="btnDeshacer" type="button">Deshacer</button>
        </div>
    `;
}

contenedorLecturas.addEventListener('change', evento => {
    if (!evento.target.matches('input[type="checkbox"][data-dia]')) return;

    const casilla = evento.target;
    const hecho = casilla.checked;
    const resultado = aplicarMarca(casilla.dataset.dia, hecho);
    if (!resultado) {
        casilla.checked = !hecho;
        return;
    }

    ocultarDeshacer();
    if (resultado.avanzo) {
        cargarLecturas();
        const siguiente = document.getElementById(`dia${resultado.despues.dia}`);
        if (siguiente) siguiente.focus();
    } else {
        sincronizarProgresoVisible();
    }
    actualizarProxima();
});

btnMarcarSiguiente.addEventListener('click', () => {
    const dia = Number(btnMarcarSiguiente.dataset.dia);
    if (!dia) return;

    const resultado = aplicarMarca(dia, true);
    if (!resultado) return;

    if (resultado.avanzo) cargarLecturas();
    else sincronizarProgresoVisible();
    actualizarProxima();
    ultimaMarca = { dia, avanzo: resultado.avanzo };
    mostrarDeshacer(dia);
});

avisoDeshacer.addEventListener('click', evento => {
    if (!evento.target.closest('#btnDeshacer') || !ultimaMarca) return;

    const { dia, avanzo } = ultimaMarca;
    if (!Almacen.marcarDia(planActual.id, dia, false)) {
        avisarFalloDeGuardado('tu progreso');
        return;
    }
    ocultarAvisoAlmacen();

    if (avanzo && semanaActual === avanzo.destino) {
        semanaActual = avanzo.origen;
        cargarLecturas();
    } else {
        sincronizarProgresoVisible();
    }
    ocultarDeshacer();
    actualizarProxima();
    btnMarcarSiguiente.focus();
});

function irASemana(indice) {
    const limite = totalSemanas() - 1;
    if (indice < 0 || indice > limite || indice === semanaActual) return;
    semanaActual = indice;
    cargarLecturas();
}

btnAnterior.addEventListener('click', () => irASemana(semanaActual - 1));
btnSiguiente.addEventListener('click', () => irASemana(semanaActual + 1));
selectorSemana.addEventListener('change', () => irASemana(Number(selectorSemana.value)));

pantallaApp.addEventListener('click', evento => {
    const botonLectura = evento.target.closest('button[data-referencia]');
    if (!botonLectura) return;

    tituloLector.textContent = botonLectura.dataset.titulo || 'Lectura de Elena de White';
    referenciaLector.textContent = botonLectura.dataset.referencia;
    referenciaActualLector = botonLectura.dataset.referencia;
    mostrarEstadoLector('');
    actualizarNotas();
    nuevaNota.value = Almacen.leerBorrador(referenciaActualLector);
    fallaBorrador = false;
    prepararLibro(false);
    lectorEspiritu.showModal();
    history.pushState({ interno: true, lector: true }, '');
    cuerpoLector.scrollTop = 0;
    if (planActual.libro) abrirLibro(planActual, referenciaActualLector);
});

const vistasLibro = {};
let vistaActual = null;
let inicioLectura = null;
let lectorMovido = false;

function mostrarNotas(visibles) {
    panelNotas.hidden = vistaActual ? !visibles : false;
    botonNotas.setAttribute('aria-expanded', String(!panelNotas.hidden));
}

function prepararLibro(conLibro) {
    lectorEspiritu.classList.toggle('con-libro', conLibro);
    herramientasLector.hidden = !conLibro;
    textoLibro.hidden = !conLibro;
    sinLibro.hidden = conLibro;
    cargandoLibro.hidden = true;
    cargandoLibro.textContent = '';
    if (conLibro) contenidoLector.tabIndex = 0;
    else contenidoLector.removeAttribute('tabindex');
    if (!conLibro) {
        vistaActual = null;
        inicioLectura = null;
    }
    mostrarNotas(!conLibro);
}

async function abrirLibro(plan, referencia) {
    const vigente = () => lectorEspiritu.open && referenciaActualLector === referencia && planActual === plan;
    sinLibro.hidden = true;
    cargandoLibro.textContent = 'Abriendo el libro…';
    cargandoLibro.hidden = false;
    let libro;
    try {
        libro = await Libros.cargar(plan.id);
    } catch {
        if (vigente()) prepararLibro(false);
        return;
    }
    if (!vigente()) return;

    const lecturas = planAnual.filter(lectura => lectura.espirituprofecia);
    const indice = lecturas.findIndex(lectura => lectura.espirituprofecia.trim() === referencia);
    const siguiente = lecturas[indice + 1];
    const rango = Libros.rango(libro, referencia, siguiente && siguiente.espirituprofecia);
    if (indice < 0 || !rango) {
        prepararLibro(false);
        mostrarEstadoLector('No encontramos esta referencia en el libro.', true);
        return;
    }

    vistasLibro[plan.id] = vistasLibro[plan.id] || VistaLibro.crear(libro);
    vistaActual = vistasLibro[plan.id];
    const dia = lecturas[indice].dia;
    inicioLectura = vistaActual.resaltar(rango, `Día ${dia} · ${referencia}`, `Fin de la lectura del día ${dia}`);
    textoLibro.replaceChildren(vistaActual.raiz);
    selectorCapitulo.innerHTML = vistaActual.capitulos.map((capitulo, i) =>
        `<option value="${i}">${capitulo.numero ? `${capitulo.numero}. ` : ''}${escaparHtml(capitulo.titulo)}</option>`).join('');
    prepararLibro(true);
    if (nuevaNota.value) mostrarNotas(true);
    lectorMovido = false;
    irAlInicioDeLectura();
    // Las fuentes pueden terminar de cargar después y correr el texto.
    if (document.fonts) document.fonts.ready.then(() => { if (vigente() && !lectorMovido) irAlInicioDeLectura(); });
}

function desplazarLibro(nodo) {
    contenidoLector.scrollTop += nodo.getBoundingClientRect().top - contenidoLector.getBoundingClientRect().top - 12;
    actualizarCapitulo();
}

function irAlInicioDeLectura() {
    if (inicioLectura) desplazarLibro(inicioLectura);
}

function actualizarCapitulo() {
    if (!vistaActual) return;
    const limite = contenidoLector.getBoundingClientRect().top + 80;
    let actual = 0;
    vistaActual.capitulos.forEach((capitulo, i) => {
        if (capitulo.nodo.getBoundingClientRect().top <= limite) actual = i;
    });
    selectorCapitulo.value = String(actual);
}

let cuadroCapitulo = 0;
contenidoLector.addEventListener('scroll', () => {
    cancelAnimationFrame(cuadroCapitulo);
    cuadroCapitulo = requestAnimationFrame(actualizarCapitulo);
}, { passive: true });
['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(tipo =>
    contenidoLector.addEventListener(tipo, () => { lectorMovido = true; }, { passive: true }));

selectorCapitulo.addEventListener('change', () => {
    lectorMovido = true;
    if (vistaActual) desplazarLibro(vistaActual.capitulos[Number(selectorCapitulo.value)].nodo);
});

irALectura.addEventListener('click', () => {
    irAlInicioDeLectura();
    if (inicioLectura) inicioLectura.focus({ preventScroll: true });
});

botonNotas.addEventListener('click', () => {
    mostrarNotas(panelNotas.hidden);
    if (!panelNotas.hidden) nuevaNota.focus();
});

nuevaNota.addEventListener('input', () => {
    const guardado = Almacen.guardarBorrador(referenciaActualLector, nuevaNota.value);
    if (guardado) {
        fallaBorrador = false;
    } else if (!fallaBorrador) {
        fallaBorrador = true;
        avisarFalloDeGuardado('el borrador');
    }
});

cerrarLector.addEventListener('click', () => lectorEspiritu.close());
lectorEspiritu.addEventListener('click', evento => {
    if (evento.target === lectorEspiritu) lectorEspiritu.close();
});

lectorEspiritu.addEventListener('close', () => {
    if (cerrandoPorAtras) {
        cerrandoPorAtras = false;
        return;
    }
    if (history.state && history.state.lector) history.back();
});

window.addEventListener('popstate', () => {
    if (lectorEspiritu.open) {
        cerrandoPorAtras = true;
        lectorEspiritu.close();
        return;
    }
    if (history.state && history.state.lector) history.back();
});

if (history.state && history.state.lector) history.back();

function obtenerEscalaLector() {
    return Math.min(180, Math.max(80, Number(Almacen.leerPreferencia(CLAVE_ESCALA_LECTOR)) || 100));
}

function aplicarEscalaLector(escala = obtenerEscalaLector()) {
    contenidoLector.style.fontSize = `${1.15 * escala / 100}rem`;
    escalaTexto.textContent = `${escala}%`;
}

// Primer párrafo que empieza a la vista: al cambiar el tamaño, el lector conserva el lugar.
function anclaDeLectura() {
    if (!vistaActual) return null;
    const borde = contenidoLector.getBoundingClientRect().top;
    const visibles = Array.from(vistaActual.raiz.children).filter(hijo => hijo.getBoundingClientRect().bottom > borde);
    const nodo = visibles.find(hijo => hijo.getBoundingClientRect().top >= borde) || visibles[0];
    return nodo ? { nodo, arriba: nodo.getBoundingClientRect().top } : null;
}

function cambiarEscalaLector(cambio) {
    const escala = Math.min(180, Math.max(80, obtenerEscalaLector() + cambio));
    const ancla = anclaDeLectura();
    aplicarEscalaLector(escala);
    if (ancla) contenidoLector.scrollTop += ancla.nodo.getBoundingClientRect().top - ancla.arriba;
    if (!Almacen.guardarPreferencia(CLAVE_ESCALA_LECTOR, escala)) {
        avisarFalloDeGuardado('el tamaño del texto');
    }
}

document.getElementById('reducirTexto').addEventListener('click', () => cambiarEscalaLector(-10));
document.getElementById('aumentarTexto').addEventListener('click', () => cambiarEscalaLector(10));

const botonResaltar = document.getElementById('resaltarTexto');
botonResaltar.addEventListener('mousedown', evento => evento.preventDefault());
botonResaltar.addEventListener('click', () => {
    const seleccion = window.getSelection();
    const texto = seleccion?.toString().trim();
    if (!texto || !contenidoLector.contains(seleccion.anchorNode) || !contenidoLector.contains(seleccion.focusNode)) {
        mostrarEstadoLector('Seleccioná una parte del texto para resaltarla.');
        return;
    }

    const rango = seleccion.getRangeAt(0);
    const resaltado = document.createElement('mark');
    resaltado.className = 'resaltado-lector';
    try {
        rango.surroundContents(resaltado);
    } catch {
        mostrarEstadoLector('Seleccioná texto dentro de un mismo párrafo.');
        return;
    }

    const guardados = Almacen.leerResaltados(referenciaActualLector);
    if (!guardados.includes(texto)) {
        guardados.push(texto);
        if (!Almacen.guardarResaltados(referenciaActualLector, guardados)) {
            resaltado.replaceWith(...resaltado.childNodes);
            contenidoLector.normalize();
            seleccion.removeAllRanges();
            avisarFalloDeGuardado('el resaltado');
            return;
        }
    }
    seleccion.removeAllRanges();
    mostrarEstadoLector('Texto resaltado.');
});

function aplicarResaltadosGuardados() {
    const guardados = Almacen.leerResaltados(referenciaActualLector);

    guardados.forEach(texto => {
        const recorrido = document.createTreeWalker(contenidoLector, NodeFilter.SHOW_TEXT);
        let nodo;
        while ((nodo = recorrido.nextNode())) {
            const posicion = nodo.textContent.indexOf(texto);
            if (posicion < 0) continue;
            const rango = document.createRange();
            rango.setStart(nodo, posicion);
            rango.setEnd(nodo, posicion + texto.length);
            const marcaResaltado = document.createElement('mark');
            marcaResaltado.className = 'resaltado-lector';
            rango.surroundContents(marcaResaltado);
            break;
        }
    });
}

function actualizarNotas() {
    const notas = Almacen.leerNotas(referenciaActualLector);

    notasMostradas = notas.slice();
    listaNotas.innerHTML = notas.map((nota, indice) => `
        <div class="nota-guardada">
            <p></p>
            <button type="button" data-eliminar-nota="${indice}" aria-label="Eliminá esta nota">Eliminar</button>
        </div>
    `).join('');
    listaNotas.querySelectorAll('.nota-guardada p').forEach((parrafo, indice) => {
        parrafo.textContent = notas[indice];
    });
    listaNotas.hidden = notas.length === 0;
    botonNotas.textContent = notas.length ? `Notas (${notas.length})` : 'Notas';
}

document.getElementById('guardarNota').addEventListener('click', () => {
    const texto = nuevaNota.value.trim();
    if (!texto) return;
    const notas = Almacen.leerNotas(referenciaActualLector);
    notas.push(texto);
    if (!Almacen.guardarNotas(referenciaActualLector, notas)) {
        avisarFalloDeGuardado('la nota');
        return;
    }
    nuevaNota.value = '';
    Almacen.guardarBorrador(referenciaActualLector, '');
    actualizarNotas();
    mostrarEstadoLector('Nota guardada en este dispositivo.');
});

listaNotas.addEventListener('click', evento => {
    const boton = evento.target.closest('button[data-eliminar-nota]');
    if (!boton) return;
    const indice = Number(boton.dataset.eliminarNota);
    const notas = Almacen.leerNotas(referenciaActualLector);
    if (notas[indice] !== notasMostradas[indice]) {
        actualizarNotas();
        mostrarEstadoLector('Las notas cambiaron en otra pestaña. Revisá la lista e intentá de nuevo.', true);
        return;
    }
    notas.splice(indice, 1);
    if (!Almacen.guardarNotas(referenciaActualLector, notas)) {
        avisarFalloDeGuardado('el cambio en las notas');
        return;
    }
    actualizarNotas();
});

function irAlPlan(id) {
    navegarA(`#plan/${encodeURIComponent(id)}`);
}

listaPlanes.addEventListener('click', evento => {
    const botonPlan = evento.target.closest('button[data-plan]');
    if (botonPlan && !botonPlan.disabled) irAlPlan(botonPlan.dataset.plan);
});

continuarContenido.addEventListener('click', evento => {
    const boton = evento.target.closest('button[data-continuar]');
    if (boton) irAlPlan(boton.dataset.continuar);
});

listaSecciones.addEventListener('click', evento => {
    const boton = evento.target.closest('button[data-seccion]');
    if (!boton || boton.disabled) return;
    const seccion = SECCIONES.find(item => item.id === boton.dataset.seccion);
    if (seccion && seccion.disponible && seccion.ruta) navegarA(seccion.ruta);
});

btnVolverPlanes.addEventListener('click', () => volverA('#encuentro'));
btnVolverInicio.addEventListener('click', () => volverA(''));
window.addEventListener('hashchange', renderizarRuta);

function cargarConfiguracionInicial() {
    selectorTamano.value = Apariencia.tamanoGuardado();
    selectorTema.value = Apariencia.temaGuardado();
}

selectorTamano.addEventListener('change', evento => {
    Apariencia.aplicarTamano(evento.target.value);
    if (!Almacen.guardarPreferencia(Apariencia.CLAVE_TAMANO, evento.target.value)) {
        avisarFalloDeGuardado('el tamaño de letra');
    }
});

selectorTema.addEventListener('change', evento => {
    Apariencia.aplicarTema(evento.target.value);
    if (!Almacen.guardarPreferencia(Apariencia.CLAVE_TEMA, evento.target.value)) {
        avisarFalloDeGuardado('el tema');
    }
});

function cerrarMenuConfig() {
    menuConfig.classList.remove('activo');
    btnConfig.setAttribute('aria-expanded', 'false');
}

btnConfig.addEventListener('click', () => {
    const abierto = menuConfig.classList.toggle('activo');
    btnConfig.setAttribute('aria-expanded', String(abierto));
});

document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || lectorEspiritu.open) return;
    if (!menuConfig.classList.contains('activo')) return;
    cerrarMenuConfig();
    btnConfig.focus();
});

document.addEventListener('click', evento => {
    if (!menuConfig.classList.contains('activo')) return;
    if (evento.target.closest('.configuracion')) return;
    cerrarMenuConfig();
});

document.addEventListener('focusin', evento => {
    if (!menuConfig.classList.contains('activo')) return;
    if (evento.target.closest('.configuracion')) return;
    cerrarMenuConfig();
});

window.addEventListener('storage', evento => {
    const clave = evento.key;
    if (clave === null || [Apariencia.CLAVE_TEMA, Apariencia.CLAVE_TAMANO, Apariencia.CLAVE_TEMA_LECTOR].includes(clave)) {
        Apariencia.reaplicar();
        cargarConfiguracionInicial();
    }
    if (planActual && (clave === null || clave === Almacen.claveProgreso(planActual.id))) {
        sincronizarProgresoVisible();
        actualizarProxima();
    } else if (!planActual && (clave === null || /^(progreso|cambiosProgreso)/.test(clave) || clave === Almacen.CLAVE_ULTIMO_PLAN)) {
        if (pantallaActual === 'inicio') renderizarInicio();
        else renderizarPlanes();
    }
    if (lectorEspiritu.open && (clave === null || clave === Almacen.claveNotas(referenciaActualLector))) {
        actualizarNotas();
    }
});

// Al volver desde la caché del navegador, la portada y el selector se ponen al día.
window.addEventListener('pageshow', evento => {
    if (!evento.persisted || planActual) return;
    if (pantallaActual === 'inicio') renderizarInicio();
    else if (pantallaActual === 'encuentro') renderizarPlanes();
});

aplicarEscalaLector();
cargarConfiguracionInicial();
renderizarRuta();
