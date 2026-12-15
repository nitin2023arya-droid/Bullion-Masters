/* ============ js/pdfCanvas.js ============
 * Library-free multi-page A4 PDF builder, used by the Android app where
 * window.print() does not exist.
 *
 * Pages are laid out in PDF points, painted on a <canvas> (so the phone's own
 * fonts are used: the ₹ sign and Hindi / Gujarati customer names render
 * correctly), encoded as JPEG and wrapped into a minimal PDF 1.4 file.
 *
 *   App.PdfCanvas.build(model) -> Promise<{ bytes: Uint8Array, pageCount }>
 *
 *   model = {
 *     customer:  'Name',
 *     generated: '15/12/2026 11:05',
 *     balances:  [ { k: 'Gold — MCX', v: '1.000 g', bold: false }, ... ],
 *     saudas:    [ [date, action, metal, bhav, weight, pending], ... ],
 *     entries:   [ [date, particulars, value], ... ]
 *   }
 */
App.PdfCanvas = (function () {
  /* ---- page geometry (points) ---- */
  const PAGE_W = 595.28, PAGE_H = 841.89;
  const M_L = 36, M_R = 36, M_T = 42, M_B = 52;
  const CONTENT_W = PAGE_W - M_L - M_R;

  /* ---- raster quality ---- */
  const DPI = 150;
  const K = DPI / 72;
  const JPEG_Q = 0.9;

  /* ---- look ---- */
  const FAMILY = '"Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif';
  const INK = '#111111', MUTED = '#666666', RULE = '#d6d6d6';
  const HEAD_FILL = '#ececec', TOTAL_FILL = '#f3f3f3';
  const FS = 9.5, LH = 12.6, PAD_X = 5, PAD_Y = 4;

  function font(size, bold) { return (bold ? '700 ' : '400 ') + size + 'px ' + FAMILY; }

  /* ---------- text measuring / wrapping ---------- */
  let mctx = null;
  function measure(f) {
    if (!mctx) mctx = document.createElement('canvas').getContext('2d');
    mctx.font = f;
    return mctx;
  }

  function wrap(text, maxW, f) {
    const m = measure(f);
    const lines = [];
    String(text == null ? '' : text).split(/\r?\n/).forEach(function (para) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      words.forEach(function (w) {
        const trial = line ? line + ' ' + w : w;
        if (m.measureText(trial).width <= maxW) { line = trial; return; }
        if (line) { lines.push(line); line = ''; }
        if (m.measureText(w).width <= maxW) { line = w; return; }
        /* single word wider than the cell: break by character */
        let chunk = '';
        Array.from(w).forEach(function (ch) {
          if (chunk && m.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; }
          else chunk += ch;
        });
        line = chunk;
      });
      lines.push(line);
    });
    return lines.length ? lines : [''];
  }

  function fit(text, maxW, f) {
    const m = measure(f);
    let s = String(text == null ? '' : text);
    if (m.measureText(s).width <= maxW) return s;
    const chars = Array.from(s);
    while (chars.length > 1 && m.measureText(chars.join('') + '…').width > maxW) chars.pop();
    return chars.join('') + '…';
  }

  /* ---------- page recorder ---------- */
  function Doc() {
    this.pages = [[]];
    this.y = M_T;
  }
  Doc.prototype.cur = function () { return this.pages[this.pages.length - 1]; };
  Doc.prototype.newPage = function () { this.pages.push([]); this.y = M_T; };
  Doc.prototype.room = function (h) { return this.y + h <= PAGE_H - M_B; };
  Doc.prototype.ensure = function (h) { if (!this.room(h)) this.newPage(); };
  Doc.prototype.text = function (s, x, y, f, color, align) {
    this.cur().push({ k: 't', s: s, x: x, y: y, f: f, c: color || INK, a: align || 'left' });
  };
  Doc.prototype.rect = function (x, y, w, h, color) {
    this.cur().push({ k: 'r', x: x, y: y, w: w, h: h, c: color });
  };
  Doc.prototype.line = function (x1, x2, y, color, width) {
    this.cur().push({ k: 'l', x1: x1, x2: x2, y: y, c: color, w: width || 0.5 });
  };

  /* ---------- table ---------- */
  function drawTable(doc, cols, header, rows) {
    let fixed = 0, flex = 0;
    cols.forEach(function (c) { if (c.w) fixed += c.w; else flex++; });
    const flexW = flex ? (CONTENT_W - fixed) / flex : 0;
    const xs = [], ws = [];
    let x = M_L;
    cols.forEach(function (c) {
      const w = c.w || flexW;
      xs.push(x); ws.push(w); x += w;
    });

    function layout(cells, bold) {
      const f = font(FS, bold);
      const lines = cells.map(function (t, i) { return wrap(t, ws[i] - 2 * PAD_X, f); });
      const n = Math.max.apply(null, lines.map(function (l) { return l.length; }));
      return { lines: lines, h: n * LH + 2 * PAD_Y, f: f };
    }

    function drawRow(r, fill, ruleColor) {
      if (fill) doc.rect(M_L, doc.y, CONTENT_W, r.h, fill);
      r.lines.forEach(function (ls, i) {
        const align = cols[i].align || 'left';
        const tx = align === 'right' ? xs[i] + ws[i] - PAD_X : xs[i] + PAD_X;
        ls.forEach(function (ln, j) {
          const base = doc.y + PAD_Y + j * LH + (LH - FS) / 2 + FS * 0.82;
          if (ln) doc.text(ln, tx, base, r.f, INK, align);
        });
      });
      doc.y += r.h;
      doc.line(M_L, M_L + CONTENT_W, doc.y, ruleColor || RULE, 0.5);
    }

    const head = layout(header, true);
    const laid = rows.map(function (row) {
      const isArr = Array.isArray(row);
      const cells = isArr ? row : row.cells;
      const bold = !isArr && !!row.bold;
      return { r: layout(cells, bold), fill: (!isArr && row.fill) || null };
    });

    function drawHead() { drawRow(head, HEAD_FILL, '#9a9a9a'); }

    /* header never sits alone at the bottom of a page */
    doc.ensure(head.h + (laid.length ? laid[0].r.h : 0));
    drawHead();
    laid.forEach(function (it) {
      if (!doc.room(it.r.h)) { doc.newPage(); drawHead(); }
      drawRow(it.r, it.fill);
    });
  }

  function heading(doc, text) {
    doc.ensure(22 + 60);               /* heading + header row + a data row */
    doc.y += 8;
    doc.text(text, M_L, doc.y + 12, font(12, true), INK);
    doc.y += 19;
  }

  /* ---------- paint recorded ops on a canvas ---------- */
  function paint(ctx, ops, W, H) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(W / PAGE_W, 0, 0, H / PAGE_H, 0, 0);
    ctx.textBaseline = 'alphabetic';

    ops.forEach(function (o) {
      if (o.k === 'r') {
        ctx.fillStyle = o.c;
        ctx.fillRect(o.x, o.y, o.w, o.h);
      } else if (o.k === 'l') {
        ctx.strokeStyle = o.c;
        ctx.lineWidth = o.w;
        ctx.beginPath();
        ctx.moveTo(o.x1, o.y);
        ctx.lineTo(o.x2, o.y);
        ctx.stroke();
      } else if (o.k === 't') {
        ctx.font = o.f;
        ctx.fillStyle = o.c;
        ctx.textAlign = o.a;
        ctx.fillText(o.s, o.x, o.y);
      }
    });
  }

  function dataUrlToBytes(url) {
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

  /* ---------- PDF container ---------- */
  function latin1(s) {
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
    return b;
  }

  function pdfString(s) {                       /* UTF-16BE hex string */
    let hex = 'FEFF';
    for (let i = 0; i < s.length; i++) hex += ('0000' + s.charCodeAt(i).toString(16)).slice(-4);
    return '<' + hex + '>';
  }

  function pdfDate(d) {
    const p = function (n) { return String(n).padStart(2, '0'); };
    return 'D:' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) +
      p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
  }

  function assemble(jpegs, title) {
    const parts = [];
    let offset = 0;
    const offsets = [];

    function push(x) {
      const b = typeof x === 'string' ? latin1(x) : x;
      parts.push(b);
      offset += b.length;
    }
    function obj(n, body) {
      offsets[n] = offset;
      push(n + ' 0 obj\n' + body + '\nendobj\n');
    }

    const n = jpegs.length;
    push('%PDF-1.4\n');
    push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));   /* binary marker */

    const kids = [];
    for (let i = 0; i < n; i++) kids.push((4 + i * 3) + ' 0 R');

    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    obj(3, '<< /Title ' + pdfString(title) + ' /Producer (Billion Ledger) /CreationDate (' + pdfDate(new Date()) + ') >>');

    jpegs.forEach(function (j, i) {
      const pageN = 4 + i * 3, contN = pageN + 1, imgN = pageN + 2;
      obj(pageN, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PAGE_W + ' ' + PAGE_H + '] ' +
        '/Resources << /XObject << /Im0 ' + imgN + ' 0 R >> /ProcSet [/PDF /ImageC] >> ' +
        '/Contents ' + contN + ' 0 R >>');

      const content = 'q ' + PAGE_W + ' 0 0 ' + PAGE_H + ' 0 0 cm /Im0 Do Q';
      obj(contN, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');

      offsets[imgN] = offset;
      push(imgN + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + j.w + ' /Height ' + j.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + j.bytes.length +
        ' >>\nstream\n');
      push(j.bytes);
      push('\nendstream\nendobj\n');
    });

    const size = 4 + n * 3;
    const xrefAt = offset;
    let xref = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
    for (let i = 1; i < size; i++) xref += ('0000000000' + offsets[i]).slice(-10) + ' 00000 n \n';
    push(xref);
    push('trailer\n<< /Size ' + size + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n');

    const out = new Uint8Array(offset);
    let p = 0;
    parts.forEach(function (b) { out.set(b, p); p += b.length; });
    return out;
  }

  /* ---------- main ---------- */
  function build(model) {
    const doc = new Doc();

    /* title block */
    doc.text('Billion Ledger', M_L, doc.y + 18, font(21, true));
    doc.y += 25;
    doc.text('CUSTOMER STATEMENT', M_L, doc.y + 8, font(8.5, true), MUTED);
    doc.y += 17;
    wrap(model.customer, CONTENT_W, font(15, true)).forEach(function (ln) {
      doc.text(ln, M_L, doc.y + 14, font(15, true));
      doc.y += 19;
    });
    doc.text('Generated: ' + model.generated, M_L, doc.y + 10, font(8.5, false), MUTED);
    doc.y += 16;
    doc.line(M_L, M_L + CONTENT_W, doc.y, INK, 1.2);
    doc.y += 4;

    /* balances */
    heading(doc, 'Balances');
    drawTable(doc,
      [{}, { w: 150, align: 'right' }],
      ['Account', 'Balance'],
      model.balances.map(function (b) {
        return { cells: [b.k, b.v], bold: !!b.bold, fill: b.bold ? TOTAL_FILL : null };
      }));

    /* the date column is sized from the widest possible date in the phone's own font,
       so "28/08/2026" can never wrap, whatever font Android picks */
    const dateW = Math.ceil(measure(font(FS, true)).measureText('88/88/8888').width) + 2 * PAD_X + 4;

    /* pending sauda */
    if (model.saudas && model.saudas.length) {
      heading(doc, 'Pending Sauda');
      drawTable(doc,
        [{ w: dateW }, { w: 62 }, { w: 52 }, { w: 105, align: 'right' }, { w: 100, align: 'right' }, { align: 'right' }],
        ['Date', 'Action', 'Metal', 'Bhav', 'Weight', 'Pending'],
        model.saudas);
    }

    /* entries */
    heading(doc, 'All Entries (' + model.entries.length + ')');
    drawTable(doc,
      [{ w: dateW }, {}, { w: 125, align: 'right' }],
      ['Date', 'Particulars', 'Amount / Weight'],
      model.entries.length ? model.entries : [['', 'No entries.', '']]);

    /* footer on every page (needs the final page count) */
    const total = doc.pages.length;
    const ff = font(8, false);
    const leftTxt = fit('Billion Ledger  ·  ' + model.customer, CONTENT_W - 90, ff);
    doc.pages.forEach(function (ops, i) {
      ops.push({ k: 'l', x1: M_L, x2: M_L + CONTENT_W, y: PAGE_H - 38, c: RULE, w: 0.5 });
      ops.push({ k: 't', s: leftTxt, x: M_L, y: PAGE_H - 26, f: ff, c: MUTED, a: 'left' });
      ops.push({ k: 't', s: 'Page ' + (i + 1) + ' of ' + total, x: M_L + CONTENT_W, y: PAGE_H - 26, f: ff, c: MUTED, a: 'right' });
    });

    /* rasterise one page at a time (keeps memory low on phones) */
    const W = Math.round(PAGE_W * K), H = Math.round(PAGE_H * K);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const jpegs = [];

    return doc.pages.reduce(function (chain, ops) {
      return chain.then(function () {
        paint(ctx, ops, W, H);
        jpegs.push({ bytes: dataUrlToBytes(canvas.toDataURL('image/jpeg', JPEG_Q)), w: W, h: H });
        return tick();
      });
    }, Promise.resolve()).then(function () {
      canvas.width = canvas.height = 1;             /* release the bitmap */
      return {
        bytes: assemble(jpegs, 'Statement - ' + model.customer),
        pageCount: jpegs.length
      };
    });
  }

  return { build: build };
})();
