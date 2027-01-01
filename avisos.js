// Avisos de la app. Para cambiar un texto, editá AVISOS: un aviso cuyo texto cambia vuelve a mostrarse abierto.
// "imagen" es el nombre de una foto de img/portada/ (sin tamaño ni extensión).
const AVISOS = {
    inicio: {
        imagen: 'encuentro',
        titulo: 'Página en prueba',
        texto: 'Todavía estamos agregando cosas y puede haber errores. Tu progreso se guarda solo en este navegador: exportá un respaldo de vez en cuando.'
    },
    encuentro: {
        imagen: 'encuentro',
        titulo: 'Sobre los libros del plan',
        texto: 'El texto de los libros no se muestra por derechos de autor. Usá tu ejemplar, o cargá el PDF oficial del White Estate en Ajustes → Mi material para leerlo acá. Los números de página siguen las ediciones de 1954 (Patriarcas y Profetas) y 1957 (Profetas y Reyes).'
    },
    'escuela-sabatica': {
        imagen: 'sabatica',
        titulo: 'Qué hay y qué falta',
        texto: 'La lección está completa, incluida con autorización. Podés escribir notas por párrafo, subrayar y ver las notas de la semana. Si sos maestro, activá \'Material para maestros\' en Ajustes. Por ahora hay que cargar el archivo de cada semana.'
    },
    biblia: {
        imagen: 'biblia',
        titulo: 'Qué Biblia usamos',
        texto: 'Usamos la Reina-Valera 1909, que es de dominio público, con la ortografía actualizada. La Reina-Valera 1960 tiene derechos reservados, por eso solo la enlazamos. Estamos buscando una versión más moderna que se pueda incluir.'
    },
    'libros-elena-white': {
        imagen: 'libros',
        titulo: 'Sobre los libros',
        texto: 'Los libros no se muestran por derechos de autor. Pedimos la licencia para incluirlos. Mientras tanto podés cargar el PDF oficial del White Estate (o tu archivo .json).',
        cargar: true
    }
};

const Avisos = (function () {
    'use strict';

    const CLAVE = 'avisosPlegados';

    // Huella corta del texto, para saber si el aviso plegado sigue siendo el mismo.
    function huella(texto) {
        let h = 0;
        for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0;
        return String(h >>> 0);
    }

    function plegados() {
        try {
            const valor = JSON.parse(Almacen.leerPreferencia(CLAVE));
            return valor && typeof valor === 'object' ? valor : {};
        } catch {
            return {};
        }
    }

    function fondo(caja, imagen) {
        caja.style.backgroundImage = `linear-gradient(var(--velo-aviso), var(--velo-aviso)), url("img/portada/${imagen}-480.webp")`;
    }

    function parrafo(texto) {
        const p = document.createElement('p');
        p.textContent = texto;
        return p;
    }

    // Recuadro plegable al principio de una pantalla. Se crea una vez y recuerda si quedó plegado.
    function en(contenedor, id) {
        if (!contenedor || contenedor.firstElementChild) return;
        const { imagen, titulo, texto } = AVISOS[id];
        const caja = document.createElement('details');
        caja.className = 'aviso-seccion';
        caja.dataset.aviso = id;
        caja.open = plegados()[id] !== huella(texto);
        const resumen = document.createElement('summary');
        resumen.textContent = titulo;
        caja.append(resumen, parrafo(texto));
        fondo(caja, imagen);
        caja.addEventListener('toggle', () => {
            const estado = plegados();
            if (caja.open) delete estado[id];
            else estado[id] = huella(texto);
            const nuevo = JSON.stringify(estado);
            if (nuevo !== (Almacen.leerPreferencia(CLAVE) || '{}')) Almacen.guardarPreferencia(CLAVE, nuevo);
        });
        contenedor.replaceChildren(caja);
    }

    // Aviso de una sección que todavía no se puede abrir.
    function mostrar(id) {
        const { imagen, titulo, texto, cargar } = AVISOS[id];
        const dialogo = document.getElementById('dialogoAviso');
        const encabezado = document.getElementById('tituloAviso');
        const caja = document.getElementById('cuerpoAviso');
        encabezado.textContent = titulo;
        caja.replaceChildren(parrafo(texto));
        fondo(caja, imagen);
        document.getElementById('cargarDesdeAviso').hidden = !cargar;
        dialogo.showModal();
    }

    document.addEventListener('DOMContentLoaded', () => {
        const dialogo = document.getElementById('dialogoAviso');
        document.getElementById('cerrarAviso').addEventListener('click', () => dialogo.close());
        document.getElementById('cargarDesdeAviso').addEventListener('click', () => dialogo.close());
    });

    return { en, mostrar };
})();
