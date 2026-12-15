/* ============ js/pdf.js ============ */
App.PDF = (function () {
  const U = App.U, S = App.Store, B = App.Balances, N = App.Native;

  async function share(custId) {
    const c = S.byId(custId);
    if (!c) return;
    if (!window.jspdf || !window.jspdf.jsPDF) {
      U.toast('PDF library missing', 'err'); return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });

    const bal = B.compute(c);
    const rows = B.timeline(c).slice().reverse();
    const openSaudas = B.openSaudas(c);

    /* -------- header -------- */
    doc.setFillColor(242, 193, 78);
    doc.rect(0, 0, 210, 22, 'F');
    doc.setTextColor(20, 20, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('Billion Ledger', 14, 12);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('CUSTOMER STATEMENT', 14, 18);

    doc.setTextColor(40, 40, 40);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(c.name, 14, 32);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(110, 110, 110);
    doc.text('Generated: ' + U.nowStamp(), 14, 38);

    /* -------- balances table -------- */
    doc.autoTable({
      startY: 44,
      head: [['Account', 'Balance']],
      body: [
        ['Gold — MCX',           U.w3(bal.gold.mcx)    + ' g'],
        ['Gold — Premium',       U.w3(bal.gold.premium)+ ' g'],
        ['Gold — Weight Only',   U.w3(bal.gold.weight) + ' g'],
        ['Total Gold',           U.w3(bal.gold.total)  + ' g'],
        ['Silver — MCX',         U.w3(bal.silver.mcx)    + ' g'],
        ['Silver — Premium',     U.w3(bal.silver.premium)+ ' g'],
        ['Silver — Weight Only', U.w3(bal.silver.weight) + ' g'],
        ['Total Silver',         U.w3(bal.silver.total)  + ' g'],
        ['Cash',                 '₹' + Math.abs(bal.cash).toLocaleString('en-IN') + ' ' + (bal.cash >= 0 ? 'Cr' : 'Dr')],
        ['Bank',                 '₹' + Math.abs(bal.bank).toLocaleString('en-IN') + ' ' + (bal.bank >= 0 ? 'Cr' : 'Dr')],
        ['Total Cash + Bank',    '₹' + Math.abs(bal.totalCash).toLocaleString('en-IN') + ' ' + (bal.totalCash >= 0 ? 'Cr' : 'Dr')]
      ],
      theme: 'grid',
      headStyles: { fillColor: [242, 193, 78], textColor: [20, 20, 20], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 2 },
      columnStyles: { 1: { halign: 'right' } }
    });

    /* -------- pending sauda -------- */
    if (openSaudas.length) {
      doc.autoTable({
        startY: doc.lastAutoTable.finalY + 8,
        head: [['Pending Sauda', '', '', '', '', '']],
        body: [],
        theme: 'plain',
        headStyles: { fontStyle: 'bold', fontSize: 11, textColor: [40, 40, 40], halign: 'left' }
      });

      doc.autoTable({
        startY: doc.lastAutoTable.finalY,
        head: [['Date', 'Action', 'Metal', 'Bhav', 'Weight', 'Pending']],
        body: openSaudas.map(function (s) {
          return [
            U.fmtDate(s.date),
            U.capitalize(s.action),
            U.capitalize(s.metal),
            '₹' + U.money(s.bhav),
            U.w3(s.weight) + ' g',
            U.w3(s.pendingWeight) + ' g'
          ];
        }),
        theme: 'striped',
        headStyles: { fillColor: [242, 193, 78], textColor: [20, 20, 20] },
        styles: { fontSize: 8, cellPadding: 1.8 },
        columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } }
      });
    }

    /* -------- all entries -------- */
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 8,
      head: [['All Entries (' + rows.length + ')', '', '']],
      body: [],
      theme: 'plain',
      headStyles: { fontStyle: 'bold', fontSize: 11, textColor: [40, 40, 40], halign: 'left' }
    });

    doc.autoTable({
      startY: doc.lastAutoTable.finalY,
      head: [['Date', 'Particulars', 'Amount / Weight']],
      body: rows.map(function (r) {
        return [U.fmtDate(r.entry.date), describe(r.entry), valueOf(r.entry)];
      }),
      theme: 'striped',
      headStyles: { fillColor: [242, 193, 78], textColor: [20, 20, 20] },
      styles: { fontSize: 8, cellPadding: 1.8 },
      columnStyles: { 2: { halign: 'right' } },
      margin: { left: 14, right: 14 }
    });

    /* -------- page numbers -------- */
    const total = doc.internal.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 140);
      doc.text('Page ' + i + ' / ' + total, 196, 290, { align: 'right' });
    }

    /* -------- output -------- */
    const fileName = 'statement-' +
      c.name.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 30) + '-' +
      U.todayISO() + '.pdf';

    if (N.isNative()) {
      const Filesystem = N.plugin('Filesystem');
      const Share      = N.plugin('Share');
      if (Filesystem && Share) {
        try {
          const base64 = doc.output('datauristring').split(',')[1];
          const res = await Filesystem.writeFile({
            path: fileName,
            data: base64,
            directory: Filesystem.Directory.Cache
          });
          await Share.share({
            title: 'Customer Statement',
            text:  c.name + ' — Statement',
            url:   res.uri,
            dialogTitle: 'Share PDF'
          });
          U.toast('PDF ready', 'ok');
          return;
        } catch (e) {
          console.error(e);
          U.toast('PDF share failed: ' + (e.message || e), 'err');
          return;
        }
      }
    }

    /* web fallback */
    doc.save(fileName);
    U.toast('PDF downloaded', 'ok');
  }

  function describe(e) {
    if (e.kind === 'stock') return 'Stock ' + U.capitalize(e.action) + ' — ' + U.capitalize(e.metal) +
      ' (' + e.entryType.toUpperCase() + ') ' + U.w3(e.weight) + 'g @ ' + Number(e.purity).toFixed(2);
    if (e.kind === 'roundoff') return 'Round-off — ' + e.stockType.toUpperCase() + ' ' + U.capitalize(e.metal) +
      ' ' + U.w3(e.weight) + 'g';
    if (e.kind === 'cash') return 'Cash — ' + (e.dir > 0 ? 'Customer Paid' : 'Customer Received') +
      ' (' + (e.txnType === 'bank' ? 'Bank' : 'Cash') + ')';
    if (e.kind === 'sauda-paid') return 'Sauda Paid — ' + U.capitalize(e.metal) + ' ' + U.w3(e.weight) + 'g';
    if (e.kind === 'sauda-settle') return 'Sauda Settle — ' + U.capitalize(e.metal) + ' ' + U.w3(e.weight) + 'g';
    if (e.kind === 'sauda-exchange') return 'Sauda Exchange — ' + U.capitalize(e.metal) + ' ' + U.w3(e.weight) + 'g';
    return '';
  }
  function valueOf(e) {
    if (e.kind === 'stock' || e.kind === 'sauda-paid') return '₹' + U.money(e.amount);
    if (e.kind === 'roundoff') return '₹' + U.money(e.amount) + ' (' + U.w3(e.weight) + 'g)';
    if (e.kind === 'cash') return '₹' + U.money(e.amount) + ' ' + (e.dir > 0 ? 'Cr' : 'Dr');
    if (e.kind === 'sauda-settle' || e.kind === 'sauda-exchange') {
      const v = e.cashDelta || 0;
      return '₹' + U.money(v) + ' ' + (v >= 0 ? 'Cr' : 'Dr');
    }
    return '';
  }

  return { share: share };
})();