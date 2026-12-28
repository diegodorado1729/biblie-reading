# PLAN v0 — Año Bíblico

Objetivo: versión preliminar estática, publicable hoy, para los miembros de la iglesia. Stack sin cambios: HTML + CSS + JS clásico, sin build ni dependencias npm.

Después de v0: textos de los libros (licencia solicitada, pendiente) y login con progreso sincronizado. v0 deja lista la estructura para ambos.

## Reglas para Claude Code
- Ejecutar una fase por vez; verificar sus criterios y hacer un commit antes de seguir.
- La app debe seguir funcionando abierta con `file://`: solo `<script src>` clásicos, nada de `type="module"` externo ni `fetch` local.
- No cambiar las claves existentes de `localStorage` (`progresoBiblico2026`, `progresoPlanEncuentro:*`, `notasLector:*`, `resaltadosLector:*`, `tamanoLetraPreferido`, `escalaTextoLector`, `temaOscuroLector`): hay progreso guardado.
- No abrir, imprimir ni commitear `contra-supabase.txt`.
- No corregir datos de lecturas por inferencia: consultar.
- No incorporar texto de Elena de White hasta que Diego confirme la licencia. Tampoco en el historial de git: el repositorio de GitHub Pages es público.
- `../../recetario` es referencia visual de solo lectura.
- Fuera de alcance: login, Supabase, los tres planes en preparación, PWA.

## Fase 0 — Repositorio limpio
1. El proyecto no tiene `.git` propio y existe uno en `Coding/`. Desde esta carpeta, comprobar con `git ls-files` y `git log --all -- contra-supabase.txt` si ese repo ya rastrea el archivo de contraseña. Si aparece, DETENERSE y avisar: hay que rotar la contraseña.
2. Crear `.gitignore` con `contra-supabase.txt` y `_archivo/` ANTES de `git init`.
3. Mover `app-old.js`, `style-old.css` y `test.js` a `_archivo/`. (`test.js` no es un test: es un fragmento del login viejo.) Nada los referencia.
4. `git init`, commit inicial.

Listo cuando: `git ls-files` no muestra ni la contraseña ni los archivos viejos.

## Fase 1 — Corrección de defectos
| Dónde | Defecto | Cambio |
|---|---|---|
| `app.js:125` | `Math.round` muestra 100 % con 259/260 días | `Math.floor`; mostrar además `n / total` |
| `app.js:251, 310, 322` | `JSON.parse` sin `try`: con storage corrupto no se pueden guardar ni borrar notas | Resolver en Fase 2 (`almacen.js`) |
| `app.js:91-112` | Entrar a un plan no cambia la URL: "Atrás" en el celular sale de la app y recargar vuelve al selector | Ruta `#plan/<id>` + `hashchange`; id inválido vuelve al selector |
| `style.css:465` | Pisa a `.boton-referencia::after`: el botón interno muestra `↗` como si fuera enlace externo | Limitar la regla a `a.referencia-enlace` |
| `style.css:552-555` | `position: relative` anula `sticky` | Resolver en Fase 3 |
| `app.js:387` | El menú de configuración no cierra con Escape ni con clic afuera | Agregar ambos |
| `app.js:181-185` | El lector muestra texto de muestra como si fuera contenido | Ver Fase 4 |

Datos, `planes/patriarcas-profetas.js`:
- Día 11: `Génesis 4:16-5::17` → `Génesis 4:16-5:17` (corregir).
- Día 12: `PP 71a - 77` → `PP 71a-77` (corregir).
- Día 16: `91-94` → `PP 91-94` (corregir).
- Días 1, 11, 53, 54 y 78, y los títulos, corregidos contra el libro (28/12).
- El plan está incompleto: sus 109 días terminan en "El pecado de Nadab y Abiú" (PP 377, capítulo 31 de 73). Falta cargar el resto; hasta entonces la interfaz debe decirlo (ver Fase 3).
- 17 días sin título en este plan y 58 en Profetas y Reyes: ocultar el campo vacío, no inventarlo.

Listo cuando: progreso, notas y tamaño de letra sobreviven a una recarga; Atrás vuelve al selector; consola sin errores.

## Fase 2 — Capa de almacenamiento
Crear `almacen.js`, cargado antes de `app.js`, como único punto que toca `localStorage`:
- `leerProgreso(planId)`, `marcarDia(planId, dia, hecho)`, `leerNotas(ref)`, `guardarNotas(ref, notas)`, `leerResaltados(ref)`, `guardarResaltados(ref, lista)`, `leerPreferencia(clave)`, `guardarPreferencia(clave, valor)`.
- Conserva claves y formatos actuales. Tolera JSON corrupto y almacenamiento bloqueado o lleno, y avisa si no pudo guardar.
- Las funciones de guardado devuelven `true`/`false`. Si fallan, la interfaz revierte la casilla o conserva la nota escrita, y avisa.
- Antes de sobrescribir un valor corrupto, copiarlo a `<clave>:corrupto`.
- Las marcas previas no tienen fecha: no inventarla.
- Además, guarda la fecha de cada cambio en `cambiosProgreso:<planId>` como `{ dia: { hecho, ts } }`. Sirve para fusionar dispositivos cuando exista el login.

Listo cuando: `localStorage` solo aparece en `almacen.js` y el progreso previo se sigue leyendo.

## Fase 3 — Interfaz editorial (familia del recetario)
El recetario usa el tema Editorial de Hallmark. Se reutiliza su lenguaje con acento propio (azul en lugar de verde). No se usa Hairline.

Copiar de `recetario/public/fonts/` a `fonts/`: los tres `.woff2` y los dos `OFL-*.txt`. Declarar los `@font-face` como en `recetario/src/layouts/Base.astro`, con rutas relativas.

`tokens.css`: partir de `recetario/src/styles/tokens.css` y cambiar solo el color:

```css
:root {
  color-scheme: light;
  --color-paper: oklch(97% 0.007 86); --color-paper-2: oklch(94% 0.010 86); --color-paper-3: oklch(91% 0.012 84);
  --color-ink: oklch(16% 0.012 280); --color-ink-2: oklch(29% 0.011 280); --color-muted: oklch(48% 0.010 75);
  --color-rule: oklch(85% 0.009 85); --color-rule-2: oklch(64% 0.010 80);
  --color-accent: oklch(42% 0.09 255); --color-accent-ink: oklch(98% 0.005 88); --color-focus: var(--color-accent);
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --color-paper: oklch(19% 0.008 80); --color-paper-2: oklch(23% 0.009 80); --color-paper-3: oklch(28% 0.010 80);
  --color-ink: oklch(93% 0.008 86); --color-ink-2: oklch(85% 0.008 86); --color-muted: oklch(68% 0.010 80);
  --color-rule: oklch(34% 0.010 80); --color-rule-2: oklch(52% 0.010 80);
  --color-accent: oklch(76% 0.08 250); --color-accent-ink: oklch(19% 0.008 80);
}
```
Contraste calculado: todo el texto da al menos 5:1 en ambos temas. `--color-rule` es solo decorativo; los bordes de controles usan `--color-rule-2`.

Reglas visuales:
- Bricolage Grotesque condensada (`"wdth" 75`, 800) para títulos y números; Source Serif 4 para lectura.
- Línea gruesa de 4px bajo la cabecera y de 1px entre filas. Esquinas rectas, sin sombras, degradados ni emojis.
- Título máximo `clamp(2.25rem, 1.5rem + 3vw, 4rem)`: los 8.5rem del recetario empujarían la lectura fuera de la pantalla.
- Cuerpo de 18px, controles táctiles de al menos 44px, foco visible, `prefers-reduced-motion`.

Pantallas:
1. **Selector:** índice en filas, como el recetario: título grande, progreso `n / total` a la derecha. No disponibles en `--color-muted` con "En preparación". Un plan con `parcial: true` en `planes.js` (hoy, Patriarcas y Profetas) muestra "Disponible hasta el día 109", y al completarlo no se anuncia como libro terminado.
2. **Plan:** arriba, la próxima lectura pendiente destacada (día, título, referencias y botón "Marcar como leída"). Es el uso principal: abrir, leer, marcar. Cabecera compacta y sticky; eliminar el reloj.
3. **Semana:** filas con día, lecturas y título. Hasta 640px se apilan, sin scroll horizontal (hoy la tabla mide 670px en una pantalla de 390px).
4. **Completado:** casilla en acento y texto `--color-muted`. Sin tachado ni opacidad reducida, que dificultan releer.
5. **Navegación:** `← Semana [select] de N →`. Reemplaza la numeración, que llega a 38 botones en Profetas y Reyes.
6. **Tema:** global, en ajustes. Usa el del sistema si no hay elección guardada; `temaOscuroLector` es el valor inicial. Escribir `data-theme` en `<html>` antes del primer pintado.
7. **Tamaño de letra:** debe afectar también al selector y a la próxima lectura, no solo a la tabla.

Listo cuando: capturas en 390, 768 y 1280px, claro y oscuro, sin desborde horizontal, también con letra "Enorme".

## Fase 4 — Lector sin libro
Alcance reducido: mientras no haya libros, el lector sirve para guardar notas. La preparación para los textos (formato `libros/<planId>.js`, `referencias.js`, lector con libro, resaltados por posición, libro de muestra) pasó a "Después de v0 > Libros".

1. Sin libro: título, referencia, "El texto de este libro todavía no está disponible. Podés leerlo en tu ejemplar y guardar tus notas acá" y las notas visibles directamente.
2. Sin texto de muestra. Resaltado y tamaño de texto ocultos, sin borrar los datos guardados.
3. El borrador de cada referencia se conserva al cerrar y reabrir el lector, y tras una recarga (vía `almacen.js`), hasta guardarlo.
4. Pantalla completa hasta 640px. Atrás cierra el lector sin salir del plan.
5. "← Planes" y las casillas alineados con el margen, sin reducir su área táctil.
6. Con letra Enorme a 320 y 390px, la navegación de semana no deja una flecha suelta.
7. La etiqueta de cada referencia en Próxima lectura también en escritorio.
8. Voseo en todos los textos visibles y en los `aria-label`.

Listo cuando: el lector abre sin texto inventado, el borrador sobrevive a cerrar y a recargar, y Atrás cierra el lector sin salir del plan.

## Fase 5 — Cierre y publicación
1. Recorrido completo en 390px: elegir plan → marcar día → nota → recargar → Atrás.
2. Aviso en ajustes: "Tu progreso y tus notas se guardan solo en este navegador. Si borrás sus datos, se pierden."
3. Workflow de GitHub Pages (`.github/workflows/deploy.yml`) que usa `scripts/armar-sitio.sh` para armar una carpeta con solo `index.html`, los `.css` y `.js` de la app, `planes/` y `fonts/`: sin `PLAN.md`, `_archivo/` ni `libros/`. Probar esa carpeta servida por HTTP bajo `/biblie-reading/` con las tres baterías.
4. Publicar en GitHub Pages, como el recetario, con un repositorio propio. PEDIR CONFIRMACIÓN antes de crear el repositorio y de hacer push.

Si falta tiempo, recortar el tema oscuro global. Las fases 0, 1 y 2 no se recortan.

## Después de v0
**Libros.** Con licencia escrita que cubra publicación web: PDF → texto por página → `libros/<planId>.js` → script que compruebe que las lecturas son contiguas y que cada página y párrafo citado existe. Las referencias de Patriarcas y Profetas ya están verificadas contra la edición de 1954 (páginas impresas, entre corchetes en el PDF): `node _archivo/verif-paginas-pp.cjs`.

Pasos pendientes del lector con libro (antes en la Fase 4):
- Formato por libro, `libros/<planId>.js`, cargado inyectando un `<script>` solo al abrir una lectura (funciona también con `file://`):
```js
window.LIBROS = window.LIBROS || {};
window.LIBROS['patriarcas-profetas'] = {
  edicion: '', licencia: '',
  paginas: { '18': ['párrafo a', 'párrafo b'], '19': ['párrafo a'] }
};
```
- `referencias.js`: convierte `PP 18b-23` en un rango de página y párrafo. La letra es el párrafo dentro de la página, y `a` incluye el que continúa de la página anterior (verificado en PP 18, 70, 81, 86-87, 112 y 120). Casos: `PP 5-6`, `PP 231`, `PP 11-18a`, `PP 18b-23`, `PR 25a-25b`, `PR 27-27b`, `PR 510f-514f`.
- Las 294 referencias no vacías de ambos planes deben parsear; una referencia inválida muestra un mensaje, nunca una excepción.
- Con libro: texto por párrafos, número de página al margen, y lectura anterior/siguiente; mostrar de nuevo el resaltado y el tamaño de texto (hoy ocultos). Pantalla completa en móvil ya está resuelta.
- Resaltados: hoy se guardan como texto suelto en `resaltadosLector:<ref>` y se reaplicarían en la primera coincidencia, así que una palabra repetida marca el lugar equivocado. Guardar `{ pagina, parrafo, inicio, fin }` en `resaltados:v2:<planId>` y conservar los datos viejos.
- Probar con un libro de muestra propio, con texto inventado y rotulado, en `_archivo/` (ignorado por git).
- Listo cuando: agregar un libro consista solo en sumar su archivo a `libros/`.
**Login (Supabase).**
- Tablas `progreso` y `notas` con `user_id` y Row Level Security: cada usuario lee y escribe solo lo suyo. Sin RLS, la clave pública del navegador expone los datos de todos.
- Primer ingreso: fusionar lo local con lo remoto; gana el cambio más reciente por día.
- Si `cambiosProgreso` contradice al progreso guardado, vale el progreso y esa marca se trata como sin fecha.
- La app debe seguir funcionando sin cuenta y sin conexión.
- Pertenecer a una iglesia revela convicción religiosa, dato sensible según la Ley 25.326: pedir solo lo mínimo, consentimiento explícito y opción de borrar la cuenta. Las notas personales, privadas también para los administradores en la interfaz.
