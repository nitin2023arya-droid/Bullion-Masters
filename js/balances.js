/* ============ js/balances.js ============ */
App.Balances = (function () {
  const C = App.Calc;

  function empty() {
    return {
      gold: { mcx: 0, premium: 0, weight: 0, total: 0 },
      silver: { mcx: 0, premium: 0, weight: 0, total: 0 },
      cash: 0, bank: 0, totalCash: 0
    };
  }
  function clone(b) { return JSON.parse(JSON.stringify(b)); }

  function finish(b) {
    ['gold', 'silver'].forEach(function (m) {
      b[m].mcx = C.r3(b[m].mcx);
      b[m].premium = C.r3(b[m].premium);
      b[m].weight = C.r3(b[m].weight);
      b[m].total = C.r3(b[m].mcx + b[m].premium + b[m].weight);
    });
    b.cash = C.rAmt(b.cash);
    b.bank = C.rAmt(b.bank);
    b.totalCash = b.cash + b.bank;
    return b;
  }

  function applyOne(b, e) {
    const acct = e.txnType === 'bank' ? 'bank' : 'cash';

    switch (e.kind) {

      case 'stock': {
        const sign = e.action === 'sale' ? 1 : -1;
        const m = e.metal;
        if (e.entryType === 'mcx') {
          b[m].mcx += sign * e.fineWeight;
          b[acct] += sign * e.amount;
        } else if (e.entryType === 'premium') {
          b[m].premium += sign * e.fineWeight;
          b[acct] += sign * e.amount;
        } else if (e.entryType === 'weight') {
          b[m].weight += sign * e.fineWeight;
        } else { /* 'cash' (A type) */
          b[acct] += sign * e.amount;
        }
        break;
      }

      case 'roundoff':
        b[e.metal][e.stockType] += e.stockDelta;
        b[acct] += e.cashDelta;
        break;

      case 'cash':
        b[acct] += e.dir * e.amount;
        break;

      case 'sauda-paid':
        /* NEW: cash effect now posts (0 for legacy entries without cashDelta) */
        b[acct] += (e.cashDelta || 0);
        break;

      case 'sauda-settle':
        b[acct] += e.cashDelta;
        break;

      case 'sauda-exchange':
        b[e.metal].weight += e.stockDelta;
        b[acct] += e.cashDelta;
        break;
    }
  }

  function compute(customer) {
    const b = empty();
    (customer.entries || []).forEach(function (e) { applyOne(b, e); });
    return finish(b);
  }

  function timeline(customer) {
    const b = empty();
    const rows = [];
    (customer.entries || []).forEach(function (e) {
      applyOne(b, e);
      rows.push({ entry: e, bal: finish(clone(b)) });
    });
    return rows;
  }

  function isZero(b) {
    return Math.abs(b.gold.total) < 0.0005 &&
      Math.abs(b.silver.total) < 0.0005 &&
      Math.abs(b.cash) < 0.5 &&
      Math.abs(b.bank) < 0.5;
  }

  function openSaudas(customer) {
    return (customer.saudas || []).filter(function (s) {
      return s.status !== 'closed' && s.pendingWeight > 0.0005;
    });
  }

  return {
    empty: empty, clone: clone, finish: finish, applyOne: applyOne,
    compute: compute, timeline: timeline, isZero: isZero, openSaudas: openSaudas
  };
})();