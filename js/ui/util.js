/* Lauda — utilidades de interface */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = (L.UI = L.UI || {});

  /* ---------- DOM ---------- */
  U.h = function (tag, attrs) {
    var el;
    if (tag.indexOf('svg:') === 0) el = document.createElementNS('http://www.w3.org/2000/svg', tag.slice(4));
    else el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (sk) { if (sk.indexOf('--') === 0) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; });
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'disabled') el.disabled = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
  var h = U.h;
  U.$ = function (s, r) { return (r || document).querySelector(s); };
  U.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  U.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  /* ---------- Ícones ---------- */
  var P = {
    back: '<path d="m15 6-6 6 6 6"/>', undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>', italic: '<path d="M19 4h-9M14 20H5M15 4 9 20"/>', underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/>',
    alignL: '<path d="M3 6h18M3 12h12M3 18h16"/>', alignC: '<path d="M3 6h18M6 12h12M4 18h16"/>', alignR: '<path d="M3 6h18M9 12h12M5 18h16"/>', alignJ: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 16-5-5-8 9"/>',
    pagebreak: '<path d="M4 12h3M10.5 12h3M17 12h3"/><path d="M7 8V4h10v4M7 16v4h10v-4"/>',
    dropcap: '<path d="M3 20 8.5 5 14 20M5 15.5h7"/><path d="M17 7h4M17 11h4M16 15h5M16 19h5"/>',
    scene: '<circle cx="6" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18" cy="12" r="1.4" fill="currentColor"/>',
    quote: '<path d="M7 7h4v5a4 4 0 0 1-4 4M15 7h4v5a4 4 0 0 1-4 4"/>',
    book: '<path d="M2 5c3-1 6-1 10 1 4-2 7-2 10-1v14c-3-1-6-1-10 1-4-2-7-2-10-1z"/><path d="M12 6v14"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    more: '<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>',
    check: '<path d="m5 12 5 5 9-10"/>', warn: '<path d="M12 4 2 20h20z"/><path d="M12 10v4M12 17v.5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 8v.5M12 11v5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4-4"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    fs: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', fsx: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    focus: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>', font: '<path d="M4 7V5h16v2M9 20h6M12 5v15"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    folder: '<path d="M3 6h7l2 2h9v11H3z"/>', list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r=".8" fill="currentColor"/><circle cx="3.5" cy="12" r=".8" fill="currentColor"/><circle cx="3.5" cy="18" r=".8" fill="currentColor"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    spread: '<rect x="3" y="5" width="8" height="14" rx="1"/><rect x="13" y="5" width="8" height="14" rx="1"/>', single: '<rect x="7" y="4" width="10" height="16" rx="1"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>', ribbon: '<path d="M7 3h10v18l-5-4-5 4z"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    sub: '<path d="m6 8 6 6M12 8l-6 6M15 20h5"/>', heading: '<path d="M5 5v14M15 5v14M5 12h10M19 17v3"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.5M10 10h.5M14 10h.5M18 10h.5M7 14h10"/>',
  };
  U.icon = function (name, size) {
    var s = size || 20;
    var span = document.createElement('span');
    span.className = 'ic';
    span.innerHTML = '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
    return span;
  };
  U.btn = function (iconName, label, onclick, opts) {
    opts = opts || {};
    var b = h('button', { class: 'btn ' + (opts.cls || ''), type: 'button', title: opts.title || label, 'aria-label': opts.title || label, onclick: onclick });
    if (iconName) b.appendChild(U.icon(iconName, opts.size));
    if (label && !opts.iconOnly) b.appendChild(h('span', { class: 'lbl' }, label));
    return b;
  };

  /* ---------- Avisos ---------- */
  U.toast = function (msg, kind, ms) {
    var box = U.$('#toasts');
    var t = h('div', { class: 'toast ' + (kind || '') }, msg);
    box.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('in'); });
    setTimeout(function () { t.classList.remove('in'); setTimeout(function () { t.remove(); }, 300); }, ms || 3200);
  };

  /* ---------- Diálogos ---------- */
  var openCount = 0;
  U.modal = function (opts) {
    // opts: {title, body(el), actions:[{label, kind, onclick}], wide, onclose, side}
    var back = h('div', { class: 'backdrop' });
    var dlg = h('div', { class: 'dialog' + (opts.wide ? ' wide' : '') + (opts.side ? ' side' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || '' });
    var close = function (val) {
      back.classList.remove('in');
      setTimeout(function () { back.remove(); }, 200);
      openCount--; document.removeEventListener('keydown', onKey, true);
      if (opts.onclose) opts.onclose(val);
    };
    var onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    var head = h('header', { class: 'dlg-head' }, h('h2', null, opts.title || ''), U.btn('close', 'Fechar', function () { close(); }, { iconOnly: true, cls: 'ghost' }));
    var foot = null;
    if (opts.actions && opts.actions.length) {
      foot = h('footer', { class: 'dlg-foot' }, opts.actions.map(function (a) {
        return h('button', { class: 'btn ' + (a.kind || ''), type: 'button', onclick: function () { var r = a.onclick ? a.onclick(close) : undefined; if (r !== false && !a.keep) close(a.value); } }, a.label);
      }));
    }
    dlg.appendChild(head); dlg.appendChild(h('div', { class: 'dlg-body' }, opts.body)); if (foot) dlg.appendChild(foot);
    back.appendChild(dlg);
    back.addEventListener('pointerdown', function (e) { if (e.target === back) close(); });
    U.$('#dialogs').appendChild(back);
    requestAnimationFrame(function () { back.classList.add('in'); var f = U.$('input,textarea,select', dlg); if (f && !opts.noFocus) f.focus(); });
    document.addEventListener('keydown', onKey, true);
    openCount++;
    return { close: close, el: dlg };
  };
  U.confirm = function (title, text, okLabel, danger) {
    return new Promise(function (res) {
      U.modal({ title: title, body: h('p', { class: 'plain' }, text), onclose: function (v) { res(!!v); }, actions: [
        { label: 'Cancelar', value: false }, { label: okLabel || 'Confirmar', kind: danger ? 'danger' : 'primary', value: true }] });
    });
  };
  U.prompt = function (title, label, value) {
    return new Promise(function (res) {
      var inp = h('input', { type: 'text', value: value || '', class: 'field' });
      var m = U.modal({ title: title, body: h('label', { class: 'fl' }, h('span', null, label), inp), onclose: function (v) { res(v === true ? inp.value : null); },
        actions: [{ label: 'Cancelar', value: false }, { label: 'Salvar', kind: 'primary', value: true }] });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') m.close(true); });
      setTimeout(function () { inp.select(); }, 60);
    });
  };

  /* ---------- Popover / menu ---------- */
  var currentPop = null;
  U.closePop = function () { if (currentPop) { currentPop.remove(); currentPop = null; document.removeEventListener('pointerdown', outside, true); } };
  function outside(e) { if (currentPop && !currentPop.contains(e.target) && !(e.target.closest && e.target.closest('[data-popanchor]'))) U.closePop(); }
  U.popover = function (anchor, content, opts) {
    opts = opts || {};
    U.closePop();
    var pop = h('div', { class: 'pop ' + (opts.cls || ''), role: 'menu' }, content);
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = opts.align === 'right' ? r.right - pw : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
    var top = r.bottom + 6;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6);
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    currentPop = pop;
    setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 0);
    return pop;
  };
  U.menu = function (anchor, items, opts) {
    var list = h('div', { class: 'menu' }, items.map(function (it) {
      if (it === '-') return h('hr');
      if (it.head) return h('div', { class: 'menu-head' }, it.head);
      return h('button', { class: 'menu-item' + (it.danger ? ' danger' : '') + (it.on ? ' on' : ''), type: 'button', disabled: it.disabled, onclick: function () { U.closePop(); it.onclick && it.onclick(); } },
        it.icon ? U.icon(it.icon, 18) : h('span', { class: 'ic' }), h('span', { class: 'mi-l' }, it.label), it.hint ? h('kbd', null, it.hint) : (it.on ? U.icon('check', 16) : null));
    }));
    return U.popover(anchor, list, opts);
  };

  /* ---------- Misc ---------- */
  U.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; };
  U.fmtDate = function (t) {
    var d = new Date(t), now = new Date(), diff = (now - d) / 86400000;
    if (diff < 1 && d.getDate() === now.getDate()) return 'hoje, ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (diff < 2) return 'ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  };
  U.fmtNum = function (n) { return (n || 0).toLocaleString('pt-BR'); };
  U.download = function (name, data, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
    var a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  };
  U.slug = function (s) { return (s || 'livro').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'livro'; };
  U.field = function (label, input, hint) { return h('label', { class: 'fl' }, h('span', null, label), input, hint ? h('small', null, hint) : null); };
  U.credits = function () {
    var B = L.BRAND;
    return h('footer', { class: 'credits' }, h('b', null, B.dev), h('a', { href: 'mailto:' + B.email }, B.email));
  };
  U.isTouch = function () { return window.matchMedia && matchMedia('(pointer:coarse)').matches; };
})(Lauda);
