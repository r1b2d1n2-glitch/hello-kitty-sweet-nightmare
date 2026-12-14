# Sweet Nightmare · Integración de la web y las demos

Este paquete reúne referencias funcionales y recursos de personajes para integrar en el proyecto existente de **Hello Kitty: Sweet Nightmare**. Su función es proporcionar una dirección visual concreta, interfaces reutilizables, una secuencia de taquilla que se pueda examinar en movimiento y un visor para revisar los modelos incluidos.

## Versión del repositorio

Esta edición incorpora la web y la apertura con la marca **Ruben’s Team Games**. Para ejecutarla, sirve la carpeta por HTTP. `python3 tools/build_site.py` genera `_site/` y un ZIP actualizado; `python3 -m http.server 8080 --directory _site` permite abrirlo desde `http://localhost:8080/`. Las rutas de recursos son relativas para funcionar bajo el prefijo del proyecto en GitHub Pages.

## Qué entregar al otro chat

Adjunta el **ZIP completo** y el contenido de `PROMPT_PARA_INTEGRAR.txt`. El ZIP contiene una versión modular: los HTML enlazan con sus estilos, controladores, recursos y biblioteca de renderizado. Esto permite editar cada sistema sin separar manualmente un archivo grande.

Las versiones **autónomas** entregadas anteriormente en el chat conservan sus recursos incrustados. Los HTML de este repositorio y del ZIP generado son **modulares**: necesitan sus carpetas asociadas. El visor de esta edición carga los GLB de uno en uno por HTTP; no debe confundirse con el visor autónomo de la entrega anterior.

| Archivo principal | Uso previsto |
| --- | --- |
| `index.html` | Web de presentación, animaciones de ambiente y acceso a la experiencia y los recursos. |
| `play.html` | Apertura de terror con el logo original y contenedor que conecta el menú con la demo. |
| `01_menu_y_interfaces.html` | Identidad visual, menú principal, selección de episodio, opciones, archivo, pausa, inventario y presentación del HUD. |
| `02_graficos_y_taquillas.html` | Vestuario tridimensional, comparación de ambientes y secuencia guiada para entrar y salir de una taquilla. |
| `03_visor_modelos.html` | Inspección de los GLB: encuadre, iluminación, malla, esqueleto y clips disponibles en cada archivo. |
| `PROMPT_PARA_INTEGRAR.txt` | Encargo listo para copiar al chat que tiene acceso al juego. |
| `THIRD_PARTY_LICENSES.txt` | Aviso y licencia de la copia de Three.js utilizada por la referencia. |

### Archivos que conviene editar

| Ruta del ZIP | Responsabilidad |
| --- | --- |
| `assets/css/site.css` y `assets/js/site.js` | Portada web, transiciones, navegación móvil y control de efectos. |
| `assets/css/intro.css` y `assets/js/intro.js` | Secuencia de apertura, audio, accesibilidad y cambio de escena. |
| `assets/images/rubens-team-games.webp` | Emblema original aportado por el usuario; se conserva como imagen, sin reconstrucción. |
| `assets/css/menu.css` | Paleta, tipografía, componentes, estados y adaptación del menú. |
| `assets/css/graphics.css` | Presentación y controles de la referencia gráfica. |
| `assets/js/menu.js` | Navegación, preferencias, audio de muestra y eventos del menú. |
| `assets/js/graphics.js` | Construcción del vestuario, materiales, iluminación y secuencia de taquilla. |
| `assets/vendor/three.min.js` | Copia de Three.js para ejecutar la escena de forma independiente. |
| `assets/images/portada-sweet-paradise.png` | Portada aportada para el proyecto, utilizada en la pantalla Archivo. |
| `assets/vendor/viewer.min.js` | Dependencias del visor: Three.js, GLTFLoader y OrbitControls. |
| `assets/js/model-data.js` | Catálogo de nombres, colores y rutas relativas; cada GLB se descarga solo al seleccionarlo. |
| `assets/js/modelviewer.js` | Controlador del visor de personajes. |
| `models/*.glb` | Modelos que se deben importar en el juego receptor. |
| `source_models/` | Fuentes de modelado incluidas para reproducir o modificar los recursos. |

El inventario definitivo de modelos, archivos fuente y animaciones figura en el manifiesto de modelos entregado. Los contadores del visor se obtienen del GLB que se está mostrando.

## Abrir las referencias

1. Extrae el ZIP completo conservando sus carpetas, o clona el repositorio.
2. En la carpeta del proyecto, ejecuta `python3 -m http.server 8080`.
3. Abre `http://localhost:8080/` para entrar por la web y la apertura, o visita directamente una de las tres demos.
4. Abre `03_visor_modelos.html` por esa misma dirección para revisar los personajes y sus movimientos.

No hace falta instalar paquetes ni ejecutar npm. La escena gráfica y el visor necesitan WebGL. La carga de los modelos utiliza `fetch`, por lo que la edición modular debe servirse mediante HTTP/HTTPS; si se abre con `file://`, el visor muestra una explicación y permite importar un GLB local.

Mantén la carpeta completa al mover esta edición. Las versiones autónomas anteriores son archivos independientes y no incluyen los cambios posteriores de la web.

En la escena gráfica, **E** inicia la entrada o salida de la taquilla. Arrastra sobre la escena o utiliza las flechas para cambiar la mirada dentro de sus límites. **H** oculta o muestra los controles; al ocultarlos, tocar la escena permite recuperarlos.

## Contrato de la apertura

`play.html` utiliza `window.SweetNightmareIntro`. La secuencia normal está configurada a **13,8 segundos**, y la versión de movimiento reducido a **2,7 segundos**, más el tiempo necesario para cargar el menú. El audio se activa mediante un gesto del usuario; la página inicial no reproduce sonido ni descarga las escenas del juego.

| Método | Comportamiento |
| --- | --- |
| `start({sound, reducedMotion})` | Inicia o reinicia la secuencia. Llama a la opción con sonido desde un clic del usuario. |
| `skip()` | Omite la introducción y abre el menú; también se ofrece mediante botón y `Esc`. |
| `replay()` | Repite la introducción con la preferencia actual de sonido. |
| `setSound(boolean)` | Aplica el silencio o la activación del sonido y actualiza la preferencia del menú incrustado. |
| `open('menu' \| 'demo' \| 'models')` | Cambia a una de las páginas locales mediante una transición. |
| `getState()` | Devuelve estado, fase, tiempo, duración, silencio, movimiento reducido, escena y si se ha destruido. |
| `destroy()` | Cancela el controlador, cierra su contexto de audio y libera la escena incrustada. |

La apertura emite `sn:intro` cuando cambia de fase, `sn:intro:complete` con `{reason, elapsed, reducedMotion}` al completarse u omitirse, y `sn:experience` con `{scene, url}` cuando abre una página de la experiencia. Este último evento confirma la apertura de la página; para esperar a un modelo utiliza el evento `sn:model` del visor.

El mapa `pages` de `assets/js/intro.js` señala al menú, vestuario y visor incluidos. El contenedor escucha `sn:action` del menú y cancela sincrónicamente `start-game`, `continue` y `show-graphics` para abrir la demo. Al conectar una campaña real, sustituye ese destino por el controlador o la página del juego y conserva la limpieza de la escena anterior. `finishIntro()` es el punto donde termina la apertura y se llama a `openScene('menu')`.

El emblema y el enlace del estudio aparecen en la cabecera y la firma de la introducción. Conserva **Ruben’s Team Games** y `https://rubensteamgames.es` al trasladar la secuencia al juego. Las capas de luz, humo, grano y aparición están construidas con CSS, SVG y Canvas; los golpes, latidos y notas se sintetizan con Web Audio. No requieren vídeos, pistas remotas ni bibliotecas adicionales.

## Contrato del menú

El controlador publica `window.SweetNightmareMenu` una vez ejecutado `assets/js/menu.js`.

| Método | Comportamiento |
| --- | --- |
| `open(screen)` | Abre `main`, `chapters`, `settings`, `archive`, `credits`, `hud`, `pause` o `inventory`. Una vista desconocida produce `RangeError`. |
| `getState()` | Devuelve `{screen, save}`; `save` contiene `hasSave`, `chapterId` y `chapterName`. |
| `getSettings()` | Devuelve una copia de todas las preferencias. |
| `setSettings(partial)` | Valida y aplica los campos recibidos, intenta persistirlos, emite `sn:settings` y devuelve el objeto completo. |
| `setSaveState({hasSave, chapterId?, chapterName?})` | Actualiza la disponibilidad de Continuar y su descripción. Devuelve el estado normalizado; no crea ni carga una partida. |
| `setArtwork(dataURI)` | Cambia el fondo principal con una imagen `data:image` PNG, JPEG, WebP o SVG. `null` recupera el fondo vectorial. La imagen de Archivo se cambia por separado. |
| `destroy()` | Cancela los listeners del controlador y su audio. El anfitrión debe retirar el DOM y los estilos que ya no necesite. No existe un método público de remontaje. |

### Eventos del menú

Todos se reciben en `window`.

| Evento | `event.detail` y uso |
| --- | --- |
| `sn:action` | `{action, source: 'menu-demo', chapterId?}`. **Cancelable**: llama a `event.preventDefault()` de forma síncrona para sustituir la acción local por la del juego. |
| `sn:settings` | Objeto completo de preferencias, sin una propiedad `settings` adicional. |
| `sn:screen` | `{screen, previous}`. Informa del cambio de pantalla; sirve para adaptar pausa, foco y control del jugador. |

Acciones de `sn:action`: `start-game`, `continue`, `resume`, `return-menu` y `show-graphics`. `start-game` envía `chapterId: 'chapter-01'`; `continue` utiliza el capítulo suministrado mediante `setSaveState`. Sin un listener que cancele el evento, se ejecuta la navegación de demostración.

Ejemplo de adaptación sin acoplar la interfaz a nombres de funciones del motor:

```js
function conectarAccionesDelMenu(handlers) {
  const listener = event => {
    const handler = handlers[event.detail.action];
    if (typeof handler !== 'function') return;
    event.preventDefault();
    handler(event.detail);
  };
  window.addEventListener('sn:action', listener);
  return () => window.removeEventListener('sn:action', listener);
}
```

Pasa un mapa de funciones reales del juego bajo las claves anteriores. Para una acción asíncrona, cancela primero el evento y después comienza la operación: cancelar al terminar un `await` llega tarde para impedir la transición local.

### Preferencias del menú

| Campo | Valores | Inicial |
| --- | --- | --- |
| `profile` | `'cinematic'` o `'light'` | `'cinematic'` |
| `brightness` | Número, 70–140 | 100 |
| `grain` | Número, 0–100 | 35 |
| `vignette` | Número, 0–100 | 55 |
| `muted` | Booleano | `true` |
| `volume` | Número, 0–100 | 35 |
| `ambience` | Booleano | `true` |
| `uiSounds` | Booleano | `true` |
| `reducedMotion` | Booleano | Preferencia inicial del sistema |
| `highContrast` | Booleano | `false` |
| `textScale` | `1`, `1.12` o `1.25` | `1` |
| `hints` | Booleano | `true` |

La referencia guarda **sólo estas preferencias** con la clave `sweet-nightmare:menu-presentation:v1`. Si el navegador bloquea el almacenamiento, funcionan durante la sesión. La información de guardado de partida debe inyectarla el juego. El audio sintetizado de la referencia se activa mediante interacción del usuario.

Al conectar el adaptador, lee `getSettings()` y `getState()` para aplicar la situación inicial. La carga inicial de preferencias no emite `sn:settings`; ese evento comunica los cambios posteriores.

El perfil del menú cambia su presentación CSS; al integrarlo debes aplicar el perfil elegido también al renderizador del juego. `sn:screen` informa de una pantalla de pausa, pero no detiene por sí mismo la simulación del anfitrión.

## Contrato de la escena gráfica

`assets/js/graphics.js` publica `window.SweetNightmareGraphics`. Necesita que su copia de Three.js o el motor adaptado esté cargado antes.

| Método o propiedad | Comportamiento |
| --- | --- |
| `getState()` | Devuelve `{state, preset, effects, progress, disposed}`. |
| `enterLocker()` | Inicia la entrada desde `idle`; devuelve `true` si la acepta o `false` si no puede comenzarla. |
| `exitLocker()` | Inicia la salida desde `hidden`; devuelve `true` si la acepta o `false` si no puede comenzarla. |
| `setPreset(name)` | Acepta `'cinematic'` o `'base'`; devuelve `true` al aplicar un preset válido. |
| `setEffects(partial)` | Aplica `grain`, `particles` y `reducedMotion` como booleanos, y `exposure` como número entre 0,65 y 1,45. |
| `resetView()` | Centra la mirada estando oculto o recupera el encuadre general desde `idle`. Devuelve `false` durante una interacción. |
| `config` | Expone `SCENE_CONFIG`: dimensiones, anclajes de cámara, duraciones y paleta de la escena de referencia. |
| `destroy()` | Detiene la actualización, retira listeners y canvas y libera recursos de la escena. Requiere recrear el componente para volver a usarlo. |

Los valores iniciales son `preset: 'cinematic'`, `grain: true`, `particles: true`, `exposure: 1` y movimiento reducido según la preferencia del sistema.

La entrada pasa por `approaching`, `opening`, `entering`, `closing` y `hidden`. La salida pasa por `openingExit` y `exiting` hasta `idle`. La referencia utiliza 4,8 segundos para la entrada desde su encuadre y 4,4 segundos para la salida con regreso al encuadre. Son tiempos de esta demostración, que deben ajustarse a la interacción del juego.

- `sn:locker` contiene `{state, progress}` y se emite **al cambiar de fase**, no en cada fotograma. Consulta `getState()` si necesitas conocer el progreso actual de la secuencia, entre 0 y 1.
- `sn:graphics` contiene `{preset, effects}` al modificar la presentación. Al destruir la referencia emite `{destroyed: true}`; comprueba esta variante antes de leer `effects`.

Los ajustes de ambos HTML tienen tipos distintos. El menú usa `profile: 'light'`; la escena usa `preset: 'base'`. Además, el grano del menú tiene intensidad numérica y el de la escena es un interruptor. Define el mapeo o amplía la configuración del juego; evita copiar los objetos de preferencias sin adaptación.

`buildLocker()`, las funciones de materiales y luces, `SCENE_CONFIG` y las fases de `updateSequence()` son los principales puntos de extracción. El código de la referencia anima una geometría conocida: la comprobación de colisiones del proyecto debe decidir qué trayectorias son válidas.

## Modelos y visor

Importa los archivos de `models/` mediante el cargador GLTF del juego. `assets/js/model-data.js` contiene únicamente los metadatos y rutas de los siete GLB. El visor descarga solo el personaje elegido, cancela solicitudes anteriores y libera las escenas descartadas. El juego puede usar los mismos GLB y distribuir su carga por zonas o personajes.

El visor lee `gltf.animations` de cada archivo y utiliza `AnimationMixer` para reproducir sus clips. No deduzcas que un movimiento está disponible por el nombre del personaje: consulta los clips del GLB y el manifiesto. Conecta esos clips a los estados reales de reposo, desplazamiento y acción del enemigo.

Los rigs son propios de estos recursos. No asumas un esqueleto humanoide estándar ni compatibilidad automática con animaciones externas. Conserva los nombres de huesos y sus vínculos; cualquier retargeting requiere un mapeo y una revisión visual. Comprueba silueta, proporciones, materiales y deformaciones antes de sustituir un modelo del proyecto.

El visor centra cada modelo sobre su plataforma para facilitar la inspección. En el juego, decide de forma explícita la escala, el origen, el punto de apoyo en el suelo y el colisionador.

La API del visor es `window.SweetNightmareModels`:

- `selectModel(indexOrId)` inicia la carga de una entrada por índice o identificador. Un retorno `true` indica que se ha iniciado; escucha `sn:model` para conocer la carga completada.
- `playClip(indexOrName)` reproduce un clip existente por índice o nombre y devuelve si lo encontró. En el visor los clips se repiten; ajusta la reproducción única para acciones como ataques o capturas en el juego.
- `setLight('studio' | 'night')`, `setWireframe(boolean)` y `resetView('front' | 'quarter' | 'back')` modifican la inspección.
- `getState()` devuelve `{id, ready, loading, error, clip, light, wireframe, animations}`.
- `download()` descarga el GLB actual; `destroy()` libera el visor.

`sn:model-error` se emite en `window` con `{id, message}` cuando falla la carga seleccionada. El visor muestra un botón de reintento. `getState()` añade `loading` y `error`; `ready` permanece en `false` durante una carga, después de un error o tras `destroy()`. Los archivos importados se guardan en memoria local, sin convertirse a base64 ni enviarse a un servidor.

`sn:model` se emite en `window` con `{id, name, triangles, bones, materials, height, animations}` después de cargar un GLB. Los datos se calculan a partir del modelo abierto. La inicialización del visor puede dispararse antes de que añadas tus listeners; consulta también `getState()` al conectar un adaptador.

`assets/vendor/viewer.min.js` reúne las dependencias del visor. Al trasladarlo al juego reutiliza el motor y los cargadores existentes, igual que con la referencia gráfica.

## Cómo integrarlo en el juego existente

### 1. Inspeccionar antes de trasladar

Identifica el motor, la versión instalada de Three.js si se utiliza, la entrada principal, la gestión de pantallas, el controlador del personaje, las físicas, el audio y el guardado. Ejecuta las referencias y el juego actual para comparar sus comportamientos.

### 2. Trasladar el sistema visual

Extrae la paleta, los tamaños tipográficos, el espaciado, los bordes, los estados de botones y las transiciones hacia los estilos del proyecto. Conserva los nombres de clase bajo un contenedor o prefijo propio para que no alteren pantallas ajenas. Reutiliza los componentes del juego cuando ya ofrezcan la misma función.

Integra el arte como un recurso del proyecto y adapta los encuadres de escritorio y móvil. Mantén su procedencia y sus créditos. Los recursos de la referencia no implican una licencia general sobre personajes o marcas.

### 3. Conectar presentación y estado real

Conecta las acciones del menú con el administrador de partidas y las preferencias con los sistemas reales de imagen, audio y accesibilidad. Alimenta la información de guardado y el HUD con datos de la partida. Los datos de muestra sirven para valorar la presentación.

Los eventos `CustomEvent` de las referencias se emiten en su propia ventana. Abrir ambos HTML no conecta automáticamente sus estados. Para integrarlos, incorpora sus componentes en la misma aplicación y escucha los eventos allí. Si la arquitectura necesita documentos o iframes distintos, define un canal explícito y valida sus mensajes.

### 4. Adaptar la escena gráfica

Utiliza la escena para extraer proporciones, materiales, iluminación, niebla, encuadres y ritmo de la interacción. Sustituye sus coordenadas por puntos de referencia asociados a las taquillas del mapa real.

La referencia utiliza **Three.js 0.160.1** para funcionar sin instalación. En el juego receptor, utiliza su versión instalada y ajusta las APIs necesarias. Evita añadir una segunda copia del motor, otro bucle de renderizado permanente o un segundo gestor de controles.

### 5. Conectar la taquilla con el jugador

La secuencia suministrada está dirigida por una animación guiada. Para convertirla en una mecánica completa del juego, conecta sus etapas con:

- El controlador y el colisionador del personaje.
- La bisagra y las colisiones de la puerta.
- Los puntos de contacto de manos y tirador.
- La trayectoria y el volumen disponibles para entrar y salir.
- La suspensión y recuperación del control de cámara.
- El ruido y la información observada por los enemigos.
- La pausa, la captura y el guardado.

Mantén una sola autoridad sobre la posición del jugador durante cada interacción. Comprueba el espacio de salida antes de abrir una trayectoria y devuelve el control en todas las rutas de finalización. El modo de movimiento reducido debe conservar tiempos y consecuencias jugables.

## Alcance de las referencias

La escena ofrece una demostración visual de un vestuario y una interacción de taquilla. El juego receptor aporta navegación libre completa, colisiones de producción, IA, condiciones de detección, puzles, progresión y guardado. Este paquete no rediseña automáticamente el resto de los mapas del proyecto.

Los presets de imagen comparan dos configuraciones de **esta referencia**; no representan una medición del juego original. Los ajustes y datos del menú deben conectarse al estado real durante la integración.

Conserva las opciones de accesibilidad y verifica el contraste después de cambiar la iluminación. Una portada ilustrada y una captura del juego tienen usos distintos: identifica las capturas como tales sólo si proceden de una ejecución real.

## Comprobaciones al finalizar la integración

- Abrir el menú y navegar con teclado, ratón y los dispositivos admitidos por el proyecto.
- Entrar y salir de opciones; comprobar que cada ajuste cambia su sistema correspondiente.
- Iniciar una partida real y continuar un guardado real.
- Mostrar el HUD con valores actuales; abrir inventario y pausa sin perder el foco ni los controles.
- Entrar y salir de taquillas con diferentes posiciones y orientaciones.
- Resolver salida bloqueada, pulsaciones repetidas e interrupción de la animación.
- Reaccionar correctamente si el enemigo vio o no vio la entrada.
- Recuperar el control después de pausa, pérdida de foco, captura o carga de escena.
- Revisar consola, recursos ausentes y rendimiento en los dispositivos disponibles.
- Abrir los GLB y verificar sus clips, deformaciones, escala y conexión con los estados de los personajes.
- Entregar capturas reales de la versión integrada y anotar qué se probó.

Estos puntos describen la validación del **juego integrado**. La compilación o la inspección de la referencia por sí solas no verifican su conexión con el proyecto receptor.

## Referencias técnicas

- [Documentación de Three.js](https://threejs.org/docs/): consulta la API correspondiente a la versión que usa tu proyecto.
- [CustomEvent en MDN](https://developer.mozilla.org/en-US/docs/Web/API/CustomEvent): datos y despacho de eventos personalizados.
- [Controlador de personaje de Rapier](https://rapier.rs/docs/user_guides/javascript/character_controller/): desplazamiento y comprobación de obstáculos si el juego utiliza Rapier.


## Archivos de personajes incluidos

Los siete personajes son recreaciones 3D de sus diseños clásicos. Se incluyen catorce GLB: siete con más detalle y siete variantes ligeras, además del archivo editable de Blender y el generador reproducible.

| Personaje | Archivo de detalle en `models/` | Triángulos de detalle | Triángulos de la variante ligera |
| --- | --- | ---: | ---: |
| Hello Kitty | `hello_kitty.glb` | 71,592 | 28,000 |
| My Melody | `my_melody.glb` | 38,916 | 28,000 |
| Kuromi | `kuromi.glb` | 46,580 | 28,000 |
| Cinnamoroll | `cinnamoroll.glb` | 39,016 | 28,000 |
| Pompompurin | `pompompurin.glb` | 43,504 | 28,000 |
| Badtz-Maru | `badtz_maru.glb` | 47,718 | 28,000 |
| Keroppi | `keroppi.glb` | 48,528 | 28,000 |

Las variantes ligeras están en `models/lod/` y añaden `_lod` al nombre. Conservan los materiales, un esqueleto de 10 huesos y los clips `Idle`, `Walk` y `LookAround`. El visor muestra por defecto los archivos de detalle; usa «Abrir otro GLB» para inspeccionar una variante ligera.

Los clips son animaciones básicas; `Walk` se reproduce en el sitio y el desplazamiento del enemigo corresponde al controlador del juego. En glTF el eje vertical es +Y y el frente es +Z; el origen de cada exportación está en el suelo. Consulta `MODELOS_MANIFEST.json` para dimensiones y duración de cada clip.

`source_models/Sweet_Nightmare_Characters.blend` contiene los personajes, sus rigs y la disposición de estudio para edición. `source_models/build_characters.py` permite regenerar las exportaciones con Blender 4.3.2; escribe sus resultados junto al propio script. Ejemplo: `blender -b --factory-startup --python source_models/build_characters.py -- --output-dir ./modelos_regenerados --no-render`. También admite `--only hello_kitty` y `--export-only kuromi,cinnamoroll,pompompurin`; consulta `source_models/SOURCE_NOTES.md` antes de regenerar. La posición de presentación de las colecciones del archivo Blender no cambia el origen de los GLB ya exportados.

El material de referencia no proporciona mallas oficiales: las formas y las partes no visibles se han reconstruido para este paquete. Las recreaciones pueden seguir ajustándose en Blender.
