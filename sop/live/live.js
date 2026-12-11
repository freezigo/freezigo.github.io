/* Live edits on the floor (SOP App build 82, spec/example_live_floor_82.md; Vishal 11 Dec 2026 01:07 to 01:13 IST, FROM_UI_CHAT_11DEC.md
   part 4): one page for the phone and the PC. Divyal, Samrat, Raj and Vishal (the roles edit or approve) pick a released SOP and a step (or
   "where is serial B1K001 now": the step its lead is on), change it in a short form in two levels (Action and Gujarati line first, "+ all
   fields"), add a step under it or remove it, with one line why. Live at once on the floor (the database updates the running work
   orders); removing a hold, a check or a safety item waits for Samrat or Raj. The tab "To confirm" lists the others' live edits with
   Accept and Decline (Decline puts the old back at once). Every write is a database call (public.sop_live_edit, sop_live_decide,
   sop_live_where), which checks every rule again. The pieces are in engine/live_floor.js (ENGINE_LIVE_FLOOR). Online only: the login of
   the Freezigo app (ONLINE.session, ONLINE.me). Classic script. */
(function () {
  'use strict';
  const L = ENGINE_LIVE_FLOOR;
  const $ = id => document.getElementById(id);
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = s => esc(s).replace(/\n/g, '<br>');
  const S = { me: null, tab: 'edit', tables: { sops: [], sop_revisions: [], steps: [], requests: [] }, sop: null, key: null, mode: null, more: false, msg: null, here: null, find: '' };
  const ERP = () => (CONFIG.online && CONFIG.online.erp_url) || '../';
  const WHY_EX = 'Worker asked which pattern; set Line 1.';

  function banner(text) {
    const b = $('error-banner');
    if (!text) { b.hidden = true; b.textContent = ''; return; }
    b.hidden = false; b.textContent = text + ' Try again. If it comes back, send this line to Vishal.';
  }
  function topbar() {
    const me = S.me;
    $('topbar').innerHTML = '<span class="crumbs"><a class="erp-back" href="' + esc(ERP()) + '">Freezigo</a> › <a href="../">SOPs</a> › <span>Live edits</span></span>' +
      '<span class="bar-right">' + (me ? '<span class="who">' + esc(me.name) + '</span> ' : '') +
      '<span class="app">' + esc(CONFIG.app_name) + '</span> <span class="build">Build ' + esc(CONFIG.builder_build) + '</span></span>';
  }
  async function rpc(fn, args) {
    const r = await ONLINE.clientOf().rpc(fn, args || {});
    if (r.error) { const e = new Error(String(r.error.message || r.error).replace(/^.*?(Not (saved|shown|changed):)/, '$1')); e.db = true; throw e; }
    return r.data;
  }
  async function rows(table, eq) {
    let q = ONLINE.clientOf().from(table).select('*');
    for (const k in (eq || {})) { q = q.eq(k, eq[k]); }
    const r = await q.range(0, 999);
    if (r.error) { throw new Error(table + ': ' + r.error.message); }
    return r.data || [];
  }
  /* the SOPs, their revisions, the requests waiting (Live or Waiting) and the steps of the SOP picked */
  async function load() {
    const t = S.tables;
    t.sops = await rows('sop_sops');
    t.sop_revisions = await rows('sop_sop_revisions');
    t.requests = (await rows('sop_requests', { status: 'Live' })).concat(await rows('sop_requests', { status: 'Waiting' }));
    const on = L.lvSops(t);
    if (!S.sop || !on.some(x => x.sop_id === S.sop)) { S.sop = on.length ? on[0].sop_id : null; S.key = null; }
    const one = on.find(x => x.sop_id === S.sop);
    t.steps = one ? await rows('sop_steps', { sop_id: one.sop_id, rev: one.rev }) : [];
  }

  /* ---- the Edit tab ---- */
  function stepOf(key) { const sop = S.tables.sops.find(x => x.sop_id === S.sop); return S.tables.steps.find(s => s.key === key && s.rev === (sop && sop.current_rev)); }
  function fieldHtml(f, value) {
    const id = 'lv-f-' + f.field;
    const big = ['action', 'action_gu', 'check', 'check_gu', 'if_fail', 'why', 'warning', 'remark'].indexOf(f.field) >= 0;
    const v = value === undefined ? (f.value === null ? '' : f.value) : value;
    return '<div class="lv-row"><label for="' + id + '">' + esc(f.label) + '</label>' +
      (big ? '<textarea id="' + id + '" data-f="' + esc(f.field) + '" placeholder="' + esc('Example: ' + f.example) + '">' + esc(v) + '</textarea>'
        : '<input id="' + id + '" data-f="' + esc(f.field) + '" value="' + esc(v) + '" placeholder="' + esc('Example: ' + f.example) + '">') +
      '<div class="note">' + esc(f.note) + ' <span class="ex">Example: ' + esc(f.example) + '</span></div></div>';
  }
  function whyHtml() {
    return '<div class="lv-row"><label for="lv-why">Why</label><input id="lv-why" placeholder="' + esc('Example: ' + WHY_EX) + '">' +
      '<div class="note">One line: why this changes now. It goes with the change to the one who accepts it. <span class="ex">Example: ' + esc(WHY_EX) + '</span></div></div>';
  }
  function msgHtml() {
    if (!S.msg) { return ''; }
    return '<div class="lv-msg ' + esc(S.msg.kind || '') + '" id="lv-msg">' + esc(S.msg.text) + '</div>';
  }
  function stepsHtml() {
    const list = L.lvSteps(S.tables, S.sop);
    let h = '<ul class="lv-steps" id="lv-steps">', sec = null;
    for (const s of list) {
      if (s.section !== sec) { sec = s.section; h += '<li class="lv-sec" data-none="1">Section ' + esc(sec) + '</li>'; }
      h += '<li data-key="' + esc(s.key) + '"' + (S.here === s.key ? ' class="here"' : '') + '>' + (s.live ? '<span class="mk ' + esc(s.live) + '">' + esc(s.live === 'Waiting' ? 'waits' : 'live') + '</span>' : '') +
        '<span class="no">' + esc(s.step_no) + '</span>' + lines(s.action) + (s.action_gu ? '<div class="gu">' + lines(s.action_gu) + '</div>' : '') + '</li>';
    }
    return h + '</ul>';
  }
  function formHtml() {
    const st = stepOf(S.key);
    if (!st) { S.key = null; return ''; }
    const head = '<div class="lv-step-head"><b>' + esc(st.step_no) + '</b> ' + lines(st.action) + (st.action_gu ? '<div class="gu">' + lines(st.action_gu) + '</div>' : '') + '</div>';
    const back = '<button class="lv-more" id="lv-back">◂ All steps</button>';
    if (S.mode === 'remove') {
      const waits = L.lvWaitsRemove(st);
      return back + head + '<div class="lv-card"><b>Remove step ' + esc(st.step_no) + '</b>' + (waits ? '<div class="lv-line" id="lv-waits">Waits for Raj or Samrat: removing a hold, a check or a safety item shows on the floor only after one of them accepts it.</div>' : '') +
        whyHtml() + '<div class="lv-btns lv-bar"><button class="no" id="lv-do-remove">Remove</button><button id="lv-cancel">Cancel</button></div></div>';
    }
    if (S.mode === 'add') {
      const blank = L.lvForm({ step_type: 'Action' });
      const typeRow = '<div class="lv-row"><label for="lv-f-step_type">Type</label><select id="lv-f-step_type" data-f="step_type"><option>Action</option><option>Reading</option></select>' +
        '<div class="note">Action = the operator does it and ticks it. Reading = the operator writes a number. <span class="ex">Example: Action</span></div></div>';
      return back + head + '<div class="lv-card"><b>New step under ' + esc(st.step_no) + '</b>' + typeRow + blank.first.map(f => fieldHtml(f, '')).join('') +
        fieldHtml(blank.more.find(f => f.field === 'check'), '') + fieldHtml(blank.more.find(f => f.field === 'check_gu'), '') + whyHtml() +
        '<div class="lv-btns lv-bar"><button class="go" id="lv-do-add">Add the step</button><button id="lv-cancel">Cancel</button></div></div>';
    }
    const form = L.lvForm(st);
    return back + head + '<div class="lv-card" id="lv-form">' + form.first.map(f => fieldHtml(f)).join('') +
      (S.more ? form.more.map(f => fieldHtml(f)).join('') : '<button class="lv-more" id="lv-more">+ all fields</button>') + whyHtml() +
      '<div class="lv-btns lv-bar"><button class="go" id="lv-save">Save</button></div>' +   /* 82b: Save in the bottom bar */
      '<div class="lv-btns"><button id="lv-add">+ Step under ' + esc(st.step_no) + '</button><button class="no" id="lv-remove">Remove ' + esc(st.step_no) + '</button></div></div>';
  }
  function editHtml() {
    const on = L.lvSops(S.tables);
    if (!on.length) { return msgHtml() + '<p class="muted">No SOP is on the floor (Released) now.</p>'; }
    const pick = '<div class="lv-row"><label for="lv-sop">SOP on the floor</label><select id="lv-sop">' + on.map(x => '<option value="' + esc(x.sop_id) + '"' + (x.sop_id === S.sop ? ' selected' : '') + '>' +
      esc(x.sop_id + ' · ' + x.rev + (x.title ? ' · ' + x.title : '')) + '</option>').join('') + '</select></div>';
    const find = '<div class="lv-row"><label for="lv-serial">Where is serial … now?</label><div class="lv-find"><input id="lv-serial" value="' + esc(S.find) + '" placeholder="Example: B1K001SST1226">' +
      '<button class="lv-more" id="lv-find">Find</button></div><div class="note">The step its lead is on opens. <span class="ex">Example: B1K001SST1226</span></div></div>';
    return msgHtml() + (S.key ? formHtml() : pick + find + stepsHtml());
  }

  /* ---- the To confirm tab ---- */
  function confirmHtml() {
    const c = L.lvConfirm(S.tables, S.me);
    const card = function (s, mine) {
      return '<div class="lv-card" data-batch="' + esc(s.batch) + '"><div class="head">' + esc(s.sop_id + ' ' + s.rev) + ' · ' + esc(s.by) + ' · ' + esc(s.when) + (s.status === 'Waiting' ? ' · waits' : '') + '</div>' +
        '<div class="rows">' + s.rows.map(r => '<div>' + esc(r) + '</div>').join('') + '</div>' + (s.why ? '<div class="why">Why: ' + esc(s.why) + '</div>' : '') +
        (s.can ? '<div class="lv-row"><input class="lv-dwhy" data-batch="' + esc(s.batch) + '" placeholder="Why it is declined: one line (example: The old pattern line is right.)" aria-label="Why it is declined"></div>' +
          '<div class="lv-btns"><button class="ok" data-accept="' + esc(s.batch) + '">Accept</button><button class="no" data-decline="' + esc(s.batch) + '">Decline</button></div>'
          : '<div class="lv-line">' + esc(s.line || '') + '</div>') + '</div>';
    };
    return msgHtml() + '<h3>Live edits to confirm (' + c.others.length + ')</h3>' + (c.others.length ? c.others.map(s => card(s)).join('') : '<p class="muted">Nothing to confirm.</p>') +
      (c.mine.length ? '<h3>Your live edits, waiting (' + c.mine.length + ')</h3>' + c.mine.map(s => card(s, true)).join('') : '');
  }

  function draw() {
    const n = L.lvConfirm(S.tables, S.me).others.filter(s => s.can).length;
    $('lv').innerHTML = '<div class="lv-tabs"><button id="lv-tab-edit" class="' + (S.tab === 'edit' ? 'active' : '') + '">Edit</button>' +
      '<button id="lv-tab-confirm" class="' + (S.tab === 'confirm' ? 'active' : '') + '">To confirm (' + n + ')</button></div>' + (S.tab === 'edit' ? editHtml() : confirmHtml());
  }
  const typed = () => { const o = {}; for (const el of document.querySelectorAll('#lv [data-f]')) { o[el.dataset.f] = el.value; } return o; };
  const why = () => ($('lv-why') ? $('lv-why').value.trim() : '');
  async function act(fn) {
    try { banner(null); await fn(); } catch (e) { S.msg = { kind: 'bad', text: e.db ? e.message : 'Not saved: ' + e.message }; if (!e.db) { console.log('[live] ' + (e.stack || e)); } draw(); }
  }
  async function done(r) {
    S.msg = { kind: r.status === 'Waiting' ? 'wait' : '', text: r.line };
    S.mode = null; S.more = false;
    await load();
    draw();
  }

  document.addEventListener('click', function (ev) {
    const el = ev.target.closest('button, li[data-key]');
    if (!el || !$('lv').contains(el)) { return; }
    if (el.id === 'lv-tab-edit') { S.tab = 'edit'; S.msg = null; return draw(); }
    if (el.id === 'lv-tab-confirm') { S.tab = 'confirm'; S.msg = null; return draw(); }
    if (el.dataset.key) { S.key = el.dataset.key; S.mode = null; S.more = false; S.msg = null; draw(); window.scrollTo(0, 0); return; }
    if (el.id === 'lv-back' || el.id === 'lv-cancel') { if (el.id === 'lv-back') { S.key = null; } S.mode = null; S.msg = null; return draw(); }
    if (el.id === 'lv-more') { const keep = typed(); S.more = true; draw(); for (const f in keep) { const x = document.querySelector('#lv [data-f="' + f + '"]'); if (x) { x.value = keep[f]; } } return; }
    if (el.id === 'lv-add') { S.mode = 'add'; S.msg = null; return draw(); }
    if (el.id === 'lv-remove') { S.mode = 'remove'; S.msg = null; return draw(); }
    if (el.id === 'lv-save') {
      return act(async function () {
        const ch = L.lvChanges(stepOf(S.key), typed());
        if (!Object.keys(ch.values).length) { S.msg = { kind: 'bad', text: 'Nothing changed.' }; return draw(); }
        await done(await rpc('sop_live_edit', { p: { sop_id: S.sop, key: S.key, kind: 'field', values: ch.values, why: why() } }));
      });
    }
    if (el.id === 'lv-do-add') {
      return act(async function () {
        const v = typed(), values = {};
        for (const f in v) { if (String(v[f]).trim() !== '') { values[f] = String(v[f]).trim(); } }
        const r = await rpc('sop_live_edit', { p: { sop_id: S.sop, key: S.key, kind: 'add', values: values, why: why() } });
        S.key = r.status === 'Waiting' ? S.key : r.key;
        await done(r);
      });
    }
    if (el.id === 'lv-do-remove') {
      return act(async function () {
        const r = await rpc('sop_live_edit', { p: { sop_id: S.sop, key: S.key, kind: 'remove', why: why() } });
        if (r.status !== 'Waiting') { S.key = null; }
        await done(r);
      });
    }
    if (el.id === 'lv-find') {
      return act(async function () {
        S.find = $('lv-serial').value.trim();
        const r = await rpc('sop_live_where', { p_serial: S.find });
        if (!r.ok) { S.msg = { kind: 'bad', text: r.line }; return draw(); }
        S.msg = { kind: '', text: r.line };
        if (r.sop_id !== S.sop) { S.sop = r.sop_id; await load(); }
        S.here = r.key || null; S.key = r.key || null; S.mode = null;
        draw();
      });
    }
    if (el.dataset.accept || el.dataset.decline) {
      const b = Number(el.dataset.accept || el.dataset.decline);
      const reason = (document.querySelector('.lv-dwhy[data-batch="' + b + '"]') || {}).value || '';
      return act(async function () {
        const r = await rpc('sop_live_decide', { p: el.dataset.accept ? { batch: b, status: 'Accepted' } : { batch: b, status: 'Declined', reason: reason } });
        S.msg = { kind: '', text: 'Live edit ' + b + ': ' + r.line };
        await load(); draw();
      });
    }
  });
  document.addEventListener('change', function (ev) {
    if (ev.target.id === 'lv-sop') { S.sop = ev.target.value; S.key = null; S.here = null; S.msg = null; act(async () => { await load(); draw(); }); }
  });

  async function start() {
    topbar();
    try {
      const sess = await ONLINE.session();
      if (!sess) { $('lv').innerHTML = '<div class="lv-card"><b>Log in to the Freezigo app first.</b><p><a href="' + esc(ERP()) + '">Open the Freezigo app</a></p></div>'; return; }
      S.me = await ONLINE.me(sess);
      topbar();
      if (!S.me.sop || !(S.me.roles || []).some(r => r === 'edit' || r === 'approve')) {
        $('lv').innerHTML = '<div class="lv-card"><b>Live edits are made by Divyal, Samrat, Raj and Vishal.</b><p>' + esc(S.me.name) + ' reads the SOPs in the SOP Builder.</p></div>';
        return;
      }
      const q = new URLSearchParams(location.search);
      if (q.get('sop')) { S.sop = q.get('sop'); }   /* build 83 (FROM_UI_CHAT_11DEC 5.5): ✏ from the floor's long press opens that step */
      await load();
      if (q.get('key') && S.sop === q.get('sop') && S.tables.steps.some(x => x.sop_id === S.sop && x.key === q.get('key'))) { S.key = q.get('key'); }
      if (q.get('tab') === 'confirm') { S.tab = 'confirm'; }
      draw();
    } catch (e) { banner('The live edits were not read: ' + e.message + '.'); console.log('[live] ' + (e.stack || e)); }
  }
  window.LIVE_PAGE = { state: S, reload: () => load().then(draw) };
  start();
})();
