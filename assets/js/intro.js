/* Sweet Nightmare — apertura y contenedor de la experiencia.
   Sin bibliotecas, sonido bajo gesto del usuario, navegación local y misma procedencia.
   API: SweetNightmareIntro.start({sound, reducedMotion}), skip(), replay(),
        setSound(boolean), open('menu'|'demo'|'models'), getState(), destroy().
   Eventos: sn:intro (cambio de fase), sn:intro:complete, sn:experience.
   El contenido interactivo sólo se carga después de entrar o saltar la introducción.
*/
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body;
  const entry = $('entry');
  const cinema = $('cinema');
  const frame = $('game-frame');
  const host = $('game-host');
  const transition = $('scene-transition');
  const canvas = $('dust');
  const ctx = canvas.getContext('2d');
  const aborter = new AbortController();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pages = Object.freeze({menu:'01_menu_y_interfaces.html',demo:'02_graficos_y_taquillas.html',models:'03_visor_modelos.html'});
  const sceneNames = {menu:'MENÚ · EXPERIENCIA EN DESARROLLO',demo:'VESTUARIO 07 · DEMO INTERACTIVA',models:'ARCHIVO · MODELOS 3D'};
  const titles = {menu:'Al otro lado.',demo:'No hagas ruido.',models:'Caras conocidas.'};
  const descriptions = {menu:'Abriendo el menú de la experiencia…',demo:'Preparando las taquillas y la iluminación…',models:'Abriendo el archivo de personajes…'};
  const durationNormal = 13800;
  const durationReduced = 2700;
  let state = 'consent';
  let phase = 'waiting';
  let elapsed = 0;
  let duration = durationNormal;
  let muted = true;
  let reduced = media.matches;
  let manuallyReduced = false;
  let destroyed = false;
  let pendingScene = 'menu';
  let loadToken = 0;
  let loadTimer = 0;
  let fadeTimer = 0;
  let raf = 0;
  let lastFrame = 0;
  let dustTime = 0;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let childCleanup = () => {};
  let syncingSettings = false;
  const fired = new Set();

  // All voices pass through one bounded master and a compressor. There is no
  // autoplay, remote audio, microphone use or dynamically generated speech.
  class IntroSound {
    constructor() {
      this.context = null;
      this.master = null;
      this.voices = new Set();
      this.ambient = false;
      this.enabled = false;
      this.noiseBuffer = null;
    }
    unlock() {
      if (!this.context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return false;
        this.context = new Audio();
        this.master = this.context.createGain();
        this.master.gain.value = 0;
        const compressor = this.context.createDynamicsCompressor();
        compressor.threshold.value = -21;
        compressor.knee.value = 18;
        compressor.ratio.value = 7;
        compressor.attack.value = .004;
        compressor.release.value = .32;
        this.master.connect(compressor);
        compressor.connect(this.context.destination);
        const count = this.context.sampleRate * 2;
        const buffer = this.context.createBuffer(1, count, this.context.sampleRate);
        const data = buffer.getChannelData(0);
        let previous = 0;
        for (let i=0; i<count; i++) {
          previous = (previous + (Math.random()*2-1)*.025)/1.025;
          data[i] = previous*3.4 + (Math.random()*2-1)*.045;
        }
        this.noiseBuffer = buffer;
      }
      if (this.context.state === 'suspended' && !document.hidden) {
        this.context.resume().catch(() => {
          $('announcement').textContent = 'El navegador ha pausado el audio. Puedes continuar sin sonido.';
        });
      }
      return true;
    }
    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (this.enabled && !this.unlock()) return false;
      if (this.context && this.context.state !== 'closed') {
        this.master.gain.cancelScheduledValues(this.context.currentTime);
        this.master.gain.setTargetAtTime(this.enabled ? .32 : 0, this.context.currentTime, .045);
      }
      return true;
    }
    chain(source, processors, gain, pan, attack, length) {
      if (!this.context || this.context.state === 'closed') return;
      const now = this.context.currentTime;
      const amp = this.context.createGain();
      const panner = this.context.createStereoPanner ? this.context.createStereoPanner() : this.context.createGain();
      if (panner.pan) panner.pan.value = pan || 0;
      const peak = Math.min(.25, Math.max(.001, gain));
      const ramp = Math.min(attack || .02, length*.45);
      amp.gain.setValueAtTime(.0001, now);
      amp.gain.exponentialRampToValueAtTime(peak, now+ramp);
      amp.gain.exponentialRampToValueAtTime(.0001, now+length);
      let output = source;
      processors.forEach(node => {output.connect(node);output=node;});
      output.connect(amp);amp.connect(panner);panner.connect(this.master);
      const voice = {source,nodes:[...processors,amp,panner]};
      this.voices.add(voice);
      source.onended = () => {
        try {source.disconnect();voice.nodes.forEach(node=>node.disconnect());} catch (_) {}
        this.voices.delete(voice);
      };
      source.start(now);source.stop(now+length+.035);
    }
    tone(frequency, length, gain, pan=0, type='sine', endingFrequency=frequency, attack=.018) {
      if (!this.context || !this.enabled) return;
      const source = this.context.createOscillator();
      source.type=type;
      source.frequency.setValueAtTime(frequency,this.context.currentTime);
      if (endingFrequency!==frequency) source.frequency.exponentialRampToValueAtTime(endingFrequency,this.context.currentTime+length);
      this.chain(source,[],gain,pan,attack,length);
    }
    noise(length,gain,frequency,pan=0,q=.8,attack=.03) {
      if (!this.context || !this.enabled) return;
      const source = this.context.createBufferSource();
      source.buffer=this.noiseBuffer;source.loop=true;
      const filter=this.context.createBiquadFilter();filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=q;
      this.chain(source,[filter],gain,pan,attack,length);
    }
    startAmbient() {
      if (this.ambient || !this.enabled || !this.context) return;
      this.ambient=true;
      this.tone(49.2,17,.072,-.2,'sine',46.1,1.3);
      this.tone(73.5,16,.022,.2,'sine',70.1,1.7);
      this.noise(17,.025,310,-.18,.7,1.6);
    }
    chime(frequency,pan) {
      this.tone(frequency,2.4,.045,pan,'sine',frequency*.996,.008);
      this.tone(frequency*2.013,1.3,.011,-pan,'sine',frequency*2.003,.009);
      this.tone(frequency*.998,2,.014,pan,'triangle',frequency*.994,.012);
    }
    knock(pan=0,heavy=false) {
      this.tone(heavy?88:128,.31,heavy?.2:.15,pan,'sine',heavy?35:53,.006);
      this.noise(.17,.115,heavy?380:720,pan,1.2,.004);
    }
    heartbeat() {
      this.tone(76,.24,.14,-.12,'sine',41,.012);
      this.noise(.2,.018,180,.1,.7,.01);
    }
    scrape() {
      this.noise(1.7,.095,1260,-.28,5,.3);
      this.tone(192,1.9,.016,.3,'triangle',137,.3);
      this.noise(2,.07,470,.13,1.6,.6);
    }
    presence() {
      this.stop();
      this.tone(143,1,.21,0,'sawtooth',39,.009);
      this.tone(54,.95,.18,.1,'sine',28,.006);
      this.tone(233,.66,.036,-.1,'triangle',146,.012);
      this.noise(.82,.19,620,-.12,1,.007);
    }
    stop() {
      this.voices.forEach(voice => {
        try {voice.source.stop();voice.source.disconnect();voice.nodes.forEach(node=>node.disconnect());} catch (_) {}
      });
      this.voices.clear();this.ambient=false;
    }
    visibility() {
      if (!this.context || this.context.state === 'closed') return;
      if (document.hidden) this.context.suspend().catch(()=>{});
      else if(this.enabled) this.context.resume().catch(()=>{});
    }
    destroy() {
      this.stop();
      if(this.context && this.context.state!=='closed') this.context.close().catch(()=>{});
    }
  }
  const sound = new IntroSound();

  function on(target,type,callback,options={}) {
    target.addEventListener(type,callback,{...options,signal:aborter.signal});
  }
  function announce(message) {$('announcement').textContent=message;}
  function getState() {
    return {state,phase,elapsed:Math.round(elapsed),duration,muted,reducedMotion:reduced,scene:pendingScene,disposed:destroyed};
  }
  function emit(type,detail) {window.dispatchEvent(new CustomEvent(type,{detail}));}
  function setState(next) {
    state=next;body.dataset.state=next;
    const inOpening=next==='consent'||next==='playing';
    $('skip-intro').hidden=!inOpening;
    $('menu-button').hidden=inOpening;
    $('replay-button').hidden=inOpening;
    $('menu-button').disabled=next==='loading';
    $('replay-button').disabled=next==='loading';
    cinema.inert=!inOpening;
    document.querySelector('.skip-link').href=inOpening?'#entry-title':'#game-frame';
    document.querySelector('.skip-link').textContent=inOpening?'Ir al contenido':'Ir a la experiencia';
    if(!inOpening) $('shell-label').textContent=sceneNames[pendingScene];
    else $('shell-label').textContent='SWEET PARADISE · CINTA 01';
  }
  function setReduced(value,manual=true) {
    reduced=Boolean(value);manuallyReduced=manual;
    body.classList.toggle('reduced-motion',reduced);
    $('motion-toggle').checked=reduced;
    $('entry-duration').textContent=reduced?'INTRODUCCIÓN BREVE · 3 SEGUNDOS':'INTRODUCCIÓN DE TERROR · 14 SEGUNDOS';
    if(reduced && ctx)ctx.clearRect(0,0,canvasWidth,canvasHeight);
    if(state==='playing'){
      duration=reduced?durationReduced:durationNormal;
      if(reduced)sound.stop();
    }
  }
  function syncChildSettings() {
    try {
      const child=frame.contentWindow;
      if(child && child.SweetNightmareMenu){
        syncingSettings=true;
        child.SweetNightmareMenu.setSettings({muted,reducedMotion:reduced});
        syncingSettings=false;
      }
      if(child && child.SweetNightmareGraphics) child.SweetNightmareGraphics.setEffects({reducedMotion:reduced});
    } catch (_) {syncingSettings=false;}
  }
  function setSound(enabled,propagate=true) {
    if(destroyed)return false;
    muted=!Boolean(enabled);
    let available=true;
    try {available=sound.setEnabled(!muted);} catch (_) {available=false;}
    if(!available && !muted){muted=true;announce('El audio no está disponible en este navegador. La introducción continuará sin sonido.');}
    body.classList.toggle('sound-enabled',!muted);
    $('sound-button').setAttribute('aria-pressed',String(!muted));
    $('sound-button').setAttribute('aria-label',muted?'Activar sonido':'Silenciar sonido');
    $('sound-button').title=muted?'Activar sonido':'Silenciar sonido';
    $('sound-label').textContent=muted?'Sin sonido':'Con sonido';
    if(!muted && state==='playing' && !reduced) sound.startAmbient();
    if(propagate)syncChildSettings();
    return !muted;
  }
  function setPhase(next) {
    if(next===phase)return;
    phase=next;body.dataset.phase=next;
    const caption=$('cinematic-caption');
    const sub=$('caption-sub');
    const captions={
      corridor:['El parque estaba vacío.','23:59 · VESTUARIO 07'],
      approach:['Entonces, oíste tu nombre.','AL OTRO LADO DE LA PUERTA.'],
      door:['No abras.','YA SABE QUE ESTÁS AQUÍ.']
    };
    caption.textContent=captions[next]?.[0]||'';
    sub.textContent=captions[next]?.[1]||'';
    if(next==='signature')announce('Ruben’s Team Games presenta Sweet Nightmare. Puedes saltar la introducción con Escape.');
    if(next==='corridor')announce('El parque estaba vacío. Un pasillo de taquillas, iluminado por una luz roja.');
    if(next==='door')announce('No abras. La taquilla se entreabre; algo se mueve dentro.');
    if(next==='title')announce('Hello Kitty: Sweet Nightmare. Te estaba esperando.');
    emit('sn:intro',getState());
  }

  const cues=[
    [1050,()=>sound.chime(523.25,-.35)],
    [2150,()=>sound.chime(622.25,.25)],
    [3040,()=>sound.chime(587.33,-.1)],
    [4400,()=>sound.noise(3.2,.065,430,.3,1.4,.8)],
    [6100,()=>sound.knock(-.4)],
    [6550,()=>sound.knock(.25)],
    [7160,()=>sound.knock(-.1,true)],
    [7550,()=>sound.heartbeat()],
    [7900,()=>sound.heartbeat()],
    [8320,()=>sound.scrape()],
    [9040,()=>sound.noise(.75,.11,970,.5,2,.16)],
    [9580,()=>sound.stop()],
    [9840,()=>sound.presence()],
    [10700,()=>sound.stop()],
    [11540,()=>sound.chime(261.63,0)]
  ];
  function updateSequence() {
    if(reduced){
      setPhase(elapsed<1200?'signature':'title');
    }else{
      const next=elapsed<3600?'signature':elapsed<4300?'silence':elapsed<6000?'corridor':elapsed<8300?'approach':elapsed<9800?'door':elapsed<10650?'presence':elapsed<11250?'dark':'title';
      setPhase(next);
      cues.forEach((cue,i)=>{if(elapsed>=cue[0]&&!fired.has(i)){fired.add(i);cue[1]();}});
    }
    $('intro-progress').style.transform='scaleX('+Math.min(1,elapsed/duration).toFixed(4)+')';
    const seconds=Math.floor(elapsed/1000);
    const tapeFrame=Math.floor(elapsed%1000/1000*24);
    $('tape-time').textContent='00:'+String(seconds).padStart(2,'0')+':'+String(tapeFrame).padStart(2,'0');
    if(elapsed>=duration)finishIntro('completed');
  }
  function start(options={}) {
    if(destroyed)return false;
    loadToken++;clearTimeout(loadTimer);clearTimeout(fadeTimer);
    childCleanup();childCleanup=()=>{};
    destroyChild();frame.removeAttribute('src');
    host.hidden=true;host.classList.remove('ready');host.inert=true;
    transition.hidden=true;transition.classList.remove('is-leaving');
    entry.inert=true;
    if(typeof options.reducedMotion==='boolean')setReduced(options.reducedMotion);
    elapsed=0;duration=reduced?durationReduced:durationNormal;fired.clear();
    sound.stop();setState('playing');phase='waiting';body.dataset.phase='waiting';
    setSound(options.sound===undefined?!muted:Boolean(options.sound),false);
    if(!muted&&!reduced)sound.startAmbient();
    setPhase('signature');
    $('skip-intro').focus({preventScroll:true});
    lastFrame=performance.now();
    if(!raf)raf=requestAnimationFrame(tick);
    return true;
  }
  function finishIntro(reason) {
    if(destroyed || (state!=='playing'&&state!=='consent'))return false;
    sound.stop();
    emit('sn:intro:complete',{reason,elapsed:Math.round(elapsed),reducedMotion:reduced});
    openScene('menu');
    return true;
  }
  function destroyChild() {
    try {
      const child=frame.contentWindow;
      if(child?.SweetNightmareMenu)child.SweetNightmareMenu.destroy();
      if(child?.SweetNightmareGraphics)child.SweetNightmareGraphics.destroy();
      if(child?.SweetNightmareModels)child.SweetNightmareModels.destroy();
    } catch (_) {}
  }
  function openScene(scene) {
    if(destroyed || !Object.hasOwn(pages,scene))return false;
    const token=++loadToken;
    clearTimeout(loadTimer);clearTimeout(fadeTimer);
    sound.stop();childCleanup();childCleanup=()=>{};destroyChild();
    pendingScene=scene;setState('loading');entry.inert=true;
    transition.hidden=false;transition.classList.remove('is-leaving');
    $('loading-title').textContent=titles[scene];$('loading-copy').textContent=descriptions[scene];
    $('retry-button').hidden=true;
    host.hidden=false;host.inert=true;host.classList.remove('ready');
    frame.tabIndex=-1;
    frame.title=scene==='demo'?'Sweet Nightmare: demo 3D del vestuario':scene==='models'?'Sweet Nightmare: visor de siete modelos 3D':'Sweet Nightmare: menú de la experiencia';
    frame.src=pages[scene];
    announce(descriptions[scene]);
    loadTimer=window.setTimeout(()=>{
      if(token!==loadToken || state!=='loading')return;
      $('loading-copy').textContent='La escena está tardando más de lo esperado. Puedes volver a intentarlo.';
      $('retry-button').hidden=false;
    },14000);
    return true;
  }
  function onFrameLoad() {
    if(destroyed || state!=='loading')return;
    const token=loadToken;
    let child;
    try {
      child=frame.contentWindow;
      if(!child || !child.location.pathname.endsWith('/'+pages[pendingScene]))return;
    } catch (_) {
      $('loading-copy').textContent='Abre esta web mediante un servidor local o GitHub Pages para conectar el menú con la demo.';
      $('retry-button').hidden=false;
      return;
    }
    clearTimeout(loadTimer);
    const listeners=[];
    const listen=(target,type,fn,options)=>{target.addEventListener(type,fn,options);listeners.push(()=>target.removeEventListener(type,fn,options));};
    listen(child,'sn:action',event=>{
      const action=event.detail?.action;
      if(['start-game','continue','show-graphics'].includes(action)){
        event.preventDefault();
        openScene('demo');
      }else if(action==='return-menu'){
        event.preventDefault();
        child.SweetNightmareMenu?.open('main');
      }
    });
    listen(child.document,'click',event=>{
      if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      const anchor=event.target.closest('a[href]');
      if(!anchor || anchor.hasAttribute('download'))return;
      const target=new URL(anchor.href,child.location.href);
      if(target.origin!==window.location.origin)return;
      const scene=Object.keys(pages).find(key=>target.pathname.endsWith('/'+pages[key]));
      if(scene){event.preventDefault();event.stopPropagation();openScene(scene);}
    },true);
    listen(child,'sn:settings',event=>{
      if(syncingSettings || !event.detail)return;
      if(typeof event.detail.reducedMotion==='boolean')setReduced(event.detail.reducedMotion);
      if(typeof event.detail.muted==='boolean')setSound(!event.detail.muted,false);
    });
    childCleanup=()=>{listeners.forEach(remove=>{try{remove();}catch(_){}});};
    syncChildSettings();
    setState(pendingScene);
    frame.tabIndex=0;host.inert=false;host.classList.add('ready');
    transition.classList.add('is-leaving');
    fadeTimer=window.setTimeout(()=>{
      if(token!==loadToken || destroyed)return;
      transition.hidden=true;
      frame.focus({preventScroll:true});
    },420);
    announce(pendingScene==='demo'?'Demo 3D lista. Pulsa E para entrar o salir de la taquilla. Arrastra para mirar.':pendingScene==='models'?'Archivo de modelos 3D abierto.':'Menú listo. Iniciar experiencia abre la demo 3D del vestuario.');
    emit('sn:experience',{scene:pendingScene,url:pages[pendingScene]});
  }

  // Only decorative particles use a canvas; the important content is semantic
  // HTML. The loop stops entirely while the actual experience is visible.
  const motes=Array.from({length:42},(_,i)=>({x:(i*.61803398875)%1,y:(i*.38196601125+.13)%1,r:.35+(i%5)*.24,s:.6+(i%7)*.09,a:.12+(i%6)*.045}));
  function resize() {
    canvasWidth=window.innerWidth;canvasHeight=window.innerHeight;
    const dpr=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(canvasWidth*dpr);canvas.height=Math.round(canvasHeight*dpr);
    if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function drawDust(dt) {
    if(!ctx || reduced)return;
    dustTime+=dt*.00001;
    ctx.clearRect(0,0,canvasWidth,canvasHeight);
    motes.forEach((m,i)=>{
      const x=((m.x+Math.sin(dustTime*m.s+i)*.025+1)%1)*canvasWidth;
      const y=((m.y-dustTime*m.s*.11+1)%1)*canvasHeight;
      ctx.beginPath();ctx.fillStyle='rgba(203,175,190,'+m.a+')';ctx.arc(x,y,m.r,0,Math.PI*2);ctx.fill();
    });
  }
  function tick(now) {
    raf=0;
    if(destroyed)return;
    const dt=Math.max(0,now-(lastFrame||now));lastFrame=now;
    if(!document.hidden){
      if(state==='playing'){elapsed+=dt;updateSequence();}
      if(state==='consent'||state==='playing')drawDust(Math.min(100,dt));
    }
    if(state==='consent'||state==='playing')raf=requestAnimationFrame(tick);
  }
  function destroy() {
    if(destroyed)return;
    destroyed=true;loadToken++;aborter.abort();cancelAnimationFrame(raf);
    clearTimeout(loadTimer);clearTimeout(fadeTimer);childCleanup();destroyChild();sound.destroy();
    frame.removeAttribute('src');
    if(media.removeEventListener)media.removeEventListener('change',onMediaChange);
    else if(media.removeListener)media.removeListener(onMediaChange);
    body.classList.add('reduced-motion');
    if(ctx)ctx.clearRect(0,0,canvasWidth,canvasHeight);
  }
  function onMediaChange(event) {if(!manuallyReduced)setReduced(event.matches,false);}

  on($('enter-sound'),'click',()=>start({sound:true}));
  on($('enter-quiet'),'click',()=>start({sound:false}));
  on($('skip-intro'),'click',()=>finishIntro('skipped'));
  on($('sound-button'),'click',()=>setSound(muted));
  on($('replay-button'),'click',()=>start({sound:!muted}));
  on($('menu-button'),'click',()=>openScene('menu'));
  on($('retry-button'),'click',()=>openScene(pendingScene));
  on($('motion-toggle'),'change',event=>setReduced(event.target.checked));
  on(frame,'load',onFrameLoad);
  on(frame,'error',()=>{
    if(state!=='loading')return;
    clearTimeout(loadTimer);$('loading-copy').textContent='No se ha podido abrir la escena. Revisa la conexión y vuelve a intentarlo.';$('retry-button').hidden=false;
  });
  on(window,'resize',resize,{passive:true});
  on(window,'keydown',event=>{
    if(event.key==='Escape'&&(state==='playing'||state==='consent')){event.preventDefault();finishIntro('skipped');}
  });
  on(document,'visibilitychange',()=>{
    body.classList.toggle('is-paused',document.hidden);lastFrame=performance.now();sound.visibility();
  });
  on(window,'pagehide',()=>{sound.stop();});
  if(media.addEventListener)media.addEventListener('change',onMediaChange);
  else if(media.addListener)media.addListener(onMediaChange);

  window.SweetNightmareIntro=Object.freeze({
    start,skip:()=>finishIntro('skipped'),replay:()=>start({sound:!muted}),
    setSound,open:openScene,getState,destroy
  });
  setReduced(reduced,false);setSound(false,false);resize();setState('consent');
  raf=requestAnimationFrame(tick);
})();
