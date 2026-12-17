/* Script delle pagine interne: manutenzione, vendita, confronto, noleggio, news, schede */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* pannelli che si sovrappongono allo scroll: --in = quanto è entrato, --cov = quanto è coperto dal successivo */
  $$('.stack').forEach((st) => {
    const panels = $$('.spanel', st);
    if (reduce || !panels.length) return;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    let ticking = false;
    const upd = () => {
      ticking = false;
      const vh = innerHeight, wide = innerWidth >= 900;
      panels.forEach((p, i) => {
        if (!wide) { p.style.setProperty('--in', 1); p.style.setProperty('--cov', 0); return; }
        p.style.setProperty('--in', clamp(1 - p.getBoundingClientRect().top / vh).toFixed(3));
        const nx = panels[i + 1] || p.nextElementSibling;
        p.style.setProperty('--cov', nx ? clamp(1 - nx.getBoundingClientRect().top / vh).toFixed(3) : 0);
      });
    };
    const kick = () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); upd();
  });

  /* righe dei servizi: la foto cresce da miniatura a immagine intera mentre la riga sale nello schermo */
  const srows = $$('.srow');
  if (srows.length) {
    const clamp = (v) => Math.max(0, Math.min(1, v));
    let tk = false;
    const upd = () => {
      tk = false;
      const vh = innerHeight, wide = innerWidth >= 900;
      srows.forEach((r) => {
        const t = r.getBoundingClientRect().top;
        r.style.setProperty('--s', (reduce || !wide ? 1 : clamp((vh * 0.92 - t) / (vh * 0.5))).toFixed(3));
      });
    };
    const kick = () => { if (!tk) { tk = true; requestAnimationFrame(upd); } };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); upd();
  }

  /* timeline orizzontale: movimento continuo legato allo scorrimento. La posizione "t" va da 0 a N-1: schede, numeri e linea si adattano senza scatti */
  $$('[data-tl]').forEach((sec) => {
    const cols = $$('.tl__col', sec), btns = $$('.tl__y', sec), N = cols.length, fill = $('.tl__fill', sec), box = $('.tl__cols', sec), pin = $('.tl__pin', sec);
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const active = () => innerWidth >= 900 && !reduce;
    let target = 0, cur = 0, raf = 0;
    const centre = (k) => { const r = btns[k].getBoundingClientRect(); return r.left + r.width / 2; };
    const apply = () => {
      const t = cur * (N - 1), near = Math.round(t);
      cols.forEach((c, k) => { c.style.setProperty('--w', clamp(1 - Math.abs(t - k)).toFixed(3)); c.classList.toggle('is-on', k === near); c.classList.toggle('is-past', k <= t + 0.02); });
      const i0 = Math.min(N - 1, Math.floor(t)), i1 = Math.min(N - 1, i0 + 1), x = centre(i0) + (centre(i1) - centre(i0)) * (t - i0);
      const br = box.getBoundingClientRect(), pr = pin.getBoundingClientRect(), dr = btns[0].querySelector('i').getBoundingClientRect();
      fill.style.left = br.left - pr.left + 'px'; fill.style.width = Math.max(0, x - br.left) + 'px'; fill.style.top = (dr.top - pr.top + dr.height / 2 - 1.5) + 'px';
    };
    const tick = () => { cur += (target - cur) * 0.12; if (Math.abs(target - cur) < 0.0005) cur = target; apply(); raf = cur !== target ? requestAnimationFrame(tick) : 0; };
    const upd = () => {
      if (!active()) return;
      const total = sec.offsetHeight - innerHeight, p = clamp(-sec.getBoundingClientRect().top / total);
      target = clamp((p - 0.06) / 0.88);   /* una breve sosta sul primo e sull'ultimo passo */
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', () => { upd(); apply(); }); upd(); apply();
    /* clic su un numero: la pagina scorre fino a quel passo */
    btns.forEach((y, k) => y.addEventListener('click', () => {
      if (!active()) return;
      const total = sec.offsetHeight - innerHeight, top = sec.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + (0.06 + 0.88 * (k / (N - 1))) * total, behavior: 'smooth' });
    }));
  });

  /* foto dei lavori: scorrono da sole (si fermano con il mouse) e hanno le frecce per andare avanti e indietro a mano */
  $$('[data-mq]').forEach((m) => {
    const sec = m.closest('section') || m, track = $('.marquee__track', m), figs = $$('.mfig', track), prev = $('[data-mprev]', sec), next = $('[data-mnext]', sec);
    if (!track || figs.length < 5) return;
    const per = figs.length / 6;
    const stepW = () => figs[1].offsetLeft - figs[0].offsetLeft;
    if (reduce) {   /* con le animazioni ridotte la fascia si scorre a mano */
      prev.addEventListener('click', () => m.scrollBy({ left: -stepW(), behavior: 'smooth' }));
      next.addEventListener('click', () => m.scrollBy({ left: stepW(), behavior: 'smooth' }));
      return;
    }
    m.classList.add('is-driven');
    let x = 0, left = 0, hovered = false, t0 = 0;
    const setX = () => { const W = figs[per].offsetLeft - figs[0].offsetLeft; x = ((x % W) + W) % W; track.style.transform = 'translate3d(' + (-x).toFixed(1) + 'px,0,0)'; };
    const tick = (t) => {
      const dt = Math.min(64, t - (t0 || t)); t0 = t;
      if (!hovered && !document.hidden) x += 55 * dt / 1000;
      if (Math.abs(left) > 0.5) { const d = left * 0.14; x += d; left -= d; } else if (left) { x += left; left = 0; }
      setX(); requestAnimationFrame(tick);
    };
    ['mouseenter', 'focusin'].forEach((ev) => m.addEventListener(ev, () => { hovered = true; }));
    ['mouseleave', 'focusout'].forEach((ev) => m.addEventListener(ev, () => { hovered = false; }));
    prev.addEventListener('click', () => { left -= stepW(); });
    next.addEventListener('click', () => { left += stepW(); });
    requestAnimationFrame(tick);
  });

  /* lavorazioni (Manutenzione): foto grande, pannello con l'elenco, schede numerate in basso. Avanza da sola (ferma con mouse o tastiera), la barra sulla scheda mostra il tempo */
  $$('[data-lavx]').forEach((root) => {
    const slides = $$('.lavx__slide', root), panels = $$('.lavx__panel', root), tabs = $$('.lavx__tab', root), N = tabs.length;
    const bars = tabs.map((t) => $('.lavx__bar', t));
    const DUR = 7000;
    let i = 0, el = 0, last = 0, raf = 0, paused = false, vis = false;
    const show = (k) => {
      i = (k + N) % N; el = 0;
      [slides, panels, tabs].forEach((list) => list.forEach((x, n) => x.classList.toggle('is-on', n === i)));
      tabs.forEach((t, n) => { if (n === i) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
      bars.forEach((b) => { b.style.width = '0'; });
    };
    const loop = (t) => {
      if (!last) last = t;
      el += Math.min(80, t - last); last = t;
      bars[i].style.width = Math.min(100, (el / DUR) * 100) + '%';
      if (el >= DUR) show(i + 1);
      raf = requestAnimationFrame(loop);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const run = () => { if (!raf && vis && !paused && !reduce && !document.hidden) raf = requestAnimationFrame(loop); };
    tabs.forEach((t, n) => {
      t.addEventListener('click', () => show(n));
      t.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const nx = (n + (e.key === 'ArrowRight' ? 1 : N - 1)) % N; tabs[nx].focus(); show(nx); });
    });
    $('[data-xprev]', root).addEventListener('click', () => show(i - 1));
    $('[data-xnext]', root).addEventListener('click', () => show(i + 1));
    ['mouseenter', 'focusin'].forEach((ev) => root.addEventListener(ev, () => { paused = true; stop(); }));
    ['mouseleave', 'focusout'].forEach((ev) => root.addEventListener(ev, () => { paused = false; run(); }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else run(); });
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((x) => { vis = x.isIntersecting; if (vis) run(); else stop(); }), { threshold: 0.35 }).observe(root); else { vis = true; run(); }
    show(0);
  });

  /* lavorazioni (Manutenzione), fisarmonica con foto: una voce aperta alla volta, la foto a destra cambia con la voce.
     Su desktop avanza da sola (ferma con mouse o tastiera, la barra sotto il titolo mostra il tempo); su telefono si apre solo al tocco */
  $$('[data-lavb]').forEach((root) => {
    const items = $$('.lavb__item', root), btns = $$('.lavb__btn', root), slides = $$('.lavb__slide', root), bars = $$('.lavb__bar', root), N = items.length;
    const DUR = 7000, auto = () => innerWidth >= 900 && !reduce;
    let i = 0, el = 0, last = 0, raf = 0, paused = false, vis = false;
    const show = (k) => {
      i = (k + N) % N; el = 0;
      items.forEach((x, n) => x.classList.toggle('is-on', n === i));
      slides.forEach((x, n) => x.classList.toggle('is-on', n === i));
      btns.forEach((b, n) => b.setAttribute('aria-expanded', n === i ? 'true' : 'false'));
      bars.forEach((b) => { b.style.width = '0'; });
    };
    const loop = (t) => {
      if (!last) last = t;
      el += Math.min(80, t - last); last = t;
      bars[i].style.width = Math.min(100, (el / DUR) * 100) + '%';
      if (el >= DUR) show(i + 1);
      raf = requestAnimationFrame(loop);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const run = () => { if (!raf && vis && !paused && auto() && !document.hidden) raf = requestAnimationFrame(loop); };
    btns.forEach((b, n) => {
      b.addEventListener('click', () => show(n));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault(); const nx = (n + (e.key === 'ArrowDown' ? 1 : N - 1)) % N; btns[nx].focus(); show(nx);
      });
    });
    ['mouseenter', 'focusin'].forEach((ev) => root.addEventListener(ev, () => { paused = true; stop(); }));
    ['mouseleave', 'focusout'].forEach((ev) => root.addEventListener(ev, () => { paused = false; run(); }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else run(); });
    addEventListener('resize', () => { if (!auto()) { stop(); bars.forEach((b) => { b.style.width = '0'; }); } else run(); });
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((x) => { vis = x.isIntersecting; if (vis) run(); else stop(); }), { threshold: 0.35 }).observe(root); else { vis = true; run(); }
    show(0);
  });

  /* prima e dopo (Manutenzione): il cursore (un campo range invisibile sopra le foto) sposta il confine; le schede scelgono l'intervento */
  $$('[data-baf]').forEach((root) => {
    const tabs = $$('.baf__tab', root), items = $$('.baf__item', root);
    const setP = (it, v) => { v = Math.max(0, Math.min(100, v)); $('.baf__view', it).style.setProperty('--p', v + '%'); $('.baf__range', it).value = v; };
    items.forEach((it) => {
      const view = $('.baf__view', it), rg = $('.baf__range', it); let drag = false;
      const move = (e) => { const r = view.getBoundingClientRect(); setP(it, (e.clientX - r.left) / r.width * 100); };
      view.addEventListener('pointerdown', (e) => { drag = true; try { view.setPointerCapture(e.pointerId); } catch (_) {} move(e); });
      view.addEventListener('pointermove', (e) => { if (drag) move(e); });
      const end = () => { drag = false; };
      view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
      view.tabIndex = 0;
      view.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0; if (d) { e.preventDefault(); setP(it, +rg.value + d); } });
    });
    tabs.forEach((t, n) => t.addEventListener('click', () => {
      tabs.forEach((x, k) => { x.classList.toggle('is-on', k === n); x.setAttribute('aria-pressed', k === n ? 'true' : 'false'); });
      items.forEach((it, k) => { it.classList.toggle('is-on', k === n); if (k === n) setP(it, 50); });
    }));
  });

  /* NEO ONE: modello 3D della barca. Si ruota trascinando (mouse o dito) e all'inizio gira piano da sola; la pagina scorre sempre normalmente.
     Il modello e il visualizzatore sono sul sito e si caricano solo quando la sezione sta per comparire; fino ad allora si vede il render */
  $$('[data-neoh-stage]').forEach((st) => {
    const sec = st.closest('.neoh'), boat = $('.neoh__boat', st);
    let started = false;
    const webgl = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } };
    const loadLib = () => new Promise((res, rej) => { if (window.customElements && customElements.get('model-viewer')) return res(); const s = document.createElement('script'); s.type = 'module'; s.src = new URL(st.dataset.lib, location.href).href; s.onload = res; s.onerror = () => rej(new Error('lib')); document.head.appendChild(s); });
    const loadModel = () => fetch(new URL(st.dataset.model, location.href).href).then((r) => { if (!r.ok) throw new Error('glb'); return r.text(); }).then((t) => { const b = atob(t.trim()), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([u], { type: 'model/gltf-binary' })); });
    const start = () => {
      if (started || !webgl()) return; started = true; /* 3D disattivato finché non c'è il modello fedele: per riattivarlo basta window.NEO_3D = true */
      Promise.all([loadLib(), loadModel()]).then(([, url]) => {
        const mv = document.createElement('model-viewer');
        mv.className = 'neoh__mv';
        const at = { src: url, alt: 'NEO ONE in 3D: trascina per girarla', 'camera-controls': '', 'disable-zoom': '', 'disable-pan': '', 'interaction-prompt': 'none', 'touch-action': 'pan-y', 'shadow-intensity': '0', exposure: '1.1', 'camera-orbit': '-26deg 56deg 50%', 'field-of-view': '24deg', 'min-camera-orbit': 'auto 20deg 40%', 'max-camera-orbit': 'auto 100deg 60%', 'interpolation-decay': '60' };
        Object.keys(at).forEach((k) => mv.setAttribute(k, at[k]));
        /* parte subito, già in movimento: appena il modello è pronto sostituisce il render e la barca gira da sola; trascinando si ruota, rilasciando riprende */
        mv.setAttribute('auto-rotate-delay', '0'); mv.setAttribute('rotation-per-second', reduce ? '0deg' : '20deg');
        if (!reduce) mv.setAttribute('auto-rotate', '');
        mv.addEventListener('load', () => { mv.classList.add('is-on'); sec.classList.add('is-3d'); });
        mv.addEventListener('error', () => { mv.remove(); started = false; });
        boat.appendChild(mv);
      }).catch(() => { started = false; });
    };
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '1600px 0px' }); io.observe(st); } else start();
  });

  /* scena immersiva (Chi siamo): con lo scorrimento la frase si compone parola per parola e le foto escono dalla sezione a velocità diverse */
  $$('[data-scene]').forEach((sec) => {
    const words = $$('.w', sec), photos = $$('.sp', sec), lead = $('.scene__lead', sec), N = words.length;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const smooth = (v) => v * v * (3 - 2 * v);
    const delay = [0.04, 0.1, 0.16, 0.08, 0.22, 0.12], speed = [1, 0.92, 1.05, 0.88, 1.1, 0.95];
    const active = () => innerWidth >= 900 && !reduce;
    let target = 0, cur = 0, raf = 0;
    const apply = () => {
      words.forEach((w, i) => w.style.setProperty('--wp', clamp((cur - 0.02 - i * 0.045) / 0.12).toFixed(3)));
      if (lead) lead.style.setProperty('--lp', clamp((cur - 0.42) / 0.12).toFixed(3));
      photos.forEach((p, i) => {
        const e = smooth(clamp((cur - delay[i % delay.length]) / (0.62 * speed[i % speed.length])));
        const o = smooth(clamp((cur - 0.8) / 0.2));
        p.style.setProperty('--e', e.toFixed(3)); p.style.setProperty('--o', o.toFixed(3));
      });
    };
    const tick = () => { cur += (target - cur) * 0.1; if (Math.abs(target - cur) < 0.0005) cur = target; apply(); raf = cur !== target ? requestAnimationFrame(tick) : 0; };
    const upd = () => {
      if (!active()) return;
      const total = sec.offsetHeight - innerHeight;
      target = clamp(-sec.getBoundingClientRect().top / total);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd);
    if (active()) { upd(); apply(); }
  });

  /* NEO ONE: giro a 360° legato allo scorrimento. Prima gira il Taxi, poi (senza uscire dalla sezione) il Tender: due giri completi di seguito.
     Sono immagini renderizzate (72 per modello) disegnate su un canvas, con dissolvenza tra una e la successiva */
  $$('[data-n1]').forEach((sec) => {
    const cv = $('.n1__cv', sec), ctx = cv.getContext('2d'), desc = $('[data-desc]', sec), rot = $('[data-rot]', sec);
    const jsSrc = document.querySelector('script[src*="pages.js"]').src;
    const base = new URL('../img/neo-one/', jsSrc).href;
    const NF = 72, clamp = (v) => Math.max(0, Math.min(1, v));
    const MODELS = ['taxi', 'tender'];
    const info = { taxi: '<b>Taxi.</b> Cabina chiusa con tettuccio rigido e ampie vetrate, per navigare al riparo.', tender: '<b>Tender.</b> Versione aperta, con capottina e panche affacciate sul lago.' };
    const frames = { taxi: new Array(NF), tender: new Array(NF) };
    const buttons = $$('[data-model]', sec);
    let shown = 'taxi', manual = 'taxi', target = 0, cur = 0, raf = 0, W = 0, Hh = 0;
    const load = (m, i) => { if (frames[m][i]) return; const im = new Image(); im.decoding = 'async'; im.onload = () => { im.ok = true; kick(); }; im.src = base + m + '_' + String(i).padStart(3, '0') + '.webp'; frames[m][i] = im; };
    const preload = (m) => { let i = 0; const step = () => { for (let k = 0; k < 4 && i < NF; k++, i++) load(m, i); if (i < NF) setTimeout(step, 90); }; step(); };
    const pick = (m, i) => { for (let d = 0; d < NF; d++) { for (const s of [i - d, i + d]) { const k = ((s % NF) + NF) % NF; const im = frames[m][k]; if (im && im.ok) return im; } } return null; };
    const size = () => { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = Math.round(r.width * dpr); Hh = Math.round(r.height * dpr); cv.width = W; cv.height = Hh; };
    const drawImg = (im, a) => {
      if (!im || a <= 0.01) return;
      const ir = im.naturalWidth / im.naturalHeight, cr = W / Hh;
      let dw, dh;
      if (cr > ir) { dw = W; dh = W / ir; } else { dh = Hh; dw = Hh * ir; }
      if (innerWidth < 900) { dw = W; dh = W / ir; }   /* su telefono: tutta la larghezza, senza ritagliare la barca */
      ctx.globalAlpha = a; ctx.drawImage(im, (W - dw) / 2, (Hh - dh) / 2, dw, dh);
    };
    const frameAt = (m, t, a) => { const f = t * NF, i0 = Math.floor(f), fr = f - i0; drawImg(pick(m, i0 % NF), a); if (fr > 0.02) drawImg(pick(m, (i0 + 1) % NF), a * fr); };
    const setShown = (m) => {
      if (m === shown) return; shown = m;
      buttons.forEach((x) => x.setAttribute('aria-checked', x.dataset.model === m ? 'true' : 'false'));
      if (desc) desc.innerHTML = info[m];
    };
    const pinned = () => innerWidth >= 900 && !reduce;
    const draw = () => {
      ctx.globalAlpha = 1; ctx.fillStyle = '#011631'; ctx.fillRect(0, 0, W, Hh);
      if (pinned()) {
        /* cur va da 0 a 1 su tutta la sezione: prima metà = Taxi, seconda metà = Tender, con una breve dissolvenza nel mezzo */
        const half = 0.5, w = 0.03;
        if (cur < half - w / 2) { setShown('taxi'); frameAt('taxi', cur / half, 1); }
        else if (cur > half + w / 2) { setShown('tender'); frameAt('tender', (cur - half) / half, 1); }
        else { const b = (cur - (half - w / 2)) / w; setShown(b < 0.5 ? 'taxi' : 'tender'); frameAt('taxi', 1, 1 - b); frameAt('tender', 0, b); }
      } else {
        frameAt(manual, cur, 1);
      }
      ctx.globalAlpha = 1;
    };
    const tick = () => { cur += (target - cur) * 0.14; if (Math.abs(target - cur) < 0.0004) cur = target; draw(); raf = cur !== target ? requestAnimationFrame(tick) : 0; };
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    const lead = 0.03, span = 0.94;
    const upd = () => {
      if (pinned()) {
        const total = sec.offsetHeight - innerHeight * (sec.classList.contains('n1--over') ? 2 : 1), p = clamp(-sec.getBoundingClientRect().top / total);
        target = clamp((p - lead) / span);
        sec.style.setProperty('--sp', clamp((p - 0.02) / 0.06).toFixed(3));
        if (p > 0.05) countUp();
        const nx = sec.nextElementSibling;
        if (nx && sec.classList.contains('n1--over')) sec.style.setProperty('--ov', clamp(1 - nx.getBoundingClientRect().top / innerHeight).toFixed(3));
      } else target = (rot ? +rot.value : 0) / 360;
      kick();
    };
    /* dati tecnici: i numeri salgono da zero quando compaiono (una sola volta) */
    const nums = $$('[data-count]', sec); let counted = false;
    const fmt = (v, d) => { let t = v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }); if (v >= 1000 && t.indexOf('.') < 0) t = t.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.'); return t; };
    const countUp = () => {
      if (counted) return; counted = true;
      nums.forEach((el, k) => {
        const to = +el.dataset.count, d = +el.dataset.dec || 0;
        if (reduce) { el.textContent = fmt(to, d); return; }
        const t0 = performance.now() + k * 110, dur = 2200; let last = '';
        const step = (now) => { const p = clamp((now - t0) / dur), t = fmt(to * (1 - Math.pow(1 - p, 4)), d); if (t !== last) { el.textContent = t; last = t; } if (p < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      });
    };
    /* si blocca la larghezza di ogni numero a quella finale: durante il conteggio nulla si sposta */
    const lock = () => nums.forEach((el) => { const cur = el.textContent; el.style.minWidth = '0'; el.textContent = fmt(+el.dataset.count, +el.dataset.dec || 0); el.style.minWidth = el.getBoundingClientRect().width + 'px'; el.textContent = cur; });
    if (!reduce) nums.forEach((el) => { el.textContent = fmt(0, +el.dataset.dec || 0); });
    lock(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(lock);
    if (!pinned() && 'IntersectionObserver' in window) { const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { countUp(); io.disconnect(); } }), { threshold: 0.4 }); io.observe($('.n1__specs', sec)); }
    else if (!pinned()) countUp();
    if (rot) rot.addEventListener('input', upd);
    buttons.forEach((b) => b.addEventListener('click', () => {
      const m = b.dataset.model;
      if (pinned()) {
        /* con la sezione ferma, il selettore porta all'inizio del giro di quel modello */
        const total = sec.offsetHeight - innerHeight * (sec.classList.contains('n1--over') ? 2 : 1), top = sec.getBoundingClientRect().top + scrollY;
        const q = m === 'taxi' ? 0 : 0.5 + 0.002;
        scrollTo({ top: top + (lead + span * q) * total, behavior: 'smooth' });
      } else {
        manual = m; shown = m;
        buttons.forEach((x) => x.setAttribute('aria-checked', x === b ? 'true' : 'false'));
        if (desc) desc.innerHTML = info[m];
        kick();
      }
    }));
    addEventListener('scroll', upd, { passive: true });
    addEventListener('resize', () => { size(); upd(); draw(); });
    size(); load('taxi', 0); preload('taxi'); setTimeout(() => preload('tender'), 2500); upd(); draw();
  });

  /* pannelli verticali: quello sotto il mouse (o con il focus) si apre e mostra testo e bottone */
  $$('[data-cmpx]').forEach((row) => {
    const ps = $$('.cpanel', row);
    const open = (p) => ps.forEach((x) => x.classList.toggle('is-active', x === p));
    let timer = 0;
    ps.forEach((p) => {
      /* breve attesa: mentre i pannelli si allargano il mouse cambia pannello sotto il cursore, così si evitano scatti */
      p.addEventListener('mouseenter', () => { clearTimeout(timer); timer = setTimeout(() => open(p), 90); });
      p.addEventListener('mouseleave', () => clearTimeout(timer));
      p.addEventListener('focusin', () => open(p));
      p.addEventListener('click', () => open(p));
    });
  });

  /* mappa a tutto schermo: si muove solo dopo un clic, così lo scorrimento della pagina non resta intrappolato */
  $$('.spanel--map').forEach((p) => {
    const g = $('[data-mapgate]', p);
    if (!g) return;
    g.addEventListener('click', () => p.classList.add('is-live'));
    p.addEventListener('mouseleave', () => p.classList.remove('is-live'));
    document.addEventListener('touchstart', (e) => { if (!p.contains(e.target)) p.classList.remove('is-live'); }, { passive: true });
  });

  /* numeri che salgono da zero, tutti nello stesso tempo, appena la sezione compare.
     Usa un timer e l'orologio della pagina (non requestAnimationFrame, che si ferma in alcuni riquadri). */
  $$('[data-stats]').forEach((ul) => {
    const nums = $$('[data-to]', ul), host = ul.closest('section') || ul;
    if (reduce) return;                                   /* movimento ridotto: restano i valori finali */
    let started = false;
    const finish = () => nums.forEach((n) => { n.textContent = n.dataset.to; });
    const run = () => {
      if (started) return; started = true;
      const t0 = Date.now(), dur = 2200;
      const tick = setInterval(() => {
        const p = Math.min(1, (Date.now() - t0) / dur);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;      /* morbida in partenza e in arrivo */
        nums.forEach((n) => { n.textContent = Math.round(+n.dataset.to * e); });
        if (p >= 1) { clearInterval(tick); finish(); }
      }, 16);
    };
    const check = () => {
      const r = host.getBoundingClientRect(), vh = innerHeight || document.documentElement.clientHeight;
      if (r.bottom > 0 && r.top < vh * 0.88) run();       /* appena la sezione entra nello schermo */
    };
    nums.forEach((n) => { n.textContent = '0'; });         /* parte da zero */
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { io.disconnect(); run(); } }), { threshold: 0.12 });
      io.observe(host);
    }
    addEventListener('scroll', check, { passive: true }); addEventListener('resize', check);
    setTimeout(check, 300);
    const poll = setInterval(() => { if (started) clearInterval(poll); else check(); }, 150);
    setTimeout(() => { if (!started) finish(); }, 12000);   /* rete di sicurezza */
  });

  /* pulsanti che portano al form con dati già inseriti: data-prefill="servizio" data-vals='{"id":"valore"}' */
  $$('[data-prefill]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    let vals = {}; try { vals = JSON.parse(a.dataset.vals || '{}'); } catch (err) { /* nessun valore */ }
    if (window.nmPrefill) window.nmPrefill(a.dataset.prefill, vals);
  }));

  /* stampa / scarica la scheda barca */
  $$('[data-print]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.print(); }));

  /* ---------- manutenzione: zona → interventi → pacchetto ---------- */
  const pickr = $('[data-pickr]');
  if (pickr) {
    const ZONES = {
      'Interni': ['Carpenteria', 'Tappezzeria', 'Interni e allestimenti'],
      'Esterni': ['Antivegetativa e lucidatura', 'Verniciatura e finiture', 'Refitting e riparazioni', 'Rigging e vele', 'Wrapping'],
      'Motore': ['Tagliandi motori', 'Officina meccanica Mercury', 'Invernaggio o svernaggio'],
      'Impianti': ['Impianti di bordo', 'Sistemi Webasto', 'Elettronica Raymarine'],
      'Altro / Ho un dubbio': ['Perizie imbarcazioni', 'Certificati e marcatura CE', 'Non so: vorrei un consiglio']
    };
    const jobs = $('[data-jobs]', pickr), empty = $('[data-empty]', pickr);
    const picked = new Set();
    const render = (zone) => {
      jobs.textContent = '';
      if (!zone) { empty.hidden = false; return; }
      empty.hidden = true;
      ZONES[zone].forEach((j) => {
        const lab = document.createElement('label'); lab.className = 'check';
        const inp = document.createElement('input'); inp.type = 'checkbox'; inp.value = j; inp.checked = picked.has(j);
        inp.addEventListener('change', () => { if (inp.checked) picked.add(j); else picked.delete(j); });
        const sp = document.createElement('span'), b = document.createElement('b'); b.textContent = j; sp.append(b);
        lab.append(inp, sp); jobs.append(lab);
      });
    };
    $$('input[name="zona"]', pickr).forEach((r) => r.addEventListener('change', () => render(r.value)));
    render('');
    $('[data-pickr-go]', pickr).addEventListener('click', (e) => {
      e.preventDefault();
      const zone = ($('input[name="zona"]:checked', pickr) || {}).value || '';
      const list = [...picked];
      const txt = list.length ? 'Interventi richiesti' + (zone ? ' (' + zone + ')' : '') + ': ' + list.join(', ') + '.' : (zone ? 'Zona della barca: ' + zone + '.' : '');
      window.nmPrefill && window.nmPrefill('manutenzione', txt ? { 'm-desc': txt } : {});
    });
  }

  /* ---------- vendita: filtri, offerte con conto alla rovescia ---------- */
  const vf = $('[data-vf]');
  if (vf) {
    const cards = $$('.boat');
    const st = { cond: 'all', tipo: 'all', len: 'all', cost: 'all', brand: new URLSearchParams(location.search).get('marca') || '' };
    const countEl = $('[data-count]'), emptyEl = $('[data-empty]');
    const inLen = (l, k) => k === 'all' || (k === 'a' && l > 0 && l <= 8) || (k === 'b' && l > 8 && l <= 10) || (k === 'c' && l > 10);
    const inCost = (p, k) => k === 'all' || !p || (k === 'a' && p <= 50000) || (k === 'b' && p > 50000 && p <= 100000) || (k === 'c' && p > 100000 && p <= 150000) || (k === 'd' && p > 150000);
    const inCond = (c, k) => k === 'all' || (k === 'offerte' ? c.dataset.offer === '1' : k === 'novita' ? c.dataset.novita === '1' : c.dataset.kind === k);
    const apply = () => {
      let n = 0;
      cards.forEach((c) => {
        const ok = inCond(c, st.cond) && (st.tipo === 'all' || c.dataset.tipo === st.tipo) && inLen(parseFloat(c.dataset.len), st.len)
          && inCost(parseFloat(c.dataset.price), st.cost) && (!st.brand || c.dataset.brand === st.brand);
        c.hidden = !ok; if (ok) n++;
      });
      countEl.textContent = n; emptyEl.hidden = n > 0;
      /* sotto ogni scheda compare la scelta fatta, così si vede cosa è attivo */
      $$('.vf__tab', vf).forEach((t) => {
        const r = $('input[data-f="' + t.dataset.tab + '"]:checked', vf), small = $('[data-sel]', t);
        const on = r && r.value !== 'all';
        small.textContent = on ? r.nextElementSibling.textContent : ''; t.classList.toggle('has-sel', !!on);
      });
    };
    $$('input[type=radio]', vf).forEach((r) => r.addEventListener('change', () => { st[r.dataset.f] = r.value; apply(); }));
    const tabs = $$('.vf__tab', vf), panels = $$('.vf__opts', vf);
    const showTab = (k) => {
      tabs.forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === k));
      panels.forEach((p) => { p.hidden = p.id !== 'vfp-' + k; });
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => showTab(t.dataset.tab));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const nx = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; nx.focus(); showTab(nx.dataset.tab);
      });
    });
    $('[data-reset]', vf).addEventListener('click', () => {
      Object.assign(st, { cond: 'all', tipo: 'all', len: 'all', cost: 'all', brand: '' });
      $$('input[type=radio]', vf).forEach((r) => { r.checked = r.value === 'all'; }); apply();
    });
    apply();
  }
  /* conto alla rovescia delle offerte (anche in scheda e landing) */
  const cds = $$('.cd[data-until]');
  if (cds.length) {
    const tick = () => cds.forEach((c) => {
      const left = new Date(c.dataset.until) - Date.now(), out = $('[data-cd]', c);
      if (left <= 0) { out.textContent = 'conclusa'; c.classList.add('is-over'); $('b', c).textContent = 'Offerta'; return; }
      const d = Math.floor(left / 864e5), h = Math.floor(left % 864e5 / 36e5), m = Math.floor(left % 36e5 / 6e4), s = Math.floor(left % 6e4 / 1e3);
      out.textContent = 'termina tra ' + (d ? d + ' g ' : '') + h + ' h ' + m + ' min ' + s + ' s';
    });
    tick(); setInterval(tick, 1000);
  }

  /* ---------- confronto barche ---------- */
  const cw = $('[data-compare-table]');
  if (cw && window.NM_BOATS) {
    const names = (new URLSearchParams(location.search).get('modelli') || '').split('|').filter(Boolean);
    const sel = names.map((n) => window.NM_BOATS.find((b) => b.full === n)).filter(Boolean).slice(0, 3);
    if (sel.length < 2) {
      cw.innerHTML = '<p class="lead">Seleziona almeno due barche dal catalogo con il tasto “Confronta” per metterle a confronto.</p>';
    } else {
      const IMG = new URL('../img/foto/', document.querySelector('script[src*="pages.js"]').src).href;
      const fl = (b) => b.len ? String(b.len).replace('.', ',') + ' m' : '—';
      const row = (k, f) => '<tr><th scope="row">' + k + '</th>' + sel.map((b) => '<td>' + f(b) + '</td>').join('') + '</tr>';
      cw.innerHTML = '<div class="cmpwrap"><table class="cmptable"><thead><tr><td></td>' + sel.map((b) => '<th scope="col"><img src="' + IMG + esc(b.img) + '" alt="' + esc(b.full) + '" loading="lazy">' + esc(b.full) + '</th>').join('') + '</tr></thead><tbody>'
        + row('Marca', (b) => esc(b.brand)) + row('Tipologia', (b) => esc(b.tipo.charAt(0).toUpperCase() + b.tipo.slice(1))) + row('Condizione', (b) => esc(b.kind.charAt(0).toUpperCase() + b.kind.slice(1)))
        + row('Lunghezza', fl) + row('Anno', (b) => b.year || '—') + row('Prezzo', () => 'Da confermare')
        + row('Scheda', (b) => '<a class="link" href="' + esc(b.href) + '">Scheda barca</a>') + '</tbody></table></div>';
    }
  }

  /* ---------- noleggio: richiesta rapida e itinerari ---------- */
  const nr = $('[data-nr]');
  if (nr) {
    $('[data-nr-go]', nr).addEventListener('click', (e) => {
      e.preventDefault();
      const dal = $('#nr-dal').value, al = $('#nr-al').value, pers = $('#nr-pers').value;
      const vals = {}; if (dal) vals['n-data'] = dal; if (pers) vals['n-pers'] = pers;
      window.nmPrefill && window.nmPrefill('noleggio', vals);
    });
  }
  /* ---------- SOS: distanza porto a porto e stima del traino ---------- */
  const sc = $('[data-scalc]');
  if (sc) {
    /* distanza per acqua: porti con coordinate reali approssimate, percorso lungo l'asse navigabile del lago (3 rami che si incontrano davanti a Bellagio) */
    const PORTS = { 'Como': [45.8125, 9.0830], 'Cernobbio': [45.8412, 9.0766], 'Tremezzo': [45.9880, 9.2240], 'Menaggio': [46.0200, 9.2370], 'Bellagio': [45.9870, 9.2610],
      'Varenna': [46.0110, 9.2840], 'Mandello del Lario': [45.9163, 9.3197], 'Lecco': [45.8540, 9.3960], 'Bellano': [46.0420, 9.3060], 'Dervio': [46.0790, 9.3020],
      'Gravedona': [46.1480, 9.2910], 'Domaso': [46.1630, 9.3170], 'Colico': [46.1350, 9.3740] };
    const AXIS = [[45.8125, 9.0850], [45.8412, 9.0800], [45.8620, 9.1100], [45.9050, 9.1500], [45.9450, 9.1600], [45.9750, 9.2000], [45.9900, 9.2400], [45.9950, 9.2580]]; /* ramo di Como, fino al nodo davanti a Bellagio */
    const LECCO = [[45.9950, 9.2580], [45.9600, 9.2850], [45.9250, 9.3100], [45.8950, 9.3400], [45.8700, 9.3800], [45.8560, 9.3940]];
    const NORD = [[45.9950, 9.2580], [46.0150, 9.2650], [46.0450, 9.2750], [46.0850, 9.2900], [46.1150, 9.2850], [46.1450, 9.2950], [46.1500, 9.3300], [46.1380, 9.3700]];
    const hav = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
    /* grafo: nodi dell'asse + un nodo per ogni porto, agganciato al punto più vicino dell'asse (proiezione sul segmento) */
    const nodes = {}, adj = {};
    const link = (a, b, d) => { (adj[a] = adj[a] || {})[b] = d; (adj[b] = adj[b] || {})[a] = d; };
    const segs = [];
    [AXIS, LECCO, NORD].forEach((br, k) => br.forEach((p, i) => { nodes[k + ':' + i] = p; if (i) { link(k + ':' + (i - 1), k + ':' + i, hav(br[i - 1], p)); segs.push([k + ':' + (i - 1), k + ':' + i]); } }));
    link('0:7', '1:0', 0); link('0:7', '2:0', 0);
    Object.keys(PORTS).forEach((n) => {
      const p = PORTS[n]; let best = null;
      segs.forEach(([a, b]) => {
        const A = nodes[a], B = nodes[b], c = Math.cos(p[0] * Math.PI / 180);
        const dx = (B[1] - A[1]) * c, dy = B[0] - A[0], t = Math.max(0, Math.min(1, (((p[1] - A[1]) * c) * dx + (p[0] - A[0]) * dy) / (dx * dx + dy * dy)));
        const q = [A[0] + dy * t, A[1] + (B[1] - A[1]) * t], d = hav(p, q);
        if (!best || d < best.d) best = { d, q, a, b };
      });
      nodes['p:' + n] = p; const id = 'q:' + n; nodes[id] = best.q;
      const da = hav(best.q, nodes[best.a]), db = hav(best.q, nodes[best.b]);
      delete adj[best.a][best.b]; delete adj[best.b][best.a];
      link(best.a, id, da); link(id, best.b, db); link(id, 'p:' + n, best.d);
    });
    const dijkstra = (from, to) => {
      const D = { [from]: 0 }, todo = new Set(Object.keys(nodes));
      while (todo.size) { let u = null; todo.forEach((k) => { if (D[k] !== undefined && (u === null || D[k] < D[u])) u = k; }); if (u === null || u === to) break; todo.delete(u); Object.keys(adj[u] || {}).forEach((v) => { const d = D[u] + adj[u][v]; if (D[v] === undefined || d < D[v]) D[v] = d; }); }
      return D[to];
    };
    const km = (a, b) => dijkstra('p:' + a, 'p:' + b);
    /* TARIFFE SEGNAPOSTO (€ a km per classe di lunghezza, quota fissa): da sostituire con quelle reali */
    const RATE = { a: 5, b: 7, c: 10 }, BASE = 120, SPREAD = 0.15;
    const da = $('#c-da', sc), a = $('#c-a', sc), len = $('#c-len', sc), kmEl = $('[data-km]', sc), prEl = $('[data-price]', sc);
    const eur = (n) => '€ ' + (Math.round(n / 10) * 10).toLocaleString('it-IT');
    const calc = () => {
      if (da.value === a.value) { kmEl.textContent = '0'; prEl.textContent = 'Scegli due porti diversi'; return; }
      const dist = Math.max(2, Math.round(km(da.value, a.value)));
      const mid = BASE + dist * RATE[len.value];
      kmEl.textContent = dist;
      prEl.textContent = 'da ' + eur(mid * (1 - SPREAD)) + ' a ' + eur(mid * (1 + SPREAD));
    };
    [da, a, len].forEach((el) => el.addEventListener('change', calc));
    calc();
    const sf = $('[data-scalc-form]', sc);
    if (sf) sf.addEventListener('click', (e) => {
      e.preventDefault();
      window.nmPrefill && window.nmPrefill('sos', { 's-tipo': 'Traino da porto a porto', 's-da': da.value, 's-a': a.value });
    });
  }

  /* ---------- noleggio: itinerari, rilievo 3D del lago (three.js) con carosello e dettaglio ---------- */
  const itn = $('[data-itn]');
  if (itn) {
    const base = document.querySelector('script[src*="pages.js"]').src;
    const COLORS = { breve: '#005776', bellagio: '#C9D645', orientale: '#011631', sei: '#3E8FA8', giornata: '#E4572E' };
    const side = $('.itx__side', itn), rail = $('.itx__rail', itn), track = $('.itx__track', itn), gate = $('[data-gate]', itn);
    const cards = $$('.itx__card', itn), views = $$('.itx__view', itn);
    let ctl = null, view = null, hover = null;
    const wide = () => innerWidth >= 1000;
    const setView = (id) => {
      views.forEach((v) => { const on = v.dataset.view === (id || 'intro'); v.hidden = !on; v.classList.toggle('is-on', on); });
      itn.classList.toggle('is-detail', !!id);
      cards.forEach((c) => c.classList.toggle('is-cur', c.dataset.route === id));
    };
    const poisOf = (id) => $$('[data-poi]', $('[data-view="' + id + '"]', itn)).map((b) => { const [la, lo] = b.dataset.ll.split(',').map(Number); const sm = $('small', b); return { name: b.dataset.name, lat: la, lon: lo, img: b.dataset.img, text: sm ? sm.textContent : '', btn: b }; });
    /* popup della tappa: foto grande, nome e descrizione */
    const pop = $('.itx__pop', itn), popImg = $('[data-pop-img]', itn), popName = $('[data-pop-name]', itn), popText = $('[data-pop-text]', itn);
    const closePop = () => { if (!pop.hidden) { pop.hidden = true; if (ctl) ctl.hlPin(-1, false); } };
    const openPop = (i) => {
      if (!view) return; const p = poisOf(view)[i]; if (!p) return;
      popName.textContent = p.name; popText.textContent = p.text;
      popImg.style.backgroundImage = p.img ? 'url(' + p.img + ')' : ''; popImg.classList.toggle('is-ph', !p.img);
      pop.hidden = false; pop.classList.remove('is-in'); void pop.offsetWidth; pop.classList.add('is-in');
      if (ctl) { ctl.focusPin(i); ctl.hlPin(i, true); }
    };
    $('[data-pop-close]', itn).addEventListener('click', closePop);
    const open = (id) => {
      closePop(); view = id; hover = null; setView(id);
      if (ctl) ctl.openRoute(id, poisOf(id));
      const back = $('[data-back]', $('[data-view="' + id + '"]', itn)); if (back) back.focus({ preventScroll: true });
    };
    const close = () => {
      closePop(); const was = view; view = null; setView(null);
      if (ctl) ctl.closeRoute();
      const c = was && cards.find((x) => x.dataset.route === was); if (c) c.focus({ preventScroll: true });
    };
    cards.forEach((c) => {
      const id = c.dataset.route;
      c.addEventListener('mouseenter', () => { if (!view) { hover = id; if (ctl) ctl.setHover(id); } });
      c.addEventListener('focus', () => { if (!view) { hover = id; if (ctl) ctl.setHover(id); } });
      ['mouseleave', 'blur'].forEach((ev) => c.addEventListener(ev, () => { if (!view) { hover = null; if (ctl) ctl.setHover(null); } }));
      c.addEventListener('click', () => open(id));
    });
    $$('[data-back]', itn).forEach((b) => b.addEventListener('click', close));
    addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!pop.hidden) closePop(); else if (view) close(); });
    $$('[data-poi]', itn).forEach((b) => {
      const idx = () => $$('[data-poi]', b.closest('.itx__view')).indexOf(b);
      const on = (f) => () => { if (ctl) ctl.hlPin(idx(), f); };
      b.addEventListener('mouseenter', on(true)); b.addEventListener('mouseleave', on(false)); b.addEventListener('focus', on(true)); b.addEventListener('blur', on(false));
      b.addEventListener('click', () => openPop(idx()));
    });
    $$('[data-zoom]', itn).forEach((b) => b.addEventListener('click', () => { if (ctl) ctl.zoomBy(+b.dataset.zoom); }));
    const rs = $('[data-reset]', itn); if (rs) rs.addEventListener('click', () => { if (view) close(); else if (ctl) ctl.resetView(); });
    const navs = $$('[data-nav]', itn);
    const navUpd = () => { const over = track.scrollWidth > track.clientWidth + 4; navs.forEach((n) => { n.hidden = !over; }); };
    navs.forEach((n) => n.addEventListener('click', () => track.scrollBy({ left: +n.dataset.nav * Math.max(260, track.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' })));
    addEventListener('resize', navUpd); navUpd(); setTimeout(navUpd, 400);

    /* spazio occupato da testo e carosello: la scena si sposta per restare visibile accanto */
    const offsets = () => {
      const r = itn.getBoundingClientRect();
      if (wide()) return { l: view ? side.offsetWidth * 0.9 : side.offsetWidth * 0.8, r: 0, t: 0, b: view ? 0 : rail.offsetHeight + 20 };
      return { l: 0, r: 0, t: view ? 0 : side.offsetHeight * 0.55, b: view ? Math.min(innerHeight * 0.46, 380) : rail.offsetHeight + 8 };
    };
    const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script')); document.head.appendChild(s); });
    const webgl = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; } };
    const start = () => {
      gate.innerHTML = '<p class="itx__loading">Costruisco il lago…</p>'; gate.hidden = false;
      const jobs = [window.THREE ? Promise.resolve() : loadScript('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'), window.nmItn3d ? Promise.resolve() : loadScript(new URL('itinerari3d.js', base).href)];
      Promise.all(jobs).then(() => {
        ctl = window.nmItn3d.create({ canvasHost: $('[data-cv]', itn), pinsHost: $('[data-pins]', itn), demUrl: new URL('../img/itin/lago-dem.png', base).href, colors: COLORS, reduce, offsets, onPin: (i) => openPop(i) });
        return ctl.ready;
      }).then(() => {
        gate.hidden = true; itn.classList.add('is-3d');
        if (view) ctl.openRoute(view, poisOf(view)); else if (hover) ctl.setHover(hover);
        addEventListener('resize', () => { ctl.refit(); ctl.resize(); });
      }).catch(() => { gate.innerHTML = '<p>Non riesco a caricare la mappa 3D in questo momento. Scegli comunque un itinerario dal carosello per leggerne i dettagli.</p>'; gate.hidden = false; });
    };
    if (!webgl()) { gate.innerHTML = '<p>Il tuo browser non mostra la mappa 3D. Scegli comunque un itinerario dal carosello per leggerne i dettagli.</p>'; }
    else if (window.nmConsent && !window.nmConsent.has('maps')) {
      gate.innerHTML = '<div class="consent-ph"><p>Per vedere la mappa 3D degli itinerari serve una libreria grafica ospitata su cdnjs (Cloudflare), che può ricevere il tuo indirizzo IP.</p><button class="btn btn--main" type="button" data-consent-allow>Attiva la mappa</button></div>';
      window.nmConsent.on(() => { if (window.nmConsent.has('maps') && !ctl) start(); });
    } else start();
  }

  /* ---------- noleggio: tariffe, scegli la durata e il prezzo sale come un contatore ---------- */
  $$('[data-tcalc]').forEach((root) => {
    const out = $('[data-price]', root), note = $('[data-note]', root), host = root.closest('section'), cta = $('[data-tcta]', host);
    const radios = $$('input[type=radio]', root);
    let shown = 0, timer = 0, started = false;
    const show = (v) => { shown = v; out.textContent = v.toLocaleString('it-IT'); };
    const count = (to) => {
      clearInterval(timer);
      if (reduce) { show(to); return; }
      const from = shown, t0 = Date.now(), dur = 900;
      timer = setInterval(() => {
        const p = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        show(Math.round(from + (to - from) * e));
        if (p >= 1) clearInterval(timer);
      }, 16);
    };
    const apply = () => {
      const r = radios.find((x) => x.checked); if (!r) return;
      note.textContent = r.dataset.text;
      if (cta) cta.dataset.vals = JSON.stringify({ 'n-ore': r.value });
      if (started) count(+r.dataset.amount);
    };
    radios.forEach((r) => r.addEventListener('change', apply));
    const begin = () => { if (started) return; started = true; count(+radios.find((x) => x.checked).dataset.amount); };
    if (!reduce) { show(0); } else { show(+radios.find((x) => x.checked).dataset.amount); started = true; }
    apply();
    const check = () => { const rc = host.getBoundingClientRect(), vh = innerHeight || document.documentElement.clientHeight; if (rc.bottom > 0 && rc.top < vh * 0.8) begin(); };
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { io.disconnect(); begin(); } }), { threshold: 0.25 }); io.observe(host); }
    addEventListener('scroll', check, { passive: true }); setTimeout(check, 300);
    const poll = setInterval(() => { if (started) clearInterval(poll); else check(); }, 150);
    setTimeout(begin, 12000);
  });

  /* ---------- slider a ciclo continuo (noleggio: perché scegliere) ---------- */
  $$('[data-lsl]').forEach((root) => {
    const sec = root.closest('section'), track = $('.lsl__track', root), vp = $('.lsl__viewport', root);
    const orig = $$('.lsl__item', track), N = orig.length, segs = $$('.lsl__bar i', root);
    [0, 1].forEach(() => orig.forEach((it) => { const c = it.cloneNode(true); c.setAttribute('aria-hidden', 'true'); $$('a,button', c).forEach((x) => { x.tabIndex = -1; }); track.append(c); }));
    const items = () => $$('.lsl__item', track);
    let idx = N, step = 0, timer = 0, hovered = false, visible = false, ticking = false;
    const measure = () => { const it = items(); step = it[1].getBoundingClientRect().left - it[0].getBoundingClientRect().left; };
    const place = (animate) => {
      track.style.transition = animate && !reduce ? '' : 'none';
      track.style.transform = 'translate3d(' + (-idx * step) + 'px,0,0)';
      segs.forEach((s, k) => s.classList.toggle('on', k <= idx % N));
    };
    const go = (d) => { if (ticking && !reduce) return; idx += d; ticking = true; place(true); if (reduce) settle(); };
    const settle = () => { ticking = false; if (idx >= 2 * N) { idx -= N; place(false); } else if (idx < N) { idx += N; place(false); } };
    track.addEventListener('transitionend', (e) => { if (e.target === track) settle(); });
    $('[data-lnext]', sec).addEventListener('click', () => { go(1); restart(); });
    $('[data-lprev]', sec).addEventListener('click', () => { go(-1); restart(); });
    /* trascinamento / swipe */
    let sx = null;
    vp.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    vp.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 45) { go(dx < 0 ? 1 : -1); restart(); } });
    vp.addEventListener('pointercancel', () => { sx = null; });
    const restart = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => { if (!hovered && visible && !document.hidden) go(1); }, 3200); };
    ['mouseenter', 'focusin'].forEach((ev) => root.addEventListener(ev, () => { hovered = true; }));
    ['mouseleave', 'focusout'].forEach((ev) => root.addEventListener(ev, () => { hovered = false; }));
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((x) => { visible = x.isIntersecting; }), { threshold: 0.3 }).observe(root); else visible = true;
    addEventListener('resize', () => { measure(); place(false); });
    const init = () => { measure(); place(false); restart(); };
    if (document.readyState === 'complete') init(); else addEventListener('load', init);
    setTimeout(() => { if (!step) init(); }, 400);
  });

  /* carousel con scorrimento automatico (e manuale): si ferma con mouse o tastiera */
  $$('[data-carousel][data-auto]').forEach((car) => {
    if (reduce) return;
    const sec = car.closest('section'), next = $('[data-next]', sec), track = $('.carousel__track', car);
    let paused = false, visible = false;
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((e) => { visible = e.isIntersecting; }), { threshold: 0.3 }).observe(car); else visible = true;
    setInterval(() => { if (paused || !visible || document.hidden) return; if (next.disabled) track.scrollTo({ left: 0, behavior: 'smooth' }); else next.click(); }, 3600);
    ['mouseenter', 'focusin'].forEach((ev) => car.addEventListener(ev, () => { paused = true; }));
    ['mouseleave', 'focusout'].forEach((ev) => car.addEventListener(ev, () => { paused = false; }));
  });

  /* ---------- news: selettore delle categorie ---------- */
  const nf = $('[data-nf]');
  if (nf) {
    const arts = $$('.acard'), empt = $('[data-empty]');
    $$('input[type=radio]', nf).forEach((r) => r.addEventListener('change', () => {
      let n = 0;
      arts.forEach((a) => { const ok = r.value === 'all' || a.dataset.tag === r.value; a.hidden = !ok; if (ok) n++; });
      if (empt) empt.hidden = n > 0;
    }));
  }

  /* ---------- news: newsletter (anteprima) ---------- */
  const nl = $('[data-newsletter]');
  if (nl) nl.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = $('#nl-mail'), p = $('#nl-priv'), err = $('#nl-err');
    const okM = m.checkValidity(), okP = p.checked;
    err.textContent = !okM ? 'Scrivi un indirizzo email valido.' : (!okP ? 'Per iscriverti devi accettare l’informativa.' : '');
    m.setAttribute('aria-invalid', !okM);
    if (okM && okP) $('[data-nl-ok]', nl).hidden = false;
  });
})();
