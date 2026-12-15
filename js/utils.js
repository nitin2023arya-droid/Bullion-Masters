/* ============ js/utils.js ============ */
window.App = window.App || {};

App.U = (function () {
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { const n = parseFloat(v); return isFinite(n) ? n : 0; }
  function r3(n) { return Math.round((num(n) + Number.EPSILON) * 1000) / 1000; }
  function r0(n) { return Math.round(num(n)); }
  function w3(n) { return r3(n).toFixed(3); }
  function money(n) { return Math.abs(r0(n)).toLocaleString('en-IN'); }
  function inr(n) { return '₹' + money(n); }

  /* signed grams -> Cr / Dr html */
  function signed(v, opts) {
    opts = opts || {};
    const digits = opts.digits === undefined ? 3 : opts.digits;
    const unit = opts.unit || '';
    const n = num(v);
    const eps = digits ? 0.0005 : 0.5;
    if (Math.abs(n) < eps) {
      return '<span class="zero">' + (digits ? (0).toFixed(digits) : '0') +
        (unit ? ' ' + unit : '') + '</span>';
    }
    const cls = n > 0 ? 'cr' : 'dr';
    const tag = n > 0 ? 'Cr' : 'Dr';
    const val = digits ? Math.abs(n).toFixed(digits) : money(Math.abs(n));
    return '<span class="' + cls + '">' + val + (unit ? ' ' + unit : '') + ' ' + tag + '</span>';
  }

  /* signed rupees -> Cr / Dr html */
  function signedMoney(v) {
    const n = r0(v);
    if (n === 0) return '<span class="zero">₹0</span>';
    return '<span class="' + (n > 0 ? 'cr' : 'dr') + '">₹' +
      Math.abs(n).toLocaleString('en-IN') + ' ' + (n > 0 ? 'Cr' : 'Dr') + '</span>';
  }

  function todayISO() {
    const d = new Date();
    const p = function (x) { return String(x).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function fmtDate(iso) {
    if (!iso) return '';
    const p = String(iso).split('-');
    if (p.length === 3) return p[2] + '/' + p[1] + '/' + p[0];
    return iso;
  }
  function nowStamp() {
    const d = new Date();
    const p = function (x) { return String(x).padStart(2, '0'); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function toast(msg, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast' + (type ? ' ' + type : '');
    t.textContent = msg;
    root.appendChild(t);
    setTimeout(function () {
      t.style.opacity = '0';
      t.style.transition = 'opacity .25s';
      setTimeout(function () { t.remove(); }, 260);
    }, 2000);
  }

  function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  return {
    $: $, $$: $$, esc: esc, num: num, r3: r3, r0: r0, w3: w3,
    money: money, inr: inr, signed: signed, signedMoney: signedMoney,
    todayISO: todayISO, fmtDate: fmtDate, nowStamp: nowStamp,
    toast: toast, capitalize: capitalize
  };
})();