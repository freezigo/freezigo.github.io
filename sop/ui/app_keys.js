/* SOP Builder: the arrow keys down the step list on Steps (build 78d2, spec/example_write_78d2.md part 2; claude/ui_builder_changes.md C5).
   ↓ and ↑ move the selection (a blue line down the left of the row) from row to row, sub-steps included; ↓ on the last row puts the cursor
   in the Write fast box, ↑ in an empty Write fast box comes back to the last row. Enter opens the selected row's card; Esc closes the open
   card. The keys work only while the cursor is in no box and no pop-up or form is open. A click on a row selects it too. The engine
   (ENGINE_WRITE.selNext) says where the selection goes; this file wires and paints. Classic script (global APP_KEYS); loaded after
   ui/app_write.js. */
const APP_KEYS = (function () {
  const state = APP.state;
  const $ = APP.el, guard = APP.guard;
  state.secSel = state.secSel || {};

  const sopId = () => (state.view && state.view.sop ? state.view.sop.sop_id : null);
  const rows = () => Array.from(document.querySelectorAll('#section-view tr.step-row'));
  const keys = () => rows().map(r => r.dataset.key);
  function typing(t) {
    const tag = t && t.tagName ? t.tagName.toUpperCase() : '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable);
  }
  /* a pop-up, the photo viewer, a menu or an open form takes the keys */
  function busy() {
    return !!document.querySelector('#pop-back, #pic-back, #sync-back, #viewer, #edit-form, #field-form, #retire-step-form, #ctx-menu, .pop-back, .add-menu:not([hidden])');
  }

  /* paint(): the selected row gets its line; called after every draw of the section */
  function paint() {
    const k = state.secSel[sopId()];
    for (const r of rows()) { r.classList.toggle('sel', r.dataset.key === k); }
  }
  function select(key, scroll) {
    state.secSel[sopId()] = key;
    paint();
    const r = document.querySelector('#section-view tr.step-row[data-key="' + key + '"]');
    if (r && scroll && r.scrollIntoView) { r.scrollIntoView({ block: 'nearest' }); }
    console.log('[ui] selected ' + (r ? r.querySelector('.c-step').textContent : key));
  }
  /* selectLast(): ↑ from the empty Write fast box */
  function selectLast() {
    const k = keys();
    if (!k.length) { return false; }
    if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
    select(k[k.length - 1], true);
    return true;
  }

  document.addEventListener('keydown', function (e) {
    if (state.tab !== 'sections' || !$('section-view') || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) { return; }
    if (typing(e.target) || busy()) { return; }
    const sop = sopId();
    if (!sop) { return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const next = ENGINE_WRITE.selNext(keys(), state.secSel[sop] || null, e.key === 'ArrowDown' ? 'down' : 'up');
      if (next === null) { return; }
      e.preventDefault();
      if (next === 'box') {
        const box = $('write-lines');
        if (box) { state.secSel[sop] = null; paint(); box.focus(); box.scrollIntoView({ block: 'nearest' }); console.log('[ui] selected the Write fast box'); }
        return;
      }
      select(next, true);
      return;
    }
    if (e.key === 'Enter') {
      const k = state.secSel[sop];
      if (!k || state.secOpen[sop] === k || !keys().includes(k)) { return; }
      e.preventDefault();
      guard('ui stepCard', () => APP.toggleCard(k));
      return;
    }
    if (e.key === 'Escape' && state.secOpen[sop]) {
      const open = state.secOpen[sop];
      if (!keys().includes(open)) { return; }
      state.secSel[sop] = open;
      guard('ui stepCard', () => APP.toggleCard(open));
    }
  });

  return { paint, select, selectLast };
})();
