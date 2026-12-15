/* ============ js/cashEntry.js ============ */
App.CashEntry = (function () {
  const U = App.U, S = App.Store, UI = App.UI;
  let custId = null, editEntry = null, bodyEl = null;

  function open(cId, entry) {
    custId = cId;
    editEntry = entry || null;

    const dir = entry ? entry.dir : 1;           /* 1 = paid(Cr), -1 = received(Dr) */
    const txn = entry ? entry.txnType : 'cash';
    const amount = entry ? entry.amount : '';
    const date = entry ? entry.date : U.todayISO();
    const notes = entry ? (entry.notes || '') : '';

    bodyEl = UI.openModal({
      title: editEntry ? 'Edit Cash Entry' : 'Cash Entry',
      content:
        '<div class="fgroup"><label class="flabel">Type</label>' +
          UI.radio('dir', [{ v: '1', t: 'Customer Paid' }, { v: '-1', t: 'Customer Received' }], String(dir)) +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Account</label>' +
          UI.radio('txnType', [{ v: 'cash', t: 'Cash' }, { v: 'bank', t: 'Bank' }], txn) +
        '</div>' +

        '<div class="fgroup big-amount"><label class="flabel">Amount (₹)</label>' +
          '<input type="number" inputmode="numeric" step="1" data-f="amount" value="' + amount + '" placeholder="0">' +
        '</div>' +

        '<div class="keypad" id="keypad">' +
          '<button type="button" data-k="00">00</button>' +
          '<button type="button" data-k="000">000</button>' +
          '<button type="button" data-k="0000">0000</button>' +
          '<button type="button" data-k="00000">00000</button>' +
          '<button type="button" data-k="back">⌫</button>' +
          '<button type="button" data-k="clear">C</button>' +
        '</div>' +

        '<div class="frow" style="margin-top:14px">' +
          '<div class="ffield"><label>Date</label>' +
            '<input type="date" data-f="date" value="' + date + '"></div>' +
        '</div>' +

        '<div class="fgroup"><label class="flabel">Notes</label>' +
          '<input type="text" data-f="notes" value="' + U.esc(notes) + '" placeholder="Optional">' +
        '</div>' +

        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-ghost" id="cs-reset">Reset</button>' +
          '<button type="button" class="btn-primary" id="cs-submit">Save Entry</button>' +
        '</div>',
      onMount: function (body) {
        const amtEl = body.querySelector('[data-f="amount"]');

        body.querySelector('#keypad').addEventListener('click', function (e) {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const k = b.dataset.k;
          if (k === 'clear') { amtEl.value = ''; return; }
          if (k === 'back') { amtEl.value = String(amtEl.value).slice(0, -1); return; }
          amtEl.value = String(amtEl.value || '') + k;
        });

        body.querySelector('#cs-reset').addEventListener('click', function () {
          if (editEntry) return;
          amtEl.value = '';
          body.querySelector('[data-f="notes"]').value = '';
          body.querySelector('[data-f="date"]').value = U.todayISO();
        });

        body.querySelector('#cs-submit').addEventListener('click', function () {
          const d = parseInt(UI.radioValue(body, 'dir'), 10);
          const amt = Math.round(U.num(amtEl.value));
          if (!(amt > 0)) { U.toast('Enter amount', 'err'); return; }

          const entry = {
            kind: 'cash',
            dir: d,
            txnType: UI.radioValue(body, 'txnType'),
            amount: amt,
            date: body.querySelector('[data-f="date"]').value || U.todayISO(),
            notes: body.querySelector('[data-f="notes"]').value.trim()
          };

          if (editEntry) S.updateEntry(custId, editEntry.id, entry);
          else S.addEntry(custId, entry);

          UI.closeModal();
          App.Detail.refresh();
          U.toast('Cash entry saved', 'ok');
        });
      }
    });
  }

  return { open: open };
})();