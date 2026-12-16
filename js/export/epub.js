/* Lauda — exportação em EPUB 3 e texto (Markdown/TXT) */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});
(function (L) {
  'use strict';
  var E = (L.EPUB = {});
  var enc = new TextEncoder();
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  function runsX(runs) {
    return runs.map(function (r) {
      if (r.br) return '<br/>';
      var h = esc(r.s);
      if (r.sc) h = '<span class="sc">' + h + '</span>';
      if (r.u) h = '<u>' + h + '</u>';
      if (r.i) h = '<em>' + h + '</em>';
      if (r.b) h = '<strong>' + h + '</strong>';
      if (r.sup) h = '<sup>' + h + '</sup>'; if (r.sub) h = '<sub>' + h + '</sub>';
      return h;
    }).join('');
  }

  function blocksX(blocks, imgs) {
    var first = true;
    return blocks.map(function (b) {
      if (b.t === 'p') {
        var cls = [];
        if (b.noindent || first) cls.push('ni'); if (b.verse) cls.push('v');
        if (b.align) cls.push('a-' + b.align);
        first = false;
        if (!b.runs.length) return '<p class="sp">&#160;</p>';
        return '<p' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>' + runsX(b.runs) + '</p>';
      }
      if (b.t === 'h') { first = true; return '<h' + (b.level + 1) + '>' + runsX(b.runs) + '</h' + (b.level + 1) + '>'; }
      if (b.t === 'q') { first = true; return '<blockquote><p>' + runsX(b.runs) + '</p></blockquote>'; }
      if (b.t === 'scene') { first = true; return '<p class="scene">* * *</p>'; }
      if (b.t === 'pb') return '';
      if (b.t === 'img') {
        var n = imgs.map[b.src]; if (!n) return '';
        first = true;
        return '<figure><img src="images/' + n + '" alt="' + esc(b.caption || '') + '" style="max-width:' + Math.round((b.w || 0.8) * 100) + '%"/>' + (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '</figure>';
      }
      return '';
    }).join('\n');
  }

  E.build = function (book, profile) {
    var vars = L.varsFor(book, profile), S = book.settings;
    var srcs = L.PDF.collectImages(book), imgs = { map: {}, bytes: {} };
    return Promise.all(srcs.map(function (s, i) {
      return L.Images.toJpegBytes(s).then(function (b) { var n = 'img' + (i + 1) + '.jpg'; imgs.map[s] = n; imgs.bytes[n] = b; });
    })).then(function () {
      if (book.cover && book.cover.src) return L.Images.toJpegBytes(book.cover.src).then(function (b) { imgs.bytes['cover.jpg'] = b; });
    }).then(function () {
      var files = {}, chapters = [];
      var css = 'body{font-family:serif;line-height:1.5;margin:0 5%}p{margin:0;text-indent:1.4em;text-align:justify;hyphens:auto}p.ni,p.sp{text-indent:0}p.sp{height:1em}p.v{text-align:left;text-indent:0}p.a-center{text-align:center;text-indent:0}p.a-right{text-align:right;text-indent:0}p.a-left{text-align:left}h1{text-align:center;font-weight:normal;margin:3em 0 1.5em}h2,h3{margin:1.6em 0 .6em}blockquote{margin:1em 2em}blockquote p{text-indent:0}.scene{text-align:center;text-indent:0;margin:1.2em 0}.sc{font-variant:small-caps}figure{margin:1em 0;text-align:center}img{max-width:100%}figcaption{font-style:italic;font-size:.9em}.title{margin-top:30%;text-align:center}.title h1{margin:0 0 .3em}.title p{text-align:center;text-indent:0}.copy p{font-size:.85em;text-indent:0;text-align:left}';
      var count = 0, nav = [];
      function chapter(id, title, body, cls) {
        count++;
        var fn = 'c' + count + '.xhtml';
        files['OEBPS/' + fn] = '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="pt-BR"><head><meta charset="utf-8"/><title>' + esc(title) + '</title><link rel="stylesheet" href="style.css"/></head><body' + (cls ? ' class="' + cls + '"' : '') + '>' + body + '</body></html>';
        chapters.push({ id: id, fn: fn });
        return fn;
      }
      chapter('title', vars.titulo, '<div class="title"><h1>' + esc(vars.titulo) + '</h1>' + (vars.subtitulo ? '<p><em>' + esc(vars.subtitulo) + '</em></p>' : '') + '<p>' + esc(vars.autor) + '</p></div>', 'title');
      var labelN = 0;
      book.parts.forEach(function (part) {
        var K = L.KINDS[part.kind] || L.KINDS.chapter;
        if (K.auto) return;
        var blocks = L.parseBlocks(part.html);
        blocks = blocks.map(function (b) {
          if (!b.runs) return b;
          var joined = b.runs.map(function (r) { return r.br ? '' : r.s; }).join('');
          if (!L.hasVars(joined)) return b;
          var empty = false, nb = Object.assign({}, b, { runs: b.runs.map(function (r) { if (r.br) return r; var n = Object.assign({}, r); n.s = r.s.replace(/\{\{\s*([a-zA-Zçã]+)\s*\}\}/g, function (_, k) { var v = vars[k.toLowerCase()]; if (!v) empty = true; return v || ''; }); return n; }) });
          return empty ? null : nb;
        }).filter(Boolean);
        while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].runs.length) blocks.pop();
        var inner = '';
        var title = part.title || K.name;
        if (K.title !== false) {
          var lab = '';
          if (K.counted && S.chapterLabel !== 'none') { labelN++; lab = L.fmtChapterLabel(labelN, S.chapterLabel); }
          inner += '<h1>' + (lab ? '<small style="display:block;font-size:.55em;letter-spacing:.15em;text-transform:uppercase">' + esc(lab) + '</small>' : '') + esc(title) + '</h1>';
        }
        inner += blocksX(blocks, imgs);
        var fn = chapter(part.id, title, inner, part.kind === 'copyright' ? 'copy' : '');
        var inToc = part.opts && part.opts.inToc != null ? part.opts.inToc : K.toc;
        if (inToc) nav.push({ t: title, fn: fn });
      });
      var uid = 'urn:uuid:' + L.uid() + L.uid();
      var cont = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
      var manifest = chapters.map(function (c) { return '<item id="' + c.id.replace(/[^A-Za-z0-9_]/g, '') + c.fn.replace('.xhtml', '') + '" href="' + c.fn + '" media-type="application/xhtml+xml"/>'; }).join('');
      var spine = chapters.map(function (c) { return '<itemref idref="' + c.id.replace(/[^A-Za-z0-9_]/g, '') + c.fn.replace('.xhtml', '') + '"/>'; }).join('');
      var imgItems = Object.keys(imgs.bytes).map(function (n) { return '<item id="' + n.replace('.', '_') + '" href="images/' + n + '" media-type="image/jpeg"' + (n === 'cover.jpg' ? ' properties="cover-image"' : '') + '/>'; }).join('');
      var opf = '<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="pt-BR"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">' + uid + '</dc:identifier><dc:title>' + esc(vars.titulo) + '</dc:title><dc:creator>' + esc(vars.autor) + '</dc:creator><dc:language>pt-BR</dc:language>' + (imgs.bytes['cover.jpg'] ? '<meta name="cover" content="cover_jpg"/>' : '') + '<meta property="dcterms:modified">' + new Date().toISOString().replace(/\.\d+Z$/, 'Z') + '</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="style.css" media-type="text/css"/>' + manifest + imgItems + '</manifest><spine toc="ncx">' + spine + '</spine></package>';
      var navx = '<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="pt-BR"><head><meta charset="utf-8"/><title>Sumário</title></head><body><nav epub:type="toc" id="toc"><h1>' + esc(S.tocLabel || 'Sumário') + '</h1><ol>' + nav.map(function (n) { return '<li><a href="' + n.fn + '">' + esc(n.t) + '</a></li>'; }).join('') + '</ol></nav></body></html>';
      var ncx = '<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="' + uid + '"/></head><docTitle><text>' + esc(vars.titulo) + '</text></docTitle><navMap>' + nav.map(function (n, i) { return '<navPoint id="n' + i + '" playOrder="' + (i + 1) + '"><navLabel><text>' + esc(n.t) + '</text></navLabel><content src="' + n.fn + '"/></navPoint>'; }).join('') + '</navMap></ncx>';
      var z = {};
      z['mimetype'] = [enc.encode('application/epub+zip'), { level: 0 }];
      z['META-INF/container.xml'] = enc.encode(cont);
      z['OEBPS/content.opf'] = enc.encode(opf);
      z['OEBPS/nav.xhtml'] = enc.encode(navx);
      z['OEBPS/toc.ncx'] = enc.encode(ncx);
      z['OEBPS/style.css'] = enc.encode(css);
      Object.keys(files).forEach(function (k) { z[k] = enc.encode(files[k]); });
      Object.keys(imgs.bytes).forEach(function (n) { z['OEBPS/images/' + n] = [imgs.bytes[n], { level: 0 }]; });
      return globalThis.fflate.zipSync(z);
    });
  };

  /* ----- texto ----- */
  E.markdown = function (book, profile) {
    var vars = L.varsFor(book, profile), out = ['# ' + vars.titulo, vars.subtitulo ? '*' + vars.subtitulo + '*' : '', '**' + vars.autor + '**', ''];
    book.parts.forEach(function (part) {
      var K = L.KINDS[part.kind] || {};
      if (K.auto) return;
      if (K.title !== false) out.push('', '## ' + (part.title || K.name), '');
      L.parseBlocks(part.html).forEach(function (b) {
        if (b.t === 'scene') { out.push('', '* * *', ''); return; }
        if (b.t === 'pb' || b.t === 'img') return;
        var t = (b.runs || []).map(function (r) {
          if (r.br) return '  \n';
          var s = r.s; if (r.b && r.i) s = '***' + s + '***'; else if (r.b) s = '**' + s + '**'; else if (r.i) s = '*' + s + '*'; return s;
        }).join('');
        if (b.t === 'h') out.push('', (b.level === 2 ? '### ' : '#### ') + t, '');
        else if (b.t === 'q') out.push('> ' + t, '');
        else out.push(t, '');
      });
    });
    return out.join('\n');
  };
})(Lauda);
