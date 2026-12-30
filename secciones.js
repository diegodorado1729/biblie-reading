const SECCIONES = [
    {
        id: 'encuentro',
        titulo: 'Plan Encuentro',
        descripcion: 'Planes de lectura de la Biblia y de Elena de White, día por día.',
        ruta: '#encuentro',
        disponible: true
    },
    {
        id: 'escuela-sabatica',
        titulo: 'Escuela Sabática',
        descripcion: 'La lección de cada semana.',
        disponible: false
    },
    {
        id: 'biblia',
        titulo: 'Biblia',
        descripcion: 'Leer la Biblia, libro por libro.',
        disponible: false
    },
    {
        id: 'libros-elena-white',
        titulo: 'Libros de Elena de White',
        descripcion: 'Leer sus libros completos.',
        ruta: '#libros',
        disponible: false,
        requiereLibros: true
    }
];
