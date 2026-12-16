/* Lauda — visualização diagramada: páginas em SVG, idênticas ao PDF exportado */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = L.UI, h = U.h, F = L.Fonts;
  var P = (L.Preview = {});

  var defs = null, defIds = {}, fontIdx = {}, fontN = 0;
  function ensureDefs() {
    if (defs && defs.isConnected) return defs;
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.position = 'absolute'; s.style.width = '0'; s.style.height = '0';
    defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    s.appendChild(defs); document.body.appendChild(s);
    defIds = {};
    return defs;
  }
  function glyphId(e, gid) {
    var fi = fontIdx[e.id]; if (fi == null) fi = fontIdx[e.id] = ++fontN;
    var id = 'g' + fi + '_' + gid;
    if (!defIds[id]) {
      defIds[id] = 1;
      var d = F.glyphPath(e, gid);
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('id', id); p.setAttribute('d', d || '');
      ensureDefs().appendChild(p);
    }
    return defIds[id] && d_ok(e, gid) ? id : null;
  }
  function d_ok(e, gid) { return !!F.glyphPath(e, gid); }

  function n(v) { return Math.round(v * 100) / 100; }

  function textSvg(it, ox, oy, out) {
    var st = it.st, s = it.s;
    if (!s) return;
    var sh = F.shape(st.e, s, st.feat), sc = st.size / st.e.upm;
    var x = ox + it.x, y = oy + it.y - (st.dy || 0), x0 = x;
    sh.g.forEach(function (g) {
      var id = glyphId(st.e, g.id);
      if (id) out.push('<use href="#' + id + '" transform="translate(' + n(x + g.dx * sc) + ' ' + n(y - g.dy * sc) + ') scale(' + sc.toFixed(5) + ' ' + (-sc).toFixed(5) + ')"/>');
      x += g.adv * sc + (st.ls || 0);
    });
    if (st.u) out.push('<line x1="' + n(x0) + '" x2="' + n(x) + '" y1="' + n(y + st.size * 0.12) + '" y2="' + n(y + st.size * 0.12) + '" stroke="#111" stroke-width="' + n(st.size * 0.045) + '"/>');
  }

  P.svgFor = function (res, pg) {
    var G = res.geom, out = [];
    pg.items.forEach(function (it) {
      var ox = pg.x0, oy = pg.y0;
      if (it.t === 't') textSvg(it, ox, oy, out);
      else if (it.t === 'r') out.push('<line x1="' + n(ox + it.x1) + '" x2="' + n(ox + it.x2) + '" y1="' + n(oy + it.y) + '" y2="' + n(oy + it.y) + '" stroke="#111" stroke-width="' + it.w + '"/>');
      else if (it.t === 'o') {
        var cx = ox + it.x, cy = oy + it.y, r = it.r;
        if (it.k === 'dot') out.push('<circle cx="' + n(cx) + '" cy="' + n(cy) + '" r="' + n(r) + '" fill="#111"/>');
        else out.push('<polygon points="' + n(cx) + ',' + n(cy - r) + ' ' + n(cx + r * .7) + ',' + n(cy) + ' ' + n(cx) + ',' + n(cy + r) + ' ' + n(cx - r * .7) + ',' + n(cy) + '" fill="#111"/>');
      } else if (it.t === 'i') out.push('<image href="' + it.src + '" x="' + n(ox + it.x) + '" y="' + n(oy + it.y) + '" width="' + n(it.w) + '" height="' + n(it.h) + '" preserveAspectRatio="none"/>');
    });
    if (pg.header) textSvg({ x: pg.header.x, y: pg.header.y, s: pg.header.s, st: pg.header.st }, 0, 0, out);
    if (pg.number) textSvg({ x: pg.number.x, y: pg.number.y, s: pg.number.s, st: pg.number.st }, 0, 0, out);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n(G.pw) + ' ' + n(G.ph) + '" preserveAspectRatio="xMidYMid meet"><g fill="#111">' + out.join('') + '</g></svg>';
  };

  P.pageElement = function (res, pg, widthPx) {
    var G = res.geom, sc = widthPx / G.pw;
    var el = h('div', { class: 'pg ' + (pg.recto ? 'recto' : 'verso'), 'data-i': pg.n - 1, style: { width: widthPx + 'px', height: Math.round(G.ph * sc) + 'px' } });
    el.style.setProperty('--gx', (pg.x0 * sc) + 'px'); el.style.setProperty('--gr', ((G.pw - pg.x0 - G.textW) * sc) + 'px');
    el.style.setProperty('--gt', (pg.y0 * sc) + 'px'); el.style.setProperty('--gb', ((G.ph - pg.y0 - G.textH) * sc) + 'px');
    return el;
  };
  P.fillPage = function (res, pg, el) {
    if (el.dataset.filled) return;
    el.dataset.filled = '1';
    el.classList.remove('empty');
    if (pg.kind === 'blank') { el.innerHTML = '<div class="blk">página em branco</div>'; return; }
    el.innerHTML = P.svgFor(res, pg);
  };

  /* ---------- tela de páginas ---------- */
  P.mount = function (stage, A, opts) {
    var book = A.book;
    var wrap = h('div', { class: 'pages' });
    var scroll = h('div', { class: 'pages-scroll' });
    var bar = h('div', { class: 'pages-bar' });
    var prog = h('div', { class: 'progress' }, h('div', null, 'Diagramando o livro…'));
    wrap.appendChild(bar); wrap.appendChild(scroll); wrap.appendChild(prog);
    stage.appendChild(wrap);
    var state = { zoom: 0, spread: !(A.settings && A.settings.singlePage), guides: false, res: null };
    var observer = null, destroyed = false;

    function draw() {
      if (!state.res) return;
      var res = state.res, G = res.geom;
      if (!state.zoom) {
        var availW = scroll.clientWidth - 40, availH = scroll.clientHeight - 56;
        var perW = state.spread ? availW / (2 * G.pw) : availW / G.pw;
        state.zoom = Math.max(.25, Math.min(perW, availH / G.ph, 1.6));
        if (state.zoom < .4 && stage.clientWidth < 700) state.zoom = Math.min(availW / G.pw, 1.4);
      }
      var wpx = Math.round(G.pw * state.zoom);
      U.clear(scroll); scroll.classList.toggle('guides', state.guides);
      if (observer) observer.disconnect();
      observer = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { var i = +e.target.dataset.i; P.fillPage(res, res.pages[i], e.target); observer.unobserve(e.target); } });
      }, { root: scroll, rootMargin: '900px 0px' });
      function mk(pg) {
        var el = P.pageElement(res, pg, wpx); el.classList.add('empty');
        el.appendChild(h('span', { class: 'pn' }, String(pg.n)));
        var part = pg.part;
        if (part && pg.opening && pg.kind !== 'blank') el.appendChild(h('span', { class: 'badge' }, 'Editar'));
        el.addEventListener('click', function () { if (pg.part && opts.onEdit) opts.onEdit(pg.part.id); });
        observer.observe(el);
        return el;
      }
      var pages = res.pages;
      if (state.spread) {
        for (var i = 0; i < pages.length; i += 1) {
          var pg = pages[i], sp = h('div', { class: 'spread' });
          if (pg.n === 1) { sp.appendChild(h('div', { style: { width: wpx + 'px', flex: 'none' } })); sp.appendChild(mk(pg)); }
          else if (pg.n % 2 === 0) { sp.appendChild(mk(pg)); if (pages[i + 1]) { sp.appendChild(mk(pages[i + 1])); i++; } }
          scroll.appendChild(sp);
        }
      } else pages.forEach(function (pg) { scroll.appendChild(h('div', { class: 'spread' }, mk(pg))); });
      // rola até a parte atual
      var target = opts.partId && res.anchors[opts.partId];
      if (target && !state.scrolled) {
        state.scrolled = true;
        var tel = U.$('.pg[data-i="' + (target - 1) + '"]', scroll);
        if (tel) setTimeout(function () { scroll.scrollTop = tel.parentNode.offsetTop - 12; }, 30);
      }
      info.textContent = res.stats.pages + ' páginas' + (res.stats.blank ? ' (' + res.stats.blank + ' em branco)' : '');
    }

    var info = h('span', { class: 'muted' });
    var partSel = h('select', { 'aria-label': 'Ir para', style: { width: 'auto', maxWidth: '220px', minHeight: '36px' }, onchange: function () {
      var id = partSel.value; var pgN = state.res.anchors[id]; var el = U.$('.pg[data-i="' + (pgN - 1) + '"]', scroll);
      if (el) scroll.scrollTop = el.parentNode.offsetTop - 12;
    } });
    var pageIn = h('input', { type: 'number', min: 1, 'aria-label': 'Ir para a página', style: { width: '76px', minHeight: '36px' }, placeholder: 'pág.', onkeydown: function (e) {
      if (e.key !== 'Enter') return; var v = +pageIn.value; var el = U.$('.pg[data-i="' + (v - 1) + '"]', scroll); if (el) scroll.scrollTop = el.parentNode.offsetTop - 12;
    } });

    function buildBar() {
      U.clear(bar);
      bar.appendChild(U.btn('minus', 'Reduzir', function () { state.zoom = Math.max(.2, state.zoom * .85); draw(); }, { iconOnly: true, cls: 'sm' }));
      bar.appendChild(U.btn('plus', 'Ampliar', function () { state.zoom = Math.min(3, state.zoom * 1.18); draw(); }, { iconOnly: true, cls: 'sm' }));
      bar.appendChild(U.btn(state.spread ? 'spread' : 'single', state.spread ? 'Páginas duplas' : 'Página única', function () { state.spread = !state.spread; state.zoom = 0; A.settings.singlePage = !state.spread; buildBar(); draw(); }, { cls: 'sm' }));
      bar.appendChild(U.btn('target', 'Margens', function () { state.guides = !state.guides; buildBar(); scroll.classList.toggle('guides', state.guides); }, { cls: 'sm' + (state.guides ? ' primary' : '') }));
      bar.appendChild(partSel); bar.appendChild(pageIn);
      bar.appendChild(h('span', { class: 'sp' }));
      bar.appendChild(info);
      bar.appendChild(U.btn('download', 'PDF/A', function () { A.exportPDF(); }, { cls: 'sm primary', title: 'Exportar PDF/A' }));
    }

    A.layout().then(function (res) {
      if (destroyed) return;
      state.res = res; prog.remove();
      U.clear(partSel);
      book.parts.forEach(function (p) { if (res.anchors[p.id]) partSel.appendChild(h('option', { value: p.id, selected: p.id === opts.partId }, (p.title || (L.KINDS[p.kind] || {}).name) + ' (p. ' + res.anchors[p.id] + ')')); });
      buildBar(); draw();
      U.$$('.pg', scroll).slice(0, 4).forEach(function () { });
    }).catch(function (e) { prog.textContent = 'Não foi possível diagramar: ' + e.message; console.error(e); });
    buildBar();
    window.addEventListener('resize', onResize);
    function onResize() { if (destroyed || !stage.isConnected) { window.removeEventListener('resize', onResize); return; } }
    var mo = new MutationObserver(function () { if (!stage.contains(wrap)) { destroyed = true; if (observer) observer.disconnect(); mo.disconnect(); } });
    mo.observe(stage, { childList: true });
  };
})(Lauda);
