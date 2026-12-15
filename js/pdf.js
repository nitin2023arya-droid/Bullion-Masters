/* ============ js/pdf.js ============
 * Customer statement.
 *   Browser (Chrome)  : HTML -> #print-area -> window.print()   (unchanged behaviour)
 *   Android app       : canvas PDF (js/pdfCanvas.js) -> share sheet
 * Both paths are built from the same data model so they always show the same numbers.
 */
App.PDF = (function () {
  const U = App.U, S = App.Store, B = App.Balances;
  let busy = false;

  /* ---------------- text helpers ---------------- */
  function inr(n) {
    return '₹' + Math.abs(n).toLocaleString('en-IN') + ' ' + (n >= 0 ? 'Cr' : 'Dr');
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

  /* ---------------- data model ---------------- */
  function balanceRows(bal) {
    function r(k, v, bold) { return { k: k, v: v, bold: !!bold }; }
    return [
      r('Gold — MCX', U.w3(bal.gold.mcx) + ' g'),
      r('Gold — Premium', U.w3(bal.gold.premium) + ' g'),
      r('Gold — Weight Only', U.w3(bal.gold.weight) + ' g'),
      r('Total Gold', U.w3(bal.gold.total) + ' g', true),
      r('Silver — MCX', U.w3(bal.silver.mcx) + ' g'),
      r('Silver — Premium', U.w3(bal.silver.premium) + ' g'),
      r('Silver — Weight Only', U.w3(bal.silver.weight) + ' g'),
      r('Total Silver', U.w3(bal.silver.total) + ' g', true),
      r('Cash Account', inr(bal.cash)),
      r('Bank Account', inr(bal.bank)),
      r('Total Cash + Bank', inr(bal.totalCash), true)
    ];
  }

  function buildModel(c) {
    const bal = B.compute(c);
    const rows = B.timeline(c).slice().reverse();
    return {
      customer: c.name,
      generated: U.nowStamp(),
      balances: balanceRows(bal),
      saudas: B.openSaudas(c).map(function (s) {
        return [U.fmtDate(s.date), U.capitalize(s.action), U.capitalize(s.metal),
          '₹' + U.money(s.bhav), U.w3(s.weight) + ' g', U.w3(s.pendingWeight) + ' g'];
      }),
      entries: rows.map(function (r) {
        return [U.fmtDate(r.entry.date), describe(r.entry), valueOf(r.entry)];
      })
    };
  }

  /* ---------------- browser: HTML + window.print() ---------------- */
  function toHTML(m) {
    let h = '<div class="print-doc">';
    h += '<h1>Billion Ledger</h1>';
    h += '<div class="p-sub">CUSTOMER STATEMENT</div>';
    h += '<div class="p-cust">' + U.esc(m.customer) + '</div>';
    h += '<div style="font-size:11px;color:#555;margin-bottom:12px">Generated: ' + m.generated + '</div>';

    h += '<h2>Balances</h2>';
    h += '<table><tr><th>Account</th><th style="text-align:right">Balance</th></tr>';
    m.balances.forEach(function (b) {
      h += '<tr><td>' + (b.bold ? '<b>' + b.k + '</b>' : b.k) + '</td><td class="num">' + b.v + '</td></tr>';
    });
    h += '</table>';

    if (m.saudas.length) {
      h += '<h2>Pending Sauda</h2>';
      h += '<table><tr><th>Date</th><th>Action</th><th>Metal</th><th style="text-align:right">Bhav</th>' +
        '<th style="text-align:right">Weight</th><th style="text-align:right">Pending</th></tr>';
      m.saudas.forEach(function (s) {
        h += '<tr><td>' + s[0] + '</td><td>' + s[1] + '</td><td>' + s[2] + '</td>' +
          '<td class="num">' + s[3] + '</td><td class="num">' + s[4] + '</td><td class="num">' + s[5] + '</td></tr>';
      });
      h += '</table>';
    }

    h += '<h2>All Entries (' + m.entries.length + ')</h2>';
    h += '<table><tr><th>Date</th><th>Particulars</th><th style="text-align:right">Amount / Weight</th></tr>';
    m.entries.forEach(function (r) {
      h += '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="num">' + r[2] + '</td></tr>';
    });
    h += '</table>';

    h += '</div>';
    return h;
  }

  function printInBrowser(c) {
    const area = document.getElementById('print-area');
    area.innerHTML = toHTML(buildModel(c));
    document.body.classList.add('printing');

    setTimeout(function () {
      window.print();
      setTimeout(function () { document.body.classList.remove('printing'); }, 400);
    }, 60);
  }

  /* ---------------- Android: canvas PDF + share sheet ---------------- */
  function shareOnAndroid(c) {
    if (busy) return;
    busy = true;
    U.toast('Preparing PDF…');

    /* let the toast paint before the (short) heavy work starts */
    setTimeout(function () {
      App.PdfCanvas.build(buildModel(c))
        .then(function (pdf) {
          return App.Native.shareFile({
            filename: 'Statement - ' + c.name + ' - ' + U.todayISO() + '.pdf',
            base64: App.Native.bytesToBase64(pdf.bytes),
            title: 'Statement - ' + c.name,
            dialogTitle: 'Share statement'
          });
        })
        .catch(function (err) {
          console.error(err);
          U.toast('PDF failed: ' + App.Native.errText(err), 'err');
        })
        .then(function () { busy = false; });
    }, 60);
  }

  function share(custId) {
    const c = S.byId(custId);
    if (!c) return;
    if (App.Native && App.Native.isNative()) shareOnAndroid(c);
    else printInBrowser(c);
  }

  return { share: share, buildModel: buildModel, toHTML: toHTML };
})();
