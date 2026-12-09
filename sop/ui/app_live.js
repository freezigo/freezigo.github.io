/* SOP Builder: the live edits on a released revision (build 77b, spec/example_live_77b.md parts 3 to 7): the live editor on a step card's
   row (the menu and the double-click of ui/app_field.js), Gujarati checked from the menu, the editor on a section's details row, Give the
   value live, the orange and grey marks with the old value on the card row, and the Requests tab's live group (Accept, Decline). The engine
   (ENGINE_LIVE, ENGINE_LIVE_MAIN) decides; this file wires and draws. Classic script (global APP_LIVE); loaded after ui/app_requests.js. */
const APP_LIVE = (function () {
  const state = APP.state, $ = APP.el, guard = APP.guard;
  const log = what => console.log('[ui] ' + what);
  const LV = () => ENGINE_LIVE, LM = () => ENGINE_LIVE_MAIN;
  /* me(): the login online (its roles), the name at the top on the PC page */
  const me = () => (state.online && state.me ? state.me : { name: state.editor, roles: [] });
  const on = () => !!(state.view && state.view.live);
  function busy() { if ($('edit-form') || $('field-form') || $('rq-form') || $('lv-form')) { throw new Error('ui liveForm: finish or cancel the open edit first'); } }
  /* keys of the editor: Esc cancels; Enter saves in a one-line box or a list */
  function keys(form, okBtn, cancel) {
    form.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); return; }
      if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && e.target && /^(INPUT|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); e.stopPropagation(); okBtn.click(); }
    };
  }
  /* liveOf(step): what the menu needs on a card row of the revision on the floor: the line and the rows that take a live edit */
  /* lock = the Released line for the rows that take no live edit (a new revision), in place of the rights' good-version line */
  const lock = () => (state.view.rev ? ENGINE_RELEASE.lockText(state.view.rev) : null);
  function liveOf(step) { return on() && step ? { line: state.view.live_line, rows: LV().liveRowsOf('step', step), lock: lock() } : null; }
  function liveOfSection() { return on() ? { line: state.view.live_line, rows: LV().liveRowsOf('section', {}), lock: lock() } : null; }

  /* save(table, id, values, form, done): one live edit through the engine; written at once, then the page draws the SOP again */
  async function save(table, id, values, form, done) {
    const sop = state.view.sop;
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    const ids = { req_id: await STORE.nextId('requests', 'req_id'), batch: await STORE.nextId('requests', 'batch') };
    console.log('[ui → engine] saveLive ' + sop.sop_id + ' ' + table + ' ' + id + ' (' + Object.keys(values).join(', ') + '), live edit ' + ids.batch);
    const r = LM().saveLive({ tables: state.tables, sop_id: sop.sop_id, table: table, id: String(id), values: values, ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { RENDER_EDIT.showRefusals(form, r.refusals); log('live edit refused: ' + r.refusals.map(x => x.message).join(' · ')); return false; }
    console.log('[engine → ui] saveLive: ' + r.live + (r.live === 1 ? ' row' : ' rows') + (r.accepted ? ', accepted at once' : ', live, to accept') + ', ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    await done();
    return true;
  }
  /* openStep(key, rowEl): the live editor on a card row of the revision on the floor (Steps and Flow); RENDER_EDIT.fieldForm with opts.live */
  function openStep(key, rowEl) {
    busy();
    const sop = state.view.sop;
    const step = state.tables.steps.find(s => s.key === key && s.sop_id === sop.sop_id && s.rev === sop.current_rev);
    if (!step) { throw new Error('ui liveForm: no step ' + key + ' in ' + sop.sop_id + ' ' + sop.current_rev); }
    const row = rowEl.dataset.row, fields = LV().liveFields('step', row, step);
    if (!fields.length) { throw new Error('ui liveForm: the row ' + row + ' of ' + step.step_no + ' takes no live edit'); }
    const html = RENDER_EDIT.fieldForm(step, fields, TYPES.tables.steps.fields, SETS, state.view.gauges, row, APP.picksFor(key), { live: true });
    if (rowEl.tagName === 'TR') {
      rowEl.insertAdjacentHTML('afterend', '<tr class="field-edit-row" id="field-row" data-for-row="' + RENDER.esc(row) + '"><th>' + RENDER.esc(row) + '</th><td>' + html + '</td></tr>');
      rowEl.hidden = true;
    } else {
      rowEl.insertAdjacentHTML('afterend', html);
      if (rowEl.tagName !== 'H3') { rowEl.hidden = true; }
    }
    log('live editor: ' + row + ' of ' + step.step_no + ' (' + fields.join(', ') + ')');
    const form = $('field-form');
    const close = () => { const box = $('field-row') || $('field-editor'); if (box) { box.remove(); } rowEl.hidden = false; };
    $('btn-lv-cancel').onclick = () => { close(); log('live editor cancelled'); };
    $('btn-lv-save').onclick = () => guard('ui saveLive', () => save('steps', key, RENDER_EDIT.readFields(form, fields), form, async function () {
      close();
      await APP.showSop(sop.sop_id, state.tab);
      APP_FIELD.reveal(key, row);
    }));
    keys(form, $('btn-lv-save'), close);
    const first = form.querySelector('textarea, input:not([type="radio"]), select');
    if (first) { first.focus({ preventScroll: true }); }
    ($('field-row') || $('field-editor')).scrollIntoView({ block: 'nearest' });
  }
  /* guChecked(key): "(draft)" off the step's Gujarati line, as a live edit */
  async function guChecked(key) {
    const sop = state.view.sop;
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    const ids = { req_id: await STORE.nextId('requests', 'req_id'), batch: await STORE.nextId('requests', 'batch') };
    console.log('[ui → engine] checkGujaratiLive ' + sop.sop_id + ' ' + key);
    const r = LM().checkGujaratiLive({ tables: state.tables, sop_id: sop.sop_id, key: key, ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { throw new Error('ui guChecked: ' + r.refusals.map(x => x.message).join(' · ')); }
    console.log('[engine → ui] checkGujaratiLive: ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    await APP.showSop(sop.sop_id, state.tab);
    APP_FIELD.reveal(key, 'Gujarati line');
  }
  /* openRow(section, row, fields, trEl): the live editor on a section's details row (Est min, Skilled, Helper) */
  function openRow(section, row, fields, trEl) {
    busy();
    const sop = state.view.sop;
    const cur = state.tables.sections.find(s => s.sop_id === sop.sop_id && s.rev === sop.current_rev && String(s.section) === String(section));
    if (!cur) { throw new Error('ui liveForm: no section ' + section); }
    const values = {};
    for (const f of fields) { values[f] = cur[f]; }
    trEl.insertAdjacentHTML('afterend', '<tr class="field-edit-row" id="lv-row"><th>' + RENDER.esc(row) + '</th><td>' + RENDER_LIVE.rowForm(fields, values, row) + '</td></tr>');
    trEl.hidden = true;
    log('live editor: section ' + section + ' · ' + row);
    const form = $('lv-form');
    const close = () => { if ($('lv-row')) { $('lv-row').remove(); } trEl.hidden = false; };
    $('btn-lv-cancel').onclick = () => { close(); log('live editor cancelled'); };
    $('btn-lv-save').onclick = () => guard('ui saveLiveRow', function () {
      const typed = {};
      for (const f of fields) { const el = form.querySelector('[name="' + f + '"]'); typed[f] = el ? el.value : ''; }
      return save('sections', section, typed, form, async function () { close(); await APP.showSop(sop.sop_id, state.tab); });
    });
    keys(form, $('btn-lv-save'), close);
    const first = form.querySelector('input');
    if (first) { first.focus({ preventScroll: true }); }
    $('lv-row').scrollIntoView({ block: 'nearest' });
  }

  /* ---- a section's details rows: the menu and the double-click (document listeners; only on a revision on the floor) ---- */
  function rowTarget(e) {
    if (!on() || !e.target || !e.target.closest || e.target.closest('input, textarea, select, button, #lv-editor, #rq-editor, #field-editor')) { return null; }
    const sr = e.target.closest('tr[data-sec-row]');
    const box = sr ? sr.closest('[data-section]') : null;
    if (!sr || !box) { return null; }
    return { t: { kind: 'sec-row', section: Number(box.dataset.section), row: sr.dataset.secRow }, el: sr };
  }
  document.addEventListener('contextmenu', function (e) {
    const x = rowTarget(e);
    if (!x) { return; }
    const s = window.getSelection();
    if (s && !s.isCollapsed && String(s).trim() !== '') { return; }   /* selected text: the browser's menu (Copy) */
    e.preventDefault();
    guard('ui liveMenu', function () {
      const m = ENGINE_MENUS.menuFor(x.t, state.view.lock_text, false, false, liveOfSection());
      APP_MOUSE.openMenu(m, e.clientX, e.clientY, act => {
        if (act !== 'live-field') { throw new Error('ui liveMenu: no action "' + act + '"'); }
        return openRow(x.t.section, x.t.row, LV().liveFields('section', x.t.row, {}), x.el);
      });
    });
  });
  document.addEventListener('dblclick', function (e) {
    const x = rowTarget(e);
    if (!x) { return; }
    const fields = LV().liveFields('section', x.t.row, {});
    if (!fields.length) { return; }
    e.preventDefault();
    if (window.getSelection) { window.getSelection().removeAllRanges(); }
    guard('ui liveRow', () => openRow(x.t.section, x.t.row, fields, x.el));
  });

  /* ---- Give the value live (spec part 4, guess 65) ---- */
  function showGive(vnId) {
    const v = state.view, sop = v.sop;
    const vn = v.vn.rows.find(x => x.vn_id === vnId);
    if (!vn) { throw new Error('ui showGive: no Values Needed row ' + vnId); }
    const root = APP.main();
    for (const g of root.querySelectorAll('tr.give-row')) { g.remove(); }
    const row = root.querySelector('tr.vn-row[data-vn="' + vnId + '"]');
    if (!row) { throw new Error('ui showGive: the row ' + vnId + ' is not on the screen'); }
    row.insertAdjacentHTML('afterend', '<tr class="give-row"><td colspan="' + row.children.length + '"><div class="give-slot" id="give-' + vnId + '"></div></td></tr>');
    const key = vn.links && vn.links.scope === 'Step' && vn.links.keys.length ? vn.links.keys[0] : null;
    const step = key ? state.tables.steps.find(s => s.key === key && s.sop_id === sop.sop_id && s.rev === sop.current_rev) || null : null;
    let imgs = [];
    if (step) { imgs = ENGINE_TEXT.stepImages(step, ENGINE_TEXT.pictureRefs(step, state.tables.pictures || []), state.tables.pictures || []).filter(m => /-OK\.jpe?g$/i.test(String(m.name))); }
    $('give-' + vnId).innerHTML = RENDER_LIVE.giveForm(vn, step, imgs.length ? RENDER_POP.thumbs(step.key, imgs) : '');
    if (imgs.length) { APP_PHOTOS.wire($('give-' + vnId), { [step.key]: imgs }); }
    const box = $('give-' + vnId);
    const cancel = () => { const tr = box.closest('tr.give-row'); if (tr) { tr.remove(); } };
    const next = () => {
      const rows = Array.from(root.querySelectorAll('tr.vn-row.can-give')).map(r => r.dataset.vn);
      const at = rows.indexOf(vnId);
      const nx = rows.find((id, i) => i > at && state.view.vn.rows.some(x => x.vn_id === id && x.state === 'open'));
      cancel();
      if (nx) { return showGive(nx); }
      log('no open row after ' + vnId);
      return null;
    };
    $('btn-lv-cancel').onclick = cancel;
    $('btn-give-next').onclick = () => guard('ui giveNext', next);
    $('btn-lv-save').onclick = () => guard('ui saveGiveLive', () => save('values_needed', vnId, { value: $('g-value').value }, box, async function () {
      state.givenNote = null;
      await APP.showSop(sop.sop_id, 'vn');
    }));
    $('g-value').onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('btn-lv-save').click(); }
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    };
    $('g-value').focus({ preventScroll: true });
    log('give the value (live): ' + vnId);
  }

  /* ---- the Requests tab's live group: Accept, Decline ---- */
  function wireTab(body, v) {
    const idsOf = batch => Array.from(body.querySelectorAll('.lv-send[data-batch="' + batch + '"] .lv-tick')).filter(t => t.checked).map(t => Number(t.dataset.req));
    for (const b of body.querySelectorAll('.btn-lv-accept')) { b.onclick = () => guard('ui acceptLive', () => accept(idsOf(b.dataset.batch))); }
    for (const b of body.querySelectorAll('.btn-lv-decline')) {
      b.onclick = () => guard('ui declineLive', () => decline(idsOf(b.dataset.batch), body.querySelector('.lv-why[data-batch="' + b.dataset.batch + '"]').value, b.dataset.batch));
    }
    for (const w of body.querySelectorAll('.lv-why')) {
      w.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); body.querySelector('.btn-lv-decline[data-batch="' + w.dataset.batch + '"]').click(); } };
    }
    return (v.live || []).reduce((a, s) => a.concat(s.rows.map(r => r.req_id)), []);
  }
  function refuse(lines, batch) {
    const sel = batch ? '.refusal[data-for="reason"][data-batch="' + batch + '"]' : '#req-refusal';
    const el = document.querySelector(sel) || $('req-refusal');
    if (el) { el.textContent = lines.map(x => x.message).join(' · '); }
    log('refused: ' + lines.map(x => x.message).join(' · '));
  }
  async function accept(ids) {
    const sop = state.view.sop;
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    console.log('[ui → engine] acceptLive ' + ids.join(', '));
    const r = LM().acceptLive({ tables: state.tables, req_ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { refuse(r.refusals); return; }
    console.log('[engine → ui] acceptLive: ' + r.accepted + ' accepted, ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    await APP.showSop(sop.sop_id, 'requests');
  }
  async function decline(ids, reason, batch) {
    const sop = state.view.sop;
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    console.log('[ui → engine] declineLive ' + ids.join(', '));
    const r = LM().declineLive({ tables: state.tables, req_ids: ids, reason: reason, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { refuse(r.refusals, batch); return; }
    console.log('[engine → ui] declineLive: ' + r.declined + ' declined, the old values back, ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    await APP.showSop(sop.sop_id, 'requests');
  }

  /* ---- the marks (spec part 6, guess 59): orange on the rows with a live edit waiting (the old value struck through on the card row), grey
     for a day after a Decline; drawn after APP_REQUESTS.marks on the same roots ---- */
  function marks(root) {
    if (!root || !state.view || !state.view.sop || !state.view.sop.current_rev || state.view.copy) { return; }
    const m = LV().liveMarks(state.tables, state.view.sop.sop_id, APP.nowIso());
    for (const old of root.querySelectorAll('.live-mark, .live-old')) { old.remove(); }
    const put = (el, k, cardRow) => {
      if (!el) { return; }
      if (m.rows[k] && m.rows[k].length) {
        if (cardRow && Object.prototype.hasOwnProperty.call(m.old, k)) { const td = el.tagName === 'TH' ? el.nextElementSibling : null; if (td) { td.insertAdjacentHTML('afterbegin', RENDER_LIVE.oldValue(m.old[k])); } }
        el.insertAdjacentHTML('beforeend', ' ' + RENDER_LIVE.mark(m.rows[k], false));
      }
      if (m.grey[k] && m.grey[k].length) { el.insertAdjacentHTML('beforeend', ' ' + RENDER_LIVE.mark(m.grey[k], true)); }
    };
    for (const tr of root.querySelectorAll('tr.step-row[data-key]')) {
      const c = tr.querySelector('.c-marks');
      if (!c) { continue; }
      if (m.steps[tr.dataset.key]) { c.insertAdjacentHTML('beforeend', ' ' + RENDER_LIVE.mark(m.steps[tr.dataset.key], false)); }
      const grey = Object.keys(m.grey).filter(k => k.indexOf('step|' + tr.dataset.key + '|') === 0).reduce((a, k) => a.concat(m.grey[k]), []);
      if (grey.length) { c.insertAdjacentHTML('beforeend', ' ' + RENDER_LIVE.mark(grey, true)); }
    }
    for (const card of root.querySelectorAll('.step-card[data-key]')) {
      for (const r of card.querySelectorAll('[data-row]')) { put(r.tagName === 'TR' ? r.querySelector('th') : r, 'step|' + card.dataset.key + '|' + r.dataset.row, r.tagName === 'TR'); }
    }
    for (const tr of root.querySelectorAll('[data-section] tr[data-sec-row]')) { put(tr.querySelector('th'), 'section|' + tr.closest('[data-section]').dataset.section + '|' + tr.dataset.secRow, false); }
    for (const tr of root.querySelectorAll('tr.vn-row[data-vn]')) { put(tr.children[2], 'vn|' + tr.dataset.vn, false); }
  }

  return { on, liveOf, openStep, guChecked, openRow, showGive, wireTab, marks };
})();
