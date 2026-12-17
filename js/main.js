(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) document.documentElement.classList.add('no-motion');

  /* header: solido dopo lo scroll */
  const header = $('#header');
  const onScroll = () => header.classList.toggle('is-solid', scrollY > 40);
  onScroll(); addEventListener('scroll', onScroll, { passive: true });

  /* menu a pannello (come mockup): si apre da sinistra */
  const menuBtn = $('#menu-btn'), drawer = $('#drawer'), scrim = $('#scrim'), closeBtn = $('#close-btn');
  const behind = $$('main, footer, .mobile-bar, #header');
  function setDrawer(open) {
    menuBtn.setAttribute('aria-expanded', open);
    drawer.classList.toggle('is-open', open); scrim.classList.toggle('is-on', open);
    document.body.classList.toggle('menu-open', open);
    behind.forEach((el) => { if (open) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
    if (open) setTimeout(() => closeBtn.focus(), 60); else menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => setDrawer(true));
  closeBtn.addEventListener('click', () => setDrawer(false));
  scrim.addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false); });
  $$('#drawer a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  /* carosello servizi: frecce, tastiera, barra di avanzamento */
  $$('[data-carousel]').forEach((car) => {
    const track = $('.carousel__track', car), bar = $('[data-bar]', car);
    const sec = car.closest('section');
    const prev = $('[data-prev]', sec), next = $('[data-next]', sec);
    const step = () => (track.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 4));
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft >= max - 2;
      const vis = track.clientWidth / track.scrollWidth;
      bar.style.width = (vis * 100) + '%';
      bar.style.transform = 'translateX(' + (max > 0 ? (track.scrollLeft / max) * (1 / vis - 1) * 100 : 0) + '%)';
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
    });
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', update); update();
  });

  /* come funziona: sezione agganciata. La pagina resta ferma su ogni fase e scende solo con altro scroll */
  $$('[data-how]').forEach((sec) => {
    const steps = $$('.how__step', sec), imgs = $$('.how__frame img', sec), num = $('[data-how-num]', sec);
    let cur = -1;
    const set = (i) => {
      if (i === cur) return; cur = i;
      steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
      imgs.forEach((m, k) => m.classList.toggle('is-active', k === i));
      num.textContent = '0' + (i + 1);
    };
    const total = () => sec.offsetHeight - innerHeight;
    const onS = () => {
      const p = Math.min(1, Math.max(0, -sec.getBoundingClientRect().top / total()));
      set(Math.min(steps.length - 1, Math.floor(p * steps.length)));
    };
    addEventListener('scroll', onS, { passive: true }); addEventListener('resize', onS); onS();
    const goto = (i) => scrollTo({ top: sec.offsetTop + ((i + 0.5) / steps.length) * total(), behavior: reduce ? 'auto' : 'smooth' });
    steps.forEach((s, i) => { s.tabIndex = 0; s.addEventListener('click', () => goto(i)); s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goto(i); } }); });
  });

  /* testimonianze: arco con i clienti, quello attivo sta all'apice; la citazione cambia di conseguenza */
  $$('[data-quotes]').forEach((sec) => {
    const arc = $('[data-arc]', sec), items = $$('.rv', arc), quotes = $$('.rq', sec);
    const N = items.length, DUR = 3600;
    sec.classList.add('is-js');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'arc'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path'); svg.append(path); arc.prepend(svg);
    let active = 0, timer = null, userPaused = reduce, hover = false;

    const layout = () => {
      const H = arc.clientHeight, desk = innerWidth >= 900;
      const R = H * 0.95, step = desk ? 21 : 25, apexX = desk ? 150 : 62, av = 56;
      const cx = apexX - R, cy = H / 2, rad = (d) => d * Math.PI / 180;
      items.forEach((el, i) => {
        let off = ((i - active) % N + N) % N; if (off > N / 2) off -= N;
        const th = rad(off * step), x = cx + R * Math.cos(th), y = cy + R * Math.sin(th);
        const a = Math.abs(off);
        el.style.transform = 'translate(' + (x - av / 2).toFixed(1) + 'px,' + (y - av / 2).toFixed(1) + 'px)';
        el.style.opacity = a === 0 ? 1 : a === 1 ? 1 : 0;
        el.style.zIndex = 10 - a;
        el.classList.toggle('is-active', off === 0);
        el.setAttribute('aria-hidden', a > 1 ? 'true' : 'false');
        const b = $('button', el); b.tabIndex = a > 1 ? -1 : 0; b.setAttribute('aria-current', off === 0 ? 'true' : 'false');
      });
      const lim = Math.min(rad(step * 1.7), Math.asin(Math.min(1, (H / 2) / R)) * 0.98), x1 = cx + R * Math.cos(-lim), y1 = cy + R * Math.sin(-lim), x2 = cx + R * Math.cos(lim), y2 = cy + R * Math.sin(lim);
      path.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A' + R.toFixed(1) + ' ' + R.toFixed(1) + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      quotes.forEach((q, i) => { q.classList.toggle('is-active', i === active); q.setAttribute('aria-hidden', i === active ? 'false' : 'true'); });
    };
    /* barra di avanzamento = unico orologio: quando finisce passa al cliente successivo.
       Riparte da zero a ogni cambio (automatico o con clic). Resta ferma se la sezione non è visibile,
       se il mouse è sulla citazione o se c'è il focus da tastiera. */
    const prog = $('[data-qprog]', sec);
    let inView = false, started = false, hoverQ = false, kbFocus = false;
    const sync = () => sec.classList.toggle('is-paused', userPaused || !inView || hoverQ || kbFocus);
    const run = () => {
      prog.classList.remove('run'); void prog.offsetWidth;
      if (userPaused) return;
      sync();
      prog.style.setProperty('--q-dur', DUR + 'ms'); prog.classList.add('run');
    };
    const go = (d) => { active = ((active + d) % N + N) % N; layout(); run(); };
    const to = (i) => { if (i === active) { run(); return; } active = i; layout(); run(); };
    prog.addEventListener('animationend', () => go(1));

    items.forEach((el, i) => $('button', el).addEventListener('click', () => to(i)));
    const col = $('.rq-col', sec);
    col.addEventListener('mouseenter', () => { hoverQ = true; sync(); });
    col.addEventListener('mouseleave', () => { hoverQ = false; sync(); });
    sec.addEventListener('focusin', (e) => { kbFocus = e.target.matches(':focus-visible'); sync(); });
    sec.addEventListener('focusout', () => { kbFocus = false; sync(); });
    sec.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
    addEventListener('resize', layout);
    arc.classList.add('no-anim'); layout(); sync();
    requestAnimationFrame(() => requestAnimationFrame(() => arc.classList.remove('no-anim')));
    /* parte (da zero) solo quando la sezione entra nello schermo; si ferma quando esce */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => en.forEach((e) => {
        inView = e.isIntersecting; sync();
        if (inView && !started) { started = true; run(); }
      }), { threshold: 0.45 }).observe(sec);
    } else { inView = true; started = true; run(); }
  });

  /* momento: scritte che si riempiono con lo scroll */
  const fills = $$('.fill');
  let ticking = false;
  const paint = () => {
    const vh = innerHeight;
    fills.forEach((el) => {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.92 - r.top) / (vh * 0.5)));
      el.style.setProperty('--p', (reduce ? 100 : p * 100).toFixed(1) + '%');
    });
    ticking = false;
  };
  if (fills.length) {
    paint();
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
    addEventListener('resize', paint);
  }

  /* sipario sulla foto SOS: una volta sola */
  $$('.sos__media').forEach((sos) => {
    if ('IntersectionObserver' in window && !reduce) {
      const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { sos.classList.add('is-in'); io.disconnect(); } }), { threshold: 0.35 });
      io.observe(sos);
    } else sos.classList.add('is-in');
  });

  /* filtri vendita */
  const chips = $$('.chip'), boats = $$('.boat');
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((x) => x.setAttribute('aria-pressed', x === c));
    const f = c.dataset.filter;
    boats.forEach((b) => { b.hidden = !(f === 'all' || b.dataset.kind === f); });
  }));

  /* confronto barche */
  const tray = $('#tray'), trayText = $('#tray-text'), trayLink = $('#tray-link');
  const boxes = $$('[data-compare]');
  const refreshTray = () => {
    const on = boxes.filter((b) => b.checked);
    const names = on.map((b) => b.closest('.boat').dataset.name);
    boxes.forEach((b) => { b.disabled = !b.checked && on.length >= 3; });
    tray.classList.toggle('is-on', on.length > 0);
    trayText.textContent = on.length === 1 ? `${names[0]}: scegline un'altra da confrontare` : `${on.length} barche selezionate: ${names.join(', ')}`;
    trayLink.setAttribute('aria-disabled', on.length < 2);
    trayLink.style.opacity = on.length < 2 ? .5 : 1;
    trayLink.style.pointerEvents = on.length < 2 ? 'none' : '';
    trayLink.href = new URL('../vendita/confronta/index.html', document.querySelector('script[src*="main.js"]').src).href;
  };
  boxes.forEach((b) => b.addEventListener('change', refreshTray));


  /* modulo che compare sopra una foto fissa: la foto si dissolve nel grigio mentre il modulo sale (come lusben.com) */
  const rscene = $('.reqscene');
  if (rscene && !reduce) {
    let rt = false;
    const rupd = () => {
      rt = false;
      const vh = innerHeight, top = rscene.getBoundingClientRect().top;
      rscene.style.setProperty('--o', innerWidth < 900 ? 1 : Math.max(0, Math.min(1, (vh - top) / (vh * 1.35))).toFixed(3));
    };
    const rk = () => { if (!rt) { rt = true; requestAnimationFrame(rupd); } };
    addEventListener('scroll', rk, { passive: true }); addEventListener('resize', rk); rupd();
  }

  if ($('#form')) {
  /* modulo: gruppi dinamici per servizio */
  const form = $('#form');
  const groups = $$('[data-group]', form);
  const radios = $$('input[name=servizio]', form);
  const showGroup = (v) => groups.forEach((g) => { g.hidden = g.dataset.group !== v; });
  /* modulo a passi: 1 servizio, 2 dettagli, 3 contatti, con numeri nei cerchi e linea di avanzamento */
  const stepEls = $$('.fstep', form), bar = $('#fsteps'), dots = $$('.fsteps__i', form);
  const prevB = $('[data-prev]', form), nextB = $('[data-next]', form), sendB = $('[data-submit]', form);
  let cur = 1, maxStep = 1;
  const goTo = (n, focus = true) => {
    cur = n; maxStep = Math.max(maxStep, n);
    stepEls.forEach((s) => { s.hidden = +s.dataset.step !== n; });
    dots.forEach((d, i) => {
      const k = i + 1, b = $('button', d);
      d.classList.toggle('is-current', k === n); d.classList.toggle('is-done', k < n);
      b.disabled = k > maxStep; if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    bar.style.setProperty('--p', (n - 1) / (dots.length - 1));
    prevB.hidden = n === 1; nextB.hidden = n === 1 || n === dots.length; sendB.hidden = n !== dots.length;
    if (focus) {
      const lg = $('legend', stepEls[n - 1]); if (lg) lg.focus({ preventScroll: true });
      const top = form.getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * 0.6) form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  };
  nextB.addEventListener('click', () => goTo(Math.min(cur + 1, dots.length)));
  prevB.addEventListener('click', () => goTo(Math.max(cur - 1, 1)));
  dots.forEach((d, i) => $('button', d).addEventListener('click', () => { if (i + 1 <= maxStep) goTo(i + 1); }));
  /* precompila il form dalle altre sezioni della pagina: nmPrefill('manutenzione', { 'm-desc': '...' }) e scorre al form */
  window.nmPrefill = (service, vals = {}) => {
    const r = radios.find((x) => x.value === service);
    if (r) { r.checked = true; showGroup(service); goTo(2, false); }
    Object.keys(vals).forEach((id) => { const el = document.getElementById(id); if (el) { el.value = vals[id]; el.dispatchEvent(new Event('input', { bubbles: true })); } });
    const sec = document.getElementById('richiesta');
    if (sec) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  /* passo 1: nessun servizio preselezionato; scegliere un servizio porta subito ai dettagli (niente freccia) */
  radios.forEach((r) => { r.checked = false; r.addEventListener('click', () => { showGroup(r.value); if (cur === 1) goTo(2); }); });
  $$('[data-service]').forEach((a) => a.addEventListener('click', () => {
    const r = radios.find((x) => x.value === a.dataset.service);
    if (r) { r.checked = true; showGroup(r.value); goTo(2, false); }
  }));

  /* validazione con errore sotto il campo */
  const msgs = { nome: 'Scrivi il tuo nome e cognome.', telefono: 'Scrivi un numero di telefono per richiamarti.', email: 'Scrivi un indirizzo email valido.', privacy: 'Per inviare la richiesta devi accettare l\'informativa.' };
  const errEl = (f) => $('#e-' + ({ nome: 'nome', telefono: 'tel', email: 'mail', privacy: 'priv' }[f.name]));
  const check = (f) => {
    const ok = f.checkValidity(); const e = errEl(f);
    f.setAttribute('aria-invalid', !ok); if (e) e.textContent = ok ? '' : msgs[f.name]; return ok;
  };
  const req = $$('[required]', form);
  req.forEach((f) => f.addEventListener('blur', () => check(f)));
  req.forEach((f) => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (cur === 1 && !radios.some((r) => r.checked)) return;   /* nessun servizio scelto: resta al passo 1 */
    if (cur < dots.length) { goTo(cur + 1); return; }   /* Invio nei passi precedenti = Continua */
    const results = req.map(check);
    if (results.includes(false)) { req[results.indexOf(false)].focus(); return; }
    const data = new FormData(form);
    const svc = radios.find((r) => r.checked);
    const labels = { manutenzione: 'Manutenzione', 'posto-barca': 'Posto barca o rimessaggio', vendita: 'Vendita', noleggio: 'Noleggio', sos: 'SOS e assistenza' };
    const rows = [['Servizio', labels[svc.value]]];
    $$('[data-group="' + svc.value + '"] input, [data-group="' + svc.value + '"] select, [data-group="' + svc.value + '"] textarea', form).forEach((el) => {
      if (el.type === 'file') { if (el.files.length) rows.push(['Allegati', el.files.length + ' file']); return; }
      if (el.value) rows.push([$('label[for="' + el.id + '"]')?.textContent || el.name, el.value]);
    });
    rows.push(['Nome', data.get('nome')], ['Telefono', data.get('telefono')], ['Email', data.get('email')]);
    const dl = $('#summary-list'); dl.textContent = '';
    rows.forEach(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); });
    stepEls.forEach((x) => { x.hidden = true; }); $('.fnav', form).hidden = true;
    dots.forEach((d) => { d.classList.toggle('is-current', false); d.classList.add('is-done'); $('button', d).setAttribute('aria-current', 'false'); }); bar.style.setProperty('--p', 1);
    const s = $('#summary'); s.hidden = false; s.focus(); s.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  });
  }
})();

/* === VERSIONE 2 === */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* comparsa al scroll (solo elementi [data-rv]) */
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-rv');
    const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    $$('[data-rv]').forEach((el) => io.observe(el));
  }

  /* pulsante fisso contatti */
  const fab = $('[data-fab]');
  if (fab) {
    const btn = $('.fab__btn', fab), panel = $('.fab__panel', fab);
    const set = (on) => {
      fab.classList.toggle('is-open', on); btn.setAttribute('aria-expanded', on);
      btn.setAttribute('aria-label', on ? 'Chiudi i contatti' : 'Contattaci');
      panel.inert = !on;
    };
    panel.inert = true;
    btn.addEventListener('click', () => set(!fab.classList.contains('is-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fab.classList.contains('is-open')) { set(false); btn.focus(); } });
    document.addEventListener('click', (e) => { if (fab.classList.contains('is-open') && !fab.contains(e.target)) set(false); });
    $$('a', panel).forEach((a) => a.addEventListener('click', () => set(false)));
  }

  /* "Di quale servizio hai bisogno?": scegli il servizio e il modulo si espande sotto */
  $$('[data-qf]').forEach((qf) => {
    const form = $('form', qf), radios = $$('input[name="q-servizio"]', qf), panel = $('.qf__panel', qf);
    const groups = $$('[data-group]', panel), done = $('.qf__done', qf);
    const labels = { manutenzione: 'Manutenzione', 'posto-barca': 'Posto barca e rimessaggio', vendita: 'Vendita', noleggio: 'Noleggio', sos: 'Assistenza a bordo' };
    let last = null;
    panel.inert = true;
    const show = (v) => {
      groups.forEach((g) => { g.hidden = g.dataset.group !== v; });
      panel.classList.add('is-open'); panel.inert = false; done.hidden = true;
    };
    const hide = () => { panel.classList.remove('is-open'); panel.inert = true; };
    radios.forEach((r) => r.addEventListener('click', () => {
      if (last === r.value && qf.dataset.qf !== 'fixed') { r.checked = false; last = null; hide(); return; }
      last = r.value; show(r.value);
      if (!reduce && !qf.dataset.qfOpen) setTimeout(() => { const c = $('.qf__card', panel); const b = c.getBoundingClientRect(); if (b.bottom > innerHeight - 20) scrollBy({ top: b.bottom - innerHeight + 40, behavior: 'smooth' }); }, 420);
    }));
    const pre = qf.dataset.qfOpen;
    if (pre) { const r = radios.find((x) => x.value === pre); if (r) { r.checked = true; last = pre; show(pre); } }

    const msgs = { nome: 'Scrivi il tuo nome e cognome.', telefono: 'Scrivi un numero di telefono per richiamarti.', email: 'Scrivi un indirizzo email valido.', privacy: 'Per inviare la richiesta devi accettare l\'informativa.' };
    const key = { nome: 'nome', telefono: 'tel', email: 'mail', privacy: 'priv' };
    const req = $$('[required]', form);
    const check = (f) => { const ok = f.checkValidity(); const e = $('#q-e-' + key[f.name] + (qf.dataset.qid || ''), qf); f.setAttribute('aria-invalid', !ok); if (e) e.textContent = ok ? '' : msgs[f.name]; return ok; };
    req.forEach((f) => { f.addEventListener('blur', () => check(f)); f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }); });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const svc = radios.find((r) => r.checked); if (!svc) return;
      const res = req.map(check); if (res.includes(false)) { req[res.indexOf(false)].focus(); return; }
      const data = new FormData(form);
      const rows = [['Servizio', labels[svc.value]]];
      $$('[data-group="' + svc.value + '"] input, [data-group="' + svc.value + '"] select, [data-group="' + svc.value + '"] textarea', form).forEach((el) => {
        if (el.type === 'file') { if (el.files.length) rows.push(['Allegati', el.files.length + ' file']); return; }
        if (el.value) rows.push([$('label[for="' + el.id + '"]')?.textContent || el.name, el.value]);
      });
      rows.push(['Nome', data.get('nome')], ['Telefono', data.get('telefono')], ['Email', data.get('email')]);
      const dl = $('dl', done); dl.textContent = '';
      rows.forEach(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); });
      hide(); done.hidden = false; done.focus(); done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
  });
  /* Manutenzione: aree di lavorazione (tab) e scheda attiva */
  $$('[data-lavt]').forEach((sec) => {
    const tabs = $$('[role="tab"]', sec), panels = $$('[role="tabpanel"]', sec);
    const pick = (i, focus) => {
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== i; p.classList.remove('is-swap'); });
      const p = panels[i]; void p.offsetWidth; if (!reduce) p.classList.add('is-swap');
      $$('.lc', p).forEach((c, k) => c.classList.toggle('is-active', k === 0));
      if (focus) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(i));
      t.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
      });
    });
    panels.forEach((p) => {
      const cards = $$('.lc', p);
      const on = (c) => cards.forEach((x) => x.classList.toggle('is-active', x === c));
      cards.forEach((c) => { c.addEventListener('mouseenter', () => on(c)); c.addEventListener('focusin', () => on(c)); c.addEventListener('click', () => on(c)); });
    });
  });

  /* pulsanti "Scegli questa soluzione": aprono il modulo esteso già compilato */
  $$('[data-qf-pick]').forEach((a) => a.addEventListener('click', (e) => {
    const qf = $('[data-qf]'); if (!qf) return;
    e.preventDefault();
    const r = $('input[name="q-servizio"][value="' + a.dataset.qfPick + '"]', qf);
    if (r && !r.checked) r.click();
    let vals = {}; try { vals = JSON.parse(a.dataset.vals || '{}'); } catch (_) {}
    Object.keys(vals).forEach((id) => { const el = document.getElementById(id); if (el) { el.value = vals[id]; el.dispatchEvent(new Event('input', { bubbles: true })); } });
    qf.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }));

  /* fasce a pagina intera: immagine e scheda scorrono a velocità diverse (parallasse) */
  const fb = $$('.fband');
  if (fb.length && !reduce && window.matchMedia('(min-width: 900px)').matches) {
    let tick = false;
    const run = () => {
      tick = false;
      const vh = innerHeight;
      fb.forEach((b) => {
        const r = b.getBoundingClientRect();
        if (r.bottom < -vh * 0.2 || r.top > vh * 1.2) return;
        const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
        const img = b.querySelector('.fband__bg'), card = b.querySelector('.fband__card');
        if (img) img.style.translate = '0 ' + ((p - 0.5) * -70).toFixed(1) + 'px';
        if (card) card.style.translate = '0 ' + ((0.5 - p) * 90).toFixed(1) + 'px';
      });
    };
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(run); } };
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); run();
  }

  /* gli elementi "wipe" partono tagliati e quindi non risultano mai visibili: li osservo tramite il contenitore */
  if (!reduce && 'IntersectionObserver' in window) {
    const wipes = $$('[data-rv="wipe"]');
    if (wipes.length) {
      const wio = new IntersectionObserver((en) => en.forEach((e) => {
        if (!e.isIntersecting) return;
        wipes.filter((w) => w.parentElement === e.target).forEach((w) => w.classList.add('is-in'));
        wio.unobserve(e.target);
      }), { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
      new Set(wipes.map((w) => w.parentElement)).forEach((el) => wio.observe(el));
    }
  }
})();
