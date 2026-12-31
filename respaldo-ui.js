// Exportar e importar respaldos desde Ajustes. Lo que viene del archivo se escribe siempre con textContent.
(function () {
    'use strict';

    const btnExportar = document.getElementById('btnExportar');
    const btnImportar = document.getElementById('btnImportar');
    const archivoRespaldo = document.getElementById('archivoRespaldo');
    const ultimoRespaldo = document.getElementById('ultimoRespaldo');
    const estadoRespaldo = document.getElementById('estadoRespaldo');
    const dialogo = document.getElementById('dialogoImportar');
    const cuerpo = document.getElementById('cuerpoImportar');
    const aviso = document.getElementById('avisoImportar');
    const cancelar = document.getElementById('cancelarImportar');
    const exportarAntes = document.getElementById('exportarAntes');
    const confirmar = document.getElementById('confirmarImportar');

    // Importación en curso: { datos, exportado, ignoradas, modo, agendas, armado, firma }.
    let pendiente = null;

    function nodo(etiqueta, texto = '', clase = '') {
        const elementoNuevo = document.createElement(etiqueta);
        if (texto) elementoNuevo.textContent = texto;
        if (clase) elementoNuevo.className = clase;
        return elementoNuevo;
    }

    // En un respaldo el año importa: se muestra siempre.
    const fechaConAnio = fecha => Agenda.formatoCorto(fecha, null);
    const fechaDeInstante = iso => fechaConAnio(Agenda.hoyLocal(new Date(iso)));
    const volcadoActual = () => Almacen.volcar(Respaldo.esPermitida);

    function mostrarUltimo() {
        const instante = Almacen.leerUltimoRespaldo();
        ultimoRespaldo.textContent = instante
            ? `Último respaldo: ${fechaDeInstante(instante)}.`
            : 'Todavía no hiciste un respaldo.';
    }

    function esMovil() {
        if (navigator.userAgentData) return navigator.userAgentData.mobile;
        return /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent)
            || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    }

    function descargar(archivo) {
        const url = URL.createObjectURL(archivo);
        const enlace = nodo('a');
        enlace.href = url;
        enlace.download = archivo.name;
        document.body.append(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }

    // Anota qué textos salieron en el respaldo, para reconocer después sus continuaciones.
    // Si no se puede escribir, el respaldo ya está hecho: solo se pierde esa pista.
    function anotarExportado(exportados) {
        try {
            const actual = volcadoActual();
            const cambios = Respaldo.diferencias(actual, Respaldo.marcarEscuela(actual, exportados));
            if (Almacen.aplicarCambios(cambios, Respaldo.esValorValido)) Escuela.alCambiarAlmacen(null);
        } catch (error) {
            console.warn('No se pudo anotar el respaldo', error);
        }
    }

    async function exportar(salida) {
        Escuela.guardar();
        const ahora = new Date();
        const { archivo, omitidas } = Respaldo.construir(volcadoActual(), ahora);
        const nombre = Respaldo.nombreDeArchivo(Agenda.hoyLocal(ahora));
        const fichero = new File([JSON.stringify(archivo, null, 2)], nombre, { type: 'application/json' });
        let resultado = '';

        if (esMovil() && navigator.canShare && navigator.canShare({ files: [fichero] })) {
            try {
                await navigator.share({ files: [fichero], title: 'Respaldo de Año Bíblico' });
                resultado = 'Respaldo compartido.';
            } catch (error) {
                if (error.name === 'AbortError') {
                    salida.textContent = 'No se compartió el respaldo.';
                    return;
                }
            }
        }
        if (!resultado) {
            descargar(fichero);
            resultado = `Descargaste ${nombre}.`;
        }
        anotarExportado(archivo.datos);
        if (omitidas.length) resultado += ` No se incluyeron ${omitidas.length} datos dañados.`;
        Almacen.guardarUltimoRespaldo(ahora);
        mostrarUltimo();
        salida.textContent = resultado;
    }

    function tituloDePlan(planId) {
        const plan = PLANES_ENCUENTRO.find(item => item.id === planId);
        return plan ? plan.titulo : planId;
    }

    // Cantidad de notas guardadas para las referencias de cada plan ("" agrupa las que no son de ninguno).
    function notasPorPlan(datos) {
        const planDeReferencia = new Map();
        Object.entries(window.PLANES_DATOS).forEach(([planId, lecturas]) => lecturas.forEach(lectura => {
            if (lectura.espirituprofecia) planDeReferencia.set(lectura.espirituprofecia.trim(), planId);
        }));
        const cuenta = {};
        Object.entries(datos).forEach(([clave, texto]) => {
            if (!clave.startsWith('notasLector:') || !Respaldo.esValorValido(clave, texto)) return;
            const planId = planDeReferencia.get(clave.slice('notasLector:'.length)) || '';
            cuenta[planId] = (cuenta[planId] || 0) + JSON.parse(texto).length;
        });
        return cuenta;
    }

    // Respuestas y notas de Escuela Sabática con texto.
    function textosDeEscuela(datos) {
        return Object.entries(datos).reduce((suma, [clave, texto]) => {
            if (!EscuelaFormato.CLAVE.test(clave) || !Respaldo.esValorValido(clave, texto)) return suma;
            return suma + Object.values(JSON.parse(texto).elementos).filter(e => e.texto).length;
        }, 0);
    }

    function calcular() {
        const actual = volcadoActual();
        const combinado = pendiente.modo === 'combinar' ? Respaldo.combinar(actual, pendiente.datos, pendiente.agendas) : null;
        const final = combinado ? combinado.datos : Respaldo.marcarEscuela(pendiente.datos);
        const cambios = Respaldo.diferencias(actual, final);
        return { actual, final, cambios, planes: combinado ? combinado.planes : {}, firma: JSON.stringify(cambios) };
    }

    function opcion(nombre, valor, marcada, texto) {
        const etiqueta = nodo('label', '', 'opcion');
        const radio = nodo('input');
        radio.type = 'radio';
        radio.name = nombre;
        radio.value = valor;
        radio.checked = marcada;
        etiqueta.append(radio, nodo('span', texto));
        return etiqueta;
    }

    function describirAgenda(datos, planId) {
        const agenda = JSON.parse(datos[`agenda:${planId}`]);
        const fin = Object.values(agenda.fechas).sort().pop();
        const ritmo = agenda.ritmo === 'habiles' ? 'lunes a viernes' : 'todos los días';
        return `inicio ${fechaConAnio(agenda.inicio)}, ${ritmo}${fin ? `, fin ${fechaConAnio(fin)}` : ''}`;
    }

    function dibujar() {
        const calculo = calcular();
        pendiente.firma = calculo.firma;
        const activo = document.activeElement;
        const foco = cuerpo.contains(activo) ? [activo.name, activo.value] : null;
        cuerpo.replaceChildren();

        cuerpo.append(nodo('p', `Respaldo del ${fechaDeInstante(pendiente.exportado)}.`, 'dialogo__plan'));
        const modos = nodo('fieldset', '', 'importar__modos');
        modos.append(
            nodo('legend', '¿Cómo importarlo?'),
            opcion('modo', 'combinar', pendiente.modo === 'combinar', 'Combinar con lo de este dispositivo'),
            opcion('modo', 'reemplazar', pendiente.modo === 'reemplazar', 'Reemplazar lo de este dispositivo')
        );
        cuerpo.append(modos);

        const notasAca = notasPorPlan(calculo.actual);
        const notasArchivo = notasPorPlan(pendiente.datos);
        const notasFinal = notasPorPlan(calculo.final);
        const planes = Respaldo.planesDe(calculo.actual, pendiente.datos);
        const conNotas = new Set([...Object.keys(notasAca), ...Object.keys(notasArchivo)]);
        conNotas.forEach(planId => { if (planId && !planes.includes(planId)) planes.push(planId); });
        if (conNotas.has('')) planes.push('');

        let borradas = 0;
        planes.forEach(planId => {
            const bloque = nodo('section', '', 'importar__plan');
            bloque.append(nodo('h3', planId ? tituloDePlan(planId) : 'Otras notas'));
            if (planId) {
                bloque.append(nodo('p', `Leídas: acá ${Respaldo.leidasDe(calculo.actual, planId)}, en el archivo ${Respaldo.leidasDe(pendiente.datos, planId)}, quedarán ${Respaldo.leidasDe(calculo.final, planId)}.`));
            }
            if (notasAca[planId] || notasArchivo[planId]) {
                bloque.append(nodo('p', `Notas: acá ${notasAca[planId] || 0}, en el archivo ${notasArchivo[planId] || 0}, quedarán ${notasFinal[planId] || 0}.`));
            }
            const detalle = calculo.planes[planId];
            if (detalle && detalle.borradasPorReinicio) {
                borradas += detalle.borradasPorReinicio;
                bloque.append(nodo('p', `El archivo trae un reinicio más nuevo: se borran ${detalle.borradasPorReinicio} lecturas marcadas en este dispositivo.`, 'importar__alerta'));
            }
            if (detalle && detalle.fechasBorradas) {
                borradas++;
                bloque.append(nodo('p', 'El archivo trae un reinicio más nuevo: se borran las fechas de este dispositivo.', 'importar__alerta'));
            }
            if (detalle && detalle.conflicto) {
                const grupo = nodo('fieldset', '', 'importar__agendas');
                grupo.append(
                    nodo('legend', 'Hay dos fechas distintas. ¿Cuál usás?'),
                    opcion(`agenda:${planId}`, 'actual', pendiente.agendas[planId] !== 'archivo', `Las de este dispositivo: ${describirAgenda(calculo.actual, planId)}`),
                    opcion(`agenda:${planId}`, 'archivo', pendiente.agendas[planId] === 'archivo', `Las del archivo: ${describirAgenda(pendiente.datos, planId)}`)
                );
                bloque.append(grupo);
            }
            cuerpo.append(bloque);
        });

        const [aca, enArchivo] = [textosDeEscuela(calculo.actual), textosDeEscuela(pendiente.datos)];
        if (aca || enArchivo) {
            const bloque = nodo('section', '', 'importar__plan');
            bloque.append(nodo('h3', 'Escuela Sabática'),
                nodo('p', `Respuestas y notas: acá ${aca}, en el archivo ${enArchivo}, quedarán ${textosDeEscuela(calculo.final)}.`));
            cuerpo.append(bloque);
        }

        const [capAca, capArchivo] = [Respaldo.capitulosDe(calculo.actual), Respaldo.capitulosDe(pendiente.datos)];
        if (capAca || capArchivo) {
            const bloque = nodo('section', '', 'importar__plan');
            bloque.append(nodo('h3', 'Biblia'),
                nodo('p', `Capítulos leídos: acá ${capAca}, en el archivo ${capArchivo}, quedarán ${Respaldo.capitulosDe(calculo.final)}.`));
            cuerpo.append(bloque);
        }

        const reemplaza = pendiente.modo === 'reemplazar';
        if (reemplaza) {
            cuerpo.append(nodo('p', 'Reemplazar borra el progreso, las fechas, las notas y las preferencias de este dispositivo que no estén en el archivo. Podés exportar antes lo actual.', 'importar__alerta'));
        } else {
            cuerpo.append(nodo('p', 'Las preferencias y los borradores de este dispositivo se conservan.', 'dialogo__texto'));
        }
        if (!calculo.cambios.length) cuerpo.append(nodo('p', 'No hay nada nuevo para importar.', 'dialogo__texto'));
        if (pendiente.ignoradas) cuerpo.append(nodo('p', `Se ignoran ${pendiente.ignoradas} datos que esta versión no conoce.`, 'dialogo__texto'));

        exportarAntes.hidden = !(reemplaza || borradas);
        confirmar.hidden = false;
        confirmar.textContent = !reemplaza ? 'Importar' : pendiente.armado ? 'Sí, reemplazar todo' : 'Reemplazar…';
        confirmar.classList.toggle('boton--peligro', reemplaza);
        confirmar.classList.toggle('boton--principal', !reemplaza);

        if (foco) {
            const nuevo = cuerpo.querySelector(`input[name="${CSS.escape(foco[0])}"][value="${CSS.escape(foco[1])}"]`);
            if (nuevo) nuevo.focus();
        }
    }

    function avisar(texto) {
        if (texto) Mensajes.error(aviso, texto, { volverA: () => cancelar, alCerrar: () => avisar('') });
        else aviso.textContent = '';
        aviso.hidden = !texto;
    }

    function abrir() {
        avisar('');
        cancelar.textContent = 'Cancelar';
        abrirDialogo(dialogo, cancelar);
        focoTrasDialogo = btnConfig;
    }

    function mostrarResultado(texto) {
        pendiente = null;
        cuerpo.replaceChildren(nodo('p', texto, 'dialogo__texto'));
        confirmar.hidden = true;
        exportarAntes.hidden = true;
        cancelar.textContent = 'Cerrar';
        cancelar.focus();
    }

    async function leerArchivo(fichero) {
        Escuela.guardar();
        let resultado;
        if (fichero.size > Respaldo.TAMANO_MAXIMO) {
            resultado = { ok: false, error: 'El archivo es demasiado grande para ser un respaldo.' };
        } else {
            try {
                resultado = Respaldo.analizar(await fichero.text());
            } catch (error) {
                resultado = { ok: false, error: 'No se pudo leer el archivo.' };
            }
        }
        abrir();
        if (!resultado.ok) {
            mostrarResultado('No se importó nada.');
            avisar(resultado.error);
            return;
        }
        pendiente = { ...resultado, modo: 'combinar', agendas: {}, armado: false };
        dibujar();
    }

    // La app vuelve a leer todo lo guardado sin recargar la página.
    function refrescarApp() {
        Apariencia.reaplicar();
        cargarConfiguracionInicial();
        aplicarEscalaLector();
        reprogramacion = null;
        ocultarDeshacer();
        ocultarAvisoAlmacen();
        Mensajes.quitar(avisoAgendaInicio);
        Mensajes.quitar(avisoAgendaPlan);
        if (planActual) {
            leerAgendaPlan();
            calcularSemanaInicial();
            reiniciarFormularioInicial();
            refrescarPlan();
        } else if (pantallaActual === 'biblia' || pantallaActual === 'lectorBiblia') BibliaLector.refrescar();
        else if (pantallaActual === 'escuela' || pantallaActual === 'leccion') Escuela.refrescar();
        else if (pantallaActual === 'inicio') renderizarInicio();
        else if (pantallaActual === 'libros') renderizarLibros();
        else renderizarPlanes();
    }

    function importar() {
        if (!pendiente) return;
        const calculo = calcular();
        if (calculo.firma !== pendiente.firma) {
            pendiente.armado = false;
            dibujar();
            avisar('Los datos de este dispositivo cambiaron. Revisá el resumen y confirmá de nuevo.');
            return;
        }
        if (pendiente.modo === 'reemplazar' && !pendiente.armado) {
            pendiente.armado = true;
            dibujar();
            avisar('Confirmá el reemplazo. Esto no se puede deshacer.');
            return;
        }
        if (!Almacen.aplicarCambios(calculo.cambios, Respaldo.esValorValido)) {
            avisar(Almacen.ultimoError() === 'restauracion'
                ? 'No se pudo importar ni restaurar todo lo anterior. Revisá tus datos antes de seguir.'
                : `No se pudo importar y no se cambió nada. ${motivoDeFallo()}`.trim());
            return;
        }
        avisar('');
        refrescarApp();
        mostrarResultado('Listo: importaste el respaldo.');
    }

    btnExportar.addEventListener('click', () => exportar(estadoRespaldo));
    btnImportar.addEventListener('click', () => archivoRespaldo.click());
    archivoRespaldo.addEventListener('change', () => {
        const fichero = archivoRespaldo.files[0];
        archivoRespaldo.value = '';
        if (fichero) leerArchivo(fichero);
    });
    btnConfig.addEventListener('click', () => {
        estadoRespaldo.textContent = '';
        mostrarUltimo();
    });
    cuerpo.addEventListener('change', evento => {
        const { name, value } = evento.target;
        if (!pendiente || !name) return;
        if (name === 'modo') pendiente.modo = value;
        else pendiente.agendas[name.slice('agenda:'.length)] = value;
        pendiente.armado = false;
        avisar('');
        dibujar();
    });
    cancelar.addEventListener('click', () => dialogo.close());
    confirmar.addEventListener('click', importar);
    exportarAntes.addEventListener('click', async () => {
        const salida = nodo('p');
        await exportar(salida);
        avisar('');
        cuerpo.querySelector('.importar__exportado')?.remove();
        salida.className = 'dialogo__texto importar__exportado';
        cuerpo.append(salida);
    });
    dialogo.addEventListener('close', () => {
        pendiente = null;
        const destino = focoTrasDialogo;
        focoTrasDialogo = null;
        if (destino && destino.getClientRects().length > 0) destino.focus();
    });

    mostrarUltimo();
})();
