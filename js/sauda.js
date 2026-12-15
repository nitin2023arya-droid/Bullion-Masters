/* ============ js/sauda.js ============ */
App.Sauda = (function () {
  const U = App.U, C = App.Calc, S = App.Store, UI = App.UI;
  let custId = null, editId = null, bodyEl = null;

  /* Recalculate a single sauda's pending weight from its linked entries */
  function recalcPending(cust, sauda) {
    let used = 0, isFinal = false;
    (cust.entries || []).forEach(function (e) {
      if (e.saudaId !== sauda.id) return;
      used += (e.qty || 0);
      if (e.final) isFinal = true;
    });
    let pending = sauda.weight - used;
    if (pending < 0) pending = 0;
    if (isFinal) pending = 0;
    sauda.pendingWeight = C.r3(pending);
    sauda.status = sauda.pendingWeight > 0.0005 ? 'open' : 'closed';
  }

  function recalcAllPending(cId) {
    const cust = S.byId(cId);
    if (!cust) return;
    (cust.saudas || []).forEach(function (s) { recalcPending(cust, s); });
    S.save();
  }

  /* ---------- form ---------- */
  function open(cId, saudaId) {
    custId = cId;
    editId = saudaId || null;
    const s = editId ? S.saudaById(custId, editId) : null;

    const st = s ? {
      action: s.action, txnType: s.txnType, metal: s.metal, mType: s.mType,
      weight: s.weight, mcx: s.mcx, premium: s.premium,
      date: s.date, notes: s.notes || ''
    } : {
      action: 'purchase', txnType: 'cash', metal: 'gold', mType: 'pure',
      weight: '', mcx: '', premium: '', date: U.todayISO(), notes: ''
    };

    bodyEl = UI.openModal({
      title: editId ? 'Edit Sauda Entry' : 'New Sauda Entry',
      content:
        '<div class="fgroup"><label class="flabel">Action</label>' +
          UI.radio('action', [{ v: 'purchase', t: 'Purchase' }, { v: 'sale', t: 'Sale' }], st.action) + '</div>' +

        '<div class="fgroup"><label class="flabel">Transaction</label>' +
          UI.radio('txnType', [{ v: 'cash', t: 'Cash' }, { v: 'bank', t: 'Bank' }], st.txnType) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal</label>' +
          UI.radio('metal', [{ v: 'gold', t: 'Gold' }, { v: 'silver', t: 'Silver' }], st.metal) + '</div>' +

        '<div class="fgroup"><label class="flabel">Metal Type</label>' +
          UI.radio('mType', [{ v: 'pure', t: 'Pure' }, { v: 'impure', t: 'Impure' }], st.mType) + '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Weight (g)</label>' +
            '<input type="number" inputmode="decimal" step="0.001" data-f="weight" value="' + st.weight + '"></div>' +
          '<div class="ffield ro"><label>Bhav</label>' +
            '<div class="ro-val" data-c="bhav">₹0</div></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>MCX</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="mcx" value="' + st.mcx + '"></div>' +
          '<div class="ffield"><label>Premium</label>' +
            '<input type="number" inputmode="numeric" step="1" data-f="premium" value="' + st.premium + '"></div>' +
        '</div>' +

        '<div class="frow">' +
          '<div class="ffield"><label>Date</label>' +
            '<input type="date" data-f="date" value="' + st.date + '"></div>' +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Notes</label>' +
          '<input type="text" data-f="notes" value="' + U.esc(st.notes) + '" placeholder="Optional"></div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="sd-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="sd-submit">Submit Entry</button>' +
        '</div>',
      onMount: function (body) {
        function recalc() {
          const mcx = U.num(body.querySelector('[data-f="mcx"]').value);
          const pr = U.num(body.querySelector('[data-f="premium"]').value);
          body.querySelector('[data-c="bhav"]').textContent = '₹' + U.money(C.bhav(mcx, pr));
        }
        body.addEventListener('input', recalc);
        body.querySelector('#sd-reset').addEventListener('click', function () {
          if (editId) return;
          body.querySelector('[data-f="weight"]').value = '';
          body.querySelector('[data-f="mcx"]').value = '';
          body.querySelector('[data-f="premium"]').value = '';
          body.querySelector('[data-f="notes"]').value = '';
          body.querySelector('[data-f="date"]').value = U.todayISO();
          recalc();
        });
        body.querySelector('#sd-submit').addEventListener('click', function () {
          const weight = U.num(body.querySelector('[data-f="weight"]').value);
          const mcx = U.num(body.querySelector('[data-f="mcx"]').value);
          const pr = U.num(body.querySelector('[data-f="premium"]').value);
          if (!(weight > 0)) { U.toast('Enter weight', 'err'); return; }
          if (!(C.bhav(mcx, pr) > 0)) { U.toast('Enter MCX / Premium', 'err'); return; }

          const payload = {
            action: UI.radioValue(body, 'action'),
            txnType: UI.radioValue(body, 'txnType'),
            metal: UI.radioValue(body, 'metal'),
            mType: UI.radioValue(body, 'mType'),
            weight: C.r3(weight),
            mcx: mcx,
            premium: pr,
            bhav: C.bhav(mcx, pr),
            date: body.querySelector('[data-f="date"]').value || U.todayISO(),
            notes: body.querySelector('[data-f="notes"]').value.trim()
          };

          if (editId) {
            S.updateSauda(custId, editId, payload);
            recalcAllPending(custId);
          } else {
            payload.pendingWeight = payload.weight;
            payload.status = 'open';
            S.addSauda(custId, payload);
          }

          UI.closeModal();
          App.Detail.refresh();
          U.toast('Sauda saved', 'ok');
        });
        recalc();
      }
    });
  }

  /* ---------- pending card ---------- */
  function cardHTML(cId, s) {
    const isSale = s.action === 'sale';
    return '' +
      '<div class="sauda-card' + (isSale ? ' sale' : '') + '">' +
        '<div class="entry-head">' +
          '<span class="entry-date">' + U.fmtDate(s.date) + '</span>' +
          '<span class="entry-title">Sauda ' + (isSale ? 'Sale' : 'Purchase') + '</span>' +
          '<span class="entry-type">' + (s.txnType === 'bank' ? 'BANK' : 'CASH') + '</span>' +
        '</div>' +
        '<div class="kv"><span class="k">Metal</span><span class="v">' +
          (s.metal === 'gold' ? '<span class="gold-t">Gold</span>' : '<span class="silver-t">Silver</span>') +
          ' · ' + U.capitalize(s.mType) + '</span></div>' +
        '<div class="kv"><span class="k">Bhav</span><span class="v">₹' + U.money(s.bhav) +
          ' <span class="muted">(₹' + U.money(s.mcx) + ' + ₹' + U.money(s.premium) + ')</span></span></div>' +
        '<div class="kv"><span class="k">Weight</span><span class="v">' + U.w3(s.weight) + ' g</span></div>' +
        '<div class="kv"><span class="k">Pending Weight</span><span class="v">' +
          '<span class="pending-pill">' + U.w3(s.pendingWeight) + ' g</span></span></div>' +
        (s.notes ? '<div class="entry-notes">' + U.esc(s.notes) + '</div>' : '') +

        '<div class="sauda-actions">' +
          '<button class="primary" data-act="paid" data-sid="' + s.id + '">PAID</button>' +
          '<button class="primary" data-act="settle" data-sid="' + s.id + '">SETTLE</button>' +
          '<button class="primary" data-act="exchange" data-sid="' + s.id + '">EXCHANGE</button>' +
        '</div>' +
        '<div class="sauda-actions second">' +
          '<button data-act="edit-sauda" data-sid="' + s.id + '">EDIT</button>' +
          '<button data-act="date-sauda" data-sid="' + s.id + '">DATE</button>' +
          '<button class="del" data-act="del-sauda" data-sid="' + s.id + '">DELETE</button>' +
        '</div>' +
      '</div>';
  }

  return {
    open: open, cardHTML: cardHTML,
    recalcPending: recalcPending, recalcAllPending: recalcAllPending
  };
})();