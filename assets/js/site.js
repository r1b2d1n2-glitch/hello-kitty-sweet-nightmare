/* Sweet Nightmare — página de presentación. Sin dependencias ni peticiones externas. */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  const $ = id => document.getElementById(id);
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const motionButton = $('motion-control');
  const hero = document.querySelector('.hero');
  const canvas = $('motes');
  const ctx = canvas.getContext('2d');
  let storedMotion = null;
  try { storedMotion = localStorage.getItem('sn-site-motion'); } catch (_) {}
  let motion = storedMotion === null ? !reducedQuery.matches : storedMotion === 'on';
  let frame = 0;
  let width = 0, height = 0, ratio = 1, previous = 0;
  let particles = [];
  let pageVisible = !document.hidden;
  let heroVisible = true;
  let scrollPending = false;
  let navigationTimer = 0;
  root.classList.add('js');

  function resizeCanvas() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = width < 600 ? 23 : 48;
    particles = Array.from({length: count}, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: Math.random() * 1.05 + .25,
      vx: Math.random() * 5 + 2.5,
      vy: Math.random() * 6 + 2,
      phase: Math.random() * Math.PI * 2,
      opacity: Math.random() * .28 + .07
    }));
    drawDust(0, 0);
  }

  function drawDust(dt, time) {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (!motion) return;
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y -= p.vy * dt;
      if (p.x > width + 4) p.x = -4;
      if (p.y < -4) p.y = height + 4;
      const opacity = p.opacity * (.75 + Math.sin(time * .0004 + p.phase) * .25);
      ctx.beginPath();
      ctx.fillStyle = `rgba(228,190,209,${opacity})`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(time) {
    frame = 0;
    const dt = previous ? Math.min((time - previous) / 1000, .05) : 0;
    previous = time;
    drawDust(dt, time);
    if (motion && pageVisible && heroVisible && ctx) frame = requestAnimationFrame(tick);
  }

  function syncDust() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    if (motion && pageVisible && heroVisible && ctx) frame = requestAnimationFrame(tick);
    else if (!motion && ctx) ctx.clearRect(0, 0, width, height);
  }

  function setMotion(value, persist = false) {
    motion = !!value;
    root.classList.toggle('motion-off', !motion);
    body.classList.toggle('motion-user-enabled', motion && storedMotion === 'on');
    motionButton.setAttribute('aria-pressed', String(motion));
    const label = motion ? 'Desactivar los efectos de movimiento' : 'Activar los efectos de movimiento';
    motionButton.setAttribute('aria-label', label);
    motionButton.title = label;
    $('motion-label').textContent = motion ? 'on' : 'off';
    if (persist) {
      storedMotion = motion ? 'on' : 'off';
      body.classList.toggle('motion-user-enabled', motion);
      try { localStorage.setItem('sn-site-motion', storedMotion); } catch (_) {}
      $('site-status').textContent = motion ? 'Efectos de movimiento activados.' : 'Efectos de movimiento desactivados.';
    }
    syncDust();
    updateScroll();
  }

  function updateScroll() {
    scrollPending = false;
    const y = window.scrollY;
    const range = document.documentElement.scrollHeight - window.innerHeight;
    $('reading-progress').style.transform = `scaleX(${range > 0 ? Math.min(y / range, 1) : 0})`;
    $('site-header').classList.toggle('scrolled', y > 32);
    if (motion && heroVisible) $('hero-art').style.setProperty('--hero-shift', `${Math.min(y * .14, 150)}px`);
    else $('hero-art').style.setProperty('--hero-shift', '0px');
  }

  motionButton.addEventListener('click', () => setMotion(!motion, true));
  const onReducedChange = () => { if (storedMotion === null) setMotion(!reducedQuery.matches); };
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReducedChange);
  else reducedQuery.addListener(onReducedChange);
  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; syncDust(); });
  window.addEventListener('scroll', () => {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(updateScroll); }
  }, {passive: true});

  if ('ResizeObserver' in window) new ResizeObserver(resizeCanvas).observe(hero);
  else window.addEventListener('resize', resizeCanvas, {passive: true});

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          revealObserver.unobserve(entry.target);
        }
      });
    }, {threshold: .08, rootMargin: '0px 0px -24px 0px'});
    document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
    const heroObserver = new IntersectionObserver(entries => {
      heroVisible = entries[0].isIntersecting;
      syncDust();
    }, {threshold: 0});
    heroObserver.observe(hero);
  } else document.querySelectorAll('.reveal').forEach(el => el.classList.add('in-view'));

  hero.addEventListener('pointermove', e => {
    if (!motion || !finePointer.matches) return;
    const box = hero.getBoundingClientRect();
    $('pointer-light').style.setProperty('--pointer-x', `${e.clientX - box.left}px`);
    $('pointer-light').style.setProperty('--pointer-y', `${e.clientY - box.top}px`);
  }, {passive: true});

  document.querySelectorAll('.magnetic').forEach(button => {
    button.addEventListener('pointermove', e => {
      if (!motion || !finePointer.matches) return;
      const box = button.getBoundingClientRect();
      button.style.setProperty('--mx', `${(e.clientX - box.left - box.width / 2) * .045}px`);
      button.style.setProperty('--my', `${(e.clientY - box.top - box.height / 2) * .12}px`);
    }, {passive: true});
    button.addEventListener('pointerleave', () => {
      button.style.setProperty('--mx', '0px');
      button.style.setProperty('--my', '0px');
    });
  });

  const dialog = $('mobile-menu');
  function closeMenu() {
    if (dialog.open) dialog.close();
    body.classList.remove('menu-open');
    $('menu-toggle').setAttribute('aria-expanded', 'false');
  }
  $('menu-toggle').addEventListener('click', () => {
    dialog.showModal();
    body.classList.add('menu-open');
    $('menu-toggle').setAttribute('aria-expanded', 'true');
  });
  $('menu-close').addEventListener('click', closeMenu);
  dialog.addEventListener('close', closeMenu);
  dialog.querySelectorAll('nav a').forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('resize', () => { if (window.innerWidth > 860 && dialog.open) closeMenu(); }, {passive: true});

  function showPreview(name) {
    document.querySelectorAll('[data-preview-image]').forEach(preview => {
      preview.classList.toggle('is-active', preview.dataset.previewImage === name);
    });
  }
  document.querySelectorAll('[data-preview]').forEach(link => {
    link.addEventListener('pointerenter', () => showPreview(link.dataset.preview));
    link.addEventListener('focus', () => showPreview(link.dataset.preview));
  });

  // La navegación mantiene Ctrl/Cmd, botones secundarios, descargas y enlaces externos.
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target === '_blank' || link.hasAttribute('download') || link.hasAttribute('data-no-transition') || !motion) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || !/\.html$/i.test(target.pathname) || (target.pathname === location.pathname && target.hash)) return;
    e.preventDefault();
    clearTimeout(navigationTimer);
    $('page-transition').classList.add('active');
    navigationTimer = window.setTimeout(() => { location.href = target.href; }, 530);
  });
  window.addEventListener('pageshow', () => {
    $('page-transition').classList.remove('active');
    clearTimeout(navigationTimer);
    updateScroll();
  });

  // Si el material visual tarda en llegar, el bloque conserva tamaño y encuadre.
  const scenePreview = document.querySelector('.locker-image > img');
  scenePreview.addEventListener('error', () => { scenePreview.style.opacity = '0'; });
  resizeCanvas();
  setMotion(motion);
})();
