// "Mis notas de la semana": todo lo escrito y subrayado en una lección, en el orden de la lección.
const MisNotas = (function () {
    'use strict';

    const AVISO = 'Puede incluir notas personales: cuidá con quién lo compartís.';

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    const plano = segmentos => (segmentos || []).map(s => (typeof s === 'string' ? s : s.texto)).join('');
    const corto = texto => (texto.length > 90 ? `${texto.slice(0, 89).trimEnd()}…` : texto);

    // Cada campo del día con la pregunta que responde, en orden.
    function preguntasDe(completo) {
        const lista = [];
        let pregunta = '';
        completo.bloques.forEach(b => {
            if (b.t === 'pregunta' || b.t === 'reflexion') {
                pregunta = plano(b.x);
            } else if (b.t === 'campo') {
                lista.push({ campo: b, pregunta: b.rotulo ? plano(b.rotulo) : pregunta || 'Respuesta' });
            } else if (b.t === 'dialogar') {
                b.items.forEach(item => lista.push({ campo: item.campo, pregunta: plano(item.x), bloque: b.id }));
            } else if (b.t === 'tabla') {
                b.filas.forEach(fila => fila.forEach((celda, i) => {
                    if (!Array.isArray(celda)) {
                        lista.push({ campo: celda, pregunta: `${plano(b.cabecera?.[i])} de ${plano(fila[0])}`, bloque: b.id });
                    }
                }));
            }
        });
        return lista;
    }

    // [{ titulo, dia, items: [{ rotulo, cita, texto, destino }] }], solo los días con algo.
    // "destino" es el selector del lugar dentro del día.
    // "maestros": null si el ajuste está apagado; si no, { material } (null si no está el archivo).
    function reunir(leccion, completa, elementos, nombreDeDia, maestros) {
        const vivos = Object.entries(elementos);
        const secciones = leccion.dias.map(dia => ({
            id: dia.id, seccion: dia.id, dia, titulo: `${nombreDeDia(dia)} · ${dia.titulo}`,
            completo: completa?.dias.find(d => d.id === dia.id), campos: dia.campos, rotuloNota: 'Nota del día'
        }));
        if (maestros) {
            secciones.push({
                id: 'maestros', seccion: 'mae', titulo: 'Maestros',
                completo: maestros.material, campos: [], rotuloNota: 'Nota de maestros'
            });
        }
        return secciones.map(({ id: destinoDeDia, seccion, titulo, completo, campos, rotuloNota }) => {
            const items = [];
            const respuesta = (campo, rotulo) => {
                const id = EscuelaFormato.claveRespuesta(campo);
                const texto = elementos[id]?.texto;
                if (texto) items.push({ rotulo, texto, destino: `[data-elemento="${id}"]` });
            };
            const anotaciones = bloque => {
                const destino = `[data-ancla="${bloque.id}"]`;
                const canonico = Anotaciones.textoCanonico(bloque);
                const delBloque = e => e.bloque === bloque.id && e.huella === bloque.huella;
                vivos.filter(([id, e]) => id.startsWith('n:') && e.texto && delBloque(e)).sort(([a], [b]) => a.localeCompare(b))
                    .forEach(([, e]) => items.push({ rotulo: 'Nota', cita: corto(canonico), texto: e.texto, destino }));
                vivos.filter(([id, e]) => id.startsWith('s:') && !e.borrado && delBloque(e) && canonico.slice(e.inicio, e.fin) === e.fragmento)
                    .sort(([, a], [, b]) => a.inicio - b.inicio)
                    .forEach(([, e]) => items.push({ rotulo: 'Subrayado', cita: e.fragmento, destino }));
            };
            if (completo) {
                const preguntas = preguntasDe(completo);
                completo.bloques.forEach(b => {
                    if (b.t === 'parte' || b.t === 'subtitulo') return;
                    if (b.t === 'campo') {
                        const p = preguntas.find(x => x.campo === b);
                        respuesta(b, p.pregunta);
                        return;
                    }
                    preguntas.filter(p => p.bloque === b.id).forEach(p => respuesta(p.campo, p.pregunta));
                    anotaciones(b);
                });
            } else if (seccion === 'mae') {
                // Sin el archivo de maestros igual se muestra lo guardado.
                vivos.sort(([a], [b]) => a.localeCompare(b)).forEach(([id, e]) => {
                    if (id.startsWith('r:') && id.includes('-mae-') && e.texto) items.push({ rotulo: 'Respuesta', texto: e.texto, destino: '.esc-titulo' });
                    else if (/-mae-/.test(e.bloque) && id.startsWith('n:') && e.texto) items.push({ rotulo: 'Nota', texto: e.texto, destino: '.esc-titulo' });
                    else if (/-mae-/.test(e.bloque) && id.startsWith('s:') && !e.borrado) items.push({ rotulo: 'Subrayado', cita: e.fragmento, destino: '.esc-titulo' });
                });
            } else {
                campos.forEach((campo, i) => respuesta(campo, `Pregunta ${i + 1}`));
            }
            const delDia = elementos[`dia:${seccion}`]?.texto;
            if (delDia) items.push({ rotulo: rotuloNota, texto: delDia, destino: '.esc-margen textarea' });
            return { dia: destinoDeDia, titulo, items };
        }).filter(grupo => grupo.items.length);
    }

    function comoTexto(titulo, grupos) {
        const bloques = grupos.map(grupo => [grupo.titulo.toUpperCase(), ...grupo.items.map(item => [
            item.rotulo,
            item.cita ? `“${item.cita}”` : '',
            item.texto || ''
        ].filter(Boolean).join('\n'))].join('\n\n'));
        return `${[titulo, ...bloques].join('\n\n\n')}\n`;
    }

    async function copiar(texto) {
        try {
            await navigator.clipboard.writeText(texto);
            return true;
        } catch {
            const area = nodo('textarea');
            area.value = texto;
            document.body.append(area);
            area.select();
            const hecho = document.execCommand('copy');
            area.remove();
            return hecho;
        }
    }

    // alIr(dia, destino) lleva al lugar; hashDe(dia) es la dirección del enlace.
    function dibujar({ titulo, grupos, hashDe, alIr }) {
        const caja = nodo('article', 'esc-misnotas');
        const h1 = nodo('h1', '', 'Mis notas de la semana');
        h1.id = 'tituloEscuela';
        h1.tabIndex = -1;
        caja.append(h1, nodo('p', 'esc-fecha', titulo), nodo('p', 'esc-aviso', AVISO));

        if (!grupos.length) {
            caja.append(nodo('p', '', 'Todavía no escribiste ni subrayaste nada en esta lección.'));
            return caja;
        }

        const estado = nodo('p', 'esc-aviso');
        estado.setAttribute('role', 'status');
        const acciones = nodo('div', 'esc-pasos esc-misnotas__acciones');
        const accion = (texto, alPulsar) => {
            const boton = nodo('button', 'boton', texto);
            boton.type = 'button';
            boton.addEventListener('click', alPulsar);
            acciones.append(boton);
        };
        accion('Copiar como texto', async () => {
            estado.textContent = await copiar(comoTexto(titulo, grupos)) ? 'Copiado.' : 'No se pudo copiar. Seleccioná el texto y copialo.';
        });
        accion('Imprimir', () => window.print());
        caja.append(acciones, estado);

        grupos.forEach(grupo => {
            const seccion = nodo('section', 'esc-misnotas__dia');
            seccion.append(nodo('h2', '', grupo.titulo));
            grupo.items.forEach(item => {
                const bloque = nodo('div', 'esc-misnotas__item');
                bloque.append(nodo('p', 'etiqueta', item.rotulo));
                if (item.cita) bloque.append(nodo('blockquote', item.rotulo === 'Subrayado' ? 'esc-misnotas__sub' : '', item.cita));
                if (item.texto) bloque.append(nodo('p', 'esc-suelta__texto', item.texto));
                const ver = nodo('a', 'esc-ver', 'Ver en la lección');
                ver.href = hashDe(grupo.dia);
                ver.addEventListener('click', evento => {
                    evento.preventDefault();
                    alIr(grupo.dia, item.destino);
                });
                bloque.append(ver);
                seccion.append(bloque);
            });
            caja.append(seccion);
        });
        return caja;
    }

    return { reunir, dibujar, comoTexto };
})();
