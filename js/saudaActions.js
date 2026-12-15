/* ============ js/saudaActions.js ============ */
App.SaudaActions = (function () {
  const U = App.U, C = App.Calc, S = App.Store, UI = App.UI;

  /* ===================== PAID ===================== */
  function paid(custId, saudaId, editEntry) {
    const c = S.byId(custId);
    const s = S.saudaById(custId, saudaId);
    if (!c || !s) return;

    const e = editEntry || null;
    const dfltPurity = s.metal === 'silver' ? '100' : '99.5';

    UI.openModal({
      title: editEntry ? 'Edit Paid Entry' : 'Metal Delivery (Paid)',
      content:
        '<div class="info-box">' +
          'Booking Weight: <b>' + U.w3(s.weight) + ' g</b><br>' +
          'Pending Weight: <b>' + U.w3(s.pendingWeight) + ' g</b><br>' +
          'Booking Bhav: <b>' + '₹' + U.money(s.bhav) +
            ' <span class="muted">(₹' + U.money(s.mcx) + ' + ₹' + U.money(s.premium) + ')</span></b><br>' +
          'Metal: <b>' + U.capitalize(s.metal) + '</b> &nbsp;·&nbsp; Action: <b>' + U.capitalize(s.action) + '</b>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight to Deliver (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + (e ? e.weight : '') + '"></div>' +
          '<div class="ffield"><label>Purity (%)</label>' +
            '<input type="number" inputmode="decimal" step="0.01" data-f="purity" value="' + (e ? e.purity : dfltPurity) + '"></div>' +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Metal Type</label>' +
          UI.radio('mType', [{ v: 'pure', t: 'Pure' }, { v: 'impure', t: 'Impure' }], e ? e.mType : s.mType) +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Delivery Mode</label>' +
          UI.radio('mode', [{ v: 'normal', t: 'Normal' }, { v: 'final', t: 'Final' }], e && e.final ? 'final' : 'normal') +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield ro"><label>Fine Weight</label><div class="ro-val" data-c="fine">0.000</div></div>' +
          '<div class="ffield ro"><label>Amount</label><div class="ro-val" data-c="amount">₹0</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield wide ro"><label>Cash Effect</label><div class="ro-val" data-c="cashfx">₹0</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label><input type="date" data-f="date" value="' + (e ? e.date : U.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="fgroup"><label class="flabel">Notes</label>' +
          '<input type="text" data-f="notes" value="' + U.esc(e ? e.notes : '') + '" placeholder="Optional"></div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="x-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="x-save">Save Entry</button>' +
        '</div>',
      onMount: function (body) {
        function recalc() {
          const metal = s.metal;
          const mType = UI.radioValue(body, 'mType');
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          const p = U.num(body.querySelector('[data-f="purity"]').value);
          const fine = C.fineWeight(metal, mType, w, p);
          const amt = C.amount(fine, s.bhav, metal);
          const cashDelta = (s.action === 'purchase') ? -amt : amt;
          body.querySelector('[data-c="fine"]').textContent = U.w3(fine) + ' g';
          body.querySelector('[data-c="amount"]').textContent = '₹' + U.money(amt);
          body.querySelector('[data-c="cashfx"]').innerHTML = U.signedMoney(cashDelta);
        }
        body.addEventListener('input', recalc);
        body.addEventListener('radiochange', recalc);

        body.querySelector('#x-reset').addEventListener('click', function () {
          if (editEntry) return;
          body.querySelector('[data-f="weight"]').value = '';
          body.querySelector('[data-f="purity"]').value = dfltPurity;
          body.querySelector('[data-f="notes"]').value = '';
          body.querySelector('[data-f="date"]').value = U.todayISO();
          UI.radioSet(body, 'mode', 'normal');
          recalc();
        });

        body.querySelector('#x-save').addEventListener('click', function () {
          const metal = s.metal;
          const mType = UI.radioValue(body, 'mType');
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          const p = U.num(body.querySelector('[data-f="purity"]').value);
          const mode = UI.radioValue(body, 'mode');
          if (!(w > 0)) { U.toast('Enter weight', 'err'); return; }
          if (!(p > 0)) { U.toast('Enter purity', 'err'); return; }

          const fine = C.fineWeight(metal, mType, w, p);
          const amt = C.amount(fine, s.bhav, metal);
          const cashDelta = (s.action === 'purchase') ? -amt : amt;

          const payload = {
            kind: 'sauda-paid',
            saudaId: s.id,
            saudaAction: s.action,
            metal: metal,
            saudaBhav: s.bhav,
            saudaMcx: s.mcx,               /* NEW */
            saudaPremium: s.premium,       /* NEW */
            weight: C.r3(w),
            purity: p,
            mType: mType,
            fineWeight: fine,
            qty: fine,
            amount: amt,
            cashDelta: cashDelta,
            final: mode === 'final',
            txnType: s.txnType,
            date: body.querySelector('[data-f="date"]').value || U.todayISO(),
            notes: body.querySelector('[data-f="notes"]').value.trim()
          };

          if (editEntry) S.updateEntry(custId, editEntry.id, payload);
          else S.addEntry(custId, payload);

          App.Sauda.recalcAllPending(custId);
          UI.closeModal();
          App.Detail.refresh();
          U.toast('Paid entry saved', 'ok');
        });
        recalc();
      }
    });
  }

  /* ===================== SETTLE ===================== */
  function settle(custId, saudaId, editEntry) {
    const c = S.byId(custId);
    const s = S.saudaById(custId, saudaId);
    if (!c || !s) return;

    const e = editEntry || null;

    UI.openModal({
      title: editEntry ? 'Edit Settle Entry' : 'Metal Delivery — Settle',
      content:
        '<div class="info-box">' +
          'Booking Weight: <b>' + U.w3(s.weight) + ' g</b><br>' +
          'Pending Weight: <b>' + U.w3(s.pendingWeight) + ' g</b><br>' +
          'Booking Bhav: <b>' + '₹' + U.money(s.bhav) +
            ' <span class="muted">(₹' + U.money(s.mcx) + ' + ₹' + U.money(s.premium) + ')</span></b><br>' +
          'Metal: <b>' + U.capitalize(s.metal) + '</b> &nbsp;·&nbsp; Action: <b>' + U.capitalize(s.action) + '</b>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight to Deliver (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + (e ? e.weight : '') + '"></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>New MCX</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="mcx" value="' + (e ? e.newMcx : '') + '"></div>' +
          '<div class="ffield"><label>New Premium</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="premium" value="' + (e ? e.newPremium : '') + '"></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield ro"><label>New Bhav</label><div class="ro-val" data-c="newbhav">₹0</div></div>' +
          '<div class="ffield ro"><label>Amount</label><div class="ro-val" data-c="amount">₹0</div></div>' +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Delivery Mode</label>' +
          UI.radio('mode', [{ v: 'normal', t: 'Normal' }, { v: 'final', t: 'Final' }], e && e.final ? 'final' : 'normal') +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Cash Effect</label>' +
          '<div class="ro-val" data-c="casheffect" style="background:var(--surface-3);border:1px solid var(--line);border-radius:10px;padding:11px 12px;font-weight:700">₹0</div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label><input type="date" data-f="date" value="' + (e ? e.date : U.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="fgroup"><label class="flabel">Notes</label>' +
          '<input type="text" data-f="notes" value="' + U.esc(e ? e.notes : '') + '" placeholder="Optional"></div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="x-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="x-save">Save Entry</button>' +
        '</div>',
      onMount: function (body) {
        function recalc() {
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          const mcx = U.num(body.querySelector('[data-f="mcx"]').value);
          const pr = U.num(body.querySelector('[data-f="premium"]').value);
          const newBhav = C.bhav(mcx, pr);
          const diff = newBhav - s.bhav;
          const rawAmt = C.amount(C.r3(w), Math.abs(diff), s.metal);
          let signedAmt = 0;
          if (diff !== 0) {
            const profitForCustomer = (s.action === 'purchase') ? diff > 0 : diff < 0;
            signedAmt = profitForCustomer ? rawAmt : -rawAmt;
          }
          body.querySelector('[data-c="newbhav"]').textContent = '₹' + U.money(newBhav);
          body.querySelector('[data-c="amount"]').textContent = '₹' + U.money(rawAmt);
          body.querySelector('[data-c="casheffect"]').innerHTML = U.signedMoney(signedAmt);
          body._calc = { newBhav: newBhav, rawAmt: rawAmt, signedAmt: signedAmt };
        }
        body.addEventListener('input', recalc);

        body.querySelector('#x-reset').addEventListener('click', function () {
          if (editEntry) return;
          body.querySelector('[data-f="weight"]').value = '';
          body.querySelector('[data-f="mcx"]').value = '';
          body.querySelector('[data-f="premium"]').value = '';
          body.querySelector('[data-f="notes"]').value = '';
          body.querySelector('[data-f="date"]').value = U.todayISO();
          UI.radioSet(body, 'mode', 'normal');
          recalc();
        });

        body.querySelector('#x-save').addEventListener('click', function () {
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          const mode = UI.radioValue(body, 'mode');
          if (!(w > 0)) { U.toast('Enter weight', 'err'); return; }
          if (w > s.pendingWeight + 0.0005) {
            U.toast('Weight exceeds pending weight', 'err'); return;
          }
          if (!body._calc.newBhav) { U.toast('Enter new bhav', 'err'); return; }

          const payload = {
            kind: 'sauda-settle',
            saudaId: s.id,
            saudaAction: s.action,
            metal: s.metal,
            saudaBhav: s.bhav,
            saudaMcx: s.mcx,               /* NEW */
            saudaPremium: s.premium,       /* NEW */
            newMcx: U.num(body.querySelector('[data-f="mcx"]').value),
            newPremium: U.num(body.querySelector('[data-f="premium"]').value),
            newBhav: body._calc.newBhav,
            weight: C.r3(w),
            qty: C.r3(w),
            amount: body._calc.rawAmt,
            cashDelta: body._calc.signedAmt,
            final: mode === 'final',
            txnType: s.txnType,
            date: body.querySelector('[data-f="date"]').value || U.todayISO(),
            notes: body.querySelector('[data-f="notes"]').value.trim()
          };

          if (editEntry) S.updateEntry(custId, editEntry.id, payload);
          else S.addEntry(custId, payload);

          App.Sauda.recalcAllPending(custId);
          UI.closeModal();
          App.Detail.refresh();
          U.toast('Settle entry saved', 'ok');
        });
        recalc();
      }
    });
  }

  /* ===================== EXCHANGE ===================== */
  function exchange(custId, saudaId, editEntry) {
    const c = S.byId(custId);
    const s = S.saudaById(custId, saudaId);
    if (!c || !s) return;

    const e = editEntry || null;

    UI.openModal({
      title: editEntry ? 'Edit Exchange Entry' : 'Metal Delivery — Exchange',
      content:
        '<div class="info-box">' +
          'Booking Weight: <b>' + U.w3(s.weight) + ' g</b><br>' +
          'Pending Weight: <b>' + U.w3(s.pendingWeight) + ' g</b><br>' +
          'Booking Bhav: <b>' + '₹' + U.money(s.bhav) +
            ' <span class="muted">(₹' + U.money(s.mcx) + ' + ₹' + U.money(s.premium) + ')</span></b><br>' +
          'Metal: <b>' + U.capitalize(s.metal) + '</b> &nbsp;·&nbsp; Action: <b>' + U.capitalize(s.action) + '</b>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight to Deliver (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + (e ? e.weight : '') + '"></div>' +
          '<div class="ffield ro"><label>Amount</label><div class="ro-val" data-c="amount">₹0</div></div>' +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Effect Preview</label>' +
          '<div class="info-box" style="margin-bottom:0" data-c="fx"></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label><input type="date" data-f="date" value="' + (e ? e.date : U.todayISO()) + '"></div>' +
        '</div>' +
        '<div class="fgroup"><label class="flabel">Notes</label>' +
          '<input type="text" data-f="notes" value="' + U.esc(e ? e.notes : '') + '" placeholder="Optional"></div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="x-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="x-save">Save Entry</button>' +
        '</div>',
      onMount: function (body) {
        function recalc() {
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          const amt = C.amount(C.r3(w), s.bhav, s.metal);
          const cashDelta = (s.action === 'purchase') ? -amt : amt;
          const stockDelta = (s.action === 'purchase') ? w : -w;
          body.querySelector('[data-c="amount"]').textContent = '₹' + U.money(amt);
          body.querySelector('[data-c="fx"]').innerHTML =
            'Cash / Bank: ' + U.signedMoney(cashDelta) +
            '<br>Weight Only Stock: ' + U.signed(stockDelta, { unit: 'g' });
          body._calc = { amt: amt, cashDelta: cashDelta, stockDelta: stockDelta };
        }
        body.addEventListener('input', recalc);

        body.querySelector('#x-reset').addEventListener('click', function () {
          if (editEntry) return;
          body.querySelector('[data-f="weight"]').value = '';
          body.querySelector('[data-f="notes"]').value = '';
          body.querySelector('[data-f="date"]').value = U.todayISO();
          recalc();
        });

        body.querySelector('#x-save').addEventListener('click', function () {
          const w = U.num(body.querySelector('[data-f="weight"]').value);
          if (!(w > 0)) { U.toast('Enter weight', 'err'); return; }
          if (w > s.pendingWeight + 0.0005) {
            U.toast('Weight exceeds pending weight', 'err'); return;
          }

          const payload = {
            kind: 'sauda-exchange',
            saudaId: s.id,
            saudaAction: s.action,
            metal: s.metal,
            saudaBhav: s.bhav,
            saudaMcx: s.mcx,               /* NEW */
            saudaPremium: s.premium,       /* NEW */
            weight: C.r3(w),
            qty: C.r3(w),
            amount: body._calc.amt,
            cashDelta: body._calc.cashDelta,
            stockDelta: body._calc.stockDelta,
            txnType: s.txnType,
            date: body.querySelector('[data-f="date"]').value || U.todayISO(),
            notes: body.querySelector('[data-f="notes"]').value.trim()
          };

          if (editEntry) S.updateEntry(custId, editEntry.id, payload);
          else S.addEntry(custId, payload);

          App.Sauda.recalcAllPending(custId);
          UI.closeModal();
          App.Detail.refresh();
          U.toast('Exchange entry saved', 'ok');
        });
        recalc();
      }
    });
  }

  return { paid: paid, settle: settle, exchange: exchange };
})();