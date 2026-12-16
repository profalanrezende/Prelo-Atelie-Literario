/* Lauda — exportação em DOCX formatado (OOXML escrito à mão, com fontes incorporadas) */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var F = L.Fonts;
  var DOCX = (L.DOCX = {});
  var enc = new TextEncoder();

  function esc(s) {
    return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  var tw = function (pt) { return Math.round(pt * 20); };
  var hp = function (pt) { return Math.max(2, Math.round(pt * 2)); };

  function b64bytes(dataUrl) {
    var i = dataUrl.indexOf(','), bin = atob(dataUrl.slice(i + 1)), u = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return u;
  }

  /* ---------- runs ---------- */
  function rPr(o) {
    var x = '';
    if (o.font) x += '<w:rFonts w:ascii="' + esc(o.font) + '" w:hAnsi="' + esc(o.font) + '" w:cs="' + esc(o.font) + '" w:eastAsia="' + esc(o.font) + '"/>';
    if (o.b) x += '<w:b/><w:bCs/>';
    if (o.i) x += '<w:i/><w:iCs/>';
    if (o.sc) x += '<w:smallCaps/>';
    if (o.ls) x += '<w:spacing w:val="' + tw(o.ls) + '"/>';
    if (o.pos) x += '<w:position w:val="' + Math.round(o.pos * 2) + '"/>';
    if (o.size) x += '<w:sz w:val="' + hp(o.size) + '"/><w:szCs w:val="' + hp(o.size) + '"/>';
    if (o.u) x += '<w:u w:val="single"/>';
    if (o.sup) x += '<w:vertAlign w:val="superscript"/>';
    if (o.sub) x += '<w:vertAlign w:val="subscript"/>';
    return x ? '<w:rPr>' + x + '</w:rPr>' : '';
  }
  function run(text, o) { return '<w:r>' + rPr(o || {}) + '<w:t xml:space="preserve">' + esc(text) + '</w:t></w:r>'; }

  function runsXml(runs, base, S, o) {
    o = o || {};
    var scLeft = o.scWords || 0, words = 0, out = '';
    runs.forEach(function (r) {
      if (r.br) { out += '<w:r><w:br/></w:r>'; return; }
      var fo = {
        font: (r.f && F.exists(r.f)) ? r.f : null,
        b: base.b || r.b, i: base.i ? !r.i : r.i, u: r.u, sc: r.sc, size: r.z || null, sup: r.sup, sub: r.sub,
      };
      if (base.size && !fo.size) fo.size = base.size;
      if (base.font && !fo.font) fo.font = base.font;
      if (base.sc) fo.sc = true;
      if (base.ls) fo.ls = base.ls;
      if (scLeft > 0 && !fo.sc) {
        // pinta as primeiras palavras em versaletes
        var parts = r.s.split(/( +)/), buf = '', bufSc = null, res = '';
        function flushBuf() { if (buf) { res += run(buf, Object.assign({}, fo, { sc: bufSc })); buf = ''; } }
        parts.forEach(function (p) {
          var isSp = /^ +$/.test(p), want = scLeft > 0;
          if (bufSc !== want) { flushBuf(); bufSc = want; }
          buf += p;
          if (!isSp && p) { if (scLeft > 0) { scLeft--; } }
        });
        flushBuf();
        out += res;
      } else out += run(r.s, fo);
    });
    return out;
  }

  /* ---------- parágrafos ---------- */
  function para(o) {
    var p = '';
    if (o.style) p += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.keepNext) p += '<w:keepNext/>';
    if (o.keepLines) p += '<w:keepLines/>';
    if (o.pageBreakBefore) p += '<w:pageBreakBefore/>';
    if (o.frame) p += o.frame;
    if (o.tabs) p += o.tabs;
    if (o.noHyph) p += '<w:suppressAutoHyphens/>';
    if (o.spacing) p += o.spacing;
    if (o.ind) p += o.ind;
    if (o.jc) p += '<w:jc w:val="' + o.jc + '"/>';
    if (o.outline != null) p += '<w:outlineLvl w:val="' + o.outline + '"/>';
    if (o.sect) p += o.sect;
    return '<w:p>' + (p ? '<w:pPr>' + p + '</w:pPr>' : '') + (o.content || '') + '</w:p>';
  }
  function spacing(before, after, line, rule) {
    var s = '<w:spacing';
    if (before != null) s += ' w:before="' + tw(before) + '"';
    if (after != null) s += ' w:after="' + tw(after) + '"';
    if (line != null) s += ' w:line="' + tw(line) + '" w:lineRule="' + (rule || 'exact') + '"';
    return s + '/>';
  }
  var JC = { left: 'left', right: 'right', center: 'center', justify: 'both' };

  /* ---------- principal ---------- */
  DOCX.buildSync = function (book, profile, layout, images, opts) {
    opts = opts || {};
    var S = book.settings, fmt = L.formatById(book.formatId), MM = L.MM;
    var vars = layout.vars, G = layout.geom;
    var bodyFam = layout.settings.bodyFam, headFam = layout.settings.headFam;
    var size = S.size, lead = G.lead;
    var W = Math.round(fmt.w * MM * 20), H = Math.round(fmt.h * MM * 20);
    var mg = S.margins;
    var textWpt = G.textW;
    var rels = [], relId = 0, mediaFiles = {}, mediaCount = 0, mediaMap = {};
    function addRel(type, target) { relId++; rels.push('<Relationship Id="rId' + relId + '" Type="' + type + '" Target="' + target + '"/>'); return 'rId' + relId; }
    var RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
    // relações fixas
    var rStyles = addRel(RT + 'styles', 'styles.xml');
    var rSettings = addRel(RT + 'settings', 'settings.xml');
    var rFontTable = addRel(RT + 'fontTable', 'fontTable.xml');

    /* ----- cabeçalhos e rodapés ----- */
    var hfParts = [];   // {name, xml}
    var hfCache = {};
    function hfPart(kind, inner) {
      var key = kind + '|' + inner;
      if (hfCache[key]) return hfCache[key];
      var name = (kind === 'h' ? 'header' : 'footer') + (hfParts.length + 1) + '.xml';
      var tag = kind === 'h' ? 'w:hdr' : 'w:ftr';
      var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><' + tag + ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + (inner || '<w:p><w:pPr><w:pStyle w:val="' + (kind === 'h' ? 'Header' : 'Footer') + '"/></w:pPr></w:p>') + '</' + tag + '>';
      hfParts.push({ name: name, xml: xml });
      var id = addRel(RT + (kind === 'h' ? 'header' : 'footer'), name);
      hfCache[key] = id;
      return id;
    }
    function pageFieldRuns() { return '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>'; }
    function hfPara(style, jc, content) { return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/><w:jc w:val="' + jc + '"/></w:pPr>' + content + '</w:p>'; }
    function textHead(txt, italic) { return '<w:r>' + rPr({ sc: !italic, i: italic, size: size * 0.82, ls: italic ? 0 : size * 0.08 }) + '<w:t xml:space="preserve">' + esc(txt) + '</w:t></w:r>'; }

    function refsFor(mode) {
      // mode: {none:true} | {head:{odd,even}, foot:{odd,even}, first:{head,foot}}
      var x = '';
      function ref(t, kind, inner) { x += '<w:' + (kind === 'h' ? 'headerReference' : 'footerReference') + ' w:type="' + t + '" r:id="' + hfPart(kind, inner) + '"/>'; }
      var m = mode;
      ref('default', 'h', m.hOdd); ref('even', 'h', m.hEven); ref('first', 'h', m.hFirst);
      ref('default', 'f', m.fOdd); ref('even', 'f', m.fEven); ref('first', 'f', m.fFirst);
      return x;
    }
    var EMPTY = { hOdd: '', hEven: '', hFirst: '', fOdd: '', fEven: '', fFirst: '' };
    function modeFor(part, K, showNums) {
      if (!showNums) return EMPTY;
      var m = { hOdd: '', hEven: '', hFirst: '', fOdd: '', fEven: '', fFirst: '' };
      var pn = S.pageNumber;
      var openNum = !!S.openingNumber;
      if (pn === 'top-right') {
        var h = hfPara('Header', 'right', pageFieldRuns());
        m.hOdd = h; m.hEven = h; m.hFirst = openNum ? h : '';
      } else if (pn !== 'none') {
        var fo = hfPara('Footer', pn === 'center' || !S.mirror ? (pn === 'center' ? 'center' : 'right') : 'right', pageFieldRuns());
        var fe = hfPara('Footer', pn === 'center' ? 'center' : (S.mirror ? 'left' : 'right'), pageFieldRuns());
        m.fOdd = fo; m.fEven = fe; m.fFirst = openNum ? fo : '';
      }
      if (S.runningHead && S.headerMode !== 'none' && K.zone !== 'front') {
        var odd, even;
        if (S.headerMode === 'chapter') { odd = part.title || ''; even = vars.titulo; }
        else { odd = vars.titulo; even = vars.autor; }
        m.hOdd = hfPara('Header', 'center', textHead(odd, S.headerMode === 'chapter'));
        m.hEven = hfPara('Header', 'center', textHead(even, false));
      }
      return m;
    }

    /* ----- imagens ----- */
    function imageRun(b) {
      var bytes = images[b.src]; if (!bytes) return '';
      var name = mediaMap[b.src];
      if (!name) { mediaCount++; name = 'image' + mediaCount + '.jpg'; mediaMap[b.src] = name; mediaFiles['word/media/' + name] = bytes; mediaMap[b.src + '#id'] = addRel(RT + 'image', 'media/' + name); }
      var dim = L.Typeset.imageSize(b.src);
      var w = textWpt * Math.min(1, Math.max(0.1, b.w || 0.8)), h = w * dim.h / dim.w;
      var maxH = G.textH - lead * 2; if (h > maxH) { h = maxH; w = h * dim.w / dim.h; }
      var cx = Math.round(w * 12700), cy = Math.round(h * 12700), id = mediaCount + 100;
      return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="Imagem ' + id + '" descr="' + esc(b.caption || 'Imagem') + '"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + id + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + mediaMap[b.src + '#id'] + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    }

    /* ----- seções ----- */
    function sectPr(part, K, mode, startType, o) {
      var x = refsFor(mode);
      x += '<w:type w:val="' + startType + '"/>';
      x += '<w:pgSz w:w="' + W + '" w:h="' + H + '"/>';
      x += '<w:pgMar w:top="' + tw(mg.top * MM) + '" w:right="' + tw(mg.outer * MM) + '" w:bottom="' + tw(mg.bottom * MM) + '" w:left="' + tw(mg.inner * MM) + '" w:header="' + tw(Math.max(10, mg.top * MM * 0.55)) + '" w:footer="' + tw(Math.max(10, mg.bottom * MM * 0.5)) + '" w:gutter="0"/>';
      if (o.restart) x += '<w:pgNumType w:start="1"/>';
      if (o.vAlign) x += '<w:vAlign w:val="' + o.vAlign + '"/>';
      x += '<w:titlePg/>';
      return '<w:sectPr>' + x + '</w:sectPr>';
    }

    /* ----- construção do corpo ----- */
    var body = '', counters = { h1: 0, h2: 0, h3: 0 };
    var outlineByPart = {};
    layout.outline.forEach(function (o) { (outlineByPart[o.partId] = outlineByPart[o.partId] || []).push(o); });
    var firstBodySeen = false;
    var tocEntries = [];

    function tocPara(en, first, last) {
      var lvl = Math.min(3, en.level);
      var t = '<w:pPr><w:pStyle w:val="TOC' + lvl + '"/><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="' + tw(textWpt) + '"/></w:tabs></w:pPr>';
      var c = '';
      if (first) c += '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-' + Math.max(1, S.tocDepth || 1) + '" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>';
      c += '<w:r><w:t xml:space="preserve">' + esc(en.text) + '</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>' + esc(String(en.page)) + '</w:t></w:r>';
      if (last) c += '<w:r><w:fldChar w:fldCharType="end"/></w:r>';
      return '<w:p>' + t + c + '</w:p>';
    }

    var parts = book.parts, nParts = parts.length;
    var restartDone = false;
    parts.forEach(function (part, idx) {
      var K = L.KINDS[part.kind] || L.KINDS.chapter, popts = part.opts || {};
      var paras = [];
      var startOn = layoutStartOn(part, K);
      var startType = startOn === 'odd' ? 'oddPage' : startOn === 'even' ? 'evenPage' : 'nextPage';
      if (idx === 0) startType = startOn === 'odd' ? 'oddPage' : 'nextPage';
      var showNums = partShowsNumbers(part, K);
      var vAlign = null;

      if (part.kind === 'halftitle') {
        paras.push(para({ style: 'TitleNoToc', jc: 'center', spacing: spacing(Math.max(0, G.textH * 0.36 - size * 2), 0, size * 2.1), content: run(vars.titulo || 'Sem título', { font: headFam, size: size * 1.8 }) }));
      } else if (part.kind === 'titlepage') {
        var th = G.textH;
        if (vars.autor) paras.push(para({ jc: 'center', spacing: spacing(th * 0.12, 0, size * 1.5), content: run(vars.autor, { font: headFam, size: size * 1.15, sc: true, ls: size * 0.16 }) }));
        var ts = Math.min(size * 3, 40);
        paras.push(para({ jc: 'center', spacing: spacing(th * 0.2, 0, ts * 1.2), content: run(vars.titulo || 'Sem título', { font: headFam, size: ts }) }));
        if (vars.subtitulo) paras.push(para({ jc: 'center', spacing: spacing(size * 0.6, 0, size * 1.6), content: run(vars.subtitulo, { font: bodyFam, size: size * 1.2, i: true }) }));
        var rest = [];
        if (vars.editora) rest.push(run(vars.editora, { font: bodyFam, size: size * 0.95, sc: true, ls: size * 0.12 }));
        var first = true;
        [vars.editora ? vars.editora : null, vars.cidade, vars.ano].forEach(function (t, i) {
          if (!t) return;
          var isFirst = first; first = false;
          paras.push(para({ jc: 'center', spacing: spacing(isFirst ? th * 0.2 : 0, 0, size * 1.4), content: run(t, { font: bodyFam, size: size * 0.95, sc: i === 0, ls: i === 0 ? size * 0.12 : 0 }) }));
        });
      } else if (part.kind === 'toc') {
        paras.push(para({ style: 'TOCHeading', spacing: spacing((S.chapterSink != null && S.headStyle !== 'abnt' ? Math.min(S.chapterSink, 5) : 0) * lead, lead * 2, null), content: run(S.tocLabel || 'Sumário', {}) }));
        var te = layout.tocEntries || [];
        te.forEach(function (en, i) { paras.push(tocPara(en, i === 0, i === te.length - 1)); });
        if (!te.length) paras.push(para({ content: '' }));
      } else {
        var blocks = replaceVarsBlocks(L.parseBlocks(part.html), vars);
        while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].runs.length) blocks.pop();
        while (blocks.length && blocks[0].t === 'p' && !blocks[0].runs.length) blocks.shift();
        var label = layout.labels[part.id] || '';
        var numbered = S.headingNumbering && K.number && !K.unnumbered && !K.partTitle;
        if (numbered) { counters.h1++; counters.h2 = 0; counters.h3 = 0; }
        var showTitle = K.title !== false && popts.titleVisible !== false;
        if (part.kind === 'section' && S.showTitleOnSection === false) showTitle = false;
        if (S.chapterLabel === 'none' && K.counted) label = '';
        if (K.plain && S.headStyle !== 'abnt') label = '';
        var sink = (S.chapterSink != null ? S.chapterSink : 6) * lead;
        if (K.plain && S.headStyle !== 'abnt' && !K.partTitle) sink = Math.min(sink, 4 * lead);
        var inToc = popts.inToc != null ? popts.inToc : K.toc;
        var hStyle = inToc ? 'Heading1' : 'TitleNoToc';
        if (showTitle) {
          var tt = part.title || K.name;
          if (K.partTitle) {
            paras.push(para({ style: hStyle, jc: 'center', spacing: spacing(Math.max(0, G.textH * 0.4), 0, null, 'auto'), content: run(tt, { font: headFam, size: size * 2.2 }) }));
          } else if (S.headStyle === 'abnt') {
            var lab2 = numbered ? label + '  ' : '';
            paras.push(para({ style: hStyle, jc: numbered ? 'left' : 'center', spacing: spacing(0, lead, lead), content: run(lab2 + tt.toUpperCase(), { font: headFam, size: size, b: true }) }));
          } else {
            var align = S.headStyle === 'classic' ? 'center' : 'left';
            var sp0 = sink;
            if (label) {
              var big = (S.headStyle === 'modern') && (/^\d+$/.test(label) || /^[IVXLC]+$/.test(label));
              paras.push(para({ style: 'ChapterLabel', jc: align, keepNext: true, spacing: spacing(sp0, lead * 0.5, null, 'auto'), content: big ? run(label, { font: headFam, size: size * 3.4 }) : run(label, { font: headFam, size: size * 0.95, sc: true, ls: S.headStyle === 'classic' ? size * 0.14 : size * 0.08 }) }));
              sp0 = 0;
            }
            var tsz = S.headStyle === 'classic' ? size * 1.85 : S.headStyle === 'modern' ? size * 1.9 : size * 1.5;
            paras.push(para({ style: hStyle, jc: align, keepNext: true, spacing: spacing(sp0, lead * (S.headStyle === 'classic' ? 1 : 1.5), tsz * 1.2, 'exact'), content: run(tt, { font: headFam, size: tsz, b: S.headStyle !== 'classic' }) }));
            if (S.headStyle === 'classic') paras.push(para({ jc: 'center', keepNext: true, spacing: spacing(0, lead * 1.5, lead), content: run('◆', { font: bodyFam, size: size * 0.5 }) }));
          }
        } else if (sink > 0 && !K.small) {
          /* sem título: nada */
        }
        // dedicatória etc.: deslocamento vertical
        var vOffPt = K.vAlign && K.title === false ? (layout.vOff[part.id] || 0) : 0;
        var firstPara = true, anyText = false;
        blocks.forEach(function (b) {
          if (b.t === 'pb') { paras.push(para({ content: '<w:r><w:br w:type="page"/></w:r>' })); firstPara = true; return; }
          if (b.t === 'scene') {
            var sc = { dots: '•   •   •', diamond: '◆', rule: '———', stars: '*   *   *', blank: ' ' }[S.scene || 'dots'];
            paras.push(para({ jc: 'center', spacing: spacing(lead * 0.5, lead * 0.5, lead), content: run(sc, { font: bodyFam, size: size * (S.scene === 'diamond' ? 0.6 : 1) }) })); firstPara = true; return;
          }
          if (b.t === 'img') {
            paras.push(para({ jc: 'center', keepNext: !!b.caption, spacing: spacing(lead * 0.5, b.caption ? 2 : lead * 0.5, null, 'auto'), content: imageRun(b) }));
            if (b.caption) paras.push(para({ jc: 'center', spacing: spacing(0, lead * 0.5, lead), content: run(b.caption, { font: bodyFam, size: size * 0.88, i: true }) }));
            firstPara = true; return;
          }
          if (b.t === 'h') {
            var hs = S.headStyle, lvl = b.level, hsize, hb = true, hi = false, al = 'left';
            if (hs === 'classic') { hsize = lvl === 2 ? size * 1.25 : size; hb = false; hi = lvl === 3; al = 'center'; }
            else if (hs === 'modern') { hsize = lvl === 2 ? size * 1.3 : size * 1.1; }
            else if (hs === 'abnt') { hsize = size; hb = lvl !== 3; }
            else { hsize = lvl === 2 ? size * 1.15 : size; hb = lvl === 2; hi = lvl === 3; }
            var runsH = b.runs.slice();
            if (S.headingNumbering && numbered) {
              var lb;
              if (lvl === 2) { counters.h2++; counters.h3 = 0; lb = counters.h1 + '.' + counters.h2; } else { counters.h3++; lb = counters.h1 + '.' + counters.h2 + '.' + counters.h3; }
              runsH = [{ s: lb + '  ' }].concat(runsH);
            }
            paras.push(para({ style: lvl === 2 ? 'Heading2' : 'Heading3', jc: JC[b.align] || al, keepNext: true, spacing: spacing(lead * (lvl === 2 ? 1.5 : 1), lead * 0.5, Math.ceil(hsize * 1.18 / lead) * lead), content: runsXml(runsH, { font: headFam, size: hsize, b: hb, i: hi }, S) }));
            firstPara = true; return;
          }
          if (!b.runs.length) { paras.push(para({ spacing: spacing(0, 0, lead), content: '' })); return; }
          var isQ = b.t === 'q';
          var al2 = b.align || (b.verse ? 'left' : K.align || S.align);
          var po = { jc: JC[al2] };
          var base = { font: bodyFam, size: isQ ? size * 0.93 : (K.small ? size * 0.85 : size), i: !!(K.italic || b.epi) };
          var scW = 0;
          if (isQ) {
            po.style = 'Citacao';
            po.ind = '<w:ind w:left="' + tw((S.quoteIndent != null ? S.quoteIndent : (S.headStyle === 'abnt' ? 40 : 8)) * MM) + '" w:firstLine="0"/>';
            po.spacing = spacing(lead * 0.5, lead * 0.5, lead);
          } else {
            var noInd = firstPara || b.noindent || b.verse || al2 === 'center' || al2 === 'right' || K.align || S.indent === 0;
            if (b.verse) po.style = 'Verso';
            else if (noInd) po.style = 'SemRecuo';
            po.spacing = spacing(0, (S.paraSpacing || 0) * lead, lead);
            if (al2 !== 'justify') po.noHyph = true;
            if (!anyText && !K.title === false) { /* nada */ }
            if (layout.scWords[part.id] && !anyText) scW = layout.scWords[part.id];
          }
          // capitular
          var dropWanted = !isQ && !K.align && (b.dropcap || (S.dropCap && firstPara && !anyText));
          if (dropWanted && b.runs[0] && !b.runs[0].br && /^\p{L}/u.test(b.runs[0].s)) {
            var ch = String.fromCodePoint(b.runs[0].s.codePointAt(0));
            var nlines = S.dropCapLines || 3;
            var bodySt = layout.styler.get(bodyFam, size, {});
            var wantH = (nlines - 1) * lead + bodySt.e.capH * size;
            var dsize = wantH / bodySt.e.capH;
            var rest = b.runs.slice(); rest[0] = Object.assign({}, rest[0], { s: rest[0].s.slice(ch.length) });
            if (!rest[0].s) rest.shift();
            paras.push(para({ keepNext: true, frame: '<w:framePr w:dropCap="drop" w:lines="' + nlines + '" w:wrap="around" w:vAnchor="text" w:hAnchor="text"/>', spacing: '<w:spacing w:before="0" w:after="0" w:line="' + tw(nlines * lead) + '" w:lineRule="exact"/>', content: run(ch, { font: bodyFam, size: dsize, pos: -(nlines - 1) * lead * 0.5 * 0.55 }) }));
            po.style = 'SemRecuo';
            paras.push(para(Object.assign(po, { content: runsXml(rest, base, S, { scWords: 0 }) })));
          } else {
            po.content = runsXml(b.runs, base, S, { scWords: scW });
            paras.push(para(po));
          }
          firstPara = isQ; anyText = true;
        });
        if (!paras.length) paras.push(para({ content: '' }));
        if (vOffPt > 0 && !showTitle) {
          paras[0] = paras[0].replace(/<w:spacing [^>]*\/>/, function (m) { return m.replace(/w:before="\d+"/, 'w:before="' + tw(vOffPt) + '"'); });
        }
      }

      // numeração reiniciada
      var restart = false;
      if (S.numbering === 'restart' && K.zone === 'body' && !restartDone && part.kind !== 'blank') { restart = true; restartDone = true; }
      var mode = modeFor(part, K, showNums);
      var sect = sectPr(part, K, mode, startType, { restart: restart, vAlign: vAlign });
      // injeta sectPr no último parágrafo
      var last = paras.pop();
      last = last.replace(/<w:p>(<w:pPr>)?/, function (m, g) { return g ? '<w:p><w:pPr>' : '<w:p><w:pPr>'; });
      if (/<\/w:pPr>/.test(last)) last = last.replace('</w:pPr>', sect + '</w:pPr>');
      else last = last.replace('<w:p><w:pPr>', '<w:p><w:pPr>' + sect + '</w:pPr>');
      paras.push(last);
      body += paras.join('');
    });

    function layoutStartOn(part, K) {
      var popts = part.opts || {};
      if (popts.startOn && popts.startOn !== 'auto') return popts.startOn;
      if (S.headStyle === 'abnt') return 'any';
      if (K.counted || part.kind === 'section' || part.kind === 'intro' || part.kind === 'conclusion') return S.chapterStartOn === 'odd' ? 'odd' : 'any';
      return K.startOn;
    }
    function partShowsNumbers(part, K) {
      var po = part.opts && part.opts.showNumber;
      var show;
      if (K.zone === 'front') show = !!K.number;
      else show = K.number !== false;
      if (K.auto || ['copyright', 'dedication', 'epigraph', 'colophon', 'blank'].indexOf(part.kind) >= 0) show = false;
      if (S.headStyle === 'abnt' && K.zone === 'front') show = false;
      if (po === true) show = true; else if (po === false) show = false;
      return show;
    }
    function replaceVarsBlocks(blocks, vars) {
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
        if (!empty) out.push(nb);
      });
      return out;
    }

    /* ----- styles.xml ----- */
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
    function fontsAttr(f) { return '<w:rFonts w:ascii="' + esc(f) + '" w:hAnsi="' + esc(f) + '" w:cs="' + esc(f) + '" w:eastAsia="' + esc(f) + '"/>'; }
    function stl(id, name, basedOn, ppr, rpr, extra) {
      return '<w:style w:type="paragraph" w:styleId="' + id + '"' + (id === 'Normal' ? ' w:default="1"' : '') + '><w:name w:val="' + name + '"/>' + (basedOn ? '<w:basedOn w:val="' + basedOn + '"/>' : '') + (extra || '') + '<w:qFormat/>' + (ppr ? '<w:pPr>' + ppr + '</w:pPr>' : '') + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + '</w:style>';
    }
    var jcBody = JC[S.align] || 'both';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '>' +
      '<w:docDefaults><w:rPrDefault><w:rPr>' + fontsAttr(bodyFam) + '<w:sz w:val="' + hp(size) + '"/><w:szCs w:val="' + hp(size) + '"/><w:lang w:val="pt-BR" w:eastAsia="pt-BR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:widowControl/><w:spacing w:after="0" w:line="' + tw(lead) + '" w:lineRule="exact"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      stl('Normal', 'Normal', null, '<w:widowControl/><w:spacing w:before="0" w:after="' + tw((S.paraSpacing || 0) * lead) + '" w:line="' + tw(lead) + '" w:lineRule="exact"/><w:ind w:firstLine="' + tw((S.indent || 0) * MM) + '"/><w:jc w:val="' + jcBody + '"/>', fontsAttr(bodyFam) + '<w:sz w:val="' + hp(size) + '"/><w:szCs w:val="' + hp(size) + '"/>') +
      stl('SemRecuo', 'Sem recuo', 'Normal', '<w:ind w:firstLine="0"/>', '') +
      stl('Verso', 'Verso', 'Normal', '<w:suppressAutoHyphens/><w:ind w:firstLine="0"/><w:jc w:val="left"/>', '') +
      stl('Citacao', 'Citação', 'Normal', '<w:spacing w:before="' + tw(lead * 0.5) + '" w:after="' + tw(lead * 0.5) + '" w:line="' + tw(lead) + '" w:lineRule="exact"/><w:ind w:left="' + tw((S.quoteIndent != null ? S.quoteIndent : (S.headStyle === 'abnt' ? 40 : 8)) * MM) + '" w:firstLine="0"/>', '<w:sz w:val="' + hp(size * 0.93) + '"/><w:szCs w:val="' + hp(size * 0.93) + '"/>') +
      stl('Heading1', 'heading 1', 'Normal', '<w:keepNext/><w:keepLines/><w:suppressAutoHyphens/><w:spacing w:before="0" w:after="' + tw(lead) + '"/><w:ind w:firstLine="0"/><w:jc w:val="' + (S.headStyle === 'classic' ? 'center' : 'left') + '"/><w:outlineLvl w:val="0"/>', fontsAttr(headFam) + '<w:sz w:val="' + hp(size * 1.85) + '"/>') +
      stl('Heading2', 'heading 2', 'Normal', '<w:keepNext/><w:keepLines/><w:suppressAutoHyphens/><w:ind w:firstLine="0"/><w:outlineLvl w:val="1"/>', fontsAttr(headFam)) +
      stl('Heading3', 'heading 3', 'Normal', '<w:keepNext/><w:keepLines/><w:suppressAutoHyphens/><w:ind w:firstLine="0"/><w:outlineLvl w:val="2"/>', fontsAttr(headFam)) +
      stl('TitleNoToc', 'Título (fora do sumário)', 'Normal', '<w:keepNext/><w:suppressAutoHyphens/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', fontsAttr(headFam)) +
      stl('ChapterLabel', 'Rótulo de capítulo', 'Normal', '<w:keepNext/><w:suppressAutoHyphens/><w:ind w:firstLine="0"/>', fontsAttr(headFam)) +
      stl('TOCHeading', 'Título do sumário', 'Normal', '<w:keepNext/><w:suppressAutoHyphens/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', fontsAttr(headFam) + '<w:sz w:val="' + hp(size * 1.6) + '"/>') +
      [1, 2, 3].map(function (n) { return stl('TOC' + n, 'toc ' + n, 'Normal', '<w:suppressAutoHyphens/><w:ind w:left="' + tw((n - 1) * size * 1.2) + '" w:firstLine="0"/><w:jc w:val="left"/>', n === 3 ? '<w:i/>' : ''); }).join('') +
      stl('Header', 'header', 'Normal', '<w:suppressAutoHyphens/><w:ind w:firstLine="0"/>', '') +
      stl('Footer', 'footer', 'Normal', '<w:suppressAutoHyphens/><w:ind w:firstLine="0"/>', '<w:sz w:val="' + hp(size * 0.95) + '"/>') +
      '</w:styles>';

    /* ----- settings.xml ----- */
    var settings = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ' + NS + '>' +
      (opts.embedFonts !== false ? '<w:embedTrueTypeFonts/>' : '') +
      (S.mirror ? '<w:mirrorMargins/>' : '') +
      '<w:defaultTabStop w:val="709"/>' +
      (S.hyphenate ? '<w:autoHyphenation/><w:consecutiveHyphenLimit w:val="2"/>' : '') +
      '<w:evenAndOddHeaders/>' +
      '<w:characterSpacingControl w:val="doNotCompress"/>' +
      '<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat>' +
      '<w:themeFontLang w:val="pt-BR"/></w:settings>';

    /* ----- fontes incorporadas ----- */
    var fontFiles = {}, fontTable = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:fonts ' + NS + '>';
    var fontRels = [], frId = 0;
    function guid() {
      var h = ''; for (var i = 0; i < 32; i++) h += Math.floor(Math.random() * 16).toString(16).toUpperCase();
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    }
    var usedFams = {}; usedFams[bodyFam] = 1; usedFams[headFam] = 1;
    L.Typeset.families(book).forEach(function (f) { usedFams[f] = 1; });
    var fontCount = 0;
    Object.keys(usedFams).forEach(function (fam) {
      var set = F.loaded[fam]; if (!set) return;
      var x = '<w:font w:name="' + esc(fam) + '"><w:charset w:val="00"/><w:family w:val="' + (/Atkinson|Nunito/.test(fam) ? 'swiss' : 'roman') + '"/><w:pitch w:val="variable"/>';
      if (opts.embedFonts !== false) {
        [['400n', 'embedRegular'], ['700n', 'embedBold'], ['400i', 'embedItalic'], ['700i', 'embedBoldItalic']].forEach(function (pair) {
          var e = set[pair[0]]; if (!e || e.cff) return;
          var os2 = e.fk['OS/2'] || {};
          if (os2.fsType && (os2.fsType & 0x0002)) return; // incorporação restrita
          var key = guid();
          var bytes = new Uint8Array(e.bytes);
          var hex = key.replace(/-/g, ''), kb = [];
          for (var i = 0; i < 16; i++) kb.push(parseInt(hex.substr(i * 2, 2), 16));
          kb.reverse();
          for (var j = 0; j < 32 && j < bytes.length; j++) bytes[j] ^= kb[j % 16];
          fontCount++;
          var fname = 'font' + fontCount + '.odttf';
          fontFiles['word/fonts/' + fname] = bytes;
          frId++;
          fontRels.push('<Relationship Id="rId' + frId + '" Type="' + RT + 'font" Target="fonts/' + fname + '"/>');
          x += '<w:' + pair[1] + ' r:id="rId' + frId + '" w:fontKey="{' + key + '}"/>';
        });
      }
      fontTable += x + '</w:font>';
    });
    fontTable += '</w:fonts>';

    /* ----- documento ----- */
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body +
      '<w:sectPr><w:type w:val="nextPage"/><w:pgSz w:w="' + W + '" w:h="' + H + '"/><w:pgMar w:top="' + tw(mg.top * MM) + '" w:right="' + tw(mg.outer * MM) + '" w:bottom="' + tw(mg.bottom * MM) + '" w:left="' + tw(mg.inner * MM) + '" w:header="' + tw(mg.top * MM * 0.55) + '" w:footer="' + tw(mg.bottom * MM * 0.5) + '" w:gutter="0"/></w:sectPr></w:body></w:document>';
    // a seção final já foi emitida no último parágrafo; remove o sectPr extra para não criar página vazia
    doc = doc.replace(/<w:sectPr><w:type w:val="nextPage"\/><w:pgSz[^>]*\/><w:pgMar[^>]*\/><\/w:sectPr><\/w:body>/, '</w:body>');

    var now = (opts.date || new Date()).toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + esc(vars.titulo || '') + '</dc:title><dc:subject>' + esc(vars.subtitulo || '') + '</dc:subject><dc:creator>' + esc(vars.autor || '') + '</dc:creator><dc:language>pt-BR</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
    var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Prelo</Application><Pages>' + layout.stats.pages + '</Pages></Properties>';
    var ctypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
      '<Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>' +
      hfParts.map(function (h) { return '<Override PartName="/word/' + h.name + '" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.' + (/^header/.test(h.name) ? 'header' : 'footer') + '+xml"/>'; }).join('') +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>';
    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + RT + 'officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="' + RT + 'extended-properties" Target="docProps/app.xml"/></Relationships>';
    var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>';
    var ftRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + fontRels.join('') + '</Relationships>';

    var files = {};
    var T = function (s) { return enc.encode(s); };
    files['[Content_Types].xml'] = T(ctypes);
    files['_rels/.rels'] = T(rootRels);
    files['docProps/core.xml'] = T(core);
    files['docProps/app.xml'] = T(app);
    files['word/document.xml'] = T(doc);
    files['word/styles.xml'] = T(styles);
    files['word/settings.xml'] = T(settings);
    files['word/fontTable.xml'] = T(fontTable);
    files['word/_rels/document.xml.rels'] = T(docRels);
    if (fontRels.length) files['word/_rels/fontTable.xml.rels'] = T(ftRels);
    hfParts.forEach(function (h) { files['word/' + h.name] = T(h.xml); });
    Object.keys(mediaFiles).forEach(function (k) { files[k] = mediaFiles[k]; });
    Object.keys(fontFiles).forEach(function (k) { files[k] = fontFiles[k]; });
    var zipped = {};
    Object.keys(files).forEach(function (k) { zipped[k] = [files[k], { level: /\.(jpg|odttf)$/.test(k) ? 0 : 6 }]; });
    return globalThis.fflate.zipSync(zipped);
  };

  DOCX.build = function (book, profile, layout, opts) {
    var srcs = L.PDF.collectImages(book), images = {};
    return Promise.all(srcs.map(function (s) { return L.Images.toJpegBytes(s).then(function (b) { images[s] = b; }); }))
      .then(function () { return DOCX.buildSync(book, profile, layout, images, opts); });
  };
})(Lauda);
