// Calcula toda la paleta a partir de un color de fondo, con contrastes mínimos garantizados.
const Paleta = (function () {
    'use strict';

    const TEXTO = 4.5;
    const BORDE = 3;
    const SUGERENCIAS = [
        ['Crema', '#f4ecd8'], ['Salvia', '#dfe8dc'], ['Cielo', '#dce8f4'],
        ['Rosa', '#f3e1e1'], ['Noche', '#1f2937'], ['Bosque', '#14261d']
    ];

    // "#abc", "abc" o "#aabbcc" -> "#aabbcc"; cualquier otra cosa, null.
    function normalizar(texto) {
        const partes = /^\s*#?([0-9a-f]{3}|[0-9a-f]{6})\s*$/i.exec(String(texto));
        if (!partes) return null;
        const hex = partes[1].length === 3 ? [...partes[1]].map(c => c + c).join('') : partes[1];
        return `#${hex.toLowerCase()}`;
    }

    const canales = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const lineal = v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);

    function luminancia(hex) {
        const [r, g, b] = canales(hex).map(lineal);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function contraste(a, b) {
        const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
        return (claro + 0.05) / (oscuro + 0.05);
    }

    function mezclar(a, b, parte) {
        const otro = canales(b);
        return `#${canales(a).map((v, i) => Math.round(v + (otro[i] - v) * parte).toString(16).padStart(2, '0')).join('')}`;
    }

    function calcular(color) {
        const fondo = normalizar(color);
        const tinta = contraste(fondo, '#000000') >= contraste(fondo, '#ffffff') ? '#000000' : '#ffffff';
        const contraria = tinta === '#000000' ? '#ffffff' : '#000000';
        const oscura = tinta === '#ffffff';

        // Una superficie se acerca a la tinta solo si le sobra contraste; si no, se aleja.
        const superficie = parte => {
            const cerca = mezclar(fondo, tinta, parte);
            return contraste(cerca, tinta) >= 7 ? cerca : mezclar(fondo, contraria, parte);
        };
        const papel2 = superficie(0.05);
        const papel3 = superficie(0.1);
        const lectura = superficie(0.13);
        const superficies = [fondo, papel2, papel3, lectura];
        const llega = (candidato, minimo) => superficies.every(s => contraste(candidato, s) >= minimo);
        const secundario = parte => {
            const candidato = mezclar(tinta, fondo, parte);
            return llega(candidato, TEXTO) ? candidato : tinta;
        };
        // Se aclara u oscurece el color sin perder el tono; null si no alcanza.
        const corregido = base => {
            for (let paso = 0; paso <= 14; paso++) {
                const candidato = mezclar(base, tinta, paso / 20);
                if (llega(candidato, TEXTO)) return candidato;
            }
            return null;
        };
        let borde = tinta;
        for (let paso = 8; paso <= 20; paso++) {
            const candidato = mezclar(fondo, tinta, paso / 20);
            if (llega(candidato, BORDE)) {
                borde = candidato;
                break;
            }
        }
        const acento = corregido(oscura ? '#8fb4e3' : '#2b4c7e');

        return {
            oscura,
            acentoConTinta: !acento,
            variables: {
                '--color-paper': fondo,
                '--color-paper-2': papel2,
                '--color-paper-3': papel3,
                '--color-lectura': lectura,
                '--color-ink': tinta,
                '--color-ink-2': secundario(0.14),
                '--color-muted': secundario(0.3),
                '--color-rule': mezclar(fondo, tinta, 0.2),
                '--color-rule-2': borde,
                '--color-accent': acento || tinta,
                '--color-accent-ink': fondo,
                '--color-focus': acento || tinta,
                '--color-error': corregido(oscura ? '#f08a7a' : '#b3261e') || tinta
            }
        };
    }

    return { SUGERENCIAS, normalizar, contraste, calcular };
})();
