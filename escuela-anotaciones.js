// Escuela Sabática: notas por párrafo y subrayados. El formato guardado está en escuela-formato.js.
// Las posiciones de un subrayado se miden sobre el texto canónico del bloque (scripts/pdf-a-leccion.py,
// texto_del_bloque). En pantalla, cada "zona" (data-zona = posición inicial) repite un tramo de ese texto.
const Anotaciones = (function () {
    'use strict';

    const ANCHO = window.matchMedia('(min-width: 900px)');
    let api = null; // { lectura(), elementos(), cambiar(id, valor), guardar(), ajustar(area) }
    let tramos = []; // selección a la que apunta la barra
    let idsDeBarra = [];
    let espera = null;

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    function boton(clase, texto, alPulsar, etiqueta) {
        const nuevo = nodo('button', clase, texto);
        nuevo.type = 'button';
        if (etiqueta) nuevo.setAttribute('aria-label', etiqueta);
        nuevo.addEventListener('click', alPulsar);
        return nuevo;
    }

    const plano = segmentos => (segmentos || []).map(s => (typeof s === 'string' ? s : s.texto)).join('');

    function textoCanonico(bloque) {
        switch (bloque.t) {
            case 'lista': return bloque.items.map(plano).join('\n');
            case 'dialogar': return bloque.items.map(item => plano(item.x)).join('\n');
            case 'tabla': return (bloque.cabecera ? [bloque.cabecera, ...bloque.filas] : bloque.filas)
                .map(fila => fila.filter(Array.isArray).map(plano).join('\t')).join('\n');
            case 'diagrama': return bloque.descripcion;
            default: return plano(bloque.x);
        }
    }

    function marcarZonas(elemento, bloque) {
        let base = 0;
        const zona = parte => {
            parte.dataset.zona = base;
            base += parte.textContent.length + 1;
        };
        switch (bloque.t) {
            case 'lista': [...elemento.children].forEach(zona); break;
            case 'dialogar': elemento.querySelectorAll('ol > li > p').forEach(zona); break;
            case 'tabla': elemento.querySelectorAll('th, td').forEach(celda => { if (!celda.querySelector('.campo')) zona(celda); }); break;
            case 'estudio':
            case 'memorizar': zona(elemento.lastElementChild); break;
            case 'reflexion': zona(elemento.firstElementChild); break;
            case 'diagrama': break;
            // Con rótulo delante (material para maestros), la zona es solo el texto.
            default: zona(bloque.rotulo ? elemento.lastElementChild : elemento);
        }
    }

    // Envuelve un bloque con su botón de nota y el lugar de sus notas, sin tocar el texto.
    function envolver(elemento, bloque) {
        marcarZonas(elemento, bloque);
        const caja = nodo('div', 'esc-bloque');
        caja.dataset.ancla = bloque.id;
        caja.dataset.huella = bloque.huella;
        caja.canonico = textoCanonico(bloque);
        caja.append(elemento);
        const nota = boton('esc-bloque__nota', '✎', () => nuevaNota(caja), 'Agregá una nota a este párrafo');
        nota.title = 'Agregá una nota';
        caja.append(nota);
        if (caja.querySelector('[data-zona]')) {
            caja.append(boton('esc-bloque__todo', 'Subrayar párrafo', () => subrayar([{ caja, inicio: 0, fin: caja.canonico.length }])));
        }
        caja.append(nodo('div', 'esc-notas-bloque'));
        return caja;
    }

    const cajas = () => [...(api.lectura()?.querySelectorAll('.esc-bloque') || [])];
    const vivos = tipo => Object.entries(api.elementos()).filter(([id, e]) => id.startsWith(tipo) && (tipo === 'n:' ? e.texto : !e.borrado));
    const delBloque = (e, caja) => e.bloque === caja.dataset.ancla && e.huella === caja.dataset.huella;
    const calza = (e, caja) => delBloque(e, caja) && caja.canonico.slice(e.inicio, e.fin) === e.fragmento;
    const nuevoId = tipo => `${tipo}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

    /* ---------- notas ---------- */

    function areaDeNota(caja, id, texto) {
        const item = nodo('div', 'esc-nota');
        item.dataset.nota = id;
        const area = nodo('textarea', 'renglones');
        area.rows = 2;
        area.value = texto;
        area.setAttribute('aria-label', `Nota del párrafo: ${caja.canonico.slice(0, 40)}`);
        const datos = valor => ({ bloque: caja.dataset.ancla, huella: caja.dataset.huella, texto: valor });
        area.addEventListener('input', () => {
            api.ajustar(area);
            api.cambiar(id, datos(area.value));
            acomodar();
        });
        area.addEventListener('blur', () => {
            api.guardar();
            // Una nota vacía no queda en pantalla.
            if (!area.value) {
                item.remove();
                acomodar();
            }
        });
        const borrar = boton('boton-texto', 'Borrar nota', () => {
            const antes = area.value;
            if (antes) api.cambiar(id, datos(''), true);
            item.remove();
            acomodar();
            if (!antes) return;
            ofrecerDeshacer('Borraste la nota.', () => {
                api.cambiar(id, datos(antes), true);
                dibujar();
                api.lectura()?.querySelector(`[data-nota="${id}"] textarea`)?.focus();
            }, () => caja.querySelector('.esc-bloque__nota'));
        });
        item.append(area, borrar);
        return item;
    }

    function nuevaNota(caja) {
        const item = areaDeNota(caja, nuevoId('n:'), '');
        caja.querySelector('.esc-notas-bloque').append(item);
        const area = item.querySelector('textarea');
        api.ajustar(area);
        acomodar();
        area.focus();
    }

    function ofrecerDeshacer(texto, deshacer, volverA) {
        const lugar = document.getElementById('escuelaDeshacer');
        Mensajes.poner(lugar, {
            texto,
            acciones: [{ texto: 'Deshacer', alPulsar: () => {
                Mensajes.quitar(lugar);
                deshacer();
            } }],
            volverA
        });
        lugar.querySelector('button').focus({ preventScroll: true });
    }

    /* ---------- subrayados ---------- */

    function subrayar(lista) {
        lista.forEach(({ caja, inicio, fin }) => {
            // Los que se superponen o se tocan se unen en uno solo.
            const unidos = vivos('s:').filter(([, e]) => calza(e, caja) && e.inicio <= fin && e.fin >= inicio);
            const desde = Math.min(inicio, ...unidos.map(([, e]) => e.inicio));
            const hasta = Math.max(fin, ...unidos.map(([, e]) => e.fin));
            if (unidos.length === 1 && unidos[0][1].inicio === desde && unidos[0][1].fin === hasta) return;
            unidos.forEach(([id, e]) => api.cambiar(id, { ...e, borrado: true }));
            api.cambiar(nuevoId('s:'), {
                bloque: caja.dataset.ancla, huella: caja.dataset.huella,
                inicio: desde, fin: hasta, fragmento: caja.canonico.slice(desde, hasta)
            });
        });
        api.guardar();
        ocultarBarra();
        window.getSelection().removeAllRanges();
        dibujar();
    }

    function quitarSubrayados(ids) {
        const antes = ids.map(id => [id, api.elementos()[id]]).filter(([, e]) => e && !e.borrado);
        antes.forEach(([id, e]) => api.cambiar(id, { ...e, borrado: true }));
        api.guardar();
        ocultarBarra();
        window.getSelection().removeAllRanges();
        dibujar();
        if (!antes.length) return;
        ofrecerDeshacer('Quitaste el subrayado.', () => {
            antes.forEach(([id, e]) => api.cambiar(id, { ...e }));
            api.guardar();
            dibujar();
        }, () => document.getElementById('tituloEscuela'));
    }

    function pintarSubrayados(caja) {
        const rangos = [];
        vivos('s:').filter(([, e]) => calza(e, caja)).sort(([, a], [, b]) => a.inicio - b.inicio).forEach(([id, e]) => {
            const ultimo = rangos[rangos.length - 1];
            if (ultimo && e.inicio <= ultimo.fin) {
                ultimo.fin = Math.max(ultimo.fin, e.fin);
                ultimo.ids.push(id);
            } else {
                rangos.push({ inicio: e.inicio, fin: e.fin, ids: [id] });
            }
        });
        const firma = JSON.stringify(rangos);
        if (caja.dataset.firma === firma) return;
        caja.dataset.firma = firma;
        caja.querySelectorAll('mark.esc-sub').forEach(marca => marca.replaceWith(...marca.childNodes));
        const conFoco = new Set();
        caja.querySelectorAll('[data-zona]').forEach(zona => {
            zona.normalize();
            const recorrido = document.createTreeWalker(zona, NodeFilter.SHOW_TEXT);
            const textos = [];
            while (recorrido.nextNode()) textos.push(recorrido.currentNode);
            let posicion = Number(zona.dataset.zona);
            textos.forEach(texto => {
                const inicio = posicion;
                posicion += texto.length;
                // De atrás para adelante: partir no corre las posiciones que faltan.
                [...rangos].reverse().forEach(rango => {
                    const desde = Math.max(rango.inicio - inicio, 0);
                    const hasta = Math.min(rango.fin - inicio, texto.length);
                    if (hasta <= desde) return;
                    if (hasta < texto.length) texto.splitText(hasta);
                    const parte = desde ? texto.splitText(desde) : texto;
                    const marca = nodo('mark', 'esc-sub');
                    marca.dataset.ids = rango.ids.join(' ');
                    parte.replaceWith(marca);
                    marca.append(parte);
                });
            });
        });
        caja.querySelectorAll('mark.esc-sub').forEach(marca => {
            if (marca.closest('a') || conFoco.has(marca.dataset.ids)) return;
            conFoco.add(marca.dataset.ids);
            marca.tabIndex = 0;
            marca.setAttribute('aria-description', 'Subrayado. Enter para quitarlo.');
        });
    }

    /* ---------- dibujo ---------- */

    function dibujar() {
        if (!api.lectura()) return;
        const notas = vivos('n:');
        cajas().forEach(caja => {
            const lugar = caja.querySelector('.esc-notas-bloque');
            const propias = notas.filter(([, e]) => delBloque(e, caja)).sort(([a], [b]) => a.localeCompare(b));
            const ids = new Set(propias.map(([id]) => id));
            lugar.querySelectorAll('[data-nota]').forEach(item => {
                // Se conserva la que se está escribiendo aunque todavía esté vacía.
                if (!ids.has(item.dataset.nota) && !item.contains(document.activeElement)) item.remove();
            });
            propias.forEach(([id, e]) => {
                const item = lugar.querySelector(`[data-nota="${id}"]`);
                if (!item) {
                    lugar.append(areaDeNota(caja, id, e.texto));
                    return;
                }
                const area = item.querySelector('textarea');
                if (area !== document.activeElement && area.value !== e.texto) area.value = e.texto;
            });
            lugar.querySelectorAll('textarea').forEach(api.ajustar);
            pintarSubrayados(caja);
        });
        acomodar();
    }

    // En el margen, cada grupo de notas va a la altura de su párrafo, sin pisarse entre sí.
    function acomodar() {
        const lectura = api && api.lectura();
        if (!lectura) return;
        const delDia = lectura.parentElement.querySelector('.esc-margen');
        let piso = delDia ? delDia.getBoundingClientRect().bottom + 12 : 0;
        lectura.querySelectorAll('.esc-notas-bloque').forEach(lugar => {
            lugar.style.top = '';
            if (!ANCHO.matches || !lugar.firstElementChild) return;
            const caja = lugar.getBoundingClientRect();
            const corrido = Math.max(0, piso - caja.top);
            lugar.style.top = `${corrido}px`;
            piso = caja.bottom + corrido + 12;
        });
    }

    // Notas y subrayados de la lección que ya no coinciden con ningún bloque: { id, tipo, texto, bloque }.
    function sinUbicar(bloques) {
        const porId = new Map(bloques.map(b => [b.id, { dataset: { ancla: b.id, huella: b.huella }, canonico: textoCanonico(b) }]));
        return [
            ...vivos('n:').filter(([, e]) => !porId.has(e.bloque) || !delBloque(e, porId.get(e.bloque)))
                .map(([id, e]) => ({ id, tipo: 'Nota', texto: e.texto, bloque: e.bloque })),
            ...vivos('s:').filter(([, e]) => !porId.has(e.bloque) || !calza(e, porId.get(e.bloque)))
                .map(([id, e]) => ({ id, tipo: 'Subrayado', texto: e.fragmento, bloque: e.bloque }))
        ];
    }

    function borrar(id) {
        if (id.startsWith('s:')) {
            quitarSubrayados([id]);
            return;
        }
        const antes = api.elementos()[id];
        api.cambiar(id, { ...antes, texto: '' }, true);
        ofrecerDeshacer('Borraste la nota.', () => api.cambiar(id, { ...antes }, true), () => document.getElementById('tituloEscuela'));
    }

    /* ---------- barra de selección ---------- */

    // Un tramo por bloque, en posiciones del texto canónico. Vale en cualquier dirección de selección.
    function seleccion() {
        const actual = window.getSelection();
        const lectura = api && api.lectura();
        if (!lectura || !actual.rangeCount || actual.isCollapsed) return [];
        const rango = actual.getRangeAt(0);
        const porCaja = new Map();
        lectura.querySelectorAll('[data-zona]').forEach(zona => {
            if (!rango.intersectsNode(zona)) return;
            const toda = document.createRange();
            toda.selectNodeContents(zona);
            const parte = toda.cloneRange();
            if (rango.compareBoundaryPoints(Range.START_TO_START, toda) > 0) parte.setStart(rango.startContainer, rango.startOffset);
            if (rango.compareBoundaryPoints(Range.END_TO_END, toda) < 0) parte.setEnd(rango.endContainer, rango.endOffset);
            const largo = parte.toString().length;
            if (!largo) return;
            const previo = toda.cloneRange();
            previo.setEnd(parte.startContainer, parte.startOffset);
            const inicio = Number(zona.dataset.zona) + previo.toString().length;
            const caja = zona.closest('.esc-bloque');
            const tramo = porCaja.get(caja) || { caja, inicio, fin: inicio + largo };
            porCaja.set(caja, { caja, inicio: Math.min(tramo.inicio, inicio), fin: Math.max(tramo.fin, inicio + largo) });
        });
        return [...porCaja.values()].map(({ caja, inicio, fin }) => {
            while (inicio < fin && /\s/.test(caja.canonico[inicio])) inicio++;
            while (fin > inicio && /\s/.test(caja.canonico[fin - 1])) fin--;
            return { caja, inicio, fin };
        }).filter(t => t.fin > t.inicio);
    }

    const barra = () => document.getElementById('barraSeleccion');

    function ocultarBarra() {
        tramos = [];
        idsDeBarra = [];
        if (barra()) barra().hidden = true;
    }

    function mostrarBarra(nuevosTramos, ids) {
        tramos = nuevosTramos;
        idsDeBarra = ids;
        barra().querySelector('[data-accion="subrayar"]').hidden = !tramos.length;
        barra().querySelector('[data-accion="nota"]').hidden = !tramos.length;
        barra().querySelector('[data-accion="quitar"]').hidden = !ids.length;
        barra().hidden = false;
    }

    function alSeleccionar() {
        if (!api) return;
        const nuevos = seleccion();
        if (!nuevos.length) {
            // La barra abierta sobre un subrayado sigue hasta que se toque afuera.
            if (tramos.length) ocultarBarra();
            return;
        }
        const ids = vivos('s:').filter(([, e]) => nuevos.some(t => calza(e, t.caja) && e.inicio < t.fin && e.fin > t.inicio)).map(([id]) => id);
        mostrarBarra(nuevos, ids);
    }

    function crearBarra() {
        const caja = nodo('div', 'barra-seleccion');
        caja.id = 'barraSeleccion';
        caja.hidden = true;
        caja.setAttribute('role', 'toolbar');
        caja.setAttribute('aria-label', 'Texto seleccionado');
        const accion = (nombre, texto, alPulsar) => {
            const nuevo = boton('boton', texto, alPulsar);
            nuevo.dataset.accion = nombre;
            return nuevo;
        };
        caja.append(
            accion('subrayar', 'Subrayar', () => subrayar(tramos)),
            accion('nota', 'Nota', () => {
                const destino = tramos[0]?.caja;
                ocultarBarra();
                window.getSelection().removeAllRanges();
                if (destino) nuevaNota(destino);
            }),
            accion('quitar', 'Quitar subrayado', () => quitarSubrayados(idsDeBarra))
        );
        // Que tocar la barra no deshaga la selección.
        caja.addEventListener('pointerdown', evento => evento.preventDefault());
        return caja;
    }

    function preparar(enlaces) {
        api = enlaces;
        document.getElementById('pantallaEscuela').append(crearBarra());
        document.addEventListener('selectionchange', () => {
            clearTimeout(espera);
            espera = setTimeout(alSeleccionar, 150);
        });
        const ofrecerQuitar = evento => {
            const marca = evento.target.closest?.('mark.esc-sub');
            // Sobre un versículo manda el enlace: se abre su ventana.
            if (!marca || marca.closest('a') || !window.getSelection().isCollapsed) return false;
            mostrarBarra([], marca.dataset.ids.split(' '));
            return true;
        };
        document.addEventListener('click', evento => {
            if (evento.target.closest('#barraSeleccion')) return;
            if (!ofrecerQuitar(evento) && !tramos.length) ocultarBarra();
        });
        document.addEventListener('keydown', evento => {
            if (evento.key === 'Escape' && !barra().hidden) ocultarBarra();
            if (evento.key === 'Enter' && ofrecerQuitar(evento)) {
                evento.preventDefault();
                barra().querySelector('[data-accion="quitar"]').focus();
            }
        });
        ANCHO.addEventListener('change', acomodar);
    }

    return { preparar, envolver, dibujar, acomodar, ocultar: ocultarBarra, sinUbicar, borrar, textoCanonico };
})();
