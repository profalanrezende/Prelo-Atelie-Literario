/* Lauda — editor: barra, estrutura do livro, folha de escrita, histórico e comandos */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = L.UI, h = U.h, F = L.Fonts;
  var Editor = (L.Editor = {});

  var STYLES = [
    ['p', 'Texto'], ['ni', 'Sem recuo'], ['h2', 'Subtítulo'], ['h3', 'Subtítulo menor'], ['q', 'Citação'], ['v', 'Verso (poema)'], ['c', 'Centralizado'], ['epi', 'Epígrafe / dedicatória'],
  ];

  /* ---------- histórico de edição por parte ---------- */
  function selOffsets(root) {
    var s = getSelection();
    if (!s.rangeCount || !root.contains(s.anchorNode)) return null;
    var r = s.getRangeAt(0), pre = document.createRange();
    pre.selectNodeContents(root); pre.setEnd(r.startContainer, r.startOffset);
    var a = pre.toString().length;
    return { a: a, b: a + r.toString().length };
  }
  function setOffsets(root, o) {
    if (!o) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, pos = 0, sn = null, so = 0, en = null, eo = 0;
    while ((n = w.nextNode())) {
      var len = n.nodeValue.length;
      if (!sn && pos + len >= o.a) { sn = n; so = o.a - pos; }
      if (!en && pos + len >= o.b) { en = n; eo = o.b - pos; break; }
      pos += len;
    }
    if (!sn) return;
    var r = document.createRange();
    r.setStart(sn, so); r.setEnd(en || sn, en ? eo : so);
    var s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  Editor.mount = function (root, A) {
    var book = A.book, S = book.settings, st = A.settings;
    var state = { partId: null, view: 'write', focus: false, sideOpen: false, hist: {}, dirtyWords: true };
    var body = null, titleInput = null, sheet = null, stage = null, partsEl = null;
    var ui = {};
    var disposed = false;

    /* ===================== esqueleto ===================== */
    var topbar = h('div', { class: 'topbar' });
    var main = h('div', { class: 'main' });
    var side = h('aside', { class: 'side', 'aria-label': 'Estrutura do livro' });
    stage = h('div', { class: 'stage', id: 'stage' });
    var status = h('div', { class: 'statusbar' });
    var ed = h('div', { class: 'ed' }, topbar, main, status);
    main.appendChild(side); main.appendChild(stage);
    U.clear(root); root.appendChild(ed);

    function curPart() { return book.parts.find(function (p) { return p.id === state.partId; }); }
    function kindOf(p) { return L.KINDS[p.kind] || L.KINDS.chapter; }

    /* ===================== barra superior ===================== */
    function buildTopbar() {
      U.clear(topbar);
      var tb = function (icon, label, fn, o) { o = o || {}; var b = h('button', { class: 'tb ' + (o.cls || ''), type: 'button', title: o.title || label, 'aria-label': o.title || label, onmousedown: function (e) { e.preventDefault(); }, onclick: fn }, icon ? U.icon(icon, o.size || 20) : null, o.text ? h('span', null, o.text) : null); if (o.id) ui[o.id] = b; return b; };
      var back = U.btn('back', 'Biblioteca', function () { A.exit(); }, { iconOnly: true, cls: 'ghost', title: 'Voltar à biblioteca' });
      var title = h('button', { class: 'book-title', type: 'button', title: 'Dados do livro', onclick: function () { A.openBookProps('dados'); } }, book.meta.title || 'Sem título');
      ui.bookTitle = title;
      var sideBtn = U.btn('list', 'Estrutura', function () { toggleSide(); }, { iconOnly: true, cls: 'ghost', title: 'Estrutura do livro' });
      sideBtn.classList.add('only-narrow');

      var fontBtn = h('button', { class: 'tb fontbtn', type: 'button', title: 'Fonte', 'data-popanchor': '1', onmousedown: function (e) { e.preventDefault(); }, onclick: function () { openFontMenu(fontBtn); } }, h('span', { class: 'nm' }, 'EB Garamond'), U.icon('down', 16));
      ui.fontBtn = fontBtn;
      var styleBtn = h('button', { class: 'tb wide', type: 'button', title: 'Estilo do parágrafo', 'data-popanchor': '1', onmousedown: function (e) { e.preventDefault(); }, onclick: function () {
        U.menu(styleBtn, STYLES.map(function (s) { return { label: s[1], onclick: function () { cmd.style(s[0]); } }; }));
      } }, h('span', { class: 'nm' }, 'Texto'), U.icon('down', 16));
      ui.styleBtn = styleBtn;
      var sizeIn = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Tamanho da fonte (pt)', value: '11', onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); cmd.size(parseFloat(sizeIn.value.replace(',', '.'))); body && body.focus(); } }, onchange: function () { var v = parseFloat(sizeIn.value.replace(',', '.')); if (v) cmd.size(v); } });
      ui.sizeIn = sizeIn;
      var sizeBox = h('div', { class: 'sizebox', title: 'Tamanho (pt)' }, h('button', { type: 'button', 'aria-label': 'Diminuir', onmousedown: function (e) { e.preventDefault(); }, onclick: function () { cmd.sizeStep(-0.5); } }, U.icon('minus', 16)), sizeIn, h('button', { type: 'button', 'aria-label': 'Aumentar', onmousedown: function (e) { e.preventDefault(); }, onclick: function () { cmd.sizeStep(0.5); } }, U.icon('plus', 16)));

      var ribbon = h('div', { class: 'ribbon', role: 'toolbar', 'aria-label': 'Formatação' },
        h('div', { class: 'grp' }, tb('undo', 'Desfazer (Ctrl+Z)', function () { cmd.undo(); }), tb('redo', 'Refazer (Ctrl+Y)', function () { cmd.redo(); })),
        h('div', { class: 'grp' }, styleBtn, fontBtn, sizeBox),
        h('div', { class: 'grp' }, tb('bold', 'Negrito (Ctrl+B)', function () { cmd.exec('bold'); }, { id: 'bold' }), tb('italic', 'Itálico (Ctrl+I)', function () { cmd.exec('italic'); }, { id: 'italic' }), tb('underline', 'Sublinhado (Ctrl+U)', function () { cmd.exec('underline'); }, { id: 'underline' })),
        h('div', { class: 'grp' }, tb('alignL', 'Alinhar à esquerda', function () { cmd.exec('justifyLeft'); }, { id: 'justifyLeft' }), tb('alignC', 'Centralizar', function () { cmd.exec('justifyCenter'); }, { id: 'justifyCenter' }), tb('alignR', 'Alinhar à direita', function () { cmd.exec('justifyRight'); }, { id: 'justifyRight' }), tb('alignJ', 'Justificar', function () { cmd.exec('justifyFull'); }, { id: 'justifyFull' })),
        h('div', { class: 'grp' }, tb('dropcap', 'Capitular (letra grande no início do parágrafo)', function () { cmd.dropcap(); }, { id: 'dropcap' }), tb('pagebreak', 'Quebra de página (Ctrl+Enter)', function () { cmd.pageBreak(); }), tb('scene', 'Separador de cena', function () { cmd.scene(); }), tb('image', 'Inserir imagem', function () { cmd.image(); }), tb('quote', 'Citação', function () { cmd.style('q'); })));

      var seg = h('div', { class: 'seg seg-view', role: 'group', 'aria-label': 'Modo' },
        h('button', { type: 'button', class: state.view === 'write' ? 'on' : '', onclick: function () { setView('write'); } }, 'Escrever'),
        h('button', { type: 'button', class: state.view === 'pages' ? 'on' : '', onclick: function () { setView('pages'); } }, 'Páginas'));
      ui.seg = seg;
      var right = h('div', { class: 'grp', style: { marginLeft: 'auto' } },
        seg,
        U.btn('focus', 'Foco', function () { toggleFocus(); }, { iconOnly: true, cls: 'ghost', title: 'Modo foco (Ctrl+Shift+F)' }),
        U.btn('download', 'Exportar', function () { A.openExport(); }, { cls: 'primary sm', title: 'Exportar DOCX, PDF/A, EPUB…' }),
        U.btn('sliders', 'Livro', function () { A.openBookProps('layout'); }, { iconOnly: true, cls: 'ghost', title: 'Formato e tipografia do livro' }),
        U.btn('more', 'Mais', function (e) { openMore(e.currentTarget); }, { iconOnly: true, cls: 'ghost', title: 'Mais' }));
      topbar.appendChild(h('div', { class: 'bk' }, back, sideBtn, title));
      topbar.appendChild(ribbon);
      topbar.appendChild(right);
      topbar.addEventListener('mouseenter', function () { topbar.classList.add('peek'); });
    }

    function openMore(anchor) {
      U.menu(anchor, [
        { label: 'Dados do livro…', icon: 'book', onclick: function () { A.openBookProps('dados'); } },
        { label: 'Capa do livro…', icon: 'image', onclick: function () { A.openBookProps('capa'); } },
        { label: 'Metas de escrita…', icon: 'target', onclick: function () { A.openGoals(); } },
        { label: 'Localizar e substituir…', icon: 'search', hint: 'Ctrl+F', onclick: function () { A.openFind(); } },
        { label: 'Verificação de impressão…', icon: 'check', onclick: function () { A.openBookProps('impressao'); } },
        { label: 'Histórico de versões…', icon: 'history', onclick: function () { A.openHistory(); } },
        { label: 'Salvar versão agora', icon: 'save', onclick: function () { A.saveSnapshot(true); } },
        '-',
        { label: 'Tela cheia', icon: 'fs', hint: 'F11', onclick: function () { A.toggleFullscreen(); } },
        { label: 'Configurações do app…', icon: 'sliders', onclick: function () { A.openSettings(); } },
        { label: 'Atalhos do teclado', icon: 'keyboard', onclick: function () { A.openShortcuts(); } },
      ], { align: 'right' });
    }

    /* ===================== menu de fontes ===================== */
    function openFontMenu(anchor) {
      var list = h('div', { class: 'fontlist' });
      var cur = ui.fontBtn.firstChild.textContent;
      function row(f) {
        var r = h('button', { class: 'fontrow' + (f.family === cur ? ' on' : ''), type: 'button', onmousedown: function (e) { e.preventDefault(); }, onclick: function () { U.closePop(); cmd.font(f.family); } },
          h('span', { class: 'fp', style: { fontFamily: '"' + f.family + '", ' + (f.cat === 'sans' ? 'sans-serif' : 'serif') } }, f.family), h('small', null, f.user ? 'sua fonte' : f.desc));
        return r;
      }
      F.all().forEach(function (f) { list.appendChild(row(f)); });
      var add = h('button', { class: 'btn sm', type: 'button', style: { width: '100%', justifyContent: 'center', marginTop: '6px' }, onclick: function () { U.closePop(); A.addFonts(); } }, U.icon('upload', 16), h('span', null, 'Adicionar fonte baixada…'));
      var pop = U.popover(anchor, h('div', null, list, add), { cls: 'fonts' });
      // carrega prévias aos poucos
      var chain = Promise.resolve();
      F.all().forEach(function (f) { chain = chain.then(function () { if (!pop.isConnected) return; return F.ensure(f.family).catch(function () { }); }); });
    }

    /* ===================== comandos de edição ===================== */
    var cmd = {};
    function hist() { return state.hist[state.partId] || (state.hist[state.partId] = { stack: [], i: -1 }); }
    function snap(force) {
      if (!body) return;
      var H = hist(), html = body.innerHTML, top = H.stack[H.i];
      if (top && top.html === html) { top.sel = selOffsets(body); return; }
      H.stack.length = H.i + 1;
      H.stack.push({ html: html, sel: selOffsets(body) });
      if (H.stack.length > 250) H.stack.shift();
      H.i = H.stack.length - 1;
    }
    var snapSoon = U.debounce(function () { snap(); }, 450);
    function restore(entry) {
      body.innerHTML = entry.html; ensureBody();
      body.focus(); setOffsets(body, entry.sel);
      changed(true);
    }
    cmd.undo = function () { if (!body) return; snap(); var H = hist(); if (H.i > 0) { H.i--; restore(H.stack[H.i]); } };
    cmd.redo = function () { if (!body) return; var H = hist(); if (H.i < H.stack.length - 1) { H.i++; restore(H.stack[H.i]); } };

    function focusBody() { if (body && document.activeElement !== body) body.focus(); }
    cmd.exec = function (name, val) {
      if (!body) return; focusBody();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(name, false, val);
      afterCmd();
    };
    function afterCmd() { snap(); changed(); updateToolbar(); }

    function blocks() {
      var s = getSelection();
      if (!body || !s.rangeCount) return [];
      var r = s.getRangeAt(0), out = [];
      Array.prototype.forEach.call(body.children, function (c) { if (r.intersectsNode(c)) out.push(c); });
      if (!out.length) {
        var n = s.anchorNode; while (n && n.parentNode !== body) n = n.parentNode;
        if (n && n.nodeType === 1) out.push(n);
      }
      return out;
    }
    function replaceTag(el, tag, cls, keepStyle) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (keepStyle && el.getAttribute('style')) { var ta = el.style.textAlign; if (ta) n.style.textAlign = ta; }
      while (el.firstChild) n.appendChild(el.firstChild);
      el.parentNode.replaceChild(n, el);
      return n;
    }
    cmd.style = function (id) {
      if (!body) return; focusBody();
      var bl = blocks(); if (!bl.length) return;
      var off = selOffsets(body);
      bl.forEach(function (b) {
        if (b.matches('figure,.pb,hr')) return;
        var keep = id === 'p' || id === 'ni';
        if (id === 'p') replaceTag(b, 'p', '', true);
        else if (id === 'ni') replaceTag(b, 'p', 'ni', true);
        else if (id === 'h2') replaceTag(b, 'h2');
        else if (id === 'h3') replaceTag(b, 'h3');
        else if (id === 'q') replaceTag(b, 'blockquote');
        else if (id === 'v') replaceTag(b, 'p', 'v');
        else if (id === 'c') { var n = replaceTag(b, 'p', 'ni'); n.style.textAlign = 'center'; }
        else if (id === 'epi') replaceTag(b, 'p', 'epi');
      });
      setOffsets(body, off); afterCmd();
    };
    cmd.dropcap = function () {
      var bl = blocks().filter(function (b) { return b.tagName === 'P'; });
      bl.forEach(function (b) { b.classList.toggle('dc'); });
      afterCmd();
    };
    cmd.font = function (family) {
      if (!body) return;
      F.ensure(family).then(function () {
        focusBody();
        document.execCommand('styleWithCSS', false, true);
        document.execCommand('fontName', false, family);
        afterCmd(); A.invalidate();
        A.toast && 0;
      });
    };
    cmd.size = function (pt) {
      if (!body || !(pt > 3 && pt < 200)) return;
      focusBody();
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('fontSize', false, '7');
      Array.prototype.forEach.call(body.querySelectorAll('font[size="7"], span[style*="xxx-large"], span[style*="-webkit-xxx-large"]'), function (el) {
        if (el.tagName === 'FONT') { var sp = document.createElement('span'); while (el.firstChild) sp.appendChild(el.firstChild); el.parentNode.replaceChild(sp, el); el = sp; }
        el.style.fontSize = pt + 'pt';
      });
      // limpa spans aninhados redundantes
      Array.prototype.forEach.call(body.querySelectorAll('span[style*="font-size"] span[style*="font-size"]'), function (inner) { var o = inner.parentNode; if (o.childNodes.length === 1) { o.style.fontSize = inner.style.fontSize; while (inner.firstChild) o.insertBefore(inner.firstChild, inner); inner.remove(); } });
      afterCmd(); A.invalidate();
    };
    cmd.sizeStep = function (d) {
      var cur = parseFloat(ui.sizeIn.value.replace(',', '.')) || S.size;
      var next = Math.round((cur + d) * 2) / 2;
      ui.sizeIn.value = String(next).replace('.', ',');
      cmd.size(next);
    };
    function insertBlock(node) {
      focusBody();
      var bl = blocks(), ref = bl[bl.length - 1] || body.lastElementChild;
      var isEmptyP = ref && ref.tagName === 'P' && !ref.textContent.trim() && !ref.querySelector('img');
      var next;
      if (isEmptyP) { ref.parentNode.insertBefore(node, ref); next = ref; }
      else {
        ref ? ref.after(node) : body.appendChild(node);
        next = document.createElement('p'); next.innerHTML = '<br>'; node.after(next);
      }
      var r = document.createRange(); r.setStart(next, 0); r.collapse(true);
      var s = getSelection(); s.removeAllRanges(); s.addRange(r);
      afterCmd();
    }
    cmd.pageBreak = function () { var d = document.createElement('div'); d.className = 'pb'; d.setAttribute('contenteditable', 'false'); d.innerHTML = '<span>Quebra de página</span>'; insertBlock(d); };
    cmd.scene = function () { var d = document.createElement('hr'); d.className = 'scene'; insertBlock(d); };
    cmd.image = function () {
      var inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: function () {
        var f = inp.files[0]; if (!f) return;
        L.Images.fromFile(f).then(function (src) { cmd.insertImage(src); }).catch(function () { U.toast('Não consegui abrir essa imagem.', 'err'); });
        inp.remove();
      } });
      document.body.appendChild(inp); inp.click();
    };
    cmd.insertImage = function (src, w) {
      var fig = document.createElement('figure'); fig.className = 'img'; fig.setAttribute('contenteditable', 'false'); fig.setAttribute('data-w', w || 0.8);
      var im = document.createElement('img'); im.src = src; fig.appendChild(im);
      insertBlock(fig);
      A.invalidate();
    };
    cmd.insertHtml = function (html) { focusBody(); document.execCommand('insertHTML', false, html); afterCmd(); };

    /* ---------- imagem selecionada ---------- */
    function onBodyClick(e) {
      var fig = e.target.closest && e.target.closest('figure.img');
      U.$$('figure.img.sel', body).forEach(function (f) { f.classList.remove('sel'); });
      if (fig) {
        fig.classList.add('sel');
        var m = U.menu(fig, [
          { head: 'Imagem' },
          { label: 'Pequena (35%)', onclick: function () { fig.setAttribute('data-w', .35); afterCmd(); A.invalidate(); } },
          { label: 'Média (60%)', onclick: function () { fig.setAttribute('data-w', .6); afterCmd(); A.invalidate(); } },
          { label: 'Grande (80%)', onclick: function () { fig.setAttribute('data-w', .8); afterCmd(); A.invalidate(); } },
          { label: 'Largura total', onclick: function () { fig.setAttribute('data-w', 1); afterCmd(); A.invalidate(); } },
          { label: 'Legenda…', icon: 'pencil', onclick: function () { U.prompt('Legenda da imagem', 'Texto abaixo da imagem', (fig.querySelector('figcaption') || {}).textContent || '').then(function (v) { if (v == null) return; var c = fig.querySelector('figcaption'); if (!v.trim()) { c && c.remove(); } else { if (!c) { c = document.createElement('figcaption'); fig.appendChild(c); } c.textContent = v; } afterCmd(); A.invalidate(); }); } },
          { label: 'Remover imagem', icon: 'trash', danger: true, onclick: function () { fig.remove(); ensureBody(); afterCmd(); A.invalidate(); } },
        ]);
      }
    }

    /* ===================== estado da barra ===================== */
    function updateToolbar() {
      if (!body || state.view !== 'write') return;
      var sel = getSelection();
      if (!sel.rangeCount || !body.contains(sel.anchorNode)) return;
      ['bold', 'italic', 'underline', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'].forEach(function (c) {
        var on = false; try { on = document.queryCommandState(c); } catch (e) { /* */ }
        if (ui[c]) ui[c].classList.toggle('on', on);
      });
      var n = sel.anchorNode; if (n && n.nodeType === 3) n = n.parentNode;
      // fonte e tamanho
      var fam = S.fontFamily, size = S.size, el = n;
      while (el && el !== body) {
        if (el.style) { if (el.style.fontFamily && fam === S.fontFamily) { var m = el.style.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (m) fam = m; } if (el.style.fontSize && /pt$/.test(el.style.fontSize) && size === S.size) size = parseFloat(el.style.fontSize); }
        el = el.parentNode;
      }
      ui.fontBtn.firstChild.textContent = fam; ui.fontBtn.firstChild.style.fontFamily = '"' + fam + '"';
      if (document.activeElement !== ui.sizeIn) ui.sizeIn.value = String(size).replace('.', ',');
      // estilo do bloco
      var b = n; while (b && b.parentNode !== body) b = b.parentNode;
      var label = 'Texto';
      if (b) {
        if (b.tagName === 'H2') label = 'Subtítulo'; else if (b.tagName === 'H3') label = 'Subtítulo menor'; else if (b.tagName === 'BLOCKQUOTE') label = 'Citação';
        else if (b.classList.contains('v')) label = 'Verso (poema)'; else if (b.classList.contains('epi')) label = 'Epígrafe / dedicatória'; else if (b.classList.contains('ni')) label = b.style.textAlign === 'center' ? 'Centralizado' : 'Sem recuo';
        if (ui.dropcap) ui.dropcap.classList.toggle('on', b.classList.contains('dc'));
        if (state.focus) { U.$$('.cur', body).forEach(function (x) { x.classList.remove('cur'); }); b.classList.add('cur'); }
      }
      ui.styleBtn.firstChild.textContent = label;
    }

    /* ===================== corpo e partes ===================== */
    function ensureBody() {
      if (!body.firstChild || (body.children.length === 0)) body.innerHTML = '<p><br></p>';
      // texto solto vira parágrafo
      Array.prototype.slice.call(body.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.nodeValue.trim()) { var p = document.createElement('p'); n.parentNode.insertBefore(p, n); p.appendChild(n); }
        else if (n.nodeType === 3) n.remove();
        else if (n.nodeType === 1 && n.tagName === 'DIV' && !n.classList.contains('pb')) { var np = document.createElement('p'); while (n.firstChild) np.appendChild(n.firstChild); n.parentNode.replaceChild(np, n); }
      });
      body.classList.toggle('empty', body.children.length === 1 && !body.textContent && !body.querySelector('img,figure,hr,.pb'));
    }

    var lastWords = 0;
    function changed(noSnap) {
      var p = curPart(); if (!p || !body) return;
      ensureBody();
      p.html = L.cleanHtml(body.innerHTML) || '<p><br></p>';
      A.markDirty();
      state.dirtyWords = true;
      scheduleStatus();
      if (!noSnap) snapSoon();
    }
    var scheduleStatus = U.debounce(function () { updateStatus(); refreshParts(true); }, 500);

    function applyBookStyle() {
      if (!sheet) return;
      var fmt = L.formatById(book.formatId), mg = S.margins;
      var textW = fmt.w - mg.inner - mg.outer;
      var fam = S.fontFamily, head = S.headFamily || S.fontFamily;
      var kind = F.exists(fam) && F.isBundled(fam) && (F.catalog.find(function (c) { return c.family === fam; }) || {}).cat === 'sans' ? 'sans-serif' : 'serif';
      sheet.style.setProperty('--bookbody', '"' + fam + '", ' + kind);
      sheet.style.setProperty('--bookhead', '"' + head + '", ' + kind);
      sheet.style.setProperty('--booksize', S.size + 'pt');
      sheet.style.setProperty('--booklh', String(S.lh));
      sheet.style.setProperty('--bookalign', S.align);
      sheet.style.setProperty('--bookindent', (S.indent || 0) + 'mm');
      sheet.style.setProperty('--bookpsp', ((S.paraSpacing || 0) * S.lh) + 'em');
      sheet.style.setProperty('--bookquote', (S.headStyle === 'abnt' ? 40 : 8) + 'mm');
      sheet.style.setProperty('--headalign', S.headStyle === 'classic' ? 'center' : 'left');
      sheet.style.width = (textW + 28) + 'mm';
      sheet.setAttribute('data-head', S.headStyle);
      body.style.hyphens = S.hyphenate && S.align === 'justify' ? 'auto' : 'manual';
      fitZoom();
    }
    function fitZoom() {
      if (!sheet) return;
      var avail = stage.clientWidth - 24;
      var wpx = parseFloat(sheet.style.width) * 3.7795;
      var z = Math.min(st.zoom || 1.3, avail / wpx);
      sheet.style.setProperty('--zoom', Math.max(.35, z).toFixed(3));
    }

    function chapterLabel(p) {
      var K = kindOf(p);
      if (!K.counted || S.chapterLabel === 'none') return '';
      var n = 0; for (var i = 0; i < book.parts.length; i++) { if (kindOf(book.parts[i]).counted) n++; if (book.parts[i] === p) break; }
      return L.fmtChapterLabel(n, S.chapterLabel);
    }

    function openPart(id, opts) {
      opts = opts || {};
      if (body && state.partId) { changedFlush(); }
      state.partId = id;
      var p = curPart(); if (!p) { p = book.parts[0]; state.partId = p && p.id; }
      if (!p) return;
      A.lastPart = p.id;
      if (state.view === 'pages') { renderPagesView(); refreshParts(); return; }
      renderWrite(p);
      refreshParts();
      updateStatus();
      if (opts.focus !== false && !U.isTouch()) setTimeout(function () { body && body.focus(); }, 30);
      if (U.isTouch()) side.classList.remove('open');
    }
    function changedFlush() { /* html já é gravado a cada input */ }

    function renderWrite(p) {
      var K = kindOf(p);
      U.clear(stage);
      stage.onscroll = null;
      var wrap = h('div', { class: 'sheet-wrap' });
      sheet = h('div', { class: 'sheet', id: 'sheet' });
      wrap.appendChild(sheet); stage.appendChild(wrap);
      stage.classList.remove('pages-mode');
      if (K.auto) {
        body = null; titleInput = null;
        sheet.appendChild(h('div', { class: 'partname' }, K.name));
        var holder = h('div', { class: 'autopage' }, h('p', { class: 'plain' }, p.kind === 'toc' ? 'O sumário é montado sozinho, com os títulos dos capítulos e os números de página reais do livro.' : 'Esta página é montada a partir dos dados do livro e do seu perfil de autor.'),
          h('div', { class: 'pv', id: 'autopv' }, h('p', { class: 'muted' }, 'Diagramando…')),
          h('button', { class: 'btn', type: 'button', onclick: function () { A.openBookProps(p.kind === 'toc' ? 'layout' : 'dados'); } }, U.icon('pencil', 18), h('span', null, p.kind === 'toc' ? 'Ajustar sumário' : 'Editar dados do livro')));
        sheet.appendChild(holder);
        sheet.style.width = '420px'; sheet.style.removeProperty('--zoom'); sheet.style.zoom = '1';
        A.layout().then(function (res) {
          var host = U.$('#autopv'); if (!host) return;
          U.clear(host);
          var idx = (res.anchors[p.id] || 1) - 1, pg = res.pages[idx];
          if (pg) { var el = L.Preview.pageElement(res, pg, 300); host.appendChild(el); L.Preview.fillPage(res, pg, el); }
        }).catch(function () { });
        return;
      }
      sheet.style.zoom = '';
      sheet.appendChild(h('div', { class: 'partname' }, K.name + (K.zone === 'front' ? ' — pré-textual' : K.zone === 'back' ? ' — pós-textual' : '')));
      var lab = chapterLabel(p);
      if (K.title !== false) {
        sheet.appendChild(h('div', { class: 'plabel', id: 'plabel' }, lab));
        titleInput = h('input', { class: 'ptitle', type: 'text', value: p.title, placeholder: 'Título', 'aria-label': 'Título', spellcheck: st.spellcheck ? 'true' : 'false', lang: 'pt-BR', oninput: function () { p.title = titleInput.value; A.markDirty(); A.invalidate(); refreshParts(true); } });
        titleInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); body.focus(); } });
        titleInput.addEventListener('focus', function () { if (/^Título do capítulo$|^Novo capítulo$|^Nova seção$/i.test(titleInput.value)) setTimeout(function () { titleInput.select(); }, 0); });
        sheet.appendChild(titleInput);
      } else titleInput = null;
      body = h('div', { class: 'body' + (K.title === false ? '' : ' after-title'), contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Texto de ' + (p.title || K.name), spellcheck: st.spellcheck ? 'true' : 'false', lang: 'pt-BR', 'data-ph': 'Comece a escrever…', autocapitalize: 'sentences' });
      if (K.italic) body.style.fontStyle = 'italic';
      if (K.align) body.style.textAlign = K.align;
      if (K.small) body.style.fontSize = '.85em';
      body.innerHTML = L.cleanHtml(p.html) || '<p><br></p>';
      ensureBody();
      sheet.appendChild(body);
      bindBody();
      applyBookStyle();
      snap();
      stage.scrollTop = 0;
      updateToolbar();
    }

    /* ---------- eventos do corpo ---------- */
    function prevChar(n) {
      var s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return '';
      var r = s.getRangeAt(0), node = r.startContainer, off = r.startOffset;
      if (node.nodeType === 3 && off > 0) return node.nodeValue.slice(Math.max(0, off - n), off);
      return '';
    }
    function blockTextBefore() {
      var s = getSelection(); if (!s.rangeCount) return '';
      var r = s.getRangeAt(0), b = r.startContainer; while (b && b.parentNode !== body) b = b.parentNode;
      if (!b) return '';
      var pre = document.createRange(); pre.selectNodeContents(b); pre.setEnd(r.startContainer, r.startOffset);
      return pre.toString();
    }
    function bindBody() {
      document.execCommand('defaultParagraphSeparator', false, 'p');
      body.addEventListener('input', function () { changed(); });
      body.addEventListener('click', onBodyClick);
      body.addEventListener('beforeinput', function (e) {
        if (e.inputType === 'historyUndo') { e.preventDefault(); cmd.undo(); return; }
        if (e.inputType === 'historyRedo') { e.preventDefault(); cmd.redo(); return; }
        if (e.inputType === 'insertText' && st.smartQuotes && e.data && getSelection().isCollapsed) {
          var d = e.data, pc = prevChar(2), p1 = pc.slice(-1);
          if (d === '"') { e.preventDefault(); document.execCommand('insertText', false, (!p1 || /[\s(\[{—– ‘“-]/.test(p1)) ? '“' : '”'); return; }
          if (d === "'") { e.preventDefault(); document.execCommand('insertText', false, (!p1 || /[\s(\[{—– “]/.test(p1)) ? '‘' : '’'); return; }
          if (d === '-' && p1 === '-') { e.preventDefault(); document.execCommand('delete'); document.execCommand('insertText', false, '—'); return; }
          if (d === '.' && pc === '..') { e.preventDefault(); document.execCommand('delete'); document.execCommand('delete'); document.execCommand('insertText', false, '…'); return; }
          if (d === ' ' && pc === ' -') { e.preventDefault(); document.execCommand('delete'); document.execCommand('insertText', false, '— '); return; }
          if (d === ' ' && /^[-–—]$/.test(blockTextBefore())) { e.preventDefault(); document.execCommand('delete'); document.execCommand('insertText', false, '— '); return; }
        }
      });
      body.addEventListener('paste', function (e) {
        e.preventDefault();
        var cd = e.clipboardData, html = cd.getData('text/html'), text = cd.getData('text/plain');
        var out;
        // imagem copiada (print, navegador, editor de imagens): entra como figura no ponto do cursor
        var imgs = Array.prototype.filter.call(cd.files || [], function (f) { return /^image\//.test(f.type); });
        if (imgs.length && !text.trim()) {
          imgs.reduce(function (pr, f) { return pr.then(function () { return L.Images.fromFile(f); }).then(function (src) { cmd.insertImage(src); }); }, Promise.resolve())
            .then(function () { U.toast('Imagem inserida. Clique nela para ajustar o tamanho.'); }).catch(function () { U.toast('Não consegui colar essa imagem.', 'err'); });
          return;
        }
        if (html && !/^\s*<meta[^>]*charset[^>]*>\s*$/.test(html)) {
          var blocks = L.parseBlocks(html);
          blocks.forEach(function (b) { if (b.runs) b.runs.forEach(function (r) { delete r.f; delete r.z; delete r.sc; }); delete_empty(b); });
          out = L.blocksToHtml(blocks.filter(function (b) { return b.t !== 'img'; }));
        } else {
          out = text.split(/\r?\n/).map(function (l) { return l.trim() ? '<p>' + L.escapeHtml(l.trim()) + '</p>' : ''; }).join('');
        }
        function delete_empty(b) { return b; }
        if (!out) return;
        // um único parágrafo colado no meio de uma linha: insere inline
        var single = (out.match(/<p/g) || []).length === 1 && !/<(h2|h3|blockquote|hr|figure|div)/.test(out);
        if (single) out = out.replace(/^<p[^>]*>|<\/p>$/g, '');
        document.execCommand('insertHTML', false, out);
        changed();
      });
      body.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f && /^image\//.test(f.type)) { e.preventDefault(); L.Images.fromFile(f).then(function (src) { cmd.insertImage(src); }); }
      });
      body.addEventListener('keydown', function (e) {
        var mod = e.ctrlKey || e.metaKey;
        if (mod && e.key === 'Enter') { e.preventDefault(); cmd.pageBreak(); return; }
        if (mod && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) { e.preventDefault(); cmd.undo(); return; }
        if (mod && (e.key === 'y' || ((e.key === 'z' || e.key === 'Z') && e.shiftKey))) { e.preventDefault(); cmd.redo(); return; }
        if (mod && e.altKey && /^[1-3]$/.test(e.key)) { e.preventDefault(); cmd.style(e.key === '1' ? 'p' : e.key === '2' ? 'h2' : 'h3'); return; }
        if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          var sel = getSelection();
          if (sel.isCollapsed) { var f = U.$('figure.img.sel', body); if (f) { e.preventDefault(); f.remove(); ensureBody(); afterCmd(); } }
        }
      });
      body.addEventListener('keyup', function (e) { if (state.focus || st.typewriter) typewriter(); });
      body.addEventListener('focus', function () { document.execCommand('defaultParagraphSeparator', false, 'p'); });
    }
    function typewriter() {
      var s = getSelection(); if (!s.rangeCount) return;
      var r = s.getRangeAt(0).getClientRects()[0] || s.getRangeAt(0).startContainer.getBoundingClientRect && s.getRangeAt(0).startContainer.getBoundingClientRect();
      if (!r) return;
      var sr = stage.getBoundingClientRect(), target = sr.top + sr.height * 0.42;
      stage.scrollTop += (r.top - target);
    }
    document.addEventListener('selectionchange', onSel);
    function onSel() { if (!disposed) updateToolbar(); }

    /* ===================== estrutura (barra lateral) ===================== */
    function wordsOf(p) { var K = kindOf(p); if (K.auto) return null; if (p._w == null || p._wh !== p.html) { p._w = L.countWords(p.html || ''); p._wh = p.html; } return p._w; }
    function partDesc(p) {
      var K = kindOf(p), w = wordsOf(p);
      var lab = K.counted ? chapterLabel(p) || K.name : K.name;
      return lab + (w != null ? ' · ' + U.fmtNum(w) + ' pal.' : ' · automático');
    }
    var dragId = null;
    function refreshParts(soft) {
      if (soft && partsEl) {
        book.parts.forEach(function (p) { var el = U.$('[data-pid="' + p.id + '"]', partsEl); if (el) { U.$('b', el).textContent = p.title || kindOf(p).name; U.$('small', el).textContent = partDesc(p); } });
        return;
      }
      U.clear(side);
      var zones = [['front', 'Pré-textuais'], ['body', 'Textuais'], ['back', 'Pós-textuais']];
      partsEl = h('div', { class: 'parts' });
      zones.forEach(function (z) {
        var list = book.parts.filter(function (p) { return kindOf(p).zone === z[0]; });
        if (!list.length) return;
        partsEl.appendChild(h('div', { class: 'zone' }, h('span', null, z[1])));
        list.forEach(function (p) {
          var K = kindOf(p);
          var el = h('div', { class: 'part' + (p.id === state.partId ? ' on' : ''), 'data-pid': p.id, draggable: 'true', role: 'button', tabindex: '0', onclick: function () { setView('write', true); openPart(p.id); },
            onkeydown: function (e) { if (e.key === 'Enter') { setView('write', true); openPart(p.id); } },
            ondragstart: function (e) { dragId = p.id; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', p.id); } catch (x) { /* */ } },
            ondragend: function () { dragId = null; el.classList.remove('dragging'); U.$$('.drag-over', partsEl).forEach(function (x) { x.classList.remove('drag-over'); }); },
            ondragover: function (e) { if (dragId && dragId !== p.id) { e.preventDefault(); el.classList.add('drag-over'); } },
            ondragleave: function () { el.classList.remove('drag-over'); },
            ondrop: function (e) { e.preventDefault(); el.classList.remove('drag-over'); if (dragId && dragId !== p.id) moveBefore(dragId, p.id); } },
            h('div', { class: 'pt' }, h('b', null, p.title || K.name), h('small', null, partDesc(p))),
            h('button', { class: 'btn ghost pk', type: 'button', title: 'Opções', 'aria-label': 'Opções de ' + (p.title || K.name), onclick: function (e) { e.stopPropagation(); partMenu(e.currentTarget, p); } }, U.icon('more', 18)));
          partsEl.appendChild(el);
        });
      });
      side.appendChild(h('div', { class: 'side-head' }, h('b', null, 'Estrutura'), U.btn('close', 'Fechar', function () { side.classList.remove('open'); }, { iconOnly: true, cls: 'ghost only-narrow' })));
      var cvb = h('button', { class: 'side-cover' + (book.cover && book.cover.src ? ' has' : ''), type: 'button', title: 'Capa do livro', onclick: function () { A.openBookProps('capa'); } },
        h('span', { class: 'sc-thumb', style: book.cover && book.cover.src ? { backgroundImage: 'url(' + book.cover.src + ')' } : {} }, book.cover && book.cover.src ? null : U.icon('image', 18)),
        h('span', { class: 'sc-t' }, h('b', null, 'Capa'), h('small', null, book.cover && book.cover.src ? 'Arte de capa definida' : 'Adicionar arte de capa')));
      side.appendChild(cvb);
      side.appendChild(partsEl);
      side.appendChild(h('div', { class: 'side-foot' },
        h('button', { class: 'btn', type: 'button', 'data-popanchor': '1', onclick: function (e) { addMenu(e.currentTarget); } }, U.icon('plus', 18), h('span', null, 'Adicionar'))));
    }

    function moveBefore(id, beforeId) {
      var i = book.parts.findIndex(function (p) { return p.id === id; }); var part = book.parts.splice(i, 1)[0];
      var j = book.parts.findIndex(function (p) { return p.id === beforeId; });
      book.parts.splice(j, 0, part);
      A.markDirty(); A.invalidate(); refreshParts();
    }
    function moveBy(p, d) {
      var i = book.parts.indexOf(p), j = i + d; if (j < 0 || j >= book.parts.length) return;
      book.parts.splice(i, 1); book.parts.splice(j, 0, p);
      A.markDirty(); A.invalidate(); refreshParts();
    }
    function partMenu(anchor, p) {
      var K = kindOf(p), o = p.opts = p.opts || {};
      var items = [
        { label: 'Renomear', icon: 'pencil', onclick: function () { U.prompt('Renomear', 'Título', p.title).then(function (v) { if (v != null && v.trim()) { p.title = v.trim(); if (titleInput && state.partId === p.id) titleInput.value = p.title; A.markDirty(); A.invalidate(); refreshParts(); } }); } },
        { label: 'Duplicar', icon: 'copy', disabled: K.auto, onclick: function () { var c = JSON.parse(JSON.stringify(p)); c.id = L.uid(); c.title = p.title + ' (cópia)'; book.parts.splice(book.parts.indexOf(p) + 1, 0, c); A.markDirty(); A.invalidate(); refreshParts(); openPart(c.id); } },
        { label: 'Mover para cima', icon: 'up', onclick: function () { moveBy(p, -1); } },
        { label: 'Mover para baixo', icon: 'down', onclick: function () { moveBy(p, 1); } },
        '-',
        { head: 'No livro impresso' },
        { label: 'Começar em página ímpar (direita)', on: (o.startOn || (S.chapterStartOn === 'odd' && K.counted ? 'odd' : '')) === 'odd', onclick: function () { o.startOn = (o.startOn === 'odd') ? 'any' : 'odd'; A.markDirty(); A.invalidate(); } },
        { label: 'Mostrar número de página', on: o.showNumber === true, disabled: K.auto, onclick: function () { o.showNumber = o.showNumber === true ? undefined : true; A.markDirty(); A.invalidate(); } },
        { label: 'Ocultar número de página', on: o.showNumber === false, disabled: K.auto, onclick: function () { o.showNumber = o.showNumber === false ? undefined : false; A.markDirty(); A.invalidate(); } },
        { label: 'Aparecer no sumário', on: o.inToc != null ? o.inToc : K.toc, disabled: K.auto, onclick: function () { o.inToc = !(o.inToc != null ? o.inToc : K.toc); A.markDirty(); A.invalidate(); } },
        '-',
        { label: 'Excluir…', icon: 'trash', danger: true, onclick: function () { removePart(p); } },
      ];
      U.menu(anchor, items, { align: 'right' });
    }
    function removePart(p) {
      var words = wordsOf(p) || 0;
      U.confirm('Excluir “' + (p.title || kindOf(p).name) + '”?', words ? 'Esta parte tem ' + U.fmtNum(words) + ' palavras. Você poderá recuperá-la pelo histórico de versões.' : 'A parte será removida do livro.', 'Excluir', true).then(function (ok) {
        if (!ok) return;
        A.saveSnapshot(false, 'Antes de excluir “' + (p.title || '') + '”');
        var i = book.parts.indexOf(p); book.parts.splice(i, 1);
        if (!book.parts.length) book.parts.push(L.newPart('chapter', 'Título'));
        A.markDirty(); A.invalidate();
        state.partId = null; refreshParts();
        openPart(book.parts[Math.min(i, book.parts.length - 1)].id);
      });
    }
    function addMenu(anchor) {
      var have = {}; book.parts.forEach(function (p) { have[p.kind] = true; });
      var order = ['chapter', 'section', 'part', 'preface', 'foreword', 'intro', 'conclusion', 'afterword', 'dedication', 'epigraph', 'acknowledgments', 'ackback', 'about', 'references', 'appendix', 'colophon', 'copyright', 'halftitle', 'titlepage', 'toc', 'abstract', 'blank'];
      var items = [{ head: 'Adicionar ao livro' }];
      order.forEach(function (k) {
        var K = L.KINDS[k]; if (!K) return;
        if ((K.auto || k === 'copyright') && have[k]) return;
        items.push({ label: K.name, hint: K.zone === 'front' ? 'início' : K.zone === 'back' ? 'final' : '', onclick: function () { addPart(k); } });
      });
      U.menu(anchor, items);
    }
    function addPart(kind) {
      var K = L.KINDS[kind], np = L.newPart(kind, kind === 'chapter' ? 'Título do capítulo' : K.name);
      var zone = K.zone, idx = -1;
      for (var i = 0; i < book.parts.length; i++) if (kindOf(book.parts[i]).zone === zone) idx = i;
      var cur = curPart();
      if (cur && kindOf(cur).zone === zone) idx = book.parts.indexOf(cur);
      if (idx < 0) { // zona vazia
        if (zone === 'front') idx = -1;
        else if (zone === 'body') { idx = -1; for (var j = 0; j < book.parts.length; j++) if (kindOf(book.parts[j]).zone === 'front') idx = j; }
        else idx = book.parts.length - 1;
      }
      book.parts.splice(idx + 1, 0, np);
      A.markDirty(); A.invalidate(); refreshParts(); setView('write', true); openPart(np.id);
      if (kind === 'about' && !A.profile.bio) U.toast('Dica: escreva sua minibiografia no perfil e ela entra aqui sozinha.');
    }
    cmd.addPart = addPart;
    function toggleSide() { side.classList.toggle('open'); }

    /* ===================== status ===================== */
    function updateStatus() {
      var p = curPart(), K = p && kindOf(p);
      var total = L.bookWords(book), pw = p && !K.auto ? wordsOf(p) : null;
      var gs = A.trackProgress(total, p && !K.auto ? p : null, pw);
      U.clear(status);
      status.appendChild(h('span', { class: 'saved' + (A.dirty ? ' dirty' : '') , id: 'savedst' }, U.icon(A.dirty ? 'more' : 'check', 14), A.dirty ? 'Salvando…' : 'Salvo neste aparelho'));
      if (pw != null) status.appendChild(h('span', null, h('b', null, U.fmtNum(pw)), ' palavras nesta parte'));
      status.appendChild(h('span', { class: 'hide-sm' }, h('b', null, U.fmtNum(total)), ' no livro'));
      status.appendChild(h('span', { class: 'hide-sm' }, '≈ ', h('b', null, A.estimatePages()), ' páginas'));
      status.appendChild(h('span', { class: 'sp' }));
      var gbtn = h('button', { class: 'goal hide-sm', type: 'button', title: 'Metas desta sessão — clique para ver e editar', onclick: function () { A.openGoals(); } });
      if (gs.length) {
        gs.forEach(function (g, i) {
          gbtn.appendChild(h('span', { class: 'gm' + (g.done ? ' done' : '') }, i === 0 ? 'Sessão ' : '', h('b', null, (g.metric === 'words' && g.got > 0 ? '+' : '') + U.fmtNum(g.got)), ' / ' + U.fmtNum(g.target) + ' ' + (g.metric === 'words' ? '' : L.Goals.label(g.metric, g.target)), g.done ? U.icon('check', 14) : null));
          if (i === 0) gbtn.appendChild(h('i', null, h('s', { style: { width: Math.round(g.pct * 100) + '%' } })));
        });
      } else gbtn.appendChild(h('span', null, 'Definir metas'));
      status.appendChild(gbtn);
    }

    /* ===================== modos ===================== */
    function setView(v, silent) {
      if (state.view === v) return;
      state.view = v;
      U.$$('button', ui.seg).forEach(function (b, i) { b.classList.toggle('on', (i === 0) === (v === 'write')); });
      if (v === 'pages') renderPagesView(); else { openPart(state.partId, { focus: false }); }
      ed.classList.toggle('view-pages', v === 'pages');
    }
    function renderPagesView() {
      body = null; titleInput = null; sheet = null;
      U.clear(stage); stage.classList.add('pages-mode');
      L.Preview.mount(stage, A, { partId: state.partId, onEdit: function (partId) { setView('write', true); openPart(partId); } });
    }
    function toggleFocus(on) {
      state.focus = on == null ? !state.focus : on;
      ed.classList.toggle('focus-mode', state.focus);
      if (state.focus) { setView('write', true); U.toast('Modo foco: mova o mouse até o topo para ver as ferramentas. Esc sai.', '', 3500); topbar.classList.remove('peek'); }
      U.$$('.cur', body || document).forEach(function (x) { x.classList.remove('cur'); });
      updateToolbar(); fitZoom();
    }
    document.addEventListener('mousemove', onMouse);
    function onMouse(e) { if (state.focus) { if (e.clientY < 70) topbar.classList.add('peek'); else if (!topbar.contains(e.target)) topbar.classList.remove('peek'); } }
    function onKey(e) {
      if (disposed) return;
      var mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape' && state.focus && !document.querySelector('.backdrop')) { toggleFocus(false); return; }
      if (mod && e.shiftKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); toggleFocus(); return; }
      if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); A.saveNow(true); return; }
      if (mod && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); A.openExport(); return; }
      if (mod && (e.key === 'f' || e.key === 'F') && !e.shiftKey) { e.preventDefault(); A.openFind(); return; }
      if (mod && (e.key === 'h' || e.key === 'H') && !e.shiftKey) { e.preventDefault(); A.openFind(true); return; }
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    function onResize() { if (!disposed) fitZoom(); }

    /* ===================== API pública ===================== */
    var api = {
      cmd: cmd, state: state,
      openPart: function (id) { setView('write', true); openPart(id); },
      setView: setView,
      refresh: function () { buildTopbar(); refreshParts(); if (state.view === 'write') { var p = curPart(); if (p) renderWrite(p); } updateStatus(); },
      applyStyle: function () { applyBookStyle(); if (ui.bookTitle) ui.bookTitle.textContent = book.meta.title || 'Sem título'; },
      refreshParts: refreshParts, updateStatus: updateStatus, fitZoom: fitZoom,
      curPart: curPart, getBody: function () { return body; },
      reloadBody: function () { var p = curPart(); if (p && body) { body.innerHTML = L.cleanHtml(p.html) || '<p><br></p>'; ensureBody(); snap(); } },
      toggleFocus: toggleFocus,
      destroy: function () { disposed = true; document.removeEventListener('selectionchange', onSel); document.removeEventListener('keydown', onKey); document.removeEventListener('mousemove', onMouse); window.removeEventListener('resize', onResize); },
    };
    buildTopbar();
    refreshParts();
    var start = A.lastPart && book.parts.find(function (p) { return p.id === A.lastPart; }) || book.parts.find(function (p) { return kindOf(p).zone === 'body'; }) || book.parts[0];
    openPart(start.id, { focus: true });
    updateStatus();
    return api;
  };
})(Lauda);
