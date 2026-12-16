/* Lauda — painéis: dados do livro, layout, impressão, perfil, configurações, exportação, histórico, localizar */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = L.UI, h = U.h, F = L.Fonts;
  var Panels = (L.Panels = {});

  function num(label, get, set, o) {
    o = o || {};
    var inp = h('input', { type: 'number', value: get(), step: o.step || 1, min: o.min, max: o.max, inputmode: 'decimal', oninput: function () { var v = parseFloat(inp.value); if (isFinite(v)) set(v); } });
    return U.field(label, inp, o.hint);
  }
  function txt(label, get, set, o) {
    o = o || {};
    var inp = o.area ? h('textarea', { rows: o.rows || 3, value: get() }) : h('input', { type: o.type || 'text', value: get(), placeholder: o.ph || '' });
    inp.addEventListener('input', function () { set(inp.value); });
    return U.field(label, inp, o.hint);
  }
  function chk(label, get, set) {
    var inp = h('input', { type: 'checkbox', checked: get(), onchange: function () { set(inp.checked); } });
    return h('label', { class: 'chk' }, inp, h('span', null, label));
  }
  function selectBox(label, opts, get, set, hint) {
    var sel = h('select', { onchange: function () { set(sel.value); } }, opts.map(function (o) { return h('option', { value: o[0], selected: String(o[0]) === String(get()) }, o[1]); }));
    return U.field(label, sel, hint);
  }
  function segBox(label, opts, get, set) {
    var seg = h('div', { class: 'seg' });
    function draw() { U.clear(seg); opts.forEach(function (o) { seg.appendChild(h('button', { type: 'button', class: String(o[0]) === String(get()) ? 'on' : '', onclick: function () { set(o[0]); draw(); } }, o[1])); }); }
    draw();
    return h('div', { class: 'fl' }, h('span', null, label), seg);
  }

  /* =====================================================
     Dados + Layout + Impressão (gaveta do livro)
  ===================================================== */
  Panels.bookProps = function (A, tab) {
    var book = A.book, S = book.settings, m = book.meta;
    var cur = tab || 'dados';
    var body = h('div');
    var tabs = h('div', { class: 'tabs', role: 'tablist' });
    var names = [['dados', 'Dados'], ['capa', 'Capa'], ['layout', 'Layout e tipografia'], ['impressao', 'Impressão']];
    var dlg;
    function chg(layoutToo) { A.markDirty(); A.invalidate(); A.editor && A.editor.applyStyle(); if (layoutToo !== false && A.editor) A.editor.fitZoom(); }
    function renderTabs() { U.clear(tabs); names.forEach(function (n) { tabs.appendChild(h('button', { type: 'button', role: 'tab', class: cur === n[0] ? 'on' : '', onclick: function () { cur = n[0]; draw(); } }, n[1])); }); }

    function dados() {
      var f = h('div');
      f.appendChild(h('div', { class: 'hint' }, U.icon('info', 18), h('span', null, 'Estes dados preenchem sozinhos a falso rosto, a folha de rosto, os créditos, o cabeçalho e os metadados do PDF e do DOCX. O nome do autor vem do seu perfil.')));
      f.appendChild(txt('Título', function () { return m.title; }, function (v) { m.title = v; chg(); }));
      f.appendChild(txt('Subtítulo', function () { return m.subtitle; }, function (v) { m.subtitle = v; chg(); }));
      f.appendChild(h('div', { class: 'row' },
        txt('Autor / pseudônimo', function () { return m.author; }, function (v) { m.author = v; chg(); }, { hint: 'Padrão: ' + (A.profile.name || 'defina no perfil') }),
        txt('Titular dos direitos', function () { return m.rightsHolder; }, function (v) { m.rightsHolder = v; chg(); }, { hint: 'Nome civil, se usar pseudônimo' })));
      f.appendChild(h('div', { class: 'row' }, txt('Ano', function () { return m.year; }, function (v) { m.year = v; chg(); }), txt('Edição', function () { return m.edition; }, function (v) { m.edition = v; chg(); }), txt('ISBN', function () { return m.isbn; }, function (v) { m.isbn = v; chg(); })));
      f.appendChild(h('div', { class: 'row' }, txt('Editora / selo', function () { return m.publisher; }, function (v) { m.publisher = v; chg(); }), txt('Cidade', function () { return m.city; }, function (v) { m.city = v; chg(); })));
      f.appendChild(h('div', { class: 'h3' }, 'Créditos (aparecem no verso da folha de rosto)'));
      f.appendChild(h('div', { class: 'row' }, txt('Revisão', function () { return m.revisao; }, function (v) { m.revisao = v; chg(); }), txt('Capa', function () { return m.capa; }, function (v) { m.capa = v; chg(); })));
      f.appendChild(h('div', { class: 'row' }, txt('Ilustrações', function () { return m.ilustracao; }, function (v) { m.ilustracao = v; chg(); }), txt('Diagramação', function () { return m.diagramacao; }, function (v) { m.diagramacao = v; chg(); })));
      f.appendChild(h('div', { class: 'h3' }, 'Andamento'));
      f.appendChild(chk('Este livro está concluído (conta para a sua meta de livros)', function () { return !!book.finishedAt; }, function (v) { book.finishedAt = v ? Date.now() : null; L.Goals.markFinished(book.id, v); A.markDirty(); if (A.editor) A.editor.updateStatus(); U.toast(v ? 'Parabéns! Livro concluído.' : 'Livro voltou para “em andamento”.', v ? 'ok' : ''); }));
      f.appendChild(h('div', null, U.btn('target', 'Metas de escrita…', function () { Panels.goals(A); }, { cls: 'sm' })));
      f.appendChild(h('p', { class: 'plain muted' }, 'Dica: em qualquer texto você pode usar variáveis como {{autor}}, {{titulo}}, {{ano}} ou {{bio}} — elas são trocadas na hora de diagramar.'));
      return f;
    }

    function layoutTab() {
      var f = h('div');
      var fmt = L.formatById(book.formatId);
      f.appendChild(segBox('Formato (largura × altura)', L.FORMATS.map(function (x) { return [x.id, x.short.replace(' cm', '')]; }), function () { return book.formatId; }, function (v) {
        var nf = L.formatById(v);
        U.confirm('Trocar para ' + nf.short + '?', 'Margens, corpo da letra, entrelinha e recuo serão ajustados ao novo formato. O texto não muda.', 'Trocar').then(function (ok) {
          if (!ok) { draw(); return; }
          book.formatId = v; S.margins = Object.assign({}, nf.margins); S.size = nf.size; S.lh = nf.lh; S.indent = nf.indent;
          chg(); draw();
        });
      }));
      var fams = F.all();
      var famSel = h('select', { onchange: function () { var v = famSel.value; if (v === '__add') { A.addFonts(function () { draw(); }); famSel.value = S.fontFamily; return; } F.ensure(v).then(function () { S.fontFamily = v; chg(); }); } },
        fams.map(function (x) { return h('option', { value: x.family, selected: x.family === S.fontFamily }, x.family + (x.user ? ' (sua)' : '')); }), h('option', { value: '__add' }, '+ Adicionar fonte baixada…'));
      f.appendChild(U.field('Fonte do texto', famSel, 'Todas as fontes são incorporadas no PDF/A e no DOCX.'));
      var headSel = h('select', { onchange: function () { var v = headSel.value; if (v === '__add') { A.addFonts(function () { draw(); }); return; } if (!v) { S.headFamily = ''; chg(); return; } F.ensure(v).then(function () { S.headFamily = v; chg(); }); } },
        h('option', { value: '' }, 'Mesma do texto'), fams.map(function (x) { return h('option', { value: x.family, selected: x.family === S.headFamily }, x.family); }), h('option', { value: '__add' }, '+ Adicionar fonte baixada…'));
      f.appendChild(U.field('Fonte dos títulos', headSel));
      f.appendChild(h('div', { class: 'row' },
        num('Corpo (pt)', function () { return S.size; }, function (v) { S.size = v; chg(); }, { step: .5, min: 7, max: 24 }),
        num('Entrelinha (× corpo)', function () { return S.lh; }, function (v) { S.lh = v; chg(); }, { step: .05, min: 1, max: 2.4 }),
        num('Recuo da 1ª linha (mm)', function () { return S.indent; }, function (v) { S.indent = v; chg(); }, { step: .5, min: 0, max: 30 })));
      f.appendChild(h('div', { class: 'row' },
        segBox('Alinhamento', [['justify', 'Justificado'], ['left', 'Esquerda']], function () { return S.align; }, function (v) { S.align = v; chg(); }),
        segBox('Linha entre parágrafos', [[0, 'Nenhuma'], [0.5, 'Meia'], [1, 'Uma']], function () { return S.paraSpacing || 0; }, function (v) { S.paraSpacing = +v; chg(); })));
      f.appendChild(chk('Hifenização automática (português)', function () { return S.hyphenate; }, function (v) { S.hyphenate = v; chg(); }));
      f.appendChild(h('div', { class: 'h3' }, 'Margens (mm)'));
      f.appendChild(h('div', { class: 'row' },
        num('Superior', function () { return S.margins.top; }, function (v) { S.margins.top = v; chg(); }, { step: .5, min: 5 }),
        num('Inferior', function () { return S.margins.bottom; }, function (v) { S.margins.bottom = v; chg(); }, { step: .5, min: 5 }),
        num('Interna (lombada)', function () { return S.margins.inner; }, function (v) { S.margins.inner = v; chg(); }, { step: .5, min: 5 }),
        num('Externa', function () { return S.margins.outer; }, function (v) { S.margins.outer = v; chg(); }, { step: .5, min: 5 })));
      f.appendChild(chk('Margens espelhadas (interna junto à lombada) — padrão de livro impresso', function () { return S.mirror; }, function (v) { S.mirror = v; chg(); }));
      f.appendChild(h('div', { class: 'h3' }, 'Capítulos'));
      f.appendChild(h('div', { class: 'row' },
        segBox('Abrir capítulos em', [['any', 'Nova página'], ['odd', 'Página ímpar']], function () { return S.chapterStartOn; }, function (v) { S.chapterStartOn = v; chg(); }),
        selectBox('Estilo da abertura', [['classic', 'Clássico (centralizado)'], ['modern', 'Moderno (número grande)'], ['minimal', 'Minimalista'], ['abnt', 'Acadêmico (ABNT)']], function () { return S.headStyle; }, function (v) { S.headStyle = v; chg(); })));
      f.appendChild(h('div', { class: 'row' },
        selectBox('Rótulo', [['cap', 'Capítulo 1'], ['num', '1'], ['roman', 'I, II, III'], ['none', 'Sem rótulo']], function () { return S.chapterLabel; }, function (v) { S.chapterLabel = v; chg(); }),
        num('Afundamento (linhas)', function () { return S.chapterSink; }, function (v) { S.chapterSink = v; chg(); }, { min: 0, max: 20 })));
      f.appendChild(chk('Primeiras palavras do capítulo em versaletes', function () { return S.smallCapsOpening; }, function (v) { S.smallCapsOpening = v; chg(); }));
      f.appendChild(chk('Capitular automática no início de cada capítulo', function () { return S.dropCap; }, function (v) { S.dropCap = v; chg(); }));
      f.appendChild(chk('Numerar seções (1, 1.1, 1.1.1)', function () { return S.headingNumbering; }, function (v) { S.headingNumbering = v; chg(); }));
      f.appendChild(h('div', { class: 'h3' }, 'Cabeçalho, número de página e sumário'));
      f.appendChild(h('div', { class: 'row' },
        selectBox('Cabeçalho corrente', [['author-title', 'Autor (esq.) e título (dir.)'], ['chapter', 'Título do livro e do capítulo'], ['none', 'Sem cabeçalho']], function () { return S.runningHead ? S.headerMode : 'none'; }, function (v) { S.runningHead = v !== 'none'; S.headerMode = v === 'none' ? 'author-title' : v; chg(); }),
        selectBox('Número de página', [['outer', 'Rodapé externo'], ['center', 'Rodapé centralizado'], ['top-right', 'Topo à direita'], ['none', 'Sem número']], function () { return S.pageNumber; }, function (v) { S.pageNumber = v; chg(); })));
      f.appendChild(h('div', { class: 'row' },
        selectBox('Contagem das páginas', [['continuous', 'Desde a falso rosto'], ['restart', 'Reiniciar no 1º capítulo']], function () { return S.numbering; }, function (v) { S.numbering = v; chg(); }),
        selectBox('Separador de cena', [['dots', '• • •'], ['stars', '* * *'], ['diamond', '◆'], ['rule', 'Fio'], ['blank', 'Linha em branco']], function () { return S.scene; }, function (v) { S.scene = v; chg(); })));
      f.appendChild(h('div', { class: 'row' },
        selectBox('Nome do sumário', [['Sumário', 'Sumário'], ['Índice', 'Índice'], ['Conteúdo', 'Conteúdo']], function () { return S.tocLabel; }, function (v) { S.tocLabel = v; chg(); }),
        selectBox('Níveis no sumário', [[1, 'Só capítulos'], [2, 'Capítulos e subtítulos'], [3, 'Três níveis']], function () { return S.tocDepth; }, function (v) { S.tocDepth = +v; chg(); })));
      f.appendChild(h('p', { class: 'plain muted' }, 'Páginas pré-textuais (rosto, créditos, dedicatória, sumário) e aberturas de capítulo nunca mostram número — mas são contadas.'));
      return f;
    }

    function impressao() {
      var f = h('div', null, h('p', { class: 'plain' }, 'Diagramando para conferir…'));
      A.layout().then(function (res) {
        U.clear(f);
        var checks = Panels.checks(A, res);
        f.appendChild(h('dl', { class: 'kv' },
          h('dt', null, 'Formato'), h('dd', null, L.formatById(book.formatId).short),
          h('dt', null, 'Páginas'), h('dd', null, res.stats.pages + (res.stats.blank ? ' (' + res.stats.blank + ' em branco)' : '')),
          h('dt', null, 'Palavras'), h('dd', null, U.fmtNum(res.stats.words)),
          h('dt', null, 'Lombada estimada'), h('dd', null, '≈ ' + (res.stats.pages * 0.06).toFixed(1).replace('.', ',') + ' mm (papel pólen 80 g; confirme com a gráfica)')));
        f.appendChild(h('div', { class: 'h3' }, 'Verificação'));
        f.appendChild(h('ul', { class: 'chk-list' }, checks.map(function (c) { return h('li', { class: c.k }, U.icon(c.k === 'ok' ? 'check' : 'warn', 20), h('div', null, c.t, c.d ? h('small', null, c.d) : null)); })));
      }).catch(function (e) { U.clear(f); f.appendChild(h('p', { class: 'plain' }, 'Erro ao diagramar: ' + e.message)); });
      return f;
    }

    function draw() { renderTabs(); U.clear(body); body.appendChild(cur === 'dados' ? dados() : cur === 'capa' ? coverTab(A) : cur === 'layout' ? layoutTab() : impressao()); }
    draw();
    dlg = U.modal({ title: 'Livro', body: h('div', null, tabs, body), wide: true, noFocus: true, actions: [{ label: 'Pronto', kind: 'primary' }] });
  };

  /* =====================================================
     Capa do livro
  ===================================================== */
  function coverTab(A) {
    var book = A.book, fmt = L.formatById(book.formatId), aspect = fmt.w / fmt.h;
    var f = h('div', { class: 'covertab' });
    var cv = book.cover || null, img = null, token = 0;
    var need = { w: Math.round(fmt.w / 25.4 * 300), h: Math.round(fmt.h / 25.4 * 300) };
    var cw = 240, chh = Math.round(cw / aspect);
    var canvas = h('canvas', { width: cw * 2, height: chh * 2, class: 'cvcanvas', style: { width: cw + 'px', height: chh + 'px' }, 'aria-label': 'Prévia da capa. Arraste para reposicionar.' });
    var info = h('div', { class: 'cvinfo' });
    var empty = h('div', { class: 'cvempty', style: { width: cw + 'px', height: chh + 'px' } }, U.icon('image', 30), h('b', null, 'Sem capa'), h('small', null, 'Escolha uma imagem'));
    var stage = h('div', { class: 'cvstage' });
    var zoom = h('input', { type: 'range', min: 1, max: 3, step: 0.01, value: cv ? cv.z : 1, 'aria-label': 'Zoom da capa' });
    var inPdf = h('input', { type: 'checkbox', checked: cv ? cv.inPdf !== false : true });

    function persistSoon() { clearTimeout(persistSoon.t); persistSoon.t = setTimeout(persist, 350); }
    function persist() {
      if (!cv || !img) return;
      var my = ++token;
      L.Images.renderCover(cv.orig, aspect, cv, 3300).then(function (src) { if (my !== token) return; cv.src = src; book.cover = cv; A.markDirty(); });
    }
    function paint() {
      if (!cv || !img) { stage.replaceChildren(empty); return; }
      var ctx = canvas.getContext('2d'); L.Images.drawCover(ctx, img, canvas.width, canvas.height, cv.fx, cv.fy, cv.z);
      stage.replaceChildren(canvas);
    }
    function details() {
      U.clear(info);
      info.appendChild(h('p', { class: 'plain' }, h('b', null, fmt.short), ' — a capa é recortada exatamente nessa proporção.'));
      info.appendChild(h('p', { class: 'plain muted' }, 'Tamanho ideal: ', h('b', null, need.w + ' × ' + need.h + ' px'), ' (300 dpi).'));
      if (cv && cv.ow) {
        // resolução efetiva: pixels da imagem que cobrem o quadro, divididos pelo tamanho físico
        var sc = Math.max(fmt.w / 25.4 * 1 / cv.ow, (fmt.h / 25.4) / cv.oh) * cv.z; // polegadas por pixel (a maior das duas)
        var eff = Math.round(1 / sc);
        info.appendChild(h('p', { class: 'cvres ' + (eff >= 250 ? 'ok' : eff >= 150 ? 'mid' : 'low') }, U.icon(eff >= 150 ? 'check' : 'warn', 18), h('span', null, 'Sua imagem: ' + cv.ow + ' × ' + cv.oh + ' px → ', h('b', null, eff + ' dpi'), eff >= 250 ? ' — ótima para impressão.' : eff >= 150 ? ' — aceitável. Prefira uma imagem maior.' : ' — baixa; a impressão pode ficar borrada.')));
      }
    }
    function setImage(src, keep) {
      return L.Images.load(src).then(function (im) {
        img = im;
        cv = Object.assign({ fx: 0.5, fy: 0.5, z: 1, inPdf: true }, keep || {}, { orig: src, ow: im.naturalWidth, oh: im.naturalHeight });
        book.cover = cv; zoom.value = cv.z; paint(); details(); persist(); btns();
      });
    }
    var rm = null;
    function btns() { if (rm) rm.style.display = cv ? '' : 'none'; zoom.disabled = !cv; inPdf.disabled = !cv; }
    function pick() {
      var inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
      document.body.appendChild(inp);
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0]; inp.remove(); if (!file) return;
        L.Images.fromFile(file, 3600).then(function (src) { return setImage(src); }).catch(function () { U.toast('Não consegui abrir essa imagem.', 'err'); });
      });
      inp.click();
    }
    // arrastar para reposicionar
    var drag = null;
    canvas.addEventListener('pointerdown', function (e) { if (!cv) return; drag = { x: e.clientX, y: e.clientY, fx: cv.fx, fy: cv.fy }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || !img) return;
      var iw = img.naturalWidth, ih = img.naturalHeight, sc = Math.max(cw / iw, chh / ih) * cv.z, dw = iw * sc - cw, dh = ih * sc - chh;
      if (dw > 0.5) cv.fx = Math.max(0, Math.min(1, drag.fx - (e.clientX - drag.x) / dw));
      if (dh > 0.5) cv.fy = Math.max(0, Math.min(1, drag.fy - (e.clientY - drag.y) / dh));
      paint(); persistSoon();
    });
    canvas.addEventListener('pointerup', function () { drag = null; });
    canvas.addEventListener('wheel', function (e) { if (!cv) return; e.preventDefault(); cv.z = Math.max(1, Math.min(3, cv.z - e.deltaY * 0.002)); zoom.value = cv.z; paint(); details(); persistSoon(); }, { passive: false });
    zoom.addEventListener('input', function () { if (!cv) return; cv.z = +zoom.value; paint(); details(); persistSoon(); });
    inPdf.addEventListener('change', function () { if (cv) { cv.inPdf = inPdf.checked; A.markDirty(); } });

    rm = U.btn('trash', 'Remover capa', function () { U.confirm('Remover a capa?', 'A imagem da capa será apagada deste livro.', 'Remover', true).then(function (ok) { if (!ok) return; cv = null; img = null; book.cover = null; A.markDirty(); paint(); details(); btns(); }); }, { cls: 'sm' });
    var left = h('div', { class: 'cvleft' }, stage, h('div', { class: 'cvctl' }, h('label', { class: 'fl' }, h('span', null, 'Zoom'), zoom)));
    var right = h('div', { class: 'cvright' }, info, h('div', { class: 'cvbtns' }, U.btn('upload', cv ? 'Trocar imagem…' : 'Escolher imagem…', pick, { cls: 'primary' }), rm),
      h('label', { class: 'chk' }, inPdf, h('span', null, 'Incluir a capa na primeira página do PDF')),
      h('p', { class: 'plain muted' }, 'A capa fica salva no Prelo, junto do livro. Arraste a imagem para reposicionar e use o zoom para enquadrar.'));
    f.appendChild(h('div', { class: 'cvwrap' }, left, right));
    if (cv && cv.orig) { setImage(cv.orig, cv); } else { paint(); details(); btns(); }
    return f;
  }

  /* ---------- verificação de impressão ---------- */
  Panels.checks = function (A, res) {
    var book = A.book, S = book.settings, fmt = L.formatById(book.formatId), out = [], pages = res.stats.pages;
    var ok = function (t, d) { out.push({ k: 'ok', t: t, d: d }); }, warn = function (t, d) { out.push({ k: 'warn', t: t, d: d }); };
    if (pages % 2 === 0) ok('Número de páginas par (' + pages + ')', 'Gráficas imprimem em folhas com frente e verso.'); else warn('Número de páginas ímpar (' + pages + ')', 'Acrescente uma página em branco no fim (Adicionar › Página em branco) ou ajuste o texto.');
    if (pages % 4 !== 0) ok('Total de ' + pages + ' páginas (não é múltiplo de 4)', 'Impressão digital sob demanda aceita; para offset a gráfica costuma pedir múltiplos de 8, 16 ou 32.');
    if (fmt.maxPages && pages > fmt.maxPages) warn('Passa do recomendado para o formato ' + fmt.short, 'Indicado até ~' + fmt.maxPages + ' páginas. Considere um formato maior.'); else ok('Dentro da faixa do formato ' + fmt.short);
    if (fmt.minPages && pages < fmt.minPages && pages > 8) warn('Poucas páginas para o formato ' + fmt.short, 'Costuma-se usar a partir de ~' + fmt.minPages + ' páginas; a lombada fica muito fina.');
    var m = S.margins; if (m.inner < 15) warn('Margem interna de ' + m.inner + ' mm', 'Perto da lombada o texto pode ficar difícil de ler; prefira 18 mm ou mais.'); else ok('Margem interna de ' + m.inner + ' mm (lombada)');
    if (Math.min(m.top, m.bottom, m.outer) < 10) warn('Margem externa/superior/inferior abaixo de 10 mm', 'Risco de corte na guilhotina.'); else ok('Margens de segurança respeitadas');
    var empties = book.parts.filter(function (p) { var K = L.KINDS[p.kind] || {}; return !K.auto && K.title !== false && !L.countWords(p.html || ''); });
    if (empties.length) warn(empties.length + (empties.length === 1 ? ' parte sem texto' : ' partes sem texto'), empties.slice(0, 4).map(function (p) { return p.title; }).join(', ')); else ok('Todas as partes têm texto');
    if (!book.meta.title || book.meta.title === 'Sem título') warn('Livro sem título definido', 'Preencha em Livro › Dados.'); else ok('Título definido');
    if (!(book.meta.author || A.profile.name)) warn('Sem nome de autor', 'Preencha seu perfil ou os dados do livro.'); else ok('Autor: ' + (book.meta.author || A.profile.name));
    var low = 0;
    res.pages.forEach(function (pg) { pg.items.forEach(function (it) { if (it.t === 'i') { var d = L.Typeset.imageSize(it.src); var dpi = d.w / (it.w / 72); if (dpi < 150) low++; } }); });
    if (low) warn(low + (low === 1 ? ' imagem com resolução baixa' : ' imagens com resolução baixa') + ' (< 150 dpi)', 'Use imagens maiores para impressão nítida.');
    if (res.stats.blank > Math.max(8, pages * 0.12)) warn('Muitas páginas em branco (' + res.stats.blank + ')', 'Em Layout, abra capítulos em “Nova página” para economizar páginas.');
    if (book.cover && book.cover.src) { var ce = Math.round(1 / (Math.max((fmt.w / 25.4) / book.cover.ow, (fmt.h / 25.4) / book.cover.oh) * book.cover.z)); if (ce < 150) warn('Capa com resolução baixa (' + ce + ' dpi)', 'Use uma imagem maior para impressão nítida.'); else ok('Capa na medida do livro (' + ce + ' dpi)'); }
    ok('Fontes incorporadas e PDF/A-1b', 'O PDF sai com perfil sRGB, metadados XMP e marcadores.');
    return out;
  };

  /* =====================================================
     Perfil
  ===================================================== */
  Panels.profile = function (A) {
    var p = Object.assign({}, A.profile);
    var body = h('div', null,
      h('div', { class: 'hint' }, U.icon('info', 18), h('span', null, 'O perfil fica só neste aparelho e preenche automaticamente os livros: folha de rosto, direitos autorais, cabeçalho, “Sobre o autor” e metadados.')),
      txt('Nome real', function () { return p.legalName; }, function (v) { p.legalName = v; }, { hint: 'Titular dos direitos autorais.' }),
      txt('Nome na obra (nome ou pseudônimo)', function () { return p.name; }, function (v) { p.name = v; }, { ph: 'Como aparece na capa' }),
      txt('Minibiografia', function () { return p.bio; }, function (v) { p.bio = v; }, { area: true, rows: 4, hint: 'Entra em “Sobre o autor” pela variável {{bio}}.' }),
      h('div', { class: 'row' }, txt('E-mail de contato', function () { return p.email; }, function (v) { p.email = v; }, { type: 'email' }), txt('Site ou rede social', function () { return p.site; }, function (v) { p.site = v; })),
      h('div', { class: 'row' }, txt('Editora / selo próprio', function () { return p.publisher; }, function (v) { p.publisher = v; }), txt('Cidade', function () { return p.city; }, function (v) { p.city = v; })),
      h('div', { class: 'h3' }, 'Metas de escrita'),
      h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } }, U.btn('target', 'Editar metas…', function () { Panels.goals(A); }), h('span', { class: 'plain muted' }, (function () { var s = L.Goals.summary(); return s.length ? s.map(function (x) { return U.fmtNum(x.base) + ' ' + L.Goals.label(x.metric, x.base); }).join(' · ') : 'Nenhuma meta ativa.'; })())),
      U.credits());
    U.modal({ title: 'Perfil do autor', body: body, actions: [{ label: 'Cancelar' }, { label: 'Salvar perfil', kind: 'primary', onclick: function () { if (!p.name) p.name = p.legalName; A.setProfile(p); } }] });
  };

  /* =====================================================
     Configurações do app
  ===================================================== */
  Panels.settings = function (A) {
    var st = A.settings;
    var body = h('div');
    function save() { A.setSettings(st); }
    function draw() {
      U.clear(body);
      body.appendChild(segBox('Tema', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro'], ['sepia', 'Sépia']], function () { return st.theme; }, function (v) { st.theme = v; save(); }));
      body.appendChild(chk('Entrar em tela cheia ao abrir um livro', function () { return st.autoFullscreen; }, function (v) { st.autoFullscreen = v; save(); }));
      body.appendChild(chk('Aspas, travessão (— ) e reticências tipográficos ao digitar', function () { return st.smartQuotes; }, function (v) { st.smartQuotes = v; save(); }));
      body.appendChild(chk('Corretor ortográfico do navegador', function () { return st.spellcheck; }, function (v) { st.spellcheck = v; save(); A.editor && A.editor.refresh(); }));
      body.appendChild(chk('Rolagem “máquina de escrever” (linha atual no meio da tela)', function () { return st.typewriter; }, function (v) { st.typewriter = v; save(); }));
      var z = h('input', { type: 'range', min: 0.8, max: 2.6, step: 0.05, value: st.zoom, oninput: function () { st.zoom = +z.value; save(); A.editor && A.editor.fitZoom(); } });
      body.appendChild(U.field('Tamanho do texto na tela de escrita', z, 'Não altera o livro impresso, só a visualização.'));
      body.appendChild(h('div', { class: 'h3' }, 'Fontes adicionadas'));
      var users = Object.keys(F.user);
      if (!users.length) body.appendChild(h('p', { class: 'plain muted' }, 'Nenhuma ainda. Baixe fontes (.ttf, .otf, .woff, .woff2) e adicione para usar no livro, no PDF e no DOCX.'));
      users.forEach(function (fam) {
        body.appendChild(h('div', { class: 'history-row' }, h('div', null, h('b', { style: { fontFamily: '"' + fam + '"' } }, fam), h('small', null, Object.keys(F.user[fam].styles).map(function (k) { return k.replace('400', 'normal ').replace('700', 'negrito ').replace('n', '').replace('i', 'itálico'); }).join(', '))),
          U.btn('trash', 'Remover', function () { A.removeFont(fam).then(draw); }, { iconOnly: true, cls: 'ghost' })));
      });
      body.appendChild(h('div', { style: { marginTop: '10px' } }, U.btn('upload', 'Adicionar fonte…', function () { A.addFonts(draw); })));
      body.appendChild(h('div', { class: 'h3' }, 'Dados'));
      body.appendChild(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, U.btn('folder', 'Importar livro (.prelo)', function () { A.importFile(); }), U.btn('globe', 'Instalar o Prelo', function () { A.install(); })));
      body.appendChild(h('p', { class: 'plain muted', style: { marginTop: '10px' } }, 'Seus livros ficam neste navegador, neste aparelho. Para mudar de aparelho ou fazer cópia de segurança, use Exportar › Backup do livro.'));
      body.appendChild(h('div', { class: 'h3' }, 'Autor'));
      body.appendChild(h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, U.btn('user', 'Perfil do autor…', function () { Panels.profile(A); }), U.btn('target', 'Metas de escrita…', function () { Panels.goals(A); })));
      body.appendChild(U.credits());
    }
    draw();
    U.modal({ title: 'Configurações', body: body, actions: [{ label: 'Pronto', kind: 'primary' }] });
  };

  /* =====================================================
     Exportação
  ===================================================== */
  Panels.exportDlg = function (A) {
    var book = A.book;
    var body = h('div'), info = h('div', { class: 'hint' }, U.icon('info', 18), h('span', null, 'Diagramando o livro para conferir…'));
    var opts = { embed: true };
    body.appendChild(info);
    var list = h('div', { class: 'exp' });
    function item(ic, title, desc, fn) { return h('button', { class: 'exp-item', type: 'button', onclick: fn }, U.icon(ic, 22), h('div', null, h('b', null, title), h('small', null, desc)), U.icon('download', 18)); }
    list.appendChild(item('doc', 'PDF/A-1b — pronto para a gráfica', 'Fontes incorporadas, margens espelhadas, sem numeração nas páginas de abertura. Conforme ISO 19005-1.', function () { A.exportPDF(); }));
    list.appendChild(item('doc', 'DOCX — Word formatado', 'Mesmo formato, seções, cabeçalhos e sumário. Fontes incorporadas para abrir igual em qualquer computador.', function () { A.exportDOCX(opts); }));
    list.appendChild(item('book', 'EPUB — livro digital', 'Para Kindle, Kobo e Apple Books (e-reader reflowable).', function () { A.exportEPUB(); }));
    list.appendChild(item('save', 'Backup do livro (.lauda)', 'Arquivo único com tudo — para guardar ou abrir em outro aparelho.', function () { A.exportBackup(); }));
    list.appendChild(item('pencil', 'Texto simples (Markdown)', 'Só o texto, com marcações básicas.', function () { A.exportMarkdown(); }));
    body.appendChild(list);
    body.appendChild(h('div', { style: { marginTop: '12px' } }, chk('Incorporar as fontes no DOCX (arquivo maior, mas abre idêntico)', function () { return opts.embed; }, function (v) { opts.embed = v; })));
    var dlg = U.modal({ title: 'Exportar', body: body, wide: true, actions: [{ label: 'Fechar' }] });
    A.layout().then(function (res) {
      var checks = Panels.checks(A, res), warns = checks.filter(function (c) { return c.k === 'warn'; });
      U.clear(info);
      info.appendChild(U.icon(warns.length ? 'warn' : 'check', 18));
      info.appendChild(h('span', null, res.stats.pages + ' páginas · ' + U.fmtNum(res.stats.words) + ' palavras. ' + (warns.length ? warns.length + ' ponto(s) para conferir antes de imprimir: ' + warns.slice(0, 2).map(function (w) { return w.t; }).join('; ') + '.' : 'Tudo certo para imprimir.')));
      if (warns.length) info.appendChild(h('button', { class: 'btn sm', type: 'button', onclick: function () { dlg.close(); A.openBookProps('impressao'); } }, 'Ver'));
    }).catch(function () { });
  };

  /* =====================================================
     Histórico de versões
  ===================================================== */
  Panels.history = function (A) {
    var body = h('div', null, h('p', { class: 'plain muted' }, 'Carregando…'));
    var dlg = U.modal({ title: 'Histórico de versões', body: body, actions: [{ label: 'Salvar versão agora', onclick: function () { A.saveSnapshot(true).then(function () { dlg.close(); Panels.history(A); }); return false; }, keep: true }, { label: 'Fechar', kind: 'primary' }] });
    L.Store.listSnaps(A.book.id).then(function (list) {
      U.clear(body);
      if (!list.length) { body.appendChild(h('p', { class: 'plain' }, 'Ainda não há versões salvas. O Prelo guarda uma automaticamente de tempos em tempos e antes de excluir partes.')); return; }
      body.appendChild(h('p', { class: 'plain muted' }, 'Restaurar volta o livro inteiro àquele momento. O estado atual é salvo antes, para você poder desfazer.'));
      list.forEach(function (s) {
        body.appendChild(h('div', { class: 'history-row' }, h('div', null, h('b', null, new Date(s.t).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })), h('small', null, U.fmtNum(s.words) + ' palavras' + (s.label ? ' · ' + s.label : ''))),
          U.btn('history', 'Restaurar', function () { dlg.close(); A.restoreSnapshot(s.id); }, { cls: 'sm' }), U.btn('trash', 'Apagar', function () { L.Store.deleteSnap(s.id).then(function () { dlg.close(); Panels.history(A); }); }, { iconOnly: true, cls: 'ghost sm' })));
      });
    });
  };

  /* =====================================================
     Localizar e substituir
  ===================================================== */
  Panels.find = function (A, replaceMode) {
    var book = A.book, ed = A.editor;
    var q = h('input', { type: 'text', placeholder: 'Localizar', class: 'field' }), r = h('input', { type: 'text', placeholder: 'Substituir por', class: 'field' });
    var cs = h('input', { type: 'checkbox' }), results = h('div', { style: { marginTop: '10px' } });
    var sel = ed && ed.getBody && window.getSelection().toString(); if (sel && sel.length < 60) q.value = sel;
    function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function rx() { return new RegExp(esc(q.value), 'g' + (cs.checked ? '' : 'i')); }
    function scan() {
      U.clear(results);
      if (!q.value) return [];
      var re = rx(), out = [];
      book.parts.forEach(function (p) {
        if ((L.KINDS[p.kind] || {}).auto) return;
        var text = L.plainText(p.html), m, i = 0;
        re.lastIndex = 0;
        while ((m = re.exec(text))) { out.push({ part: p, idx: i++, ctx: text.slice(Math.max(0, m.index - 24), m.index) + '⟦' + m[0] + '⟧' + text.slice(m.index + m[0].length, m.index + m[0].length + 30) }); if (m[0] === '') re.lastIndex++; }
      });
      results.appendChild(h('p', { class: 'plain' }, out.length ? out.length + (out.length === 1 ? ' ocorrência' : ' ocorrências') + ' no livro' : 'Nada encontrado.'));
      out.slice(0, 80).forEach(function (o) {
        var parts = o.ctx.split(/[⟦⟧]/);
        results.appendChild(h('button', { class: 'menu-item', type: 'button', style: { border: '1px solid var(--line)', marginBottom: '4px' }, onclick: function () { dlg.close(); ed.openPart(o.part.id); setTimeout(function () { selectNth(o.idx); }, 80); } },
          h('span', { class: 'mi-l' }, h('small', { class: 'muted', style: { display: 'block' } }, o.part.title), parts[0], h('mark', null, parts[1]), parts[2])));
      });
      return out;
    }
    function selectNth(n) {
      var body = ed.getBody(); if (!body) return;
      var re = rx(), w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), node, cnt = 0;
      var full = '', nodes = [];
      while ((node = w.nextNode())) { nodes.push({ n: node, s: full.length }); full += node.nodeValue; }
      var m, i = 0; re.lastIndex = 0;
      while ((m = re.exec(full))) {
        if (i++ === n) {
          var a = nodes.filter(function (x) { return x.s <= m.index; }).pop(), b = nodes.filter(function (x) { return x.s < m.index + m[0].length; }).pop();
          if (a && b) { var rg = document.createRange(); rg.setStart(a.n, m.index - a.s); rg.setEnd(b.n, m.index + m[0].length - b.s); var s = getSelection(); s.removeAllRanges(); s.addRange(rg); (a.n.parentElement || body).scrollIntoView({ block: 'center' }); }
          break;
        }
        if (m[0] === '') re.lastIndex++;
      }
    }
    function replaceAll() {
      if (!q.value) return;
      var re = rx(), total = 0, rep = r.value;
      A.saveSnapshot(false, 'Antes de substituir “' + q.value + '”');
      book.parts.forEach(function (p) {
        if ((L.KINDS[p.kind] || {}).auto) return;
        var doc = new DOMParser().parseFromString('<body>' + p.html + '</body>', 'text/html'), w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), n, changed = false;
        while ((n = w.nextNode())) { var v = n.nodeValue.replace(re, function () { total++; return rep; }); if (v !== n.nodeValue) { n.nodeValue = v; changed = true; } }
        if (changed) p.html = doc.body.innerHTML;
      });
      if (total) { A.markDirty(); A.invalidate(); ed.reloadBody(); ed.refreshParts(); U.toast(total + ' substituiç' + (total === 1 ? 'ão' : 'ões') + ' feita' + (total === 1 ? '' : 's') + '.', 'ok'); }
      scan();
    }
    q.addEventListener('input', scan); cs.addEventListener('change', scan);
    var dlg = U.modal({ title: replaceMode ? 'Localizar e substituir' : 'Localizar', wide: false, body: h('div', null, U.field('Localizar', q), U.field('Substituir por', r), h('label', { class: 'chk' }, cs, h('span', null, 'Diferenciar maiúsculas e minúsculas')), results),
      actions: [{ label: 'Fechar' }, { label: 'Substituir tudo', kind: 'primary', keep: true, onclick: function () { replaceAll(); return false; } }] });
    if (q.value) scan();
  };

  /* =====================================================
     Metas do autor
  ===================================================== */
  var GOAL_INFO = {
    words: { icon: 'pencil', title: 'Palavras', unit: 'palavras por sessão', hint: 'Quantas palavras você quer escrever cada vez que abrir o Prelo.' },
    chapters: { icon: 'doc', title: 'Capítulos', unit: 'capítulos por sessão', hint: 'Um capítulo conta quando passa de ' + L.Goals.CHAPTER_MIN_WORDS + ' palavras.' },
    books: { icon: 'book', title: 'Livros', unit: 'livros', hint: 'Conta quando você marca um livro como concluído (Livro › Dados).' },
  };
  function stepper(get, set, step, min) {
    var inp = h('input', { type: 'number', value: get(), min: min || 1, step: step || 1, inputmode: 'numeric', 'aria-label': 'Quantidade' });
    inp.addEventListener('input', function () { var v = parseInt(inp.value, 10); if (isFinite(v) && v >= 1) set(v); });
    return h('div', { class: 'sizebox gstep' },
      h('button', { type: 'button', 'aria-label': 'Diminuir', onclick: function () { var v = Math.max(min || 1, (parseInt(inp.value, 10) || 1) - (step || 1)); inp.value = v; set(v); } }, U.icon('minus', 16)), inp,
      h('button', { type: 'button', 'aria-label': 'Aumentar', onclick: function () { var v = (parseInt(inp.value, 10) || 0) + (step || 1); inp.value = v; set(v); } }, U.icon('plus', 16)));
  }
  // Formulário de metas (usado na recepção e no painel de metas). cfg é editado no lugar.
  Panels.goalForm = function (cfg) {
    var box = h('div', { class: 'goalform' });
    L.Goals.METRICS.forEach(function (m) {
      var gi = GOAL_INFO[m], c = cfg[m];
      var card = h('div', { class: 'gcard' + (c.on ? ' on' : '') });
      var tog = h('input', { type: 'checkbox', checked: c.on, 'aria-label': 'Ativar meta de ' + gi.title.toLowerCase(), onchange: function () { c.on = tog.checked; card.classList.toggle('on', c.on); } });
      var step = m === 'words' ? 50 : 1;
      var line = h('div', { class: 'gline' }, stepper(function () { return c.n; }, function (v) { c.n = v; }, step, 1),
        m === 'books'
          ? h('span', { class: 'gunit' }, 'livro(s)', (function () {
            var sel = h('select', { 'aria-label': 'Período', onchange: function () { c.period = sel.value; } }, L.Goals.PERIODS.map(function (pp) { return h('option', { value: pp[0], selected: pp[0] === c.period }, pp[1]); }));
            return sel;
          })())
          : h('span', { class: 'gunit' }, gi.unit));
      card.appendChild(h('label', { class: 'ghead' }, tog, U.icon(gi.icon, 20), h('b', null, gi.title)));
      card.appendChild(h('small', null, gi.hint));
      card.appendChild(line);
      box.appendChild(card);
    });
    var rs = h('input', { type: 'checkbox', checked: cfg.reschedule, onchange: function () { cfg.reschedule = rs.checked; } });
    box.appendChild(h('label', { class: 'chk gresched' }, rs, h('span', null, h('b', null, 'Reprogramar sem pressão. '), 'Se você não bater a meta de uma sessão, o Prelo distribui a diferença aos poucos nas próximas, sem passar de 50% a mais por sessão.')));
    return box;
  };

  function meter(p, compact) {
    var gi = GOAL_INFO[p.metric];
    return h('div', { class: 'meter' + (p.done ? ' done' : '') },
      h('div', { class: 'mtop' }, U.icon(gi.icon, 16), h('b', null, U.fmtNum(p.got)), h('span', null, ' / ' + U.fmtNum(p.target) + ' ' + L.Goals.label(p.metric, p.target)), p.done ? U.icon('check', 16) : null),
      h('i', null, h('s', { style: { width: Math.round(p.pct * 100) + '%' } })),
      !compact && p.carry > 0 ? h('small', null, 'Inclui ' + U.fmtNum(p.carry) + ' que sobraram de sessões anteriores. Sem pressão: o que não der, a gente redistribui.') : null,
      !compact && p.metric === 'books' && p.base ? h('small', null, 'Meta: ' + p.base + ' ' + L.Goals.label('books', p.base) + ' ' + L.Goals.periodName(L.Goals.cfg().books.period) + '.') : null);
  }
  Panels.meter = meter;

  Panels.goals = function (A, onSave) {
    var G = L.Goals, cfg = JSON.parse(JSON.stringify(G.cfg()));
    var body = h('div', { class: 'goalpanel' });
    var prog = G.summary();
    body.appendChild(h('h3', { class: 'h3', style: { marginTop: 0 } }, 'Esta sessão'));
    body.appendChild(h('p', { class: 'plain muted', style: { marginTop: 0 } }, 'Uma sessão começa toda vez que você abre o Prelo e escreve.'));
    if (prog.length) prog.forEach(function (p) { body.appendChild(meter(p)); });
    else body.appendChild(h('p', { class: 'plain' }, 'Nenhuma meta ativa. Escolha abaixo o que quer acompanhar.'));
    body.appendChild(h('h3', { class: 'h3' }, 'Suas metas'));
    body.appendChild(Panels.goalForm(cfg));
    var hist = G.history(10);
    body.appendChild(h('h3', { class: 'h3' }, 'Sessões anteriores' + (G.streak() > 1 ? ' · ' + G.streak() + ' seguidas batendo a meta' : '')));
    if (!hist.length) body.appendChild(h('p', { class: 'plain muted' }, 'Quando você escrever em outras sessões, o histórico aparece aqui.'));
    hist.forEach(function (s) {
      var met = G.sessionMet(s), parts = [];
      if (s.words) parts.push(U.fmtNum(s.words) + (s.tg && s.tg.words ? ' / ' + U.fmtNum(s.tg.words) : '') + ' palavras');
      if (s.chapters || (s.tg && s.tg.chapters)) parts.push(s.chapters + (s.tg && s.tg.chapters ? ' / ' + s.tg.chapters : '') + ' cap.');
      if (s.books) parts.push(s.books + ' livro(s)');
      body.appendChild(h('div', { class: 'history-row' }, h('div', null, h('b', null, new Date(s.start).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }) + ', ' + new Date(s.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })), h('small', null, parts.join(' · ') || 'Sem registros')), met ? U.icon('check', 20) : h('span', { class: 'muted' }, '—')));
    });
    U.modal({ title: 'Metas de escrita', body: body, actions: [{ label: 'Cancelar' }, { label: 'Salvar metas', kind: 'primary', onclick: function () { G.setCfg(cfg); U.toast('Metas salvas.', 'ok'); if (onSave) onSave(); if (A.editor && A.editor.updateStatus) A.editor.updateStatus(); } }] });
  };

  /* =====================================================
     Tela de recepção (primeira abertura)
  ===================================================== */
  Panels.welcome = function (A, done) {
    var BR = L.BRAND, G = L.Goals;
    var p = Object.assign({}, A.profile), cfg = JSON.parse(JSON.stringify(G.cfg()));
    var step = 0, N = 4, same = !p.legalName || p.legalName === p.name;
    var over = h('div', { class: 'welcome', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Boas-vindas ao ' + BR.name });
    var card = h('div', { class: 'wcard' });
    var art = h('div', { class: 'wart', 'aria-hidden': 'true', html: BR.markSvg(150) + '<div class="wword">' + BR.wordSvg(54) + '</div><p>' + BR.tagline + '</p>' });
    var pane = h('div', { class: 'wpane' });
    card.appendChild(art); card.appendChild(pane); over.appendChild(card);
    document.body.appendChild(over);
    document.body.classList.add('welcoming');
    requestAnimationFrame(function () { over.classList.add('in'); });

    function dots() { var d = h('div', { class: 'wdots', 'aria-label': 'Passo ' + (step + 1) + ' de ' + N }); for (var i = 0; i < N; i++) d.appendChild(h('i', { class: i === step ? 'on' : (i < step ? 'past' : '') })); return d; }
    function nav(backLbl, nextLbl, onNext, extra) {
      return h('div', { class: 'wnav' }, step > 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: function () { step--; draw(); } }, backLbl || 'Voltar') : h('span'), extra || null,
        h('button', { class: 'btn primary', type: 'button', id: 'wnext', onclick: onNext }, nextLbl));
    }
    function finish() {
      p.onboarded = true; if (!p.name) p.name = p.legalName;
      A.profile = p; L.Store.setProfile(p); G.setCfg(cfg); G.flush();
      document.body.classList.remove('welcoming'); over.classList.remove('in');
      setTimeout(function () { over.remove(); }, 350);
      if (done) done();
    }
    function draw() {
      U.clear(pane); pane.appendChild(dots());
      var c = h('div', { class: 'wstep' }); pane.appendChild(c);
      if (step === 0) {
        c.appendChild(h('h1', null, 'Bem-vindo ao ', h('em', null, BR.name), '.'));
        c.appendChild(h('p', { class: 'wlead' }, BR.pitch));
        c.appendChild(h('ul', { class: 'wlist' },
          h('li', null, U.icon('focus', 22), h('div', null, h('b', null, 'Só você e o texto'), h('span', null, 'Tela cheia, foco e nenhuma barra no caminho enquanto você escreve.'))),
          h('li', null, U.icon('book', 22), h('div', null, h('b', null, 'Diagramação de editora'), h('span', null, 'Margens espelhadas, tipografia fina e PDF/A pronto para a gráfica. Também exporta DOCX.'))),
          h('li', null, U.icon('target', 22), h('div', null, h('b', null, 'Metas sem pressão'), h('span', null, 'Você define o ritmo. Se não bater, o Prelo reprograma com gentileza.'))),
          h('li', null, U.icon('lock', 22), h('div', null, h('b', null, 'Tudo no seu aparelho'), h('span', null, 'Funciona offline. Seus livros não saem daqui.')))));
        c.appendChild(nav(null, 'Começar', function () { step++; draw(); }));
      } else if (step === 1) {
        c.appendChild(h('h2', null, 'Quem escreve'));
        c.appendChild(h('p', { class: 'wlead' }, 'Esses nomes preenchem sozinhos a folha de rosto, os créditos, o direito autoral e o cabeçalho dos seus livros.'));
        var real = h('input', { type: 'text', class: 'field', value: p.legalName || '', placeholder: 'Seu nome completo', autocomplete: 'name' });
        var pen = h('input', { type: 'text', class: 'field', value: same ? '' : (p.name || ''), placeholder: 'Como aparece na capa', autocomplete: 'off' });
        var sameChk = h('input', { type: 'checkbox', checked: same, onchange: function () { same = sameChk.checked; penFl.style.display = same ? 'none' : ''; } });
        var penFl = U.field('Nome na obra (nome ou pseudônimo)', pen, 'É o nome que o leitor vê na capa.');
        penFl.style.display = same ? 'none' : '';
        c.appendChild(U.field('Seu nome real', real, 'Titular dos direitos autorais.'));
        c.appendChild(h('label', { class: 'chk' }, sameChk, h('span', null, 'Assino as obras com meu nome real')));
        c.appendChild(penFl);
        var err = h('p', { class: 'werr', role: 'alert' });
        c.appendChild(err);
        c.appendChild(nav(null, 'Continuar', function () {
          var r = real.value.trim(), pn = same ? r : pen.value.trim();
          if (!r && !pn) { err.textContent = 'Informe pelo menos um nome para continuar.'; (r ? pen : real).focus(); return; }
          p.legalName = r || pn; p.name = pn || r; step++; draw();
        }));
        setTimeout(function () { real.focus(); }, 80);
      } else if (step === 2) {
        c.appendChild(h('h2', null, 'Suas metas'));
        c.appendChild(h('p', { class: 'wlead' }, 'Cada vez que você abre o Prelo começa uma sessão. Escolha o que quer alcançar nela — pode usar uma, duas ou as três metas.'));
        c.appendChild(Panels.goalForm(cfg));
        c.appendChild(nav(null, 'Salvar metas', function () { if (!G.METRICS.some(function (m) { return cfg[m].on; })) { cfg.words.on = false; } step++; draw(); },
          h('button', { class: 'btn ghost', type: 'button', onclick: function () { G.METRICS.forEach(function (m) { cfg[m].on = false; }); step++; draw(); } }, 'Decidir depois')));
      } else {
        c.appendChild(h('h2', null, 'Tudo pronto, ', h('em', null, (p.name || '').split(/\s+/)[0] || 'autor'), '.'));
        var on = G.METRICS.filter(function (m) { return cfg[m].on; });
        c.appendChild(h('p', { class: 'wlead' }, on.length ? 'Sua meta: ' + on.map(function (m) { return cfg[m].n + ' ' + G.label(m, cfg[m].n) + (m === 'books' && cfg.books.period !== 'session' ? ' ' + G.periodName(cfg.books.period) : ''); }).join(' · ') + '. Você pode mudar quando quiser em Configurações ou no Perfil.' : 'Sem metas por enquanto. Você pode criar quando quiser em Configurações ou no Perfil.'));
        c.appendChild(h('ul', { class: 'wlist tips' },
          h('li', null, U.icon('fs', 22), h('div', null, h('b', null, 'Tela cheia'), h('span', null, 'O Prelo abre em tela cheia no primeiro toque. F11 liga e desliga.'))),
          h('li', null, U.icon('image', 22), h('div', null, h('b', null, 'Imagens com Ctrl+V'), h('span', null, 'Cole uma imagem no texto para usar como separador de capítulo ou parte.'))),
          h('li', null, U.icon('save', 22), h('div', null, h('b', null, 'Salvamento automático'), h('span', null, 'Faça um backup (.prelo) de vez em quando em Exportar.')))));
        c.appendChild(nav(null, 'Escolher o formato do meu livro', function () { finish(); }));
      }
      var first = U.$('input[type=text]', pane); if (step === 2) { var nx = U.$('#wnext', pane); nx && nx.focus(); }
    }
    draw();
    return over;
  };

  Panels.shortcuts = function () {
    var rows = [['Negrito / Itálico / Sublinhado', 'Ctrl+B / I / U'], ['Desfazer / Refazer', 'Ctrl+Z / Ctrl+Y'], ['Quebra de página', 'Ctrl+Enter'], ['Estilo Texto / Subtítulo / Subtítulo menor', 'Ctrl+Alt+1 / 2 / 3'], ['Modo foco', 'Ctrl+Shift+F'], ['Localizar / Substituir', 'Ctrl+F / Ctrl+H'], ['Salvar agora (já salva sozinho)', 'Ctrl+S'], ['Exportar', 'Ctrl+P'], ['Tela cheia', 'F11'], ['Travessão de diálogo', 'digite “- ” no início da linha'], ['Travessão / reticências', '-- e ...']];
    U.modal({ title: 'Atalhos do teclado', body: h('dl', { class: 'kv' }, rows.map(function (r) { return [h('dt', null, r[0]), h('dd', null, h('kbd', null, r[1]))]; })), actions: [{ label: 'Fechar', kind: 'primary' }] });
  };
})(Lauda);
