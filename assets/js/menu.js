/* ===================================================================
   06. INTEGRATION CONTROLLER
   Public API: window.SweetNightmareMenu
   - open(screen), getState(), getSettings(), setSettings(partial)
   - setSaveState({hasSave, chapterId?, chapterName?})
   - setArtwork(dataURI), destroy()

   Window events:
   sn:action  -> cancelable; detail {action, chapterId?, source:'menu-demo'}
     start-game, continue, resume, return-menu, show-graphics
     preventDefault() suppresses local demo routing/navigation.
   sn:settings -> detail is the complete, validated settings object.
   sn:screen   -> detail {screen, previous}

   Only settings persist. No simulated saves, unlocked chapters, network
   calls or game progress are created by this standalone presentation.
   =================================================================== */
(() => {
  'use strict';
  const app = document.getElementById('app');
  const root = document.documentElement;
  const views = [...document.querySelectorAll('[data-view]')];
  const validScreens = new Set(views.map(view => view.dataset.view));
  const controls = [...document.querySelectorAll('[data-setting]')];
  const aborter = new AbortController();
  const on = (target, type, fn, options = {}) => target.addEventListener(type, fn, {...options, signal: aborter.signal});
  const mediaMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const STORAGE_KEY = 'sweet-nightmare:menu-presentation:v1';
  const defaults = Object.freeze({profile:'cinematic',brightness:100,grain:35,vignette:55,muted:true,volume:35,ambience:true,uiSounds:true,reducedMotion:mediaMotion.matches,highContrast:false,textScale:1,hints:true});
  let settings = {...defaults};
  let current = 'main';
  let settingsReturn = 'main';
  let saveState = {hasSave:false,chapterId:'chapter-01',chapterName:''};
  let toastTimer = 0;
  let focusFrame = 0;
  let destroyed = false;
  let storageAvailable = true;
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const clamp = (n,min,max,fallback) => Number.isFinite(Number(n)) ? Math.min(max,Math.max(min,Number(n))) : fallback;

  function validateSettings(value) {
    const next = {...defaults};
    if (!value || typeof value !== 'object') return next;
    next.profile = value.profile === 'light' ? 'light' : 'cinematic';
    next.brightness = clamp(value.brightness,70,140,100);
    next.grain = clamp(value.grain,0,100,35);
    next.vignette = clamp(value.vignette,0,100,55);
    next.volume = clamp(value.volume,0,100,35);
    next.textScale = [1,1.12,1.25].includes(Number(value.textScale)) ? Number(value.textScale) : 1;
    for (const key of ['muted','ambience','uiSounds','reducedMotion','highContrast','hints']) {
      if (typeof value[key] === 'boolean') next[key] = value[key];
    }
    return next;
  }
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) settings = validateSettings(JSON.parse(raw)); }
  catch (_) { storageAvailable = false; }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY,JSON.stringify(settings)); storageAvailable = true; }
    catch (_) { storageAvailable = false; }
    document.getElementById('storage-message').textContent = storageAvailable ? 'Los cambios se conservan en este navegador.' : 'Los cambios se mantienen durante esta sesión.';
  }

  // Original synthetic ambience. Created only after a user gesture.
  let audioContext = null, masterGain = null, ambientGain = null;
  const audioSources = [];
  let audioReady = false;
  async function ensureAudio() {
    if (destroyed) return false;
    try {
      if (!audioContext) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return false;
        audioContext = new Audio();
        masterGain = audioContext.createGain();
        masterGain.gain.value = 0;
        masterGain.connect(audioContext.destination);
        ambientGain = audioContext.createGain();
        ambientGain.gain.value = 0;
        ambientGain.connect(masterGain);
        [73.42,110,146.83].forEach((frequency,index) => {
          const oscillator = audioContext.createOscillator();
          const gain = audioContext.createGain();
          oscillator.type = 'sine'; oscillator.frequency.value = frequency;
          oscillator.detune.value = [-4,3,-2][index];
          gain.gain.value = [.12,.055,.018][index];
          oscillator.connect(gain); gain.connect(ambientGain); oscillator.start();
          audioSources.push(oscillator);
        });
        const buffer = audioContext.createBuffer(1,audioContext.sampleRate * 3,audioContext.sampleRate);
        const channel = buffer.getChannelData(0);
        let last = 0;
        for (let i=0;i<channel.length;i++) { last = (last+(Math.random()*2-1)*.025)/1.025; channel[i]=last*.45; }
        const source = audioContext.createBufferSource(); source.buffer = buffer; source.loop = true;
        const filter = audioContext.createBiquadFilter(); filter.type='lowpass'; filter.frequency.value=400;
        source.connect(filter);filter.connect(ambientGain);source.start();audioSources.push(source);
      }
      if (audioContext.state === 'suspended') await audioContext.resume();
      audioReady = audioContext.state === 'running';
      updateAudio(); return audioReady;
    } catch (_) { return false; }
  }
  function updateAudio() {
    if (!audioContext || !masterGain || !ambientGain) return;
    const now = audioContext.currentTime;
    masterGain.gain.setTargetAtTime(settings.muted || document.hidden ? 0 : settings.volume/100,now,.08);
    ambientGain.gain.setTargetAtTime(settings.ambience ? .42 : 0,now,.25);
  }
  function tick() {
    if (!audioReady || settings.muted || !settings.uiSounds || !audioContext) return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type='sine'; oscillator.frequency.setValueAtTime(660,now); oscillator.frequency.exponentialRampToValueAtTime(440,now+.07);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.022,now+.009);gain.gain.exponentialRampToValueAtTime(.0001,now+.085);
    oscillator.connect(gain);gain.connect(masterGain);oscillator.start(now);oscillator.stop(now+.09);
    oscillator.onended = () => { oscillator.disconnect();gain.disconnect(); };
  }

  function applySettings(emit = true) {
    root.style.setProperty('--brightness',settings.brightness/100);
    root.style.setProperty('--grain',settings.grain/100*.185);
    root.style.setProperty('--vignette',settings.vignette/100*.78);
    root.style.setProperty('--ui-scale',settings.textScale);
    root.classList.toggle('lite',settings.profile === 'light');
    root.classList.toggle('reduce-motion',settings.reducedMotion);
    root.classList.toggle('high-contrast',settings.highContrast);
    root.classList.toggle('hide-hints',!settings.hints);
    controls.forEach(control => {
      const value = settings[control.dataset.setting];
      if (control.type === 'checkbox') control.checked = value;
      else control.value = String(value);
    });
    document.querySelectorAll('[data-output]').forEach(output => output.textContent = settings[output.dataset.output]+' %');
    document.getElementById('sound-label').textContent = settings.muted ? 'Activar sonido' : 'Silenciar';
    document.getElementById('sound-button').setAttribute('aria-pressed',String(!settings.muted));
    document.getElementById('sound-icon').setAttribute('href',settings.muted ? '#i-mute' : '#i-sound');
    updateAudio();
    if (emit) window.dispatchEvent(new CustomEvent('sn:settings',{detail:clone(settings)}));
  }
  function setSettings(partial) {
    if (destroyed) return clone(settings);
    settings = validateSettings({...settings,...partial});
    persist(); applySettings(); return clone(settings);
  }
  function toast(message) {
    clearTimeout(toastTimer);
    const node = document.getElementById('toast');node.textContent=message;node.hidden=false;
    toastTimer=window.setTimeout(() => {node.hidden=true;},3000);
  }
  function focusables(scope) {
    return [...scope.querySelectorAll('button:not(:disabled),a[href],input,select,[tabindex="0"]')].filter(el => !el.closest('[hidden]') && el.getClientRects().length);
  }
  function open(screen) {
    if (destroyed) return;
    if (!validScreens.has(screen)) throw new RangeError('Pantalla desconocida: '+screen);
    const previous=current;
    if (screen==='settings' && previous!=='settings') settingsReturn=previous;
    current=screen;app.dataset.screen=screen;
    const modal=['pause','inventory','credits'].includes(screen);
    document.querySelector('.topbar').inert=modal;
    document.querySelector('.screen-footer').inert=modal;
    views.forEach(view => {view.hidden=view.dataset.view!==screen;});
    cancelAnimationFrame(focusFrame);
    focusFrame=requestAnimationFrame(() => {
      const active=views.find(view=>!view.hidden);
      const focus=active.querySelector('[data-autofocus]') || focusables(active)[0];
      if (focus) focus.focus({preventScroll:true});
    });
    window.scrollTo({top:0,behavior:'instant'});
    window.dispatchEvent(new CustomEvent('sn:screen',{detail:{screen,previous}}));
  }
  function back() {
    if (current==='hud') open('pause');
    else if (current==='pause' || current==='inventory') open('hud');
    else if (current==='settings') open(validScreens.has(settingsReturn) ? settingsReturn : 'main');
    else if (current!=='main') open('main');
  }
  function action(name, fallback) {
    const detail={action:name,source:'menu-demo'};
    if (name==='start-game') detail.chapterId='chapter-01';
    if (name==='continue') detail.chapterId=saveState.chapterId;
    const event=new CustomEvent('sn:action',{detail,cancelable:true});
    if (window.dispatchEvent(event) && fallback) fallback();
  }
  function setSaveState(state={}) {
    saveState={hasSave:state.hasSave===true,chapterId:typeof state.chapterId==='string'?state.chapterId:'chapter-01',chapterName:typeof state.chapterName==='string'?state.chapterName:''};
    document.getElementById('continue-button').disabled=!saveState.hasSave;
    document.getElementById('save-hint').textContent=saveState.hasSave?(saveState.chapterName||'Partida disponible'):'Sin partida conectada';
    return clone(saveState);
  }
  function setArtwork(dataURI) {
    const target=document.getElementById('keyart');
    if (!dataURI) { target.style.backgroundImage='none';target.classList.remove('has-image');return; }
    if (typeof dataURI!=='string' || !/^data:image\/(png|jpeg|webp|svg\+xml);/i.test(dataURI)) throw new TypeError('Usa una imagen data:image embebida para conservar el funcionamiento sin conexión.');
    // URL encoding quotes/newlines prevents CSS injection in the string context.
    const escaped=dataURI.replace(/"/g,'%22').replace(/\r/g,'').replace(/\n/g,'');
    target.style.backgroundImage='url("'+escaped+'")';target.classList.add('has-image');
  }
  function setTab(name,focus=false) {
    if (!['image','audio','access'].includes(name)) return;
    document.querySelectorAll('[data-tab]').forEach(tab=>{const selected=tab.dataset.tab===name;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;if(selected&&focus)tab.focus();});
    document.querySelectorAll('[role="tabpanel"]').forEach(panel=>panel.hidden=panel.id!=='panel-'+name);
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else toast('Este navegador no permite abrir la pantalla completa.');
    } catch (_) { toast('La pantalla completa no está disponible en esta vista.'); }
  }
  function flashlight() {
    const enabled=app.classList.toggle('flashlight');
    const button=document.getElementById('flashlight-button');button.classList.toggle('active',enabled);button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',(enabled?'Desactivar':'Activar')+' efecto de linterna');
  }
  on(app,'click',event=>{
    const button=event.target.closest('button,a');if(!button || button.disabled)return;
    if(!settings.muted)void ensureAudio();tick();
    if(button.dataset.open){event.preventDefault();open(button.dataset.open);return;}
    if(button.hasAttribute('data-back')){back();return;}
    if(button.hasAttribute('data-reset')){setSettings({...defaults});toast('Preferencias restablecidas.');return;}
    if(button.dataset.tab){setTab(button.dataset.tab);return;}
    if(button.hasAttribute('data-sound')){setSettings({muted:!settings.muted});if(!settings.muted)void ensureAudio().then(ok=>{if(!ok)toast('El audio no está disponible en este navegador.');});return;}
    if(button.hasAttribute('data-fullscreen')){void fullscreen();return;}
    if(button.hasAttribute('data-flashlight')){flashlight();return;}
    if(button.hasAttribute('data-graphics-link')){event.preventDefault();action('show-graphics',()=>{window.location.href=button.getAttribute('href');});return;}
    switch(button.dataset.action){
      case 'start-game':action('start-game',()=>open('hud'));break;
      case 'continue':if(saveState.hasSave)action('continue',()=>open('hud'));break;
      case 'resume':action('resume',()=>open('hud'));break;
      case 'return-menu':action('return-menu',()=>open('main'));break;
    }
  });
  on(app,'input',event=>{
    const control=event.target.closest('[data-setting]');if(!control)return;
    const key=control.dataset.setting;
    const value=control.type==='checkbox'?control.checked:(control.tagName==='SELECT' && key==='profile'?control.value:Number(control.value));
    setSettings({[key]:value});if(!settings.muted)void ensureAudio();
  });
  on(document,'keydown',event=>{
    if(event.defaultPrevented)return;
    const formField=/INPUT|SELECT|TEXTAREA/.test(event.target.tagName);
    if(event.key==='Escape'){event.preventDefault();back();return;}
    if(event.target.matches('[role="tab"]') && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();const names=['image','audio','access'];const index=names.indexOf(event.target.dataset.tab);
      const next=event.key==='Home'?0:event.key==='End'?2:(index+(event.key==='ArrowRight'?1:-1)+3)%3;setTab(names[next],true);return;
    }
    if(current==='main' && ['ArrowDown','ArrowUp','Home','End'].includes(event.key) && !formField){
      event.preventDefault();const items=[...document.querySelectorAll('.menu-button:not(:disabled)')];const index=items.indexOf(document.activeElement);
      const next=event.key==='Home'?0:event.key==='End'?items.length-1:(Math.max(index,0)+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next].focus();return;
    }
    if(current==='hud' && !formField){if(event.key.toLowerCase()==='e'||event.key.toLowerCase()==='i'){event.preventDefault();open('inventory');}else if(event.key.toLowerCase()==='f'){event.preventDefault();flashlight();}}
    if(event.key==='Tab' && ['pause','credits','inventory'].includes(current)){
      const active=views.find(view=>!view.hidden);const items=focusables(active);if(!items.length)return;
      if(event.shiftKey && (document.activeElement===items[0] || !active.contains(document.activeElement))){event.preventDefault();items[items.length-1].focus();}
      else if(!event.shiftKey && (document.activeElement===items[items.length-1] || !active.contains(document.activeElement))){event.preventDefault();items[0].focus();}
    }
  });
  on(document,'pointermove',event=>{if(current==='hud'&&app.classList.contains('flashlight')){root.style.setProperty('--light-x',(event.clientX/window.innerWidth*100)+'%');root.style.setProperty('--light-y',(event.clientY/window.innerHeight*100)+'%');}});
  on(document,'visibilitychange',updateAudio);
  on(window,'blur',()=>{if(current==='hud')open('pause');});

  // Stable decorative positions: no dependency on the game's random seed.
  const motes=document.getElementById('motes');
  for(let i=0;i<22;i++){
    const mote=document.createElement('i');mote.className='mote';
    mote.style.left=(48+(i*17.3)%51)+'%';mote.style.top=(22+(i*13.9)%75)+'%';
    mote.style.setProperty('--duration',(12+(i*3.1)%13)+'s');mote.style.setProperty('--delay',(-i*2.7)+'s');motes.append(mote);
  }
  function destroy(){
    if(destroyed)return;destroyed=true;aborter.abort();clearTimeout(toastTimer);cancelAnimationFrame(focusFrame);
    audioSources.forEach(source=>{try{source.stop();source.disconnect();}catch(_){}});
    if(audioContext && audioContext.state!=='closed')void audioContext.close();
    root.classList.add('reduce-motion');
  }
  window.SweetNightmareMenu=Object.freeze({
    open,getState:()=>({screen:current,save:clone(saveState)}),getSettings:()=>clone(settings),setSettings,setSaveState,setArtwork,destroy
  });
  applySettings(false);setSaveState({hasSave:false});
  document.getElementById('storage-message').textContent=storageAvailable?'Los cambios se conservan en este navegador.':'Los cambios se mantienen durante esta sesión.';
})();
