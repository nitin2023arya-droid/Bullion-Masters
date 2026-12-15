/* ============ js/calc.js ============ */
App.Calc = (function () {
  /* Bhav divisor:  gold quoted per 10 g, silver quoted per 1000 g */
  const DIV = { gold: 10, silver: 1000 };

  function r3(n) {
    if (!isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 1000) / 1000;
  }
  function rAmt(n) {
    if (!isFinite(n)) return 0;
    return Math.round(n);
  }

  /*
   * FINE WEIGHT
   * -----------
   *  Gold  + Pure   : reference purity 99.50  ->  w * (purity + 0.5) / 100
   *                   100 g @ 99.50 -> 100.000
   *                   100 g @ 99.90 -> 100.400
   *                   100 g @ 99.40 ->  99.900
   *                   100 g @ 99.60 -> 100.100     (verified against spec examples)
   *  Silver + Pure  : reference purity 100.00 ->  w * purity / 100
   *  Any + Impure   : w * purity / 100
   */
  function fineWeight(metal, mType, weight, purity) {
    const w = Number(weight) || 0;
    const p = Number(purity) || 0;
    let f;
    if (metal === 'gold' && mType === 'pure') {
      f = w * (p + 0.5) / 100;
    } else {
      f = w * p / 100;
    }
    return r3(f);
  }

  function bhav(mcx, premium) {
    return (Number(mcx) || 0) + (Number(premium) || 0);
  }

  /* Amount = fine weight * bhav / divisor  -> whole rupees */
  function amount(fine, bhavVal, metal) {
    return rAmt((Number(fine) || 0) * (Number(bhavVal) || 0) / (DIV[metal] || 1));
  }

  function divisor(metal) { return DIV[metal] || 1; }

  return {
    DIV: DIV, r3: r3, rAmt: rAmt,
    fineWeight: fineWeight, bhav: bhav, amount: amount, divisor: divisor
  };
})();