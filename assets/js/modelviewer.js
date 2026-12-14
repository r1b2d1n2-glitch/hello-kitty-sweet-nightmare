(() => {
  'use strict';

  const {THREE, GLTFLoader, OrbitControls} = SNViewerDeps;
  const $ = id => document.getElementById(id);
  const stage = $('stage'), canvas = $('canvas');
  const labels = {Idle: 'Reposo', Walk: 'Caminar', LookAround: 'Mirar alrededor'};
  const roster = Object.values(window.SN_MODEL_DATA || {});
  const events = new AbortController();
  const on = (target, event, callback) => target.addEventListener(event, callback, {signal: events.signal});
  let index = 0, model = null, mixer = null, action = null, skeletonHelper = null;
  let currentBytes = null, currentEntry = null, loadController = null, token = 0;
  let disposed = false, paused = false, wire = false, showSkeleton = false, rotating = false;
  let lightMode = 'studio', modelHeight = 1.5, modelWidth = 1.2, modelDepth = .65, currentView = 'quarter';
  let loading = false, loadError = null, raf = 0, toastTimer = 0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d7cedc');
  scene.fog = new THREE.Fog('#d7cedc', 12, 26);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false});
  } catch (error) {
    $('loading').textContent = 'El visor necesita WebGL. Activa la aceleración gráfica del navegador.';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const camera = new THREE.PerspectiveCamera(33, 1, .02, 60);
  camera.position.set(2.4, 1.7, 4.3);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = .075;
  controls.target.set(0, .85, 0);
  controls.minDistance = 1.2;
  controls.maxDistance = 8;
  controls.maxPolarAngle = Math.PI * .49;
  controls.autoRotateSpeed = .65;
  controls.enablePan = false;

  const ambient = new THREE.HemisphereLight('#fff8f1', '#a89cb7', 2.4);
  scene.add(ambient);
  const key = new THREE.DirectionalLight('#fff7ed', 3.2);
  key.position.set(-3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left: -3, right: 3, top: 4, bottom: -2, near: .1, far: 15});
  key.shadow.bias = -.0002;
  key.shadow.normalBias = .025;
  scene.add(key);
  const fill = new THREE.DirectionalLight('#bfb8ff', 1.2);
  fill.position.set(5, 2, 2);
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#f0bfd7', 2.5);
  rim.position.set(1, 4, -4);
  scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({color: '#c7becd', roughness: 1}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.018;
  floor.receiveShadow = true;
  scene.add(floor);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.37, 1.42, .09, 96), new THREE.MeshStandardMaterial({color: '#ded5e2', roughness: .7, metalness: .03}));
  pedestal.position.y = -.05;
  pedestal.receiveShadow = true;
  scene.add(pedestal);
  const grid = new THREE.GridHelper(8, 32, '#a390af', '#bbaec4');
  grid.position.y = .003;
  grid.visible = false;
  grid.material.transparent = true;
  grid.material.opacity = .35;
  scene.add(grid);

  const displayRoot = new THREE.Group();
  scene.add(displayRoot);
  const loader = new GLTFLoader();
  const clock = new THREE.Clock();

  function toast(text) {
    if (disposed) return;
    $('live').textContent = text;
    $('live').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('live').classList.remove('visible'), 2200);
  }
  function number(n) { return new Intl.NumberFormat('es-ES').format(n); }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.round(n / 1024) + ' KB'; }

  // Solo se solicita el GLB seleccionado. Al cambiar de personaje se cancela
  // la petición anterior; los archivos importados se conservan en memoria local.
  async function bytesOf(entry, signal) {
    if (entry.buffer instanceof ArrayBuffer) return entry.buffer;
    if (!entry.url) throw new Error('El catálogo no contiene la ruta del modelo.');
    const response = await fetch(new URL(entry.url, document.baseURI), {signal, cache: 'force-cache'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.arrayBuffer();
  }

  function renderRoster() {
    const nav = $('roster');
    nav.replaceChildren();
    roster.forEach((entry, i) => {
      const button = document.createElement('button');
      button.className = 'model-button' + (i === index ? ' active' : '');
      button.dataset.model = entry.id;
      button.setAttribute('aria-pressed', String(i === index));
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.setProperty('--swatch', entry.color || '#e4c9d7');
      const name = document.createElement('span');
      name.className = 'model-name';
      name.textContent = entry.name;
      const order = document.createElement('span');
      order.className = 'model-index';
      order.textContent = String(i + 1).padStart(2, '0');
      button.append(swatch, name, order);
      // Estos nodos se eliminan al cambiar de selección; no se registran en
      // el AbortSignal global para que puedan liberarse sin retener listeners.
      button.addEventListener('click', () => selectModel(i));
      nav.append(button);
    });
    const selected = nav.querySelector('.active');
    if (selected && nav.scrollWidth > nav.clientWidth) {
      const left = selected.offsetLeft - nav.offsetLeft;
      if (left < nav.scrollLeft || left + selected.offsetWidth > nav.scrollLeft + nav.clientWidth) {
        nav.scrollLeft = Math.max(0, left - (nav.clientWidth - selected.offsetWidth) / 2);
      }
    }
  }

  function disposeTree(root) {
    const geometries = new Set(), materials = new Set(), textures = new Set(), skeletons = new Set();
    root.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.skeleton) skeletons.add(object.skeleton);
      if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
    });
    materials.forEach(material => {
      for (const value of Object.values(material)) if (value && value.isTexture) textures.add(value);
      material.dispose();
    });
    geometries.forEach(geometry => geometry.dispose());
    textures.forEach(texture => texture.dispose());
    skeletons.forEach(skeleton => skeleton.dispose());
  }

  function disposeCurrent() {
    if (skeletonHelper) {
      scene.remove(skeletonHelper);
      disposeTree(skeletonHelper);
      skeletonHelper = null;
    }
    if (mixer) {
      mixer.stopAllAction();
      if (model) mixer.uncacheRoot(model);
    }
    if (model) {
      displayRoot.remove(model);
      disposeTree(model);
    }
    model = null;
    mixer = null;
    action = null;
    currentBytes = null;
    currentEntry = null;
  }

  function setView(view = 'quarter') {
    if (disposed) return false;
    currentView = ['front', 'quarter', 'back'].includes(view) ? view : 'quarter';
    const h = modelHeight;
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov) * .5);
    const width = currentView === 'quarter' ? modelWidth * .92 + modelDepth * .42 : modelWidth;
    const distance = Math.max(2.6, h * 1.35 / (2 * halfFov), width * 1.3 / (2 * halfFov * camera.aspect));
    controls.maxDistance = Math.max(8, distance * 1.8);
    const targetY = h * .50;
    controls.target.set(0, targetY, 0);
    if (currentView === 'front') camera.position.set(0, targetY + .06, distance);
    else if (currentView === 'back') camera.position.set(0, targetY + .06, -distance);
    else camera.position.set(distance * .42, targetY + h * .25, distance * .91);
    controls.update();
    document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === currentView));
    return true;
  }

  function setLoading(message, failed = false) {
    const overlay = $('loading');
    overlay.hidden = false;
    overlay.replaceChildren();
    const wrapper = document.createElement('div');
    const text = document.createElement('p');
    text.className = 'load-message';
    text.textContent = message;
    wrapper.append(text);
    if (failed) {
      const retry = document.createElement('button');
      retry.className = 'load-retry';
      retry.textContent = 'Reintentar';
      retry.addEventListener('click', () => selectModel(index));
      wrapper.append(retry);
    }
    overlay.append(wrapper);
  }

  function mountModel(gltf, binary, entry) {
    disposeCurrent();
    model = gltf.scene;
    currentBytes = binary;
    currentEntry = entry;
    displayRoot.add(model);
    scene.updateMatrixWorld(true);
    model.traverse(object => {
      if (object.isSkinnedMesh) {
        object.skeleton.update();
        object.computeBoundingBox();
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const dimensions = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    if (box.isEmpty() || ![dimensions.x, dimensions.y, dimensions.z].every(Number.isFinite)) throw new Error('El archivo no contiene geometría visible.');
    modelHeight = Math.max(dimensions.y, .01);
    modelWidth = Math.max(dimensions.x, .01);
    modelDepth = Math.max(dimensions.z, .01);
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= box.min.y;
    pedestal.scale.setScalar(Math.max(1, dimensions.x / 2.5));
    const bones = new Set(), materials = new Set();
    let triangles = 0;
    model.traverse(object => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        triangles += (object.geometry.index ? object.geometry.index.count : object.geometry.attributes.position.count) / 3;
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => {
          materials.add(material);
          material.wireframe = wire;
        });
      }
      if (object.isBone) bones.add(object.uuid);
    });
    skeletonHelper = new THREE.SkeletonHelper(model);
    skeletonHelper.visible = showSkeleton;
    scene.add(skeletonHelper);
    $('skeleton').disabled = bones.size === 0;
    $('triangles').textContent = number(Math.round(triangles));
    $('materials').textContent = materials.size;
    $('bones').textContent = bones.size;
    $('height').textContent = modelHeight.toFixed(2) + ' m';
    $('size').textContent = size(binary.byteLength);
    mixer = new THREE.AnimationMixer(model);
    mixer.timeScale = paused ? 0 : Number($('speed').value);
    const clips = gltf.animations;
    model.userData.clips = clips;
    const select = $('clip');
    select.replaceChildren();
    clips.forEach((clip, i) => {
      const option = document.createElement('option');
      option.value = i;
      option.textContent = labels[clip.name] || clip.name;
      select.append(option);
    });
    if (!clips.length) {
      const option = document.createElement('option');
      option.textContent = 'Sin animaciones';
      select.append(option);
    }
    select.disabled = !clips.length;
    $('play').disabled = !clips.length;
    $('speed').disabled = !clips.length;
    $('animation-note').textContent = clips.length ? clips.length + ' clips incluidos en el GLB.' : 'Este archivo contiene una pose estática.';
    loading = false;
    loadError = null;
    if (clips.length) playClip(0);
    setView('quarter');
    $('loading').hidden = true;
    $('download').disabled = false;
    window.dispatchEvent(new CustomEvent('sn:model', {detail: {
      id: entry.id, name: entry.name, triangles, bones: bones.size, materials: materials.size,
      height: modelHeight, animations: clips.map(clip => clip.name)
    }}));
  }

  function selectModel(which) {
    const selected = typeof which === 'number' ? which : roster.findIndex(entry => entry.id === which);
    if (!Number.isInteger(selected) || selected < 0 || selected >= roster.length || disposed) return false;
    if (loadController) loadController.abort();
    loadController = new AbortController();
    const signal = loadController.signal, mine = ++token;
    index = selected;
    const entry = roster[index];
    loading = true;
    loadError = null;
    setLoading('ABRIENDO ' + entry.name.toUpperCase() + '…');
    $('download').disabled = true;
    $('clip').disabled = true;
    $('play').disabled = true;
    $('speed').disabled = true;
    renderRoster();
    $('model-title').textContent = entry.name;
    $('model-counter').textContent = 'PERSONAJE ' + String(index + 1).padStart(2, '0') + ' / ' + String(roster.length).padStart(2, '0');
    (async () => {
      let gltf;
      try {
        const binary = await bytesOf(entry, signal);
        if (mine !== token || disposed) return;
        if (binary.byteLength < 12 || new DataView(binary).getUint32(0, true) !== 0x46546c67) throw new Error('Archivo GLB inválido.');
        gltf = await loader.parseAsync(binary, '');
        if (mine !== token || disposed) {
          disposeTree(gltf.scene);
          return;
        }
        mountModel(gltf, binary, entry);
      } catch (error) {
        if (mine !== token || disposed || error.name === 'AbortError') return;
        if (gltf) {
          if (model === gltf.scene) disposeCurrent();
          else disposeTree(gltf.scene);
        }
        loading = false;
        loadError = location.protocol === 'file:' && !entry.buffer
          ? 'Abre este visor desde GitHub Pages o un servidor local. También puedes abrir un archivo GLB con el botón del catálogo.'
          : 'No se pudo cargar ' + entry.name + '. Comprueba la conexión o abre otro archivo GLB.';
        setLoading(loadError, true);
        window.dispatchEvent(new CustomEvent('sn:model-error', {detail: {id: entry.id, message: loadError}}));
      }
    })();
    // Conserva el contrato del kit: true indica que la selección se inició.
    // Espera al evento sn:model o getState().ready para usar el nuevo modelo.
    return true;
  }

  function playClip(which) {
    if (!model || !mixer || disposed || loading) return false;
    const clips = model.userData.clips || [];
    const clip = typeof which === 'string' ? clips.find(item => item.name === which) : clips[Number(which)];
    if (!clip) return false;
    const next = mixer.clipAction(clip).reset().setLoop(THREE.LoopRepeat, Infinity);
    if (action && action !== next) {
      next.play();
      action.crossFadeTo(next, .25, false);
    } else next.play();
    action = next;
    $('clip').value = String(clips.indexOf(clip));
    return true;
  }

  function setLight(mode) {
    if (disposed) return false;
    lightMode = mode === 'night' ? 'night' : 'studio';
    const night = lightMode === 'night';
    document.body.classList.toggle('night', night);
    scene.background.set(night ? '#191421' : '#d7cedc');
    scene.fog.color.copy(scene.background);
    ambient.color.set(night ? '#7976ac' : '#fff8f1');
    ambient.intensity = night ? 1.0 : 2.4;
    key.color.set(night ? '#f59dbb' : '#fff7ed');
    key.intensity = night ? 2.8 : 3.2;
    fill.color.set(night ? '#8bcbfa' : '#bfb8ff');
    fill.intensity = night ? 2.5 : 1.2;
    rim.color.set(night ? '#d883c7' : '#f0bfd7');
    rim.intensity = night ? 3 : 2.5;
    floor.material.color.set(night ? '#272031' : '#c7becd');
    pedestal.material.color.set(night ? '#39303f' : '#ded5e2');
    document.querySelectorAll('[data-light]').forEach(button => button.classList.toggle('active', button.dataset.light === lightMode));
    return true;
  }

  function setWire(value) {
    if (disposed) return false;
    wire = !!value;
    $('wire').setAttribute('aria-pressed', String(wire));
    if (model) model.traverse(object => {
      if (object.isMesh) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => { material.wireframe = wire; });
    });
    return true;
  }

  function download() {
    if (!currentBytes || !currentEntry || disposed || loading || loadError) return false;
    const url = URL.createObjectURL(new Blob([currentBytes], {type: 'model/gltf-binary'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = currentEntry.filename || currentEntry.id + '.glb';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  }

  function resize() {
    if (disposed) return;
    const width = Math.max(stage.clientWidth, 1), height = Math.max(stage.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (model) setView(currentView);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  function render() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), .05);
    if (!document.hidden) {
      if (mixer) mixer.update(delta);
      controls.update();
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(render);
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    token++;
    if (loadController) loadController.abort();
    events.abort();
    cancelAnimationFrame(raf);
    clearTimeout(toastTimer);
    clock.stop();
    resizeObserver.disconnect();
    controls.dispose();
    disposeCurrent();
    disposeTree(scene);
    scene.clear();
    renderer.dispose();
    for (const entry of roster) delete entry.buffer;
  }
  function onKey(event) {
    if (/input|select|button|a/i.test(event.target.tagName) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'r' || event.key === 'R') setView();
    else if (/^[1-7]$/.test(event.key)) selectModel(Number(event.key) - 1);
    else if (event.key === ' ') { event.preventDefault(); $('play').click(); }
  }

  on($('clip'), 'change', event => playClip(Number(event.target.value)));
  on($('play'), 'click', () => {
    paused = !paused;
    if (mixer) mixer.timeScale = paused ? 0 : Number($('speed').value);
    $('play').textContent = paused ? '▶' : 'Ⅱ';
    $('play').setAttribute('aria-label', paused ? 'Reproducir animación' : 'Pausar animación');
    $('play').title = paused ? 'Reproducir animación' : 'Pausar animación';
  });
  on($('speed'), 'input', event => {
    $('speed-value').textContent = event.target.value + '×';
    if (mixer && !paused) mixer.timeScale = Number(event.target.value);
  });
  on($('rotate'), 'click', () => {
    rotating = !rotating;
    controls.autoRotate = rotating;
    $('rotate').setAttribute('aria-pressed', String(rotating));
  });
  on($('reset'), 'click', () => setView());
  document.querySelectorAll('[data-view]').forEach(button => on(button, 'click', () => setView(button.dataset.view)));
  document.querySelectorAll('[data-light]').forEach(button => on(button, 'click', () => setLight(button.dataset.light)));
  on($('wire'), 'click', () => setWire(!wire));
  on($('skeleton'), 'click', () => {
    showSkeleton = !showSkeleton;
    if (skeletonHelper) skeletonHelper.visible = showSkeleton;
    $('skeleton').setAttribute('aria-pressed', String(showSkeleton));
  });
  on($('grid'), 'click', () => {
    grid.visible = !grid.visible;
    $('grid').setAttribute('aria-pressed', String(grid.visible));
  });
  on($('download'), 'click', download);
  on($('import-button'), 'click', () => $('import-file').click());
  on($('import-file'), 'change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) { toast('Selecciona un archivo GLB.'); return; }
    try {
      const buffer = await file.arrayBuffer();
      if (disposed) return;
      if (buffer.byteLength < 12 || new DataView(buffer).getUint32(0, true) !== 0x46546c67) {
        toast('El archivo no es un GLB válido.');
        return;
      }
      roster.push({id: 'local-' + Date.now() + '-' + roster.length, name: file.name.replace(/\.glb$/i, ''), filename: file.name, buffer, color: '#a9c1d4'});
      selectModel(roster.length - 1);
    } catch (error) {
      toast('No se pudo leer este archivo. Vuelve a seleccionarlo.');
    }
  });
  on(window, 'keydown', onKey);
  on(window, 'pagehide', event => { if (!event.persisted) destroy(); });

  window.SweetNightmareModels = Object.freeze({
    selectModel, playClip, setLight, setWireframe: setWire, resetView: setView, download, destroy,
    getState: () => ({
      id: roster[index]?.id, ready: !!model && !loading && !loadError && !disposed,
      loading: loading && !disposed, error: loadError,
      clip: !loading && !loadError ? action?.getClip().name || null : null,
      light: lightMode, wireframe: wire,
      animations: !loading && !loadError ? model?.userData.clips?.map(clip => clip.name) || [] : []
    })
  });
  resize();
  renderRoster();
  if (roster.length) selectModel(0);
  else setLoading('No hay modelos en el catálogo. Abre un archivo GLB desde el panel.');
  render();
})();
