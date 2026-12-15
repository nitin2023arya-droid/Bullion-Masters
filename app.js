/* ============ js/app.js ============ */
(function () {
  function boot() {
    App.Store.load();
    App.Home.init();
    App.Detail.init();
    App.ExportImport.init();
    App.Native.init();
    App.Home.render();
    App.Router.show('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
