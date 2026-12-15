/* ============ js/ledger.js ============ */
App.Ledger = (function () {
  const U = App.U;

  /* Unified Bhav display: ₹1,44,950 (₹1,44,450 + ₹500) — same as sauda card */
  function bhavDisplay(mcx, premium) {
    mcx = Number(mcx) || 0;
    premium = Number(premium) || 0;
    const total = mcx + premium;
    return '₹' + U.money(total) +
      ' <span class="muted">(₹' + U.money(mcx) + ' + ₹' + U.money(premium) + ')</span>';
  }

  function totalsHTML(bal) {
    return '<div class="entry-totals">' +
      '<div><span class="lbl">GOLD</span>' + U.signed(bal.gold.total, { unit: 'g' }) + '</div>' +
      '<div><span class="lbl">SILVER</span>' + U.signed(bal.silver.total, { unit: 'g' }) + '</div>' +
      '<div><span class="lbl">CASH</span>' + U.signedMoney(bal.totalCash) + '</div>' +
      '</div>';
  }

  function actionsHTML(e) {
    return '<div class="entry-actions">' +
      '<button data-act="edit" data-id="' + e.id + '">EDIT</button>' +
      '<button data-act="date" data-id="' + e.id + '">DATE</button>' +
      '<button data-act="del" class="del" data-id="' + e.id + '">DELETE</button>' +
      '</div>';
  }

  function kv(k, v) {
    return '<div class="kv"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }
  function head(date, title, type) {
    return '<div class="entry-head">' +
      '<span class="entry-date">' + U.fmtDate(date) + '</span>' +
      '<span class="entry-title">' + title + '</span>' +
      (type ? '<span class="entry-type">' + type + '</span>' : '') +
      '</div>';
  }
  function notes(n) {
    return n ? '<div class="entry-notes">' + U.esc(n) + '</div>' : '';
  }
  function metalLabel(m) {
    return m === 'gold' ? '<span class="gold-t">Gold</span>' : '<span class="silver-t">Silver</span>';
  }
  function actionLabel(a) {
    return a === 'sale' ? '<span class="cr">Sale</span>' : '<span class="dr">Purchase</span>';
  }
  const TYPE_LABEL = { cash: 'CASH', mcx: 'MCX', premium: 'PREMIUM', weight: 'WEIGHT' };

  function cardHTML(e, bal) {
    let body = '';

    /* ---------- STOCK ENTRY ---------- */
    if (e.kind === 'stock') {
      body += head(e.date, 'Physical Stock Entry', TYPE_LABEL[e.entryType] + ' / ' +
        (e.txnType === 'bank' ? 'BANK' : 'CASH'));
      body += kv('Action', actionLabel(e.action));
      body += kv('Metal', metalLabel(e.metal) + ' · ' + U.capitalize(e.mType));
      body += kv('Weight', U.w3(e.weight) + ' g');
      body += kv('Purity', Number(e.purity).toFixed(2));
      body += kv('Fine Weight', U.w3(e.fineWeight) + ' g');
      if (e.entryType !== 'weight') {
        body += kv('Bhav', bhavDisplay(e.mcx, e.premium));
        const cashSign = e.action === 'sale' ? 1 : -1;
        body += kv('Amount', U.signedMoney(cashSign * e.amount));
      }
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    /* ---------- ROUND-OFF ---------- */
    if (e.kind === 'roundoff') {
      body += head(e.date, 'Round-off Entry', TYPE_LABEL[e.stockType] + ' / ' +
        (e.txnType === 'bank' ? 'BANK' : 'CASH'));
      body += kv('Metal', metalLabel(e.metal) + ' · ' + U.capitalize(e.mType));
      body += kv('Weight', U.w3(e.weight) + ' g');
      body += kv('Purity', Number(e.purity).toFixed(2));
      body += kv('Fine Weight', U.w3(e.fineWeight) + ' g');
      body += kv('Bhav', bhavDisplay(e.mcx, e.premium));
      body += kv('Stock Effect', U.signed(e.stockDelta, { unit: 'g' }));
      body += kv('Cash Effect', U.signedMoney(e.cashDelta));
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    /* ---------- CASH / BANK ---------- */
    if (e.kind === 'cash') {
      body += head(e.date, e.txnType === 'bank' ? 'Bank Entry' : 'Cash Entry',
        e.txnType === 'bank' ? 'BANK' : 'CASH');
      body += kv('Type', e.dir > 0 ? '<span class="cr">Customer Paid</span>'
        : '<span class="dr">Customer Received</span>');
      body += kv('Amount', U.signedMoney(e.dir * e.amount));
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    /* ---------- SAUDA PAID ---------- */
    if (e.kind === 'sauda-paid') {
      body += head(e.date, 'Sauda Paid Entry', 'PAID');
      body += kv('Sauda Action', e.saudaAction === 'sale'
        ? '<span class="cr">Sale</span>' : '<span class="dr">Purchase</span>');
      body += kv('Metal', metalLabel(e.metal));
      body += kv('Sauda Bhav', bhavDisplay(e.saudaMcx, e.saudaPremium));
      body += kv('Weight', U.w3(e.weight) + ' g');
      body += kv('Purity', Number(e.purity).toFixed(2));
      body += kv('Fine Weight', U.w3(e.fineWeight) + ' g');
      if (e.cashDelta !== undefined) {
        body += kv('Amount', U.signedMoney(e.cashDelta));
      } else {
        body += kv('Amount', '₹' + U.money(e.amount));
      }
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    /* ---------- SAUDA SETTLE ---------- */
    if (e.kind === 'sauda-settle') {
      body += head(e.date, 'Sauda Settle Entry', 'SETTLE');
      body += kv('Sauda Action', e.saudaAction === 'sale'
        ? '<span class="cr">Sale</span>' : '<span class="dr">Purchase</span>');
      body += kv('Metal', metalLabel(e.metal));
      body += kv('Sauda Bhav', bhavDisplay(e.saudaMcx, e.saudaPremium));
      body += kv('New Bhav', bhavDisplay(e.newMcx, e.newPremium));
      body += kv('Weight', U.w3(e.weight) + ' g');
      body += kv('Amount', U.signedMoney(e.cashDelta));
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    /* ---------- SAUDA EXCHANGE ---------- */
    if (e.kind === 'sauda-exchange') {
      body += head(e.date, 'Sauda Exchange Entry', 'EXCHANGE');
      body += kv('Sauda Action', e.saudaAction === 'sale'
        ? '<span class="cr">Sale</span>' : '<span class="dr">Purchase</span>');
      body += kv('Metal', metalLabel(e.metal));
      body += kv('Sauda Bhav', bhavDisplay(e.saudaMcx, e.saudaPremium));
      body += kv('Weight', U.w3(e.weight) + ' g');
      body += kv('Amount', U.signedMoney(e.cashDelta));
      body += kv('Stock Effect', U.signed(e.stockDelta, { unit: 'g' }));
      body += notes(e.notes);
      body += totalsHTML(bal);
      body += actionsHTML(e);
      return '<div class="entry-card">' + body + '</div>';
    }

    return '';
  }

  return { cardHTML: cardHTML, totalsHTML: totalsHTML };
})();