// Versiones de la Biblia incluidas en la app. Para sumar otra: una carpeta con su indice.js y un .js por libro
// (mismo formato que rv1909) y una entrada acá. La primera es la que se usa.
// "indice" y "textos" son los nombres de las variables globales que definen esos archivos.
window.BIBLIA_VERSIONES = [
    {
        id: 'rv1909',
        nombre: 'Reina-Valera 1909, ortografía actualizada',
        licencia: 'Dominio público',
        fuente: 'eBible.org',
        enlace: 'https://ebible.org/spaRV1909/copyright.htm',
        carpeta: 'biblia/rv1909',
        indice: 'BIBLIA_INDICE',
        textos: 'BIBLIA_RV1909'
    }
];
