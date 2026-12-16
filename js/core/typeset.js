/* Lauda — motor de diagramação: Knuth–Plass, hifenização, capitular, paginação, sumário */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var F = L.Fonts, MM = L.MM, INF = 1e9;
  var T = (L.Typeset = {});

  /* =========================================================
     Imagens: dimensões a partir do cabeçalho do data URL
  ========================================================= */
  var imgSizeCache = {};
  T.imageSize = function (src) {
    if (imgSizeCache[src]) return imgSizeCache[src];
    var m = /^data:image\/(\w+);base64,(.*)$/.exec(src.slice(0, 40) + '@@' ) ; // só para checar o formato
    var comma = src.indexOf(','); if (comma < 0) return { w: 4, h: 3 };
    var head = src.slice(comma + 1, comma + 1 + 60000);
    var bin;
    try { bin = atob(head.slice(0, head.length - (head.length % 4))); } catch (e) { return { w: 4, h: 3 }; }
    var u = function (i) { return bin.charCodeAt(i); };
    var res = { w: 4, h: 3 };
    if (u(0) === 0x89 && bin.slice(1, 4) === 'PNG') res = { w: (u(16) << 24) | (u(17) << 16) | (u(18) << 8) | u(19), h: (u(20) << 24) | (u(21) << 16) | (u(22) << 8) | u(23) };
    else if (u(0) === 0xff && u(1) === 0xd8) {
      var i = 2;
      while (i < bin.length) {
        if (u(i) !== 0xff) { i++; continue; }
        var mk = u(i + 1);
        if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) { res = { h: (u(i + 5) << 8) | u(i + 6), w: (u(i + 7) << 8) | u(i + 8) }; break; }
        i += 2 + ((u(i + 2) << 8) | u(i + 3));
      }
    }
    imgSizeCache[src] = res;
    return res;
  };

  /* =========================================================
     Estilos e medidas
  ========================================================= */
  function Styler() {
    var cache = {};
    this.get = function (fam, size, o) {
      o = o || {};
      var key = fam + '|' + size + '|' + (o.b ? 1 : 0) + (o.i ? 1 : 0) + (o.sc ? 1 : 0) + (o.u ? 1 : 0) + '|' + (o.ls || 0) + '|' + (o.dy || 0);
      var s = cache[key];
      if (s) return s;
      var e = F.pick(fam, !!o.b, !!o.i);
      s = { e: e, size: size, ls: o.ls || 0, u: !!o.u, feat: '', upper: false, dy: o.dy || 0, key: key, fam: fam, b: !!o.b, i: !!o.i };
      if (o.sc) {
        if (F.hasFeature(e, 'smcp')) s.feat = 'smcp,c2sc';
        else { s.upper = true; s.size = size * 0.8; }
        s.sc = true;
      }
      cache[key] = s;
      return s;
    };
  }
  var W = function (st, text) { return F.width(st.e, st.upper ? text.toUpperCase() : text, st.size, st.ls, st.feat); };
  T.textWidth = W;

  /* =========================================================
     Knuth–Plass
  ========================================================= */
  // items: {k:0 box,w} {k:1 glue,w,y,z} {k:2 penalty,w,p,f}
  function knuthPlass(items, lw, tol, P) {
    var n = items.length;
    var SW = new Float64Array(n + 1), SY = new Float64Array(n + 1), SZ = new Float64Array(n + 1);
    for (var i = 0; i < n; i++) {
      var it = items[i];
      SW[i + 1] = SW[i]; SY[i + 1] = SY[i]; SZ[i + 1] = SZ[i];
      if (it.k === 0) SW[i + 1] += it.w;
      else if (it.k === 1) { SW[i + 1] += it.w; SY[i + 1] += it.y; SZ[i + 1] += it.z; }
    }
    function startAfter(idx) { var j = idx + 1; while (j < n && items[j].k !== 0) j++; return j; }
    var active = [{ idx: -1, s: 0, line: 0, fit: 1, dem: 0, prev: null, flag: false }];
    for (var b = 0; b < n; b++) {
      var item = items[b], ok = false;
      if (item.k === 1) ok = b > 0 && items[b - 1].k === 0;
      else if (item.k === 2) ok = item.p < INF;
      if (!ok) continue;
      var best = {};
      var survivors = [];
      var forced = item.k === 2 && item.p <= -INF;
      for (var ai = 0; ai < active.length; ai++) {
        var a = active[ai];
        var width = SW[b] - SW[a.s] + (item.k === 2 ? item.w : 0);
        var L0 = lw(a.line), r;
        if (width < L0) { var st = SY[b] - SY[a.s]; r = st > 0 ? (L0 - width) / st : INF; }
        else if (width > L0) { var sh = SZ[b] - SZ[a.s]; r = sh > 0 ? (L0 - width) / sh : -INF; }
        else r = 0;
        if (r >= -1 && !forced) survivors.push(a);
        else if (r >= -1 && forced) { /* final: não sobrevive */ }
        if (r >= -1 && r <= tol) {
          var bad = 100 * Math.pow(Math.abs(r), 3);
          var d = P.linePenalty + bad; d = d * d;
          if (item.k === 2) {
            if (item.p >= 0) d += item.p * item.p; else if (item.p > -INF) d -= item.p * item.p;
            if (item.f && a.flag) d += P.doubleHyphen;
          }
          var fc = r < -0.5 ? 0 : r <= 0.5 ? 1 : r <= 1 ? 2 : 3;
          if (Math.abs(fc - a.fit) > 1) d += P.adjDemerits;
          var tot = d + a.dem, key = (a.line + 1) * 4 + fc;
          if (!best[key] || tot < best[key].dem) best[key] = { idx: b, s: startAfter(b), line: a.line + 1, fit: fc, dem: tot, prev: a, flag: item.k === 2 && !!item.f, r: r };
        }
      }
      if (forced) {
        var fin = null;
        Object.keys(best).forEach(function (k) { if (!fin || best[k].dem < fin.dem) fin = best[k]; });
        if (fin) { var out = []; for (var nd = fin; nd && nd.prev; nd = nd.prev) out.unshift({ idx: nd.idx, r: nd.r }); return out; }
        return null;
      }
      active = survivors;
      Object.keys(best).forEach(function (k) { active.push(best[k]); });
      if (!active.length) return null;
    }
    return null;
  }

  // Quebra gulosa de reserva
  function greedy(items, lw) {
    var out = [], n = items.length, i = 0, line = 0;
    while (i < n) {
      while (i < n && items[i].k !== 0) i++;
      if (i >= n) break;
      var w = 0, lastOk = -1, j = i;
      var L0 = lw(line);
      for (; j < n; j++) {
        var it = items[j];
        if (it.k === 0 || it.k === 1) w += it.w;
        if (it.k === 1 && j > 0 && items[j - 1].k === 0) { if (w - it.w <= L0 + 0.01) lastOk = j; }
        if (it.k === 2 && it.p < INF) { if (w + it.w <= L0 + 0.01) lastOk = j; if (it.p <= -INF) { lastOk = j; break; } }
        if (w > L0 + 0.01 && lastOk >= 0) break;
        if (w > L0 + 0.01 && lastOk < 0 && it.k === 1) { lastOk = j; break; }
      }
      if (lastOk < 0) lastOk = Math.min(j, n - 1);
      var r = 0;
      out.push({ idx: lastOk, r: r });
      i = lastOk + 1; line++;
      if (items[lastOk].k === 2 && items[lastOk].p <= -INF) break;
    }
    return out;
  }

  /* =========================================================
     Parágrafo -> linhas
  ========================================================= */
  var HY = globalThis.LaudaHyph;
  var hyphCache = new Map();
  function hyphenOffsets(core) {
    var c = hyphCache.get(core);
    if (c) return c;
    var offs = [];
    if (HY && core.length >= 5) {
      var parts = HY.hyphenate(core), pos = 0;
      for (var i = 0; i < parts.length - 1; i++) { pos += parts[i].length; offs.push(pos); }
    }
    if (hyphCache.size > 50000) hyphCache.clear();
    hyphCache.set(core, offs);
    return offs;
  }

  var paraCache = new Map();

  // runs: [{s,b,i,u,sc,f,z,br}]
  // opt: {styler, fam, size, b, i, ls, width, align, indent, hyph, lead, drop:{lines}, scWords, lineWidth override}
  function layoutParagraph(runs, opt) {
    var cacheKey = JSON.stringify([runs, opt.fam, opt.size, opt.b, opt.i, opt.ls, opt.width, opt.align, opt.indent, opt.hyph, opt.drop, opt.scWords, opt.lead, opt.sc, opt.tight, opt.wordSp]) + opt.styler.salt;
    var hit = paraCache.get(cacheKey);
    if (hit) return hit;
    var res = doLayoutParagraph(runs, opt);
    if (paraCache.size > 6000) paraCache.clear();
    paraCache.set(cacheKey, res);
    return res;
  }

  function runStyle(opt, r, forceSC) {
    var fam = r.f && F.exists(r.f) && F.loaded[r.f] ? r.f : opt.fam;
    var size = r.z || opt.size;
    var o = { b: !!(opt.b || r.b), i: opt.i ? !r.i : !!r.i, u: r.u, sc: r.sc || forceSC || opt.sc, ls: opt.ls };
    if (r.sup) { size = size * 0.62; o.dy = size * 0.62; }
    if (r.sub) { size = size * 0.62; o.dy = -size * 0.2; }
    return opt.styler.get(fam, size, o);
  }

  function doLayoutParagraph(runs, opt) {
    var styler = opt.styler;
    var width = opt.width, justify = opt.align === 'justify';
    var forceSCWords = opt.scWords || 0;
    // ---- tokenização em palavras / espaços
    var toks = [], cur = null, wordNo = 0;
    function flush() { if (cur) { toks.push(cur); cur = null; wordNo++; } }
    var dropLetter = null;
    runs.forEach(function (r, ri) {
      if (r.br) { flush(); toks.push({ t: 'br' }); return; }
      var text = r.s.replace(/­/g, '');
      var parts = text.split(/( +)/);
      parts.forEach(function (p) {
        if (p === '') return;
        if (/^ +$/.test(p)) { flush(); toks.push({ t: 'sp', st: runStyle(opt, r) }); return; }
        if (!cur) cur = { t: 'w', pieces: [] };
        var st = runStyle(opt, r, wordNo < forceSCWords);
        cur.pieces.push({ text: st.upper ? p.toUpperCase() : p, st: st });
      });
    });
    flush();
    // capitular
    var drop = null;
    if (opt.drop) {
      var first = toks[0];
      if (first && first.t === 'w' && /^\p{L}/u.test(first.pieces[0].text)) {
        var p0 = first.pieces[0];
        var ch = String.fromCodePoint(p0.text.codePointAt(0));
        dropLetter = { ch: ch, st: p0.st };
        p0.text = p0.text.slice(ch.length);
        if (!p0.text) first.pieces.shift();
        if (!first.pieces.length) toks.shift();
        drop = opt.drop;
      }
    }
    // ---- cálculo da letra capitular
    var dc = null;
    if (drop) {
      var bodySt = styler.get(opt.fam, opt.size, {});
      var capStyleFam = opt.dropFam || opt.fam;
      var probe = styler.get(capStyleFam, 10, { b: false });
      var wantH = (drop.lines - 1) * opt.lead + bodySt.e.capH * opt.size;
      var dsize = wantH / probe.e.capH;
      var dst = styler.get(capStyleFam, dsize, {});
      var dw = W(dst, dropLetter.ch) + opt.size * 0.12;
      dc = { ch: dropLetter.ch, st: dst, w: dw, lines: drop.lines, by: (drop.lines - 1) * opt.lead };
    }
    // ---- itens
    var items = [];
    var indent = dc ? 0 : (opt.indent || 0);
    if (indent > 0) items.push({ k: 0, w: indent, frag: null });
    var spaceStretch = justify ? 0.55 : 3, spaceShrink = justify ? 0.33 : 0.2;
    if (opt.tight) { spaceStretch = 0.4; }
    var HYPH_PEN = 60, HARD_PEN = 0;
    var lastSpaceW = null;
    function pushWord(tok) {
      var plain = tok.pieces.map(function (p) { return p.text; }).join('');
      // pontos de quebra
      var points = []; // {off, type}
      for (var i = 1; i < plain.length - 1; i++) {
        var c = plain[i];
        if ((c === '-' && /\p{L}/u.test(plain[i - 1]) && /\p{L}/u.test(plain[i + 1])) || ((c === '—' || c === '–') && /\p{L}/u.test(plain[i - 1]) && /\p{L}/u.test(plain[i + 1]))) points.push({ off: i + 1, type: 'hard' });
      }
      if (opt.hyph) {
        // hifeniza cada trecho entre quebras duras
        var bounds = [0].concat(points.map(function (p) { return p.off; })).concat([plain.length]);
        for (var bi = 0; bi < bounds.length - 1; bi++) {
          var seg = plain.slice(bounds[bi], bounds[bi + 1]);
          var m = /^([^\p{L}]*)([\p{L}]+(?:['’][\p{L}]+)?)([^\p{L}]*)$/u.exec(seg);
          if (!m || m[2].length < 5) continue;
          var offs = hyphenOffsets(m[2]);
          offs.forEach(function (o) { points.push({ off: bounds[bi] + m[1].length + o, type: 'hyph' }); });
        }
      }
      points.sort(function (a, b) { return a.off - b.off; });
      var cuts = [0].concat(points.map(function (p) { return p.off; })).concat([plain.length]);
      for (var s = 0; s < cuts.length - 1; s++) {
        var frags = cutPieces(tok.pieces, cuts[s], cuts[s + 1]);
        var w = 0; frags.forEach(function (f) { w += W(f.st, f.text); });
        items.push({ k: 0, w: w, frag: frags, wordEnd: s === cuts.length - 2 });
        if (s < cuts.length - 2) {
          var pt = points[s], lastSt = frags[frags.length - 1].st;
          if (pt.type === 'hyph') items.push({ k: 2, w: W(lastSt, '-'), p: HYPH_PEN, f: true, hy: lastSt });
          else items.push({ k: 2, w: 0, p: HARD_PEN, f: false });
        }
      }
    }
    var ti = 0, tokens = toks;
    // remove espaços iniciais/finais
    while (tokens.length && tokens[0].t === 'sp') tokens.shift();
    while (tokens.length && tokens[tokens.length - 1].t === 'sp') tokens.pop();
    for (ti = 0; ti < tokens.length; ti++) {
      var tk = tokens[ti];
      if (tk.t === 'w') pushWord(tk);
      else if (tk.t === 'sp') {
        var sw = W(tk.st, ' ') + (opt.wordSp || 0);
        var nextIsBr = tokens[ti + 1] && tokens[ti + 1].t === 'br';
        if (!nextIsBr && tokens[ti + 1]) items.push({ k: 1, w: sw, y: sw * spaceStretch, z: sw * spaceShrink, st: tk.st });
      } else if (tk.t === 'br') {
        items.push({ k: 1, w: 0, y: 0, z: 0 });
        items.push({ k: 2, w: 0, p: -INF, f: false, br: true });
        if (indent > 0) { /* sem recuo após quebra manual */ }
      }
    }
    // fim do parágrafo
    items.push({ k: 1, w: 0, y: 100000, z: 0 });
    items.push({ k: 2, w: 0, p: -INF, f: false, end: true });
    // largura das linhas
    var lw = function (ln) { return width - (dc && ln < dc.lines ? dc.w : 0); };
    // ---- quebra
    var tols = [1.2, 2.2, 4, 8, 20];
    var breaks = null;
    var P = { linePenalty: 10, doubleHyphen: 3000, adjDemerits: 3000 };
    for (var ti2 = 0; ti2 < tols.length && !breaks; ti2++) breaks = knuthPlass(items, lw, tols[ti2], P);
    if (!breaks) breaks = greedy(items, lw);
    // ---- monta linhas
    var lines = [], startIdx = 0;
    breaks.forEach(function (bk, li) {
      var line = buildLine(items, startIdx, bk.idx, bk.r, lw(li), justify, opt.align, dc && li < dc.lines ? dc.w : 0, li);
      lines.push(line);
      startIdx = bk.idx + 1;
    });
    return { lines: lines, dc: dc, nWords: lines.length ? lines[0].words : 0 };
  }

  function cutPieces(pieces, a, b) {
    var out = [], pos = 0;
    pieces.forEach(function (p) {
      var s = pos, e = pos + p.text.length;
      var lo = Math.max(a, s), hi = Math.min(b, e);
      if (hi > lo) out.push({ text: p.text.slice(lo - s, hi - s), st: p.st });
      pos = e;
    });
    return out;
  }

  function buildLine(items, s, e, r, lineW, justify, align, x0, li) {
    var endItem = items[e];
    var lastLine = endItem.k === 2 && endItem.p <= -INF;
    // pula itens iniciais não-caixa
    while (s < e && items[s].k !== 0) s++;
    var x = x0, frags = [], words = 0, natural = 0, prevBoxWord = false;
    var gl = [];
    for (var i = s; i < e; i++) {
      var it = items[i];
      if (it.k === 0) {
        if (it.frag) {
          var xx = x;
          it.frag.forEach(function (f) {
            var w = W(f.st, f.text);
            var last = frags[frags.length - 1];
            if (last && last.contig && last.st === f.st && Math.abs(last.x + last.w - xx) < 0.001) { last.text += f.text; last.w += w; }
            else frags.push({ x: xx, text: f.text, st: f.st, w: w, contig: true });
            xx += w;
          });
        }
        x += it.w; natural += it.w;
        prevBoxWord = true;
        if (it.wordEnd) words++;
      } else if (it.k === 1) {
        var w = it.w;
        var ratio = lastLine ? 0 : r;
        if (justify && !lastLine) w = ratio >= 0 ? it.w + ratio * it.y : it.w + ratio * it.z;
        else if (!justify && ratio < 0 && !lastLine) w = it.w + ratio * it.z;
        else if (!justify && ratio > 0) w = it.w;
        x += w; natural += w;
        // quebra a contiguidade
        if (frags.length) frags[frags.length - 1].contig = false;
        gl.push(w);
      } else if (it.k === 2 && i < e) { /* penalidade interna: ignora */ }
    }
    // hífen
    if (endItem.k === 2 && endItem.hy) {
      var hw = endItem.w;
      var lf = frags[frags.length - 1];
      if (lf && lf.st === endItem.hy) { lf.text += '-'; lf.w += hw; } else frags.push({ x: x, text: '-', st: endItem.hy, w: hw });
      x += hw; natural += hw;
    }
    // linhas com infinito (última) -> sem excesso
    var contentW = x - x0;
    var off = 0;
    if (align === 'center') off = Math.max(0, (lineW - contentW) / 2);
    else if (align === 'right') off = Math.max(0, lineW - contentW);
    if (off) frags.forEach(function (f) { f.x += off; });
    return { frags: frags, w: contentW, words: words, last: lastLine, r: r, x0: x0 };
  }

  T.layoutParagraph = layoutParagraph;

  /* =========================================================
     Livro
  ========================================================= */
  T.families = function (book) {
    var set = {};
    var S = book.settings;
    set[S.fontFamily] = 1; if (S.headFamily) set[S.headFamily] = 1;
    book.parts.forEach(function (p) {
      var html = p.html || '';
      var re = /font-family:\s*&quot;([^&"]+)&quot;|font-family:\s*"([^"]+)"|font-family:\s*([A-Za-z0-9 ]+)[;'"]/g, m;
      while ((m = re.exec(html))) { var f = (m[1] || m[2] || m[3] || '').trim(); if (f) set[f] = 1; }
    });
    return Object.keys(set).filter(function (f) { return F.exists(f); });
  };

  T.prepare = function (book) { return F.ensureAll(T.families(book)).then(function () { return F.ensure(book.settings.fontFamily); }); };

  T.layout = function (book, profile) {
    var out = null, outline = null;
    for (var pass = 0; pass < 4; pass++) {
      var r = layoutPass(book, profile || {}, outline);
      if (out && JSON.stringify(r.tocSig) === JSON.stringify(out.tocSig)) { out = r; break; }
      out = r; outline = r.outline;
    }
    return out;
  };

  function layoutPass(book, profile, prevOutline) {
    var S = book.settings, fmt = L.formatById(book.formatId);
    var vars = L.varsFor(book, profile);
    var styler = new Styler();
    styler.salt = '';
    var bodyFam = F.exists(S.fontFamily) && F.loaded[S.fontFamily] ? S.fontFamily : F.DEFAULT;
    var headFam = S.headFamily && F.loaded[S.headFamily] ? S.headFamily : bodyFam;
    var size = S.size, lead = Math.round(size * S.lh * 4) / 4;
    var pw = fmt.w * MM, ph = fmt.h * MM;
    var mg = S.margins;
    var top = mg.top * MM, bottom = mg.bottom * MM, inner = mg.inner * MM, outer = mg.outer * MM;
    var textW = pw - inner - outer;
    var rows = Math.max(4, Math.floor((ph - top - bottom + 0.01) / lead));
    var textH = rows * lead;
    var bodySt = styler.get(bodyFam, size, {});
    var bOff = lead / 2 + size * bodySt.e.capH / 2;
    var indentPt = (S.indent || 0) * MM;
    var res = { pages: [], outline: [], anchors: {}, warnings: [], scWords: {}, labels: {}, vOff: {}, geom: { pw: pw, ph: ph, top: top, bottom: bottom, inner: inner, outer: outer, textW: textW, textH: textH, lead: lead, rows: rows, mirror: S.mirror }, tocSig: [] };
    var pages = res.pages;
    var curPage = null, y = 0, prevAfter = 0, pageHasContent = false;
    var emptyFromBreak = false;
    var partInfo = null;

    function newPage(kind) {
      var n = pages.length + 1;
      curPage = { n: n, items: [], kind: kind || 'text', part: partInfo, opening: false };
      pages.push(curPage); y = 0; prevAfter = 0; pageHasContent = false;
      return curPage;
    }
    function ensurePage() { if (!curPage) newPage(); }
    function parity(n) { return n % 2; }
    function startPart(startOn) {
      if (curPage && !pageHasContent && !emptyFromBreak && curPage.kind === 'text') { /* reaproveita página vazia */ }
      else newPage();
      emptyFromBreak = false;
      if (startOn === 'odd' && parity(curPage.n) === 0) { curPage.kind = 'blank'; newPage(); }
      else if (startOn === 'even' && parity(curPage.n) === 1) { curPage.kind = 'blank'; newPage(); }
      curPage.opening = true; curPage.part = partInfo;
    }
    function put(it) { it.y += y; curPage.items.push(it); }
    function addRows(rowsArr) {
      rowsArr.forEach(function (row) {
        row.items.forEach(function (it) { var c = Object.assign({}, it); c.y = (it.y || 0) + y; curPage.items.push(c); });
        y += row.h;
      });
      pageHasContent = true;
    }

    // ---- fluxo com quebra de página
    function flow(rowsArr, o) {
      o = o || {};
      if (!rowsArr.length) return;
      ensurePage();
      var total = rowsArr.reduce(function (a, r) { return a + r.h; }, 0);
      var sp = pageHasContent ? Math.max(prevAfter, o.before || 0) : 0;
      var need = sp + total + (o.keepNext || 0);
      if (y + need <= textH + 0.05) { y += sp; addRows(rowsArr); prevAfter = o.after || 0; return; }
      if (o.keepTogether && pageHasContent) { newPage(); curPage.part = partInfo; return flow(rowsArr, o); }
      // precisa dividir
      var avail = textH - y - sp, k = 0, acc = 0;
      while (k < rowsArr.length && acc + rowsArr[k].h <= avail + 0.05) { acc += rowsArr[k].h; k++; }
      var n = rowsArr.length, minFirst = o.minFirst || 2, minLast = o.minLast || 2;
      if (k === n) { // coube só sem keepNext
        if (o.keepNext && pageHasContent) { newPage(); curPage.part = partInfo; return flow(rowsArr, o); }
        y += sp; addRows(rowsArr); prevAfter = o.after || 0; return;
      }
      if (o.unbreakable) { if (pageHasContent) { newPage(); curPage.part = partInfo; return flow(rowsArr, o); } k = Math.max(1, k); }
      else if (S.widow !== false) {
        if (n >= minFirst + minLast) { if (k > n - minLast) k = n - minLast; if (k < minFirst) k = 0; }
        else k = 0;
      }
      if (k === 0) {
        if (pageHasContent) { newPage(); curPage.part = partInfo; return flow(rowsArr, o); }
        k = Math.max(1, Math.floor(avail / rowsArr[0].h)) || 1;
      }
      y += sp; addRows(rowsArr.slice(0, k));
      newPage(); curPage.part = partInfo;
      flow(rowsArr.slice(k), Object.assign({}, o, { before: 0, keepNext: o.keepNext }));
    }

    function forceBreak() {
      if (!curPage) { newPage(); emptyFromBreak = true; return; }
      if (!pageHasContent && !emptyFromBreak) { emptyFromBreak = true; return; }
      if (!pageHasContent && emptyFromBreak) { curPage.kind = 'blank-user'; newPage(); curPage.part = partInfo; return; }
      newPage(); curPage.part = partInfo; emptyFromBreak = true;
    }

    /* ---------- construção de linhas de texto ---------- */
    function paraRows(runs, o) {
      var lay = layoutParagraph(runs, Object.assign({ styler: styler, fam: bodyFam, size: size, lead: lead, width: textW, align: S.align, indent: 0, hyph: S.hyphenate }, o));
      var out = [];
      lay.lines.forEach(function (ln, li) {
        var its = ln.frags.map(function (f) { return { t: 't', x: f.x + (o.left || 0), y: bOff, s: f.text, st: f.st }; });
        out.push({ h: lead, items: its });
      });
      if (lay.dc) {
        while (out.length < lay.dc.lines) out.push({ h: lead, items: [] });
        out[0].items.push({ t: 't', x: 0, y: lay.dc.by + bOff, s: lay.dc.ch, st: lay.dc.st });
      }
      return { rows: out, lay: lay };
    }

    function textRows(str, st, o) { // linha(s) simples centralizadas / alinhadas
      o = o || {};
      var runs = [{ s: str }];
      var lay = layoutParagraph(runs, { styler: styler, fam: st.fam, size: st.size, b: st.b, i: st.i, ls: st.ls, sc: st.sc, lead: o.lead || lead, width: o.width || textW, align: o.align || 'center', indent: 0, hyph: false });
      return lay;
    }

    function headingRows(runs, o) {
      // o: {size, b, i, fam, align, ls, sc, rows (por linha), upper}
      var fam = o.fam || headFam;
      var lay = layoutParagraph(runs, { styler: styler, fam: fam, size: o.size, b: o.b, i: o.i, ls: o.ls || 0, sc: o.sc, lead: lead, width: o.width || textW, align: o.align || 'left', indent: 0, hyph: false });
      var rpl = Math.max(1, Math.ceil(o.size * 1.18 / lead));
      var out = [];
      lay.lines.forEach(function (ln) {
        var its = ln.frags.map(function (f) { return { t: 't', x: f.x, y: (rpl - 1) * lead + bOff, s: f.text, st: f.st }; });
        out.push({ h: rpl * lead, items: its });
      });
      return out;
    }

    function replaceVars(blocks) {
      var out = [];
      blocks.forEach(function (b) {
        if (!b.runs) { out.push(b); return; }
        var joined = b.runs.map(function (r) { return r.br ? '' : r.s; }).join('');
        if (!L.hasVars(joined)) { out.push(b); return; }
        var empty = false;
        var nb = Object.assign({}, b, { runs: b.runs.map(function (r) {
          if (r.br) return r;
          var n = Object.assign({}, r);
          n.s = r.s.replace(/\{\{\s*([a-zA-Zçã]+)\s*\}\}/g, function (_, k) { var v = vars[k.toLowerCase()]; if (!v) empty = true; return v || ''; });
          return n;
        }) });
        if (empty) {
          // se o parágrafo é só variável vazia, descarta; senão tira rótulo
          return;
        }
        out.push(nb);
      });
      return out;
    }

    /* ---------- ornamentos ---------- */
    function sceneRows() {
      var h = lead * 2;
      var cx = textW / 2, cy = h / 2 + 2;
      var its = [];
      var kind = S.scene || 'dots';
      if (kind === 'dots') [-1, 0, 1].forEach(function (k) { its.push({ t: 'o', k: 'dot', x: cx + k * size * 0.9, y: cy, r: size * 0.12 }); });
      else if (kind === 'diamond') its.push({ t: 'o', k: 'diamond', x: cx, y: cy, r: size * 0.28 });
      else if (kind === 'rule') its.push({ t: 'r', x1: cx - size * 1.6, x2: cx + size * 1.6, y: cy, w: 0.5 });
      else if (kind === 'stars') {
        var st = styler.get(bodyFam, size, {});
        var s = '*   *   *', w = W(st, s);
        its.push({ t: 't', x: cx - w / 2, y: cy + size * 0.3, s: s, st: st });
      }
      return [{ h: h, items: its }];
    }

    function imageRows(b) {
      var dim = T.imageSize(b.src), wf = Math.min(1, Math.max(0.1, b.w || 0.8));
      var w = textW * wf, h = w * dim.h / dim.w;
      var maxH = textH - lead * 2;
      if (h > maxH) { h = maxH; w = h * dim.w / dim.h; }
      var hr = Math.ceil(h / lead) * lead;
      var out = [{ h: hr, items: [{ t: 'i', x: (textW - w) / 2, y: 0, w: w, h: h, src: b.src }] }];
      if (b.caption) {
        var cl = layoutParagraph([{ s: b.caption }], { styler: styler, fam: bodyFam, size: size * 0.88, i: true, lead: lead, width: textW, align: 'center', indent: 0, hyph: false });
        cl.lines.forEach(function (ln) { out.push({ h: lead, items: ln.frags.map(function (f) { return { t: 't', x: f.x, y: bOff, s: f.text, st: f.st }; }) }); });
      }
      return out;
    }

    /* ---------- corpo de texto ---------- */
    var counters = { chapter: 0, h1: 0, h2: 0, h3: 0 };

    function layoutBlocks(blocks, part, K, ctx) {
      var firstPara = true, afterBreakish = true;
      var anyText = false;
      blocks.forEach(function (b, bi) {
        if (b.t === 'pb') { forceBreak(); firstPara = true; afterBreakish = true; return; }
        if (b.t === 'scene') { ensurePage(); flow(sceneRows(), { before: 0, after: 0, unbreakable: true }); firstPara = true; afterBreakish = true; return; }
        if (b.t === 'img') { ensurePage(); flow(imageRows(b), { before: lead * 0.5, after: lead * 0.5, unbreakable: true }); firstPara = true; afterBreakish = true; return; }
        if (b.t === 'h') {
          ensurePage();
          var hs = S.headStyle, lvl = b.level;
          var hsize, hb = true, hi = false, align = 'left', upper = false, sc = false, ls = 0;
          if (hs === 'classic') { hsize = lvl === 2 ? size * 1.25 : size; hb = false; hi = lvl === 3; align = 'center'; if (lvl === 2) sc = false; }
          else if (hs === 'modern') { hsize = lvl === 2 ? size * 1.3 : size * 1.1; hb = true; hi = false; align = 'left'; }
          else if (hs === 'abnt') { hsize = size; hb = lvl !== 3; hi = false; align = 'left'; }
          else { hsize = lvl === 2 ? size * 1.15 : size; hb = lvl === 2; hi = lvl === 3; align = 'left'; }
          var runs = b.runs.slice();
          var label = '';
          if (S.headingNumbering && ctx.numbered) {
            if (lvl === 2) { counters.h2++; counters.h3 = 0; label = counters.h1 + '.' + counters.h2; }
            else { counters.h3++; label = counters.h1 + '.' + counters.h2 + '.' + counters.h3; }
            runs = [{ s: label + '  ' }].concat(runs);
          }
          if (hs === 'abnt' && lvl === 2) { /* mantém */ }
          var plainTitle = b.runs.map(function (r) { return r.br ? ' ' : r.s; }).join('');
          var hrows = headingRows(runs, { size: hsize, b: hb, i: hi, align: b.align || align, fam: headFam, sc: sc, ls: ls });
          var nextH = lead * 2;
          var beforeH = lead * (lvl === 2 ? 1.5 : 1);
          flow(hrows, { before: beforeH, after: lead * 0.5, keepNext: nextH, unbreakable: true });
          res.outline.push({ level: lvl, text: (label ? label + '  ' : '') + plainTitle, page: curPage.n, partId: part.id });
          firstPara = true; afterBreakish = true;
          return;
        }
        var isQuote = b.t === 'q';
        if (b.t === 'p' || isQuote) {
          ensurePage();
          if (!b.runs.length) { // parágrafo vazio = linha em branco
            if (pageHasContent) flow([{ h: lead, items: [] }], { before: 0, after: 0 });
            return;
          }
          var psize = size, left = 0, align2 = b.align || (b.verse ? 'left' : S.align);
          var o = { align: align2, hyph: S.hyphenate && align2 === 'justify' && !b.verse };
          var ital = !!(K.italic), small = !!K.small;
          if (isQuote) { psize = size * (S.size >= 11.5 && S.fontFamily === 'Tinos' ? 0.83 : 0.93); left = (S.quoteIndent != null ? S.quoteIndent : (S.headStyle === 'abnt' ? 40 : 8)) * MM; o.width = textW - left; o.left = left; o.indent = 0; o.size = psize; }
          if (small) { o.size = size * 0.85; }
          if (b.epi || (K.italic && !isQuote)) o.i = true;
          if (K.align && !b.align) o.align = K.align;
          var noInd = firstPara || b.noindent || b.verse || o.align === 'center' || o.align === 'right' || K.align || isQuote || S.indent === 0;
          o.indent = noInd ? 0 : indentPt;
          if (!isQuote && !K.align && (b.dropcap || (S.dropCap && firstPara && ctx.opening && !anyText))) {
            if (o.align === 'justify' || o.align === 'left') o.drop = { lines: S.dropCapLines || 3 };
          }
          if (ctx.opening && !anyText && S.smallCapsOpening && !isQuote && !K.small && !K.align && S.headStyle !== 'abnt') {
            var probe = layoutParagraph(b.runs, Object.assign({ styler: styler, fam: bodyFam, size: size, lead: lead, width: textW, align: S.align, indent: 0, hyph: S.hyphenate }, o));
            o.scWords = Math.max(1, probe.lines.length ? Math.min(probe.lines[0].words, 8) : 3);
            res.scWords[part.id] = o.scWords;
          }
          var pr = paraRows(b.runs, o);
          var minFirst = o.drop ? Math.max(2, o.drop.lines) : 2;
          var after = isQuote ? lead * 0.5 : (S.paraSpacing || 0) * lead;
          var before = isQuote && !(afterBreakish) ? lead * 0.5 : 0;
          if (isQuote) { before = lead * 0.5; }
          flow(pr.rows, { before: before, after: after, minFirst: minFirst, minLast: 2 });
          firstPara = isQuote ? true : false;
          afterBreakish = false; anyText = true;
        }
      });
    }

    /* ---------- aberturas ---------- */
    function openingRows(part, K, label, titleRuns, numbered) {
      var hs = S.headStyle, out = [], sink = (S.chapterSink != null ? S.chapterSink : 6);
      var rowsArr = [];
      var titleText = titleRuns.map(function (r) { return r.s; }).join('');
      if (K.partTitle) {
        var tr = headingRows(titleRuns, { size: size * 2.2, align: 'center', fam: headFam });
        return { rows: tr, sinkRows: Math.floor(rows / 2) - tr.length, after: 0 };
      }
      if (hs === 'abnt') {
        var lab = numbered ? label + '  ' : '';
        var tuc = (lab + titleText.toUpperCase());
        var hr = headingRows([{ s: tuc }], { size: size, b: true, align: 'left', fam: headFam });
        return { rows: hr, sinkRows: 0, after: lead };
      }
      if (hs === 'modern') {
        var rr = [];
        if (label) {
          var big = /^\d+$/.test(label) || /^[IVXLC]+$/.test(label);
          if (big) rr = rr.concat(headingRows([{ s: label }], { size: size * 3.4, align: 'left', fam: headFam, b: false, i: false }));
          else rr = rr.concat(headingRows([{ s: label }], { size: size * 0.95, align: 'left', fam: headFam, sc: true, ls: size * 0.1 }));
        }
        rr = rr.concat(headingRows(titleRuns, { size: size * 1.9, b: true, align: 'left', fam: headFam }));
        return { rows: rr, sinkRows: sink, after: lead * 2 };
      }
      if (hs === 'minimal') {
        var rm = [];
        if (label) rm = rm.concat(headingRows([{ s: label }], { size: size * 0.95, align: 'left', fam: headFam, sc: true, ls: size * 0.08 }));
        rm = rm.concat(headingRows(titleRuns, { size: size * 1.5, align: 'left', fam: headFam, b: true }));
        return { rows: rm, sinkRows: sink, after: lead * 1.5 };
      }
      // classic
      var rc = [];
      if (label) {
        rc = rc.concat(headingRows([{ s: label }], { size: size * 0.95, align: 'center', fam: headFam, sc: true, ls: size * 0.14 }));
        rc.push({ h: lead * 0.5, items: [] });
      }
      rc = rc.concat(headingRows(titleRuns, { size: size * 1.85, align: 'center', fam: headFam }));
      // fio ornamental
      rc.push({ h: lead, items: [{ t: 'o', k: 'diamond', x: textW / 2, y: lead * 0.55, r: size * 0.2 }] });
      return { rows: rc, sinkRows: sink, after: lead * 2 };
    }

    /* ---------- páginas automáticas ---------- */
    function centerText(str, st, yy, o) {
      o = o || {};
      var lay = layoutParagraph([{ s: str }], { styler: styler, fam: st.fam, size: st.size, b: st.b, i: st.i, ls: st.ls, sc: st.sc, lead: o.lead || st.size * 1.2, width: o.width || textW * 0.92, align: 'center', indent: 0, hyph: false });
      var l2 = o.lead || st.size * 1.2, yy2 = yy;
      lay.lines.forEach(function (ln) {
        ln.frags.forEach(function (f) { curPage.items.push({ t: 't', x: f.x + (textW - (o.width || textW * 0.92)) / 2, y: yy2, s: f.text, st: f.st }); });
        yy2 += l2;
      });
      return yy2;
    }

    function buildHalfTitle() {
      var st = { fam: headFam, size: size * 1.8, b: false, i: false };
      centerText(vars.titulo || 'Sem título', st, textH * 0.36, { lead: size * 2.1 });
      pageHasContent = true;
    }

    function buildTitlePage() {
      var yy = textH * 0.13;
      if (vars.autor) centerText(vars.autor, { fam: headFam, size: size * 1.15, ls: size * 0.16, sc: true }, yy, { lead: size * 1.5 });
      var ts = Math.min(size * 3.0, 40);
      yy = textH * 0.34;
      var endY = centerText(vars.titulo || 'Sem título', { fam: headFam, size: ts, b: false }, yy, { lead: ts * 1.15 });
      if (vars.subtitulo) endY = centerText(vars.subtitulo, { fam: bodyFam, size: size * 1.2, i: true }, endY + size * 0.4, { lead: size * 1.6 });
      curPage.items.push({ t: 'o', k: 'diamond', x: textW / 2, y: endY + size * 1.2, r: size * 0.28 });
      var by = textH - size * 1.8;
      if (vars.ano) { centerText(vars.ano, { fam: bodyFam, size: size * 0.95 }, by, { lead: size * 1.3 }); by -= size * 1.5; }
      if (vars.cidade) { centerText(vars.cidade, { fam: bodyFam, size: size * 0.95 }, by, { lead: size * 1.3 }); by -= size * 1.5; }
      if (vars.editora) { centerText(vars.editora, { fam: bodyFam, size: size * 0.95, ls: size * 0.12, sc: true }, by, { lead: size * 1.3 }); }
      pageHasContent = true;
    }

    function buildTOC(part, K) {
      var depth = S.tocDepth || 1;
      var entries = [];
      var src = prevOutline || [];
      // monta lista a partir das partes (sempre) + títulos internos
      var partEntries = res._tocParts || [];
      (res._tocParts || []).forEach(function (pe) {
        entries.push({ level: 1, text: pe.text, page: pe.page });
        if (depth >= 2) {
          src.forEach(function (o) { if (o.partId === pe.partId && o.level >= 2 && o.level <= depth) entries.push({ level: o.level, text: o.text, page: o.page }); });
        }
      });
      var title = S.tocLabel || 'Sumário';
      var hr = headingRows([{ s: title }], { size: size * 1.6, align: S.headStyle === 'abnt' ? 'center' : 'center', fam: headFam, b: S.headStyle === 'abnt' });
      var sink = S.headStyle === 'abnt' ? 0 : Math.min(S.chapterSink != null ? S.chapterSink : 4, 5);
      y += sink * lead; flow(hr, { before: 0, after: lead * 2 });
      var numW = W(styler.get(bodyFam, size, {}), '000') + size * 0.3;
      entries.forEach(function (en) {
        var lvIndent = (en.level - 1) * size * 1.2;
        var fam = bodyFam, b = false, it2 = en.level === 3;
        var avail = textW - numW - lvIndent - size * 1.0;
        var lay = layoutParagraph([{ s: en.text }], { styler: styler, fam: fam, size: size, b: b, i: it2, lead: lead, width: avail, align: 'left', indent: 0, hyph: false });
        var rowsA = [];
        lay.lines.forEach(function (ln, li) {
          var its = ln.frags.map(function (f) { return { t: 't', x: f.x + lvIndent, y: bOff, s: f.text, st: f.st }; });
          if (li === lay.lines.length - 1) {
            var st = styler.get(bodyFam, size, {});
            var pn = String(en.page || '');
            var pnW = W(st, pn);
            its.push({ t: 't', x: textW - pnW, y: bOff, s: pn, st: st });
            var endX = (ln.frags.length ? ln.frags[ln.frags.length - 1].x + ln.frags[ln.frags.length - 1].w : 0) + lvIndent + size * 0.4;
            var dotSt = styler.get(bodyFam, size, { ls: size * 0.28 });
            var pitch = W(dotSt, '.');
            var rightEdge = textW - numW - size * 0.2;
            var cnt = Math.floor((rightEdge - endX) / pitch);
            if (cnt > 1) its.push({ t: 't', x: rightEdge - cnt * pitch, y: bOff, s: new Array(cnt + 1).join('.'), st: dotSt });
          }
          rowsA.push({ h: lead, items: its });
        });
        flow(rowsA, { before: en.level === 1 && S.tocDepth > 1 ? lead * 0.25 : 0, after: 0, minFirst: 1, minLast: 1 });
      });
      res.tocEntries = entries;
      res.tocSig = entries.map(function (e) { return e.text + '@' + e.page; });
    }

    /* =====================================================
       Percorre as partes
    ===================================================== */
    var tocParts = [];
    res._tocParts = null;
    // 1) lista prévia das partes para o sumário (usa páginas da passada anterior)
    var prevAnch = {};
    if (prevOutline) prevOutline.forEach(function (o) { if (o.level === 1) prevAnch[o.partId] = o.page; });
    var anchorsPrev = prevOutline && prevOutline._anchors || {};

    // contadores para rótulos
    var chapterNo = 0, h1No = 0;
    var firstBodyPage = null;
    var tocPartsList = [];
    book.parts.forEach(function (part) {
      var K = L.KINDS[part.kind] || L.KINDS.chapter;
      var inToc = part.opts && part.opts.inToc != null ? part.opts.inToc : K.toc;
      if (!inToc) return;
      var numbered = S.headingNumbering && K.number && !K.unnumbered;
      var label = '';
      if (K.counted && !S.headingNumbering) { /* calculado depois */ }
      tocPartsList.push(part);
    });
    // calcula rótulos
    var labelOf = {};
    var cn = 0, hn = 0;
    book.parts.forEach(function (part) {
      var K = L.KINDS[part.kind] || L.KINDS.chapter;
      if (S.headingNumbering && K.number && !K.unnumbered && !K.partTitle) { hn++; labelOf[part.id] = String(hn); }
      else if (K.counted) { cn++; labelOf[part.id] = L.fmtChapterLabel(cn, S.chapterLabel); labelOf[part.id + ':n'] = cn; }
    });
    res.labels = labelOf;
    var tocFrozen = (anchorsPrev && Object.keys(anchorsPrev).length) ? anchorsPrev : {};
    res._tocParts = tocPartsList.map(function (part) {
      var K = L.KINDS[part.kind] || L.KINDS.chapter;
      var lab = labelOf[part.id] || '';
      var txt = (part.title || K.name);
      var full = lab ? (S.chapterLabel === 'cap' && K.counted ? lab + '  ·  ' + txt : lab + '  ' + txt) : txt;
      if (K.counted && S.chapterLabel === 'cap') full = lab + ' — ' + txt;
      if (K.counted && S.chapterLabel === 'num') full = lab + '  ' + txt;
      var pg = tocFrozen[part.id];
      return { text: full, partId: part.id, page: pg ? displayNumber(pg) : '' };
    });

    function displayNumber(pageIdx) {
      if (S.numbering === 'restart' && tocFrozen.__firstBody) return Math.max(1, pageIdx - tocFrozen.__firstBody + 1);
      return pageIdx;
    }

    book.parts.forEach(function (part, pi) {
      var K = L.KINDS[part.kind] || L.KINDS.chapter;
      var popts = part.opts || {};
      partInfo = { id: part.id, kind: part.kind, zone: K.zone, title: part.title, K: K, opts: popts };
      var startOn = popts.startOn && popts.startOn !== 'auto' ? popts.startOn : (K.counted || part.kind === 'section' || part.kind === 'intro' || part.kind === 'conclusion' ? (S.chapterStartOn === 'odd' ? 'odd' : 'any') : K.startOn);
      if (K.zone === 'front' && K.startOn !== 'any' && S.chapterStartOn !== 'odd' && !K.auto && part.kind !== 'copyright' && part.kind !== 'dedication' && part.kind !== 'epigraph' && S.headStyle !== 'abnt') startOn = K.startOn;
      if (S.headStyle === 'abnt') startOn = 'any';
      startPart(startOn);
      curPage.part = partInfo;
      if (K.zone === 'body' && firstBodyPage == null && part.kind !== 'blank') { firstBodyPage = curPage.n; }
      res.anchors[part.id] = curPage.n;
      emptyFromBreak = false;

      if (part.kind === 'halftitle') { buildHalfTitle(); return; }
      if (part.kind === 'titlepage') { buildTitlePage(); return; }
      if (part.kind === 'toc') { buildTOC(part, K); return; }

      var blocks = replaceVars(L.parseBlocks(part.html));
      // remove parágrafos vazios finais
      while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].runs.length) blocks.pop();
      while (blocks.length && blocks[0].t === 'p' && !blocks[0].runs.length) blocks.shift();

      var numbered = S.headingNumbering && K.number && !K.unnumbered && !K.partTitle;
      if (numbered) { counters.h1++; counters.h2 = 0; counters.h3 = 0; }
      var label = labelOf[part.id] || '';
      var showTitle = K.title !== false && popts.titleVisible !== false;
      if (part.kind === 'section' && S.showTitleOnSection === false) showTitle = false;
      if (S.chapterLabel === 'none' && K.counted === true) label = '';
      var ctx = { opening: true, numbered: numbered };
      if (showTitle) {
        var titleRuns = [{ s: part.title || K.name }];
        if (K.plain && S.headStyle !== 'abnt') label = '';
        if (S.headStyle === 'abnt' && !numbered) { /* título centralizado em negrito, sem número */ }
        var op = openingRows(part, K, label, titleRuns, numbered);
        if (S.headStyle === 'abnt' && !numbered) {
          op.rows = headingRows([{ s: (part.title || K.name).toUpperCase() }], { size: size, b: true, align: 'center', fam: headFam });
        }
        var sinkRows = op.sinkRows;
        if (K.plain && S.headStyle !== 'abnt' && !K.partTitle) sinkRows = Math.min(sinkRows, 4);
        if (sinkRows > 0) { y += sinkRows * lead; pageHasContent = true; }
        var pn = curPage.n;
        flow(op.rows, { before: 0, after: op.after, unbreakable: true });
        pageHasContent = true;
        res.outline.push({ level: 1, text: part.title || K.name, page: pn, partId: part.id });
        prevAfter = op.after;
      }
      // alinhamento vertical (dedicatória etc.)
      if (K.vAlign && K.title === false) {
        var tmpPageCount = pages.length, pre = curPage.items.length, preY = y;
        var vAl = popts.vAlign || K.vAlign;
        // mede altura total
        var saveY = y;
        var measure = measureBlocks(blocks, K, ctx);
        if (measure < textH) {
          if (vAl === 'middle') y = Math.max(0, (textH - measure) / 2);
          else if (vAl === 'upper') y = Math.max(0, textH * 0.22);
          else if (vAl === 'bottom') y = Math.max(0, textH - measure);
          y = Math.round(y / lead) * lead;
          res.vOff[part.id] = y;
          pageHasContent = false; prevAfter = 0;
        }
      }
      layoutBlocks(blocks, part, K, ctx);
      pageHasContent = true;
    });

    function measureBlocks(blocks, K, ctx) {
      var total = 0;
      blocks.forEach(function (b) {
        if (!b.runs) return;
        var o = { align: b.align || K.align || S.align, hyph: false, indent: 0 };
        if (K.small) o.size = size * 0.85;
        if (K.italic || b.epi) o.i = true;
        var lay = layoutParagraph(b.runs, Object.assign({ styler: styler, fam: bodyFam, size: size, lead: lead, width: textW, indent: 0 }, o));
        total += lay.lines.length * lead + ((S.paraSpacing || 0) * lead);
      });
      return total;
    }

    // ---------- finaliza páginas ----------
    var firstBody = firstBodyPage || 1;
    res.anchors.__firstBody = firstBody;
    var headSt = styler.get(bodyFam, size * 0.82, { sc: true, ls: size * 0.08 });
    var headStI = styler.get(bodyFam, size * 0.85, { i: true });
    var numSt = styler.get(bodyFam, size * 0.95, {});
    var fx = function (n) { return S.mirror ? (n % 2 === 1 ? inner : outer) : inner; };
    var blankCount = 0;
    pages.forEach(function (pg) {
      var n = pg.n, K = pg.part && pg.part.K || {}, zone = pg.part && pg.part.zone;
      var isBlank = pg.kind === 'blank' || pg.kind === 'blank-user';
      if (isBlank) blankCount++;
      pg.recto = n % 2 === 1;
      pg.x0 = fx(n); pg.y0 = top;
      // regra de numeração
      var showNum = !isBlank && pg.part && K.number !== false && !(K.auto) && K.title !== false || false;
      var po = pg.part && pg.part.opts && pg.part.opts.showNumber;
      if (pg.part) {
        if (K.zone === 'front') showNum = !!K.number && !pg.opening || (!!K.number && S.openingNumber);
        else if (K.number === false) showNum = false;
        else showNum = !pg.opening || !!S.openingNumber;
        if (K.auto || pg.part.kind === 'copyright' || pg.part.kind === 'dedication' || pg.part.kind === 'epigraph' || pg.part.kind === 'colophon') showNum = false;
        if (S.headStyle === 'abnt' && K.zone === 'front') showNum = false;
        if (po === true) showNum = true; else if (po === false) showNum = false;
        if (pg.kind === 'blank-user') showNum = false;
      } else showNum = false;
      if (isBlank) showNum = false;
      pg.showNum = showNum;
      pg.num = S.numbering === 'restart' ? n - firstBody + 1 : n;
      // cabeçalho
      var showHead = S.runningHead && S.headerMode !== 'none' && showNum && !pg.opening && K.zone !== 'front';
      if (po === false) showHead = false;
      pg.header = null;
      if (showHead) {
        var txt;
        if (S.headerMode === 'chapter') txt = pg.recto ? (pg.part.title || '') : vars.titulo;
        else txt = pg.recto ? vars.titulo : vars.autor;
        if (txt) {
          var useSt = (S.headerMode === 'chapter' && pg.recto) ? headStI : headSt;
          var wTxt = W(useSt, txt);
          pg.header = { s: txt, st: useSt, x: pg.x0 + (textW - wTxt) / 2, y: top - Math.min(top * 0.42, lead * 1.4) };
        }
      }
      // número
      if (showNum && S.pageNumber !== 'none') {
        var s = String(pg.num), wN = W(numSt, s), px, py = ph - bottom * 0.5 + size * 0.3;
        if (S.pageNumber === 'center') px = pg.x0 + (textW - wN) / 2;
        else if (S.pageNumber === 'top-right') { px = pg.x0 + textW - wN; py = 20 * MM; }
        else px = pg.recto || !S.mirror ? pg.x0 + textW - wN : pg.x0;
        pg.number = { s: s, st: numSt, x: px, y: py };
      }
    });
    res.stats = { pages: pages.length, blank: blankCount, words: L.bookWords(book) };
    res.vars = vars;
    res.styler = styler;
    res.settings = { size: size, lead: lead, bodyFam: bodyFam, headFam: headFam };
    var anch = {}; Object.keys(res.anchors).forEach(function (k) { anch[k] = res.anchors[k]; });
    res.outline._anchors = anch;
    return res;
  }

})(Lauda);
