/* The affiliate partner's printable banner (js/affiliate.js loads this file only on the partner's page).
   The design is the owner's "Chaatro affiliate QR banner" (1080 x 1350, 4:5), kept in js/affiliate-banner.tpl.txt; only two things change
   per partner: the QR code in the middle and the line "পার্টনার, <name>" above it.

     CHBANNER.preview(box, name, link)  draws a scaled preview into box
     CHBANNER.pdf(name, link, file)     -> Promise<'pdf' | 'print'>   downloads a one-page PDF (8 x 10 in, the picture at 2700 x 3375 px,
                                           about 340 dpi), or, where the browser cannot make the picture (Safari), opens the print dialog
                                           with the banner alone on an 8 x 10 in page so it can be saved as a PDF from there.

   How the PDF is made, with no library: the banner's HTML is put in an SVG <foreignObject> with the fonts embedded, drawn on a canvas,
   saved as a JPEG and wrapped in a minimal PDF file. Needs window.qrcode (js/vendor/qrcode.js). */
(function () {
  'use strict';
  var W = 1080, H = 1350, SCALE = 2.5, PT_W = 576, PT_H = 720;   /* 8 x 10 inches in PDF points */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cache = {};
  var text = function (url) { return cache[url] || (cache[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('load ' + url); return r.text(); })); };

  /* the QR code as vector squares, so it stays sharp at any print size */
  function qrSvg(link) {
    var q = window.qrcode(0, 'M'); q.addData(link); q.make();
    var n = q.getModuleCount(), quiet = 2, size = n + quiet * 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" width="100%" height="100%" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"></rect><path d="' + d + '" fill="#0E0B16"></path></svg>';
  }
  /* the finished banner markup for one partner */
  function build(name, link) {
    return Promise.all([text('js/affiliate-banner.tpl.txt'), text('img/logo.svg')]).then(function (a) {
      var logo = a[1].replace(/<\?xml[^>]*>/, '').replace('<svg ', '<svg width="307" height="92" ');
      return a[0].replace(/(<div data-bn-logo="1"[^>]*>)<\/div>/, '$1' + logo + '</div>')
        .replace(/(<span data-bn-name="1"[^>]*>)<\/span>/, '$1' + esc(String(name || '').trim().slice(0, 60)) + '</span>')
        .replace(/(<div data-bn-qr="1"[^>]*>)<\/div>/, '$1' + qrSvg(link) + '</div>');
    });
  }

  function preview(box, name, link) {
    if (!box) return Promise.resolve(false);
    return build(name, link).then(function (html) {
      box.innerHTML = '<div class="bn-fit"><div class="bn-art">' + html + '</div></div>';
      var fit = box.firstChild, art = fit.firstChild;
      var size = function () { var w = fit.clientWidth || 360; art.style.transform = 'scale(' + (w / W) + ')'; fit.style.height = Math.round(w * H / W) + 'px'; };
      size(); if (window.ResizeObserver) new ResizeObserver(size).observe(fit); else window.addEventListener('resize', size);
      box.setAttribute('data-ready', '1');
      return true;
    });
  }

  /* ---- fonts: the site's own font files, embedded so the picture has them ---- */
  var b64 = function (buf) { var u = new Uint8Array(buf), s = '', i = 0; for (; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  var fontCss = null;
  function fonts() {
    return fontCss || (fontCss = text('css/fonts.css').then(function (css) {
      var faces = css.match(/@font-face\{[^}]*\}/g) || [];
      return Promise.all(faces.map(function (f) {
        var m = /url\(([^)]+\.woff2)\)/.exec(f); if (!m) return '';
        var url = m[1].replace(/^["']|["']$/g, '').replace(/^\.\.\//, '');
        return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (buf) { return f.replace(m[0], 'url(data:font/woff2;base64,' + b64(buf) + ')'); }).catch(function () { return ''; });
      })).then(function (out) { return out.join(''); });
    }));
  }

  /* ---- the banner as a JPEG, 2700 x 3375 ---- */
  function picture(name, link) {
    return Promise.all([build(name, link), fonts()]).then(function (a) {
      var holder = document.createElement('div'); holder.innerHTML = a[0];
      var xhtml = new XMLSerializer().serializeToString(holder.firstChild);
      if (xhtml.indexOf('http://www.w3.org/1999/xhtml') < 0) xhtml = xhtml.replace('<div ', '<div xmlns="http://www.w3.org/1999/xhtml" ');
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + (W * SCALE) + '" height="' + (H * SCALE) + '" viewBox="0 0 ' + W + ' ' + H + '"><foreignObject x="0" y="0" width="' + W + '" height="' + H + '">'
        + '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + W + 'px;height:' + H + 'px"><style>' + a[1] + '</style>' + xhtml + '</div></foreignObject></svg>';
      return new Promise(function (res, rej) {
        var img = new Image();
        img.onload = function () {
          /* the first paint of an SVG picture can come before its embedded fonts are ready: wait a moment, then draw */
          setTimeout(function () {
            try {
              var cv = document.createElement('canvas'); cv.width = W * SCALE; cv.height = H * SCALE;
              var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
              cv.toBlob(function (b) { if (b) res({ blob: b, w: cv.width, h: cv.height }); else rej(new Error('no picture')); }, 'image/jpeg', 0.93);
            } catch (e) { rej(e); }
          }, 350);
        };
        img.onerror = function () { rej(new Error('svg picture')); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    });
  }

  /* ---- a one-page PDF around a JPEG ---- */
  function pdfBytes(jpeg, w, h) {
    var enc = new TextEncoder(), parts = [], off = [], len = 0;
    var add = function (x) { var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
    var obj = function (n, body) { off[n] = len; add(n + ' 0 obj\n' + body + '\nendobj\n'); };
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PT_W + ' ' + PT_H + '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    off[4] = len; add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'); add(jpeg); add('\nendstream\nendobj\n');
    var draw = 'q ' + PT_W + ' 0 0 ' + PT_H + ' 0 0 cm /Im0 Do Q';
    obj(5, '<< /Length ' + draw.length + ' >>\nstream\n' + draw + '\nendstream');
    obj(6, '<< /Title (Chaatro.com affiliate banner) /Producer (Chaatro.com) >>');
    var xref = len, pad = function (n) { return ('0000000000' + n).slice(-10); };
    add('xref\n0 7\n0000000000 65535 f \n'); for (var i = 1; i <= 6; i++) add(pad(off[i]) + ' 00000 n \n');
    add('trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(len), p = 0; parts.forEach(function (u) { out.set(u, p); p += u.length; });
    return out;
  }
  function save(bytes, file) {
    var url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
    a.href = url; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  /* where the picture cannot be made: the banner alone on an 8 x 10 in page, and the browser's own "Save as PDF" */
  function printIt(name, link) {
    return build(name, link).then(function (html) {
      var old = document.getElementById('bn-print'); if (old) old.remove();
      var d = document.createElement('div'); d.id = 'bn-print'; d.innerHTML = '<style>@media print{@page{size:8in 10in;margin:0}body>*:not(#bn-print){display:none!important}#bn-print{display:block!important;width:8in;height:10in;overflow:hidden}#bn-print>.bn-p{width:' + W + 'px;height:' + H + 'px;transform:scale(' + (768 / W) + ');transform-origin:0 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}}@media screen{#bn-print{display:none}}</style><div class="bn-p">' + html + '</div>';
      document.body.appendChild(d);
      setTimeout(function () { window.print(); }, 200);
      return 'print';
    });
  }
  function pdf(name, link, file) {
    return picture(name, link).then(function (p) {
      return p.blob.arrayBuffer().then(function (buf) { save(pdfBytes(new Uint8Array(buf), p.w, p.h), file || 'chaatro-affiliate-banner.pdf'); return 'pdf'; });
    }).catch(function () { return printIt(name, link); });
  }

  window.CHBANNER = { preview: preview, pdf: pdf, _picture: picture, _pdfBytes: pdfBytes };
})();
