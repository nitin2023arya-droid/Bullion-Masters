/* ============ js/exportImport.js ============ */
App.ExportImport = (function () {
  const U = App.U, S = App.Store, UI = App.UI, N = App.Native;

  function init() {
    document.getElementById('btn-export').addEventListener('click', exportData);
    document.getElementById('btn-import').addEventListener('click', function () {
      document.getElementById('import-file').click();
    });
    document.getElementById('import-file').addEventListener('change', importData);
  }

  /* ---------- EXPORT ---------- */
  async function exportData() {
    const json = S.exportJSON();
    const fileName = 'billion-ledger-' + U.todayISO() + '.json';

    /* --- Native (Capacitor) : write + share --- */
    if (N.isNative()) {
      const Filesystem = N.plugin('Filesystem');
      const Share      = N.plugin('Share');
      if (Filesystem && Share) {
        try {
          const res = await Filesystem.writeFile({
            path: fileName,
            data: json,
            directory: Filesystem.Directory.Cache,
            encoding: Filesystem.Encoding.UTF8
          });
          await Share.share({
            title: 'Billion Ledger Backup',
            text:  'Backup ' + U.todayISO(),
            url:   res.uri,
            dialogTitle: 'Share or save backup'
          });
          U.toast('Backup ready', 'ok');
          return;
        } catch (e) {
          console.error(e);
          U.toast('Export failed: ' + (e.message || e), 'err');
          return;
        }
      }
    }

    /* --- Web fallback : download --- */
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      U.toast('Backup exported', 'ok');
    } catch (e) {
      U.toast('Export failed', 'err');
    }
  }

  /* ---------- IMPORT ---------- */
  function importData(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
      let obj;
      try { obj = JSON.parse(reader.result); }
      catch (err) { U.toast('Invalid JSON file', 'err'); return; }

      if (!obj || !Array.isArray(obj.customers)) {
        U.toast('Invalid backup file', 'err'); return;
      }

      UI.confirmBox(
        'Import ' + obj.customers.length + ' customer(s)? This will REPLACE all current data.',
        function () {
          try {
            S.importJSON(obj);
            App.Home.render();
            U.toast('Data imported', 'ok');
            App.Router.show('home');
          } catch (err) { U.toast('Import failed', 'err'); }
        },
        { title: 'Import Backup', okText: 'Import' }
      );
    };
    reader.readAsText(file);
  }

  return { init: init };
})();