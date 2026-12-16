/* Lauda — imagens: normaliza para JPEG RGB (sem transparência, exigência do PDF/A-1) */
var Lauda = (globalThis.Lauda = globalThis.Lauda || {});
(function (L) {
  'use strict';
  var I = (L.Images = {});

  function dataToBytes(src) {
    var i = src.indexOf(','), bin = atob(src.slice(i + 1)), u = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return u;
  }
  function isJpeg(src) { return /^data:image\/jpe?g/i.test(src); }

  function loadImage(src) {
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('Imagem inválida')); }; im.src = src; });
  }
  function toJpegDataUrl(img, maxDim, q) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var s = Math.min(1, maxDim / Math.max(w, h));
    var cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(img, 0, 0, cw, ch);
    return c.toDataURL('image/jpeg', q || 0.9);
  }

  // Arquivo escolhido pelo autor -> data URL JPEG (máx. 2400 px)
  I.fromFile = function (file, maxDim) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { loadImage(fr.result).then(function (im) { res(toJpegDataUrl(im, maxDim || 2400, 0.9)); }, rej); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(file);
    });
  };

  I.load = loadImage;
  I.size = function (src) { return loadImage(src).then(function (im) { return { w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }; }); };

  // Desenha a imagem preenchendo todo o quadro (cw × ch), com ponto de foco (fx, fy: 0..1) e zoom (>= 1)
  I.drawCover = function (ctx, img, cw, ch, fx, fy, z) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var sc = Math.max(cw / iw, ch / ih) * Math.max(1, z || 1), dw = iw * sc, dh = ih * sc;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, (cw - dw) * (fx == null ? 0.5 : fx), (ch - dh) * (fy == null ? 0.5 : fy), dw, dh);
  };
  // Capa final nas proporções exatas do livro, em JPEG RGB
  I.renderCover = function (origSrc, aspect, o, longSide) {
    return loadImage(origSrc).then(function (img) {
      var ch = Math.round(longSide || 3000), cw = Math.round(ch * aspect);
      if (cw > ch) { cw = Math.round(longSide || 3000); ch = Math.round(cw / aspect); }
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      I.drawCover(c.getContext('2d'), img, cw, ch, o.fx, o.fy, o.z);
      return c.toDataURL('image/jpeg', 0.92);
    });
  };

  I.toJpegBytes = function (src) {
    if (isJpeg(src)) return Promise.resolve(dataToBytes(src));
    return loadImage(src).then(function (im) { return dataToBytes(toJpegDataUrl(im, 3000, 0.92)); });
  };
})(Lauda);
