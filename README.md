<p align="center"><a href="https://rubensteamgames.es"><img src="assets/images/rubens-team-games.webp" width="104" alt="Emblema de Ruben’s Team Games"></a></p>

# Hello Kitty: Sweet Nightmare

**Una última invitación a Sweet Paradise.** Una experiencia de terror para navegador de [Ruben’s Team Games](https://rubensteamgames.es), con presentación cinematográfica, menús interactivos, un vestuario tridimensional y un archivo de personajes animados.

Proyecto de fans gratuito, no oficial y en desarrollo. Lo que contiene esta versión es una presentación y varias demostraciones funcionales: todavía no incluye una campaña completa, enemigos con IA, progresión o partidas persistentes.

![Portada de Sweet Paradise](assets/images/portada-sweet-paradise.png)

## Web y publicación

**Dirección prevista de GitHub Pages:** <https://r1b2d1n2-glitch.github.io/hello-kitty-sweet-nightmare/>

La configuración de publicación está preparada en `.github/workflows/pages.yml`. La dirección empezará a funcionar cuando el repositorio exista, se active GitHub Pages con **GitHub Actions** como origen y termine correctamente el despliegue. El estado de ese despliegue se consulta en la pestaña **Actions** del repositorio.

La web enlaza a [rubensteamgames.es](https://rubensteamgames.es) y utiliza el emblema proporcionado por el estudio, sin reconstruirlo ni sustituirlo por otro diseño.

## Qué hay en esta versión

| Entrada | Contenido |
| --- | --- |
| `index.html` | Presentación del proyecto, ambiente animado y accesos a la experiencia, las demos y los recursos. |
| `play.html` | Apertura de terror con el logo del estudio, entrada con o sin sonido, opción de omitir y acceso al menú y al vestuario. |
| `01_menu_y_interfaces.html` | Menú, selección de episodio, opciones, archivo, créditos y muestras de HUD, pausa e inventario. |
| `02_graficos_y_taquillas.html` | Vestuario 3D con iluminación, materiales, efectos y animación guiada para entrar y salir de una taquilla. |
| `03_visor_modelos.html` | Siete modelos GLB con giro, encuadres, iluminación, clips de animación, malla, esqueleto, importación local y descarga. |

La escena de la taquilla permite estudiar el movimiento de cámara, mano, puerta e interior. Su animación es guiada; la locomoción libre, los colisionadores y la percepción de enemigos deben conectarse al juego receptor.

El visor solicita **un solo GLB cada vez**, al seleccionar el personaje. El catálogo inicial ocupa aproximadamente 1,2 KB. Cambiar de selección cancela la descarga anterior; una carga fallida ofrece reintento. Los GLB importados por el usuario se leen dentro del navegador y no se suben a un servidor.

## Ejecutar en local

Solo hace falta Python 3 y un navegador moderno con WebGL. Las bibliotecas de renderizado están incluidas en `assets/vendor/`; no es necesario instalar npm ni depender de una CDN.

Desde la carpeta del repositorio, genera el sitio y su descarga:

```bash
python3 tools/build_site.py
```

Sirve el resultado:

```bash
python3 -m http.server 8080 --directory _site
```

Abre <http://localhost:8080/>. La carpeta `_site/` contiene la web lista para publicar y `Hello_Kitty_Kit_de_Integracion.zip`, generado con las páginas, los recursos y las fuentes de modelado.

Para editar sin regenerar la descarga en cada cambio, también puedes servir directamente la carpeta del repositorio:

```bash
python3 -m http.server 8080
```

En ese modo la web y las demos funcionan; la descarga ZIP requiere el paso de construcción. El visor usa `fetch` para abrir los GLB: sírvelo por HTTP o HTTPS, en lugar de abrir el HTML con `file://`.

## Controles

| Pantalla | Acción |
| --- | --- |
| Apertura | Elegir entrada con sonido o sin sonido; omitir mediante el control visible o `Esc`. |
| Menús | Ratón, pantalla táctil o teclado; `Esc` vuelve o cierra la vista correspondiente. |
| Vestuario | `E` entra o sale de la taquilla. Arrastrar o usar las flechas cambia la mirada. `H` oculta o muestra la interfaz. Tocar la escena recupera los controles ocultos. |
| Visor | Arrastrar gira el modelo; la rueda ajusta la distancia. `1`–`7` seleccionan personajes, `R` centra y la barra espaciadora pausa o reanuda el clip. También hay controles visibles. |

Las opciones de sonido y movimiento reducido forman parte de la experiencia. El sonido de apertura requiere una acción del usuario; el visor pausa el renderizado de escenas mientras la pestaña no está visible.

## Modelos y archivos editables

Los personajes son **Hello Kitty, My Melody, Kuromi, Cinnamoroll, Pompompurin, Badtz-Maru y Keroppi**. Son recreaciones propias del proyecto a partir de sus diseños; no son modelos oficiales ni réplicas exactas de una malla original.

- `models/`: siete GLB de detalle.
- `models/lod/`: siete variantes de 28.000 triángulos.
- `source_models/Sweet_Nightmare_Characters.blend`: proyecto editable de Blender.
- `source_models/build_characters.py`: generación y exportación de los personajes.
- `MODELOS_MANIFEST.json`: medidas, triángulos, huesos y clips de cada exportación.

Cada personaje incluye un rig de 10 huesos y los clips `Idle`, `Walk` y `LookAround`. `Walk` se reproduce en el sitio: el controlador del juego debe desplazar al personaje. Los GLB usan metros, eje vertical `+Y`, orientación frontal `+Z` y origen en el suelo.

## Integración y estructura

Lee [INTEGRACION.md](INTEGRACION.md) para conectar `SweetNightmareMenu`, `SweetNightmareGraphics` y `SweetNightmareModels` con los sistemas del juego. [PROMPT_PARA_INTEGRAR.txt](PROMPT_PARA_INTEGRAR.txt) contiene un encargo preparado para continuar el trabajo en otro chat.

| Carpeta | Uso |
| --- | --- |
| `assets/css/` | Diseño de la web, apertura, menús, escena y visor. |
| `assets/js/` | Navegación, animaciones, audio, escena 3D y carga de modelos. |
| `assets/images/` | Portada y emblema aportados para el proyecto. |
| `assets/vendor/` | Copias locales de Three.js y utilidades del visor. |
| `models/` | Recursos GLB que utiliza la web y puede importar el juego. |
| `source_models/` | Fuentes editables y comprobaciones de las exportaciones. |
| `tools/build_site.py` | Construcción del sitio, ZIP y manifiesto de integridad, sin paquetes externos. |
| `.github/workflows/pages.yml` | Publicación del resultado en GitHub Pages. |

El flujo de publicación copia los archivos públicos a `_site/`, genera el ZIP y un `MANIFEST.json` con sus tamaños y hashes SHA-256. El ZIP y `_site/` se generan durante la construcción y no se duplican en Git.

Consulta [VERIFICACION.md](VERIFICACION.md) para el alcance real de las comprobaciones. No se han medido FPS en el equipo del usuario ni se ha probado una campaña que aún no está implementada.

## Créditos

**Proyecto y marca:** [Ruben’s Team Games](https://rubensteamgames.es). El emblema se incluye a partir del archivo proporcionado por el creador del proyecto.

**Personajes y marcas:** Hello Kitty y los demás personajes de Sanrio pertenecen a sus titulares. Este proyecto de fans no está afiliado a Sanrio y no presenta sus modelos como recursos oficiales. La inclusión de personajes, imágenes o marcas no concede permisos sobre derechos de terceros.

**Tecnología:** Three.js, GLTFLoader y OrbitControls; se conserva su aviso en [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt). Las referencias visuales de los personajes están documentadas en [REFERENCIAS.md](REFERENCIAS.md).
