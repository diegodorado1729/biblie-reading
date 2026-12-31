// Diálogo "Mi material". Nombres y mensajes se escriben siempre con textContent.
(function () {
    'use strict';

    const dialogo = document.getElementById('dialogoMaterial');
    const lista = document.getElementById('listaMaterial');
    const resultado = document.getElementById('resultadoMaterial');
    const archivo = document.getElementById('archivoMaterial');
    const btnCargar = document.getElementById('cargarMaterial');

    let porQuitar = null;
    let origen = null;

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    function boton(clase, texto, etiqueta, alPulsar) {
        const nuevo = nodo('button', clase, texto);
        nuevo.type = 'button';
        nuevo.setAttribute('aria-label', etiqueta);
        nuevo.addEventListener('click', alPulsar);
        return nuevo;
    }

    const tamano = bytes => (bytes < 1024 * 1024
        ? `${Math.max(1, Math.round(bytes / 1024))} KB`
        : `${(bytes / 1024 / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`);

    function descripcion(registro) {
        const [tipo, id, leccion] = registro.id.split(':');
        if (tipo === 'maestros') return `Material para maestros: lección ${leccion} (${id})`;
        if (tipo === 'libro') return PLANES_ENCUENTRO.find(plan => plan.id === id)?.titulo || id;
        return `Lección de Escuela Sabática ${id}`;
    }

    // Una línea del resultado. Las que informan un error llevan la ×.
    function linea(texto, esError) {
        const nueva = nodo('span', `material__linea${esError ? ' con-error' : ''}`, esError ? '' : texto);
        if (esError) Mensajes.error(nueva, texto, { volverA: () => btnCargar, alCerrar: () => nueva.remove() });
        return nueva;
    }

    function dibujar() {
        const registros = Material.lista();
        lista.replaceChildren(...registros.map(registro => {
            const item = nodo('li', 'material__item');
            const textos = nodo('div', 'material__textos');
            textos.append(nodo('strong', '', descripcion(registro)),
                nodo('span', 'menu-nota', `${registro.nombre} · ${tamano(registro.tamano)}`));
            const acciones = nodo('div', 'material__acciones');
            if (porQuitar === registro.id) {
                acciones.append(
                    nodo('span', 'menu-nota', '¿Quitarlo? Tus respuestas, notas y progreso no se borran.'),
                    boton('boton boton--peligro', 'Sí, quitar', `Sí, quitar ${descripcion(registro)}`, async () => {
                        porQuitar = null;
                        const quitado = await Material.quitar(registro.id);
                        resultado.replaceChildren(quitado ? linea('Quitaste el archivo.') : linea('No se pudo quitar el archivo.', true));
                        dibujar();
                        btnCargar.focus();
                    }),
                    boton('boton', 'No', `No quitar ${descripcion(registro)}`, () => {
                        porQuitar = null;
                        dibujar();
                    })
                );
            } else {
                acciones.append(boton('boton-texto', 'Quitar', `Quitar ${descripcion(registro)}`, () => {
                    porQuitar = registro.id;
                    dibujar();
                    lista.querySelector('.boton--peligro').focus();
                }));
            }
            item.append(textos, acciones);
            return item;
        }));
        if (!registros.length) {
            lista.append(nodo('li', 'menu-nota', Material.disponible()
                ? 'Todavía no cargaste ningún archivo.'
                : 'Este navegador no deja guardar archivos. El resto de la app funciona igual.'));
        }
    }

    function abrir() {
        if (dialogo.open) return;
        porQuitar = null;
        resultado.textContent = '';
        dibujar();
        abrirDialogo(dialogo, btnCargar);
        focoTrasDialogo = null;
    }

    async function cargarArchivos(ficheros) {
        abrir();
        resultado.textContent = 'Revisando…';
        const lineas = [];
        // De a uno: un archivo inválido no afecta a los demás.
        for (const fichero of ficheros) {
            const r = await Material.cargar(fichero);
            lineas.push(r.ok ? linea(`${r.nombre}: cargado.`) : linea(`${r.nombre}: no se cargó. ${r.mensaje}`, true));
        }
        resultado.replaceChildren(...lineas);
        dibujar();
    }

    // Los botones "Cargar mi archivo" abren directamente el selector del sistema.
    document.addEventListener('click', evento => {
        const pedido = evento.target.closest('[data-cargar-material]');
        if (!pedido) return;
        origen = pedido;
        archivo.click();
    });
    document.getElementById('btnMaterial').addEventListener('click', () => {
        origen = btnConfig;
        abrir();
    });
    btnCargar.addEventListener('click', () => archivo.click());
    archivo.addEventListener('change', () => {
        const ficheros = [...archivo.files];
        archivo.value = '';
        if (ficheros.length) cargarArchivos(ficheros);
    });
    document.getElementById('cerrarMaterial').addEventListener('click', () => dialogo.close());
    dialogo.addEventListener('close', () => {
        if (origen && origen.isConnected && origen.getClientRects().length > 0) origen.focus();
        origen = null;
    });
    Material.alCambiar(() => {
        if (dialogo.open) dibujar();
    });
})();
