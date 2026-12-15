/* ============ js/router.js ============ */
App.Router = (function () {
  function show(name) {
    const home = document.getElementById('screen-home');
    const cust = document.getElementById('screen-customer');
    if (home) home.classList.toggle('hidden', name !== 'home');
    if (cust) cust.classList.toggle('hidden', name !== 'customer');
    window.scrollTo(0, 0);
  }
  return { show: show };
})();