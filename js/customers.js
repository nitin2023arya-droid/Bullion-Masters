/* ============ js/customers.js ============ */
App.Home = (function () {
  const U = App.U, S = App.Store, B = App.Balances;
  let tab = 'all';
  let query = '';

  function init() {
    document.getElementById('btn-add-customer').addEventListener('click', addCustomer);
    document.getElementById('search-input').addEventListener('input', function (e) {
      query = e.target.value.trim().toLowerCase();
      render();
    });
    document.getElementById('home-tabs').addEventListener('click', function (e) {
      const t = e.target.closest('.tab');
      if (!t) return;
      U.$$('#home-tabs .tab').forEach(function (x) { x.classList.remove('active'); });
      t.classList.add('active');
      tab = t.dataset.tab;
      render();
    });
    document.getElementById('customer-list').addEventListener('click', function (e) {
      const card = e.target.closest('.cust-card');
      if (card) App.Detail.open(card.dataset.id);
    });
  }

  function addCustomer() {
    App.UI.promptBox('New Customer', 'Customer Name', '', function (name) {
      const c = S.addCustomer(name);
      render();
      U.toast('Customer added', 'ok');
      App.Detail.open(c.id);
    });
  }

  function rowHTML(label, dotClass, valueHTML) {
    return '<div class="row"><span class="k"><i class="dot ' + dotClass + '"></i>' +
      label + '</span><span class="v">' + valueHTML + '</span></div>';
  }

  function render() {
    const listEl = document.getElementById('customer-list');
    const emptyEl = document.getElementById('home-empty');

    const items = S.all().map(function (c) {
      const b = B.compute(c);
      const open = B.openSaudas(c);
      return { c: c, b: b, openCount: open.length };
    }).filter(function (it) {
      if (query && it.c.name.toLowerCase().indexOf(query) === -1) return false;
      if (tab === 'sauda') return it.openCount > 0;
      if (tab === 'balance') return !B.isZero(it.b);
      return true;
    }).sort(function (a, b) { return a.c.name.localeCompare(b.c.name); });

    if (!items.length) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      emptyEl.innerHTML = tab === 'sauda'
        ? 'No pending sauda.'
        : tab === 'balance'
          ? 'No outstanding balances.'
          : 'No customers yet.<br />Tap “+ Customer” to add one.';
      return;
    }
    emptyEl.classList.add('hidden');

    listEl.innerHTML = items.map(function (it) {
      return '' +
        '<div class="cust-card" data-id="' + it.c.id + '">' +
          '<div class="cust-top">' +
            '<div class="cust-name">' + U.esc(it.c.name) + '</div>' +
            (it.openCount ? '<span class="badge">SAUDA ' + it.openCount + '</span>' : '') +
            '<div class="chev">›</div>' +
          '</div>' +
          '<div class="cust-bal">' +
            rowHTML('Gold', 'gold', U.signed(it.b.gold.total, { unit: 'g' })) +
            rowHTML('Silver', 'silver', U.signed(it.b.silver.total, { unit: 'g' })) +
            rowHTML('Cash', 'cash', U.signedMoney(it.b.totalCash)) +
          '</div>' +
        '</div>';
    }).join('');
  }

  return { init: init, render: render };
})();