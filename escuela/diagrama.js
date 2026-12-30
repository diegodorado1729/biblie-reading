// Línea de tiempo de una lección, en SVG adaptable. Se arma con el DOM a partir de los datos del
// bloque { t: 'diagrama' }: nada del archivo se interpreta como HTML. Usa currentColor.
function dibujarDiagrama(bloque, pintar) {
    const NS = 'http://www.w3.org/2000/svg';
    const plano = valor => (Array.isArray(valor) ? valor.map(s => (typeof s === 'string' ? s : s.texto)).join('') : valor);
    const crear = (padre, tipo, atributos, texto) => {
        const nodo = document.createElementNS(NS, tipo);
        Object.entries(atributos).forEach(([clave, v]) => nodo.setAttribute(clave, v));
        if (texto !== undefined) nodo.textContent = texto;
        padre.appendChild(nodo);
        return nodo;
    };

    const figura = document.createElement('figure');
    figura.className = 'diagrama';
    const titulo = document.createElement('figcaption');
    pintar(titulo, bloque.titulo);
    figura.appendChild(titulo);

    // Vertical, para que las etiquetas se lean a 320px sin encoger el texto.
    const x = 122;
    const ys = [20, 80, 170, 230, 340];
    const svg = crear(figura, 'svg', { viewBox: '0 0 300 360', role: 'img', 'aria-label': bloque.descripcion });
    svg.style.cssText = 'display:block;width:100%;max-width:22rem;height:auto;margin:0 auto;font-size:13px';
    const linea = (x1, y1, x2, y2, ancho) =>
        crear(svg, 'line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': ancho });

    linea(x, ys[0], x, ys[ys.length - 1], 3);
    bloque.tramos.forEach(tramo => {
        const desde = ys[tramo.desde];
        const hasta = ys[tramo.hasta];
        const medio = (desde + hasta) / 2 + 4;
        if (tramo.nivel === 0) {
            crear(svg, 'text', { x: x + 14, y: medio, fill: 'currentColor' }, plano(tramo.texto));
            return;
        }
        // Nivel 1: llave a la derecha; nivel 2: a la izquierda, abarcando todo.
        const xl = tramo.nivel === 1 ? x + 104 : x - 94;
        const punta = tramo.nivel === 1 ? -6 : 6;
        linea(xl, desde + 3, xl, hasta - 3, 1);
        linea(xl, desde + 3, xl + punta, desde + 3, 1);
        linea(xl, hasta - 3, xl + punta, hasta - 3, 1);
        const tx = tramo.nivel === 1 ? xl + 14 : xl - 8;
        crear(svg, 'text', {
            x: tx, y: medio - 4, fill: 'currentColor', 'text-anchor': 'middle',
            transform: `rotate(-90 ${tx} ${medio - 4})`,
        }, plano(tramo.texto));
    });
    bloque.hitos.forEach((hito, i) => {
        crear(svg, 'circle', { cx: x, cy: ys[i], r: 6, fill: 'var(--color-paper, #fff)', stroke: 'currentColor', 'stroke-width': 2 });
        crear(svg, 'text', { x: x - 12, y: ys[i] + 4, fill: 'currentColor', 'text-anchor': 'end', 'font-weight': 700 }, hito);
    });

    // La misma información en texto, con los versículos como enlaces (dentro del SVG no lo son).
    const texto = document.createElement('p');
    // La descripción termina nombrando el período de 2300 años: esa parte va con su enlace.
    texto.textContent = bloque.descripcion.replace(/2300 años[^.]*\.$/, '');
    bloque.tramos.filter(tramo => Array.isArray(tramo.texto)).forEach(tramo => pintar(texto, tramo.texto));
    texto.append('.');
    figura.appendChild(texto);
    return figura;
}
