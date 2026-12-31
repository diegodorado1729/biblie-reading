const SECCIONES = [
    {
        id: 'encuentro',
        titulo: 'Plan Encuentro',
        descripcion: 'Planes de lectura de la Biblia y de Elena de White, día por día.',
        ruta: '#encuentro',
        disponible: true,
        imagen: 'encuentro',
        credito: {
            autor: 'Aaron Burden',
            licencia: 'CC0',
            titulo: 'Bokeh photo of an English Bible, opened at Psalm 143, with fallen leaves',
            enlace: 'https://commons.wikimedia.org/wiki/File:Bokeh_photo_of_an_English_Bible,_opened_at_Psalm_143,_with_fallen_leaves_(Unsplash).jpg'
        }
    },
    {
        id: 'escuela-sabatica',
        titulo: 'Escuela Sabática',
        descripcion: 'La lección de cada semana.',
        ruta: '#escuela',
        disponible: true,
        imagen: 'sabatica',
        credito: {
            autor: 'Ben White',
            licencia: 'CC0',
            titulo: 'Bible Study',
            enlace: 'https://commons.wikimedia.org/wiki/File:Bible_Study_(Unsplash).jpg'
        }
    },
    {
        id: 'biblia',
        titulo: 'Biblia',
        descripcion: 'Leer la Biblia, libro por libro.',
        ruta: '#biblia',
        disponible: true,
        imagen: 'biblia',
        credito: {
            autor: 'Autor desconocido',
            licencia: 'Dominio público',
            titulo: "Bifolio from Paul's Letter to the Romans, Philippians and Colossians",
            enlace: 'https://commons.wikimedia.org/wiki/File:Bifolio_from_Paul%27s_Letter_to_the_Romans,_the_end_of_Paul%27s_Letter_to_the_Philippians_and_the_beginning_of_Paul%27s_Letter_to_the_Colossians.jpg'
        }
    },
    {
        id: 'libros-elena-white',
        titulo: 'Libros de Elena de White',
        descripcion: 'Leer sus libros completos.',
        ruta: '#libros',
        disponible: false,
        requiereLibros: true,
        imagen: 'libros',
        credito: {
            autor: 'Dmitrij Paskevic',
            licencia: 'CC0',
            titulo: 'Trinity College Dublin',
            enlace: 'https://commons.wikimedia.org/wiki/File:Trinity_College_Dublin_(Unsplash).jpg'
        }
    }
];
