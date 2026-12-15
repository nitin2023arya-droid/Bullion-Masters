/* ============ js/roundOffEntry.js ============ */
App.RoundOff = (function () {
  const U = App.U, C = App.Calc, S = App.Store, UI = App.UI;
  let custId = null, editEntry = null, bodyEl = null;

  function defaultState() {
    return {
      stockType: 'weight', txnType: 'cash', metal: 'gold', mType: 'pure',
      weight: '', purity: '99.5', mcx: '', premium: '',
      date: U.todayISO(), notes: ''
    };
  }

  function open(cId, entry) {
    custId = cId;
    editEntry = entry || null;
    const st = entry ? {
      stockType: entry.stockType, txnType: entry.txnType,
      metal: entry.metal, mType: entry.mType,
      weight: entry.weight, purity: entry.purity,
      mcx: entry.mcx, premium: entry.premium,
      date: entry.date, notes: entry.notes || ''
    } : defaultState();

    const bal = App.Balances.compute(S.byId(custId));
    const cur = bal[st.metal][st.stockType];
    const curTxt = U.signed(cur, { unit: 'g' });

    bodyEl = UI.openModal({
      title: editEntry ? 'Edit Round-off Entry' : 'Round-off Entry',
      content:
        '<div class="info-box">Converting stock balance into cash. Direction is detected automatically from the current stock balance.</div>' +

        '<div class="fgroup"><label class="flabel">Select Stock</label>' +
          UI.radio('stockType', [
            { v: 'mcx', t: 'MCX' }, { v: 'premium', t: 'Premium' }, { v: 'weight', t: 'Weight Only' }
          ], st.stockType) + '</div>' +

        '<div class="fgroup"><label class="flabel">Transaction</label>' +
          UI.radio('txnType', [{ v: 'cash', t: 'Cash' }, { v: 'bank', t: 'Bank' }], st.txnType) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal</label>' +
          UI.radio('metal', [{ v: 'gold', t: 'Gold' }, { v: 'silver', t: 'Silver' }], st.metal) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal Type</label>' +
          UI.radio('mType', [{ v: 'pure', t: 'Pure' }, { v: 'impure', t: 'Impure' }], st.mType) + '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + st.weight + '"></div>' +
          '<div class="ffield"><label>Purity</label>' +
            '<input type="number" inputmode="decimal" step="0.01" data-f="purity" value="' + st.purity + '"></div>' +
          '<div class="ffield ro"><label>Fine Wt</label>' +
            '<div class="ro-val" data-c="fine">0.000</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>MCX</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="mcx" value="' + st.mcx + '"></div>' +
          '<div class="ffield"><label>Premium</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="premium" value="' + st.premium + '"></div>' +
          '<div class="ffield ro"><label>Bhav</label>' +
            '<div class="ro-val" data-c="bhav">—</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield ro"><label>Amount</label>' +
            '<div class="ro-val big" data-c="amount">₹0</div></div>' +
          '<div class="ffield ro"><label>Stock Effect</label>' +
            '<div class="ro-val" data-c="stockfx">—</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label>' +
            '<input type="date" data-f="date" value="' + st.date + '"></div>' +
          '<div class="ffield wide"><label>Notes</label>' +
            '<input type="text" data-f="notes" value="' + U.esc(st.notes) + '" placeholder="Optional"></div>' +
        '</div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="ro-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="ro-submit">Submit Entry</button>' +
        '</div>',
   onMount: function (body) {
  bodyEl = body;               // ← ADD THIS LINE
  body.addEventListener('input', function (e) {
    if (e.target.matches('[data-f]')) recalc();
  });
        body.addEventListener('radiochange', function (e) {
          const name = e.target.dataset.radio;
          if (name === 'metal' || name === 'mType') {
            const metal = UI.radioValue(body, 'metal');
            body.querySelector('[data-f="purity"]').value = metal === 'silver' ? '100' : '99.5';
          }
          recalc();
        });
        body.querySelector('#ro-reset').addEventListener('click', function () {
          if (editEntry) return;
          const d = defaultState();
          UI.radioSet(body, 'stockType', d.stockType);
          UI.radioSet(body, 'txnType', d.txnType);
          UI.radioSet(body, 'metal', d.metal);
          UI.radioSet(body, 'mType', d.mType);
          body.querySelector('[data-f="weight"]').value = '';
          body.querySelector('[data-f="purity"]').value = d.purity;
          body.querySelector('[data-f="mcx"]').value = '';
          body.querySelector('[data-f="premium"]').value = '';
          body.querySelector('[data-f="date"]').value = d.date;
          body.querySelector('[data-f="notes"]').value = '';
          recalc();
        });
        body.querySelector('#ro-submit').addEventListener('click', submit);
        recalc();
      }
    });
  }

  function recalc() {
    const body = bodyEl;
    const stockType = UI.radioValue(body, 'stockType');
    const metal = UI.radioValue(body, 'metal');
    const mType = UI.radioValue(body, 'mType');

    const mcxEl = body.querySelector('[data-f="mcx"]');
    const prEl = body.querySelector('[data-f="premium"]');

    /* stock = MCX  -> only MCX rate needed
       stock = PREMIUM -> only Premium rate needed
       stock = WEIGHT  -> both rates needed (full bhav) */
    mcxEl.disabled = (stockType === 'premium');
    prEl.disabled = (stockType === 'mcx');

    const weight = U.num(body.querySelector('[data-f="weight"]').value);
    const purity = U.num(body.querySelector('[data-f="purity"]').value);
    const mcx = U.num(mcxEl.value);
    const premium = U.num(prEl.value);

    const fine = C.fineWeight(metal, mType, weight, purity);
    let bhavVal = 0;
    if (stockType === 'mcx') bhavVal = mcx;
    else if (stockType === 'premium') bhavVal = premium;
    else bhavVal = C.bhav(mcx, premium);

    const amt = C.amount(fine, bhavVal, metal);

    const cust = S.byId(custId);
    const bal = App.Balances.compute(cust);
    let dir = 0;
    if (editEntry) {
      dir = editEntry.dir;
    } else {
      const cur = bal[metal][stockType];
      dir = cur > 0.0005 ? 1 : (cur < -0.0005 ? -1 : 0);
    }

    const stockDelta = dir ? -dir * fine : 0;
    const cashDelta = dir ? dir * amt : 0;

    body.querySelector('[data-c="fine"]').textContent = U.w3(fine);
    body.querySelector('[data-c="bhav"]').textContent = bhavVal ? '₹' + U.money(bhavVal) : '—';
    body.querySelector('[data-c="amount"]').textContent = '₹' + U.money(amt);
    body.querySelector('[data-c="stockfx"]').innerHTML = dir
      ? U.signed(stockDelta, { unit: 'g' })
      : '<span class="zero">No balance</span>';

    body._calc = { fine: fine, bhav: bhavVal, amount: amt, dir: dir, stockDelta: stockDelta, cashDelta: cashDelta };
  }

  function submit() {
    const body = bodyEl;
    const c = body._calc;
    const stockType = UI.radioValue(body, 'stockType');
    const metal = UI.radioValue(body, 'metal');

    if (!c.dir) { U.toast('No balance in this stock', 'err'); return; }
    if (!(c.fine > 0)) { U.toast('Weight required', 'err'); return; }
    if (!(c.bhav > 0)) { U.toast('Bhav required', 'err'); return; }

    const entry = {
      kind: 'roundoff',
      stockType: stockType,
      txnType: UI.radioValue(body, 'txnType'),
      metal: metal,
      mType: UI.radioValue(body, 'mType'),
      weight: C.r3(U.num(body.querySelector('[data-f="weight"]').value)),
      purity: U.num(body.querySelector('[data-f="purity"]').value),
      fineWeight: c.fine,
      mcx: U.num(body.querySelector('[data-f="mcx"]').value),
      premium: U.num(body.querySelector('[data-f="premium"]').value),
      bhav: c.bhav,
      amount: c.amount,
      dir: c.dir,
      stockDelta: c.stockDelta,
      cashDelta: c.cashDelta,
      date: body.querySelector('[data-f="date"]').value || U.todayISO(),
      notes: body.querySelector('[data-f="notes"]').value.trim()
    };

    if (editEntry) S.updateEntry(custId, editEntry.id, entry);
    else S.addEntry(custId, entry);

    UI.closeModal();
    App.Detail.refresh();
    U.toast('Round-off entry saved', 'ok');
  }

  return { open: open };
})();