const DIAS_POR_PAGINA = 7;
const CLAVE_TAMANO = 'tamanoLetraPreferido';
let planActual = null;
let planAnual = [];
let semanaActual = 0;

const selectorPlanes = document.getElementById('selectorPlanes');
const listaPlanes = document.getElementById('listaPlanes');
const pantallaApp = document.getElementById('pantallaApp');
const tituloPlan = document.getElementById('tituloPlan');
const btnVolverPlanes = document.getElementById('btnVolverPlanes');
const contenedorLecturas = document.getElementById('listaLecturas');
const barraProgreso = document.getElementById('barraProgreso');
const porcentajeTexto = document.getElementById('porcentajeTexto');
const btnAnterior = document.getElementById('btnAnterior');
const btnSiguiente = document.getElementById('btnSiguiente');
const btnInicio = document.getElementById('btnInicio');
const btnFinal = document.getElementById('btnFinal');
const indicadorSemana = document.getElementById('indicadorSemana');
const numeracionPaginas = document.getElementById('numeracionPaginas');
const btnConfig = document.getElementById('btnConfig');
const menuConfig = document.getElementById('menuConfig');
const selectorTamano = document.getElementById('selectorTamano');
const lectorEspiritu = document.getElementById('lectorEspiritu');
const cerrarLector = document.getElementById('cerrarLector');
const tituloLector = document.getElementById('tituloLector');
const referenciaLector = document.getElementById('referenciaLector');
const contenidoLector = document.getElementById('contenidoLector');
const escalaTexto = document.getElementById('escalaTexto');
const panelNotas = document.getElementById('panelNotas');
const nuevaNota = document.getElementById('nuevaNota');
const listaNotas = document.getElementById('listaNotas');
const estadoLector = document.getElementById('estadoLector');
const CLAVE_ESCALA_LECTOR = 'escalaTextoLector';
const CLAVE_TEMA_LECTOR = 'temaOscuroLector';
let referenciaActualLector = '';
let notasMostradas = [];

const TAMANOS_VALIDOS = ['muy-pequeno', 'pequeno', 'normal', 'grande', 'muy-grande', 'enorme'];
const avisoAlmacen = document.getElementById('avisoAlmacen');
let temporizadorAviso = null;

function progresoActual() {
    return Almacen.leerProgreso(planActual.id);
}

function mostrarEstadoLector(texto, esError = false) {
    estadoLector.textContent = texto;
    estadoLector.classList.toggle('con-error', esError);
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
        return `<a class="referencia-enlace" href="${escaparHtml(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir ${escaparHtml(texto)} en BibleGateway, Reina-Valera 1960">${escaparHtml(texto)}</a>`;
    }

    return `<button class="referencia-enlace boton-referencia" type="button" data-referencia="${escaparHtml(texto)}" data-titulo="${escaparHtml(titulo)}" aria-label="Leer ${escaparHtml(texto)} de Elena de White">${escaparHtml(texto)}</button>`;
}

function planDisponible(plan) {
    const datos = window.PLANES_DATOS[plan.id];
    return Boolean(plan.disponible && Array.isArray(datos) && datos.length > 0);
}

function renderizarPlanes() {
    listaPlanes.innerHTML = PLANES_ENCUENTRO.map(plan => {
        const disponible = planDisponible(plan);
        return `
            <button class="franja-plan${disponible ? '' : ' plan-en-preparacion'}"
                    type="button" data-plan="${plan.id}" ${disponible ? '' : 'disabled'}>
                <span class="nombre-franja-plan">${plan.titulo}</span>
                <span class="estado-franja-plan">${disponible ? 'Disponible' : 'En preparación'}</span>
            </button>
        `;
    }).join('');
}

function mostrarPlan(plan) {
    planActual = plan;
    planAnual = window.PLANES_DATOS[plan.id];
    semanaActual = 0;
    tituloPlan.textContent = plan.titulo;
    selectorPlanes.classList.add('oculto');
    pantallaApp.classList.remove('oculto');
    calcularSemanaInicial();
    cargarLecturas();
}

function mostrarSelector() {
    pantallaApp.classList.add('oculto');
    selectorPlanes.classList.remove('oculto');
    planActual = null;
    planAnual = [];
    semanaActual = 0;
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

function renderizarRuta() {
    if (lectorEspiritu.open) lectorEspiritu.close();

    const id = idDeRuta();
    const plan = id === null ? null : PLANES_ENCUENTRO.find(item => item.id === id);

    if (plan && planDisponible(plan)) {
        if (!planActual || planActual.id !== plan.id) mostrarPlan(plan);
        return;
    }

    if (location.hash) limpiarHash();
    mostrarSelector();
}

function irAlPlan(id) {
    location.hash = `#plan/${encodeURIComponent(id)}`;
    history.replaceState({ interno: true }, '');
}

function volverAlSelector() {
    if (history.state && history.state.interno) {
        history.back();
        return;
    }
    limpiarHash();
    renderizarRuta();
}

function calcularSemanaInicial() {
    const progreso = progresoActual();
    const indicePendiente = planAnual.findIndex(lectura => !progreso[lectura.dia]);
    semanaActual = indicePendiente === -1
        ? Math.max(0, Math.ceil(planAnual.length / DIAS_POR_PAGINA) - 1)
        : Math.floor(indicePendiente / DIAS_POR_PAGINA);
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

function actualizarControles() {
    const totalSemanas = Math.ceil(planAnual.length / DIAS_POR_PAGINA);
    indicadorSemana.textContent = totalSemanas
        ? `Semana ${semanaActual + 1} de ${totalSemanas}`
        : 'Sin datos';
    btnAnterior.disabled = semanaActual === 0;
    btnSiguiente.disabled = semanaActual >= totalSemanas - 1;
    btnInicio.disabled = semanaActual === 0;
    btnFinal.disabled = totalSemanas === 0 || semanaActual === totalSemanas - 1;
    numeracionPaginas.innerHTML = Array.from({ length: totalSemanas }, (_, indice) => {
        const numeroSemana = indice + 1;
        const actual = indice === semanaActual;
        return `<button type="button" class="numero-pagina${actual ? ' actual' : ''}" data-semana="${indice}" aria-label="Ir a la semana ${numeroSemana}" ${actual ? 'aria-current="page"' : ''}>${numeroSemana}</button>`;
    }).join('');
}

function cargarLecturas() {
    const progreso = progresoActual();
    const inicio = semanaActual * DIAS_POR_PAGINA;
    const lecturasSemana = planAnual.slice(inicio, inicio + DIAS_POR_PAGINA);

    contenedorLecturas.innerHTML = lecturasSemana.map(lectura => {
        const completado = progreso[lectura.dia] === true;
        return `
            <div class="dia-lectura ${completado ? 'completado' : ''}" id="fila-${lectura.dia}">
                <div class="celda-dia">
                    <input type="checkbox" id="dia${lectura.dia}" data-dia="${lectura.dia}" ${completado ? 'checked' : ''}>
                    <label for="dia${lectura.dia}">${lectura.dia}</label>
                </div>
                <div>${crearEnlaceReferencia(lectura.lecturabiblica, 'biblia')}</div>
                <div>${crearEnlaceReferencia(lectura.espirituprofecia, 'espiritu', lectura.titulo || `Lectura del día ${lectura.dia}`)}</div>
                <div>${lectura.titulo ? `<em>${escaparHtml(lectura.titulo)}</em>` : ''}</div>
            </div>
        `;
    }).join('');

    actualizarProgreso();
    actualizarControles();
}

contenedorLecturas.addEventListener('click', evento => {
    const botonLectura = evento.target.closest('button[data-referencia]');
    if (!botonLectura) return;

    tituloLector.textContent = botonLectura.dataset.titulo || 'Lectura de Elena de White';
    referenciaLector.textContent = botonLectura.dataset.referencia;
    referenciaActualLector = botonLectura.dataset.referencia;
    mostrarEstadoLector('');
    contenidoLector.innerHTML = `
        <p class="aviso-contenido-provisional">Texto de muestra: este contenido es provisional y no corresponde a una traducción de Elena de White.</p>
        <p>Este espacio está preparado para mostrar aquí la lectura completa asociada con la referencia seleccionada. Cuando se incorpore la traducción autorizada, el texto podrá presentarse con sus párrafos y formato de lectura.</p>
        <p>La referencia seleccionada es <strong>${escaparHtml(botonLectura.dataset.referencia)}</strong>. La lectura se abrirá en esta ventana para que puedas consultarla sin salir del plan diario.</p>
    `;
    aplicarResaltadosGuardados();
    actualizarNotas();
    nuevaNota.value = '';
    panelNotas.hidden = true;
    document.getElementById('alternarNotas').setAttribute('aria-expanded', 'false');
    lectorEspiritu.showModal();
});

cerrarLector.addEventListener('click', () => lectorEspiritu.close());
lectorEspiritu.addEventListener('click', evento => {
    if (evento.target === lectorEspiritu) lectorEspiritu.close();
});

function obtenerEscalaLector() {
    return Math.min(180, Math.max(80, Number(Almacen.leerPreferencia(CLAVE_ESCALA_LECTOR)) || 100));
}

function aplicarEscalaLector(escala = obtenerEscalaLector()) {
    contenidoLector.style.fontSize = `${1.15 * escala / 100}rem`;
    escalaTexto.textContent = `${escala}%`;
}

function cambiarEscalaLector(cambio) {
    const escala = Math.min(180, Math.max(80, obtenerEscalaLector() + cambio));
    aplicarEscalaLector(escala);
    if (!Almacen.guardarPreferencia(CLAVE_ESCALA_LECTOR, escala)) {
        avisarFalloDeGuardado('el tamaño del texto');
    }
}

document.getElementById('reducirTexto').addEventListener('click', () => cambiarEscalaLector(-10));
document.getElementById('aumentarTexto').addEventListener('click', () => cambiarEscalaLector(10));
document.getElementById('alternarTemaLector').addEventListener('click', evento => {
    const oscuro = lectorEspiritu.classList.toggle('lectura-oscura');
    evento.currentTarget.setAttribute('aria-pressed', String(oscuro));
    evento.currentTarget.textContent = oscuro ? 'Modo claro' : 'Modo oscuro';
    if (!Almacen.guardarPreferencia(CLAVE_TEMA_LECTOR, oscuro)) {
        avisarFalloDeGuardado('el modo de lectura');
    }
});

document.getElementById('alternarNotas').addEventListener('click', evento => {
    panelNotas.hidden = !panelNotas.hidden;
    evento.currentTarget.setAttribute('aria-expanded', String(!panelNotas.hidden));
    if (!panelNotas.hidden) nuevaNota.focus();
});

const botonResaltar = document.getElementById('resaltarTexto');
botonResaltar.addEventListener('mousedown', evento => evento.preventDefault());
botonResaltar.addEventListener('click', () => {
    const seleccion = window.getSelection();
    const texto = seleccion?.toString().trim();
    if (!texto || !contenidoLector.contains(seleccion.anchorNode) || !contenidoLector.contains(seleccion.focusNode)) {
        mostrarEstadoLector('Selecciona una parte del texto para resaltarla.');
        return;
    }

    const rango = seleccion.getRangeAt(0);
    const resaltado = document.createElement('mark');
    resaltado.className = 'resaltado-lector';
    try {
        rango.surroundContents(resaltado);
    } catch {
        mostrarEstadoLector('Selecciona texto dentro de un mismo párrafo.');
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
            const marca = document.createElement('mark');
            marca.className = 'resaltado-lector';
            rango.surroundContents(marca);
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
            <button type="button" data-eliminar-nota="${indice}" aria-label="Eliminar nota">Eliminar</button>
        </div>
    `).join('');
    listaNotas.querySelectorAll('.nota-guardada p').forEach((parrafo, indice) => {
        parrafo.textContent = notas[indice];
    });
    listaNotas.hidden = notas.length === 0;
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

aplicarEscalaLector();
const temaOscuroGuardado = Almacen.leerPreferencia(CLAVE_TEMA_LECTOR) === 'true';
lectorEspiritu.classList.toggle('lectura-oscura', temaOscuroGuardado);
document.getElementById('alternarTemaLector').setAttribute('aria-pressed', String(temaOscuroGuardado));
document.getElementById('alternarTemaLector').textContent = temaOscuroGuardado ? 'Modo claro' : 'Modo oscuro';

listaPlanes.addEventListener('click', evento => {
    const botonPlan = evento.target.closest('button[data-plan]');
    if (botonPlan && !botonPlan.disabled) irAlPlan(botonPlan.dataset.plan);
});

btnVolverPlanes.addEventListener('click', volverAlSelector);
window.addEventListener('hashchange', renderizarRuta);

function sincronizarProgresoVisible() {
    const progreso = progresoActual();
    contenedorLecturas.querySelectorAll('input[data-dia]').forEach(casilla => {
        const hecho = progreso[casilla.dataset.dia] === true;
        casilla.checked = hecho;
        casilla.closest('.dia-lectura').classList.toggle('completado', hecho);
    });
    actualizarProgreso();
}

window.addEventListener('storage', evento => {
    const clave = evento.key;
    if (planActual && (clave === null || clave === Almacen.claveProgreso(planActual.id))) {
        sincronizarProgresoVisible();
    }
    if (lectorEspiritu.open && (clave === null || clave === Almacen.claveNotas(referenciaActualLector))) {
        actualizarNotas();
    }
});

contenedorLecturas.addEventListener('change', evento => {
    if (!evento.target.matches('input[type="checkbox"][data-dia]')) return;

    const casilla = evento.target;
    const dia = casilla.dataset.dia;
    if (!Almacen.marcarDia(planActual.id, dia, casilla.checked)) {
        casilla.checked = !casilla.checked;
        avisarFalloDeGuardado('tu progreso');
        return;
    }

    ocultarAvisoAlmacen();
    const fila = document.getElementById(`fila-${dia}`);
    fila.classList.toggle('completado', casilla.checked);
    actualizarProgreso();
});

btnAnterior.addEventListener('click', () => {
    if (semanaActual > 0) {
        semanaActual--;
        cargarLecturas();
    }
});

btnSiguiente.addEventListener('click', () => {
    const totalSemanas = Math.ceil(planAnual.length / DIAS_POR_PAGINA);
    if (semanaActual < totalSemanas - 1) {
        semanaActual++;
        cargarLecturas();
    }
});

btnInicio.addEventListener('click', () => {
    semanaActual = 0;
    cargarLecturas();
});

btnFinal.addEventListener('click', () => {
    semanaActual = Math.max(0, Math.ceil(planAnual.length / DIAS_POR_PAGINA) - 1);
    cargarLecturas();
});

numeracionPaginas.addEventListener('click', evento => {
    const botonSemana = evento.target.closest('button[data-semana]');
    if (!botonSemana) return;

    semanaActual = Number(botonSemana.dataset.semana);
    cargarLecturas();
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

selectorTamano.addEventListener('change', evento => {
    document.body.classList.remove(
        'texto-muy-pequeno', 'texto-pequeno', 'texto-grande',
        'texto-muy-grande', 'texto-enorme'
    );

    if (evento.target.value !== 'normal') {
        document.body.classList.add(`texto-${evento.target.value}`);
    }

    if (!Almacen.guardarPreferencia(CLAVE_TAMANO, evento.target.value)) {
        avisarFalloDeGuardado('el tamaño de letra');
    }
});

function cargarConfiguracionInicial() {
    const leido = Almacen.leerPreferencia(CLAVE_TAMANO);
    const tamanoGuardado = TAMANOS_VALIDOS.includes(leido) ? leido : 'normal';
    selectorTamano.value = tamanoGuardado;
    if (tamanoGuardado !== 'normal') {
        document.body.classList.add(`texto-${tamanoGuardado}`);
    }
}

function actualizarReloj() {
    const reloj = document.getElementById('reloj');
    reloj.textContent = new Date().toLocaleString('es-AR', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

cargarConfiguracionInicial();
renderizarPlanes();
renderizarRuta();
actualizarReloj();
setInterval(actualizarReloj, 60_000);
