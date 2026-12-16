/* Lauda — gerenciador de fontes (embutidas + do usuário), medição e formas de glifos */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';

  var F = (L.Fonts = {});
  F.DEFAULT = 'EB Garamond';

  F.catalog = [
    { family: 'EB Garamond', file: 'ebgaramond.js', cat: 'serif', desc: 'Clássica, de livro — a escolha tradicional' },
    { family: 'Crimson Pro', file: 'crimsonpro.js', cat: 'serif', desc: 'Elegante, feita para texto corrido' },
    { family: 'Crimson Text', file: 'crimsontext.js', cat: 'serif', desc: 'Humanista clássica' },
    { family: 'Literata', file: 'literata.js', cat: 'serif', desc: 'Desenhada para leitura longa' },
    { family: 'Lora', file: 'lora.js', cat: 'serif', desc: 'Contemporânea, de traço caligráfico' },
    { family: 'Source Serif 4', file: 'sourceserif4.js', cat: 'serif', desc: 'Nítida e versátil' },
    { family: 'Spectral', file: 'spectral.js', cat: 'serif', desc: 'Refinada, ótima para ficção' },
    { family: 'Libre Baskerville', file: 'librebaskerville.js', cat: 'serif', desc: 'Baskerville de corpo generoso' },
    { family: 'Cormorant Garamond', file: 'cormorantgaramond.js', cat: 'serif', desc: 'Delicada — poesia e títulos' },
    { family: 'Playfair Display', file: 'playfairdisplay.js', cat: 'serif', desc: 'Alto contraste — para títulos' },
    { family: 'Tinos', file: 'tinos.js', cat: 'serif', desc: 'Equivalente ao Times New Roman (ABNT)' },
    { family: 'Atkinson Hyperlegible', file: 'atkinsonhyperlegible.js', cat: 'sans', desc: 'Sem serifa, máxima legibilidade' },
    { family: 'Nunito', file: 'nunito.js', cat: 'sans', desc: 'Arredondada — livros infantis' },
  ];

  F.user = {};          // família -> { styles: { '400n': {bytes, name} } }
  var loaded = {};      // família -> { '400n': entry }
  var pending = {};
  F.loaded = loaded;

  function b64(s) {
    var bin = atob(s), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u;
  }

  F.isBundled = function (fam) { return F.catalog.some(function (c) { return c.family === fam; }); };
  F.isUser = function (fam) { return !!F.user[fam]; };
  F.all = function () {
    return F.catalog.map(function (c) { return { family: c.family, cat: c.cat, desc: c.desc, user: false }; })
      .concat(Object.keys(F.user).sort().map(function (f) { return { family: f, cat: 'user', desc: 'Fonte adicionada por você', user: true }; }));
  };
  F.exists = function (fam) { return F.isBundled(fam) || F.isUser(fam); };

  // Substituível em testes (Node): deve devolver Promise que preenche window.__LAUDA_FONTS
  F._loadFile = function (file) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = (L.base || '') + 'fonts/' + file;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('Não foi possível carregar a fonte ' + file)); };
      document.head.appendChild(s);
    });
  };

  function makeEntry(fam, key, bytes) {
    var fk = globalThis.fontkit.create(bytes);
    if (fk.fonts && fk.fonts.length) fk = fk.fonts[0]; // coleção
    var w = parseInt(key, 10), it = /i$/.test(key);
    var upm = fk.unitsPerEm || 1000;
    var os2 = fk['OS/2'] || {};
    var e = {
      id: fam + '|' + key, family: fam, key: key, bold: w >= 600, italic: it, fk: fk, bytes: bytes, upm: upm,
      asc: (fk.ascent || upm * 0.8) / upm, desc: Math.abs(fk.descent || upm * 0.2) / upm,
      capH: ((fk.capHeight || os2.capHeight || upm * 0.68)) / upm,
      xH: ((fk.xHeight || os2.xHeight || upm * 0.45)) / upm,
      cff: !!(fk.directory && fk.directory.tables && fk.directory.tables['CFF ']) || fk.type === 'OTF' && !(fk.directory.tables && fk.directory.tables.glyf),
      cache: new Map(), pathCache: new Map(),
      feats: (fk.availableFeatures || []),
    };
    return e;
  }

  function registerDom(e) {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
    try {
      var ff = new FontFace(e.family, e.bytes.slice().buffer, { weight: e.bold ? '700' : '400', style: e.italic ? 'italic' : 'normal' });
      document.fonts.add(ff);
      return ff.load();
    } catch (err) { /* ignora */ }
  }

  F.ensure = function (fam) {
    if (!fam || !F.exists(fam)) fam = F.DEFAULT;
    if (loaded[fam]) return Promise.resolve(fam);
    if (pending[fam]) return pending[fam];
    var p;
    if (F.isBundled(fam)) {
      var meta = F.catalog.find(function (c) { return c.family === fam; });
      p = F._loadFile(meta.file).then(function () {
        var set = {}, store = globalThis.__LAUDA_FONTS || {};
        Object.keys(store).forEach(function (k) {
          var parts = k.split('|'); if (parts[0] !== fam) return;
          set[parts[1] + parts[2]] = makeEntry(fam, parts[1] + parts[2], b64(store[k]));
          delete store[k];
        });
        loaded[fam] = set;
        return Promise.all(Object.keys(set).map(function (k) { return registerDom(set[k]); }));
      });
    } else {
      var u = F.user[fam], set2 = {};
      Object.keys(u.styles).forEach(function (k) { set2[k] = makeEntry(fam, k, new Uint8Array(u.styles[k].bytes)); });
      loaded[fam] = set2;
      p = Promise.all(Object.keys(set2).map(function (k) { return registerDom(set2[k]); }));
    }
    pending[fam] = p.then(function () { delete pending[fam]; return fam; });
    return pending[fam];
  };

  F.ensureAll = function (fams) {
    var uniq = {}; fams.forEach(function (f) { if (f) uniq[f] = 1; });
    return Promise.all(Object.keys(uniq).map(F.ensure));
  };

  // Escolhe a variante mais próxima disponível
  F.pick = function (fam, bold, italic) {
    var set = loaded[fam] || loaded[F.DEFAULT];
    if (!set) throw new Error('Fonte não carregada: ' + fam);
    var order = [];
    var b = bold ? '700' : '400', r = bold ? '400' : '700', i = italic ? 'i' : 'n', ni = italic ? 'n' : 'i';
    order = [b + i, r + i, b + ni, r + ni];
    // famílias do usuário podem ter pesos variados
    for (var k = 0; k < order.length; k++) if (set[order[k]]) return set[order[k]];
    var any = Object.keys(set)[0];
    return set[any];
  };

  /* ---------- Formas (shaping) ---------- */
  // devolve { g:[{id,adv,dx,dy,cp}], w } em unidades da fonte
  F.shape = function (e, text, feats) {
    var key = (feats || '') + '\u0001' + text;
    var c = e.cache.get(key);
    if (c) return c;
    var run;
    try { run = e.fk.layout(text, feats ? feats.split(',') : undefined); }
    catch (err) { run = { glyphs: [], positions: [] }; }
    var g = [], w = 0;
    for (var i = 0; i < run.glyphs.length; i++) {
      var gl = run.glyphs[i], p = run.positions[i];
      g.push({ id: gl.id, adv: p.xAdvance, nat: gl.advanceWidth, dx: p.xOffset || 0, dy: p.yOffset || 0, cp: gl.codePoints });
      w += p.xAdvance;
    }
    c = { g: g, w: w };
    if (e.cache.size > 60000) e.cache.clear();
    e.cache.set(key, c);
    return c;
  };

  F.width = function (e, text, size, ls, feats) {
    if (!text) return 0;
    var s = F.shape(e, text, feats);
    return s.w * size / e.upm + (ls ? ls * s.g.length : 0);
  };

  F.glyphPath = function (e, id) {
    var p = e.pathCache.get(id);
    if (p === undefined) {
      try { p = e.fk.getGlyph(id).path.toSVG(); } catch (err) { p = ''; }
      e.pathCache.set(id, p);
    }
    return p;
  };

  F.hasFeature = function (e, tag) { return e.feats.indexOf(tag) >= 0; };

  /* ---------- Fontes do usuário ---------- */
  // Lê um arquivo de fonte e devolve { family, key, bytes }
  F.inspect = function (buf) {
    var bytes = new Uint8Array(buf);
    var fk = globalThis.fontkit.create(bytes);
    if (fk.fonts && fk.fonts.length) fk = fk.fonts[0];
    var os2 = fk['OS/2'] || {};
    var sub = (fk.subfamilyName || '').toLowerCase();
    var italic = /italic|oblique/.test(sub) || (fk.italicAngle && Math.abs(fk.italicAngle) > 1);
    var bold = (os2.usWeightClass || 400) >= 600 || /bold|black|heavy/.test(sub);
    var fam = fk.familyName || 'Fonte sem nome';
    return { family: fam, key: (bold ? '700' : '400') + (italic ? 'i' : 'n'), bytes: bytes, cff: !!(fk.directory.tables['CFF ']) , sub: fk.subfamilyName };
  };

  F.registerUser = function (info) {
    var u = F.user[info.family] || (F.user[info.family] = { styles: {} });
    u.styles[info.key] = { bytes: info.bytes, name: info.sub || '' };
    delete loaded[info.family];
    return info.family;
  };

  F.removeUser = function (fam) { delete F.user[fam]; delete loaded[fam]; };

})(Lauda);
