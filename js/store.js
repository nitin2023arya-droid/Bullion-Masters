/* ============ js/store.js ============ */
App.Store = (function () {
  const KEY = 'billion_ledger_v1';
  let data = { version: 1, customers: [] };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
    } catch (e) { console.warn('load failed', e); }
    if (!data || !Array.isArray(data.customers)) data = { version: 1, customers: [] };
    migrateLegacyEntries();
    return data;
  }

  /* Backfill saudaMcx / saudaPremium on old sauda-paid/settle/exchange entries */
  function migrateLegacyEntries() {
    let changed = false;
    data.customers.forEach(function (c) {
      (c.entries || []).forEach(function (e) {
        if ((e.kind === 'sauda-paid' || e.kind === 'sauda-settle' || e.kind === 'sauda-exchange')
            && e.saudaMcx === undefined) {
          const sauda = (c.saudas || []).find(function (s) { return s.id === e.saudaId; });
          if (sauda) {
            e.saudaMcx = sauda.mcx;
            e.saudaPremium = sauda.premium;
          } else {
            e.saudaMcx = 0;
            e.saudaPremium = e.saudaBhav || 0;
          }
          changed = true;
        }
      });
    });
    if (changed) {
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (err) {}
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { console.error(e); App.U.toast('Storage full!', 'err'); }
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function all() { return data.customers; }
  function byId(id) {
    for (let i = 0; i < data.customers.length; i++) {
      if (data.customers[i].id === id) return data.customers[i];
    }
    return null;
  }

  function addCustomer(name) {
    const c = {
      id: uid(), name: name.trim(),
      createdAt: new Date().toISOString(),
      entries: [], saudas: []
    };
    data.customers.push(c);
    save();
    return c;
  }
  function renameCustomer(id, name) {
    const c = byId(id);
    if (c) { c.name = name.trim(); save(); }
  }
  function deleteCustomer(id) {
    data.customers = data.customers.filter(function (c) { return c.id !== id; });
    save();
  }

  function addEntry(custId, entry) {
    const c = byId(custId);
    if (!c) return null;
    entry.id = uid();
    entry.createdAt = new Date().toISOString();
    c.entries.push(entry);
    save();
    return entry;
  }
  function updateEntry(custId, entryId, patch) {
    const c = byId(custId);
    if (!c) return;
    const e = c.entries.find(function (x) { return x.id === entryId; });
    if (!e) return;
    Object.assign(e, patch);
    save();
  }
  function deleteEntry(custId, entryId) {
    const c = byId(custId);
    if (!c) return;
    c.entries = c.entries.filter(function (x) { return x.id !== entryId; });
    save();
  }
  function entryById(custId, entryId) {
    const c = byId(custId);
    if (!c) return null;
    return c.entries.find(function (x) { return x.id === entryId; }) || null;
  }

  function addSauda(custId, s) {
    const c = byId(custId);
    if (!c) return null;
    s.id = uid();
    s.createdAt = new Date().toISOString();
    if (s.pendingWeight === undefined) s.pendingWeight = s.weight;
    c.saudas.push(s);
    save();
    return s;
  }
  function saudaById(custId, sid) {
    const c = byId(custId);
    if (!c) return null;
    return c.saudas.find(function (x) { return x.id === sid; }) || null;
  }
  function updateSauda(custId, sid, patch) {
    const s = saudaById(custId, sid);
    if (s) { Object.assign(s, patch); save(); }
  }
  function deleteSauda(custId, sid) {
    const c = byId(custId);
    if (!c) return;
    c.saudas = c.saudas.filter(function (s) { return s.id !== sid; });
    c.entries = c.entries.filter(function (e) { return e.saudaId !== sid; });
    save();
  }

  function exportJSON() { return JSON.stringify(data, null, 2); }
  function importJSON(obj) {
    if (!obj || !Array.isArray(obj.customers)) throw new Error('Invalid backup file');
    data = obj;
    migrateLegacyEntries();
    save();
  }

  return {
    load: load, save: save, uid: uid, all: all, byId: byId,
    addCustomer: addCustomer, renameCustomer: renameCustomer,
    deleteCustomer: deleteCustomer,
    addEntry: addEntry, updateEntry: updateEntry, deleteEntry: deleteEntry,
    entryById: entryById,
    addSauda: addSauda, saudaById: saudaById, updateSauda: updateSauda,
    deleteSauda: deleteSauda,
    exportJSON: exportJSON, importJSON: importJSON,
    get data() { return data; }
  };
})();