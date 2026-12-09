/* SOP Builder: copies of an SOP on the Header tab (spec/example_copy.md,
   build 39): Save a copy under a name, Delete this copy (the yes or no
   pop-up), and the links to the copies of a main SOP. Build 78
   (spec/example_batch_78.md part 6): Make this the good version went; a
   copy's changes go to the main SOP with Final change (ui/app_requests.js).
   The engine (ENGINE.saveCopy, deleteCopy) checks and builds the tables;
   this file writes them and opens the next screen.
   Classic script (global APP_COPIES); loaded after ui/app.js and
   ui/app_reason.js. */
const APP_COPIES = (function () {
  const $ = APP.el, guard = APP.guard, state = APP.state;
  async function ctxOf() {
    return { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_note_id: await STORE.nextId('chart_notes', 'note_id'),
      next_rh_id: await STORE.nextId('revision_history', 'rh_id'), reason: '' };
  }
  const card = cls => document.querySelector('.' + cls);

  /* wire(body): the buttons of the copy card and the copies list of the Header tab; build 71: Save a copy is ☰ Another copy (its form
     under the SOP line, ui/app_line.js), Compare is on the SOP line, Delete this copy in ☰ All tabs */
  function wire(body) {
    for (const a of body.querySelectorAll('.copies-list .sop-link')) {
      a.onclick = e => { e.preventDefault(); guard('ui showSop', () => APP.showSop(a.dataset.sop, 'header')); };
    }
  }

  /* saveCopy(place): the name typed in the form of ☰ Another copy; the new copy opens at the same place (build 71) */
  async function saveCopy(place) {
    const sop = state.view.sop, ctx = await ctxOf();
    console.log('[ui → engine] saveCopy ' + sop.sop_id + ' "' + $('cp-name').value + '"');
    const r = ENGINE.saveCopy({ tables: state.tables, sop_id: sop.sop_id, name: $('cp-name').value, ctx: ctx });
    if (r.refusals) {
      console.log('[engine → ui] saveCopy refused: ' + r.refusals.map(x => x.message).join('; '));
      RENDER_EDIT.showRefusals(card('copy-save'), r.refusals);
      return;
    }
    console.log('[engine → ui] saveCopy: ' + r.sop_id + ', ' + r.tables.steps.filter(s => s.sop_id === r.sop_id).length + ' steps');
    await APP.writeTables(r.tables, ctx);
    await APP_LINE.openAt(r.sop_id, place || { tab: 'header' });
    window.scrollTo(0, 0);
  }

  /* Delete this copy: the pop-up, then every row of the copy goes; the SOP list opens */
  async function remove() {
    const view = state.view, c = view.copy;
    const text = 'Delete copy ' + c.name + ' (' + view.sop.sop_id + ')? Its steps and notes go; the main SOP does not change. This cannot be undone.';
    APP_REASON.confirm('Delete this copy', text, 'Yes, delete the copy', async function () {
      const ctx = await ctxOf();
      const r = ENGINE.deleteCopy({ tables: state.tables, sop_id: view.sop.sop_id, ctx: ctx });
      console.log('[ui] deleteCopy ' + view.sop.sop_id + ': ' + r.new_history.length + ' History row');
      await APP.writeTables(r.tables, ctx);
      await APP.showSopList();
      window.scrollTo(0, 0);
    });
  }

  return { wire, saveCopy, remove };
})();
