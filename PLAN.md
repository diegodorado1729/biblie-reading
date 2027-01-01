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
- Días 1, 53, 54 y 78, y los títulos, corregidos contra el libro (28/12).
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
1. **Selector:** índice en filas, como el recetario: título grande, progreso `n / total` a la derecha. No disponibles en `--color-muted` con "En preparación". Un plan con `parcial: true` en `planes.js` (hoy, ninguno) muestra "Disponible hasta el día N", y al completarlo no se anuncia como libro terminado.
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

## Fase 6 — Portada general
Rutas:
- Sin hash: portada. `#encuentro`: selector de planes. `#plan/<id>`: sin cambios.
- Un hash inválido o un plan no disponible vuelve a la portada.
- "← Planes" lleva a `#encuentro` y "← Inicio" a la portada, también al entrar con enlace directo. Atrás no reabre la pantalla que esos botones acaban de dejar: con la pantalla de destino en el historial se usa Atrás; si no (enlace directo), se reemplaza la entrada actual.

Portada:
1. Las secciones salen de `secciones.js`, en este orden: Plan Encuentro, Escuela Sabática, Biblia, Libros de Elena de White. Cada una lleva título, una línea descriptiva y `disponible`. Solo Plan Encuentro está disponible; las otras dicen "En preparación" y no se abren.
2. Mismo lenguaje de filas que el selector: sin tarjetas, íconos ni imágenes.
3. "Continuar tu lectura", arriba: el último plan abierto (clave `ultimoPlanEncuentro`, vía `almacen.js`), con su próximo día, título y progreso, hacia `#plan/<id>`. Sin último plan guardado, el plan con progreso (el de cambio más reciente); sin ninguno, el bloque no aparece. Si el plan está terminado, dice que se completó en lugar de un próximo día.
4. La portada se actualiza al volver y con el evento `storage`.

Se conservan las claves de `localStorage`, el foco entre pantallas, el voseo y el título visible "Año Bíblico".

Listo cuando: rutas, Atrás/Adelante y enlace directo se comportan como arriba, los cuatro casos de "Continuar tu lectura" funcionan, y no hay desborde a 320, 390, 768 y 1280px en ambos temas, con letra Normal y Enorme.

## Fase 7 — Fechas, atraso y reinicio

Datos
- `agenda.js`: funciones puras de fechas, sin DOM ni almacenamiento. `almacen.js` sigue siendo lo único que toca `localStorage`.
- Clave `agenda:<planId>` = `{ v: 1, inicio: "AAAA-MM-DD", ritmo: "diario" | "habiles", fechas: { "1": "AAAA-MM-DD", ... } }`.
- Las fechas son días de calendario locales, sin hora. No sumar milisegundos ni usar `new Date("AAAA-MM-DD")`, que interpreta UTC.
- Ritmo `habiles`: lunes a viernes. Si el inicio cae en fin de semana, el día 1 es el lunes siguiente.
- El progreso se sigue guardando por número de día. No cambiar las claves ni los datos existentes.
- Si el plan tiene días que no figuran en `fechas`, completarlos a continuación. Una agenda inválida se trata como corrupta, con copia `:corrupto`.

Elegir fecha
- En un plan sin agenda: bloque "¿Cuándo empezás?" con campo de fecha (hoy por defecto), ritmo ("Todos los días" por defecto) y la fecha en que terminaría.
- Es opcional: sin agenda, el plan sigue mostrando "Día N".
- Se puede cambiar después desde Ajustes, dentro del plan. Recalcula todas las fechas sin borrar el progreso y muestra la nueva fecha final antes de confirmar.
- Se admiten fechas pasadas y futuras.

Dónde se ve
- Con agenda, la fecha reemplaza a "Día N" como texto principal en próxima lectura, semana, Deshacer, Continuar y rótulos del lector. "Día N" queda secundario.
- Formato es-AR: "vie 1 ene". Agregar el año si no es el actual.
- El selector de semana muestra el rango de fechas. La lectura de hoy se distingue también con texto, no solo con color.

Portada
- Fecha de hoy completa, siempre visible.
- En "Continuar tu lectura": lecturas que faltan, fecha de fin y estado.
- Estados: sin fecha, empieza en N días, al día, hoy sin lectura, N lecturas atrasadas, adelantado, terminado.
- Atrasada = pendiente con fecha anterior a hoy. La de hoy no cuenta como atrasada.
- El selector de planes también muestra el atraso de cada plan.
- Todo se actualiza al cambiar el día, al volver a la pestaña y con el evento `storage`.

Aviso de atraso
- En la portada y en el plan: "Tenés N lecturas atrasadas" y el botón "Reprogramar desde hoy".
- Permanece mientras haya atraso. No se puede cerrar y no bloquea la lectura.
- Reprogramar asigna fechas nuevas solo a las pendientes, en orden y desde hoy según el ritmo. Las leídas conservan su fecha. Mostrar la nueva fecha final y ofrecer Deshacer.

Reiniciar progreso
- En Ajustes, solo dentro de un plan. Usa un `<dialog>` propio, no `confirm()`.
- El diálogo nombra el plan y dice cuántas lecturas se van a borrar y que las notas se conservan. El foco inicial va en "Cancelar".
- Borra `progreso`, `cambiosProgreso` y `agenda` de ese plan. No toca los otros planes, las notas ni los borradores.
- Si falla a mitad de camino, restaurar todo y avisar.
- Guardar `reinicio:<planId>` con la fecha y hora, para que el futuro login no recupere marcas viejas.

Verificar con reloj simulado
- Inicio 2027-01-01 en Patriarcas y Profetas: día 1 = vie 1/1/2027. Termina el 16/9/2027 en ritmo diario y el 29/12/2027 en hábiles.
- Cambio de mes y de año, 29 de febrero, medianoche con la app abierta, y zonas America/Argentina/Buenos_Aires, Europe/Madrid y America/Santiago.
- Todos los estados de la portada. Atraso con días salteados. Reprogramar, deshacer y volver a reprogramar.
- Reinicio: cancelar no cambia nada, confirmar borra solo ese plan, y con falla de cuota se restaura todo.
- Un usuario con progreso y sin agenda ve lo mismo que antes, salvo la fecha de hoy, las lecturas que faltan y la invitación a elegir fecha.
- Teclado, foco, voseo, contraste, y sin desborde a 320, 390, 768 y 1280px con letra Normal y Enorme, en ambos temas.
- Todas las baterías por `file://` y HTTP. Listar las aserciones que cambien y por qué.
- Capturas de la portada (al día, atrasada, sin fecha), el plan y el diálogo de reinicio, a 390 y 1280px.

## Fase 8 — Libros de Elena de White

1. `libro: true` en `patriarcas-profetas`. El archivo ya está en `libros/`. Pasar las pruebas de "sin libro" a un plan de prueba sin libro.
2. Extender `verif-libro.cjs` a ambos libros: el texto completo cubierto una sola vez y sin alteraciones. La letra `a` significa algo distinto en cada uno; ya está resuelto en el tercer valor de cada entrada de `paginas`.
3. Rutas `#libros` (lista) y `#libros/<planId>` (lectura libre), con las mismas reglas de volver y de rutas inválidas.
4. Lectura libre: reutilizar el lector, sin rango resaltado ni "Ir a mi lectura". Con selector de capítulos y tamaño de letra. Ocultar las notas, que hoy dependen de una referencia del plan.
5. Recordar el lugar por libro (bloque visible, no píxeles) y ofrecer "Seguir leyendo" en la lista.
6. La sección está disponible solo si algún plan tiene `libro: true`. Su descripción pasa a "Leer sus libros completos".
7. En el sitio publicado no hay libros: la sección dice "En preparación" y `#libros` vuelve a la portada. `armar-sitio.sh` sigue excluyendo `libros/`.
8. Verificar todo eso sobre la carpeta publicable, y que git no rastree `libros/`.

## Fase 9 — Respaldo ✅ Hecha (30/12/2026)

1. En Ajustes: "Exportar respaldo" e "Importar respaldo".
2. Archivo JSON: `{ app: "biblie-reading", v: 1, exportado, datos }`. Nombre: `anio-biblico-respaldo-AAAA-MM-DD.json`.
3. Incluye progreso, `cambiosProgreso`, agenda, reinicio, notas, borradores, resaltados, lugar en los libros, último plan y preferencias. Usar una lista de claves permitidas; no copiar las `:corrupto` ni claves ajenas.
4. Exportar descarga el archivo. Si el navegador es móvil y permite compartir archivos, usar `navigator.share`. Avisar que contiene las notas personales. Mostrar la fecha del último respaldo.
5. Importar: validar todo antes de escribir (formato, versión, tamaño, tipos, agendas). Nunca insertar contenido del archivo con `innerHTML`. Mostrar un resumen por plan y elegir entre:
   - Combinar (por defecto): por día gana el cambio más reciente; si alguno no tiene fecha, vale la marca de leída. Una marca fechada antes de un reinicio más nuevo no vuelve. Las notas se unen sin duplicar. Si hay dos agendas distintas, preguntar cuál usar. Las preferencias y los borradores actuales se conservan.
   - Reemplazar: pide confirmación y ofrece exportar antes lo actual.
6. Todo o nada: si falla una escritura, restaurar lo anterior y avisar.
7. Probar: ida y vuelta idéntica, importar dos veces da lo mismo, archivo roto, ajeno, enorme y de versión futura, falla de cuota, HTML dentro de una nota, y datos de `556bde2`.

## Fase 10 — Lector integrado ✅ Hecha (30/12/2026)

1. El lector deja de ser `<dialog>` y pasa a ser una pantalla. Rutas: `#plan/<id>/leer/<dia>` y `#libros/<id>`. Mantener las reglas de volver; una ruta inválida va al plan. Eliminar el `pushState` especial del lector.
2. Desde 900px: lector a un costado con cerca del 70% del ancho y panel lateral fijo con la lectura: fecha, día, título, referencia bíblica, referencia del libro, casilla "Marcar como leída" y notas.
3. Menos de 900px: franja fija arriba con fecha, título corto y casilla; el lector debajo ocupa el resto. Un toque en la franja despliega referencias y notas.
4. En el celular, el lector ocupa al menos el 70% del alto con letra Normal. Usar `dvh` y safe-area. El teclado virtual no debe tapar la nota.
5. Repetir "Marcar como leída" al final del texto resaltado. Las dos casillas y la tabla del plan quedan sincronizadas. Al marcar no saltar de pantalla: ofrecer Deshacer y "Volver al plan".
6. Conservar resaltado del día, "Ir a mi lectura", capítulos, tamaño de letra, notas, borradores y lugar recordado.
7. En lectura libre no hay panel ni casilla: el lector ocupa todo.
8. Sin libro (sitio publicado): no dejar un lector vacío. Mostrar referencias, casilla, el aviso actual y las notas en una sola columna.
9. Al volver al plan, conservar la semana y el foco en la lectura que se abrió.
10. Probar 320, 390, 768, 900 y 1280px, celular horizontal, letra Enorme, ambos temas, teclado, recarga, Atrás y Adelante, y dos pestañas. Repetir sobre la carpeta publicable.

## Fase 11 — Portada y movimiento ✅ Hecha (30/12/2026)

**Paso 1, imágenes (hacer y frenar):**
- Buscar 3 candidatas por sección en Wikimedia Commons, solo de dominio público, CC0 o CC BY. Verificar la licencia en la página de cada archivo.
- Plan Encuentro: Biblia abierta con luz de mañana, o un camino. Escuela Sabática: grupo estudiando, sin rostros reconocibles. Biblia: manuscrito o pergamino antiguo. Libros de Elena de White: estante de libros antiguos.
- Sin logos, texto legible ajeno ni marcas de agua.
- Armar `_archivo/capturas/candidatas.html` con miniaturas, autor, licencia y enlace. No integrar ninguna hasta que Diego elija.

**Paso 2, tarjetas (después de la elección):**
- Grilla de 2x2 en escritorio y una columna en celular, con altura estable.
- Frente: imagen, título y estado. Dorso: descripción breve y "Entrar" o "En preparación".
- Con cursor o foco de teclado gira en 3D en unos 500ms, sin parpadeo en los bordes: el área sensible no gira. En pantallas táctiles no gira: título y descripción fijos, y un toque entra.
- Las secciones en preparación también giran, pero no se abren.
- Mismo tratamiento de color en las cuatro imágenes y contraste del texto de al menos 4.5:1 sobre la imagen real.
- Archivos locales WebP en dos tamaños, hasta 120 KB cada uno, con alto y ancho definidos. Créditos en la página. Sumarlos a `armar-sitio.sh`.
- "Continuar tu lectura" y el aviso de atraso siguen arriba de las tarjetas.

**Paso 3, movimiento en toda la web:**
- Tokens de duración y curva. Entre 120 y 300ms; el giro es la excepción. Solo `transform` y `opacity`. Sin librerías.
- Botones y filas responden a cursor, foco y presión. La casilla dibuja su tilde. La barra y el contador avanzan. Ajustes, avisos y diálogos entran y salen. Las pantallas cambian con una transición breve (View Transitions si existe; si no, sin animación).
- Al completar una semana o un plan, una celebración corta y discreta.
- El texto del lector no se anima. Nada se mueve en bucle ni demora una acción.
- Ajuste "Animaciones": Según el sistema / Reducidas. Respetar `prefers-reduced-motion`: sin giro, la tarjeta muestra la descripción fija.
- Probar clics rápidos durante una animación, foco, ausencia de saltos de diseño y fluidez con el procesador limitado 4x.

Actualizar las pruebas del lector, listar las aserciones que cambien y por qué, y renovar las capturas.

Reglas de commit: un commit por fase; no hacer push hasta que Diego lo confirme.

**Pendiente de las Fases 9 a 11:** probar en celular real, Safari y Firefox.

## Escuela Sabática (Fases 12 a 14)
- Ejecutar de a una fase: un commit, sin push, mostrar el resultado y esperar el OK de Diego antes de la siguiente.
- `_fuentes/` y `escuela/textos/` van en `.gitignore`. Los PDF y el texto de la lección no van al repositorio ni al sitio.
- **Cambio (31/12/2026):** con la autorización del director de publicaciones, `escuela/textos/<trimestre>.js` sí va al repositorio y al sitio, con su crédito al pie. El informe, el `.txt`, el `.json`, los PDF y los libros de Elena de White siguen afuera.
- Si una decisión afecta datos guardados o el PDF contradice este plan, parar y preguntar.

## Fase 12 — Convertir la lección ✅ Hecha (30/12/2026)

1. `scripts/pdf-a-leccion.py <pdf> <trimestre>`, con pymupdf. Genera:
   - `escuela/textos/2027-1.json` y `.js` (texto completo, ignorados por git).
   - `escuela/2027-1.js` (índice publicable): número y título de cada lección, fechas, título de cada día, referencias bíblicas e id, tipo y cantidad de renglones de cada campo. Sin preguntas, párrafos ni citas.
2. Las 13 lecciones tienen 7 días, de sábado a viernes. Calcular las fechas desde "Para el <sábado>" y usar las impresas solo para verificar. Erratas conocidas: en la página 58 del PDF falta "Sábado" y la página 70 dice "Martes 4 de marzo", pero es jueves. Informar cualquier otra diferencia.
3. Tipos de bloque: párrafo, cita, pregunta, lista, tabla, diagrama, reflexión final, "Para memorizar", "Lee para el estudio" y "Preguntas para dialogar". Pistas:
   - Pregunta: MiloSerifPro-Bold 9.5.
   - Reflexión final: MiloPro 9 con cuadrado negro.
   - Título del día: ArnoPro-Bold 13.
   - Renglones: líneas grises de 0.25 pt y unos 310 pt de ancho.
4. Campos para escribir:
   - renglones: 101 grupos, 222 líneas en total. Guardar la cantidad de cada grupo.
   - espacio: 30 líneas de guiones con su rótulo (páginas 5, 48, 62, 74 y 89 del PDF).
   - tabla: página 7, columna "Significado", 8 filas.
   - opcional: preguntas sin renglones, reflexiones finales y preguntas del viernes.
   Si los números no coinciden, no forzarlos: mostrar la diferencia.
5. Cada campo lleva un id estable (por ejemplo `l01-mar-c03`) y una huella de su pregunta.
6. Unir palabras cortadas por guion de fin de línea sin romper guiones reales, letras capitales y párrafos. Conservar cursivas. Descartar marcas de corte, números de página, encabezados repetidos, QR, portada e ilustraciones.
7. Tablas de las páginas 7, 10, 20, 41 y 73: tablas reales. Diagrama de la página 35: en SVG adaptable, con descripción en texto.
8. Versículos: guardar cada enlace como `{ texto, ref }` con el nombre completo del libro. Resolver:
   - abreviaturas y nombres completos, y libros con número;
   - continuaciones: "8:20-21", "y 11:2", "Rom. 8:3; 13:8";
   - "vers. 32" y "cap. 8", según el contexto;
   - capítulos enteros, rangos con guion corto o largo y tramos entre capítulos.
   No enlazar páginas de libros, fechas ni números sueltos. Validar que el capítulo y el versículo existan. Listar los dudosos en vez de adivinar.
9. Verificación: todo el texto del PDF aparece una sola vez y en orden, salvo lo descartado, que hay que listar. Mostrar 20 versículos difíciles y cómo se resolvieron, y la lección 1 completa como texto.
10. Convertir dos veces da el mismo resultado.

## Fase 13 — La sección y las notas

✅ 13A hecha (30/12/2026): puntos 1–7, 9, 11–13 y la nota del día. ✅ 13B hecha (31/12/2026): notas por párrafo, subrayados, "Mis notas de la semana" y sus pruebas. El formato guardado está en `escuela-formato.js`.

Navegación
1. Rutas: `#escuela` (abre el día de hoy), `#escuela/<trimestre>` (las 13 lecciones) y `#escuela/<trimestre>/<lección>/<día>`. Mismas reglas de volver y de rutas inválidas. Actualizar la tarjeta de la portada.
2. El sábado, `#escuela` abre la lección que se estudia ese día en la clase y ofrece "Empezar la lección siguiente". Antes o después del trimestre, muestra la lista.
3. Navegación por días S D L M M J V, con el día de hoy y los completados. Anterior y siguiente cruzan entre lecciones. Casilla "Día estudiado".

Diseño
4. Fuentes y colores actuales, con la estructura del folleto: encabezado "Lección 1 | Domingo 27 de diciembre" con filete, título del día, pregunta en negrita, renglones debajo y reflexión final en un recuadro distinto. El sábado lleva portada tipográfica y letra capital. Sin ilustraciones del folleto.
5. Desde 900px: columna de lectura y margen derecho con las notas junto a su párrafo. En celular: una columna, con la nota debajo del párrafo. Reutilizar el tamaño de letra del lector.
6. Los versículos usan `crearEnlaceReferencia` o la misma función de URL (BibleGateway, RVR1960), en otra pestaña.

Notas
7. Los renglones son un `textarea` con líneas dibujadas y alineadas al texto. Empieza con la cantidad de renglones impresa y crece al escribir. Los campos opcionales aparecen plegados como "Agregar respuesta".
8. Además: nota por párrafo con un botón discreto y accesible, subrayado por selección guardado como `{ bloque, inicio, fin }`, y una nota general del día. Todo editable y borrable, con Deshacer.
9. Guardado automático: con una pausa breve al escribir, y también al salir del campo, cambiar de día u ocultar la página. Mostrar "Guardado" con discreción. Si falla, el texto queda en pantalla con un aviso.
10. "Mis notas de la semana": respuestas con su pregunta, notas y subrayados, en orden. Con enlace al lugar, copiar como texto e imprimir limpio.
11. Una clave por lección (`escuela:<trimestre>:<lección>`), con fecha de cambio en cada elemento. Dos pestañas no se pisan: unir por elemento y, si ambas cambiaron el mismo texto, conservar los dos. Si una reconversión cambia la huella de una pregunta, la respuesta vieja va a "Respuestas sin ubicar"; nunca se pierde.
12. Incluirlo todo en el respaldo, con la misma regla de combinar.
13. Sin texto completo: mostrar títulos, fechas, versículos y campos numerados ("Pregunta 1"), con el aviso "Usalo junto con tu folleto". Las respuestas valen igual cuando después se carga el texto.
14. Probar 320, 390, 768, 900 y 1280px, letra Enorme, ambos temas, teclado virtual, recarga a mitad de escritura, dos pestañas, HTML dentro de una nota, falta de espacio, cambio de medianoche, y las dos variantes: con texto y carpeta publicable.

## Fase 13C — Versículos en la misma pantalla ✅ Hecha (31/12/2026)

Va antes de la 13B. Cambia el punto 6 de la Fase 13: las citas ya no saltan a BibleGateway; abren una ventana en la misma pantalla.

1. Texto: Reina-Valera 1909, dominio público, de eBible.org (https://ebible.org/spaRV1909/copyright.htm). Un archivo por libro en `biblia/rv1909/`, cargado solo cuando hace falta; funciona con `file://`. Va al repositorio y al sitio, con su crédito. No usar RVR1960 ni extraer texto de BibleGateway. Se regenera con `scripts/biblia-rv1909.py`.
2. 66 libros, 1189 capítulos, 31102 versículos. La 1909 numera distinto de la 1960 en 16 capítulos; la tabla de ajustes está en el script y usa la numeración de la KJV (la de `scripts/biblia_es.py`). No se cotejó contra el texto de la RVR1960.
3. Citas: `biblia.js` resuelve las de los dos planes y los enlaces de la lección.
4. Ventana (`biblia-ui.js`): intercepta los enlaces a BibleGateway, que conservan su dirección. Capítulo completo con el rango resaltado, índice si hay varios pasajes, tamaño de letra, capítulo anterior y siguiente, y "Abrir en RVR1960". Se cierra con el botón, Escape, un toque afuera o Atrás.

## Fase 14 — Maestros y carga de material

✅ Hecha (31/12/2026). Los archivos quedaron en `escuela/maestros/` (no en `textos/`), uno por lección, ignorados por git. La publicación está apagada en `armar-sitio.sh` (`publicar_maestros=no`): no activarla hasta que Diego confirme la autorización; al hacerlo, quitar además `escuela/maestros/` de `.gitignore` y commitear los `.js`.

✅ Punto 3 adelantado (31/12/2026, antes de la 13B): "Mi material" en `material.js`, con los libros y la lección. Falta el material para maestros; se suma como otro tipo en `TIPOS`.

1. `scripts/pdf-a-maestros.py <pdf> <trimestre>`: toma el número de lección del título. Reconoce Parte I, II y III, subtítulos, texto clave, enfoque de estudio y listas de preguntas, con versículos enlazados. Salida en `escuela/textos/`, ignorada por git. Agregar una semana no modifica las otras.
2. Ajuste "Material para maestros", apagado por defecto. Al activarlo aparece "Maestros" después del viernes, con las mismas notas, subrayados y campos opcionales en las preguntas. Si falta esa semana: "Todavía no cargaste el material de esta lección". Apagarlo no borra las notas.
3. "Mi material" en Ajustes: cargar, ver y quitar archivos `.json` de lección, maestros o libros. Se guardan solo en ese navegador, con IndexedDB. `scripts/pdf-a-libro.py` también genera el `.json`; para los libros actuales, partir de los `.js` existentes.
4. Validar todo antes de guardar: tipo, versión, tamaño máximo de 10 MB, ids y estructura. Nunca ejecutar el archivo ni insertar su contenido como HTML. Un archivo inválido no reemplaza al anterior. El respaldo no incluye este material, pero sí las notas; decirlo en pantalla.
5. `armar-sitio.sh` publica `escuela/2027-1.js` y falla si encuentra `escuela/textos/`, `_fuentes/`, un PDF o un libro. Comprobarlo con un archivo colado a propósito.
6. Probar por HTTP sobre la carpeta publicable: cargar trimestre, maestros y libro, recargar, quitar, archivo roto, ajeno o de otro trimestre, y falta de espacio. Correr todas las baterías anteriores.

## Fase 15 — Inicio y avisos ✅ Hecha (31/12/2026)

1. "Para hoy" en el inicio, arriba de las tarjetas, reemplaza a "Continuar tu lectura". Una fila por cada lectura iniciada:
   - Todos los planes con fecha de inicio o con lecturas marcadas, no solo el último.
   - Escuela Sabática durante el trimestre, aunque no se haya empezado: lección, día de hoy, título y días estudiados (3 / 7). El sábado, la lección que se estudia en la clase.
   - Un libro abierto en lectura libre: "Seguí en…", con el capítulo.
   - Estructura lista para sumar la Biblia en la Fase 16.
2. Cada fila lleva a la lectura exacta y tiene su casilla para marcarla ahí mismo, con Deshacer. La lectura libre no tiene casilla. Lo pendiente va primero; lo hecho queda abajo, atenuado. Si está todo hecho, un mensaje breve.
3. El aviso de atraso va dentro de la fila de su plan, con las mismas opciones. La Escuela Sabática no marca atraso.
4. "Ocultar del inicio" en cada fila, reversible desde Ajustes. No borra nada y entra en el respaldo.
5. Sin nada iniciado, además de la Escuela Sabática, una invitación a elegir un plan.
6. Avisos. Un solo archivo `avisos.js` con los textos. En el inicio y en cada sección, un recuadro con la imagen de la sección atenuada de fondo y contraste de al menos 4.5:1. Se pliega a una línea y recuerda ese estado; si cambia el texto, vuelve a mostrarse abierto. No tapa ni empuja lo principal fuera de la primera pantalla en 390px. Las secciones en preparación muestran su aviso al tocarlas.
7. Pruebas: uno, dos y ningún plan; con y sin fechas; atraso; sábado; antes y después del trimestre; medianoche; marcar y deshacer desde el inicio con otra pestaña abierta; respaldo; 320, 390 y 1280px; letra Enorme; ambos temas; todas las baterías. Capturas del inicio con dos planes y la lección, y de cada aviso, en 390 y 1280px.

Ajustes pedidos antes del commit (hechos):

- Mensajes con "Deshacer" (inicio, plan, lector, fechas y nota del día) con un solo mecanismo, `mensajes.js`: flotan abajo, se van a los 8 s (fechas: 20 s), tienen × y el tiempo se detiene con el cursor encima, foco de teclado o la pestaña oculta. Uno nuevo reemplaza al anterior.
- Los avisos de error no se van solos y tienen ×.
- "Ocultar del inicio" es una × arriba a la derecha de cada fila.
- "Página en prueba" aparece solo en el título; el aviso de Plan Encuentro tiene espacio arriba.

## Fase 16 — Lector bíblico ✅ Hecha (31/12/2026)

1. Activar la sección Biblia con la RV1909 que ya está. Rutas `#biblia`, `#biblia/<libro>` y `#biblia/<libro>/<capítulo>`, con las reglas de volver actuales.
2. Entrada: "Seguí leyendo", Antiguo y Nuevo Testamento, y un campo que entienda "Juan 3:16" o "sal 23" con el analizador de `biblia.js`.
3. Lector con el diseño del lector actual: libro y capítulo, anterior y siguiente, tamaño de letra y lugar recordado. Capítulo marcado como leído, con avance por libro.
4. Desde la ventana de versículos, "Leer en la Biblia" abre el mismo lugar, y Atrás vuelve a donde estaba.
5. Elegir entre versículos separados o texto corrido.
6. La versión como dato (id, nombre, licencia, carpeta) para agregar otra sin tocar el lector.
7. Sumarla a "Para hoy", al respaldo y a los avisos.
8. Solo investigar: qué Biblias en español más modernas permiten publicarse en una web. Mostrar nombre, licencia textual y enlace a la página de origen. No integrar ninguna.

Investigación del punto 8 (31/12/2026, ninguna integrada). Todas figuran en eBible.org como redistribuibles y con 66 libros:

| Biblia | Licencia en su página | Página |
|---|---|---|
| Versión Biblia Libre | "Creative Commons Attribution Share-Alike license 4.0" | https://ebible.org/spavbl/copyright.htm |
| Nueva Biblia Viva (Biblica Open, 2008) | "Attribution-ShareAlike 4.0 International License (CC BY-SA)"; "Biblica" es marca registrada | https://ebible.org/spaonbv/copyright.htm |
| Palabra de Dios para ti | "Creative Commons Attribution license 4.0" | https://ebible.org/details.php?id=spapddpt |
| La Biblia en Español Sencillo | "Public Domain" | https://ebible.org/spabes/copyright.htm |
| Santa Biblia libre para el mundo | "public domain"; borrador en revisión | https://ebible.org/details.php?id=spablm |

## Fase 17 — Color de fondo ✅ Hecha (31/12/2026)

1. En Ajustes, el tema suma "Personalizado", con `input type="color"`, campo hexadecimal, seis sugerencias y "Volver al original".
2. A partir del fondo, calcular toda la paleta: tinta, secundarios, bordes, superficies, acento, error, foco y resaltado. La tinta es blanca o negra según cuál tenga más contraste. Texto y enlaces, al menos 4.5:1; bordes de controles y foco, al menos 3:1. Si un tono secundario no llega, usar la tinta. Si el acento se confunde con el fondo, corregir su luminosidad y, si no alcanza, usar la tinta con subrayado.
3. Aplicarlo antes de dibujar la página, sin destello. Alcanza a todas las pantallas, diálogos, renglones, diagrama, casillas y barra del navegador. La impresión sale siempre sobre blanco.
4. Vista previa mientras se elige, sin guardar en cada movimiento. Guardar `{ v: 1, fondo, letra: null }`; "letra" queda para después. Entra en el respaldo y se valida.
5. Prueba automática: 500 colores repartidos por todo el espectro, incluidos grises medios y colores muy saturados. Ninguno puede quedar por debajo de los contrastes pedidos.

## Fase 18 — Cargar el PDF del libro ✅ Hecha (01/01/2027)

1. "Mi material" acepta también los PDF de Patriarcas y Profetas (1954) y Profetas y Reyes (1957) del White Estate. La conversión se hace en el navegador (`libro-pdf.js`); el PDF no se sube ni se guarda, solo el resultado.
2. pdf.js en `vendor/pdfjs/` con su licencia, cargado solo al elegir un PDF. Sin servicios externos. Versión 3.11.174 (la última que carga con `file://`), con `isEvalSupported: false` (CVE-2024-4367).
3. Misma lógica que `scripts/pdf-a-libro.py`; con los dos PDF originales el resultado es idéntico a `libros/<planId>.json`.
4. El libro se reconoce por su portada, no por el nombre; otro libro u otra edición se explica.
5. Avance, cancelar, página sin bloquear y la misma validación que un `.json` antes de guardar.
6. Los avisos dicen que se puede cargar el PDF oficial.
7. Los PDF y los textos siguen fuera del repositorio y del sitio.

## Después de v0
**Libros.** El lector con libro ya funciona con Profetas y Reyes (28/12), solo en local.
- Agregar un libro: `python3 scripts/pdf-a-libro.py <libro.pdf> <planId>` y `libro: true` en `planes.js`.
- `libros/` contiene el texto completo y está en `.gitignore`. No commitearlo: el repositorio es público y el PDF solo permite uso personal.
- `scripts/armar-sitio.sh` publica sin textos (`plan.libro = false`). Con licencia escrita que cubra la publicación web: quitar esa línea, copiar `libros/` y sacarlo de la lista de prohibidos y de `.gitignore`.
- La letra de una referencia es el párrafo de la página. En Profetas y Reyes, `a` es el primer párrafo que EMPIEZA en la página; en Patriarcas y Profetas, `a` es el que viene de la página anterior. El conversor lo deduce del plan.
- Verificación: `node _archivo/verif-lecturas-pr.cjs`, `node _archivo/verif-paginas-pp.cjs` y `node _archivo/verif-libro.cjs`.
- Patriarcas y Profetas: plan completo (29/12), transcripto del Manual de discipulado, sección 1, y convertido a las páginas de la edición de 1954. El manual cuenta como día 1 la presentación del libro, así que su día N es el N-1 de la web.
- Pendiente: activar Patriarcas y Profetas en el lector (`libro: true`; el archivo ya está en `libros/`).
- Pendiente: resaltado personal por selección. Guardar `{ bloque, inicio, fin }` en `resaltados:v2:<planId>` y conservar los datos viejos de `resaltadosLector:<ref>`.

**Login (Supabase).**
- Tablas `progreso` y `notas` con `user_id` y Row Level Security: cada usuario lee y escribe solo lo suyo. Sin RLS, la clave pública del navegador expone los datos de todos.
- Primer ingreso: fusionar lo local con lo remoto; gana el cambio más reciente por día.
- Si `cambiosProgreso` contradice al progreso guardado, vale el progreso y esa marca se trata como sin fecha.
- La app debe seguir funcionando sin cuenta y sin conexión.
- Pertenecer a una iglesia revela convicción religiosa, dato sensible según la Ley 25.326: pedir solo lo mínimo, consentimiento explícito y opción de borrar la cuenta. Las notas personales, privadas también para los administradores en la interfaz.
