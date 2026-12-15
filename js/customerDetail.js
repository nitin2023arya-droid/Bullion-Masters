/* ============ js/customerDetail.js ============ */
App.Detail = (function () {
  const U = App.U, S = App.Store, B = App.Balances, C = App.Calc;
  let custId = null;
  let tab = 'sauda';

  function init() {
    document.getElementById('btn-back').addEventListener('click', function () {
      App.Router.show('home');
      App.Home.render();
    });
    document.getElementById('btn-pdf').addEventListener('click', function () {
      App.PDF.share(custId);
    });
    document.getElementById('btn-cust-menu').addEventListener('click', openMenu);

    document.getElementById('detail-tabs').addEventListener('click', function (e) {
      const t = e.target.closest('.tab');
      if (!t) return;
      U.$$('#detail-tabs .tab').forEach(function (x) { x.classList.remove('active'); });
      t.classList.add('active');
      tab = t.dataset.tab;
      renderContent();
    });

    U.$$('.action-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!custId) return;
        const a = btn.dataset.action;
        if (a === 'stock') App.StockEntry.open(custId);
        else if (a === 'cash') App.CashEntry.open(custId);
        else if (a === 'sauda') App.Sauda.open(custId);
        else if (a === 'roundoff') App.RoundOff.open(custId);
      });
    });

    document.getElementById('detail-content').addEventListener('click', onContentClick);
  }

  function open(id) {
    custId = id;
    tab = 'sauda';
    U.$$('#detail-tabs .tab').forEach(function (x) {
      x.classList.toggle('active', x.dataset.tab === 'sauda');
    });
    render();
    App.Router.show('customer');
  }

  function refresh() {
    if (!custId) return;
    if (!S.byId(custId)) { App.Router.show('home'); App.Home.render(); return; }
    render();
    App.Home.render();
  }

  function render() {
    const c = S.byId(custId);
    if (!c) return;
    document.getElementById('cust-title').textContent = c.name;
    const b = B.compute(c);
    document.getElementById('cust-balances').innerHTML = balancesHTML(b);
    renderContent();
  }

  /* ---------------- balances panel ---------------- */
  function balRow(label, html, isTotal) {
    return '<div class="bal-row' + (isTotal ? ' total' : '') + '">' +
      '<span class="bal-k">' + label + '</span>' +
      '<span class="bal-v">' + html + '</span></div>';
  }

  function balancesHTML(b) {
    let h = '<div class="bal-card">';

    h += '<div class="bal-head"><i class="dot gold"></i>GOLD</div>';
    h += balRow('MCX', U.signed(b.gold.mcx, { unit: 'g' }));
    h += balRow('Premium', U.signed(b.gold.premium, { unit: 'g' }));
    h += balRow('Weight Only', U.signed(b.gold.weight, { unit: 'g' }));
    h += balRow('Total Gold', U.signed(b.gold.total, { unit: 'g' }), true);

    h += '<div class="bal-head" style="margin-top:8px"><i class="dot silver"></i>SILVER</div>';
    h += balRow('MCX', U.signed(b.silver.mcx, { unit: 'g' }));
    h += balRow('Premium', U.signed(b.silver.premium, { unit: 'g' }));
    h += balRow('Weight Only', U.signed(b.silver.weight, { unit: 'g' }));
    h += balRow('Total Silver', U.signed(b.silver.total, { unit: 'g' }), true);

    h += '<div class="bal-head" style="margin-top:8px"><i class="dot cash"></i>ACCOUNTS</div>';
    h += balRow('Cash', U.signedMoney(b.cash));
    h += balRow('Bank', U.signedMoney(b.bank));
    h += balRow('Total Cash', U.signedMoney(b.totalCash), true);

    h += '</div>';
    return h;
  }

  /* ---------------- content tabs ---------------- */
  function renderContent() {
    const c = S.byId(custId);
    const el = document.getElementById('detail-content');
    if (!c) return;

    if (tab === 'sauda') {
      const open = B.openSaudas(c).sort(function (a, b2) {
        return (b2.date || '').localeCompare(a.date || '');
      });
      if (!open.length) {
        el.innerHTML = '<div class="empty">No pending sauda.</div>';
        return;
      }
      el.innerHTML = open.map(function (s) { return App.Sauda.cardHTML(c.id, s); }).join('');
      return;
    }

    const rows = B.timeline(c).reverse();

    if (tab === 'cash') {
      const cashRows = rows.filter(function (r) { return r.entry.kind === 'cash'; });
      if (!cashRows.length) { el.innerHTML = '<div class="empty">No cash entries.</div>'; return; }
      el.innerHTML = cashRows.map(function (r) {
        return App.Ledger.cardHTML(r.entry, r.bal);
      }).join('');
      return;
    }

    if (!rows.length) { el.innerHTML = '<div class="empty">No entries yet.</div>'; return; }
    el.innerHTML = rows.map(function (r) {
      return App.Ledger.cardHTML(r.entry, r.bal);
    }).join('');
  }

  /* ---------------- delegated clicks ---------------- */
  function onContentClick(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const entryId = btn.dataset.id;
    const saudaId = btn.dataset.sid;

    if (saudaId && act !== 'del-sauda') {
      if (act === 'paid') return App.SaudaActions.paid(custId, saudaId);
      if (act === 'settle') return App.SaudaActions.settle(custId, saudaId);
      if (act === 'exchange') return App.SaudaActions.exchange(custId, saudaId);
      if (act === 'edit-sauda') return App.Sauda.open(custId, saudaId);
      if (act === 'date-sauda') {
        const s = S.saudaById(custId, saudaId);
        return App.UI.pickDate(s.date, function (v) {
          S.updateSauda(custId, saudaId, { date: v });
          refresh();
          U.toast('Date updated', 'ok');
        });
      }
    }
    if (act === 'del-sauda') {
      const s = S.saudaById(custId, saudaId);
      const linked = S.byId(custId).entries.filter(function (x) { return x.saudaId === saudaId; }).length;
      App.UI.confirmBox(
        'Delete this sauda' + (linked ? ' and its ' + linked + ' linked entry(ies)?' : '?'),
        function () {
          S.deleteSauda(custId, saudaId);
          refresh();
          U.toast('Sauda deleted', 'ok');
        }
      );
      return;
    }

    if (!entryId) return;

    if (act === 'edit') return editEntry(entryId);
    if (act === 'date') {
      const en = S.entryById(custId, entryId);
      return App.UI.pickDate(en.date, function (v) {
        S.updateEntry(custId, entryId, { date: v });
        refresh();
        U.toast('Date updated', 'ok');
      });
    }
    if (act === 'del') {
      App.UI.confirmBox('Delete this entry?', function () {
        S.deleteEntry(custId, entryId);
        App.Sauda.recalcAllPending(custId);
        refresh();
        U.toast('Entry deleted', 'ok');
      });
    }
  }

  function editEntry(entryId) {
    const en = S.entryById(custId, entryId);
    if (!en) return;
    if (en.kind === 'stock') return App.StockEntry.open(custId, en);
    if (en.kind === 'roundoff') return App.RoundOff.open(custId, en);
    if (en.kind === 'cash') return App.CashEntry.open(custId, en);
    if (en.kind === 'sauda-paid') return App.SaudaActions.paid(custId, en.saudaId, en);
    if (en.kind === 'sauda-settle') return App.SaudaActions.settle(custId, en.saudaId, en);
    if (en.kind === 'sauda-exchange') return App.SaudaActions.exchange(custId, en.saudaId, en);
  }

  /* ---------------- customer menu ---------------- */
  function openMenu() {
    const c = S.byId(custId);
    App.UI.openModal({
      title: U.esc(c.name),
      content:
        '<div class="form-actions" style="flex-direction:column">' +
          '<button type="button" class="btn-ghost" id="m-rename">✏️ Rename Customer</button>' +
          '<button type="button" class="btn-ghost" id="m-pdf">⤴️ Share PDF Statement</button>' +
          '<button type="button" class="btn-danger" id="m-del">🗑 Delete Customer</button>' +
        '</div>',
      onMount: function (body) {
        body.querySelector('#m-rename').addEventListener('click', function () {
          App.UI.closeModal();
          App.UI.promptBox('Rename Customer', 'Customer Name', c.name, function (v) {
            S.renameCustomer(custId, v);
            refresh();
            U.toast('Renamed', 'ok');
          });
        });
        body.querySelector('#m-pdf').addEventListener('click', function () {
          App.UI.closeModal();
          App.PDF.share(custId);
        });
        body.querySelector('#m-del').addEventListener('click', function () {
          App.UI.closeModal();
          App.UI.confirmBox('Delete "' + c.name + '" and all their entries?', function () {
            S.deleteCustomer(custId);
            custId = null;
            App.Router.show('home');
            App.Home.render();
            U.toast('Customer deleted', 'ok');
          });
        });
      }
    });
  }

  return { init: init, open: open, refresh: refresh, get custId() { return custId; } };
})();