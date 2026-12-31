// "Para hoy" en el inicio: una fila por cada lectura iniciada.
// Cada fuente devuelve filas; para sumar otra (la Biblia), se agrega a FUENTES:
//   { id, nombre, destino, detalle: [[clase, texto]], meta: [[clase, texto]], grupo: 'pendiente' | 'libre' | 'hecho',
//     casilla: { marcada, etiqueta, marcar(hecho) } | null, atrasadas, planId }
// Usa funciones de app.js, que se llaman recién al dibujar. Todo se escribe con textContent.
const ParaHoy = (function () {
    'use strict';

    const CLAVE_OCULTOS = 'ocultosInicio';

    function nodo(etiqueta, clase = '', texto = '') {
        const nuevo = document.createElement(etiqueta);
        if (clase) nuevo.className = clase;
        if (texto) nuevo.textContent = texto;
        return nuevo;
    }

    function boton(clase, texto) {
        const nuevo = nodo('button', clase, texto);
        nuevo.type = 'button';
        return nuevo;
    }

    /* ---------- fuentes ---------- */

    const planesIniciados = () => PLANES_ENCUENTRO.filter(planDisponible)
        .filter(plan => hechosDelPlan(plan) > 0 || agendaDe(plan));

    // El último día marcado como leído hoy, si sigue marcado.
    function marcadoHoy(planId, datos, progreso, hoy) {
        const cambios = Almacen.leerCambios(planId);
        return datos.filter(l => progreso[l.dia] === true)
            .map(l => ({ lectura: l, ts: cambios[l.dia]?.hecho ? cambios[l.dia].ts : 0 }))
            .filter(({ ts }) => ts && Agenda.hoyLocal(new Date(ts)) === hoy)
            .sort((a, b) => b.ts - a.ts)[0]?.lectura || null;
    }

    function filaDePlan(plan, hoy) {
        const datos = window.PLANES_DATOS[plan.id];
        const progreso = Almacen.leerProgreso(plan.id);
        const agenda = agendaDe(plan);
        const resumen = resumenDe(plan, agenda);
        const fechaDe = lectura => (agenda ? agenda.fechas[String(lectura.dia)] : null);
        const pendientes = datos.filter(l => progreso[l.dia] !== true);

        // Con fechas, se debe lo que ya venció; sin fechas, una lectura por día.
        let lectura = null;
        let grupo = 'pendiente';
        if (agenda) lectura = pendientes.find(l => fechaDe(l) <= hoy) || null;
        if (!lectura && pendientes.length) {
            const hecha = (agenda && datos.find(l => fechaDe(l) === hoy && progreso[l.dia] === true)) || marcadoHoy(plan.id, datos, progreso, hoy);
            if (hecha) {
                lectura = hecha;
                grupo = 'hecho';
            } else {
                lectura = pendientes[0] || null;
                grupo = agenda ? 'hecho' : 'pendiente';
            }
        }

        if (!pendientes.length) grupo = 'hecho';
        const fila = {
            id: `plan:${plan.id}`,
            planId: plan.id,
            nombre: plan.titulo,
            destino: `#plan/${encodeURIComponent(plan.id)}`,
            grupo,
            atrasadas: resumen.atrasadas,
            casilla: null,
            detalle: [],
            meta: [['progreso-franja num', `${datos.length - pendientes.length} / ${datos.length}`]]
        };
        if (!['terminado', 'atrasado'].includes(resumen.estado)) fila.meta.push([`estado-agenda estado-agenda--${resumen.estado}`, textoEstado(resumen)]);
        if (!lectura) {
            fila.detalle.push(['detalle-titulo', plan.parcial ? `Completaste las lecturas disponibles (hasta el día ${ultimoDiaDe(datos)})` : 'Completaste el plan']);
            fila.meta.push(['estado-franja-plan', plan.parcial ? `Completado hasta el día ${ultimoDiaDe(datos)}` : 'Completado']);
            return fila;
        }

        const hecha = progreso[lectura.dia] === true;
        const fecha = fechaDe(lectura);
        if (lectura.espirituprofecia) fila.destino += `/leer/${lectura.dia}`;
        if (fecha) {
            fila.detalle.push(['detalle-dia num', fechaCorta(fecha)], ['detalle-n num', `Día ${lectura.dia}${marcaDeFecha(fecha, hecha)}`]);
        } else {
            fila.detalle.push(['detalle-dia num', `Día ${lectura.dia}`]);
        }
        if (lectura.titulo) fila.detalle.push(['detalle-titulo', lectura.titulo]);
        if (pendientes.length) {
            fila.detalle.push(['detalle-faltan', `${textoFaltan(pendientes.length)}${agenda ? ` · Fin: ${fechaCorta(resumen.fin)}` : '. Elegí una fecha de inicio para ver cuándo terminás.'}`]);
        }
        fila.casilla = {
            marcada: hecha,
            etiqueta: `Marcá como leída: ${plan.titulo}, día ${lectura.dia}`,
            marcar: hecho => Almacen.marcarDia(plan.id, lectura.dia, hecho)
        };
        return fila;
    }

    function filaDeEscuela(hoy) {
        const e = Escuela.paraHoy(hoy);
        if (!e) return [];
        const detalle = [
            ['detalle-dia', e.fecha],
            ['detalle-n', `Lección ${e.n}: ${e.leccion}`],
            ['detalle-titulo', e.titulo]
        ];
        if (e.clase) detalle.push(['detalle-faltan', 'Hoy se estudia en clase.']);
        return [{
            id: 'escuela',
            nombre: 'Escuela Sabática',
            destino: e.destino,
            grupo: e.marcada ? 'hecho' : 'pendiente',
            atrasadas: 0,
            detalle,
            meta: [['progreso-franja num', `${e.hechos} / 7`], ['estado-franja-plan', 'días estudiados']],
            casilla: {
                marcada: e.marcada,
                etiqueta: `Día estudiado: Escuela Sabática, ${e.fecha}`,
                marcar: hecho => Escuela.marcarEstudiado(e.trimestre, e.n, e.dia, hecho)
            }
        }];
    }

    const filasDeLibros = () => planesConLibro().flatMap(plan => {
        const lugar = Almacen.leerLugarLibro(plan.id);
        return lugar ? [{
            id: `libro:${plan.id}`,
            nombre: plan.titulo,
            destino: `#libros/${encodeURIComponent(plan.id)}`,
            grupo: 'libre',
            atrasadas: 0,
            casilla: null,
            detalle: [['detalle-titulo', lugar.capitulo ? `Seguí en: ${lugar.capitulo}` : 'Seguí leyendo']],
            meta: [['estado-franja-plan', 'Lectura libre']]
        }] : [];
    });

    function filaDeBiblia() {
        const lugar = BibliaLector.paraHoy();
        if (!lugar) return [];
        const meta = [['estado-franja-plan', 'Lectura libre']];
        if (lugar.leidos) meta.push(['progreso-franja num', `${lugar.leidos} ${lugar.leidos === 1 ? 'capítulo leído' : 'capítulos leídos'}`]);
        return [{
            id: 'biblia',
            nombre: 'Biblia',
            destino: lugar.destino,
            grupo: 'libre',
            atrasadas: 0,
            casilla: null,
            detalle: [['detalle-titulo', lugar.texto]],
            meta
        }];
    }

    const FUENTES = [
        hoy => planesIniciados().map(plan => filaDePlan(plan, hoy)),
        filaDeEscuela,
        filaDeBiblia,
        filasDeLibros
    ];

    /* ---------- ocultas ---------- */

    function ocultos() {
        try {
            const valor = JSON.parse(Almacen.leerPreferencia(CLAVE_OCULTOS));
            return Array.isArray(valor) ? valor : [];
        } catch {
            return [];
        }
    }

    function ocultar(id, oculto) {
        const lista = ocultos().filter(otro => otro !== id);
        if (oculto) lista.push(id);
        if (Almacen.guardarPreferencia(CLAVE_OCULTOS, JSON.stringify(lista))) return true;
        avisarFalloDeGuardado('el cambio');
        return false;
    }

    function nombreDe(id) {
        if (id === 'escuela') return 'Escuela Sabática';
        if (id === 'biblia') return 'Biblia';
        const [tipo, planId] = id.split(':');
        const titulo = PLANES_ENCUENTRO.find(plan => plan.id === planId)?.titulo || planId;
        return tipo === 'libro' ? `${titulo} (libro)` : titulo;
    }

    /* ---------- dibujo ---------- */

    function franja(fila) {
        const item = nodo('li', `hoy__fila${fila.grupo === 'hecho' ? ' es-hecho' : ''}`);
        item.dataset.fila = fila.id;

        const lectura = boton('franja-plan', '');
        lectura.dataset.ir = fila.destino;
        lectura.dataset.foco = `ir:${fila.id}`;
        if (fila.planId) lectura.dataset.continuar = fila.planId;
        const textos = nodo('span', 'texto-franja-plan');
        const detalle = nodo('span', 'detalle-franja-plan');
        fila.detalle.forEach(([clase, texto]) => detalle.append(nodo('span', clase, texto)));
        const nombre = nodo('span', 'nombre-franja-plan', fila.nombre);
        nombre.id = `hoy-${fila.id.replace(':', '-')}`;
        textos.append(nombre, detalle);
        const meta = nodo('span', 'meta-franja-plan');
        fila.meta.forEach(([clase, texto]) => meta.append(nodo('span', clase, texto)));
        lectura.append(textos, meta);

        if (fila.casilla) {
            const etiqueta = nodo('label', 'hoy__casilla');
            const marco = nodo('span', 'casilla');
            const casilla = nodo('input');
            casilla.type = 'checkbox';
            casilla.checked = fila.casilla.marcada;
            casilla.dataset.marcar = fila.id;
            casilla.dataset.foco = `casilla:${fila.id}`;
            casilla.setAttribute('aria-label', fila.casilla.etiqueta);
            const tilde = nodo('span', 'casilla__tilde');
            tilde.setAttribute('aria-hidden', 'true');
            marco.append(casilla, tilde);
            etiqueta.append(marco);
            casilla.addEventListener('change', () => marcar(fila, casilla));
            item.append(etiqueta);
        }
        const esconder = boton('hoy__ocultar', '');
        esconder.dataset.ocultar = fila.id;
        esconder.dataset.foco = `ocultar:${fila.id}`;
        esconder.setAttribute('aria-label', `Ocultá ${nombreDe(fila.id)} del inicio`);
        item.append(lectura, esconder);

        if (fila.atrasadas > 0) {
            const pie = nodo('div', 'hoy__pie');
            const aviso = nodo('div', 'aviso-atraso');
            const reprogramar = boton('boton', 'Reprogramar desde hoy');
            reprogramar.dataset.reprogramar = fila.planId;
            reprogramar.dataset.foco = `reprogramar:${fila.planId}`;
            reprogramar.setAttribute('aria-describedby', nombre.id);
            aviso.append(nodo('p', '', textoAtraso(fila.atrasadas)), reprogramar);
            pie.append(aviso);
            item.append(pie);
        }
        return item;
    }

    function invitacion() {
        const item = nodo('li', 'hoy__fila hoy__invitacion');
        const elegir = boton('franja-plan', '');
        elegir.dataset.ir = '#encuentro';
        elegir.dataset.foco = 'ir:invitacion';
        const textos = nodo('span', 'texto-franja-plan');
        textos.append(
            nodo('span', 'nombre-franja-plan', 'Elegí un plan de lectura'),
            nodo('span', 'detalle-franja-plan', 'Cuando empieces, tu lectura de cada día aparece acá.')
        );
        elegir.append(textos);
        item.append(elegir);
        return item;
    }

    function dibujar(hoy) {
        const seccion = document.getElementById('paraHoy');
        const escondidas = ocultos();
        const orden = { pendiente: 0, libre: 1, hecho: 2 };
        const filas = FUENTES.flatMap(fuente => fuente(hoy))
            .filter(fila => !escondidas.includes(fila.id))
            .sort((a, b) => orden[a.grupo] - orden[b.grupo]);
        const items = filas.map(franja);
        if (!planesIniciados().length) items.push(invitacion());

        const marcables = filas.filter(fila => fila.casilla);
        const listo = document.getElementById('hoyListo');
        listo.hidden = !marcables.length || marcables.some(fila => fila.grupo === 'pendiente');
        document.getElementById('listaHoy').replaceChildren(...items);
        seccion.hidden = !items.length;
    }

    /* ---------- acciones ---------- */

    function retirarDeshacer() {
        Mensajes.quitar(document.getElementById('deshacerHoy'));
    }

    const enLista = foco => document.querySelector(`#paraHoy [data-foco="${CSS.escape(foco)}"]`);

    // Si el mensaje se va con el foco adentro: la fila tocada o, si ya no está, la que quedó en su lugar.
    function ofrecerDeshacer(texto, revertir, foco, posicion = 0) {
        const vecina = () => {
            const filas = document.getElementById('listaHoy').children;
            return filas[Math.min(posicion, filas.length - 1)]?.querySelector('input, button');
        };
        Mensajes.poner(document.getElementById('deshacerHoy'), {
            texto,
            acciones: [{ texto: 'Deshacer', alPulsar: () => {
                retirarDeshacer();
                if (!revertir()) return;
                renderizarInicio();
                enLista(foco)?.focus();
            } }],
            volverA: () => enLista(foco) || vecina() || document.getElementById('tituloInicio')
        });
    }

    function marcar(fila, casilla) {
        const hecho = casilla.checked;
        if (!fila.casilla.marcar(hecho)) {
            casilla.checked = !hecho;
            avisarFalloDeGuardado('tu progreso');
            return;
        }
        ocultarAvisoAlmacen();
        renderizarInicio();
        ofrecerDeshacer(`${fila.nombre}: ${hecho ? 'marcada como leída' : 'quedó sin marcar'}.`, () => fila.casilla.marcar(!hecho), `casilla:${fila.id}`);
    }

    function dibujarOcultos() {
        const escondidas = ocultos();
        document.getElementById('menuOcultos').hidden = !escondidas.length;
        document.getElementById('listaOcultos').replaceChildren(...escondidas.map(id => {
            const mostrar = boton('boton', `Mostrar ${nombreDe(id)}`);
            mostrar.addEventListener('click', () => {
                if (!ocultar(id, false)) return;
                dibujarOcultos();
                if (pantallaActual === 'inicio') renderizarInicio();
                document.getElementById('btnConfig').focus();
            });
            return mostrar;
        }));
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('listaHoy').addEventListener('click', evento => {
            const esconder = evento.target.closest('button[data-ocultar]');
            if (esconder) {
                const id = esconder.dataset.ocultar;
                const posicion = [...evento.currentTarget.children].indexOf(esconder.closest('li'));
                if (!ocultar(id, true)) return;
                renderizarInicio();
                ofrecerDeshacer(`Ocultaste ${nombreDe(id)}. Podés recuperarla en Ajustes.`, () => ocultar(id, false), `ocultar:${id}`, posicion);
                document.querySelector('#deshacerHoy button').focus();
                return;
            }
            const ir = evento.target.closest('button[data-ir]');
            if (ir) navegarA(ir.dataset.ir);
        });
        document.getElementById('btnConfig').addEventListener('click', dibujarOcultos);
    });

    return { dibujar, retirarDeshacer };
})();
