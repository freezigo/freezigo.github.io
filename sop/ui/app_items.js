/* SOP Builder wiring for the item list (build 88b, spec/example_items_88b.md; FROM_UI_CHAT_18DEC part 2 a and c; FROM_UI_CHAT_14DEC 1 a):
   Copy now (the ERP's sop.copy, then the copies read again), Load from a file (a CSV or JSON item list kept on this PC, for a Builder with
   no ERP), and the item code picker of the material form (engine itemFind; the code is picked, never typed). No logic beyond that. Classic
   script (global APP_ITEMS); loaded after ui/app_lists.js. */
const APP_ITEMS = (function () {
  const state = APP.state;
  const $ = APP.el;
  const KEY = 'sop_item_list_file';
  const log = (dir, what) => console.log('[' + dir + '] ' + what);
  /* fromFile() → the list loaded from a file on this PC earlier, or null (browser storage may be empty or refused) */
  function fromFile() {
    try { const s = localStorage.getItem(KEY); if (!s) { return null; } const o = JSON.parse(s); return o && Array.isArray(o.items) ? o : null; } catch (e) { return null; }
  }
  function keep(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* kept for this page only */ } }
  function said(text) { const el = $('items-said'); if (el) { el.textContent = text; } }
  async function redraw() { if (state.view && state.view.sop) { await APP.showSop(state.view.sop.sop_id, 'materials'); } }

  async function copyNow() {
    said('Copying from ERPNext …');
    try {
      await ONLINE.copyNow();
      const e = await ONLINE.erpLists();
      if (e && e.items) { state.erp = e; }
      log('erp → ui', 'item list ' + (e && e.items ? e.items.length : 0) + ' items');
      await redraw();
    } catch (x) { said(x.message.replace(/^online\.copyNow: /, 'Not copied: ')); }
  }
  function loadFile() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.csv,.json,text/csv,application/json';
    inp.onchange = async function () {
      const f = inp.files && inp.files[0]; if (!f) { return; }
      const items = ENGINE_STOCK.itemsFromText(await f.text());
      if (!items || !items.length) { said('Not loaded: the file needs a column item_code (and item_name, unit, active), or a JSON list.'); return; }
      state.erp = { items: items, bom: state.erp && state.erp.bom ? state.erp.bom : null, copied_at: null, from: 'file', file: f.name };
      keep(state.erp);
      log('file → ui', 'item list ' + items.length + ' items from ' + f.name);
      await redraw();
    };
    inp.click();
  }
  document.addEventListener('click', function (ev) {
    const t = ev.target;
    if (t && t.id === 'btn-items-copy') { APP.guard('ui copyNow', copyNow); }
    if (t && t.id === 'btn-items-file') { APP.guard('ui loadItems', loadFile); }
  });

  /* wirePicker(): the item code box of the material form: type a word, pick a line; Clear empties it */
  function wirePicker() {
    const find = $('rw-item-find'), box = $('rw-item_code'), hits = $('rw-item-hits');
    if (!find || !box) { return; }
    const items = state.erp && state.erp.items;
    if (!Array.isArray(items) || !items.length) { find.disabled = true; find.placeholder = 'No item list: Copy now, or load the list from a file'; }
    $('btn-item-clear').onclick = () => { box.value = ''; };
    find.oninput = function () {
      const list = find.value.trim() ? ENGINE_STOCK.itemFind(items, find.value, 12) : [];
      hits.innerHTML = list.map(i => '<button type="button" class="item-hit' + (i.active === false ? ' off' : '') + '" data-code="' + RENDER.esc(i.item_code) + '">' + RENDER.esc(ENGINE_STOCK.itemLabel(i)) + '</button>').join('') ||
        (find.value.trim() ? '<span class="muted">No item holds those words.</span>' : '');
      for (const b of hits.querySelectorAll('.item-hit')) { b.onclick = () => { box.value = b.dataset.code; hits.innerHTML = ''; find.value = ''; }; }
    };
  }
  return { fromFile, wirePicker, copyNow };
})();
