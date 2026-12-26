/* Chatbot widget (v71): template answers only, no AI, no logging. Falls back to WhatsApp. */
(function () {
  var fab = document.querySelector('.chat-fab');
  if (!fab) return;
  var WA = 'https://wa.me/6587222610?text=';
  var data = null, panel, log, input;
  function el(t, c, txt) { var e = document.createElement(t); if (c) e.className = c; if (txt) e.textContent = txt; return e; }
  function scroll() { log.scrollTop = log.scrollHeight; }
  function clear() { Array.prototype.forEach.call(log.querySelectorAll('.cb-opts'), function (n) { n.remove(); }); }
  function say(txt, me) { if (me) clear(); log.appendChild(el('div', 'cb-msg ' + (me ? 'cb-me' : 'cb-bot'), txt)); scroll(); }
  function opts() { var o = el('div', 'cb-opts'); log.appendChild(o); scroll(); return o; }
  function btn(o, label, fn, cls) { var b = el('button', cls || '', label); b.type = 'button'; b.onclick = fn; o.appendChild(b); }
  function link(o, label, href, cls) { var a = el('a', cls || '', label); a.href = href; if (/^(https?:|mailto:)/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } o.appendChild(a); }
  function wa(text) { return WA + encodeURIComponent(text); }
  function byId(id) { return data.qs.filter(function (q) { return q.id === id; })[0]; }
  function home() { menu('What else can I help with?'); }
  function menu(intro) {
    clear(); say(intro || 'Hi! I can answer common questions. What do you need help with?');
    var o = opts();
    data.topics.forEach(function (t) { btn(o, t[1], function () { topic(t[0], t[1], false); }); });
    var s = opts();
    data.links.forEach(function (t) { btn(s, t[1], function () { if (t[0] === 'contact') { say(t[1], true); answer(byId(85), true); } else topic(t[0], t[1], true); }, 'cb-soft'); });
    link(s, 'WhatsApp', wa("Hi Bike & Butter, I'd like to ask about "), 'cb-soft cb-wa');
  }
  function topic(id, title, all) {
    say(title, true);
    var list = data.qs.filter(function (q) { return q.t === id; });
    var shown = list.filter(function (q) { return all || q.p; });
    if (!shown.length) shown = list;
    say('Which one?');
    qlist(shown, list);
  }
  function qlist(shown, list) {
    var o = opts();
    shown.forEach(function (q) { btn(o, q.s, function () { answer(q); }); });
    if (shown.length < list.length) btn(o, 'More…', function () { say('More', true); say('Which one?'); qlist(list, list); }, 'cb-soft');
    btn(o, 'Menu', home, 'cb-soft');
  }
  function answer(q, quiet) {
    if (!quiet) say(q.s, true);
    say(q.a);
    var o = opts();
    if (q.b) link(o, q.b[0], q.b[1], 'cb-main');
    link(o, 'WhatsApp us', wa("Hi Bike & Butter, I'd like to ask: " + q.q), 'cb-wa');
    var f = (q.f || []).map(byId).filter(Boolean);
    if (f.length) { var o2 = opts(); f.forEach(function (x) { btn(o2, x.s, function () { answer(x); }); }); btn(o2, 'Menu', home, 'cb-soft'); }
    else btn(o, 'Menu', home, 'cb-soft');
  }
  function norm(s) { return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1; }); }
  function search(txt) {
    var words = norm(txt), stop = { the: 1, is: 1, are: 1, do: 1, you: 1, can: 1, my: 1, to: 1, of: 1, in: 1, for: 1, and: 1, what: 1, does: 1, it: 1, we: 1, on: 1, an: 1, me: 1 };
    words = words.filter(function (w) { return !stop[w]; });
    var res = data.qs.map(function (q) {
      var kw = q.k.split(/\s+/), qq = ' ' + norm(q.q).join(' ') + ' ', s = 0;
      words.forEach(function (w) { if (kw.some(function (k) { return k === w || (w.length > 3 && k.length > 3 && (k.indexOf(w) === 0 || w.indexOf(k) === 0)); })) s += 2; else if (qq.indexOf(' ' + w) > -1) s += 1; });
      return { q: q, s: s };
    }).filter(function (r) { return r.s >= 2; }).sort(function (a, b) { return b.s - a.s; });
    return res.slice(0, 3).map(function (r) { return r.q; });
  }
  function ask(txt) {
    say(txt, true);
    var hit = search(txt);
    if (!hit.length) {
      say("I'm not sure about that one. Our team can help on WhatsApp.");
      var o = opts(); link(o, 'WhatsApp us', wa("Hi Bike & Butter, I'd like to ask: " + txt), 'cb-wa'); btn(o, 'Menu', home, 'cb-soft');
      return;
    }
    answer(hit[0], true);
  }
  function build() {
    panel = el('div', 'cb-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Chat with Bike & Butter');
    var h = el('div', 'cb-head'); h.appendChild(el('strong', '', 'Bike & Butter Help'));
    var x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close chat'); x.onclick = close; h.appendChild(x);
    log = el('div', 'cb-log'); log.setAttribute('aria-live', 'polite');
    var f = el('form', 'cb-form'); input = el('input'); input.type = 'text'; input.placeholder = 'Type your question…'; input.setAttribute('aria-label', 'Type your question'); input.maxLength = 200;
    var s = el('button', '', 'Send'); s.type = 'submit'; f.appendChild(input); f.appendChild(s);
    f.onsubmit = function (e) { e.preventDefault(); var v = input.value.trim(); if (v) { input.value = ''; ask(v); } };
    panel.appendChild(h); panel.appendChild(log); panel.appendChild(f); document.body.appendChild(panel);
  }
  function open() {
    if (panel && panel.classList.contains('is-open')) return close();
    fetch('/assets/data/chatbot.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      data = d;
      if (!panel) { build(); menu(); }
      panel.classList.add('is-open'); input.focus({ preventScroll: true });
    }).catch(function () { window.open(fab.href, '_blank', 'noopener'); });
  }
  function close() { if (panel) panel.classList.remove('is-open'); }
  fab.addEventListener('click', function (e) { e.preventDefault(); open(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
