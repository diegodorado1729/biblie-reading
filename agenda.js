const Agenda = (function () {
    'use strict';

    const RITMOS = ['diario', 'habiles'];
    const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;
    const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

    function esBisiesto(anio) {
        return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
    }

    function diasDelMes(anio, mes) {
        if (mes === 2) return esBisiesto(anio) ? 29 : 28;
        return [4, 6, 9, 11].includes(mes) ? 30 : 31;
    }

    function partes(iso) {
        const coincidencia = typeof iso === 'string' ? FORMATO.exec(iso) : null;
        if (!coincidencia) return null;
        const anio = Number(coincidencia[1]);
        const mes = Number(coincidencia[2]);
        const dia = Number(coincidencia[3]);
        if (anio < 1000 || mes < 1 || mes > 12 || dia < 1 || dia > diasDelMes(anio, mes)) return null;
        return { anio, mes, dia };
    }

    const esFecha = iso => partes(iso) !== null;

    function aISO(anio, mes, dia) {
        return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }

    // Días transcurridos desde 1970-01-01 en el calendario civil (sin husos ni horas).
    function aNumero(iso) {
        const { anio, mes, dia } = partes(iso);
        const y = mes <= 2 ? anio - 1 : anio;
        const era = Math.floor(y / 400);
        const anioDeEra = y - era * 400;
        const diaDelAnio = Math.floor((153 * (mes + (mes > 2 ? -3 : 9)) + 2) / 5) + dia - 1;
        const diaDeEra = anioDeEra * 365 + Math.floor(anioDeEra / 4) - Math.floor(anioDeEra / 100) + diaDelAnio;
        return era * 146097 + diaDeEra - 719468;
    }

    function deNumero(numero) {
        const z = numero + 719468;
        const era = Math.floor(z / 146097);
        const diaDeEra = z - era * 146097;
        const anioDeEra = Math.floor((diaDeEra - Math.floor(diaDeEra / 1460) + Math.floor(diaDeEra / 36524) - Math.floor(diaDeEra / 146096)) / 365);
        const diaDelAnio = diaDeEra - (365 * anioDeEra + Math.floor(anioDeEra / 4) - Math.floor(anioDeEra / 100));
        const mp = Math.floor((5 * diaDelAnio + 2) / 153);
        const dia = diaDelAnio - Math.floor((153 * mp + 2) / 5) + 1;
        const mes = mp < 10 ? mp + 3 : mp - 9;
        const anio = anioDeEra + era * 400 + (mes <= 2 ? 1 : 0);
        return aISO(anio, mes, dia);
    }

    const sumarDias = (iso, cantidad) => deNumero(aNumero(iso) + cantidad);
    const diferenciaEnDias = (desde, hasta) => aNumero(hasta) - aNumero(desde);
    const diaDeLaSemana = iso => (((aNumero(iso) % 7) + 7) + 4) % 7;
    const esHabil = iso => { const dia = diaDeLaSemana(iso); return dia >= 1 && dia <= 5; };

    // Día de calendario local de un instante: usa los campos locales, nunca UTC.
    function hoyLocal(instante = new Date()) {
        return aISO(instante.getFullYear(), instante.getMonth() + 1, instante.getDate());
    }

    function primerDia(inicio, ritmo) {
        if (ritmo !== 'habiles') return inicio;
        let fecha = inicio;
        while (!esHabil(fecha)) fecha = sumarDias(fecha, 1);
        return fecha;
    }

    function siguiente(fecha, ritmo) {
        return primerDia(sumarDias(fecha, 1), ritmo);
    }

    function asignar(dias, desde, ritmo) {
        const fechas = {};
        let fecha = null;
        dias.forEach(dia => {
            fecha = fecha === null ? primerDia(desde, ritmo) : siguiente(fecha, ritmo);
            fechas[String(dia)] = fecha;
        });
        return fechas;
    }

    function crear(dias, inicio, ritmo) {
        return { v: 1, inicio, ritmo, fechas: asignar(dias, inicio, ritmo) };
    }

    function esValida(agenda) {
        if (!esObjeto(agenda) || agenda.v !== 1) return false;
        if (!esFecha(agenda.inicio) || !RITMOS.includes(agenda.ritmo) || !esObjeto(agenda.fechas)) return false;
        return Object.entries(agenda.fechas).every(([dia, fecha]) => /^\d+$/.test(dia) && esFecha(fecha));
    }

    // Completa los días del plan que la agenda no tiene, a continuación del anterior.
    function completar(agenda, dias) {
        const fechas = { ...agenda.fechas };
        let previa = null;
        dias.forEach(dia => {
            const clave = String(dia);
            if (!fechas[clave]) fechas[clave] = previa === null ? primerDia(agenda.inicio, agenda.ritmo) : siguiente(previa, agenda.ritmo);
            previa = fechas[clave];
        });
        return { ...agenda, fechas };
    }

    // Asigna fechas nuevas solo a los días pendientes, en orden y desde hoy. Los leídos conservan la suya.
    function reprogramar(agenda, dias, progreso, hoy) {
        const fechas = { ...agenda.fechas };
        let previa = null;
        dias.forEach(dia => {
            if (progreso[dia] === true) return;
            previa = previa === null ? primerDia(hoy, agenda.ritmo) : siguiente(previa, agenda.ritmo);
            fechas[String(dia)] = previa;
        });
        return { ...agenda, fechas };
    }

    function fechaFin(agenda, dias) {
        return dias.reduce((mayor, dia) => {
            const fecha = agenda.fechas[String(dia)];
            return fecha && (mayor === null || fecha > mayor) ? fecha : mayor;
        }, null);
    }

    function resumen(agenda, dias, progreso, hoy) {
        const hechos = dias.filter(dia => progreso[dia] === true).length;
        const base = { total: dias.length, hechos, faltan: dias.length - hechos, atrasadas: 0, adelantadas: 0, fin: null, empiezaEn: 0, hoySinLectura: false, estado: 'sinfecha' };
        if (!agenda) return base;

        const fechas = agenda.fechas;
        const pendientes = dias.filter(dia => progreso[dia] !== true);
        base.atrasadas = pendientes.filter(dia => fechas[String(dia)] < hoy).length;
        base.adelantadas = dias.filter(dia => progreso[dia] === true && fechas[String(dia)] > hoy).length;
        base.fin = fechaFin(agenda, dias);
        const hoyPendiente = pendientes.some(dia => fechas[String(dia)] === hoy);
        base.hoySinLectura = agenda.ritmo === 'habiles' && !dias.some(dia => fechas[String(dia)] === hoy);
        const primera = dias.length ? fechas[String(dias[0])] : null;

        if (base.faltan === 0) base.estado = 'terminado';
        else if (hechos === 0 && primera && primera > hoy) {
            base.estado = 'empieza';
            base.empiezaEn = diferenciaEnDias(hoy, primera);
        } else if (base.atrasadas > 0) base.estado = 'atrasado';
        else if (hoyPendiente) base.estado = 'hoy';
        else if (base.adelantadas > 0) base.estado = 'adelantado';
        else base.estado = 'aldia';
        return base;
    }

    // ¿Las fechas guardadas son exactamente las que salen de su inicio y su ritmo? Si no, se reprogramaron.
    function esRegular(agenda, dias) {
        const regulares = asignar(dias, agenda.inicio, agenda.ritmo);
        return dias.every(dia => agenda.fechas[String(dia)] === regulares[String(dia)]);
    }

    // "vie 1 ene"; con el año si no es el actual.
    function formatoCorto(iso, hoy) {
        const { anio, mes, dia } = partes(iso);
        const anioActual = hoy ? partes(hoy).anio : null;
        return `${DIAS_CORTOS[diaDeLaSemana(iso)]} ${dia} ${MESES_CORTOS[mes - 1]}${anio === anioActual ? '' : ' ' + anio}`;
    }

    function formatoLargo(iso) {
        const { anio, mes, dia } = partes(iso);
        return `${DIAS_LARGOS[diaDeLaSemana(iso)]} ${dia} de ${MESES_LARGOS[mes - 1]} de ${anio}`;
    }

    return {
        RITMOS, esFecha, esValida, esBisiesto, diasDelMes, esRegular, sumarDias, diferenciaEnDias, diaDeLaSemana, esHabil,
        hoyLocal, primerDia, siguiente, asignar, crear, completar, reprogramar, fechaFin, resumen, formatoCorto, formatoLargo
    };
})();
