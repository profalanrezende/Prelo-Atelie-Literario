/* Lauda — aplicação: roteamento, persistência, exportação */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var U = L.UI, h = U.h, T = L.Typeset, F = L.Fonts, Store = L.Store;
  var root = null;
  var A = (L.App = {
    book: null, profile: null, settings: null, editor: null, dirty: false, lastPart: null,
    books: [], _layout: null, _layoutKey: 0, _fsAsked: false,
  });
  L.base = '';

  /* ---------- tema ---------- */
  function applyTheme() {
    var t = A.settings.theme, el = document.documentElement;
    if (t === 'auto') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    el.setAttribute('data-theme', t);
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#16181c' : t === 'sepia' ? '#e7dcc4' : '#e6e9ee');
  }
  A.setSettings = function (s) { A.settings = s; Store.setSettings(s); applyTheme(); };
  A.setProfile = function (p) {
    A.profile = p; Store.setProfile(p);
    U.toast('Perfil salvo.', 'ok');
    if (!A.book) A.showLauncher();
    else { A.invalidate(); if (A.editor) A.editor.applyStyle(); }
  };

  /* ---------- tela cheia ---------- */
  A.toggleFullscreen = function () {
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
    var el = d.documentElement, fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) { try { var r = fn.call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(function () { }); } catch (e) { /* ignora */ } }
  };
  function autoFullscreen() {
    if (A._fsAsked || !A.settings.autoFullscreen) return;
    var d = document;
    if (d.fullscreenElement || !d.documentElement.requestFullscreen) { A._fsAsked = true; return; }
    A._fsAsked = true;
    A.toggleFullscreen();
  }
  function armAutoFullscreen() {
    // navegadores só permitem tela cheia após um gesto do usuário
    var go = function () { document.removeEventListener('pointerdown', go, true); document.removeEventListener('keydown', go, true); autoFullscreen(); };
    document.addEventListener('pointerdown', go, true);
    document.addEventListener('keydown', go, true);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'F11') { e.preventDefault(); A.toggleFullscreen(); } });
  document.addEventListener('fullscreenchange', function () { if (!A.book && root) A.showLauncher(true); });

  /* ---------- diagramação com cache ---------- */
  A.invalidate = function () { A._layout = null; A._layoutKey++; A._estimate = null; };
  A.layout = function () {
    if (A._layout) return A._layout;
    var key = A._layoutKey, book = A.book;
    var p = T.prepare(book).then(function () {
      return new Promise(function (res) { setTimeout(res, 0); });
    }).then(function () {
      var r = T.layout(book, A.profile);
      return r;
    });
    A._layout = p;
    p.then(function (r) { if (key === A._layoutKey) A._estimate = r.stats.pages; }, function () { if (A._layout === p) A._layout = null; });
    return p;
  };
  A.estimatePages = function () {
    if (A._estimate) return A._estimate;
    var w = L.bookWords(A.book), S = A.book.settings, f = L.formatById(A.book.formatId);
    var tw = f.w - S.margins.inner - S.margins.outer, th = f.h - S.margins.top - S.margins.bottom;
    var cpl = tw / 25.4 * 72 / (S.size * 0.46), lines = th / 25.4 * 72 / (S.size * S.lh);
    var est = Math.max(1, Math.round(w * 6.2 / (cpl * lines) * 1.05)) + 8;
    return '~' + est;
  };
  // Metas: contabiliza palavras novas e capítulos concluídos na sessão
  A.trackProgress = function (total, part, pw) {
    var G = L.Goals;
    if (A._wc == null) A._wc = total;
    var d = total - A._wc; A._wc = total;
    if (d > 0) G.addWords(d);
    if (part && part.kind === 'chapter' && pw != null) {
      var prev = A._pw[part.id]; A._pw[part.id] = pw;
      if (prev != null) {
        if (prev < G.CHAPTER_MIN_WORDS && pw >= G.CHAPTER_MIN_WORDS) { if (G.addChapter(part.id)) U.toast('Capítulo concluído! Mais um para a sua meta.', 'ok'); }
        else if (prev >= G.CHAPTER_MIN_WORDS && pw < G.CHAPTER_MIN_WORDS) G.removeChapter(part.id);
      }
    }
    return G.summary();
  };
  A.todayWords = function (total) {
    var k = new Date().toISOString().slice(0, 10), b = A.book, e = b.log[k];
    if (!e) e = b.log[k] = { s: total, n: total };
    e.n = total;
    return Math.max(0, total - e.s);
  };

  /* ---------- persistência ---------- */
  var saveTimer = null, saving = null;
  A.markDirty = function () {
    A.dirty = true;
    var s = document.getElementById('savedst');
    if (s) { s.className = 'saved dirty'; s.lastChild.nodeValue = 'Salvando…'; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { A.saveNow(); }, 700);
  };
  A.saveNow = function (toast) {
    clearTimeout(saveTimer);
    if (!A.book) return Promise.resolve();
    if (A.editor && A.editor.flush) A.editor.flush();
    var b = A.book;
    saving = Store.saveBook(b).then(function () {
      A.dirty = false;
      var s = document.getElementById('savedst');
      if (s) { s.className = 'saved'; U.clear(s); s.appendChild(U.icon('check', 14)); s.appendChild(document.createTextNode('Salvo neste aparelho')); }
      if (toast) U.toast('Livro salvo.', 'ok');
    }, function (e) { U.toast('Não foi possível salvar: ' + (e && e.message || e), 'err', 6000); });
    return saving;
  };
  window.addEventListener('beforeunload', function (e) { if (A.dirty && A.book) { try { A.saveNow(); } catch (x) { /* ignora */ } } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (A.dirty) A.saveNow(); L.Goals.flush(); } else L.Goals.touch(); });
  window.addEventListener('pagehide', function () { if (A.dirty) A.saveNow(); L.Goals.flush(); });

  var lastSnap = 0;
  A.saveSnapshot = function (manual, label) {
    if (!A.book) return Promise.resolve();
    if (A.editor && A.editor.flush) A.editor.flush();
    return Store.saveSnap(A.book, manual === true ? (label || 'Versão manual') : label || '').then(function () {
      lastSnap = Date.now();
      if (manual === true) U.toast('Versão salva no histórico.', 'ok');
    });
  };
  A.restoreSnapshot = function (id) {
    Store.getSnap(id).then(function (s) {
      if (!s) return;
      return A.saveSnapshot(false, 'Antes de restaurar').then(function () {
        var b = JSON.parse(JSON.stringify(s.data)); b.id = A.book.id;
        A.closeEditor(true);
        return Store.saveBook(b).then(function () { return A.openBook(b.id); });
      }).then(function () { U.toast('Versão restaurada.', 'ok'); });
    });
  };
  setInterval(function () {
    if (A.book && A.dirty === false && Date.now() - lastSnap > (A.settings.snapEvery || 20) * 60000) A.saveSnapshot(false);
    else if (A.book && Date.now() - lastSnap > (A.settings.snapEvery || 20) * 60000) A.saveSnapshot(false);
  }, 60000);

  /* ---------- fontes do usuário ---------- */
  function saveUserFont(info) {
    return Store.saveFont({ id: info.family + '|' + info.key, family: info.family, key: info.key, sub: info.sub, bytes: info.bytes });
  }
  A.addFonts = function (done) {
    var inp = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2,font/*', multiple: true, style: { display: 'none' } });
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var files = Array.prototype.slice.call(inp.files || []);
      inp.remove();
      var fams = {}, warns = [];
      files.reduce(function (p, f) {
        return p.then(function () { return f.arrayBuffer(); }).then(function (buf) {
          var info = F.inspect(buf);
          if (info.cff) warns.push(f.name);
          F.registerUser(info); fams[info.family] = 1;
          return saveUserFont(info);
        }).catch(function () { warns.push(f.name + ' (inválida)'); });
      }, Promise.resolve()).then(function () {
        var names = Object.keys(fams);
        if (names.length) U.toast(names.length === 1 ? 'Fonte “' + names[0] + '” adicionada.' : names.length + ' fontes adicionadas.', 'ok');
        if (warns.length) U.toast('Atenção: ' + warns.join(', ') + ' — fontes OpenType-CFF (.otf) ou inválidas podem não gerar PDF/A; prefira .ttf.', 'err', 7000);
        return F.ensureAll(names);
      }).then(function () { if (done) done(names0(fams)); if (A.editor && A.editor.refresh) A.editor.refresh(); });
    });
    inp.click();
  };
  function names0(f) { return Object.keys(f); }
  A.removeFont = function (fam) {
    F.removeUser(fam);
    return Store.listFonts().then(function (l) { return Promise.all(l.filter(function (r) { return r.family === fam; }).map(function (r) { return Store.deleteFont(r.id); })); });
  };

  /* ---------- exportações ---------- */
  function baseName() { return U.slug(A.book.meta.title); }
  function busy(msg) {
    var box = h('div', { class: 'busy' }, h('div', { class: 'spin' }), h('p', { class: 'plain' }, msg));
    var m = U.modal({ title: 'Aguarde', body: box, noFocus: true });
    return m;
  }
  function wrapExport(msg, fn) {
    if (A.editor && A.editor.flush) A.editor.flush();
    var m = busy(msg);
    return new Promise(function (res) { setTimeout(res, 60); }).then(fn).then(function () { m.close(); }, function (e) {
      m.close(); console.error(e); U.toast('Erro na exportação: ' + (e && e.message || e), 'err', 7000);
    });
  }
  A.exportPDF = function () {
    return wrapExport('Gerando o PDF/A…', function () {
      return T.prepare(A.book).then(function () { return A.layout(); }).then(function (res) {
        return L.PDF.build(res, A.book, A.profile).then(function (out) {
          U.download(baseName() + '.pdf', new Blob([out.bytes], { type: 'application/pdf' }));
          U.toast('PDF/A exportado (' + res.stats.pages + ' páginas).' + (out.warnings && out.warnings.length ? ' Avisos: ' + out.warnings.slice(0, 2).join('; ') : ''), out.warnings && out.warnings.length ? 'err' : 'ok', out.warnings && out.warnings.length ? 7000 : 3200);
        });
      });
    });
  };
  A.exportDOCX = function (opts) {
    return wrapExport('Gerando o DOCX…', function () {
      return T.prepare(A.book).then(function () { return A.layout(); }).then(function (res) {
        return L.DOCX.build(A.book, A.profile, res, opts || {}).then(function (bytes) {
          U.download(baseName() + '.docx', new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
          U.toast('DOCX exportado.', 'ok');
        });
      });
    });
  };
  A.exportEPUB = function () {
    return wrapExport('Gerando o EPUB…', function () {
      return L.EPUB.build(A.book, A.profile).then(function (bytes) {
        U.download(baseName() + '.epub', new Blob([bytes], { type: 'application/epub+zip' }));
        U.toast('EPUB exportado.', 'ok');
      });
    });
  };
  A.exportMarkdown = function () {
    if (A.editor && A.editor.flush) A.editor.flush();
    U.download(baseName() + '.md', new Blob([L.EPUB.markdown(A.book, A.profile)], { type: 'text/markdown;charset=utf-8' }));
  };
  A.exportBackup = function (book) {
    book = book || A.book;
    if (A.editor && A.editor.flush) A.editor.flush();
    var data = { prelo: 1, lauda: 1, exported: Date.now(), book: book };
    U.download(U.slug(book.meta.title) + '.' + L.BRAND.ext, new Blob([JSON.stringify(data)], { type: 'application/json' }));
    U.toast('Backup salvo no seu aparelho.', 'ok');
  };
  A.importFile = function () {
    var inp = h('input', { type: 'file', accept: '.prelo,.lauda,.json,application/json', style: { display: 'none' } });
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      f.text().then(function (t) {
        var d = JSON.parse(t), b = d.book || d;
        if (!b || !b.parts || !b.settings) throw new Error('Arquivo não reconhecido.');
        var exists = A.books.some(function (x) { return x.id === b.id; });
        if (exists) b.id = L.uid();
        b.meta = b.meta || {}; b.log = b.log || {}; b.goal = b.goal || { words: 0, daily: 500 };
        return Store.saveBook(b).then(function () { U.toast('“' + (b.meta.title || 'Livro') + '” importado.', 'ok'); return A.openBook(b.id); });
      }).catch(function (e) { U.toast('Não foi possível abrir o arquivo: ' + e.message, 'err', 5000); });
    });
    inp.click();
  };

  /* ---------- PWA ---------- */
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
  A.install = function () {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
    var standalone = window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);
    if (standalone) { U.toast('O Prelo já está instalado neste aparelho.'); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    U.modal({ title: 'Instalar o Prelo', body: h('div', null,
      h('p', { class: 'plain' }, ios ? 'No Safari: toque em Compartilhar e depois em “Adicionar à Tela de Início”.' : 'No menu do navegador (⋮), escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.'),
      h('p', { class: 'plain muted' }, location.protocol === 'file:' ? 'Você está abrindo os arquivos direto do computador — isso já funciona offline. A instalação só existe quando o Prelo é aberto por um link (GitHub Pages).' : 'Depois de instalado, o Prelo abre em tela cheia e funciona sem internet.')),
      actions: [{ label: 'Entendi', kind: 'primary' }] });
  };

  /* ---------- gavetas e painéis ---------- */
  A.toast = U.toast;
  A.openBookProps = function (tab) { L.Panels.bookProps(A, tab); };
  A.openExport = function () { L.Panels.exportDlg(A); };
  A.openFind = function (rep) { L.Panels.find(A, rep); };
  A.openHistory = function () { L.Panels.history(A); };
  A.openGoals = function () { L.Panels.goals(A); };
  A.openSettings = function () { L.Panels.settings(A); };
  A.openProfile = function () { L.Panels.profile(A); };
  A.openShortcuts = function () { L.Panels.shortcuts(); };

  /* ---------- rotas ---------- */
  A.showLauncher = function (keepScroll) {
    var sc = keepScroll && root.firstChild ? root.firstChild.scrollTop : 0;
    return Store.listBooks().then(function (books) {
      A.books = books;
      document.body.classList.remove('in-editor');
      L.Launcher.render(root, {
        profile: A.profile, books: books,
        openBook: function (id) { A.openBook(id); },
        newBook: function (fid) {
          L.Launcher.newBookDialog(fid, A.profile, function (formatId, modelId, title) { A.createBook(formatId, modelId, title); });
        },
        deleteBook: function (b) {
          U.confirm('Excluir “' + (b.meta.title || 'Sem título') + '”?', 'O livro e seu histórico serão apagados deste aparelho. Se quiser guardar uma cópia, exporte o backup antes.', 'Excluir', true).then(function (ok) {
            if (ok) Store.deleteBook(b.id).then(function () { A.showLauncher(true); U.toast('Livro excluído.'); });
          });
        },
        openGoals: function () { L.Panels.goals(A, function () { A.showLauncher(true); }); },
        importFile: A.importFile, install: A.install, openSettings: A.openSettings, openProfile: A.openProfile,
        saveProfileName: function (n) { A.profile.name = n; Store.setProfile(A.profile); A.showLauncher(); },
        toggleFullscreen: A.toggleFullscreen,
      });
      if (sc && root.firstChild) root.firstChild.scrollTop = sc;
    });
  };
  A.createBook = function (formatId, modelId, title) {
    var b = L.newBook(formatId, modelId, A.profile, title || 'Sem título');
    return Store.saveBook(b).then(function () { return A.openBook(b.id); });
  };
  A.openBook = function (id) {
    return Store.getBook(id).then(function (b) {
      if (!b) { U.toast('Livro não encontrado.', 'err'); return; }
      A.book = b; A.lastPart = null; A.invalidate(); A.dirty = false; lastSnap = Date.now();
      A._wc = L.bookWords(b); A._pw = {};
      b.parts.forEach(function (p) { if (p.kind === 'chapter') A._pw[p.id] = L.countWords(p.html || ''); });
      L.Goals.activate();
      return T.prepare(b).catch(function () { }).then(function () {
        document.body.classList.add('in-editor');
        U.clear(root);
        A.editor = L.Editor.mount(root, A);
        Store.persist();
        autoFullscreen();
      });
    });
  };
  A.exit = function () { A.closeEditor(); A.showLauncher(); };
  A.closeEditor = function (silent) {
    if (!A.book) return;
    if (A.editor && A.editor.flush) A.editor.flush();
    if (!silent && A.dirty) Store.saveBook(A.book);
    else if (silent) { /* sem salvar: restauração */ }
    if (A.editor) { A.editor.destroy(); A.editor = null; }
    A.book = null; A._layout = null; A.dirty = false; clearTimeout(saveTimer);
  };

  /* ---------- inicialização ---------- */
  var bootT = Date.now();
  function boot() {
    root = document.getElementById('app'); root.hidden = false;
    A.profile = Store.getProfile(); A.settings = Store.getSettings(); applyTheme(); L.Goals.begin();
    if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (A.settings.theme === 'auto') applyTheme(); });
    armAutoFullscreen();
    var fontsReady = Promise.all([F.ensure('Atkinson Hyperlegible'), F.ensure('EB Garamond')]).catch(function () { });
    Store.open().then(function () { return Store.listFonts(); }).then(function (recs) {
      recs.forEach(function (r) { try { F.registerUser({ family: r.family, key: r.key, bytes: r.bytes, sub: r.sub }); } catch (e) { /* ignora */ } });
      return fontsReady;
    }).then(function () { return A.showLauncher(); }).then(function () {
      var wait = Math.max(0, 1300 - (Date.now() - bootT));
      return new Promise(function (r) { setTimeout(r, wait); });
    }).then(function () {
      var s = document.getElementById('splash'); s.classList.add('out'); setTimeout(function () { s.remove(); }, 450);
      if (!A.profile.onboarded) setTimeout(function () {
        L.Panels.welcome(A, function () { A.showLauncher().then(function () { var sh = document.querySelector('.shelf'); if (sh) sh.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); });
      }, 380);
    }).catch(function (e) {
      console.error(e);
      document.getElementById('splash').innerHTML = '<p style="padding:2rem;font:16px sans-serif">Erro ao iniciar o Prelo: ' + (e && e.message) + '</p>';
    });
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () { });
  }
  window.addEventListener('error', function (e) { if (window.console) console.error(e.error || e.message); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(Lauda);
