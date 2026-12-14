# Modelos 3D de personajes — Sweet Nightmare

Este conjunto contiene siete **recreaciones 3D hechas para este proyecto a partir de referencias 2D oficiales**. Son modelos nuevos, no archivos originales de Sanrio ni réplicas certificadas. Las formas traseras, el volumen y la articulación se han interpretado para que funcionen como personajes tridimensionales.

## Archivos

- `models/hello_kitty.glb`
- `models/my_melody.glb`
- `models/kuromi.glb`
- `models/cinnamoroll.glb`
- `models/pompompurin.glb`
- `models/badtz_maru.glb`
- `models/keroppi.glb`
- `models/lod/*_lod.glb`: variantes reducidas para uso durante el juego; conservan los mismos nombres de clips y el esqueleto.
- `Sweet_Nightmare_Characters.blend`: fuente editable y escena de estudio. Cada personaje conserva su colección, malla, materiales, grupos de pesos y armature.
- `build_characters.py`: generador reproducible con Blender 4.3 o posterior.
- `manifest.json`: medidas, tamaños, materiales, triángulos y animaciones extraídos de los archivos exportados.
- `previews/preview_modelos.png`: render de estudio de los siete modelos reales.

Si estos archivos se trasladan a una carpeta `source_models/` dentro de otro paquete, el script genera sus salidas junto a su propia ubicación por defecto. También acepta `--output-dir RUTA` para escoger otra carpeta. No depende de una ruta de usuario fija.

## Coordenadas y articulación

Los GLB utilizan **metros**, **+Y hacia arriba** y **+Z como dirección frontal**. El origen está centrado en el suelo. La mayoría de personajes miden 1,50 m; Cinnamoroll mide 1,35 m y conserva sus orejas laterales anchas. El manifiesto ofrece las medidas exactas de cada versión.

En el archivo Blender los rigs están desplazados para componer el render de estudio. Los GLB se exportan antes de ese desplazamiento, centrados individualmente en el origen. Si reexportas manualmente desde Blender, devuelve primero el rig elegido a `(0, 0, 0)` y exporta sólo ese rig y su malla; el generador ya realiza esta separación.

Cada personaje tiene un skin y diez huesos: `Root`, `Body`, `Head`, `Arm.L`, `Arm.R`, `Leg.L`, `Leg.R`, `Ear.L`, `Ear.R` y `Tail`. Los grupos de pesos conservan las piezas rígidas del rostro junto a la cabeza. Las extremidades están articuladas; el cuello y las uniones se resuelven como un personaje estilizado. El cuerpo de Pompompurin usa una transición de pesos entre cuerpo y cabeza.

Las tres animaciones exportadas son:

| Clip | Duración | Uso |
| --- | ---: | --- |
| `Idle` | ≈3 s | Movimiento sutil en reposo. |
| `Walk` | ≈1 s | Ciclo de caminata en el sitio. |
| `LookAround` | ≈4 s | Mirada a ambos lados y regreso a la postura inicial. |

`Walk` **no desplaza al personaje por el mapa**. El juego receptor debe mover su controlador y ajustar la velocidad de reproducción a la velocidad de avance. Los modelos no incluyen IA, colisionadores, navegación, ataques ni animación de captura.

Los clips están en pistas NLA independientes. En la escena Blender se dejan silenciadas para que no se acumulen; activa una pista cuando quieras revisarla. En Three.js se reproducen con `AnimationMixer` y los clips recibidos de `GLTFLoader`.

## Materiales y rendimiento

Se utilizan materiales PBR opacos con colores sólidos y superficies suaves. Los GLB son autocontenidos y no necesitan texturas externas, Draco ni decodificadores especiales. Los detalles de caras, bigotes, lazos y emblemas son geometría real.

Para el juego, comienza con las variantes de `models/lod/`. Reserva las de mayor detalle para inspección cercana, selección de personaje o capturas. Revisa las siluetas y las articulaciones a las distancias reales de cámara antes de escoger la versión definitiva. Crea colisionadores simplificados propios en el motor; evita usar toda la malla visible como colisión dinámica.

## Reproducir

```bash
blender -b --factory-startup --python build_characters.py
```

Para generar y renderizar un personaje:

```bash
blender -b --factory-startup --python build_characters.py -- --only hello_kitty --render
```

El generador guarda los archivos junto a sí mismo. Una ejecución parcial vuelve a crear la escena Blender y el manifiesto con los personajes seleccionados; ejecútalo sin `--only` para reconstruir el conjunto completo.

Puedes añadir `--no-render` para exportar sin ejecutar el render de estudio, o `--output-dir ./salida` para elegir la carpeta de destino. Las opciones se escriben después del separador `--` de Blender.

`validation.json` registra la comprobación de los 14 archivos exportados: cabeceras GLB, índices de geometría, coordenadas finitas, normalización de pesos, huesos y tiempos de animación. Las variantes LOD mantienen exactamente 28.000 triángulos por personaje.

## Referencias visuales

Se consultaron las ilustraciones de las páginas oficiales siguientes para comparar siluetas, accesorios y colores:

- [Hello Kitty](https://www.sanrio.co.jp/characters/hellokitty/)
- [My Melody](https://www.sanrio.co.jp/characters/mymelody/)
- [Kuromi](https://www.sanrio.co.jp/characters/kuromi/)
- [Cinnamoroll](https://www.sanrio.co.jp/characters/cinnamon/)
- [Pompompurin](https://www.sanrio.co.jp/characters/pompompurin/)
- [Badtz-Maru](https://www.sanrio.co.jp/characters/badtzmaru/)
- [Keroppi](https://www.sanrio.co.jp/characters/keroppi/)

Los personajes y sus nombres pertenecen a Sanrio. Este material es una interpretación no oficial para el fangame; no implica afiliación ni autorización de Sanrio.
