 /* ============ js/stockEntry.js ============ */
App.StockEntry = (function () {
  const U = App.U, C = App.Calc, S = App.Store, UI = App.UI;
  let custId = null;
  let editEntry = null;
  let blocks = [];
  let bodyEl = null;

  function blankBlock() {
    return {
      entryType: 'cash', txnType: 'cash', action: 'sale',
      metal: 'gold', mType: 'pure',
      weight: '', purity: '99.5', mcx: '', premium: '',
      date: U.todayISO(), notes: ''
    };
  }

  function blockHTML(b, i, count) {
    return '' +
      '<div class="entry-block" data-idx="' + i + '">' +
        '<div class="block-head">' +
          '<span class="block-title">Entry ' + (i + 1) + '</span>' +
          (count > 1 ? '<button type="button" class="btn-icon danger" data-remove="' + i + '">✕</button>' : '') +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Entry Type</label>' +
          UI.radio('entryType', [
            { v: 'cash', t: 'Cash' }, { v: 'mcx', t: 'MCX' },
            { v: 'premium', t: 'Premium' }, { v: 'weight', t: 'Weight' }
          ], b.entryType) + '</div>' +

        '<div class="fgroup"><label class="flabel">Transaction</label>' +
          UI.radio('txnType', [{ v: 'cash', t: 'Cash' }, { v: 'bank', t: 'Bank' }], b.txnType) + '</div>' +

        '<div class="fgroup"><label class="flabel">Action</label>' +
          UI.radio('action', [{ v: 'sale', t: 'Sale' }, { v: 'purchase', t: 'Purchase' }], b.action) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal</label>' +
          UI.radio('metal', [{ v: 'gold', t: 'Gold' }, { v: 'silver', t: 'Silver' }], b.metal) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal Type</label>' +
          UI.radio('mType', [{ v: 'pure', t: 'Pure' }, { v: 'impure', t: 'Impure' }], b.mType) + '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + b.weight + '"></div>' +
          '<div class="ffield"><label>Purity</label>' +
            '<input type="number" inputmode="decimal" step="0.01" data-f="purity" value="' + b.purity + '"></div>' +
          '<div class="ffield ro"><label>Fine Wt</label>' +
            '<div class="ro-val" data-c="fine">0.000</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>MCX</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="mcx" value="' + b.mcx + '"></div>' +
          '<div class="ffield"><label>Premium</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="premium" value="' + b.premium + '"></div>' +
          '<div class="ffield ro"><label>Bhav</label>' +
            '<div class="ro-val" data-c="bhav">—</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield wide ro"><label>Amount</label>' +
            '<div class="ro-val big" data-c="amount">₹0</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label>' +
            '<input type="date" data-f="date" value="' + b.date + '"></div>' +
          '<div class="ffield wide"><label>Notes</label>' +
            '<input type="text" data-f="notes" value="' + U.esc(b.notes) + '" placeholder="Optional"></div>' +
        '</div>' +
      '</div>';
  }

  function renderBlocks() {
    const wrap = bodyEl.querySelector('#stock-blocks');
    wrap.innerHTML = blocks.map(function (b, i) {
      return blockHTML(b, i, blocks.length);
    }).join('');
    recalcAll();
  }

  function recalcBlock(el) {
    const entryType = UI.radioValue(el, 'entryType');
    const metal = UI.radioValue(el, 'metal');
    const mType = UI.radioValue(el, 'mType');

    const wEl = el.querySelector('[data-f="weight"]');
    const pEl = el.querySelector('[data-f="purity"]');
    const mcxEl = el.querySelector('[data-f="mcx"]');
    const prEl = el.querySelector('[data-f="premium"]');

    mcxEl.disabled = (entryType === 'premium' || entryType === 'weight');
    prEl.disabled = (entryType === 'mcx' || entryType === 'weight');

    const weight = U.num(wEl.value);
    const purity = U.num(pEl.value);
    const mcx = U.num(mcxEl.value);
    const premium = U.num(prEl.value);

    const fine = C.fineWeight(metal, mType, weight, purity);
    let bhavVal = 0, amt = 0;

    if (entryType === 'cash') {
      bhavVal = C.bhav(mcx, premium);
      amt = C.amount(fine, bhavVal, metal);
    } else if (entryType === 'mcx') {
      bhavVal = mcx;
      amt = C.amount(fine, mcx, metal);
    } else if (entryType === 'premium') {
      bhavVal = premium;
      amt = C.amount(fine, premium, metal);
    }

    el.querySelector('[data-c="fine"]').textContent = U.w3(fine);
    el.querySelector('[data-c="bhav"]').textContent = bhavVal ? '₹' + U.money(bhavVal) : '—';
    el.querySelector('[data-c="amount"]').textContent = '₹' + U.money(amt);

    el._calc = { fine: fine, bhav: bhavVal, amount: amt };
  }

  function recalcAll() {
    const blockEls = U.$$('.entry-block', bodyEl);
    let totFine = 0, totAmt = 0;
    blockEls.forEach(function (el) {
      recalcBlock(el);
      if (el._calc) { totFine += el._calc.fine; totAmt += el._calc.amount; }
    });
    bodyEl.querySelector('#tot-fine').textContent = U.w3(totFine) + ' g';
    bodyEl.querySelector('#tot-amt').textContent = '₹' + U.money(totAmt);
  }

  function readBlock(el) {
    return {
      entryType: UI.radioValue(el, 'entryType'),
      txnType: UI.radioValue(el, 'txnType'),
      action: UI.radioValue(el, 'action'),
      metal: UI.radioValue(el, 'metal'),
      mType: UI.radioValue(el, 'mType'),
      weight: U.num(el.querySelector('[data-f="weight"]').value),
      purity: U.num(el.querySelector('[data-f="purity"]').value),
      mcx: U.num(el.querySelector('[data-f="mcx"]').value),
      premium: U.num(el.querySelector('[data-f="premium"]').value),
      date: el.querySelector('[data-f="date"]').value || U.todayISO(),
      notes: el.querySelector('[data-f="notes"]').value.trim()
    };
  }

  function open(cId, entry) {
    custId = cId;
    editEntry = entry || null;
    blocks = [];

    if (editEntry) {
      blocks.push({
        entryType: editEntry.entryType, txnType: editEntry.txnType,
        action: editEntry.action, metal: editEntry.metal, mType: editEntry.mType,
        weight: editEntry.weight, purity: editEntry.purity,
        mcx: editEntry.mcx, premium: editEntry.premium,
        date: editEntry.date, notes: editEntry.notes || ''
      });
    } else {
      blocks.push(blankBlock());
    }

    bodyEl = UI.openModal({
      title: editEntry ? 'Edit Stock Entry' : 'New Stock Entry',
      content:
        '<div id="stock-blocks"></div>' +
        (editEntry ? '' : '<button type="button" class="block-add" id="add-block">+ Add Entry</button>') +
        '<div class="form-totals">' +
          '<div>Total Fine Weight<b id="tot-fine">0.000 g</b></div>' +
          '<div>Total Amount<b id="tot-amt">₹0</b></div>' +
        '</div>' +
        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="btn-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="btn-submit">Submit Entry</button>' +
        '</div>',
         onMount: function (body) {
         bodyEl = body;               // ← ADD THIS LINE
         renderBlocks();

          const wrap = body.querySelector('#stock-blocks');  wrap.addEventListener('input', function (e) {
          if (e.target.matches('[data-f]')) recalcAll();
        });
        wrap.addEventListener('radiochange', function (e) {
          const el = e.target.closest('.entry-block');
          const name = e.target.dataset.radio;
          if (name === 'metal' || name === 'mType') {
            const metal = UI.radioValue(el, 'metal');
            el.querySelector('[data-f="purity"]').value = metal === 'silver' ? '100' : '99.5';
          }
          recalcAll();
        });
        wrap.addEventListener('click', function (e) {
          const rm = e.target.closest('[data-remove]');
          if (!rm) return;
          blocks.splice(parseInt(rm.dataset.remove, 10), 1);
          renderBlocks();
        });

        const addBtn = body.querySelector('#add-block');
        if (addBtn) addBtn.addEventListener('click', function () {
          blocks.push(blankBlock());
          renderBlocks();
        });

        body.querySelector('#btn-reset').addEventListener('click', function () {
          if (editEntry) return;
          blocks = [blankBlock()];
          renderBlocks();
        });

        body.querySelector('#btn-submit').addEventListener('click', submit);
      }
    });
  }

  function submit() {
    const blockEls = U.$$('.entry-block', bodyEl);
    const out = [];

    for (let i = 0; i < blockEls.length; i++) {
      const el = blockEls[i];
      const d = readBlock(el);

      if (!(d.weight > 0)) { U.toast('Entry ' + (i + 1) + ': weight required', 'err'); return; }
      if (!(d.purity > 0)) { U.toast('Entry ' + (i + 1) + ': purity required', 'err'); return; }
      if (d.entryType === 'cash' && !(d.mcx + d.premium > 0)) {
        U.toast('Entry ' + (i + 1) + ': enter MCX / Premium', 'err'); return;
      }
      if (d.entryType === 'mcx' && !(d.mcx > 0)) {
        U.toast('Entry ' + (i + 1) + ': enter MCX', 'err'); return;
      }
      if (d.entryType === 'premium' && !(d.premium > 0)) {
        U.toast('Entry ' + (i + 1) + ': enter Premium', 'err'); return;
      }

      const fine = C.fineWeight(d.metal, d.mType, d.weight, d.purity);
      let bhavVal = 0, amt = 0;
      if (d.entryType === 'cash') {
        bhavVal = C.bhav(d.mcx, d.premium);
        amt = C.amount(fine, bhavVal, d.metal);
      } else if (d.entryType === 'mcx') {
        bhavVal = d.mcx; amt = C.amount(fine, d.mcx, d.metal);
      } else if (d.entryType === 'premium') {
        bhavVal = d.premium; amt = C.amount(fine, d.premium, d.metal);
      }

      out.push({
        kind: 'stock',
        entryType: d.entryType, txnType: d.txnType, action: d.action,
        metal: d.metal, mType: d.mType,
        weight: C.r3(d.weight), purity: d.purity, fineWeight: fine,
        mcx: d.mcx, premium: d.premium, bhav: bhavVal, amount: amt,
        date: d.date, notes: d.notes
      });
    }

    if (editEntry) {
      S.updateEntry(custId, editEntry.id, out[0]);
    } else {
      out.forEach(function (e) { S.addEntry(custId, e); });
    }

    UI.closeModal();
    App.Detail.refresh();
    U.toast('Stock entry saved', 'ok');
  }

  return { open: open };
})();