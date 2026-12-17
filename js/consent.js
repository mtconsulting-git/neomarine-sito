/* Consenso ai cookie e ai contenuti di terze parti (mappe).
   Il sito non usa cookie di profilazione: oggi l'unica scelta riguarda le mappe (OpenStreetMap / Google Maps).
   La scelta si salva nel browser e si può cambiare da "Preferenze cookie" nel footer. */
(() => {
  'use strict';
  const KEY = 'nm-consent-v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* senza storage la scelta vale solo per questa pagina */ } mem = v; };
  let mem = read();
  const subs = [];
  const api = window.nmConsent = {
    has: (k) => !!(mem && mem[k]),
    decided: () => !!mem,
    on: (fn) => subs.push(fn),
  };
  const set = (maps) => { write({ maps: !!maps, t: Date.now() }); subs.forEach((f) => f()); gate(); };

  /* contenuti incorporati (iframe) bloccati finché non c'è il consenso */
  function gate() {
    document.querySelectorAll('[data-consent-frame]').forEach((box) => {
      const f = box.querySelector('iframe[data-src]');
      if (api.has('maps') && f && !f.src) { f.src = f.dataset.src; box.classList.add('is-on'); }
      if (!api.has('maps') && f && f.src) { f.removeAttribute('src'); box.classList.remove('is-on'); }
    });
  }

  let banner;
  function build() {
    banner = document.createElement('div');
    banner.className = 'cookie on-dark'; banner.id = 'cookie'; banner.setAttribute('role', 'dialog'); banner.setAttribute('aria-labelledby', 'cookie-h'); banner.hidden = true;
    banner.innerHTML = '<div class="cookie__in"><h2 id="cookie-h">La tua privacy</h2>'
      + '<p>Il sito usa solo ciò che serve per funzionare. Con il tuo consenso mostriamo anche le mappe, fornite da servizi esterni (OpenStreetMap e Google Maps) che possono ricevere il tuo indirizzo IP. <a href="' + new URL('../cookie/index.html', document.querySelector('script[src*="consent.js"]').src).href + '">Cookie policy</a></p>'
      + '<fieldset class="cookie__opts" hidden><legend class="sr-only">Preferenze</legend>'
      + '<label><input type="checkbox" checked disabled> Necessari <small>sempre attivi</small></label>'
      + '<label><input type="checkbox" data-opt-maps> Mappe di terze parti <small>OpenStreetMap, Google Maps</small></label></fieldset>'
      + '<div class="cookie__act"><button class="btn btn--main" type="button" data-c="all">Accetta tutto</button>'
      + '<button class="btn btn--alt" type="button" data-c="none">Solo necessari</button>'
      + '<button class="cookie__more" type="button" data-c="custom" aria-expanded="false">Personalizza</button></div></div>';
    document.body.appendChild(banner);
    const opts = banner.querySelector('.cookie__opts'), more = banner.querySelector('[data-c=custom]'), chk = banner.querySelector('[data-opt-maps]');
    banner.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      if (b.dataset.c === 'all') { set(true); close(); }
      else if (b.dataset.c === 'none') { set(false); close(); }
      else if (opts.hidden) { opts.hidden = false; chk.checked = api.has('maps'); more.textContent = 'Salva la mia scelta'; more.setAttribute('aria-expanded', 'true'); }
      else { set(chk.checked); close(); }
    });
    banner.addEventListener('keydown', (e) => { if (e.key === 'Escape' && api.decided()) close(); });
  }
  let last = null;
  function open() {
    if (!banner) build();
    const opts = banner.querySelector('.cookie__opts'), more = banner.querySelector('[data-c=custom]');
    opts.hidden = true; more.textContent = 'Personalizza'; more.setAttribute('aria-expanded', 'false');
    last = document.activeElement; banner.hidden = false; document.documentElement.classList.add('has-cookie');
    banner.querySelector('[data-c=all]').focus({ preventScroll: true });
  }
  function close() { banner.hidden = true; document.documentElement.classList.remove('has-cookie'); if (last && last.focus) last.focus({ preventScroll: true }); }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-cookie-open]')) { e.preventDefault(); open(); }
    const al = e.target.closest('[data-consent-allow]'); if (al) { e.preventDefault(); set(true); }
  });
  const init = () => { gate(); if (!api.decided()) open(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
