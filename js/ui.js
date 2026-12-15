/* ============ js/ui.js ============ */
App.UI = (function () {
  const U = App.U;

  /* ---- radio chip group ---- */
  function radio(name, options, value) {
    return '<div class="radio-group" data-radio="' + name + '">' +
      options.map(function (o) {
        const v = typeof o === 'string' ? o : o.v;
        const t = typeof o === 'string' ? o : o.t;
        return '<button type="button" class="radio-chip' +
          (v === value ? ' active' : '') + '" data-value="' + v + '">' + t + '</button>';
      }).join('') + '</div>';
  }
  function radioValue(root, name) {
    const el = root.querySelector('[data-radio="' + name + '"] .radio-chip.active');
    return el ? el.dataset.value : null;
  }
  function radioSet(root, name, value) {
    const g = root.querySelector('[data-radio="' + name + '"]');
    if (!g) return;
    U.$$('.radio-chip', g).forEach(function (c) {
      c.classList.toggle('active', c.dataset.value === value);
    });
  }

  document.addEventListener('click', function (e) {
    const chip = e.target.closest ? e.target.closest('.radio-chip') : null;
    if (!chip) return;
    const group = chip.parentElement;
    U.$$('.radio-chip', group).forEach(function (c) { c.classList.remove('active'); });
    chip.classList.add('active');
    group.dispatchEvent(new CustomEvent('radiochange', {
      bubbles: true, detail: { value: chip.dataset.value }
    }));
  });

  /* ---- modal ---- */
  let wrap = null, closeCb = null;

  function openModal(opts) {
    closeModal(true);
    closeCb = opts.onClose || null;
    wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML =
      '<div class="modal-backdrop" data-close></div>' +
      '<div class="modal">' +
        '<div class="modal-head">' +
          '<h3>' + U.esc(opts.title || '') + '</h3>' +
          '<button type="button" class="btn-icon" data-close>✕</button>' +
        '</div>' +
        '<div class="modal-body"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    const body = wrap.querySelector('.modal-body');
    if (typeof opts.content === 'string') body.innerHTML = opts.content;
    else if (opts.content) body.appendChild(opts.content);
    document.body.classList.add('modal-open');
    wrap.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeModal();
    });
    if (opts.onMount) opts.onMount(body);
    return body;
  }
  function closeModal(silent) {
    if (!wrap) return;
    wrap.remove();
    wrap = null;
    document.body.classList.remove('modal-open');
    if (!silent && closeCb) { const cb = closeCb; closeCb = null; cb(); }
    if (silent) closeCb = null;
  }

  /* ---- confirm ---- */
  function confirmBox(msg, onOk, opts) {
    opts = opts || {};
    openModal({
      title: opts.title || 'Confirm',
      content:
        '<div class="info-box">' + U.esc(msg) + '</div>' +
        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-danger" id="cf-ok">' + (opts.okText || 'Delete') + '</button>' +
        '</div>',
      onMount: function (body) {
        body.querySelector('#cf-ok').addEventListener('click', function () {
          closeModal();
          onOk();
        });
      }
    });
  }

  /* ---- prompt ---- */
  function promptBox(title, label, value, onOk) {
    openModal({
      title: title,
      content:
        '<div class="fgroup"><label class="flabel">' + U.esc(label) + '</label>' +
        '<input type="text" id="pr-input" value="' + U.esc(value || '') + '" autocomplete="off"></div>' +
        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-primary" id="pr-ok">Save</button>' +
        '</div>',
      onMount: function (body) {
        const inp = body.querySelector('#pr-input');
        inp.focus();
        inp.select();
        body.querySelector('#pr-ok').addEventListener('click', function () {
          const v = inp.value.trim();
          if (!v) { U.toast('Enter a value', 'err'); return; }
          closeModal();
          onOk(v);
        });
      }
    });
  }

  /* ---- date picker ---- */
  function pickDate(current, onSave) {
    openModal({
      title: 'Change Date',
      content:
        '<div class="fgroup"><label class="flabel">Date</label>' +
        '<input type="date" id="pd-date" value="' + U.esc(current) + '"></div>' +
        '<div class="form-actions">' +
          '<button type="button" class="btn-ghost" data-close>Cancel</button>' +
          '<button type="button" class="btn-primary" id="pd-ok">Save</button>' +
        '</div>',
      onMount: function (body) {
        body.querySelector('#pd-ok').addEventListener('click', function () {
          const v = body.querySelector('#pd-date').value;
          if (!v) { U.toast('Pick a date', 'err'); return; }
          closeModal();
          onSave(v);
        });
      }
    });
  }

  return {
    radio: radio, radioValue: radioValue, radioSet: radioSet,
    openModal: openModal, closeModal: closeModal,
    confirmBox: confirmBox, promptBox: promptBox, pickDate: pickDate
  };
})();