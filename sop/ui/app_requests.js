/* SOP Builder: the requests on a main SOP (build 77, spec/example_requests_77.md parts 3 to 6): the request editor on a step card's row (the
   menu and the double-click of ui/app_field.js), on a section's details row and on an About row; Give the value as a request with Next ▸;
   the values asked and not sent, kept in this browser per name and SOP revision (guess 49; while the page is open when the browser keeps
   nothing); the orange marks; Final change with its round red Send (build 78: your own copy's, its changes as one batch); the Requests
   tab with Accept, Accept all and Decline (build 78: one tick per group). The engine
   (ENGINE_REQUESTS, ENGINE_REQUESTS_MAIN) decides; this file wires and draws. Classic script (global APP_REQUESTS); loaded after ui/app.js,
   ui/app_actions.js, ui/app_mouse.js and ui/app_field.js. */
const APP_REQUESTS = (function () {
  const state = APP.state, $ = APP.el, guard = APP.guard;
  const log = what => console.log('[ui] ' + what);
  const RQ = () => ENGINE_REQUESTS, RM = () => ENGINE_REQUESTS_MAIN;
  const ui = { ticked: {}, fcTicked: {}, bTicked: {}, accOpen: false, why: '' };

  /* ---- the values asked and not sent ---- */
  const KEY = 'sopBuilder.asks';
  const memo = {};
  const slot = () => (state.editor || '') + '|' + state.view.sop.sop_id + '|' + state.view.sop.current_rev;
  function stored() { try { const v = window.localStorage.getItem(KEY); const o = v ? JSON.parse(v) : {}; return o && typeof o === 'object' ? o : {}; } catch (e) { return null; } }
  function asks() {
    if (!state.view || !state.view.sop) { return []; }
    const all = stored(), k = slot();
    const list = all && Array.isArray(all[k]) ? all[k] : memo[k];
    return Array.isArray(list) ? list : [];
  }
  function keep(list) {
    const k = slot();
    memo[k] = list.slice();
    const all = stored();
    if (!all) { return; }
    if (list.length) { all[k] = list; } else { delete all[k]; }
    try { window.localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* a private window: the page keeps them while it is open */ }
  }
  /* count() → the values asked and not sent on the open SOP (the SOP line's Final change); build 78: on your own copy, the rows of its
     Final change to send */
  function count() {
    if (state.view && state.view.batch_on) { return RM().copyFinal({ tables: state.tables, copy_id: state.view.sop.sop_id }).count; }
    return state.view && state.view.ask ? asks().length : 0;
  }
  /* me(): the login online (its roles), the name at the top on the PC page */
  const me = () => (state.online && state.me ? state.me : { name: state.editor, roles: [] });
  /* copyCounts(copyId) → { count, waiting, main_id }: build 78 (spec/example_batch_78.md part 8, guess 88): the rows of a copy's Final change
     to send, and the requests of the name at the top that wait on the main SOP's revision (ENGINE_REQUESTS.todayRequests, Sent, waiting) */
  function copyCounts(copyId) {
    const b = RM().copyFinal({ tables: state.tables, copy_id: copyId });
    const sent = RQ().todayRequests(state.tables, me(), APP.nowIso()).find(x => x.kind === 'sent');
    const line = sent ? sent.lines.find(l => l.sop_id === b.main_id) : null;
    return { count: b.count, waiting: line ? line.count : 0, main_id: b.main_id };
  }
  const approver = () => RQ().approverOf(me(), !!state.online);
  /* a History text back in the box's form (a list with " | ", Y and N for true and false) */
  function boxValue(table, field, text) {
    const d = TYPES.tables[table].fields.find(f => f.name === field);
    if (d && d.type === 'bool') { return text === 'Y' ? true : (text === 'N' ? false : text); }
    return text;
  }
  function askedOf(table, id, fields) {
    const out = {};
    for (const a of asks()) { if (a.table === table && String(a.id) === String(id) && fields.indexOf(a.field) >= 0) { out[a.field] = a.value; } }
    return out;
  }

  /* ---- Request: the editor in the row ---- */
  function busy() { if ($('edit-form') || $('field-form') || $('rq-form')) { throw new Error('ui requestForm: finish or cancel the open edit first'); } }
  /* ask(table, id, typed, form, done): the engine checks the row with its other asked values; kept, or the refusals under the boxes */
  function ask(table, id, typed, form, done) {
    const r = RM().askChange({ tables: state.tables, sop_id: state.view.sop.sop_id, asks: asks(), ask: { table: table, id: String(id), values: typed, at: APP.nowIso() } });
    if (r.refusals) { RENDER_EDIT.showRefusals(form, r.refusals); log('request refused: ' + r.refusals.map(x => x.message).join(' · ')); return false; }
    keep(r.asks);
    log('asked ' + table + ' ' + id + ' (' + Object.keys(typed).join(', ') + '): ' + r.asks.length + ' in Final change');
    done();
    return true;
  }
  /* keys of the editor: Esc cancels; Enter adds the change in a one-line box or a list */
  function keys(form, okBtn, cancel) {
    form.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); return; }
      if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && e.target && /^(INPUT|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); e.stopPropagation(); okBtn.click(); }
    };
  }
  /* openStep(key, rowEl): a card row of the main SOP (Steps and Flow); RENDER_EDIT.fieldForm with the values asked and not sent */
  function openStep(key, rowEl) {
    busy();
    const sop = state.view.sop;
    const step = state.tables.steps.find(s => s.key === key && s.sop_id === sop.sop_id && s.rev === sop.current_rev);
    if (!step) { throw new Error('ui requestForm: no step ' + key + ' in ' + sop.sop_id + ' ' + sop.current_rev); }
    const row = rowEl.dataset.row, fields = RQ().askFields('step', row);
    if (!fields.length) { throw new Error('ui requestForm: the row ' + row + ' takes no request'); }
    const shown = Object.assign({}, step), asked = askedOf('steps', key, fields);
    for (const f in asked) { shown[f] = boxValue('steps', f, asked[f]); }
    const html = RENDER_EDIT.fieldForm(shown, fields, TYPES.tables.steps.fields, SETS, state.view.gauges, row, APP.picksFor(key), { ask: true });
    if (rowEl.tagName === 'TR') {
      rowEl.insertAdjacentHTML('afterend', '<tr class="field-edit-row" id="field-row" data-for-row="' + RENDER.esc(row) + '"><th>' + RENDER.esc(row) + '</th><td>' + html + '</td></tr>');
      rowEl.hidden = true;
    } else {
      rowEl.insertAdjacentHTML('afterend', html);
      if (rowEl.tagName !== 'H3') { rowEl.hidden = true; }
    }
    log('request editor: ' + row + ' of ' + step.step_no);
    const form = $('field-form');
    const close = () => { const box = $('field-row') || $('field-editor'); if (box) { box.remove(); } rowEl.hidden = false; };
    $('btn-fd-cancel').onclick = () => { close(); log('request editor cancelled'); };
    $('btn-rq-ask').onclick = () => guard('ui askStep', () => ask('steps', key, RENDER_EDIT.readFields(form, fields), form, () => { close(); after(); }));
    keys(form, $('btn-rq-ask'), close);
    const first = form.querySelector('textarea, input:not([type="radio"]), select');
    if (first) { first.focus({ preventScroll: true }); }
    ($('field-row') || $('field-editor')).scrollIntoView({ block: 'nearest' });
  }
  /* openRow(table, id, row, fields, trEl): a section's details row (sections) or an About row (sops, sop_revisions) */
  function openRow(table, id, row, fields, trEl) {
    busy();
    const sop = state.view.sop;
    const cur = table === 'sections' ? state.tables.sections.find(s => s.sop_id === sop.sop_id && s.rev === sop.current_rev && String(s.section) === String(id))
      : (table === 'sops' ? sop : state.view.rev);
    if (!cur) { throw new Error('ui requestForm: no ' + table + ' row ' + id); }
    const values = {}, asked = askedOf(table, id, fields);
    for (const f of fields) { values[f] = f in asked ? boxValue(table, f, asked[f]) : cur[f]; }
    trEl.insertAdjacentHTML('afterend', '<tr class="field-edit-row" id="rq-row"><th>' + RENDER.esc(row) + '</th><td>' + RENDER_REQUESTS.askForm(table, fields, values, row) + '</td></tr>');
    trEl.hidden = true;
    log('request editor: ' + table + ' ' + id + ' · ' + row);
    const form = $('rq-form');
    const close = () => { if ($('rq-row')) { $('rq-row').remove(); } trEl.hidden = false; };
    $('btn-rq-cancel').onclick = () => { close(); log('request editor cancelled'); };
    $('btn-rq-ask').onclick = () => guard('ui askRow', function () {
      const typed = {};
      for (const f of fields) { const el = form.querySelector('[name="' + f + '"]'); typed[f] = el ? el.value : ''; }
      return ask(table, id, typed, form, () => { close(); after(); });
    });
    keys(form, $('btn-rq-ask'), close);
    const first = form.querySelector('textarea, input, select');
    if (first) { first.focus({ preventScroll: true }); }
    $('rq-row').scrollIntoView({ block: 'nearest' });
  }
  /* after a Request: the SOP line's Final change and the marks again, the tab as it is */
  function after() {
    drawSlot();
    marks(document.getElementById('tab-body'));
  }

  /* ---- a section's details rows and the About rows: the menu and the double-click (document listeners; only on a main SOP that asks) ---- */
  function rowTarget(e) {
    if (!state.view || !state.view.ask || !e.target || !e.target.closest || e.target.closest('input, textarea, select, button, #rq-editor, #field-editor')) { return null; }
    const sr = e.target.closest('tr[data-sec-row]');
    const box = sr ? sr.closest('[data-section]') : null;
    if (sr && box) {
      return { t: { kind: 'sec-row', section: Number(box.dataset.section), row: sr.dataset.secRow }, table: 'sections', id: String(box.dataset.section), kind: 'section', el: sr };
    }
    const ar = e.target.closest('table.kv tr[data-row][data-field]');
    if (ar && state.tab === 'header' && ar.closest('#tab-body')) {
      const f = ar.dataset.field;
      return { t: { kind: 'about-row', row: ar.dataset.row }, table: ENGINE_LISTS.SOP_TYPED.indexOf(f) >= 0 ? 'sops' : 'sop_revisions', id: state.view.sop.sop_id, kind: 'about', el: ar };
    }
    return null;
  }
  document.addEventListener('contextmenu', function (e) {
    const x = rowTarget(e);
    if (!x) { return; }
    const s = window.getSelection();
    if (s && !s.isCollapsed && String(s).trim() !== '') { return; }   /* selected text: the browser's menu (Copy) */
    e.preventDefault();
    guard('ui requestMenu', function () {
      const m = ENGINE_MENUS.menuFor(x.t, state.view.lock_text, false, true);
      APP_MOUSE.openMenu(m, e.clientX, e.clientY, act => {
        if (act !== 'request-field') { throw new Error('ui requestMenu: no action "' + act + '"'); }
        return openRow(x.table, x.id, x.t.row, RQ().askFields(x.kind, x.t.row), x.el);
      });
    });
  });
  document.addEventListener('dblclick', function (e) {
    const x = rowTarget(e);
    if (!x) { return; }
    const fields = RQ().askFields(x.kind, x.t.row);
    if (!fields.length) { return; }
    e.preventDefault();
    if (window.getSelection) { window.getSelection().removeAllRanges(); }
    guard('ui requestRow', () => openRow(x.table, x.id, x.t.row, fields, x.el));
  });

  /* ---- Give the value as a request (spec part 3.3) ---- */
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
    const asked = asks().find(a => a.table === 'values_needed' && a.id === vnId);
    $('give-' + vnId).innerHTML = RENDER_REQUESTS.giveAskForm(vn, step, asked ? asked.value : vn.value, imgs.length ? RENDER_POP.thumbs(step.key, imgs) : '');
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
    $('btn-give-cancel').onclick = cancel;
    $('btn-give-next').onclick = () => guard('ui giveNext', next);
    $('btn-give-ask').onclick = () => guard('ui askValue', () => ask('values_needed', vnId, { value: $('g-value').value }, box, () => { drawSlot(); marks(APP.main()); next(); }));
    $('g-value').onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('btn-give-ask').click(); }
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    };
    $('g-value').focus({ preventScroll: true });
    log('give the value (request): ' + vnId);
  }

  /* ---- the SOP line: Final change (n) and the requests door ---- */
  function drawSlot() {
    const s = $('fc-slot');
    if (!s) { return; }
    const n = count();
    s.innerHTML = n ? '<button id="btn-final-change" class="final-change-btn" type="button">Final change (' + n + ')</button>' : '';
    if ($('btn-final-change')) { $('btn-final-change').onclick = () => guard('ui finalChange', openFinal); }
  }
  function wireLine() {
    drawSlot();
    /* build 78 (guess 88): a copy's door opens the main SOP's Requests tab */
    const door = () => (state.view && state.view.copy ? APP.showSop(state.view.line.main_id, 'requests') : APP.showTab('requests'));
    if ($('req-door')) { $('req-door').onclick = e => { e.preventDefault(); guard('ui requestsDoor', door); }; }
    if ($('live-door')) { $('live-door').onclick = e => { e.preventDefault(); guard('ui liveDoor', () => APP.showTab('requests')); }; }   /* build 77b */
  }

  /* ---- Final change (spec part 5) ---- */
  const askKey = r => r.table + '|' + r.id + '|' + r.field;
  function signLine() {
    const day = ENGINE_MENUS.signLine(state.editor, APP.nowIso().slice(0, 10));
    return approver() ? 'Written at once · signed ' + day : 'Goes to Samrat or Raj to accept · signed ' + day;
  }
  function openFinal() {
    if (state.view && state.view.batch_on) { return openBatch(); }   /* build 78: your own copy's Final change */
    const box = $('line-form');
    if (!box) { throw new Error('ui finalChange: the SOP line has no place for the list'); }
    const list = RM().finalChange({ tables: state.tables, sop_id: state.view.sop.sop_id, asks: asks() });
    const ticked = {};
    list.rows.forEach((r, i) => { if (Object.prototype.hasOwnProperty.call(ui.fcTicked, askKey(r))) { ticked[i] = ui.fcTicked[askKey(r)]; } });
    box.innerHTML = RENDER_REQUESTS.finalPanel(list, { sop_id: state.view.sop.sop_id, rev: state.view.sop.current_rev, ticked: ticked, why: !state.view.draft_mode, whyText: ui.why, sign: signLine() });
    log('Final change: ' + list.count + ' rows, ' + list.sendable + ' to send');
    const close = () => { box.innerHTML = ''; };
    $('btn-fc-cancel').onclick = close;
    for (const t of box.querySelectorAll('.fc-tick')) { t.onchange = () => { ui.fcTicked[askKey(list.rows[Number(t.dataset.i)])] = t.checked; }; }
    for (const b of box.querySelectorAll('.fc-del')) {
      b.onclick = () => guard('ui finalDelete', function () {
        const r = list.rows[Number(b.dataset.i)];
        keep(asks().filter(a => !(a.table === r.table && String(a.id) === r.id && a.field === r.field)));
        log('taken out of Final change: ' + r.place + ' ' + r.label);
        after();
        return asks().length ? openFinal() : close();
      });
    }
    if ($('fc-why')) { $('fc-why').oninput = e => { ui.why = e.target.value; }; }
    const panel = $('final-change');
    panel.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };   /* Enter does not send */
    if ($('btn-fc-send')) { $('btn-fc-send').onclick = () => guard('ui send', () => send(list)); }
    panel.scrollIntoView({ block: 'nearest' });
  }
  async function send(list) {
    const sop = state.view.sop, panel = $('final-change');
    const rows = list.rows.filter(r => !r.same && !r.gone && (ui.fcTicked[askKey(r)] === undefined ? true : !!ui.fcTicked[askKey(r)]));
    const why = $('fc-why') ? $('fc-why').value.trim() : null;
    if ($('fc-why') && !why) { RENDER_EDIT.showRefusals(panel, [{ field: 'reason', message: 'Why is empty: one line for the Send.' }]); return; }
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_note_id: await STORE.nextId('chart_notes', 'note_id'), why: why, reason: null };   /* 94: a note accepted at once takes the next number */
    const ids = { req_id: await STORE.nextId('requests', 'req_id'), batch: await STORE.nextId('requests', 'batch') };
    console.log('[ui → engine] sendRequests ' + sop.sop_id + ': ' + rows.length + ' rows, Send ' + ids.batch);
    const r = RM().sendRequests({ tables: state.tables, sop_id: sop.sop_id, asks: rows.map(x => ({ table: x.table, id: x.id, field: x.field, value: x.new })), ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { RENDER_EDIT.showRefusals(panel, r.refusals); return; }
    console.log('[engine → ui] sendRequests: ' + r.sent + ' requests' + (r.accepted ? ', written at once' : '') + ', ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    const sent = rows.map(askKey);
    keep(asks().filter(a => sent.indexOf(askKey({ table: a.table, id: String(a.id), field: a.field })) < 0));
    ui.why = '';
    for (const k of sent) { delete ui.fcTicked[k]; }
    await APP.showSop(sop.sop_id, state.tab);
  }

  /* ---- build 78 (spec/example_batch_78.md part 2): your own copy's Final change: one tick per group; Send sends the ticked groups as
     requests of the main SOP (an approver's are written at once) ---- */
  function openBatch() {
    const box = $('line-form');
    if (!box) { throw new Error('ui finalChange: the SOP line has no place for the list'); }
    const b = RM().copyFinal({ tables: state.tables, copy_id: state.view.sop.sop_id });
    const mainRev = state.tables.sop_revisions.find(r => r.sop_id === b.main_id && r.rev === b.rev) || null;
    const ticked = {};
    for (const g of b.groups) { if (Object.prototype.hasOwnProperty.call(ui.bTicked, g.gid)) { ticked[g.gid] = ui.bTicked[g.gid]; } }
    /* Why: asked as on the main SOP's own Final change, when its revision is not in draft mode (guess 97) */
    box.innerHTML = RENDER_REQUESTS.batchPanel(b, { ticked: ticked, why: !!mainRev && ENGINE_MENUS.reasonAsked(mainRev), whyText: ui.why, sign: signLine() });
    log('Final change of ' + b.copy_id + ': ' + b.rows.length + ' rows in ' + b.groups.length + ' groups, ' + b.count + ' to send' + (b.open.ok ? '' : '; ' + b.open.line));
    const close = () => { box.innerHTML = ''; };
    $('btn-fc-cancel').onclick = close;
    for (const t of box.querySelectorAll('.fc-gtick')) { t.onchange = () => { ui.bTicked[t.dataset.gid] = t.checked; }; }
    if ($('fc-why')) { $('fc-why').oninput = e => { ui.why = e.target.value; }; }
    const panel = $('final-change');
    panel.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };   /* Enter does not send */
    if ($('btn-fc-send')) { $('btn-fc-send').onclick = () => guard('ui sendBatch', () => sendBatch(b)); }
    panel.scrollIntoView({ block: 'nearest' });
  }
  async function sendBatch(b) {
    const cp = state.view.sop.sop_id, panel = $('final-change');
    /* build 78b: a group both changed goes only when ticked by hand */
    const gids = b.groups.filter(g => (g.state === 'send' || g.state === 'declined' || g.state === 'both') && (ui.bTicked[g.gid] === undefined ? g.state !== 'both' : !!ui.bTicked[g.gid])).map(g => g.gid);
    const why = $('fc-why') ? $('fc-why').value.trim() : null;
    if ($('fc-why') && !why) { RENDER_EDIT.showRefusals(panel, [{ field: 'reason', message: 'Why is empty: one line for the Send.' }]); return; }
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_note_id: await STORE.nextId('chart_notes', 'note_id'), why: why, reason: null };   /* 94: a note accepted at once takes the next number */
    const ids = { req_id: await STORE.nextId('requests', 'req_id'), batch: await STORE.nextId('requests', 'batch') };
    console.log('[ui → engine] sendBatch ' + cp + ': ' + gids.length + ' groups, Send ' + ids.batch);
    const r = RM().sendBatch({ tables: state.tables, copy_id: cp, gids: gids, ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { RENDER_EDIT.showRefusals(panel, r.refusals); log('Send refused: ' + r.refusals.map(x => x.message).join(' · ')); return; }
    console.log('[engine → ui] sendBatch: ' + r.sent + ' requests to ' + r.main_id + (r.accepted ? ', written at once' : '') + ', ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    for (const g of gids) { delete ui.bTicked[g]; }
    ui.why = '';
    /* build 78b2 (part 2): Samrat's or Raj's own Send on a main SOP on the floor: the next revision, then the Accept there */
    if (r.next_rev) { await accept(r.req_ids, r.main_id); if (state.view && state.view.sop && state.view.sop.sop_id !== cp) { await APP.showSop(cp, state.tab); } return; }
    await APP.showSop(cp, state.tab);   /* the bottom right says "Sent 7 requests" (77's saved line); the SOP line, "7 requests ▸" */
  }

  /* ---- the Requests tab (spec part 6) ---- */
  async function tab(body) {
    const sop = state.view.sop;
    const v = RM().requestsTab({ tables: state.tables, sop_id: sop.sop_id, me: me(), online: !!state.online, now: APP.nowIso() });
    body.innerHTML = RENDER_REQUESTS.tab(Object.assign({}, v, { sop_id: sop.sop_id, rev: sop.current_rev, ticked: ui.ticked, accOpen: ui.accOpen, live_ok: !!state.view.live }));
    log('Requests tab: ' + v.waiting_count + ' waiting, ' + v.live_count + ' live, ' + v.declined.length + ' declined, ' + v.accepted.length + ' accepted' + (v.can_accept ? '; Accept for ' + me().name : ''));
    for (const t of body.querySelectorAll('.req-tick')) { t.onchange = () => { ui.ticked[t.dataset.req] = t.checked; }; }
    /* build 78: a group's tick carries its requests (data-reqs) */
    const idsOf = batch => Array.from(body.querySelectorAll('.req-send[data-batch="' + batch + '"]:not(.lv-send) .req-tick')).filter(t => t.checked)
      .reduce((a, t) => a.concat(String(t.dataset.reqs || t.dataset.req).split(',').map(Number)), []);
    for (const b of body.querySelectorAll('.btn-req-accept')) { b.onclick = () => guard('ui accept', () => accept(idsOf(b.dataset.batch))); }
    const liveIds = APP_LIVE.wireTab(body, v);   /* build 77b: the live group's Accept and Decline */
    if ($('btn-req-accept-all')) {
      /* build 77b (guess 63): Accept all takes the Open rows and the Live rows of the revision */
      $('btn-req-accept-all').onclick = () => guard('ui acceptAll', () => acceptAll(v.waiting.reduce((a, s) => a.concat(s.rows.map(r => r.req_id)), []), liveIds));
    }
    for (const b of body.querySelectorAll('.btn-req-decline')) {
      b.onclick = () => guard('ui decline', () => decline(idsOf(b.dataset.batch), body.querySelector('.req-why[data-batch="' + b.dataset.batch + '"]').value, b.dataset.batch));
    }
    for (const w of body.querySelectorAll('.req-why:not(.lv-why)')) {
      w.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); body.querySelector('.btn-req-decline[data-batch="' + w.dataset.batch + '"]').click(); } };
    }
    if ($('btn-req-accepted')) { $('btn-req-accepted').onclick = () => { ui.accOpen = !ui.accOpen; guard('ui requestsTab', () => tab(body)); }; }
  }
  function refuse(lines, batch) {
    const sel = batch ? '.refusal[data-for="reason"][data-batch="' + batch + '"]' : '#req-refusal';
    const el = document.querySelector(sel) || $('req-refusal');
    if (el) { el.textContent = lines.map(x => x.message).join(' · '); }
    log('refused: ' + lines.map(x => x.message).join(' · '));
  }
  /* build 78b2 (spec/example_rev_78b2.md part 3): on a main SOP on the floor (Released) the Accept makes the next revision first (one save),
     the waiting requests moved to it; false when refused (the line shown) */
  async function nextFirst(sopId) {
    const sop = state.tables.sops.find(s => s.sop_id === sopId);
    const rv = sop && sop.current_rev ? state.tables.sop_revisions.find(r => r.sop_id === sopId && r.rev === sop.current_rev) : null;
    if (!rv || rv.status !== 'Released') { return true; }
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_rh_id: await STORE.nextId('revision_history', 'rh_id'), reason: null };
    console.log('[ui → engine] nextRevision ' + sopId + ' from ' + rv.rev);
    const n = RM().nextRevision({ tables: state.tables, sop_id: sopId, ctx: ctx, me: me(), online: !!state.online, note: null });
    if (n.refusals) { refuse(n.refusals); return false; }
    console.log('[engine → ui] nextRevision: ' + n.rev + ', ' + n.moved + ' requests moved');
    await APP.writeTables(n.tables, ctx);
    return true;
  }
  async function accept(ids, sopIdGiven) {
    const sop = sopIdGiven ? { sop_id: sopIdGiven } : state.view.sop;
    if (!(await nextFirst(sop.sop_id))) { return; }
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_note_id: await STORE.nextId('chart_notes', 'note_id'), reason: null };   /* 94: notes */
    console.log('[ui → engine] acceptRequests ' + ids.join(', '));
    const r = RM().acceptRequests({ tables: state.tables, req_ids: ids, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { refuse(r.refusals); return; }
    console.log('[engine → ui] acceptRequests: ' + r.accepted + ' accepted, ' + r.new_history.length + ' History rows');
    await APP.writeTables(r.tables, ctx);
    for (const id of ids) { delete ui.ticked[id]; }
    await APP.showSop(sop.sop_id, 'requests');
  }
  /* acceptAll(openIds, liveIds): the Open rows through acceptRequests, then the Live rows through acceptLive (build 77b) */
  async function acceptAll(openIds, liveIds) {
    const sop = state.view.sop;
    /* build 78b2: on a revision on the floor the live edits go first (the next revision waits for them), then the next revision */
    const rvNow = state.tables.sop_revisions.find(r => r.sop_id === sop.sop_id && r.rev === sop.current_rev);
    if (rvNow && rvNow.status === 'Released' && openIds.length) {
      if (liveIds.length) {
        const ctxL = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
        const rl = ENGINE_LIVE_MAIN.acceptLive({ tables: state.tables, req_ids: liveIds, ctx: ctxL, me: me(), online: !!state.online });
        if (rl.refusals) { refuse(rl.refusals); return; }
        await APP.writeTables(rl.tables, ctxL);
      }
      for (const id of liveIds) { delete ui.ticked[id]; }
      return accept(openIds);
    }
    if (openIds.length) {
      const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), next_note_id: await STORE.nextId('chart_notes', 'note_id'), reason: null };   /* 94: notes */
      const r = RM().acceptRequests({ tables: state.tables, req_ids: openIds, ctx: ctx, me: me(), online: !!state.online });
      if (r.refusals) { refuse(r.refusals); return; }
      await APP.writeTables(r.tables, ctx);
    }
    if (liveIds.length) {
      const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
      const r = ENGINE_LIVE_MAIN.acceptLive({ tables: state.tables, req_ids: liveIds, ctx: ctx, me: me(), online: !!state.online });
      if (r.refusals) { refuse(r.refusals); return; }
      await APP.writeTables(r.tables, ctx);
    }
    for (const id of openIds.concat(liveIds)) { delete ui.ticked[id]; }
    await APP.showSop(sop.sop_id, 'requests');
  }
  async function decline(ids, reason, batch) {
    const sop = state.view.sop;
    const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    console.log('[ui → engine] declineRequests ' + ids.join(', '));
    const r = RM().declineRequests({ tables: state.tables, req_ids: ids, reason: reason, ctx: ctx, me: me(), online: !!state.online });
    if (r.refusals) { refuse(r.refusals, batch); return; }
    console.log('[engine → ui] declineRequests: ' + r.declined + ' declined');
    await APP.writeTables(r.tables, ctx);
    for (const id of ids) { delete ui.ticked[id]; }
    await APP.showSop(sop.sop_id, 'requests');
  }

  /* ---- the orange marks (guess 41) on the rows on the screen: steps, card rows, a section's rows, Values Needed rows, About rows ---- */
  function marks(root) {
    if (!root || !state.view || !state.view.sop || !state.view.sop.current_rev || state.view.copy) { return; }
    const m = RQ().askMarks(state.tables, state.view.sop.sop_id, state.view.ask ? asks() : []);
    for (const old of root.querySelectorAll('.ask-mark')) { old.remove(); }
    const put = (el, lines) => { if (el && lines && lines.length) { el.insertAdjacentHTML('beforeend', ' ' + RENDER_REQUESTS.mark(lines)); } };
    for (const tr of root.querySelectorAll('tr.step-row[data-key]')) { put(tr.querySelector('.c-marks'), m.steps[tr.dataset.key]); }
    for (const card of root.querySelectorAll('.step-card[data-key]')) {
      for (const r of card.querySelectorAll('[data-row]')) { put(r.tagName === 'TR' ? r.querySelector('th') : r, m.rows['step|' + card.dataset.key + '|' + r.dataset.row]); }
    }
    for (const tr of root.querySelectorAll('[data-section] tr[data-sec-row]')) { put(tr.querySelector('th'), m.rows['section|' + tr.closest('[data-section]').dataset.section + '|' + tr.dataset.secRow]); }
    for (const tr of root.querySelectorAll('tr.vn-row[data-vn]')) { put(tr.children[2], m.rows['vn|' + tr.dataset.vn]); }
    if (state.tab === 'header') { for (const tr of root.querySelectorAll('table.kv tr[data-row][data-field]')) { put(tr.querySelector('th'), m.rows['about|' + tr.dataset.row]); } }
  }

  return { asks, count, copyCounts, keep, openStep, openRow, showGive, wireLine, drawSlot, openFinal, tab, marks, approver };
})();
