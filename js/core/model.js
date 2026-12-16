/* Lauda — modelo do livro: criação, HTML <-> blocos, variáveis */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';

  var uid = function () { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); };
  L.uid = uid;

  var ROMAN = function (n) {
    var m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']], s = '';
    m.forEach(function (p) { while (n >= p[0]) { s += p[1]; n -= p[0]; } });
    return s;
  };
  L.roman = ROMAN;

  /* ---------- Criação ---------- */
  L.newPart = function (kind, title, html) {
    var k = L.KINDS[kind] || L.KINDS.chapter;
    var p = { id: uid(), kind: kind, title: title != null ? title : k.name, html: html || '<p><br></p>', opts: {} };
    if (kind === 'copyright') p.html = L.COPYRIGHT_TEXT;
    if (kind === 'colophon') p.html = L.COLOPHON_TEXT;
    if (kind === 'about') p.html = L.ABOUT_TEXT;
    if (kind === 'ackback' || kind === 'acknowledgments') p.html = '<p class="ni"><br></p>';
    return p;
  };

  L.newBook = function (formatId, modelId, profile, title) {
    var f = L.formatById(formatId), m = L.modelById(modelId);
    profile = profile || {};
    var s = JSON.parse(JSON.stringify(L.DEFAULT_SETTINGS));
    s.margins = Object.assign({}, f.margins);
    s.size = f.size; s.lh = f.lh; s.indent = f.indent;
    var ms = JSON.parse(JSON.stringify(m.settings || {}));
    Object.keys(ms).forEach(function (k) { s[k] = ms[k]; });
    var b = {
      v: 1, id: uid(), formatId: f.id, modelId: m.id,
      created: Date.now(), updated: Date.now(),
      meta: {
        title: title || 'Sem título', subtitle: '', author: profile.name || '',
        rightsHolder: profile.legalName || '', year: String(new Date().getFullYear()), edition: '1ª edição',
        publisher: profile.publisher || '', city: profile.city || '', isbn: '',
        revisao: '', capa: '', ilustracao: '', diagramacao: '', language: 'pt-BR', description: '',
      },
      settings: s,
      parts: [],
      goal: { words: 0, daily: 500 },
      log: {},
    };
    m.front.forEach(function (k) { b.parts.push(L.newPart(k)); });
    var names = m.chapterNames || [];
    for (var i = 0; i < m.chapters; i++) {
      var kind = m.chapterKind;
      var t = names[i] || (m.chapterTitle ? m.chapterTitle + (m.chapters > 1 ? ' ' + (i + 1) : '') : (kind === 'chapter' ? 'Título do capítulo' : 'Título'));
      if (m.id === 'branco') t = 'Título';
      b.parts.push(L.newPart(kind, t));
    }
    m.back.forEach(function (k) { b.parts.push(L.newPart(k)); });
    return b;
  };

  /* ---------- Variáveis ---------- */
  L.varsFor = function (book, profile) {
    var m = book.meta, p = profile || {};
    var f = L.formatById(book.formatId);
    return {
      autor: m.author || p.name || '', titular: m.rightsHolder || p.legalName || m.author || p.name || '',
      titulo: m.title || '', subtitulo: m.subtitle || '', ano: m.year || '', edicao: m.edition || '',
      editora: m.publisher || p.publisher || '', cidade: m.city || p.city || '', isbn: m.isbn || '',
      revisao: m.revisao || '', capa: m.capa || '', ilustracao: m.ilustracao || '', diagramacao: m.diagramacao || '',
      email: p.email || '', site: p.site || '', bio: p.bio || '',
      fonte: book.settings.fontFamily, formato: f.short,
    };
  };

  var VAR_RE = /\{\{\s*([a-zA-Zçã]+)\s*\}\}/g;
  L.resolveText = function (str, vars) { return str.replace(VAR_RE, function (_, k) { return vars[k.toLowerCase()] != null ? vars[k.toLowerCase()] : ''; }); };
  L.hasVars = function (s) { VAR_RE.lastIndex = 0; return VAR_RE.test(s); };

  /* ---------- HTML -> blocos ---------- */
  var BLOCK_TAGS = { P: 1, DIV: 1, H1: 1, H2: 1, H3: 1, H4: 1, BLOCKQUOTE: 1, LI: 1, UL: 1, OL: 1, FIGURE: 1, HR: 1, PRE: 1, SECTION: 1, ARTICLE: 1 };

  function parseCss(style) {
    var o = {};
    (style || '').split(';').forEach(function (d) {
      var i = d.indexOf(':'); if (i < 0) return;
      o[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim();
    });
    return o;
  }

  function fontFromCss(v) {
    if (!v) return null;
    var f = v.split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (/^(serif|sans-serif|monospace|system-ui|inherit|initial)$/i.test(f)) return null;
    return f;
  }
  function sizeFromCss(v) {
    if (!v) return null;
    var m = /([\d.]+)\s*(pt|px)?/.exec(v); if (!m) return null;
    var n = parseFloat(m[1]); if (!isFinite(n)) return null;
    if (m[2] === 'px') n = n * 0.75;
    return Math.round(n * 10) / 10;
  }

  // Converte os filhos de um nó em "runs" inline
  function inlineRuns(node, st, out) {
    node.childNodes.forEach(function (c) {
      if (c.nodeType === 3) {
        var t = c.nodeValue.replace(/[​﻿]/g, '');
        if (t) out.push(Object.assign({ s: t }, st));
      } else if (c.nodeType === 1) {
        var tag = c.tagName;
        if (tag === 'BR') { out.push({ br: true }); return; }
        if (tag === 'IMG') return;
        if (BLOCK_TAGS[tag] && tag !== 'DIV') { inlineRuns(c, st, out); out.push({ br: true }); return; }
        var n = Object.assign({}, st);
        if (tag === 'B' || tag === 'STRONG') n.b = true;
        if (tag === 'I' || tag === 'EM' || tag === 'CITE') n.i = true;
        if (tag === 'U') n.u = true;
        if (tag === 'SUP') n.sup = true;
        if (tag === 'SUB') n.sub = true;
        if (tag === 'FONT') {
          if (c.getAttribute('face')) n.f = fontFromCss(c.getAttribute('face'));
        }
        var css = parseCss(c.getAttribute && c.getAttribute('style'));
        if (css['font-weight'] && (/bold/i.test(css['font-weight']) || parseInt(css['font-weight'], 10) >= 600)) n.b = true;
        if (css['font-weight'] && (/normal/i.test(css['font-weight']) || parseInt(css['font-weight'], 10) < 600)) n.b = false;
        if (/italic|oblique/i.test(css['font-style'] || '')) n.i = true;
        if (/normal/i.test(css['font-style'] || '')) n.i = false;
        if (/underline/i.test(css['text-decoration'] || css['text-decoration-line'] || '')) n.u = true;
        if (/small-caps/i.test(css['font-variant'] || css['font-variant-caps'] || '')) n.sc = true;
        if (css['font-family']) { var ff = fontFromCss(css['font-family']); if (ff) n.f = ff; }
        if (css['font-size']) { var z = sizeFromCss(css['font-size']); if (z) n.z = z; }
        if (c.classList && c.classList.contains('sc')) n.sc = true;
        inlineRuns(c, n, out);
      }
    });
  }

  function mergeRuns(runs) {
    var out = [];
    runs.forEach(function (r) {
      var last = out[out.length - 1];
      if (last && !r.br && !last.br && last.b === r.b && last.i === r.i && last.u === r.u && last.sc === r.sc && last.f === r.f && last.z === r.z && last.sup === r.sup && last.sub === r.sub) {
        last.s += r.s;
      } else out.push(Object.assign({}, r));
    });
    return out;
  }

  function normalizeRuns(runs) {
    // espaços HTML: colapsa sequências, apara bordas, normaliza NFC
    var res = [];
    runs.forEach(function (r) {
      if (r.br) { res.push(r); return; }
      var s = r.s.replace(/[ \t\r\n\f]+/g, ' ').normalize('NFC');
      var x = Object.assign({}, r); x.s = s; res.push(x);
    });
    res = mergeRuns(res);
    // remove espaço no início/fim de linhas
    var atStart = true;
    for (var i = 0; i < res.length; i++) {
      var r = res[i];
      if (r.br) { atStart = true; var p = res[i - 1]; if (p && !p.br) p.s = p.s.replace(/ +$/, ''); continue; }
      if (atStart) r.s = r.s.replace(/^ +/, '');
      if (r.s.length) atStart = false;
    }
    var l = res[res.length - 1]; if (l && !l.br) l.s = l.s.replace(/ +$/, '');
    // tira br finais e runs vazias
    while (res.length && (res[res.length - 1].br || res[res.length - 1].s === '')) res.pop();
    return res.filter(function (r) { return r.br || r.s !== ''; });
  }

  function alignOf(el) {
    var css = parseCss(el.getAttribute('style'));
    var a = (css['text-align'] || el.getAttribute('align') || '').toLowerCase();
    if (a === 'start') a = 'left'; if (a === 'end') a = 'right';
    return /^(left|right|center|justify)$/.test(a) ? a : '';
  }

  L.parseBlocks = function (html) {
    var doc = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    var root = doc.body, blocks = [];
    function pushPara(el, cls) {
      var runs = []; inlineRuns(el, {}, runs);
      runs = normalizeRuns(runs);
      var al = alignOf(el);
      var b = { t: 'p', runs: runs };
      if (al) b.align = al;
      if (cls) b.cls = cls;
      if (el.classList) {
        if (el.classList.contains('ni')) b.noindent = true;
        if (el.classList.contains('v')) b.verse = true;
        if (el.classList.contains('c')) { b.align = 'center'; b.noindent = true; }
        if (el.classList.contains('epi')) { b.epi = true; }
        if (el.classList.contains('dc')) b.dropcap = true;
        if (el.classList.contains('r')) { b.align = 'right'; b.noindent = true; }
      }
      blocks.push(b);
    }
    function walk(parent) {
      var loose = [];
      function flush() {
        if (loose.length) {
          var tmp = doc.createElement('p'); loose.forEach(function (n) { tmp.appendChild(n.cloneNode(true)); });
          var hasText = loose.some(function (n) { return (n.textContent || '').trim() || (n.nodeType === 1 && n.tagName === 'BR'); });
          if (hasText) pushPara(tmp);
          loose = [];
        }
      }
      parent.childNodes.forEach(function (n) {
        if (n.nodeType === 3) { loose.push(n); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName;
        if (!BLOCK_TAGS[tag]) { loose.push(n); return; }
        flush();
        if (tag === 'HR' || (n.classList && n.classList.contains('scene'))) { blocks.push({ t: 'scene' }); return; }
        if (n.classList && n.classList.contains('pb')) { blocks.push({ t: 'pb' }); return; }
        if (tag === 'FIGURE' || (n.classList && n.classList.contains('img'))) {
          var im = n.querySelector('img');
          if (im && im.getAttribute('src')) {
            var cap = n.querySelector('figcaption');
            blocks.push({ t: 'img', src: im.getAttribute('src'), w: parseFloat(n.getAttribute('data-w')) || 0.8, caption: cap ? cap.textContent.trim() : '', iid: n.getAttribute('data-iid') || '' });
          }
          return;
        }
        if (tag === 'H1' || tag === 'H2') { var r = []; inlineRuns(n, {}, r); blocks.push({ t: 'h', level: 2, runs: normalizeRuns(r), align: alignOf(n) }); return; }
        if (tag === 'H3' || tag === 'H4') { var r3 = []; inlineRuns(n, {}, r3); blocks.push({ t: 'h', level: 3, runs: normalizeRuns(r3), align: alignOf(n) }); return; }
        if (tag === 'BLOCKQUOTE') {
          var sub = n.querySelectorAll('p,div');
          if (sub.length) sub.forEach(function (p) { var r2 = []; inlineRuns(p, {}, r2); blocks.push({ t: 'q', runs: normalizeRuns(r2), align: alignOf(p) || alignOf(n) }); });
          else { var r1 = []; inlineRuns(n, {}, r1); blocks.push({ t: 'q', runs: normalizeRuns(r1), align: alignOf(n) }); }
          return;
        }
        if (tag === 'UL' || tag === 'OL') { n.querySelectorAll('li').forEach(function (li) { pushPara(li); }); return; }
        if (tag === 'DIV' && n.querySelector('p,h1,h2,h3,blockquote,div,figure')) { walk(n); return; }
        pushPara(n);
      });
      flush();
    }
    walk(root);
    // remove parágrafos vazios consecutivos nas pontas (mantém os do meio como espaço)
    return blocks;
  };

  /* ---------- blocos -> HTML canônico ---------- */
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  L.escapeHtml = esc;

  function runsHtml(runs) {
    return runs.map(function (r) {
      if (r.br) return '<br>';
      var h = esc(r.s), st = [];
      if (r.f) st.push('font-family:"' + r.f.replace(/"/g, '') + '"');
      if (r.z) st.push('font-size:' + r.z + 'pt');
      if (r.sc) h = '<span class="sc">' + h + '</span>';
      if (st.length) h = '<span style=\'' + st.join(';') + '\'>' + h + '</span>';
      if (r.u) h = '<u>' + h + '</u>';
      if (r.i) h = '<i>' + h + '</i>';
      if (r.b) h = '<b>' + h + '</b>';
      if (r.sup) h = '<sup>' + h + '</sup>';
      if (r.sub) h = '<sub>' + h + '</sub>';
      return h;
    }).join('') || '<br>';
  }

  L.blocksToHtml = function (blocks) {
    return blocks.map(function (b) {
      var al = b.align ? ' style="text-align:' + b.align + '"' : '';
      if (b.t === 'p') {
        var cls = [];
        if (b.noindent) cls.push('ni'); if (b.verse) cls.push('v'); if (b.epi) cls.push('epi'); if (b.dropcap) cls.push('dc');
        return '<p' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + al + '>' + runsHtml(b.runs) + '</p>';
      }
      if (b.t === 'h') return '<h' + b.level + al + '>' + runsHtml(b.runs) + '</h' + b.level + '>';
      if (b.t === 'q') return '<blockquote' + al + '>' + runsHtml(b.runs) + '</blockquote>';
      if (b.t === 'scene') return '<hr class="scene">';
      if (b.t === 'pb') return '<div class="pb" contenteditable="false"></div>';
      if (b.t === 'img') return '<figure class="img" contenteditable="false" data-w="' + b.w + '"' + (b.iid ? ' data-iid="' + b.iid + '"' : '') + '><img src="' + b.src + '">' + (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '</figure>';
      return '';
    }).join('');
  };

  L.cleanHtml = function (html) { return L.blocksToHtml(L.parseBlocks(html)); };

  /* ---------- Utilidades ---------- */
  L.plainText = function (html) {
    return L.parseBlocks(html).map(function (b) {
      if (!b.runs) return '';
      return b.runs.map(function (r) { return r.br ? '\n' : r.s; }).join('');
    }).join('\n');
  };

  L.countWords = function (html) {
    var t = L.plainText(html);
    var m = t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu);
    return m ? m.length : 0;
  };

  L.bookWords = function (book) {
    return book.parts.reduce(function (a, p) {
      var k = L.KINDS[p.kind] || {};
      if (k.auto || p.kind === 'copyright' || p.kind === 'colophon') return a;
      return a + L.countWords(p.html || '');
    }, 0);
  };

  // Numeração e rótulos
  L.partLabel = function (book, part, idx, counters) {
    return counters.label;
  };

  L.fmtChapterLabel = function (n, style) {
    if (style === 'cap') return 'Capítulo ' + n;
    if (style === 'num') return String(n);
    if (style === 'roman') return ROMAN(n);
    return '';
  };

})(Lauda);
