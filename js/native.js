/* ============ js/native.js ============
 * Bridge between the web app and the Android (Capacitor) shell.
 *
 * Inside the Android WebView three things that work in Chrome do NOT work:
 *   - <a download> with a Blob URL     (export)
 *   - window.print()                    (PDF)
 *   - hardware Back button closing modals / going back a screen
 *
 * This file provides replacements. In a normal browser everything here is a
 * no-op (isNative() === false) and the original code paths are used.
 */
App.Native = (function () {
  const U = App.U;

  function cap() { return window.Capacitor || null; }

  function isNative() {
    const c = cap();
    try {
      return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform());
    } catch (e) { return false; }
  }

  /* Capacitor plugin proxy by name (works without a JS bundler). */
  function plugin(name) {
    const c = cap();
    if (!c) return null;
    if (c.Plugins && c.Plugins[name]) return c.Plugins[name];
    if (typeof c.registerPlugin === 'function') {
      try { return c.registerPlugin(name); } catch (e) { /* ignore */ }
    }
    return null;
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  }

  /* keep letters of any language (Hindi / Gujarati names), drop path characters */
  function safeFileName(name) {
    const n = String(name == null ? '' : name)
      .replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    return n || 'file';
  }

  function isCancel(err) {
    return /cancel/i.test(String(err && (err.message || err)));
  }

  function errText(err) {
    return String((err && (err.message || err.errorMessage)) || err || 'Unknown error').slice(0, 120);
  }

  /*
   * Write a file to the app cache and open the Android share sheet for it
   * (Save to Drive / WhatsApp / Gmail / Files / Print ...).
   *
   *   o.filename   file name incl. extension
   *   o.base64     binary content as base64   (PDF)
   *   o.text       or: text content, UTF-8    (JSON backup)
   *   o.title      share subject
   *   o.dialogTitle  title of the chooser
   *
   * Resolves true when the sheet was shown, false when the user cancelled.
   */
  async function shareFile(o) {
    const FS = plugin('Filesystem');
    const SH = plugin('Share');
    if (!FS || !SH) throw new Error('Filesystem/Share plugin not available');

    const name = safeFileName(o.filename);
    const folder = 'shared';

    /* clear files from earlier shares so the cache doesn't grow */
    try { await FS.rmdir({ path: folder, directory: 'CACHE', recursive: true }); } catch (e) { /* none yet */ }

    const w = { path: folder + '/' + name, directory: 'CACHE', recursive: true };
    if (o.base64 != null) {
      w.data = o.base64;
    } else {
      w.data = String(o.text == null ? '' : o.text);
      w.encoding = 'utf8';
    }
    const res = await FS.writeFile(w);
    const uri = res && res.uri;
    if (!uri) throw new Error('Could not create file');

    try {
      await SH.share({
        title: o.title || name,
        files: [uri],
        dialogTitle: o.dialogTitle || 'Share'
      });
      return true;
    } catch (err) {
      if (isCancel(err)) return false;
      throw err;
    }
  }

  /* ---------- hardware Back button ---------- */
  function initBackButton() {
    const CapApp = plugin('App');
    if (!CapApp || typeof CapApp.addListener !== 'function') return;

    CapApp.addListener('backButton', function () {
      /* 1. an open modal / form -> close it */
      if (document.body.classList.contains('modal-open')) {
        App.UI.closeModal();
        return;
      }
      /* 2. customer screen -> back to the customer list */
      const cust = document.getElementById('screen-customer');
      if (cust && !cust.classList.contains('hidden')) {
        document.getElementById('btn-back').click();
        return;
      }
      /* 3. customer list -> leave the app */
      if (typeof CapApp.exitApp === 'function') CapApp.exitApp();
    });
  }

  function init() {
    if (!isNative()) return;
    document.body.classList.add('native-app');

    /* Android file pickers often label a .json as application/octet-stream and
       grey it out when `accept` is set - let the user pick any file; the
       importer validates the content anyway. */
    const f = document.getElementById('import-file');
    if (f) f.removeAttribute('accept');

    initBackButton();
  }

  return {
    init: init,
    isNative: isNative,
    shareFile: shareFile,
    bytesToBase64: bytesToBase64,
    errText: errText,
    safeFileName: safeFileName
  };
})();
