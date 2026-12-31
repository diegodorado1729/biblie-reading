const DIAS_POR_PAGINA = 7;
const selectorAnimaciones = document.getElementById('selectorAnimaciones');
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
let agendaPlan = null;
let hoyMostrado = null;
let reprogramacion = null;
let temporizadorMedianoche = null;
let focoTrasDialogo = null;
let modoLibre = null;
let ultimoLibroId = null;
let lugarListo = false;
let temporizadorLugar = null;
let fallaLugar = false;
let lugarPendiente = null;
let lectorDia = null;
let origenLectura = null;

const marca = document.getElementById('marca');
const pantallaInicio = document.getElementById('pantallaInicio');
const tituloInicio = document.getElementById('tituloInicio');
const listaSecciones = document.getElementById('listaSecciones');
const paraHoy = document.getElementById('paraHoy');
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
const casillaMaestros = document.getElementById('casillaMaestros');
const lectorEspiritu = document.getElementById('lectorEspiritu');
const cerrarLector = document.getElementById('cerrarLector');
const tituloLector = document.getElementById('tituloLector');
const referenciaLector = document.getElementById('referenciaLector');
const contenidoLector = document.getElementById('contenidoLector');
const escalaTexto = document.getElementById('escalaTexto');
const textoVolver = document.getElementById('textoVolver');
const lectorFecha = document.getElementById('lectorFecha');
const lectorDiaN = document.getElementById('lectorDiaN');
const casillaLector = document.getElementById('casillaLector');
const etiquetaCasilla = document.getElementById('etiquetaCasilla');
const detalleLectura = document.getElementById('detalleLectura');
const lectorReferencias = document.getElementById('lectorReferencias');
const referenciaBiblia = document.getElementById('referenciaBiblia');
const itemLibro = document.getElementById('itemLibro');
const avisoMarca = document.getElementById('avisoMarca');
const celebracion = document.getElementById('celebracion');
const pantallaAncha = window.matchMedia('(min-width: 900px)');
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

const lectorAbierto = () => pantallaActual === 'lector';

function progresoActual() {
    return Almacen.leerProgreso(planActual.id);
}

function mostrarEstadoLector(texto, esError = false) {
    estadoLector.classList.toggle('con-error', esError);
    if (esError) {
        Mensajes.error(estadoLector, texto, { volverA: () => tituloLector });
        mostrarNotas(true);
    } else {
        estadoLector.textContent = texto;
    }
}

function motivoDeFallo() {
    const motivos = {
        cuota: 'El almacenamiento del navegador está lleno.',
        bloqueado: 'El navegador bloquea el almacenamiento de este sitio.'
    };
    return motivos[Almacen.ultimoError()] || '';
}

function avisarFalloDeGuardado(que, general = false) {
    const texto = `No se pudo guardar ${que}. ${motivoDeFallo()}`.trim();

    if (!general && lectorAbierto() && modoLibre) {
        Mensajes.error(avisoLectorLibre, texto, { volverA: () => tituloLector, alCerrar: () => { avisoLectorLibre.hidden = true; } });
        avisoLectorLibre.hidden = false;
        return;
    }
    if (!general && lectorAbierto()) {
        mostrarEstadoLector(texto, true);
        return;
    }

    Mensajes.error(avisoAlmacen, texto, { alCerrar: ocultarAvisoAlmacen });
    avisoAlmacen.hidden = false;
}

function ocultarAvisoAlmacen() {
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

function urlBiblia(referencia) {
    const url = new URL('https://www.biblegateway.com/passage/');
    url.searchParams.set('search', referencia);
    url.searchParams.set('version', 'RVR1960');
    return url.href;
}

function crearEnlaceReferencia(referencia, tipo, dia = '') {
    if (!referencia) return '';

    const texto = String(referencia).trim();
    if (tipo === 'biblia') {
        return `<a class="referencia-enlace" href="${escaparHtml(urlBiblia(texto))}" target="_blank" rel="noopener noreferrer" aria-label="Leé ${escaparHtml(texto)}">${escaparHtml(texto)}</a>`;
    }

    return `<button class="referencia-enlace boton-referencia" type="button" data-referencia="${escaparHtml(texto)}" data-dia="${escaparHtml(dia)}" aria-label="Abrí ${escaparHtml(texto)} de Elena de White para tus notas">${escaparHtml(texto)}</button>`;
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

// Hay texto si el plan trae su archivo local o si la persona cargó el suyo.
const tieneLibro = plan => Boolean(plan.libro || Material.libro(plan.id));
const planesConLibro = () => PLANES_ENCUENTRO.filter(tieneLibro);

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
    Mensajes.quitar(avisoDeshacer);
}

function moverFocoTrasNavegar(destino) {
    if (rutaInicial || !destino) return;
    const activo = document.activeElement;
    const visible = activo && activo !== document.body && activo.getClientRects().length > 0;
    if (!visible) destino.focus();
}

function renderizarInicio() {
    redibujarConFoco(pantallaInicio, () => {
        const hoy = hoyISO();
        hoyMostrado = hoy;
        fechaHoy.innerHTML = `<span class="fecha-hoy__rotulo">Hoy</span> <time datetime="${hoy}">${Agenda.formatoLargo(hoy)}</time>`;
        Avisos.en(document.getElementById('avisoInicio'), 'inicio');
        ParaHoy.dibujar(hoy);
        dibujarTarjetas();
    });
}

let tarjetasDibujadas = '';

// Las secciones en preparación no se abren: al tocarlas muestran su aviso.
function tarjetaDeSeccion(seccion) {
    const disponible = seccionDisponible(seccion);
    const id = seccion.id;
    const ruta = `img/portada/${seccion.imagen}`;
    return `
        <li>
            <button class="tarjeta" type="button" data-seccion="${id}" data-foco="seccion:${id}" ${disponible ? '' : 'data-preparacion aria-haspopup="dialog"'}
                    aria-labelledby="titulo-${id} estado-${id}" aria-describedby="descripcion-${id}">
                <span class="tarjeta__giro">
                    <span class="tarjeta__cara tarjeta__frente">
                        <img src="${ruta}-960.webp" srcset="${ruta}-480.webp 480w, ${ruta}-960.webp 960w" sizes="(min-width: 700px) 50vw, 100vw" width="960" height="640" alt="">
                        <span class="tarjeta__rotulo">
                            <span class="tarjeta__titulo" id="titulo-${id}">${escaparHtml(seccion.titulo)}</span>
                            <span class="tarjeta__estado" id="estado-${id}">${disponible ? 'Disponible' : 'En preparación'}</span>
                        </span>
                    </span>
                    <span class="tarjeta__cara tarjeta__dorso" aria-hidden="true">
                        <span class="tarjeta__titulo-dorso">${escaparHtml(seccion.titulo)}</span>
                        <span class="tarjeta__descripcion" id="descripcion-${id}">${escaparHtml(seccion.descripcion)}</span>
                        <span class="tarjeta__accion">${disponible ? 'Entrar' : 'En preparación'}</span>
                    </span>
                </span>
            </button>
        </li>
    `;
}

// Solo se rehacen si cambian: así no se recargan las imágenes ni se corta un giro al actualizar la portada.
function dibujarTarjetas() {
    const html = SECCIONES.map(tarjetaDeSeccion).join('');
    if (html === tarjetasDibujadas) return;
    tarjetasDibujadas = html;
    listaSecciones.innerHTML = html;
}

document.getElementById('listaCreditos').innerHTML = SECCIONES.map(({ titulo, credito }) => `
    <li><a href="${escaparHtml(credito.enlace)}" target="_blank" rel="noopener noreferrer">${escaparHtml(credito.titulo)}</a>${escaparHtml(titulo)}. ${escaparHtml(credito.autor)}, ${escaparHtml(credito.licencia)}.</li>
`).join('');

function mostrarPantalla(nombre) {
    pantallaPrevia = pantallaActual;
    pantallaActual = nombre;
    pantallaInicio.classList.toggle('oculto', nombre !== 'inicio');
    selectorPlanes.classList.toggle('oculto', nombre !== 'encuentro');
    pantallaApp.classList.toggle('oculto', nombre !== 'plan');
    pantallaLibros.classList.toggle('oculto', nombre !== 'libros');
    document.getElementById('pantallaEscuela').classList.toggle('oculto', nombre !== 'escuela' && nombre !== 'leccion');
    document.getElementById('btnVolverEscuela').classList.toggle('oculto', nombre !== 'leccion');
    lectorEspiritu.classList.toggle('oculto', nombre !== 'lector');
    document.getElementById('pantallaBiblia').classList.toggle('oculto', nombre !== 'biblia');
    document.getElementById('lectorBiblia').classList.toggle('oculto', nombre !== 'lectorBiblia');
    document.getElementById('barra').classList.toggle('oculto', nombre === 'lector' || nombre === 'lectorBiblia');
    if (nombre === 'lector' || nombre === 'lectorBiblia') cerrarMenuConfig();
    if (nombre !== 'plan' && nombre !== 'lector') ocultarCelebracion();
    cabeceraPlan.classList.toggle('oculto', nombre !== 'plan');
    btnVolverPlanes.classList.toggle('oculto', nombre !== 'plan');
    btnVolverInicio.classList.toggle('oculto', !['encuentro', 'libros', 'escuela'].includes(nombre));
    marca.classList.toggle('oculto', nombre === 'plan' || nombre === 'leccion');
    menuPlan.hidden = nombre !== 'plan';
    // Ir al lector y volver no descarta el "Deshacer" de una reprogramación.
    if (nombre === 'lector' || pantallaPrevia === 'lector' && nombre === 'plan') return;
    reprogramacion = null;
    avisoAgendaInicio.innerHTML = '';
    avisoAgendaPlan.innerHTML = '';
    ParaHoy.retirarDeshacer();
}

function salirDelPlan() {
    planActual = null;
    agendaPlan = null;
    planAnual = [];
    semanaActual = 0;
    origenLectura = null;
    ocultarDeshacer();
}

function mostrarInicio() {
    mostrarPantalla('inicio');
    salirDelPlan();
    renderizarInicio();
    const destino = pantallaPrevia === 'encuentro' ? listaSecciones.querySelector('button[data-seccion="encuentro"]')
        : pantallaPrevia === 'libros' ? listaSecciones.querySelector('button[data-seccion="libros-elena-white"]')
        : pantallaPrevia === 'biblia' || pantallaPrevia === 'lectorBiblia' ? listaSecciones.querySelector('button[data-seccion="biblia"]')
        : pantallaPrevia === 'escuela' || pantallaPrevia === 'leccion' ? listaSecciones.querySelector('button[data-seccion="escuela-sabatica"]')
        : pantallaPrevia === 'plan' || pantallaPrevia === 'lector' ? paraHoy.querySelector(`button[data-continuar="${ultimoPlanId}"]`) : null;
    moverFocoTrasNavegar(destino || tituloInicio);
}

function prepararPlan(plan) {
    planActual = plan;
    ultimoPlanId = plan.id;
    Almacen.guardarUltimoPlan(plan.id);
    planAnual = window.PLANES_DATOS[plan.id];
    semanaActual = 0;
    origenLectura = null;
    ocultarDeshacer();
    selectorSemana.innerHTML = '';
    tituloPlan.textContent = plan.titulo;
    leerAgendaPlan();
    calcularSemanaInicial();
    cargarLecturas();
    actualizarProxima();
    reiniciarFormularioInicial();
}

function mostrarPlan(plan) {
    mostrarPantalla('plan');
    prepararPlan(plan);
    moverFocoTrasNavegar(tituloPlan);
}

// Del lector al plan: la misma semana, el mismo desplazamiento y el foco en la lectura que se abrió.
function volverAlPlan(dia) {
    mostrarPantalla('plan');
    refrescarPlan();
    const origen = origenLectura && origenLectura.dia === dia ? origenLectura : null;
    const selector = `button[data-referencia][data-dia="${dia}"]`;
    const enProxima = proximaReferencias.querySelector(selector);
    const enFila = contenedorLecturas.querySelector(selector);
    const destino = (origen && origen.desde === 'proxima' ? enProxima || enFila : enFila || enProxima) || proximaLectura;
    if (origen) window.scrollTo(0, origen.scroll);
    destino.focus({ preventScroll: Boolean(origen) });
}

function mostrarSelector() {
    mostrarPantalla('encuentro');
    Avisos.en(document.getElementById('avisoEncuentro'), 'encuentro');
    salirDelPlan();
    renderizarPlanes();
    moverFocoTrasNavegar(
        listaPlanes.querySelector(`button[data-plan="${ultimoPlanId}"]`) || tituloSelector
    );
}

function mostrarEscuela(ruta) {
    mostrarPantalla(ruta.tipo);
    salirDelPlan();
    // El aviso va solo en la lista de lecciones: ni en los días ni en "Mis notas".
    const aviso = document.getElementById('avisoEscuela');
    aviso.hidden = ruta.tipo !== 'escuela';
    if (!aviso.hidden) Avisos.en(aviso, 'escuela-sabatica');
    const inicial = rutaInicial;
    Escuela.mostrar(ruta, destino => { if (!inicial) moverFocoTrasNavegar(destino); });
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

// #plan/<id>/leer/<dia>. Con el plan válido y el día inválido, la ruta se corrige al plan.
function resolverRutaLectura() {
    const coincidencia = /^#plan\/([^/?#]+)\/leer(?:\/(.*))?$/.exec(location.hash);
    if (!coincidencia) return null;
    let id;
    try {
        id = decodeURIComponent(coincidencia[1]);
    } catch {
        return { tipo: 'invalida' };
    }
    const plan = PLANES_ENCUENTRO.find(item => item.id === id);
    if (!plan || !planDisponible(plan)) return { tipo: 'invalida' };
    const dia = /^\d+$/.test(coincidencia[2] || '') ? Number(coincidencia[2]) : null;
    const lectura = window.PLANES_DATOS[plan.id].find(item => Number(item.dia) === dia);
    if (lectura && lectura.espirituprofecia) return { tipo: 'lectura', plan, dia };
    history.replaceState(history.state, '', `${location.pathname}${location.search}#plan/${encodeURIComponent(plan.id)}`);
    return { tipo: 'plan', plan };
}

function resolverRuta() {
    if (!location.hash) return { tipo: 'inicio' };
    if (location.hash === '#encuentro') return { tipo: 'encuentro' };
    const biblia = BibliaLector.resolver(location.hash);
    if (biblia) return biblia;
    const escuela = Escuela.resolver(location.hash, hoyISO());
    if (escuela) return escuela;
    const lectura = resolverRutaLectura();
    if (lectura) return lectura;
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

// Rutas cuyo contenido depende del material guardado: se dibujan cuando IndexedDB ya respondió.
const rutaNecesitaMaterial = () => /^#(libros|escuela)(\/|$)|^#plan\/[^/]+\/leer/.test(location.hash);

function renderizarRuta() {
    if (!Material.preparado() && rutaNecesitaMaterial()) return;
    let ruta = resolverRuta();
    if (ruta.tipo === 'invalida') {
        limpiarHash();
        ruta = { tipo: 'inicio' };
    }

    const mismoLibro = ruta.tipo === 'libro' && modoLibre === ruta.plan && lectorAbierto();
    if (modoLibre && !mismoLibro) finalizarLecturaLibre();
    document.querySelectorAll('dialog.dialogo[open]').forEach(dialogo => dialogo.close());

    const diaDejado = lectorDia;
    if (ruta.tipo !== 'lectura') salirDeLaLectura();
    if (ruta.tipo !== 'escuela' && ruta.tipo !== 'leccion') Escuela.salir();
    else Escuela.guardar();

    const esBiblia = ruta.tipo.startsWith('biblia');
    if (!esBiblia) BibliaLector.salir();
    if (esBiblia) {
        salirDelPlan();
        BibliaLector.mostrar(ruta);
    } else if (ruta.tipo === 'plan') {
        if (!planActual || planActual.id !== ruta.plan.id) mostrarPlan(ruta.plan);
        else if (pantallaActual !== 'plan') volverAlPlan(diaDejado);
    } else if (ruta.tipo === 'lectura') {
        abrirLectura(ruta.plan, ruta.dia);
    } else if (ruta.tipo === 'encuentro') {
        mostrarSelector();
    } else if (ruta.tipo === 'escuela' || ruta.tipo === 'leccion') {
        mostrarEscuela(ruta);
    } else if (ruta.tipo === 'libros') {
        mostrarLibros();
    } else if (ruta.tipo === 'libro') {
        if (!mismoLibro) abrirLecturaLibre(ruta.plan);
    } else {
        mostrarInicio();
    }
    rutaInicial = false;
}

let transicionPantalla = null;

// Cambio de pantalla con fundido breve. El lector queda afuera: su texto no se anima.
function cambiarDeRuta() {
    const haciaLector = /^#(plan\/[^/]+\/leer|libros\/|biblia\/[^/]+\/)/.test(location.hash);
    if (rutaInicial || !document.startViewTransition || Apariencia.movimientoReducido()
        || haciaLector || pantallaActual === 'lector' || pantallaActual === 'lectorBiblia') {
        renderizarRuta();
        return;
    }
    const transicion = document.startViewTransition(renderizarRuta);
    transicionPantalla = transicion;
    // Una transición que otra reemplaza rechaza sus promesas; la pantalla se dibuja igual.
    transicion.ready.catch(() => {});
    transicion.finished.catch(() => {}).then(() => {
        if (transicionPantalla === transicion) transicionPantalla = null;
    });
}

// Durante la transición el navegador no entrega el puntero a lo que se está fundiendo: el clic llega
// al documento. Se corta la transición y se le da el clic al control que está debajo, para no perderlo.
document.addEventListener('click', evento => {
    const transicion = transicionPantalla;
    if (!transicion || evento.target !== document.documentElement) return;
    const { clientX, clientY } = evento;
    transicion.skipTransition();
    transicion.finished.catch(() => {}).then(() => {
        const control = document.elementFromPoint(clientX, clientY)?.closest('button, a[href], label, input, summary');
        if (control) control.click();
    });
}, true);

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
    cambiarDeRuta();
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

    const texto = `${porcentaje}% (${diasCompletados} / ${planAnual.length})`;
    const mismoPlan = barraProgreso.dataset.plan === planActual.id;
    const avanza = mismoPlan && porcentajeTexto.textContent !== texto;

    // Al cambiar de plan la barra se coloca sin recorrer la distancia desde el plan anterior.
    barraProgreso.classList.toggle('sin-transicion', !mismoPlan);
    barraProgreso.dataset.plan = planActual.id;
    barraProgreso.setAttribute('aria-valuenow', porcentaje);
    barraProgreso.firstElementChild.style.transform = `scaleX(${porcentaje / 100})`;
    porcentajeTexto.textContent = texto;

    if (avanza && porcentajeTexto.animate && !Apariencia.movimientoReducido()) {
        porcentajeTexto.animate([{ opacity: 0, transform: 'translateY(0.4em)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
}

// El aviso se desvanece antes de quitarse. Queda inerte en el acto, así nadie puede pulsarlo mientras sale.
function retirarAviso(contenedor) {
    const caja = contenedor.firstElementChild;
    if (!caja || Apariencia.movimientoReducido() || !caja.animate || !caja.getClientRects().length) {
        contenedor.replaceChildren();
        return;
    }
    caja.inert = true;
    const salida = caja.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(6px)' }], { duration: 120, easing: 'ease-in', fill: 'forwards' });
    salida.finished.then(() => caja.remove(), () => caja.remove());
}

let finCelebracion = null;

function ocultarCelebracion() {
    clearTimeout(finCelebracion);
    retirarAviso(celebracion);
}

// Semana o plan que la marca de este día acaba de completar.
function celebrarSiCompleta(dia) {
    const progreso = progresoActual();
    const hecha = lectura => progreso[lectura.dia] === true;
    const semana = semanaDelDia(dia);
    const inicio = semana * DIAS_POR_PAGINA;
    let mensaje = '';
    if (planAnual.every(hecha)) mensaje = '¡Completaste el plan!';
    else if (planAnual.slice(inicio, inicio + DIAS_POR_PAGINA).every(hecha)) mensaje = `¡Completaste la semana ${semana + 1}!`;
    if (!mensaje) return;

    clearTimeout(finCelebracion);
    celebracion.innerHTML = `<p class="celebracion__caja">${mensaje}</p>`;
    finCelebracion = setTimeout(ocultarCelebracion, 3000);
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
        referencias.push(`<li><span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', lectura.dia)}</li>`);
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
        return `
            <div class="dia-lectura${completado ? ' completado' : ''}${clasesDeFila(lectura.dia, completado)}" id="fila-${lectura.dia}">
                <div class="celda-dia">
                    <span class="casilla"><input type="checkbox" id="dia${lectura.dia}" data-dia="${lectura.dia}" ${completado ? 'checked' : ''}><span class="casilla__tilde" aria-hidden="true"></span></span>
                    <label for="dia${lectura.dia}">${etiquetaDeFila(lectura.dia, completado)}</label>
                </div>
                <div class="celda${lectura.lecturabiblica ? '' : ' celda--vacia'}">
                    <span class="rotulo">Lectura bíblica</span>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}
                </div>
                <div class="celda${lectura.espirituprofecia ? '' : ' celda--vacia'}">
                    <span class="rotulo">Espíritu de Profecía</span>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', lectura.dia)}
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
    const texto = fecha ? `Lectura del ${fechaCorta(fecha)} (día ${dia}) marcada como leída.` : `Día ${dia} marcado como leído.`;
    Mensajes.poner(avisoDeshacer, {
        texto,
        acciones: [{ texto: 'Deshacer', id: 'btnDeshacer' }],
        volverA: () => btnMarcarSiguiente.getClientRects().length ? btnMarcarSiguiente : proximaLectura
    });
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
    if (hecho) celebrarSiCompleta(casilla.dataset.dia);
    else ocultarCelebracion();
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
    celebrarSiCompleta(dia);
});

avisoDeshacer.addEventListener('click', evento => {
    if (!evento.target.closest('#btnDeshacer') || !ultimaMarca) return;

    const { dia, avanzo } = ultimaMarca;
    ocultarCelebracion();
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
    const boton = evento.target.closest('button[data-referencia]');
    if (!boton) return;
    origenLectura = { dia: Number(boton.dataset.dia), desde: proximaLectura.contains(boton) ? 'proxima' : 'fila', scroll: window.scrollY };
    navegarA(`#plan/${encodeURIComponent(planActual.id)}/leer/${encodeURIComponent(boton.dataset.dia)}`);
});

const lecturaDelDia = dia => planAnual.find(lectura => Number(lectura.dia) === dia);

// Casilla repetida al final del texto resaltado.
const casillaFin = document.createElement('label');
casillaFin.className = 'lectura-casilla lectura-casilla--fin';
casillaFin.innerHTML = '<span class="casilla"><input type="checkbox" id="casillaFin"><span class="casilla__tilde" aria-hidden="true"></span></span><span>Marcar como leída</span>';

function ocultarAvisoMarca() {
    Mensajes.quitar(avisoMarca);
}

function actualizarPanelLector() {
    const lectura = lectorDia === null ? null : lecturaDelDia(lectorDia);
    if (!lectura) return;
    const hecho = progresoActual()[lectura.dia] === true;
    const fecha = fechaDelDia(lectura.dia);
    lectorFecha.textContent = fecha ? fechaCorta(fecha) : `Día ${lectura.dia}`;
    lectorDiaN.textContent = fecha ? `Día ${lectura.dia}${marcaDeFecha(fecha, hecho)}` : '';
    tituloLector.textContent = tituloDeLectura(lectura);
    casillaLector.checked = hecho;
    casillaFin.querySelector('input').checked = hecho;
}

function abrirLectura(plan, dia) {
    if (lectorAbierto() && planActual === plan && lectorDia === dia) return;
    if (!planActual || planActual.id !== plan.id) {
        prepararPlan(plan);
        semanaActual = semanaDelDia(dia);
        cargarLecturas();
    }
    const lectura = lecturaDelDia(dia);
    lectorDia = dia;
    referenciaActualLector = lectura.espirituprofecia.trim();
    ocultarDeshacer();
    ocultarAvisoMarca();
    configurarLectorLibre(false);
    mostrarPantalla('lector');
    window.scrollTo(0, 0);
    referenciaLector.textContent = referenciaActualLector;
    referenciaBiblia.innerHTML = crearEnlaceReferencia(lectura.lecturabiblica, 'biblia');
    document.getElementById('itemBiblia').hidden = !lectura.lecturabiblica;
    actualizarPanelLector();
    mostrarEstadoLector('');
    nuevaNota.value = Almacen.leerBorrador(referenciaActualLector);
    fallaBorrador = false;
    actualizarNotas();
    prepararLibro(false);
    detalleLectura.scrollTop = 0;
    moverFocoTrasNavegar(tituloLector);
    if (tieneLibro(plan)) abrirLibro(plan, dia);
}

function salirDeLaLectura() {
    if (lectorDia === null) return;
    lectorDia = null;
    vistaActual = null;
    inicioLectura = null;
    casillaFin.remove();
    ocultarAvisoMarca();
}

function volverDelLector() {
    volverA(modoLibre ? '#libros' : `#plan/${encodeURIComponent(planActual.id)}`);
}

// Marca desde el lector: no cambia de pantalla ni de semana.
function marcarDesdeLector(hecho) {
    if (!Almacen.marcarDia(planActual.id, lectorDia, hecho)) {
        avisarFalloDeGuardado('tu progreso', true);
        actualizarPanelLector();
        return false;
    }
    ocultarAvisoAlmacen();
    sincronizarProgresoVisible();
    actualizarProxima();
    actualizarPanelLector();
    if (hecho) celebrarSiCompleta(lectorDia);
    else ocultarCelebracion();
    return true;
}

function alMarcarEnLector(evento) {
    const hecho = evento.target.checked;
    if (!marcarDesdeLector(hecho)) return;
    ocultarAvisoMarca();
    if (!hecho) return;
    Mensajes.poner(avisoMarca, {
        texto: 'Marcada como leída.',
        acciones: [{ texto: 'Deshacer', atributos: { 'data-deshacer-marca': '' } }, { texto: 'Volver al plan', atributos: { 'data-volver-plan': '' } }],
        volverA: () => casillaLector
    });
}

casillaLector.addEventListener('change', alMarcarEnLector);
casillaFin.querySelector('input').addEventListener('change', alMarcarEnLector);
avisoMarca.addEventListener('click', evento => {
    if (evento.target.closest('button[data-volver-plan]')) volverDelLector();
    else if (evento.target.closest('button[data-deshacer-marca]') && marcarDesdeLector(false)) {
        ocultarAvisoMarca();
        casillaLector.focus();
    }
});

// En pantallas anchas la casilla va en el panel lateral; en angostas, en la franja.
function ubicarCasilla() {
    if (pantallaAncha.matches) lectorReferencias.after(etiquetaCasilla);
    else lectorEspiritu.querySelector('.lector__franja').append(etiquetaCasilla);
}
pantallaAncha.addEventListener('change', ubicarCasilla);
ubicarCasilla();

// Con el teclado virtual abierto (iOS no achica el viewport), el lector se ajusta a lo visible.
if (window.visualViewport) {
    const ajustarAlto = () => {
        const vista = window.visualViewport;
        const teclado = vista.scale < 1.01 && window.innerHeight - vista.height > 120;
        lectorEspiritu.style.height = teclado ? `${vista.height}px` : '';
        lectorEspiritu.style.top = teclado ? `${vista.offsetTop}px` : '';
        if (teclado && document.activeElement === nuevaNota) nuevaNota.scrollIntoView({ block: 'nearest' });
    };
    window.visualViewport.addEventListener('resize', ajustarAlto);
    window.visualViewport.addEventListener('scroll', ajustarAlto);
}
nuevaNota.addEventListener('focus', () => setTimeout(() => nuevaNota.scrollIntoView({ block: 'nearest' }), 300));

const vistasLibro = {};
let vistaActual = null;
let inicioLectura = null;
let lectorMovido = false;

// En pantallas angostas la franja despliega referencias y notas; en anchas el panel está siempre visible.
function mostrarNotas(visibles) {
    const abierto = visibles && !modoLibre;
    lectorEspiritu.classList.toggle('detalle-abierto', abierto);
    botonNotas.setAttribute('aria-expanded', String(abierto));
}

// Estados: con texto, abriéndolo (conLibro) o sin texto, donde quedan referencias, casilla, aviso y notas.
function prepararLibro(conLibro, cargando = false) {
    lectorEspiritu.classList.toggle('sin-texto', !conLibro && !cargando);
    herramientasLector.hidden = !conLibro;
    textoLibro.hidden = !conLibro;
    sinLibro.hidden = conLibro || cargando || Boolean(modoLibre);
    cargandoLibro.hidden = !cargando;
    cargandoLibro.textContent = cargando ? 'Abriendo el libro…' : '';
    if (conLibro) contenidoLector.tabIndex = 0;
    else contenidoLector.removeAttribute('tabindex');
    if (!conLibro) {
        vistaActual = null;
        inicioLectura = null;
    }
    mostrarNotas(false);
}

// Los títulos vienen del libro (que puede ser un archivo cargado): van como texto, no como HTML.
function llenarCapitulos() {
    selectorCapitulo.replaceChildren(...vistaActual.capitulos.map((capitulo, i) =>
        new Option(`${capitulo.numero ? `${capitulo.numero}. ` : ''}${capitulo.titulo}`, String(i))));
}

async function abrirLibro(plan, dia) {
    const referencia = referenciaActualLector;
    const vigente = () => lectorAbierto() && planActual === plan && lectorDia === dia;
    prepararLibro(false, true);
    let libro;
    try {
        libro = await Libros.cargar(plan.id);
    } catch {
        if (vigente()) prepararLibro(false);
        return;
    }
    if (!vigente()) return;

    const lecturas = planAnual.filter(lectura => lectura.espirituprofecia);
    const indice = lecturas.findIndex(lectura => Number(lectura.dia) === dia);
    const siguiente = lecturas[indice + 1];
    const rango = Libros.rango(libro, referencia, siguiente && siguiente.espirituprofecia);
    if (indice < 0 || !rango) {
        prepararLibro(false);
        mostrarEstadoLector('No encontramos esta referencia en el libro.', true);
        return;
    }

    vistasLibro[plan.id] = vistasLibro[plan.id] || VistaLibro.crear(libro);
    vistaActual = vistasLibro[plan.id];
    casillaFin.remove();
    const fechaLectura = fechaDelDia(dia);
    inicioLectura = fechaLectura
        ? vistaActual.resaltar(rango, `${fechaCorta(fechaLectura)} · Día ${dia} · ${referencia}`, `Fin de la lectura del ${fechaCorta(fechaLectura)}`)
        : vistaActual.resaltar(rango, `Día ${dia} · ${referencia}`, `Fin de la lectura del día ${dia}`);
    vistaActual.raiz.querySelector('.libro__fin').after(casillaFin);
    textoLibro.replaceChildren(vistaActual.raiz);
    llenarCapitulos();
    const detalleAbierto = lectorEspiritu.classList.contains('detalle-abierto');
    prepararLibro(true);
    mostrarNotas(detalleAbierto);
    lectorMovido = false;
    irAlInicioDeLectura();
    volverAlParrafo();
    // Las fuentes pueden terminar de cargar después y correr el texto.
    if (document.fonts) document.fonts.ready.then(() => { if (vigente() && !lectorMovido) irAlInicioDeLectura(); });
}

// Párrafo que se estaba leyendo al salir hacia la Biblia: se recupera al volver con "Atrás".
let parrafoPendiente = null;

function recordarParrafo() {
    const ancla = lectorAbierto() && !modoLibre ? anclaDeLectura() : null;
    parrafoPendiente = ancla && { hash: location.hash, indice: [...vistaActual.raiz.children].indexOf(ancla.nodo), arriba: ancla.arriba };
}

function volverAlParrafo() {
    const nodo = parrafoPendiente && parrafoPendiente.hash === location.hash && vistaActual.raiz.children[parrafoPendiente.indice];
    if (!nodo) return;
    contenidoLector.scrollTop += nodo.getBoundingClientRect().top - parrafoPendiente.arriba;
    parrafoPendiente = null;
    lectorMovido = true;
    actualizarCapitulo();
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
    mostrarNotas(!lectorEspiritu.classList.contains('detalle-abierto'));
});
lectorEspiritu.querySelector('.lector__franja').addEventListener('click', evento => {
    if (modoLibre || evento.target.closest('button, label, input, a')) return;
    mostrarNotas(!lectorEspiritu.classList.contains('detalle-abierto'));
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

cerrarLector.addEventListener('click', volverDelLector);

document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || evento.defaultPrevented || !lectorAbierto() || document.querySelector('dialog[open]')) return;
    evento.preventDefault();
    if (!pantallaAncha.matches && lectorEspiritu.classList.contains('detalle-abierto')) {
        mostrarNotas(false);
        botonNotas.focus();
        return;
    }
    volverDelLector();
});

window.addEventListener('pagehide', () => {
    medirLugar();
    guardarLugar();
});

history.scrollRestoration = 'manual';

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
    botonNotas.textContent = notas.length ? `Notas (${notas.length})` : nuevaNota.value ? 'Notas · borrador' : 'Notas';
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
    etiquetaCasilla.hidden = libre;
    irALectura.hidden = libre;
    textoVolver.textContent = libre ? 'Libros' : 'Plan';
    cerrarLector.setAttribute('aria-label', libre ? 'Volvé a los libros' : 'Volvé al plan');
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
    Avisos.en(document.getElementById('avisoLibros'), 'libros-elena-white');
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
    if (!modoLibre || !vistaActual || !lugarListo || !lectorAbierto()) return;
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
    const vigente = () => lectorAbierto() && modoLibre === plan;
    modoLibre = plan;
    ultimoLibroId = plan.id;
    lugarListo = false;
    lugarPendiente = null;
    fallaLugar = false;
    referenciaActualLector = '';
    tituloLector.textContent = plan.titulo;
    referenciaLector.textContent = 'Libro completo';
    lectorFecha.textContent = 'Libro completo';
    lectorDiaN.textContent = '';
    mostrarEstadoLector('');
    salirDelPlan();
    configurarLectorLibre(true);
    mostrarPantalla('lector');
    window.scrollTo(0, 0);
    prepararLibro(false, true);
    moverFocoTrasNavegar(tituloLector);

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
    casillaFin.remove();
    vistaActual.limpiar();
    inicioLectura = null;
    textoLibro.replaceChildren(vistaActual.raiz);
    llenarCapitulos();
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

listaSecciones.addEventListener('click', evento => {
    const boton = evento.target.closest('button[data-seccion]');
    if (!boton) return;
    const seccion = SECCIONES.find(item => item.id === boton.dataset.seccion);
    if (!seccion) return;
    if (seccionDisponible(seccion) && seccion.ruta) navegarA(seccion.ruta);
    else Avisos.mostrar(seccion.id);
});

btnVolverPlanes.addEventListener('click', () => volverA('#encuentro'));
btnVolverInicio.addEventListener('click', () => volverA(''));
document.getElementById('btnVolverEscuela').addEventListener('click', () => volverA(location.hash.split('/').slice(0, 2).join('/')));
window.addEventListener('hashchange', cambiarDeRuta);

function cargarConfiguracionInicial() {
    selectorTamano.value = Apariencia.tamanoGuardado();
    selectorTema.value = Apariencia.temaGuardado();
    selectorAnimaciones.value = Apariencia.animacionesGuardadas();
    casillaMaestros.checked = Escuela.conMaestros();
    mostrarColor();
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
    mostrarColor();
});

/* ---------- color de fondo ---------- */

const campoColor = document.getElementById('campoColor');
const colorFondo = document.getElementById('colorFondo');
const colorHex = document.getElementById('colorHex');

function mostrarColor() {
    campoColor.hidden = selectorTema.value !== 'personalizado';
    colorFondo.value = Apariencia.colorGuardado();
    colorHex.value = colorFondo.value;
}

function guardarColor(fondo) {
    Apariencia.aplicarTema('personalizado', fondo);
    if (!Almacen.guardarPreferencia(Apariencia.CLAVE_COLOR, Apariencia.textoDeColor(fondo))) {
        avisarFalloDeGuardado('el color');
    }
    colorFondo.value = fondo;
    colorHex.value = fondo;
}

// Mientras se elige solo hay vista previa; se guarda al confirmar.
colorFondo.addEventListener('input', () => {
    Apariencia.aplicarTema('personalizado', colorFondo.value);
    colorHex.value = colorFondo.value;
});
colorFondo.addEventListener('change', () => guardarColor(colorFondo.value));
colorHex.addEventListener('input', () => {
    if (colorHex.value.replace('#', '').length !== 6) return;
    const fondo = Paleta.normalizar(colorHex.value);
    if (!fondo) return;
    Apariencia.aplicarTema('personalizado', fondo);
    colorFondo.value = fondo;
});
colorHex.addEventListener('change', () => {
    const fondo = Paleta.normalizar(colorHex.value);
    if (fondo) {
        guardarColor(fondo);
    } else {
        Apariencia.reaplicar();
        mostrarColor();
    }
});

Paleta.SUGERENCIAS.forEach(([nombre, fondo]) => {
    const muestra = document.createElement('button');
    muestra.type = 'button';
    muestra.className = 'menu-color__muestra';
    muestra.style.backgroundColor = fondo;
    muestra.setAttribute('aria-label', `Usá el fondo ${nombre}`);
    muestra.title = nombre;
    muestra.addEventListener('click', () => guardarColor(fondo));
    document.getElementById('coloresSugeridos').append(muestra);
});

document.getElementById('btnColorOriginal').addEventListener('click', () => {
    selectorTema.value = 'sistema';
    selectorTema.dispatchEvent(new Event('change'));
    selectorTema.focus();
});

casillaMaestros.addEventListener('change', () => {
    if (!Almacen.guardarPreferencia(Escuela.CLAVE_MAESTROS, casillaMaestros.checked ? 'si' : 'no')) {
        avisarFalloDeGuardado('el ajuste de maestros');
        casillaMaestros.checked = Escuela.conMaestros();
        return;
    }
    Escuela.alCambiarMaestros();
});

selectorAnimaciones.addEventListener('change', evento => {
    Apariencia.aplicarAnimaciones(evento.target.value);
    if (!Almacen.guardarPreferencia(Apariencia.CLAVE_ANIMACIONES, evento.target.value)) {
        avisarFalloDeGuardado('las animaciones');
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
    if (evento.key !== 'Escape' || lectorAbierto() || document.querySelector('dialog[open]')) return;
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
    if (clave === null || [Apariencia.CLAVE_TEMA, Apariencia.CLAVE_COLOR, Apariencia.CLAVE_TAMANO, Apariencia.CLAVE_TEMA_LECTOR].includes(clave)) {
        Apariencia.reaplicar();
        cargarConfiguracionInicial();
    }
    const cambioDeAgenda = clave === null || /^(agenda|reinicio):/.test(clave);
    if (planActual && (clave === null || clave === Almacen.claveProgreso(planActual.id) || cambioDeAgenda)) {
        leerAgendaPlan();
        refrescarPlan();
    } else if (!planActual && (clave === null || /^(progreso|cambiosProgreso|agenda|reinicio|escuela:|lugarLibro:|lugarBiblia|capitulosLeidos|vistaBiblia|ocultosInicio)/.test(clave) || clave === Almacen.CLAVE_ULTIMO_PLAN)) {
        if (pantallaActual === 'inicio') renderizarInicio();
        else if (pantallaActual === 'libros') renderizarLibros();
        else if (pantallaActual === 'encuentro') renderizarPlanes();
        else if (pantallaActual === 'biblia' || pantallaActual === 'lectorBiblia') BibliaLector.refrescar();
    }
    if (clave === null || EscuelaFormato.CLAVE.test(clave)) Escuela.alCambiarAlmacen(clave);
    if (clave === null || clave === Escuela.CLAVE_MAESTROS) {
        casillaMaestros.checked = Escuela.conMaestros();
        Escuela.alCambiarMaestros();
    }
    if (!planActual && pantallaActual === 'libros' && (clave === null || /^lugarLibro:/.test(clave))) renderizarLibros();
    if (lectorAbierto() && !modoLibre && (clave === null || clave === Almacen.claveNotas(referenciaActualLector))) {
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
    Mensajes.poner(contenedor, {
        texto,
        acciones: planId ? [{ texto: 'Deshacer', atributos: { 'data-deshacer-agenda': planId } }] : [],
        duracion: planId ? 20_000 : undefined,
        volverA: () => contenedor === avisoAgendaPlan ? proximaLectura : paraHoy.querySelector('button') || tituloInicio
    });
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
    actualizarPanelLector();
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
        const reprogramar = paraHoy.querySelector('button[data-reprogramar]');
        if (reprogramar) reprogramar.focus();
    }
}

paraHoy.addEventListener('click', evento => {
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
        Mensajes.error(errorReinicio, `No se pudo reiniciar el progreso y no se cambió nada. ${motivoDeFallo()}`.trim(), {
            volverA: () => cancelarReinicio,
            alCerrar: () => { errorReinicio.hidden = true; errorReinicio.textContent = ''; }
        });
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
    else if (pantallaActual === 'escuela' || pantallaActual === 'leccion') Escuela.cambiarDia();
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

// Se cargó o quitó material (acá o en otra pestaña): se actualiza lo que está a la vista.
function alCambiarMaterial(ids) {
    ids.filter(id => id.startsWith('libro:')).forEach(id => { delete vistasLibro[id.slice('libro:'.length)]; });
    const cambiaLibro = plan => Boolean(plan) && ids.includes(`libro:${plan.id}`);

    if (pantallaActual === 'lector') {
        if (cambiaLibro(modoLibre)) {
            const plan = modoLibre;
            finalizarLecturaLibre();
            if (tieneLibro(plan)) abrirLecturaLibre(plan);
            else renderizarRuta();
        } else if (!modoLibre && cambiaLibro(planActual)) {
            casillaFin.remove();
            textoLibro.replaceChildren();
            if (tieneLibro(planActual)) abrirLibro(planActual, lectorDia);
            else prepararLibro(false);
        }
    } else if (pantallaActual === 'inicio') {
        renderizarInicio();
    } else if (pantallaActual === 'libros') {
        if (planesConLibro().length) renderizarLibros();
        else renderizarRuta();
    } else if (pantallaActual === 'escuela' || pantallaActual === 'leccion') {
        if (ids.some(id => id.startsWith('leccion:') || id.startsWith('maestros:'))) Escuela.actualizarTexto();
    }
}

Material.alCambiar(alCambiarMaterial);

hoyMostrado = hoyISO();
aplicarEscalaLector();
cargarConfiguracionInicial();
renderizarRuta();
programarMedianoche();
// Al terminar de leer IndexedDB: se dibuja la ruta que esperaba, o se actualiza lo ya dibujado.
Material.listo.then(() => {
    if (rutaNecesitaMaterial()) renderizarRuta();
    else alCambiarMaterial(Material.lista().map(registro => registro.id));
});
