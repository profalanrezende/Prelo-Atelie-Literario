/* Lauda — exportação em PDF/A-1b (ISO 19005-1): fontes incorporadas, XMP, OutputIntent sRGB */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});

(function (L) {
  'use strict';
  var F = L.Fonts;
  var PDF = (L.PDF = {});

  var enc = new TextEncoder();
  function ascii(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }
  function cat(chunks) {
    var n = 0; chunks.forEach(function (c) { n += c.length; });
    var o = new Uint8Array(n), p = 0; chunks.forEach(function (c) { o.set(c, p); p += c.length; });
    return o;
  }
  function num(v) { var s = (Math.round(v * 1000) / 1000).toString(); return s === '-0' ? '0' : s; }
  function hex(n, w) { var s = n.toString(16).toUpperCase(); while (s.length < w) s = '0' + s; return s; }
  function pdfStr(s) {
    // texto Unicode -> UTF-16BE hex
    var h = 'FEFF';
    for (var i = 0; i < s.length; i++) h += hex(s.charCodeAt(i), 4);
    return '<' + h + '>';
  }
  function utf16hex(cps) {
    var s = '';
    cps.forEach(function (cp) {
      if (cp > 0xffff) { cp -= 0x10000; s += hex(0xd800 + (cp >> 10), 4) + hex(0xdc00 + (cp & 0x3ff), 4); }
      else s += hex(cp, 4);
    });
    return s;
  }
  function pdfDate(d) {
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return 'D:' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
  }
  function xmpDate(d) { return d.toISOString().replace(/\.\d+Z$/, 'Z'); }
  function xmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function b64bytes(b) { var bin = atob(b), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

  function Writer() {
    this.objs = [null]; // 1-based
    this.add = function (body) { this.objs.push(body); return this.objs.length - 1; };
    this.reserve = function () { this.objs.push(null); return this.objs.length - 1; };
    this.set = function (id, body) { this.objs[id] = body; };
    this.stream = function (dict, data, compress) {
      var d = data;
      if (compress) { d = globalThis.fflate.zlibSync(data, { level: 6 }); dict += ' /Filter /FlateDecode'; }
      return cat([ascii('<< ' + dict + ' /Length ' + d.length + ' >>\nstream\n'), d, ascii('\nendstream')]);
    };
    this.serialize = function (rootId, infoId, fileId) {
      var chunks = [ascii('%PDF-1.4\n%'), new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3]), ascii('\n')];
      var offs = [0], pos = chunks[0].length + 4 + 1;
      for (var i = 1; i < this.objs.length; i++) {
        offs[i] = pos;
        var body = this.objs[i];
        if (typeof body === 'string') body = ascii(body);
        var c = cat([ascii(i + ' 0 obj\n'), body, ascii('\nendobj\n')]);
        chunks.push(c); pos += c.length;
      }
      var xr = 'xref\n0 ' + this.objs.length + '\n0000000000 65535 f \n';
      for (var j = 1; j < this.objs.length; j++) xr += ('0000000000' + offs[j]).slice(-10) + ' 00000 n \n';
      xr += 'trailer\n<< /Size ' + this.objs.length + ' /Root ' + rootId + ' 0 R /Info ' + infoId + ' 0 R /ID [<' + fileId + '> <' + fileId + '>] >>\nstartxref\n' + pos + '\n%%EOF\n';
      chunks.push(ascii(xr));
      return cat(chunks);
    };
  }

  function randomHex(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += hex(Math.floor(Math.random() * 256), 2);
    return s;
  }

  /* ---------- Fontes ---------- */
  function FontUse(entry, tag) {
    this.e = entry; this.tag = tag; this.name = 'F' + tag;
    this.subset = entry.cff ? null : entry.fk.createSubset();
    this.map = {}; this.used = {}; // oldGid -> newGid ; newGid -> {w, cp}
    this.ids = []; // para CFF
  }
  FontUse.prototype.gid = function (g) {
    if (this.map[g.id] != null) return this.map[g.id];
    var ng = this.subset ? this.subset.includeGlyph(g.id) : g.id;
    this.map[g.id] = ng;
    this.used[ng] = { w: Math.round(g.nat * 1000 / this.e.upm), cp: g.cp || [], old: g.id };
    return ng;
  };

  function embedFont(w, fu) {
    var e = fu.e, fk = e.fk;
    var tagName = String.fromCharCode(65 + (fu.tag * 7) % 26, 65 + (fu.tag * 11 + 3) % 26, 65 + (fu.tag * 5 + 9) % 26, 65 + (fu.tag * 3 + 1) % 26, 65 + (fu.tag * 13 + 5) % 26, 65 + (fu.tag * 17 + 2) % 26);
    var ps = (fk.postscriptName || (e.family + '-' + (e.bold ? 'Bold' : 'Regular'))).replace(/[^A-Za-z0-9\-_]/g, '');
    var baseName = tagName + '+' + ps;
    var bb = fk.bbox || { minX: 0, minY: -250, maxX: 1000, maxY: 900 };
    var sc = 1000 / e.upm;
    var flags = 4 | (e.italic ? 64 : 0) | (e.bold ? 262144 : 0);
    var ids = Object.keys(fu.used).map(Number).sort(function (a, b) { return a - b; });
    // W
    var wArr = ids.map(function (id) { return id + ' [' + fu.used[id].w + ']'; }).join(' ');
    // ToUnicode
    var chars = ids.filter(function (id) { return fu.used[id].cp && fu.used[id].cp.length; });
    var cm = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    for (var i = 0; i < chars.length; i += 100) {
      var part = chars.slice(i, i + 100);
      cm += part.length + ' beginbfchar\n' + part.map(function (id) { return '<' + hex(id, 4) + '> <' + utf16hex(fu.used[id].cp) + '>'; }).join('\n') + '\nendbfchar\n';
    }
    cm += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend';
    var tuId = w.add(w.stream('', ascii(cm), true));
    var ffId;
    var descExtra;
    var cidSub;
    if (fu.subset) {
      var font = fu.subset.encode();
      var fb = new Uint8Array(font);
      ffId = w.add(w.stream('/Length1 ' + fb.length, fb, true));
      descExtra = '/FontFile2 ' + ffId + ' 0 R';
      var ng = Math.max(fu.subset.glyphs.length, ids.length ? ids[ids.length - 1] + 1 : 1);
      var cs = new Uint8Array(Math.ceil(ng / 8));
      for (var gi = 0; gi < ng; gi++) cs[gi >> 3] |= 0x80 >> (gi & 7);
      descExtra += ' /CIDSet ' + w.add(w.stream('', cs, true)) + ' 0 R';
      cidSub = 'CIDFontType2';
    } else {
      var fbytes = e.bytes;
      ffId = w.add(w.stream('/Subtype /OpenType', fbytes, true));
      descExtra = '/FontFile3 ' + ffId + ' 0 R';
      cidSub = 'CIDFontType0';
      PDF._warnings.push('A fonte “' + e.family + '” (OTF/CFF) foi incorporada por inteiro; a conformidade PDF/A-1b não é garantida. Prefira fontes TTF.');
    }
    var fdId = w.add('<< /Type /FontDescriptor /FontName /' + baseName + ' /Flags ' + flags + ' /FontBBox [' + [bb.minX * sc, bb.minY * sc, bb.maxX * sc, bb.maxY * sc].map(function (v) { return Math.round(v); }).join(' ') + '] /ItalicAngle ' + num(fk.italicAngle || 0) + ' /Ascent ' + Math.round((fk.ascent || e.upm * 0.8) * sc) + ' /Descent ' + Math.round(-Math.abs(fk.descent || e.upm * 0.2) * sc) + ' /CapHeight ' + Math.round(e.capH * 1000) + ' /StemV ' + (e.bold ? 140 : 80) + ' ' + descExtra + ' >>');
    var cidId = w.add('<< /Type /Font /Subtype /' + cidSub + ' /BaseFont /' + baseName + ' /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ' + fdId + ' 0 R /DW 1000 /W [' + wArr + ']' + (fu.subset ? ' /CIDToGIDMap /Identity' : '') + ' >>');
    return w.add('<< /Type /Font /Subtype /Type0 /BaseFont /' + baseName + ' /Encoding /Identity-H /DescendantFonts [' + cidId + ' 0 R] /ToUnicode ' + tuId + ' 0 R >>');
  }

  /* ---------- Imagens ---------- */
  function jpegInfo(u8) {
    var i = 2;
    while (i < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      var m = u8[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (u8[i + 5] << 8) | u8[i + 6], w: (u8[i + 7] << 8) | u8[i + 8], c: u8[i + 9] };
      i += 2 + ((u8[i + 2] << 8) | u8[i + 3]);
    }
    return null;
  }

  PDF._warnings = [];

  // images: { src: Uint8Array(jpeg) }
  PDF.buildSync = function (layout, book, profile, images, opts) {
    opts = opts || {};
    PDF._warnings = [];
    var w = new Writer();
    var G = layout.geom, pw = G.pw, ph = G.ph;
    var fonts = {}, fontOrder = [], imgs = {}, imgOrder = [];
    function fontFor(entry) {
      var fu = fonts[entry.id];
      if (!fu) { fu = fonts[entry.id] = new FontUse(entry, fontOrder.length + 1); fontOrder.push(fu); }
      return fu;
    }
    function imgFor(src) {
      var im = imgs[src];
      if (!im) { var bytes = images[src]; if (!bytes) return null; im = imgs[src] = { name: 'Im' + (imgOrder.length + 1), bytes: bytes, info: jpegInfo(bytes) }; imgOrder.push(im); }
      return im;
    }
    var pageIds = [], contentIds = [], pageData = [], coverOff = 0;
    // capa: primeira página, sangrando até a borda do formato
    if (opts.cover !== false && book.cover && book.cover.src && book.cover.inPdf !== false) {
      var cim = imgFor(book.cover.src);
      if (cim) { var u0 = { fonts: {}, imgs: {} }; u0.imgs[cim.name] = cim; pageData.push({ cs: 'q ' + num(pw) + ' 0 0 ' + num(ph) + ' 0 0 cm /' + cim.name + ' Do Q', used: u0 }); coverOff = 1; }
    }

    layout.pages.forEach(function (pg) {
      var cs = ['0 0 0 rg 0 0 0 RG'];
      var used = { fonts: {}, imgs: {} };
      function drawText(it, ox, oy, abs) {
        var st = it.st, s = it.s;
        if (!s) return;
        var fu = fontFor(st.e);
        used.fonts[fu.name] = fu;
        var sh = F.shape(st.e, s, st.feat);
        var parts = [], run = '', widthU = 0;
        sh.g.forEach(function (g) {
          var ng = fu.gid(g);
          run += hex(ng, 4);
          var adj = (g.adv - g.nat) * 1000 / st.e.upm;
          widthU += g.adv;
          if (Math.abs(adj) > 0.05) { parts.push('<' + run + '>'); parts.push(num(-adj)); run = ''; }
        });
        if (run) parts.push('<' + run + '>');
        var x = ox + it.x, y = ph - (oy + it.y) + (st.dy || 0);
        cs.push('BT /' + fu.name + ' ' + num(st.size) + ' Tf ' + (st.ls ? num(st.ls) + ' Tc ' : '0 Tc ') + '1 0 0 1 ' + num(x) + ' ' + num(y) + ' Tm [' + parts.join(' ') + '] TJ ET');
        if (st.u) {
          var tw = widthU * st.size / st.e.upm + (st.ls || 0) * sh.g.length;
          cs.push(num(st.size * 0.045) + ' w ' + num(x) + ' ' + num(y - st.size * 0.12) + ' m ' + num(x + tw) + ' ' + num(y - st.size * 0.12) + ' l S');
        }
      }
      function drawItem(it, ox, oy) {
        if (it.t === 't') drawText(it, ox, oy);
        else if (it.t === 'r') {
          var y = ph - (oy + it.y);
          cs.push(num(it.w) + ' w ' + num(ox + it.x1) + ' ' + num(y) + ' m ' + num(ox + it.x2) + ' ' + num(y) + ' l S');
        } else if (it.t === 'o') {
          var cx = ox + it.x, cy = ph - (oy + it.y), r = it.r;
          if (it.k === 'dot') {
            var k = 0.5523 * r;
            cs.push(num(cx + r) + ' ' + num(cy) + ' m ' +
              num(cx + r) + ' ' + num(cy + k) + ' ' + num(cx + k) + ' ' + num(cy + r) + ' ' + num(cx) + ' ' + num(cy + r) + ' c ' +
              num(cx - k) + ' ' + num(cy + r) + ' ' + num(cx - r) + ' ' + num(cy + k) + ' ' + num(cx - r) + ' ' + num(cy) + ' c ' +
              num(cx - r) + ' ' + num(cy - k) + ' ' + num(cx - k) + ' ' + num(cy - r) + ' ' + num(cx) + ' ' + num(cy - r) + ' c ' +
              num(cx + k) + ' ' + num(cy - r) + ' ' + num(cx + r) + ' ' + num(cy - k) + ' ' + num(cx + r) + ' ' + num(cy) + ' c f');
          } else {
            cs.push(num(cx) + ' ' + num(cy + r) + ' m ' + num(cx + r * 0.7) + ' ' + num(cy) + ' l ' + num(cx) + ' ' + num(cy - r) + ' l ' + num(cx - r * 0.7) + ' ' + num(cy) + ' l h f');
          }
        } else if (it.t === 'i') {
          var im = imgFor(it.src);
          if (!im) return;
          used.imgs[im.name] = im;
          cs.push('q ' + num(it.w) + ' 0 0 ' + num(it.h) + ' ' + num(ox + it.x) + ' ' + num(ph - (oy + it.y) - it.h) + ' cm /' + im.name + ' Do Q');
        }
      }
      pg.items.forEach(function (it) { drawItem(it, pg.x0, pg.y0); });
      if (pg.header) drawText({ x: pg.header.x, y: pg.header.y, s: pg.header.s, st: pg.header.st }, 0, 0);
      if (pg.number) drawText({ x: pg.number.x, y: pg.number.y, s: pg.number.s, st: pg.number.st }, 0, 0);
      pageData.push({ cs: cs.join('\n'), used: used });
    });

    // ---- fontes
    var fontObj = {};
    fontOrder.forEach(function (fu) { fontObj[fu.name] = embedFont(w, fu); });
    // ---- imagens
    var imgObj = {};
    imgOrder.forEach(function (im) {
      if (!im.info) return;
      imgObj[im.name] = w.add(w.stream('/Type /XObject /Subtype /Image /Width ' + im.info.w + ' /Height ' + im.info.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', im.bytes, false));
    });
    // ---- páginas
    var pagesId = w.reserve();
    pageData.forEach(function (pd, idx) {
      var cid = w.add(w.stream('', ascii(pd.cs), true));
      var fres = Object.keys(pd.used.fonts).map(function (n) { return '/' + n + ' ' + fontObj[n] + ' 0 R'; }).join(' ');
      var ires = Object.keys(pd.used.imgs).map(function (n) { return '/' + n + ' ' + imgObj[n] + ' 0 R'; }).join(' ');
      var res = '<< /ProcSet [/PDF /Text /ImageC]' + (fres ? ' /Font << ' + fres + ' >>' : '') + (ires ? ' /XObject << ' + ires + ' >>' : '') + ' >>';
      var pid = w.add('<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + num(pw) + ' ' + num(ph) + '] /TrimBox [0 0 ' + num(pw) + ' ' + num(ph) + '] /Resources ' + res + ' /Contents ' + cid + ' 0 R >>');
      pageIds.push(pid);
    });
    w.set(pagesId, '<< /Type /Pages /Count ' + pageIds.length + ' /Kids [' + pageIds.map(function (i) { return i + ' 0 R'; }).join(' ') + '] >>');

    // ---- marcadores
    var outId = null;
    var ol = layout.outline.filter(function (o) { return o.level <= 2 && layout.pages[o.page - 1]; });
    if (ol.length) {
      outId = w.reserve();
      var nodes = [], lastTop = null;
      ol.forEach(function (o) {
        var nd = { id: w.reserve(), o: o, kids: [], parent: null };
        if (o.level === 1 || !lastTop) { nd.parent = null; nodes.push(nd); lastTop = nd; }
        else { nd.parent = lastTop; lastTop.kids.push(nd); }
      });
      var count = 0;
      function emit(list, parentId) {
        list.forEach(function (nd, i) {
          var d = '<< /Title ' + pdfStr(nd.o.text) + ' /Parent ' + parentId + ' 0 R /Dest [' + pageIds[nd.o.page - 1 + coverOff] + ' 0 R /Fit]';
          if (i > 0) d += ' /Prev ' + list[i - 1].id + ' 0 R';
          if (i < list.length - 1) d += ' /Next ' + list[i + 1].id + ' 0 R';
          if (nd.kids.length) { d += ' /First ' + nd.kids[0].id + ' 0 R /Last ' + nd.kids[nd.kids.length - 1].id + ' 0 R /Count ' + nd.kids.length; }
          d += ' >>';
          w.set(nd.id, d); count++;
          emit(nd.kids, nd.id);
        });
      }
      emit(nodes, outId);
      w.set(outId, '<< /Type /Outlines /First ' + nodes[0].id + ' 0 R /Last ' + nodes[nodes.length - 1].id + ' 0 R /Count ' + count + ' >>');
    }

    // ---- metadados
    var now = opts.date || new Date();
    var meta = book.meta, title = meta.title || 'Sem título', author = meta.author || (profile && profile.name) || '';
    var subject = meta.subtitle || '';
    var creator = 'Prelo — ateliê de livros', producer = 'Prelo PDF/A-1b';
    var xmp = '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>\n<x:xmpmeta xmlns:x="adobe:ns:meta/">\n<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n' +
      '<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>1</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>\n' +
      '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + xmlEsc(title) + '</rdf:li></rdf:Alt></dc:title>' +
      (author ? '<dc:creator><rdf:Seq><rdf:li>' + xmlEsc(author) + '</rdf:li></rdf:Seq></dc:creator>' : '') +
      (subject ? '<dc:description><rdf:Alt><rdf:li xml:lang="x-default">' + xmlEsc(subject) + '</rdf:li></rdf:Alt></dc:description>' : '') +
      '<dc:language><rdf:Bag><rdf:li>pt-BR</rdf:li></rdf:Bag></dc:language></rdf:Description>\n' +
      '<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>' + xmlEsc(creator) + '</xmp:CreatorTool><xmp:CreateDate>' + xmpDate(now) + '</xmp:CreateDate><xmp:ModifyDate>' + xmpDate(now) + '</xmp:ModifyDate><xmp:MetadataDate>' + xmpDate(now) + '</xmp:MetadataDate></rdf:Description>\n' +
      '<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>' + xmlEsc(producer) + '</pdf:Producer></rdf:Description>\n' +
      '</rdf:RDF>\n</x:xmpmeta>\n';
    var pad = ''; for (var i = 0; i < 20; i++) pad += new Array(100).join(' ') + '\n';
    xmp += pad + '<?xpacket end="w"?>';
    var xmpBytes = enc.encode(xmp);
    var mdId = w.add(w.stream('/Type /Metadata /Subtype /XML', xmpBytes, false));
    var icc = b64bytes(L.ICC_SRGB);
    var iccId = w.add(w.stream('/N 3 /Alternate /DeviceRGB', icc, true));
    var oiId = w.add('<< /Type /OutputIntent /S /GTS_PDFA1 /OutputConditionIdentifier (sRGB IEC61966-2.1) /Info (sRGB IEC61966-2.1) /RegistryName (http://www.color.org) /DestOutputProfile ' + iccId + ' 0 R >>');
    var infoId = w.add('<< /Title ' + pdfStr(title) + (author ? ' /Author ' + pdfStr(author) : '') + (subject ? ' /Subject ' + pdfStr(subject) : '') + ' /Creator ' + pdfStr(creator) + ' /Producer ' + pdfStr(producer) + ' /CreationDate (' + pdfDate(now) + ') /ModDate (' + pdfDate(now) + ') >>');
    var rootId = w.add('<< /Type /Catalog /Pages ' + pagesId + ' 0 R /Metadata ' + mdId + ' 0 R /OutputIntents [' + oiId + ' 0 R] /Lang (pt-BR) /PageLayout /TwoPageRight /ViewerPreferences << /DisplayDocTitle true >>' + (outId ? ' /Outlines ' + outId + ' 0 R /PageMode /UseOutlines' : '') + ' >>');
    var id = randomHex(16);
    return { bytes: w.serialize(rootId, infoId, id), warnings: PDF._warnings.slice() };
  };

  /* ---------- API assíncrona (converte imagens para JPEG RGB) ---------- */
  PDF.collectImages = function (book, withCover) {
    var set = {};
    if (withCover && book.cover && book.cover.src && book.cover.inPdf !== false) set[book.cover.src] = 1;
    book.parts.forEach(function (p) { (p.html || '').replace(/<img[^>]+src="([^"]+)"/g, function (_, s) { set[s] = 1; }); });
    return Object.keys(set);
  };

  PDF.build = function (layout, book, profile, opts) {
    var srcs = PDF.collectImages(book, !(opts && opts.cover === false)), images = {};
    return Promise.all(srcs.map(function (s) {
      return L.Images.toJpegBytes(s).then(function (b) { images[s] = b; });
    })).then(function () { return PDF.buildSync(layout, book, profile, images, opts); });
  };
})(Lauda);
