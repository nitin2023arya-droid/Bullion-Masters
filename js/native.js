
/* ============ js/native.js ============ */
App.Native = (function () {
  function isNative() {
    return !!(window.Capacitor &&
              typeof window.Capacitor.isNativePlatform === 'function' &&
              window.Capacitor.isNativePlatform());
  }
  function plugin(name) {
    if (!window.Capacitor) return null;
    if (window.Capacitor.Plugins && window.Capacitor.Plugins[name]) return window.Capacitor.Plugins[name];
    if (typeof window.Capacitor.registerPlugin === 'function') {
      try { return window.Capacitor.registerPlugin(name); } catch (e) {}
    }
    return null;
  }
  return { isNative: isNative, plugin: plugin };
})();
