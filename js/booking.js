/* Prenotazione online · noleggio. Pagina d'esempio: la richiesta non viene salvata. */
(function () {
  var panel = document.getElementById('bk-panel');
  if (!panel) return;
  var $ = function (s, r) { return (r || panel).querySelector(s); };
  var cards = [].slice.call(document.querySelectorAll('.bk__card'));
  var eur = function (n) { return n.toLocaleString('it-IT') + ' €'; };

  var PLACES = ['Da decidere insieme', 'Porto di Santa Cecilia, Dervio', 'Centro Lago · su richiesta', 'Colico · su richiesta', 'Como · su richiesta', 'Lecco · su preventivo'];
  var EXTRAS = [
    { id: 'kasko', label: 'Copertura kasko', price: 30 },
    { id: 'h-centro', label: 'Partenza dall’hotel · Centro Lago', price: 50 },
    { id: 'h-colico', label: 'Partenza dall’hotel · Colico', price: 80 },
    { id: 'h-como', label: 'Partenza dall’hotel · Como', price: 100 },
    { id: 'h-lecco', label: 'Partenza dall’hotel · Lecco', price: null }
  ];
  var st = { card: null, people: 2, day: 0, slot: 0 };

  function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function chip(name, value, label, checked) {
    var l = mk('label', 'bk__chip');
    l.innerHTML = '<input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + '><span>' + label + '</span>';
    return l;
  }

  /* Giorni: oggi + 20 */
  var days = $('[data-bk="days"]');
  var fmtD = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  for (var i = 0; i < 21; i++) {
    var d = new Date(); d.setDate(d.getDate() + i);
    var t = fmtD.format(d).replace(/\./g, '');
    days.appendChild(chip('bk-day', i, t.charAt(0).toUpperCase() + t.slice(1), i === 0));
  }
  /* Luoghi */
  ['from', 'to'].forEach(function (k, n) {
    var s = $('[data-bk="' + k + '"]');
    PLACES.forEach(function (p, j) {
      var o = mk('option'); o.textContent = (n === 1 && j === 0) ? 'Stesso punto' : p; o.value = o.textContent; s.appendChild(o);
    });
  });
  /* Extra */
  var ex = $('[data-bk="extras"]');
  EXTRAS.forEach(function (x) {
    var l = mk('label', 'bk__x');
    l.innerHTML = '<input type="checkbox" value="' + x.id + '"><span>' + x.label + '</span><em>' + (x.price ? '+' + x.price + ' €' : 'su richiesta') + '</em>';
    ex.appendChild(l);
  });

  function peopleFor(c) { return c.dataset.kind === 't' ? 2 : 4; }
  function renderPeople() {
    var box = $('[data-bk="people"]'); box.innerHTML = '';
    var max = peopleFor(st.card);
    if (st.people > max) st.people = max;
    for (var n = 1; n <= max; n++) box.appendChild(chip('bk-people', n, n, n === st.people));
  }
  function renderSlots() {
    var box = $('[data-bk="slots"]'); box.innerHTML = '';
    var c = st.card, h = +c.dataset.hours, list = [];
    if (c.dataset.fixed) list = [c.dataset.fixed];
    else for (var s = 9; s + h <= 19 && list.length < 6; s++) list.push(s + ':00–' + (s + h) + ':00');
    if (!list.length) list = ['Da concordare'];
    st.slot = 0;
    list.forEach(function (l, i) { box.appendChild(chip('bk-slot', i, l, i === 0)); });
  }
  function extrasSel() {
    return EXTRAS.filter(function (x) { return $('input[value="' + x.id + '"]').checked; });
  }
  function totals() {
    var base = +st.card.dataset.price, sel = extrasSel();
    var add = sel.reduce(function (a, x) { return a + (x.price || 0); }, 0);
    var onReq = sel.some(function (x) { return !x.price; });
    var tot = base + add, dep = $('input[name="pay"]:checked').value === 'dep';
    $('[data-bk="t-name"]').textContent = st.card.dataset.name;
    $('[data-bk="t-base"]').textContent = eur(base);
    var te = $('[data-bk="t-extras"]');
    te.hidden = !sel.length;
    te.innerHTML = sel.length ? '<span>Extra</span><span>' + (add ? '+' + eur(add) : '') + (onReq ? (add ? ' · ' : '') + 'altri su richiesta' : '') + '</span>' : '';
    $('[data-bk="t-total"]').textContent = eur(tot);
    $('[data-bk="t-paylbl"]').textContent = dep ? 'Acconto 20% col link' : 'Col link';
    $('[data-bk="t-pay"]').textContent = eur(dep ? Math.round(tot * 0.2) : tot);
  }
  function select(c, scroll) {
    cards.forEach(function (x) { x.setAttribute('aria-checked', x === c ? 'true' : 'false'); x.tabIndex = x === c ? 0 : -1; });
    st.card = c;
    $('[data-bk="title"]').textContent = c.dataset.name;
    renderPeople(); renderSlots(); totals();
    if (scroll && window.matchMedia('(max-width: 999px)').matches) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  cards.forEach(function (c) {
    c.addEventListener('click', function () { select(c, true); });
    c.addEventListener('keydown', function (e) {
      var k = e.key, grp = [].slice.call(c.parentNode.querySelectorAll('.bk__card')), i = grp.indexOf(c), n;
      if (k === 'ArrowRight' || k === 'ArrowDown') n = grp[(i + 1) % grp.length];
      else if (k === 'ArrowLeft' || k === 'ArrowUp') n = grp[(i - 1 + grp.length) % grp.length];
      else return;
      e.preventDefault(); n.focus(); select(n, false);
    });
  });
  panel.addEventListener('change', totals);
  panel.addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('[data-bk="err"]'), nome = $('#bk-nome'), mail = $('#bk-mail'), tel = $('#bk-tel');
    [nome, mail, tel].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    if (!nome.value.trim()) { nome.setAttribute('aria-invalid', 'true'); err.textContent = 'Inserisci il tuo nome.'; nome.focus(); return; }
    if (!/^\S+@\S+\.\S+$/.test(mail.value.trim()) && tel.value.replace(/\D/g, '').length < 6) {
      mail.setAttribute('aria-invalid', 'true'); err.textContent = 'Inserisci un’email valida o un telefono.'; mail.focus(); return;
    }
    err.textContent = '';
    var ok = $('.bk__ok') || mk('p', 'bk__ok'); ok.setAttribute('role', 'status');
    ok.textContent = 'Grazie ' + nome.value.trim().split(' ')[0] + ', richiesta ricevuta (esempio: non viene salvata né inviata).';
    $('.bk__fine').before(ok);
  });

  select(cards[0], false);
})();
