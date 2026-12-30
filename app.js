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
let agendaPlan = null;
let hoyMostrado = null;
let reprogramacion = null;
let temporizadorMedianoche = null;
let focoTrasDialogo = null;
let modoLibre = null;
let ultimoLibroId = null;
let cerrandoPorRuta = false;
let lugarListo = false;
let temporizadorLugar = null;
let fallaLugar = false;
let lugarPendiente = null;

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
const pantallaLibros = document.getElementById('pantallaLibros');
const tituloLibros = document.getElementById('tituloLibros');
const listaLibros = document.getElementById('listaLibros');
const avisoLectorLibre = document.getElementById('avisoLectorLibre');
const fechaHoy = document.getElementById('fechaHoy');
const avisosAtraso = document.getElementById('avisosAtraso');
const avisoAgendaInicio = document.getElementById('avisoAgendaInicio');
const avisoAtrasoPlan = document.getElementById('avisoAtrasoPlan');
const textoAtrasoPlan = document.getElementById('textoAtrasoPlan');
const btnReprogramarPlan = document.getElementById('btnReprogramarPlan');
const avisoAgendaPlan = document.getElementById('avisoAgendaPlan');
const proximaDiaN = document.getElementById('proximaDiaN');
const bloqueAgenda = document.getElementById('bloqueAgenda');
const formAgendaPlan = document.getElementById('formAgendaPlan');
const menuPlan = document.getElementById('menuPlan');
const btnFechasPlan = document.getElementById('btnFechasPlan');
const btnReiniciar = document.getElementById('btnReiniciar');
const dialogoAgenda = document.getElementById('dialogoAgenda');
const formAgendaDialogo = document.getElementById('formAgendaDialogo');
const camposAgendaDialogo = document.getElementById('camposAgendaDialogo');
const planDialogoAgenda = document.getElementById('planDialogoAgenda');
const dialogoReinicio = document.getElementById('dialogoReinicio');
const textoReinicio = document.getElementById('textoReinicio');
const errorReinicio = document.getElementById('errorReinicio');
const cancelarReinicio = document.getElementById('cancelarReinicio');
const confirmarReinicio = document.getElementById('confirmarReinicio');

function progresoActual() {
    return Almacen.leerProgreso(planActual.id);
}

function mostrarEstadoLector(texto, esError = false) {
    estadoLector.textContent = texto;
    estadoLector.classList.toggle('con-error', esError);
    if (esError) mostrarNotas(true);
}

function motivoDeFallo() {
    const motivos = {
        cuota: 'El almacenamiento del navegador está lleno.',
        bloqueado: 'El navegador bloquea el almacenamiento de este sitio.'
    };
    return motivos[Almacen.ultimoError()] || '';
}

function avisarFalloDeGuardado(que) {
    const texto = `No se pudo guardar ${que}. ${motivoDeFallo()}`.trim();

    if (lectorEspiritu.open && modoLibre) {
        avisoLectorLibre.textContent = texto;
        avisoLectorLibre.hidden = false;
        return;
    }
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

const hoyISO = () => Agenda.hoyLocal(new Date());
const fechaCorta = iso => Agenda.formatoCorto(iso, hoyISO());

function diasDe(plan) {
    return window.PLANES_DATOS[plan.id].map(lectura => lectura.dia);
}

function agendaDe(plan) {
    const agenda = Almacen.leerAgenda(plan.id);
    return agenda ? Agenda.completar(agenda, diasDe(plan)) : null;
}

function resumenDe(plan, agenda = agendaDe(plan)) {
    return Agenda.resumen(agenda, diasDe(plan), Almacen.leerProgreso(plan.id), hoyISO());
}

function leerAgendaPlan() {
    agendaPlan = planActual ? agendaDe(planActual) : null;
}

function fechaDelDia(dia) {
    return agendaPlan ? agendaPlan.fechas[String(dia)] || null : null;
}

function textoAtraso(cantidad) {
    return cantidad === 1 ? 'Tenés 1 lectura atrasada' : `Tenés ${cantidad} lecturas atrasadas`;
}

function textoFaltan(cantidad) {
    return cantidad === 1 ? 'Falta 1 lectura' : `Faltan ${cantidad} lecturas`;
}

function textoEstado(resumen) {
    switch (resumen.estado) {
        case 'sinfecha': return 'Sin fecha de inicio';
        case 'empieza': return `Empieza en ${resumen.empiezaEn} ${resumen.empiezaEn === 1 ? 'día' : 'días'}`;
        case 'aldia': return resumen.hoySinLectura ? 'Al día · Hoy no hay lectura' : 'Al día';
        case 'hoy': return 'Lectura de hoy pendiente';
        case 'atrasado': return resumen.atrasadas === 1 ? '1 lectura atrasada' : `${resumen.atrasadas} lecturas atrasadas`;
        case 'adelantado': return resumen.adelantadas === 1 ? 'Adelantado: 1 lectura' : `Adelantado: ${resumen.adelantadas} lecturas`;
        default: return '';
    }
}

// Texto que acompaña al "Día N" cuando hay fecha: distingue hoy y las atrasadas sin depender del color.
function marcaDeFecha(fecha, hecho) {
    if (!fecha || hecho) return '';
    const hoy = hoyISO();
    if (fecha === hoy) return ' · Hoy';
    return fecha < hoy ? ' · Atrasada' : '';
}

function tituloDeLectura(lectura) {
    if (lectura.titulo) return lectura.titulo;
    const fecha = fechaDelDia(lectura.dia);
    return fecha ? `Lectura del ${fechaCorta(fecha)}` : `Lectura del día ${lectura.dia}`;
}

const planesConLibro = () => PLANES_ENCUENTRO.filter(plan => plan.libro);

function seccionDisponible(seccion) {
    return seccion.requiereLibros ? planesConLibro().length > 0 : Boolean(seccion.disponible);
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
            const agenda = agendaDe(plan);
            const resumen = resumenDe(plan, agenda);
            const estadoAgenda = agenda && resumen.estado !== 'terminado'
                ? `<span class="estado-agenda estado-agenda--${resumen.estado}">${textoEstado(resumen)}</span>` : '';
            meta = `<span class="progreso-franja num">${hechos} / ${total}</span><span class="estado-franja-plan">${estadoDelPlan(plan, hechos)}</span>${estadoAgenda}`;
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
    const agenda = agendaDe(plan);
    const resumen = resumenDe(plan, agenda);
    const proxima = datos.find(lectura => progreso[lectura.dia] !== true);
    let detalle;
    let estado = '';
    if (proxima) {
        const fecha = agenda ? agenda.fechas[String(proxima.dia)] : null;
        const principal = fecha
            ? `<span class="detalle-dia num">${escaparHtml(fechaCorta(fecha))}</span><span class="detalle-n num">Día ${escaparHtml(proxima.dia)}${marcaDeFecha(fecha, false)}</span>`
            : `<span class="detalle-dia num">Día ${escaparHtml(proxima.dia)}</span>`;
        const fin = agenda ? ` · Fin: ${escaparHtml(fechaCorta(resumen.fin))}` : '. Elegí una fecha de inicio para ver cuándo terminás.';
        detalle = `${principal}${proxima.titulo ? `<span class="detalle-titulo">${escaparHtml(proxima.titulo)}</span>` : ''}<span class="detalle-faltan">${textoFaltan(resumen.faltan)}${fin}</span>`;
        estado = `<span class="estado-agenda estado-agenda--${resumen.estado}">${textoEstado(resumen)}</span>`;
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

function avisoDeAtrasoInicio({ plan, resumen }) {
    return `
        <li class="aviso-atraso">
            <div class="aviso-atraso__texto">
                <span class="aviso-atraso__plan" id="atraso-${plan.id}">${escaparHtml(plan.titulo)}</span>
                <p>${textoAtraso(resumen.atrasadas)}</p>
            </div>
            <button class="boton" type="button" data-reprogramar="${plan.id}" data-foco="reprogramar:${plan.id}" aria-describedby="atraso-${plan.id}">Reprogramar desde hoy</button>
        </li>
    `;
}

function renderizarInicio() {
    redibujarConFoco(pantallaInicio, () => {
        const hoy = hoyISO();
        hoyMostrado = hoy;
        fechaHoy.innerHTML = `<span class="fecha-hoy__rotulo">Hoy</span> <time datetime="${hoy}">${Agenda.formatoLargo(hoy)}</time>`;
        const atrasados = PLANES_ENCUENTRO.filter(planDisponible)
            .map(plan => ({ plan, resumen: resumenDe(plan) }))
            .filter(({ resumen }) => resumen.atrasadas > 0);
        avisosAtraso.hidden = atrasados.length === 0;
        avisosAtraso.innerHTML = atrasados.map(avisoDeAtrasoInicio).join('');
        const plan = planParaContinuar();
        continuarLectura.hidden = !plan;
        continuarContenido.innerHTML = plan ? filaDeContinuar(plan) : '';
        listaSecciones.innerHTML = SECCIONES.map(seccion => `
            <li>
                <button class="franja-plan${seccionDisponible(seccion) ? '' : ' plan-en-preparacion'}" type="button" data-seccion="${seccion.id}" data-foco="seccion:${seccion.id}" ${seccionDisponible(seccion) ? '' : 'disabled'}>
                    <span class="texto-franja-plan">
                        <span class="nombre-franja-plan">${escaparHtml(seccion.titulo)}</span>
                        <span class="detalle-franja-plan">${escaparHtml(seccion.descripcion)}</span>
                    </span>
                    <span class="meta-franja-plan"><span class="estado-franja-plan">${seccionDisponible(seccion) ? 'Disponible' : 'En preparación'}</span></span>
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
    pantallaLibros.classList.toggle('oculto', nombre !== 'libros');
    cabeceraPlan.classList.toggle('oculto', nombre !== 'plan');
    marca.classList.toggle('oculto', nombre === 'plan');
    btnVolverPlanes.classList.toggle('oculto', nombre !== 'plan');
    btnVolverInicio.classList.toggle('oculto', nombre !== 'encuentro' && nombre !== 'libros');
    menuPlan.hidden = nombre !== 'plan';
    reprogramacion = null;
    avisoAgendaInicio.innerHTML = '';
    avisoAgendaPlan.innerHTML = '';
}

function salirDelPlan() {
    planActual = null;
    agendaPlan = null;
    planAnual = [];
    semanaActual = 0;
    ocultarDeshacer();
}

function mostrarInicio() {
    mostrarPantalla('inicio');
    salirDelPlan();
    renderizarInicio();
    const destino = pantallaPrevia === 'encuentro' ? listaSecciones.querySelector('button[data-seccion="encuentro"]')
        : pantallaPrevia === 'libros' ? listaSecciones.querySelector('button[data-seccion="libros-elena-white"]')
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
    leerAgendaPlan();
    calcularSemanaInicial();
    cargarLecturas();
    actualizarProxima();
    reiniciarFormularioInicial();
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

function idDeRutaLibro() {
    const coincidencia = /^#libros\/([^/?#]+)$/.exec(location.hash);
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
    if (location.hash === '#libros') return planesConLibro().length ? { tipo: 'libros' } : { tipo: 'invalida' };
    const idLibro = idDeRutaLibro();
    if (idLibro !== null) {
        const planLibro = planesConLibro().find(item => item.id === idLibro);
        return planLibro ? { tipo: 'libro', plan: planLibro } : { tipo: 'invalida' };
    }
    const id = idDeRuta();
    const plan = id === null ? null : PLANES_ENCUENTRO.find(item => item.id === id);
    if (plan && planDisponible(plan)) return { tipo: 'plan', plan };
    return { tipo: 'invalida' };
}

function renderizarRuta() {
    let ruta = resolverRuta();
    if (ruta.tipo === 'invalida') {
        limpiarHash();
        ruta = { tipo: 'inicio' };
    }

    const mismoLibro = ruta.tipo === 'libro' && modoLibre === ruta.plan && lectorEspiritu.open;
    if (modoLibre && !mismoLibro) finalizarLecturaLibre();
    if (lectorEspiritu.open && !mismoLibro) {
        cerrandoPorRuta = true;
        lectorEspiritu.close();
    }
    [dialogoAgenda, dialogoReinicio].forEach(dialogo => { if (dialogo.open) dialogo.close(); });

    if (ruta.tipo === 'plan') {
        if (!planActual || planActual.id !== ruta.plan.id) mostrarPlan(ruta.plan);
    } else if (ruta.tipo === 'encuentro') {
        mostrarSelector();
    } else if (ruta.tipo === 'libros') {
        mostrarLibros();
    } else if (ruta.tipo === 'libro') {
        if (pantallaActual !== 'libros') mostrarLibros();
        if (!mismoLibro) abrirLecturaLibre(ruta.plan);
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
        proximaDiaN.hidden = true;
        mensajeCompleto.hidden = false;
        etiquetaProxima.textContent = 'Progreso';
        mensajeCompleto.textContent = planActual.parcial
            ? `Completaste las lecturas disponibles (hasta el día ${ultimoDiaDe(planAnual)})`
            : 'Completaste el plan';
        if (teniaFoco) proximaLectura.focus();
        actualizarAgendaPlan();
        return;
    }

    mensajeCompleto.hidden = true;
    proximaContenido.classList.remove('oculto');
    etiquetaProxima.textContent = 'Próxima lectura';
    const fecha = fechaDelDia(lectura.dia);
    proximaDia.textContent = fecha ? fechaCorta(fecha) : `Día ${lectura.dia}`;
    proximaDiaN.hidden = !fecha;
    proximaDiaN.textContent = fecha ? `Día ${lectura.dia}${marcaDeFecha(fecha, false)}` : '';
    proximaTitulo.textContent = lectura.titulo || '';
    const referencias = [];
    if (lectura.lecturabiblica) {
        referencias.push(`<li><span class="rotulo">Biblia</span>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}</li>`);
    }
    if (lectura.espirituprofecia) {
        referencias.push(`<li><span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', tituloDeLectura(lectura))}</li>`);
    }
    proximaReferencias.innerHTML = referencias.join('');
    btnMarcarSiguiente.dataset.dia = String(lectura.dia);
    actualizarAgendaPlan();
}

function rangoDeSemana(indice) {
    if (!agendaPlan) return '';
    const fechas = planAnual.slice(indice * DIAS_POR_PAGINA, (indice + 1) * DIAS_POR_PAGINA)
        .map(lectura => agendaPlan.fechas[String(lectura.dia)]).filter(Boolean).sort();
    if (!fechas.length) return '';
    const primera = fechas[0];
    const ultima = fechas[fechas.length - 1];
    return primera === ultima ? fechaCorta(primera) : `${fechaCorta(primera)} – ${fechaCorta(ultima)}`;
}

function actualizarControles() {
    const total = totalSemanas();
    const textos = Array.from({ length: total }, (_, indice) => {
        const rango = rangoDeSemana(indice);
        return rango ? `${indice + 1} · ${rango}` : String(indice + 1);
    });
    const firma = textos.join('|');
    if (selectorSemana.options.length !== total || selectorSemana.dataset.firma !== firma) {
        selectorSemana.innerHTML = textos.map((texto, indice) => `<option value="${indice}">${escaparHtml(texto)}</option>`).join('');
        selectorSemana.dataset.firma = firma;
    }
    selectorSemana.value = String(semanaActual);
    totalSemanasTexto.textContent = total ? `de ${total}` : '';
    const rangoActual = rangoDeSemana(semanaActual);
    indicadorSemana.textContent = total ? `Semana ${semanaActual + 1} de ${total}${rangoActual ? ` · ${rangoActual}` : ''}` : 'Sin datos';
    btnAnterior.setAttribute('aria-disabled', String(semanaActual === 0));
    btnSiguiente.setAttribute('aria-disabled', String(semanaActual >= total - 1));
}

function etiquetaDeFila(dia, hecho) {
    const fecha = fechaDelDia(dia);
    if (!fecha) return `Día ${dia}`;
    return `<span class="fecha-fila">${escaparHtml(fechaCorta(fecha))}</span><span class="dia-fila">Día ${dia}${marcaDeFecha(fecha, hecho)}</span>`;
}

function clasesDeFila(dia, hecho) {
    const fecha = fechaDelDia(dia);
    if (!fecha || hecho) return '';
    const hoy = hoyISO();
    return fecha === hoy ? ' es-hoy' : fecha < hoy ? ' es-atrasada' : '';
}

function cargarLecturas() {
    const progreso = progresoActual();
    const inicio = semanaActual * DIAS_POR_PAGINA;
    const lecturasSemana = planAnual.slice(inicio, inicio + DIAS_POR_PAGINA);

    contenedorLecturas.innerHTML = lecturasSemana.map(lectura => {
        const completado = progreso[lectura.dia] === true;
        const titulo = lectura.titulo || '';
        const tituloLectorFila = tituloDeLectura(lectura);
        return `
            <div class="dia-lectura${completado ? ' completado' : ''}${clasesDeFila(lectura.dia, completado)}" id="fila-${lectura.dia}">
                <div class="celda-dia">
                    <input type="checkbox" id="dia${lectura.dia}" data-dia="${lectura.dia}" ${completado ? 'checked' : ''}>
                    <label for="dia${lectura.dia}">${etiquetaDeFila(lectura.dia, completado)}</label>
                </div>
                <div class="celda${lectura.lecturabiblica ? '' : ' celda--vacia'}">
                    <span class="rotulo">Lectura bíblica</span>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}
                </div>
                <div class="celda${lectura.espirituprofecia ? '' : ' celda--vacia'}">
                    <span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', tituloLectorFila)}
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
        const fila = casilla.closest('.dia-lectura');
        fila.classList.toggle('completado', hecho);
        fila.classList.toggle('es-hoy', clasesDeFila(casilla.dataset.dia, hecho) === ' es-hoy');
        fila.classList.toggle('es-atrasada', clasesDeFila(casilla.dataset.dia, hecho) === ' es-atrasada');
        if (agendaPlan) fila.querySelector('label').innerHTML = etiquetaDeFila(casilla.dataset.dia, hecho);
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
    const fecha = fechaDelDia(dia);
    const texto = fecha ? `Lectura del ${escaparHtml(fechaCorta(fecha))} (día ${dia}) marcada como leída.` : `Día ${dia} marcado como leído.`;
    avisoDeshacer.innerHTML = `
        <div class="deshacer__caja">
            <span>${texto}</span>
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
    configurarLectorLibre(false);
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
    if (modoLibre) {
        panelNotas.hidden = true;
        botonNotas.setAttribute('aria-expanded', 'false');
        return;
    }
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
    const fechaLectura = fechaDelDia(dia);
    inicioLectura = fechaLectura
        ? vistaActual.resaltar(rango, `${fechaCorta(fechaLectura)} · Día ${dia} · ${referencia}`, `Fin de la lectura del ${fechaCorta(fechaLectura)}`)
        : vistaActual.resaltar(rango, `Día ${dia} · ${referencia}`, `Fin de la lectura del día ${dia}`);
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
    if (modoLibre && lugarListo) {
        medirLugar();
        clearTimeout(temporizadorLugar);
        temporizadorLugar = setTimeout(guardarLugar, 300);
    }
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
    if (cerrandoPorRuta) {
        cerrandoPorRuta = false;
        return;
    }
    if (modoLibre) {
        const planCerrado = modoLibre;
        finalizarLecturaLibre();
        if (cerrandoPorAtras) {
            cerrandoPorAtras = false;
        } else {
            ultimoLibroId = planCerrado.id;
            volverA('#libros');
        }
        return;
    }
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

/* ===== Libros: lista y lectura libre ===== */

function configurarLectorLibre(libre) {
    lectorEspiritu.classList.toggle('lectura-libre', libre);
    botonNotas.hidden = libre;
    irALectura.hidden = libre;
    avisoLectorLibre.hidden = true;
    avisoLectorLibre.textContent = '';
}

function dibujarLibros() {
    listaLibros.innerHTML = planesConLibro().map(plan => {
        const lugar = Almacen.leerLugarLibro(plan.id);
        const detalle = lugar
            ? `Libro completo${lugar.capitulo ? ' · ' + escaparHtml(lugar.capitulo) : ''}`
            : 'Libro completo';
        return `
            <li class="fila-libro">
                <button class="franja-plan" type="button" data-libro="${escaparHtml(plan.id)}" data-foco="libro:${escaparHtml(plan.id)}">
                    <span class="texto-franja-plan">
                        <span class="nombre-franja-plan">${escaparHtml(plan.titulo)}</span>
                        <span class="detalle-franja-plan">${detalle}</span>
                    </span>
                    <span class="meta-franja-plan"><span class="estado-franja-plan">${lugar ? 'Seguir leyendo' : 'Leer'}</span></span>
                </button>
                ${lugar ? `<button class="boton-texto" type="button" data-libro-inicio="${escaparHtml(plan.id)}" data-foco="libro-inicio:${escaparHtml(plan.id)}">Empezar desde el principio<span class="visually-hidden"> ${escaparHtml(plan.titulo)}</span></button>` : ''}
            </li>
        `;
    }).join('');
}

function renderizarLibros() {
    redibujarConFoco(listaLibros, dibujarLibros);
}

function mostrarLibros() {
    mostrarPantalla('libros');
    salirDelPlan();
    renderizarLibros();
    moverFocoTrasNavegar(listaLibros.querySelector(`button[data-libro="${CSS.escape(String(ultimoLibroId))}"]`) || tituloLibros);
}

// Índice del bloque que contiene el borde superior de la lectura (el último que empieza a esa altura o antes).
function bloqueVisible() {
    const nodos = vistaActual.nodos;
    const limite = contenidoLector.getBoundingClientRect().top + 13;
    let desde = 0;
    let hasta = nodos.length - 1;
    while (desde < hasta) {
        const medio = (desde + hasta + 1) >> 1;
        if (nodos[medio].getBoundingClientRect().top <= limite) desde = medio;
        else hasta = medio - 1;
    }
    return desde;
}

// Mide el lugar mientras el lector esta abierto (con el dialogo cerrado no hay layout) y lo deja pendiente.
function medirLugar() {
    if (!modoLibre || !vistaActual || !lugarListo || !lectorEspiritu.open) return;
    const opcion = selectorCapitulo.selectedOptions[0];
    lugarPendiente = { bloque: bloqueVisible(), capitulo: opcion ? opcion.textContent : '' };
}

function guardarLugar() {
    clearTimeout(temporizadorLugar);
    if (!modoLibre || !lugarPendiente) return;
    const lugar = lugarPendiente;
    lugarPendiente = null;
    const guardado = Almacen.guardarLugarLibro(modoLibre.id, lugar);
    if (guardado) {
        fallaLugar = false;
    } else if (!fallaLugar) {
        fallaLugar = true;
        avisarFalloDeGuardado('el lugar donde quedaste');
    }
}

function finalizarLecturaLibre() {
    medirLugar();
    guardarLugar();
    clearTimeout(temporizadorLugar);
    modoLibre = null;
    lugarListo = false;
    vistaActual = null;
    configurarLectorLibre(false);
}

async function abrirLecturaLibre(plan) {
    const vigente = () => lectorEspiritu.open && modoLibre === plan;
    modoLibre = plan;
    ultimoLibroId = plan.id;
    lugarListo = false;
    lugarPendiente = null;
    fallaLugar = false;
    referenciaActualLector = '';
    tituloLector.textContent = plan.titulo;
    referenciaLector.textContent = 'Libro completo';
    mostrarEstadoLector('');
    configurarLectorLibre(true);
    prepararLibro(false);
    sinLibro.hidden = true;
    cargandoLibro.textContent = 'Abriendo el libro…';
    cargandoLibro.hidden = false;
    lectorEspiritu.showModal();
    cuerpoLector.scrollTop = 0;

    let libro;
    try {
        libro = await Libros.cargar(plan.id);
    } catch {
        if (vigente()) cargandoLibro.textContent = 'No se pudo abrir el libro.';
        return;
    }
    if (!vigente()) return;

    vistasLibro[plan.id] = vistasLibro[plan.id] || VistaLibro.crear(libro);
    vistaActual = vistasLibro[plan.id];
    vistaActual.limpiar();
    inicioLectura = null;
    textoLibro.replaceChildren(vistaActual.raiz);
    selectorCapitulo.innerHTML = vistaActual.capitulos.map((capitulo, i) =>
        `<option value="${i}">${capitulo.numero ? `${capitulo.numero}. ` : ''}${escaparHtml(capitulo.titulo)}</option>`).join('');
    prepararLibro(true);
    lectorMovido = false;

    const lugar = Almacen.leerLugarLibro(plan.id);
    const nodoLugar = lugar ? vistaActual.nodos[Math.min(lugar.bloque, vistaActual.nodos.length - 1)] : null;
    const irAlLugar = () => {
        if (nodoLugar) {
            desplazarLibro(nodoLugar);
        } else {
            contenidoLector.scrollTop = 0;
            actualizarCapitulo();
        }
    };
    irAlLugar();
    // Las fuentes pueden terminar de cargar después y correr el texto: se vuelve a anclar si todavía no leíste.
    if (document.fonts) document.fonts.ready.then(() => { if (vigente() && !lectorMovido) irAlLugar(); });
    lugarListo = true;
    medirLugar();
    temporizadorLugar = setTimeout(guardarLugar, 300);
}

listaLibros.addEventListener('click', evento => {
    const inicio = evento.target.closest('button[data-libro-inicio]');
    if (inicio) {
        if (!Almacen.borrarLugarLibro(inicio.dataset.libroInicio)) {
            avisarFalloDeGuardado('el lugar donde quedaste');
            return;
        }
        navegarA(`#libros/${encodeURIComponent(inicio.dataset.libroInicio)}`);
        return;
    }
    const boton = evento.target.closest('button[data-libro]');
    if (boton) navegarA(`#libros/${encodeURIComponent(boton.dataset.libro)}`);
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
    if (seccion && seccionDisponible(seccion) && seccion.ruta) navegarA(seccion.ruta);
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
    if (evento.key !== 'Escape' || lectorEspiritu.open || dialogoAgenda.open || dialogoReinicio.open) return;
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
    const cambioDeAgenda = clave === null || /^(agenda|reinicio):/.test(clave);
    if (planActual && (clave === null || clave === Almacen.claveProgreso(planActual.id) || cambioDeAgenda)) {
        leerAgendaPlan();
        refrescarPlan();
    } else if (!planActual && (clave === null || /^(progreso|cambiosProgreso|agenda|reinicio)/.test(clave) || clave === Almacen.CLAVE_ULTIMO_PLAN)) {
        if (pantallaActual === 'inicio') renderizarInicio();
        else if (pantallaActual === 'libros') renderizarLibros();
        else renderizarPlanes();
    }
    if (!planActual && pantallaActual === 'libros' && (clave === null || /^lugarLibro:/.test(clave))) renderizarLibros();
    if (lectorEspiritu.open && (clave === null || clave === Almacen.claveNotas(referenciaActualLector))) {
        actualizarNotas();
    }
});

// Al volver desde la caché del navegador, la portada y el selector se ponen al día.
window.addEventListener('pageshow', evento => {
    if (evento.persisted) verificarCambioDeDia();
    if (!evento.persisted || planActual) return;
    if (pantallaActual === 'inicio') renderizarInicio();
    else if (pantallaActual === 'encuentro') renderizarPlanes();
    else if (pantallaActual === 'libros') renderizarLibros();
});

/* ===== Fechas, atraso y reinicio ===== */

function elemento(id) {
    return document.getElementById(id);
}

function camposAgenda(prefijo) {
    return `
        <div class="campo-agenda">
            <label for="${prefijo}Inicio">Fecha de inicio</label>
            <input type="date" id="${prefijo}Inicio" required>
        </div>
        <div class="campo-agenda">
            <label for="${prefijo}Ritmo">Ritmo</label>
            <select id="${prefijo}Ritmo">
                <option value="diario">Todos los días</option>
                <option value="habiles">De lunes a viernes</option>
            </select>
        </div>
        <p id="${prefijo}Fin" class="agenda__fin" aria-live="polite"></p>
        <p id="${prefijo}Aviso" class="agenda__aviso" aria-live="polite"></p>
    `;
}

formAgendaPlan.innerHTML = `${camposAgenda('agendaPlan')}<button id="guardarAgendaPlan" class="boton boton--principal" type="submit">Guardar fechas</button>`;
camposAgendaDialogo.innerHTML = `${camposAgenda('agendaDialogo')}
    <div class="dialogo__botones">
        <button id="cancelarAgenda" class="boton" type="button">Cancelar</button>
        <button id="guardarAgendaDialogo" class="boton boton--principal" type="submit">Guardar fechas</button>
    </div>`;

// Calcula la agenda que resultaría del formulario y muestra la fecha de fin antes de confirmar.
function vistaPreviaAgenda(prefijo, boton) {
    const salida = elemento(`${prefijo}Fin`);
    const aviso = elemento(`${prefijo}Aviso`);
    const inicio = elemento(`${prefijo}Inicio`).value;
    const ritmo = elemento(`${prefijo}Ritmo`).value;
    aviso.textContent = '';
    if (!planActual) return null;
    if (!Agenda.esFecha(inicio)) {
        salida.textContent = 'Elegí una fecha de inicio válida.';
        boton.disabled = true;
        return null;
    }
    const dias = diasDe(planActual);
    const nueva = Agenda.crear(dias, inicio, ritmo);
    const primera = fechaCorta(nueva.fechas[String(dias[0])]);
    const fin = fechaCorta(Agenda.fechaFin(nueva, dias));
    const finActual = agendaPlan ? fechaCorta(Agenda.fechaFin(agendaPlan, dias)) : null;
    const sinCambios = prefijo === 'agendaDialogo' && agendaPlan && inicio === agendaPlan.inicio && ritmo === agendaPlan.ritmo;
    boton.disabled = Boolean(sinCambios);
    if (sinCambios) {
        salida.textContent = `No cambiaste ni el inicio ni el ritmo. Con las fechas actuales terminás el ${finActual}.`;
        return null;
    }
    const actual = finActual ? ` Con las fechas actuales terminás el ${finActual}.` : '';
    salida.textContent = `El día 1 sería el ${primera}. Terminarías el ${fin}.${actual}`;
    if (prefijo === 'agendaDialogo' && agendaPlan && !Agenda.esRegular(agendaPlan, dias)) {
        aviso.textContent = 'Reprogramaste este plan. Si guardás, se recalculan todas las fechas desde el nuevo inicio y se pierde esa reprogramación.';
    }
    return nueva;
}

function reiniciarFormularioInicial() {
    elemento('agendaPlanInicio').value = hoyISO();
    elemento('agendaPlanRitmo').value = 'diario';
    vistaPreviaAgenda('agendaPlan', elemento('guardarAgendaPlan'));
    bloqueAgenda.open = hechosDelPlan(planActual) === 0;
}

['Inicio', 'Ritmo'].forEach(campo => {
    ['input', 'change'].forEach(tipo => {
        elemento(`agendaPlan${campo}`).addEventListener(tipo, () => vistaPreviaAgenda('agendaPlan', elemento('guardarAgendaPlan')));
        elemento(`agendaDialogo${campo}`).addEventListener(tipo, () => vistaPreviaAgenda('agendaDialogo', elemento('guardarAgendaDialogo')));
    });
});

function mostrarMensajeAgenda(contenedor, texto, planId = null) {
    contenedor.innerHTML = `<div class="deshacer__caja"><span></span>${planId ? `<button type="button" data-deshacer-agenda="${planId}">Deshacer</button>` : ''}</div>`;
    contenedor.querySelector('span').textContent = texto;
}

function guardarNuevaAgenda(nueva) {
    if (!Almacen.guardarAgenda(planActual.id, nueva)) {
        avisarFalloDeGuardado('las fechas');
        return false;
    }
    ocultarAvisoAlmacen();
    leerAgendaPlan();
    ocultarDeshacer();
    refrescarPlan();
    return true;
}

formAgendaPlan.addEventListener('submit', evento => {
    evento.preventDefault();
    const nueva = vistaPreviaAgenda('agendaPlan', elemento('guardarAgendaPlan'));
    if (!nueva || !guardarNuevaAgenda(nueva)) return;
    mostrarMensajeAgenda(avisoAgendaPlan, `Guardaste las fechas. Terminás el ${fechaCorta(Agenda.fechaFin(nueva, diasDe(planActual)))}.`);
    proximaLectura.focus();
});

function abrirDialogo(dialogo, destinoFoco) {
    cerrarMenuConfig();
    focoTrasDialogo = btnConfig;
    dialogo.showModal();
    if (destinoFoco) destinoFoco.focus();
}

[dialogoAgenda, dialogoReinicio].forEach(dialogo => dialogo.addEventListener('close', () => {
    const destino = focoTrasDialogo;
    focoTrasDialogo = null;
    if (destino && document.contains(destino) && destino.getClientRects().length > 0) destino.focus();
}));

btnFechasPlan.addEventListener('click', () => {
    if (!planActual) return;
    planDialogoAgenda.textContent = planActual.titulo;
    elemento('agendaDialogoInicio').value = agendaPlan ? agendaPlan.inicio : hoyISO();
    elemento('agendaDialogoRitmo').value = agendaPlan ? agendaPlan.ritmo : 'diario';
    vistaPreviaAgenda('agendaDialogo', elemento('guardarAgendaDialogo'));
    abrirDialogo(dialogoAgenda, elemento('agendaDialogoInicio'));
});

elemento('cancelarAgenda').addEventListener('click', () => dialogoAgenda.close());

formAgendaDialogo.addEventListener('submit', evento => {
    evento.preventDefault();
    const nueva = vistaPreviaAgenda('agendaDialogo', elemento('guardarAgendaDialogo'));
    if (!nueva || !guardarNuevaAgenda(nueva)) return;
    focoTrasDialogo = proximaLectura;
    dialogoAgenda.close();
    mostrarMensajeAgenda(avisoAgendaPlan, `Cambiaste las fechas. Terminás el ${fechaCorta(Agenda.fechaFin(nueva, diasDe(planActual)))}.`);
});

function actualizarAgendaPlan() {
    if (!planActual) return;
    const agenda = agendaPlan;
    const resumen = resumenDe(planActual, agenda);
    bloqueAgenda.hidden = Boolean(agenda);
    if (!agenda) vistaPreviaAgenda('agendaPlan', elemento('guardarAgendaPlan'));
    avisoAtrasoPlan.hidden = resumen.atrasadas === 0;
    if (resumen.atrasadas > 0) textoAtrasoPlan.textContent = textoAtraso(resumen.atrasadas);
    btnFechasPlan.textContent = agenda ? 'Cambiar fechas' : 'Elegir fechas';
}

// Vuelve a dibujar el plan (por un cambio de fechas, de día o de otra pestaña) sin quitar el foco de donde estaba.
function refrescarPlan() {
    if (!planActual) return;
    const activo = document.activeElement;
    const idActivo = activo && activo.id && pantallaApp.contains(activo) ? activo.id : null;
    cargarLecturas();
    actualizarProxima();
    if (idActivo && document.activeElement !== activo) {
        const nuevo = document.getElementById(idActivo);
        if (nuevo && nuevo.getClientRects().length > 0) nuevo.focus();
    }
}

function reprogramarDesdeHoy(plan) {
    const agenda = agendaDe(plan);
    if (!agenda) return null;
    const nueva = Agenda.reprogramar(agenda, diasDe(plan), Almacen.leerProgreso(plan.id), hoyISO());
    if (!Almacen.guardarAgenda(plan.id, nueva)) {
        avisarFalloDeGuardado('las fechas');
        return null;
    }
    ocultarAvisoAlmacen();
    reprogramacion = { planId: plan.id, previa: agenda };
    return nueva;
}

function textoReprogramado(plan, nueva) {
    return `Reprogramaste las lecturas pendientes desde hoy. Terminás el ${fechaCorta(Agenda.fechaFin(nueva, diasDe(plan)))}.`;
}

function reprogramarEnInicio(planId) {
    const plan = PLANES_ENCUENTRO.find(item => item.id === planId);
    const nueva = plan && reprogramarDesdeHoy(plan);
    if (!nueva) return;
    renderizarInicio();
    mostrarMensajeAgenda(avisoAgendaInicio, `${plan.titulo}: ${textoReprogramado(plan, nueva)}`, plan.id);
    const deshacer = avisoAgendaInicio.querySelector('button');
    if (deshacer) deshacer.focus();
}

function reprogramarEnPlan() {
    const nueva = reprogramarDesdeHoy(planActual);
    if (!nueva) return;
    leerAgendaPlan();
    refrescarPlan();
    mostrarMensajeAgenda(avisoAgendaPlan, textoReprogramado(planActual, nueva), planActual.id);
    const deshacer = avisoAgendaPlan.querySelector('button');
    if (deshacer) deshacer.focus();
}

function deshacerReprogramacion(contenedor) {
    if (!reprogramacion) return;
    const { planId, previa } = reprogramacion;
    if (!Almacen.guardarAgenda(planId, previa)) {
        avisarFalloDeGuardado('las fechas');
        return;
    }
    ocultarAvisoAlmacen();
    reprogramacion = null;
    mostrarMensajeAgenda(contenedor, 'Volvieron las fechas anteriores.');
    if (planActual) {
        leerAgendaPlan();
        refrescarPlan();
        btnReprogramarPlan.hidden ? proximaLectura.focus() : btnReprogramarPlan.focus();
    } else {
        renderizarInicio();
        const reprogramar = avisosAtraso.querySelector('button');
        if (reprogramar) reprogramar.focus();
    }
}

avisosAtraso.addEventListener('click', evento => {
    const boton = evento.target.closest('button[data-reprogramar]');
    if (boton) reprogramarEnInicio(boton.dataset.reprogramar);
});
btnReprogramarPlan.addEventListener('click', reprogramarEnPlan);
avisoAgendaInicio.addEventListener('click', evento => {
    if (evento.target.closest('button[data-deshacer-agenda]')) deshacerReprogramacion(avisoAgendaInicio);
});
avisoAgendaPlan.addEventListener('click', evento => {
    if (evento.target.closest('button[data-deshacer-agenda]')) deshacerReprogramacion(avisoAgendaPlan);
});

btnReiniciar.addEventListener('click', () => {
    if (!planActual) return;
    const hechos = hechosDelPlan(planActual);
    const lecturas = hechos === 1 ? '1 lectura marcada' : `${hechos} lecturas marcadas`;
    textoReinicio.textContent = `Vas a borrar ${lecturas} de «${planActual.titulo}»${agendaPlan ? ' y sus fechas' : ''}. Tus notas se conservan. Esto no se puede deshacer.`;
    errorReinicio.hidden = true;
    errorReinicio.textContent = '';
    abrirDialogo(dialogoReinicio, cancelarReinicio);
});

cancelarReinicio.addEventListener('click', () => dialogoReinicio.close());

confirmarReinicio.addEventListener('click', () => {
    if (!planActual) return;
    const plan = planActual;
    if (!Almacen.reiniciarPlan(plan.id)) {
        errorReinicio.textContent = `No se pudo reiniciar el progreso y no se cambió nada. ${motivoDeFallo()}`.trim();
        errorReinicio.hidden = false;
        return;
    }
    ocultarAvisoAlmacen();
    ocultarDeshacer();
    reprogramacion = null;
    focoTrasDialogo = tituloPlan;
    dialogoReinicio.close();
    leerAgendaPlan();
    calcularSemanaInicial();
    reiniciarFormularioInicial();
    refrescarPlan();
    mostrarMensajeAgenda(avisoAgendaPlan, `Reiniciaste el progreso de «${plan.titulo}». Tus notas siguen guardadas.`);
});

// Cambio de día: la portada, el selector y el plan se ponen al día.
function verificarCambioDeDia() {
    const hoy = hoyISO();
    if (hoy === hoyMostrado) return;
    const campoInicio = elemento('agendaPlanInicio');
    if (campoInicio && campoInicio.value === hoyMostrado) campoInicio.value = hoy;
    hoyMostrado = hoy;
    if (planActual) refrescarPlan();
    else if (pantallaActual === 'inicio') renderizarInicio();
    else if (pantallaActual === 'encuentro') renderizarPlanes();
}

function programarMedianoche() {
    clearTimeout(temporizadorMedianoche);
    const ahora = new Date();
    const medianoche = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 0, 0, 0, 0);
    const espera = Math.min(2 ** 31 - 1, Math.max(1000, medianoche.getTime() - ahora.getTime() + 300));
    temporizadorMedianoche = setTimeout(() => {
        verificarCambioDeDia();
        programarMedianoche();
    }, espera);
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    verificarCambioDeDia();
    programarMedianoche();
});
window.addEventListener('focus', verificarCambioDeDia);
setInterval(verificarCambioDeDia, 60_000);

hoyMostrado = hoyISO();
aplicarEscalaLector();
cargarConfiguracionInicial();
renderizarRuta();
programarMedianoche();
