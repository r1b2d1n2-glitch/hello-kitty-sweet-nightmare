# Verificación de las demos y los recursos

## Edición para GitHub Pages

Las comprobaciones de esta sección se realizaron sobre los archivos modulares del repositorio, servidos por HTTP local, con Chromium 138 y Playwright. Las pruebas locales no confirman por sí solas que exista un despliegue público: la publicación y su URL deben verificarse después de que termine GitHub Actions.

### Web de presentación

- Portada comprobada a 1440, 820, 390 y 320 píxeles de anchura, sin desbordamiento horizontal ni excepciones de JavaScript.
- Navegación móvil, cierre mediante Escape y control persistente de efectos comprobados.
- Revisión visual de la portada, sus transiciones y la captura real del vestuario; costura del fondo corregida.
- Enlaces a la experiencia, demos, visor, descarga y marca incluidos. Las rutas locales también se comprueban en la construcción del sitio.

### Apertura y conexión con las demos

- La pantalla inicial no crea audio ni carga las escenas del juego. El contexto de Web Audio se activa después de pulsar «Entrar con sonido».
- Silencio, salto mediante botón y Escape, repetición y liberación del contexto de audio comprobados.
- La secuencia normal llegó al menú y el menú abrió el vestuario 3D dentro del contenedor. El retorno al menú también funcionó.
- La versión reducida completó su secuencia en aproximadamente 2,7 segundos; el menú apareció en unos 2,9 segundos en las comprobaciones locales.
- Entrada y controles sin desbordamiento a 390 × 844, 320 × 568 y 844 × 390. Se revisaron las capturas del logo, la taquilla entreabierta y la aparición.
- Cero excepciones de JavaScript y cero respuestas HTTP fallidas en la pasada final de la apertura.

El ciclo completo de la taquilla no se volvió a validar en esta pasada: una espera de 9 segundos agotó su tiempo con el renderizado por software de SwiftShader. La lógica principal de esa animación conserva las comprobaciones previas descritas más abajo. Esto no es una medición de rendimiento en un equipo con GPU.

### Visor con carga bajo demanda

- La carga inicial pidió solamente `models/hello_kitty.glb`; no descargó los otros seis personajes.
- Los siete modelos se cargaron con GLTFLoader. Todos mostraron sus 10 huesos y los clips `Idle`, `Walk` y `LookAround`; se reprodujo `Walk` en cada uno.
- Dos selecciones rápidas conservaron la última solicitada, sin activar un modelo antiguo al terminar una carga anterior.
- La descarga de `hello_kitty.glb` coincidió byte a byte con el archivo del repositorio. Su SHA-256 es `d25ac4263092855f93c0081df6d4e221ded341eab9bc58991ce5b3fa20bd91dc`.
- Un GLB local de 28.000 triángulos se importó sin nuevas peticiones de modelos a la red.
- La importación de un archivo vacío mostró un mensaje y no produjo una excepción. También se rechazó de forma controlada un GLB válido sin geometría visible; después se pudo cargar un personaje del catálogo.
- Una petición bloqueada mostró un botón de reintento; al restablecer la petición, el modelo cargó correctamente.
- Se comprobaron iluminación de pesadilla, visualización de malla y esqueleto.
- Destruir el visor durante una carga e invocar de nuevo `destroy()` no produjo excepciones ni reactivó un modelo.
- La interfaz no presentó desbordamiento horizontal a 390 × 844 ni a 320 × 740; el control para importar archivos siguió disponible. La lista se desplaza para mantener visible el personaje seleccionado en móvil.

El catálogo `assets/js/model-data.js` se redujo de 15.831.705 a 1.241 bytes al sustituir los bytes incrustados por rutas relativas. El navegador aún debe descargar el GLB seleccionado y las bibliotecas de renderizado incluidas en el proyecto.

### Navegación de las demos

El menú y el vestuario se abrieron por HTTP a 1440 × 900, 390 × 844 y 320 × 740. Se verificó el arranque de sus controladores, la ausencia de desbordamiento horizontal y los enlaces a la web del proyecto y a `https://rubensteamgames.es`.

Se comprobó que los nuevos enlaces de retorno y marca se ocultan al abrir el menú dentro de un iframe, porque el contenedor `play.html` proporciona su propia navegación. La misma regla compartida se aplica a las tres demos. Los menús y controles internos de cada escena se mantienen.

La comprobación conjunta del visor y las otras dos demos registró **cero excepciones de JavaScript**. La petición fallida del ensayo de recuperación fue provocada expresamente y no representa un recurso faltante en el paquete.

## Comprobaciones heredadas de los recursos originales

Antes de la adaptación para GitHub Pages se comprobaron los siguientes elementos del kit. Las mallas GLB y la lógica principal de menú y vestuario no se han regenerado en esta adaptación:

- Menú: navegación, preferencias, persistencia, estado de guardado inyectado, cancelación de `sn:action`, audio tras interacción, accesibilidad y foco de modales.
- Vestuario: WebGL, ciclos de entrada y salida de la taquilla, presets Base/Cinemático, efectos y recuperación de controles tras ocultar la interfaz.
- 14 GLB: siete de detalle y siete variantes ligeras; estructura GLB 2.0, rangos de buffers, índices, coordenadas finitas, normalización de pesos, huesos y tiempos de animación.
- Lectura real de los 14 archivos mediante GLTFLoader y conservación de sus tres clips.

La comprobación histórica de los HTML autónomos **sin conexión** corresponde a aquella entrega. El visor modular de este repositorio usa `fetch`; para cargar el catálogo de modelos necesita HTTP/HTTPS, o la importación manual de un GLB local.

## Construcción y alcance

`tools/build_site.py` genera el sitio y un ZIP, comprueba la integridad interna del archivo comprimido y calcula tamaños y hashes SHA-256 en el manifiesto de salida. Las pruebas de la portada web y de la apertura se registran por separado durante la preparación del despliegue.

No se han medido FPS en el equipo del usuario, ni se ha probado en dispositivos móviles físicos. No se han comprobado mecánicas de campaña, IA, colisiones de juego, guardados reales o mando: aún deben integrarse en el juego receptor. Las variantes ligeras contienen 28.000 triángulos por personaje; el presupuesto adecuado dependerá del escenario y de cuántos personajes se muestren simultáneamente.
