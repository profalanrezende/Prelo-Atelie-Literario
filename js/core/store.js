/* Lauda — armazenamento local (IndexedDB) + perfil/configurações (localStorage) */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var S = (L.Store = {});
  var DB = null, mem = { books: {}, fonts: {}, snaps: {} }, useMem = false;

  S.open = function () {
    return new Promise(function (resolve) {
      if (!globalThis.indexedDB) { useMem = true; return resolve(); }
      var rq;
      try { rq = indexedDB.open('lauda', 2); } catch (e) { useMem = true; return resolve(); }
      rq.onupgradeneeded = function () {
        var db = rq.result;
        if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('fonts')) db.createObjectStore('fonts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('snaps')) { var s = db.createObjectStore('snaps', { keyPath: 'id' }); s.createIndex('book', 'bookId'); }
      };
      rq.onsuccess = function () { DB = rq.result; resolve(); };
      rq.onerror = function () { useMem = true; resolve(); };
      rq.onblocked = function () { resolve(); };
    });
  };
  S.isMemory = function () { return useMem; };

  function tx(store, mode, fn) {
    return new Promise(function (resolve, reject) {
      if (useMem || !DB) { try { resolve(fn(null, true)); } catch (e) { reject(e); } return; }
      var t = DB.transaction(store, mode), st = t.objectStore(store), out;
      try { out = fn(st, false); } catch (e) { reject(e); return; }
      t.oncomplete = function () { resolve(out && out.result !== undefined && out.readyState ? out.result : out); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error); };
    });
  }
  function reqP(store, mode, make) {
    return new Promise(function (resolve, reject) {
      if (useMem || !DB) return resolve(make(null, true));
      var t = DB.transaction(store, mode), r = make(t.objectStore(store), false);
      if (r && r.onsuccess !== undefined) { r.onsuccess = function () { resolve(r.result); }; r.onerror = function () { reject(r.error); }; }
      else t.oncomplete = function () { resolve(); };
      t.onerror = function () { reject(t.error); };
    });
  }

  S.saveBook = function (book) {
    book.updated = Date.now();
    var copy = JSON.parse(JSON.stringify(book));
    return reqP('books', 'readwrite', function (st, m) { if (m) { mem.books[copy.id] = copy; return; } return st.put(copy); });
  };
  S.getBook = function (id) { return reqP('books', 'readonly', function (st, m) { return m ? mem.books[id] : st.get(id); }); };
  S.listBooks = function () {
    return reqP('books', 'readonly', function (st, m) { return m ? Object.keys(mem.books).map(function (k) { return mem.books[k]; }) : st.getAll(); })
      .then(function (a) { return (a || []).sort(function (x, y) { return y.updated - x.updated; }); });
  };
  S.deleteBook = function (id) {
    return reqP('books', 'readwrite', function (st, m) { if (m) { delete mem.books[id]; return; } return st.delete(id); })
      .then(function () { return S.listSnaps(id); }).then(function (l) { return Promise.all(l.map(function (s) { return S.deleteSnap(s.id); })); });
  };

  // fontes do usuário
  S.saveFont = function (rec) { return reqP('fonts', 'readwrite', function (st, m) { if (m) { mem.fonts[rec.id] = rec; return; } return st.put(rec); }); };
  S.listFonts = function () { return reqP('fonts', 'readonly', function (st, m) { return m ? Object.keys(mem.fonts).map(function (k) { return mem.fonts[k]; }) : st.getAll(); }).then(function (a) { return a || []; }); };
  S.deleteFont = function (id) { return reqP('fonts', 'readwrite', function (st, m) { if (m) { delete mem.fonts[id]; return; } return st.delete(id); }); };

  // versões (histórico)
  S.saveSnap = function (book, label) {
    var rec = { id: L.uid(), bookId: book.id, t: Date.now(), label: label || '', words: L.bookWords(book), data: JSON.parse(JSON.stringify(book)) };
    return reqP('snaps', 'readwrite', function (st, m) { if (m) { mem.snaps[rec.id] = rec; return; } return st.put(rec); })
      .then(function () { return S.listSnaps(book.id); })
      .then(function (l) { var extra = l.filter(function (x) { return !x.label; }).slice(25); return Promise.all(extra.map(function (x) { return S.deleteSnap(x.id); })); });
  };
  S.listSnaps = function (bookId) {
    return reqP('snaps', 'readonly', function (st, m) { return m ? Object.keys(mem.snaps).map(function (k) { return mem.snaps[k]; }) : st.getAll(); })
      .then(function (a) { return (a || []).filter(function (s) { return s.bookId === bookId; }).sort(function (x, y) { return y.t - x.t; }); });
  };
  S.getSnap = function (id) { return reqP('snaps', 'readonly', function (st, m) { return m ? mem.snaps[id] : st.get(id); }); };
  S.deleteSnap = function (id) { return reqP('snaps', 'readwrite', function (st, m) { if (m) { delete mem.snaps[id]; return; } return st.delete(id); }); };

  /* ----- perfil e configurações ----- */
  function lsGet(k, def) { try { var v = localStorage.getItem(k); return v ? Object.assign({}, def, JSON.parse(v)) : Object.assign({}, def); } catch (e) { return Object.assign({}, def); } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }
  S.DEFAULT_PROFILE = { name: '', legalName: '', bio: '', email: '', site: '', publisher: '', city: '' };
  S.DEFAULT_SETTINGS = { theme: 'auto', autoFullscreen: true, zoom: 1.3, smartQuotes: true, spellcheck: true, typewriter: false, hints: true, dailyGoal: 500, snapEvery: 20 };
  S.getProfile = function () { return lsGet('lauda.profile', S.DEFAULT_PROFILE); };
  S.setProfile = function (p) { lsSet('lauda.profile', p); };
  S.getSettings = function () { return lsGet('lauda.settings', S.DEFAULT_SETTINGS); };
  S.setSettings = function (s) { lsSet('lauda.settings', s); };
  S.persist = function () { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignora */ } };
})(Lauda);
