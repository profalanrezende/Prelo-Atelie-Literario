/* Lauda — biblioteca: livros recentes e estante de formatos */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = L.UI, h = U.h;
  var Launcher = (L.Launcher = {});

  function greeting() {
    var hr = new Date().getHours();
    return hr < 5 ? 'Boa madrugada' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  }

  function coverEl(fmt, title, author, height, art) {
    var w = Math.round(height * fmt.w / fmt.h);
    if (art) return h('div', { class: 'cover art', style: { width: w + 'px', height: height + 'px', backgroundImage: 'url(' + art + ')' }, role: 'img', 'aria-label': 'Capa de ' + (title || 'livro') });
    var el = h('div', { class: 'cover', style: { width: w + 'px', height: height + 'px', background: 'linear-gradient(160deg,' + fmt.cloth + ',' + fmt.color + ' 60%)' } },
      h('div', { class: 'ct' }, title || 'Sem título'), author ? h('div', { class: 'ca' }, author) : null);
    return el;
  }
  Launcher.coverEl = coverEl;

  Launcher.render = function (root, ctx) {
    U.clear(root);
    var profile = ctx.profile, books = ctx.books;
    var home = h('div', { class: 'home' });

    // topo
    var fsBtn = U.btn(document.fullscreenElement ? 'fsx' : 'fs', 'Tela cheia', function () { ctx.toggleFullscreen(); Launcher.render(root, ctx); }, { iconOnly: true, cls: 'ghost', title: 'Tela cheia (F11)' });
    var top = h('div', { class: 'home-top' },
      h('div', { class: 'brand' }, h('span', { class: 'bmark', html: L.BRAND.markSvg(34) }), h('span', { class: 'bword', html: L.BRAND.wordSvg(26), title: L.BRAND.name + ' — ' + L.BRAND.sub })),
      fsBtn,
      U.btn('sliders', 'Configurações', function () { ctx.openSettings(); }, { iconOnly: true, cls: 'ghost', title: 'Configurações' }),
      h('button', { class: 'chip-user', type: 'button', onclick: function () { ctx.openProfile(); }, title: 'Seu perfil de autor' },
        h('span', { class: 'av' }, (profile.name || '?').trim().charAt(0).toUpperCase()),
        h('span', { class: 'nm' }, profile.name || 'Criar perfil')));
    home.appendChild(top);

    var wrap = h('div', { class: 'home-wrap' });
    var first = (profile.legalName || profile.name || '').trim().split(/\s+/)[0];
    wrap.appendChild(h('h1', { class: 'hello' }, first ? [greeting() + ', ', h('em', null, first.replace(/\.$/, '')), '.'] : 'Bem-vindo ao ' + L.BRAND.name + '.'));
    wrap.appendChild(h('p', { class: 'sub' }, books.length ? 'Continue de onde parou ou abra um livro novo no formato que a gráfica imprime.' : 'Escolha o formato do seu livro e comece a escrever. Margens, numeração e capítulos já vêm no padrão editorial.'));

    // metas da sessão
    var goals = L.Goals.summary();
    if (goals.length) {
      var gb = h('button', { class: 'goalstrip', type: 'button', onclick: function () { ctx.openGoals(); }, 'aria-label': 'Metas desta sessão. Abrir metas.' }, h('span', { class: 'gs-t' }, U.icon('target', 18), h('b', null, 'Metas desta sessão')));
      goals.forEach(function (p) { gb.appendChild(L.Panels.meter(p, true)); });
      var st = L.Goals.streak(); if (st > 1) gb.appendChild(h('span', { class: 'gs-streak' }, st + ' sessões seguidas'));
      wrap.appendChild(gb);
    }

    // recentes
    if (books.length) {
      wrap.appendChild(h('div', { class: 'sec-title' }, h('h2', null, 'Continue escrevendo'), h('span', null, books.length + (books.length === 1 ? ' livro' : ' livros') + ' neste aparelho')));
      var rec = h('div', { class: 'recent' });
      books.forEach(function (b) {
        var fmt = L.formatById(b.formatId);
        var words = L.bookWords(b);
        var del = h('button', { class: 'del', type: 'button', title: 'Excluir livro', 'aria-label': 'Excluir ' + b.meta.title, onclick: function (e) { e.stopPropagation(); ctx.deleteBook(b); } }, U.icon('trash', 18));
        var cv = coverEl(fmt, b.meta.title, b.meta.author, 200, b.cover && b.cover.src);
        var card = h('div', { class: 'rbook', role: 'button', tabindex: '0', onclick: function () { ctx.openBook(b.id); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.openBook(b.id); } } },
          h('div', { class: 'rcover' }, cv, del),
          h('div', { class: 'meta' }, h('b', null, b.meta.title || 'Sem título'), h('span', null, fmt.short + ' · ' + U.fmtNum(words) + ' palavras'), h('br'), h('span', null, 'Editado ' + U.fmtDate(b.updated))));
        rec.appendChild(card);
      });
      wrap.appendChild(rec);
    }

    // estante
    wrap.appendChild(h('div', { class: 'sec-title' }, h('h2', null, 'Comece um livro novo'), h('span', null, 'Formatos em escala real')));
    var note = h('div', { class: 'shelf-note' }, 'Escolha o formato. Os cinco são os tamanhos mais usados em impressão sob demanda, mostrados na mesma escala.');
    var shelf = h('div', { class: 'shelf' });
    L.FORMATS.forEach(function (f) {
      var b = h('button', { class: 'sbook', type: 'button', style: { '--w': f.w, '--h': f.h, '--c': f.color, '--c2': f.cloth }, 'aria-label': f.name + ' ' + f.short + '. ' + f.use,
        onclick: function () { ctx.newBook(f.id); },
        onmouseenter: function () { note.textContent = f.short + ' — ' + f.use; }, onfocus: function () { note.textContent = f.short + ' — ' + f.use; } },
        h('div', { class: 'cover' }), h('div', { class: 'rib' }),
        h('div', { class: 'fname' }, f.name), h('div', { class: 'fdim' }, h('b', null, f.short), f.id === 'a4' ? 'Didático, técnico, acadêmico' : f.id === 'quadrado' ? 'Ilustrado e infantil' : f.id === 'bolso' ? 'Bolso · até ~220 págs.' : f.id === 'f138' ? 'Ficção · 120+ págs.' : 'Até 1.000 págs.'));
      shelf.appendChild(b);
    });
    wrap.appendChild(shelf);
    wrap.appendChild(h('div', { class: 'shelf-board' }));
    wrap.appendChild(note);
    wrap.appendChild(h('div', { class: 'home-actions' },
      U.btn('folder', 'Abrir livro de um arquivo (.prelo)', function () { ctx.importFile(); }),
      U.btn('globe', 'Instalar no aparelho', function () { ctx.install(); }, {})));
    home.appendChild(wrap);
    home.appendChild(h('div', { class: 'home-foot' }, h('div', { class: 'foot-brand' }, h('span', { html: L.BRAND.markSvg(22) }), h('span', null, L.BRAND.name + ' · ' + L.BRAND.sub)), U.credits()));
    root.appendChild(home);
  };

  /* ---------- diálogo de novo livro ---------- */
  Launcher.newBookDialog = function (formatId, profile, onCreate) {
    var fmt = L.formatById(formatId), model = L.MODELS[0];
    var title = h('input', { type: 'text', class: 'field', placeholder: 'Ex.: A Casa dos Ventos', maxlength: 120 });
    var prev = h('div', { class: 'nb-prev' });
    var grid = h('div', { class: 'models' });
    var info = h('small', null);
    var fmtSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Formato' });

    function setModel(m) { model = m; if (m.lockFormat) fmt = L.formatById(m.lockFormat); draw(); }
    function draw() {
      U.clear(prev);
      var cv = h('div', { class: 'cover', style: { '--w': fmt.w, '--h': fmt.h, '--c': fmt.color, '--c2': fmt.cloth } }, h('div', { class: 'ct' }, title.value || 'Seu título'), h('div', { class: 'ca' }, profile.name || 'Seu nome'));
      prev.appendChild(cv);
      prev.appendChild(h('small', null, fmt.name + ' · ' + fmt.short));
      U.clear(fmtSeg);
      L.FORMATS.forEach(function (f) { fmtSeg.appendChild(h('button', { type: 'button', class: f.id === fmt.id ? 'on' : '', disabled: !!model.lockFormat, onclick: function () { fmt = f; draw(); } }, f.short.replace(' cm', ''))); });
      U.clear(grid);
      L.MODELS.forEach(function (m) {
        var rec = m.formats.indexOf(fmt.id) >= 0 && m.id !== 'branco';
        grid.appendChild(h('button', { type: 'button', class: 'model' + (m.id === model.id ? ' on' : ''), onclick: function () { setModel(m); } }, rec ? h('i', { class: 'rec' }, 'indicado') : null, h('b', null, m.name), h('span', null, m.desc)));
      });
      info.textContent = model.lockFormat ? 'Este modelo usa sempre o A4, como pedem as normas acadêmicas.' : fmt.use;
    }
    title.addEventListener('input', function () { var ct = U.$('.ct', prev); if (ct) ct.textContent = title.value || 'Seu título'; });
    // sugere o primeiro modelo indicado
    var rec0 = L.MODELS.find(function (m) { return m.formats[0] === fmt.id && m.id !== 'branco'; });
    if (rec0) model = rec0;
    var body = h('div', { class: 'nb' }, prev, h('div', null,
      h('label', { class: 'fl' }, h('span', null, 'Título do livro'), title, h('small', null, 'Pode mudar depois, em Livro › Dados.')),
      h('div', { class: 'fl' }, h('span', null, 'Formato'), fmtSeg, info),
      h('div', { class: 'fl' }, h('span', null, 'Modelo'), grid)));
    draw();
    var m = U.modal({ title: 'Novo livro', body: body, wide: true, actions: [
      { label: 'Cancelar' },
      { label: 'Criar livro', kind: 'primary', onclick: function () { onCreate(fmt.id, model.id, title.value.trim()); } }] });
    title.addEventListener('keydown', function (e) { if (e.key === 'Enter') { onCreate(fmt.id, model.id, title.value.trim()); m.close(); } });
  };
})(Lauda);
