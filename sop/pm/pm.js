/* Work orders (S5, the Production Manager; SOP App build 80, spec/example_pm_80.md): the WIP board and the Work orders list with
   + New work order. Online only: the login of the Freezigo app (ONLINE.session), the SOP name and roles (ONLINE.me). Every write is a
   database call (public.sop_pm_release, sop_pm_cancel, sop_pm_stop); the board is public.sop_pm_board (minutes only with See time).
   The pieces are in engine/pm.js (ENGINE_PM).
   Build 81 (S6, REPORTS_S6.md): the third tab Reports, for a person with See time or the Production Manager: the filters at the top left
   (each with a note and a worked example), Refresh at the top right with the time of the last read, the six reports (one table each, the
   level 1 line above, the total row below) and Excel (See time only). The rows come from public.sop_report_* (no time without See time);
   the numbers are worked out by engine/reports.js (ENGINE_REPORTS); the workbook by engine/xlsx.js (ENGINE_XLSX).
   Build 96 (spec/example_final_96.md; FROM_UI_CHAT_22DEC parts 4 and 5): no request to anyone to change ERP stock (88b's "Stock entries to
   put in ERP" card and 92's "Put in ERP stock" link are gone); the tab Used today for the stock manager (public.sop_report_used; engine
   stock.js pmUsedTotals, pmUsedBook; tests/golden96.js, tests/final96_check.js). Classic script. */
(function () {
  'use strict';
  const E = ENGINE_PM;
  const E2 = ENGINE_STOCK;   /* 88b */
  const $ = id => document.getElementById(id);
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { me: null, board: null, tab: 'board', open: null, form: null, sops: [], msg: '', timer: null, rep: null };
  const ERP = () => (CONFIG.online && CONFIG.online.erp_url) || '../';

  function banner(text) {
    const b = $('error-banner');
    if (!text) { b.hidden = true; b.textContent = ''; return; }
    b.hidden = false; b.textContent = text + ' Try again. If it comes back, send this line to Vishal.';
  }
  function topbar() {
    const me = S.me;
    const role = !me ? '' : (S.board && S.board.can_release ? 'Production Manager' : 'reads only');
    $('topbar').innerHTML = '<a class="home-btn" id="btn-erp-home" href="' + esc((CONFIG.online && CONFIG.online.home_url) || 'https://freezigo.github.io/') + '" title="The ERP main page">🏠 ERP</a> <span class="crumbs"><a class="erp-back" href="' + esc(ERP()) + '">Freezigo</a> › <a href="../">SOPs</a> › <span>Work orders</span></span>' +
      '<span class="bar-right">' + (me ? '<span class="who">' + esc(me.name) + '</span> <span class="muted" id="pm-role">· ' + esc(role) + '</span> ' : '') +
      '<span class="app">' + esc(CONFIG.app_name) + '</span> <span class="build">Build ' + esc(CONFIG.builder_build) + '</span></span>';
  }
  function today() {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p;
  }
  async function rpc(fn, args) {
    const r = await ONLINE.clientOf().rpc(fn, args || {});
    if (r.error) { const e = new Error(String(r.error.message || r.error).replace(/^.*?(Not (released|cancelled|stopped|shown):)/, '$1')); e.db = true; throw e; }
    return r.data;
  }
  async function rows(table, cols, eq) {
    let q = ONLINE.clientOf().from(table).select(cols);
    for (const k in (eq || {})) { q = q.eq(k, eq[k]); }
    const r = await q.range(0, 999);
    if (r.error) { throw new Error(table + ': ' + r.error.message); }
    return r.data || [];
  }
  async function loadBoard() {
    S.board = await rpc('sop_pm_board');
    /* 88 (FROM_UI_CHAT_14DEC 2 and 3): the store's part; before the step of 88 there is none (no line, no switch) */
    try { S.store = await rpc('sop_store_board'); } catch (e) { S.store = null; }
    /* 90 (FROM_UI_CHAT_16DEC 3 c, d): calls that move up the line; before the step of 90 there is none (no panel, no times) */
    try { S.calls = await rpc('sop_call_board'); } catch (e) { S.calls = null; }
    /* 96 (FROM_UI_CHAT_22DEC part 4, Vishal 22 Dec 2026 02:44 IST): no request to anyone to change ERP stock: 88b's "Stock entries to put in
       ERP" and 92's "Put in ERP stock" link are gone; the stock manager reads the Used today tab instead */
    topbar();
  }

  /* ---- the WIP board ---- */
  function tileHtml(t) {
    const people = (t.people || []).filter(p => p !== t.lead);
    return '<button class="pm-tile ' + esc(t.state) + (S.open === t.wo_id ? ' open' : '') + '" data-wo="' + esc(t.wo_id) + '">' +
      '<div class="serial">' + esc(t.serial || '(no serial)') + (t.test ? '<span class="pm-tag">test</span>' : '') + '</div>' +
      '<div class="sub">' + esc(t.line) + '</div>' +
      (t.section ? '<div class="sub">' + esc(t.section + ' ' + (t.section_name || '')) + (t.lead ? ' · ' + esc(t.lead) : '') + (people.length ? ' + ' + esc(people.join(', ')) : '') + '</div>' : '') +
      '<div class="what">' + (t.icon ? '<span class="icon">' + esc(t.icon) + '</span>' : '') + esc(t.what) + '</div>' +
      (t.time ? '<div class="time">' + esc(t.time) + '</div>' : '') +
      (function (l) { return l ? '<div class="sub pm-store">📦 ' + esc(l) + '</div>' : ''; })(E.pmStoreLine(t.order, S.store)) + '</button>';
  }
  function detailHtml(o) {
    const see = !!S.board.see_time;
    const rowsT = E.pmTable(o, see);
    const head = see ? ['Section', 'Plan: Est min', 'Actual min', 'Status', 'Lead', 'People', 'Labour min'] : ['Section', 'Status', 'Lead', 'People'];
    const cell = v => '<td>' + esc(v === null || v === undefined ? '' : v) + '</td>';
    return '<div class="pm-detail card" id="pm-detail"><b>' + esc(o.serial || '') + '</b> <span class="muted">' + esc(o.sop_id + ' ' + o.rev + ' · ' + o.wo_id +
      (o.parent_order ? ' · order ' + o.parent_order : '') + ' · released ' + (o.released_day || '') + ' by ' + (o.released_by || '')) + '</span>' +
      '<table class="grid"><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr>' +
      rowsT.map(r => '<tr>' + cell(r.section + ' ' + r.name) + (see ? cell(r.est_min === null ? 'needed' : r.est_min) + cell(r.actual_min) : '') + cell(r.status) + cell(r.lead) + cell(r.people) +
        (see ? cell(r.labour_min) : '') + '</tr>').join('') + '</table></div>';
  }
  /* 90 (16DEC 3 d): a call not answered in its first time in amber, in its second in red; minutes only with See time */
  function callsHtml() {
    const rows = E.pmCallRows(S.calls);
    if (!rows.length) { return ''; }
    return '<div class="pm-calls" id="pm-calls"><b>Calls not answered</b>' + rows.map(r => '<div class="pm-call ' + esc(r.tone) + '"><span class="dot"></span><b>' + esc(r.serial) + '</b> · ' +
      esc((r.section !== null ? r.section + ' · ' : '') + r.what) + ' · ' + esc(r.caller) + ' → ' + esc(r.called) + (r.also ? ' · also ' + esc(r.also) : '') +
      (r.min !== undefined ? ' <span class="muted">' + esc(r.min) + ' min</span>' : '') + '</div>').join('') + '</div>';
  }
  function boardHtml() {
    const tiles = E.pmTiles(S.board);
    const n = E.pmCounts(tiles);
    const open = S.open && (S.board.orders || []).find(o => o.wo_id === S.open);
    return '<div class="pm-counts"><span id="pm-counts">' + esc(n.line) + '</span><button id="pm-reload" title="Read again (every 30 s by itself)">↻</button></div>' + callsHtml() +
      (tiles.length ? '<div class="pm-tiles" id="pm-tiles">' + tiles.map(tileHtml).join('') + '</div>' : '<p class="muted">No work order on the floor. ' +
        (S.board.can_release ? 'Release one on the Work orders tab.' : '') + '</p>') + (open ? detailHtml(open) : '');
  }

  /* ---- the Work orders tab ---- */
  function stateOf(o) {
    if (o.status === 'Done') { return 'Done'; }
    if (!(o.runs || []).length) { return 'Not started'; }
    const t = E.pmTiles({ see_time: false, orders: [o] })[0];
    return t.state === 'running' ? 'Running' : t.state === 'paused' ? 'Paused' : t.state === 'hold' ? 'On hold' : 'Between sections';
  }
  function when(iso) {
    if (!iso) { return ''; }
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: CONFIG.timezone || 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)); } catch (e) { return String(iso); }
  }
  function listHtml() {
    const can = !!S.board.can_release;
    const groups = ['Not started', 'Running', 'Paused', 'On hold', 'Between sections', 'Done'];
    const by = {};
    for (const o of S.board.orders || []) { (by[stateOf(o)] = by[stateOf(o)] || []).push(o); }
    /* 88: the switch "The floor waits for the store" (Raj, Samrat or Vishal; Off until the ERP's "issued" is live) */
    const st = S.store;
    const sw = st ? '<p class="pm-switch" id="pm-store-switch">The floor waits for the store: <b>' + (st.wait_on ? 'On' : 'Off') + '</b>' +
      (st.can_switch ? ' <button id="pm-store-flip">' + (st.wait_on ? 'Switch Off' : 'Switch On') + '</button>' : '') +
      '<br><span class="muted">On: a section whose tank parts are not given yet shows "waiting for the store" on the phone. Example: Off while the ERP does not send "issued" yet.</span></p>' : '';
    let h = sw + timesHtml() + (can ? '<p><button class="pm-go" id="pm-new">+ New work order</button></p>' : '') + (S.form ? formHtml() : '') +
      (S.msg ? '<div class="pm-done-line" id="pm-msg">' + esc(S.msg) + '</div>' : '') + '<div class="pm-list" id="pm-list">';
    for (const g of groups) {
      const list = by[g] || [];
      if (!list.length) { continue; }
      if (g === 'Done') { h += '<details><summary>+ done orders (' + list.length + ')</summary>'; } else { h += '<h3>' + esc(g) + ' (' + list.length + ')</h3>'; }
      h += '<table class="grid">' + list.map(o => {
        /* 85b (CHECKS_BY_UI_CHAT_15DEC item 14): the row says the serial and the SOP's short ID; the work order's number, Rev and Cancel or
           Stop with its reason sit behind the row's ⋯ */
        const act = !can ? '' : g === 'Not started' ? '<span class="why"><input placeholder="Why cancel? Example: released twice by mistake" data-why="' + esc(o.wo_id) + '"><button class="pm-red" data-cancel="' + esc(o.wo_id) + '">Cancel</button></span>'
          : g === 'Done' ? '' : '<span class="why"><input placeholder="Why stop? Example: tank damaged in handling" data-why="' + esc(o.wo_id) + '"><button class="pm-red" data-stop="' + esc(o.wo_id) + '">Stop</button></span>';
        const more = '<details class="pm-more"><summary title="More">⋯</summary><span class="muted">' + esc(o.wo_id + ' · ' + o.sop_id + ' ' + o.rev) + '</span> ' + act + '</details>';
        return '<tr data-row="' + esc(o.wo_id) + '"><td><b>' + esc(o.serial || '') + '</b>' + (o.test ? '<span class="pm-tag">test</span>' : '') + '</td><td>' + esc(E.pmShortSop(o.sop_id)) +
          '</td><td>' + esc(o.parent_order || '') + '</td><td class="muted">released ' + esc(o.released_day || '') + '</td><td class="pm-store">' + esc(E.pmStoreLine(o, S.store)) + '</td><td>' + more + '</td></tr>';
      }).join('') + '</table>' + (g === 'Done' ? '</details>' : '');
    }
    const closed = S.board.closed || [];
    if (closed.length) {
      h += '<details id="pm-closed"><summary>+ cancelled and stopped (' + closed.length + ')</summary><table class="grid">' + closed.map(o => '<tr><td><b>' + esc(o.wo_id) + '</b></td><td>' +
        esc(o.serial || '') + '</td><td>' + esc(o.sop_id + ' ' + o.rev) + '</td><td>' + esc(o.status) + '</td><td>' + esc(o.closed_why || '') + '</td><td class="muted">' + esc((o.closed_by || '') + ' · ' + (o.closed_day || '')) + '</td></tr>').join('') + '</table></details>';
    }
    if (!(S.board.orders || []).length && !closed.length) { h += '<p class="muted">No work order yet.</p>'; }
    return h + '</div>';
  }
  /* 90 (16DEC 3 c): the two times of each call kind; Raj, Samrat or Vishal change them (a History row), others read them */
  const KIND_WORD = { hold: 'A hold to sign (Supervisor or QC)', help: '🙋 Help', machine: '⚙️ Machine down (Maintenance)', store: '📦 Parts from the store' };
  function timesHtml() {
    const c = S.calls;
    if (!c || !Array.isArray(c.times)) { return ''; }
    const ed = !!c.can_set;
    return '<details class="pm-times" id="pm-times"><summary>Calls that move up the line</summary>' +
      '<div class="note">Not answered in the first time: the call also goes to the next person with that role. Not answered in the second: to Samrat as well. ' +
      'The phone says "Also called: name", never minutes. Example: 10 and 20 minutes.</div><table class="grid"><tr><th>Call</th><th>First time, min</th><th>Second time, min</th>' + (ed ? '<th></th>' : '') + '</tr>' +
      c.times.map(t => '<tr><td>' + esc(KIND_WORD[t.kind] || t.kind) + '</td>' + (ed
        ? '<td><input type="number" min="1" max="240" style="width:70px" data-t1="' + esc(t.kind) + '" value="' + esc(t.first_min) + '"></td><td><input type="number" min="2" max="480" style="width:70px" data-t2="' + esc(t.kind) + '" value="' + esc(t.second_min) + '"></td><td><button class="pm-plain" data-tsave="' + esc(t.kind) + '">Save</button></td>'
        : '<td>' + esc(t.first_min) + '</td><td>' + esc(t.second_min) + '</td>') + '</tr>').join('') + '</table>' +
      (ed ? '<div class="note">The first time is 1 to 240 minutes; the second more than the first, at most 480. Each change is a History row.</div>' : '<div class="note">Raj, Samrat or Vishal change these.</div>') + '</details>';
  }
  function formHtml() {
    const f = S.form;
    const sops = S.sops;
    const sop = sops.find(s => s.sop_id === f.sop_id);
    const opts = '<option value="">Pick an SOP</option>' + sops.map(s => '<option value="' + esc(s.sop_id) + '"' + (s.sop_id === f.sop_id ? ' selected' : '') + '>' + esc(s.sop_id + ' · ' + s.current_rev + ' · ' + (s.title || '')) + '</option>').join('');
    const used = (S.board.serials || {})[f.sop_id] || [];
    const lines = f.sop_id ? E.pmCheckSerials(f.serials, f.fmt, used) : ['Pick an SOP.'];
    f.lines = lines;
    return '<div class="card pm-form" id="pm-form"><b>New work order</b>' +
      '<div class="row"><label for="pm-sop">SOP</label><select id="pm-sop">' + opts + '</select>' +
      '<div class="note">Only SOPs whose revision is Released show here. Example: BMC-L1-TANK-01 · Rev 02.</div></div>' +
      '<div class="row"><label for="pm-n">How many</label><input id="pm-n" type="number" min="1" max="20" value="' + esc(f.n) + '" style="width:80px">' +
      '<div class="note">One work order per unit, 1 to 20. Example: 3 tanks to build = 3.</div></div>' +
      '<div class="row"><label>Serials</label><div class="serials" id="pm-serials">' + f.serials.map((s, i) => '<input data-serial="' + i + '" value="' + esc(s) + '" placeholder="' + esc(f.fmt ? f.fmt.text : 'Type the serial') + '">').join('') + '</div>' +
      '<div class="note">' + (f.fmt ? 'Filled with the next numbers in the SOP\'s format ' + esc(f.fmt.text) + ' (step ' + esc(f.fmt_step || '') + '): the running number never restarts; MMYY is this month. Change a box if the unit has another number. Example: B1K008SST1226.'
        : 'This SOP gives no serial format: type each serial. Example: TEST-0101.') + '</div></div>' +
      '<div class="row"><label for="pm-parent">Parent order</label><input id="pm-parent" value="' + esc(f.parent) + '" style="width:220px">' +
      '<div class="note">The order these units are for. Empty if none. Example: PO-2026-011.</div></div>' +
      '<div class="row"><label for="pm-note">Note</label><input id="pm-note" value="' + esc(f.note) + '" style="width:420px">' +
      '<div class="note">For the floor and the reports. Empty if none. Example: Rush order for the Pune site.</div></div>' +
      (lines.length ? '<div class="refusal" id="pm-refusal">' + lines.map(esc).join('<br>') + '</div>' : '') +
      '<p><button class="pm-plain" id="pm-cancel-form">Cancel</button> <button class="pm-go" id="pm-release"' + (lines.length ? ' disabled' : '') + '>Release ' + f.serials.length + ' work order' + (f.serials.length === 1 ? '' : 's') + '</button></p>' +
      (sop && sop.test ? '<div class="note">An SOP with TEST in its ID gives test work orders (WO-T…), never a real number.</div>' : '') + '</div>';
  }
  async function pickSop(id) {
    const f = S.form;
    f.sop_id = id; f.fmt = null; f.fmt_step = '';
    const sop = S.sops.find(s => s.sop_id === id);
    if (sop) {
      const steps = (await rows('sop_steps', '*', { sop_id: id, rev: sop.current_rev })).sort((a, b) => a.seq - b.seq);
      for (const st of steps) { const fm = E.pmSerialFormat(st.check || ''); if (fm) { f.fmt = fm; f.fmt_step = st.step_no; break; } }
    }
    fill();
  }
  function fill() {
    const f = S.form;
    const used = (S.board.serials || {})[f.sop_id] || [];
    f.serials = f.sop_id ? E.pmNextSerials(f.fmt, used, f.n, today()) : Array.from({ length: f.n }, () => '');
  }
  async function openForm() {
    const sops = await rows('sop_sops', 'sop_id, title, product, current_rev, status');
    const revs = await rows('sop_sop_revisions', 'sop_id, rev, status');
    S.sops = sops.filter(s => revs.some(r => r.sop_id === s.sop_id && r.rev === s.current_rev && r.status === 'Released'))
      .map(s => Object.assign(s, { test: /test/i.test(s.sop_id) })).sort((a, b) => a.sop_id < b.sop_id ? -1 : 1);
    S.form = { sop_id: '', n: 1, serials: [''], parent: '', note: '', fmt: null };
    S.msg = '';
    if (S.sops.length === 1) { await pickSop(S.sops[0].sop_id); }
  }

  /* ---- Reports (build 81, S6) ---- */
  /* ---- 96 (FROM_UI_CHAT_22DEC part 5; Vishal 22 Dec 2026 02:44 IST and his answers): the Used today tab for the stock manager (Samrat), a
     page opened any time, no alert: a day picker (India date, today first); a. the parts given to the floor, total per item code; b. the same
     parts by tank serial and section; c. the finished tanks taken into the store. Test work orders left out (the database). Excel: named
     tables with filter arrows, no frozen panes. Read only: public.sop_report_used(p_day) ---- */
  const USED = (function () {
    const st = { day: null, data: null };
    async function load() { if (!st.day) { st.day = today(); } st.data = await rpc('sop_report_used', { p_day: st.day }); }
    const td = v => '<td>' + esc(v === null || v === undefined ? '' : v) + '</td>';
    const table = (id, head, rows) => rows.length ? '<table class="grid" id="' + id + '"><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr>' +
      rows.map(r => '<tr>' + r.map(td).join('') + '</tr>').join('') + '</table>' : '<p class="muted" id="' + id + '">None that day.</p>';
    function html() {
      const d = st.data || { given: [], taken: [] };
      const book = E2.pmUsedBook({ day: st.day, given: d.given || [], taken: d.taken || [] }, {});
      const rowsOf = n => book.find(x => x.name === n).rows;
      return '<div class="card" id="ud"><h3>Used today</h3><div class="ud-head"><label>Day <input type="date" id="ud-day" value="' + esc(st.day || today()) + '"></label> ' +
        '<button id="ud-today">Today</button> <button id="ud-refresh" title="Read again">↻</button> <button class="pm-go" id="ud-excel">Excel</button>' +
        '<span class="muted"> India date. Test work orders left out.</span></div>' +
        '<h4>a. Parts given to the floor, total per item code</h4>' + table('ud-a', ['Item code', 'Material', 'Total quantity', 'Tanks'], rowsOf('Parts given')) +
        '<h4>b. The same parts by tank serial and section</h4>' + table('ud-b', ['Serial', 'Work order', 'SOP', 'Revision', 'Section', 'Item code', 'Material', 'Quantity', 'Given by', 'Time'],
          rowsOf('Parts by tank').map(r => r.slice(0, 9).concat([when(r[9])]))) +
        '<h4>c. Finished tanks taken into the store</h4>' + table('ud-c', ['Serial', 'Work order', 'SOP', 'Accepted by', 'Time', 'Store place'], rowsOf('Tanks taken in').map(r => r.slice(0, 4).concat([when(r[4]), r[5]]))) + '</div>';
    }
    function excel() {
      const d = st.data || { given: [], taken: [] };
      const at = new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
      const bytes = ENGINE_XLSX.xlsxBook(E2.pmUsedBook({ day: st.day, given: d.given || [], taken: d.taken || [] }, { made_by: S.me && S.me.name, made_at: at, build: CONFIG.builder_build }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.download = 'SOP-used-' + st.day + '-b' + CONFIG.builder_build + '.xlsx'; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function click(t) {
      if (t.id === 'ud-today') { st.day = today(); return act(async () => { await load(); draw(); }); }
      if (t.id === 'ud-refresh') { return act(async () => { await load(); draw(); }); }
      if (t.id === 'ud-excel') { return act(async () => excel()); }
    }
    function change(el) { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) { st.day = el.value; return act(async () => { await load(); draw(); }); } }
    return { load, html, click, change, state: st };
  })();
  function canReports() { return !!(S.board && (S.board.see_time || S.board.can_release)); }
  const REPORTS = (function () {
    const R = ENGINE_REPORTS;
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const nice = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? Number(m[3]) + ' ' + MON[Number(m[2]) - 1] + ' ' + m[1] : String(d || ''); };
    const KINDS = [['sections', 'Time per section', false], ['people', 'Time per person', true], ['serials', 'Labour per serial', false], ['yield', 'Quality: first-pass yield and defects', false],
      ['plan', 'Standard vs actual', true], ['help', 'Help requests', false], ['calls', 'Hold wait', true], ['rd', 'R&D and Service', false]];   /* 91 (18DEC 5 h): minutes only with See time */   /* 84 (items 20 and 26): the 🙋 requests; 84d (12DEC 5 m): the hold wait, See time only */
    const st = { kind: 'sections', data: {}, read_at: '', f: null };
    function filters() {
      if (!st.f) { const d = today(); st.f = { from: d.slice(0, 8) + '01', to: d, sop: '', serial: '', section: '', person: '', test: false, cancelled: false, stopped: false }; }
      return st.f;
    }
    const see = () => !!S.board.see_time;
    const kinds = () => KINDS.filter(k => see() || !k[2]);
    const dbF = () => { const f = filters(); return { from: f.from, to: f.to, sop: f.sop, serial: f.serial, test: f.test, cancelled: f.cancelled }; };
    const enF = () => { const f = filters(); return Object.assign({}, f, { section: f.section === '' ? null : Number(f.section) }); };
    async function load() {
      filters();
      const list = see() ? ['sections', 'people', 'serials', 'yield', 'defects', 'plan'] : ['sections', 'serials', 'yield', 'defects'];
      const got = await Promise.all(list.map(k => rpc('sop_report_' + k, { p: dbF() })));
      st.data = {};
      list.forEach((k, i) => { st.data[k] = got[i]; });
      try { st.data.help = await rpc('sop_report_help', { p: dbF() }); } catch (e) { st.data.help = null; }   /* 84: before the step of 84 the Help tab says so */
      try { st.data.rd = await rpc('sop_report_rd', { p: dbF() }); } catch (e) { st.data.rd = null; }   /* 91: before the step of 91 the tab says so */
      st.data.calls = null;
      if (see()) { try { st.data.calls = await rpc('sop_report_calls', { p: dbF() }); } catch (e) { st.data.calls = null; } }   /* 84d: before the step of 84d the Hold wait tab says so */
      const n = new Intl.DateTimeFormat('en-GB', { timeZone: CONFIG.timezone || 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
      st.read_at = n;
      S.rep = st;
    }
    function fmt(v, c) {
      if (v === null || v === undefined || v === '') { return ''; }
      if (v === 'needed') { return 'needed'; }
      if (c.type === 'date') { return nice(v); }
      if (c.key === 'diff_min') { return (v > 0 ? '+' : '') + v; }
      if (c.key === 'diff_pct') { return (v > 0 ? '+' : '') + v + '%'; }
      if (c.key === 'fpy_pct') { return v + '%'; }
      if (c.key === 'ratio') { return Number(v).toFixed(2); }
      if (c.key === 'last_seen') { const m = /^(\S+)\s(.*)$/.exec(String(v)); return m ? nice(m[1]) + ' · ' + m[2] : v; }
      return v;
    }
    function table(rep, id) {
      if (!rep.rows.length) { return '<p class="muted" id="' + id + '-line">No rows for these filters</p>'; }
      const tot = rep.total || {};
      const num = c => c.type === 'number' ? ' class="num"' : '';
      return '<div class="rp-line" id="' + id + '-line">' + esc(rep.line) + '</div><div class="rp-wrap"><table class="grid rp-table" id="' + id + '"><thead><tr>' + rep.cols.map(c => '<th' + num(c) + '>' + esc(c.name) + '</th>').join('') +
        '</tr></thead><tbody>' + rep.rows.map(r => '<tr' + (r.open ? ' class="rp-open" title="Not finished: counted to now"' : '') + '>' + rep.cols.map(c => '<td' + num(c) + '>' + esc(fmt(r[c.key], c)) + '</td>').join('') + '</tr>').join('') +
        '</tbody><tfoot><tr>' + rep.cols.map((c, j) => '<td' + num(c) + '>' + (j === 0 ? 'Total' : esc(fmt(tot[c.key], c))) + '</td>').join('') + '</tr></tfoot></table></div>';
    }
    function body() {
      const f = enF(), k = st.kind, d = st.data;
      if (k === 'sections') { return table(R.rpSections(d.sections, f, d.sections.now), 'rp-sections'); }
      if (k === 'people') {
        const p = R.rpPeople(d.people, f, d.people.now);
        if (!p) { return ''; }
        return (p.rows.length ? '<div class="rp-line">Per person in the period</div><div class="rp-wrap"><table class="grid rp-table rp-small" id="rp-summary"><thead><tr>' + p.summary_cols.map(c => '<th>' + esc(c.name) + '</th>').join('') + '</tr></thead><tbody>' +
          p.summary.map(r => '<tr>' + p.summary_cols.map(c => '<td' + (c.type === 'number' ? ' class="num"' : '') + '>' + esc(fmt(r[c.key], c)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '') + table(p, 'rp-people');
      }
      if (k === 'serials') { return table(R.rpSerials(d.serials, f, d.serials.now), 'rp-serials'); }
      if (k === 'yield') {
        const y = R.rpYield(d.yield, f, d.yield.now), x = R.rpYield(d.defects, f, d.defects.now);
        return '<h3>First-pass yield</h3>' + table(y.yield, 'rp-yield') + '<h3>Defects</h3>' + table(x.defects, 'rp-defects');
      }
      if (k === 'plan') { const p = R.rpPlan(d.plan, f, d.plan.now); return p ? table(p, 'rp-plan') : ''; }
      if (k === 'help') {   /* 84: per step and reason, the steps to make clearer, per 100 steps per person, then every request (minutes only with See time) */
        if (!d.help) { return '<p class="muted">The help requests come with the database step of build 84.</p>'; }
        const h = R.rpHelp(d.help, f), see0 = !!d.help.see_time;
        const ALL = [{ key: 'day', name: 'Day', type: 'date' }, { key: 'serial', name: 'Serial', type: 'text' }, { key: 'section', name: 'Section', type: 'number' }, { key: 'step_no', name: 'Step', type: 'text' },
          { key: 'reason', name: 'Reason', type: 'text' }, { key: 'person', name: 'Person', type: 'text' }, { key: 'state', name: 'State', type: 'text' }].concat(see0 ? [{ key: 'done_min', name: 'Minutes to done', type: 'number' }] : []);
        const rows = (d.help.help || []).filter(q => (f.section === null || Number(q.section) === f.section) && (!f.person || q.person === f.person))
          .map(q => Object.assign({}, q, { reason: ({ unclear: 'Not clear', tool: 'Tool', material: 'Material', machine: 'Machine', safety: 'Safety', other: 'Other' })[q.reason] || q.reason,
            state: q.solved ? 'solved' : q.done ? 'done' : q.seen ? 'seen' : 'open' }));
        return '<h3>Help per step and reason</h3>' + table(h, 'rp-help') + '<h3>Steps to make clearer</h3>' + table(h.clear, 'rp-clearer') +
          '<h3>Help per 100 steps per person</h3>' + table(h.per100, 'rp-help-people') + '<h3>All requests</h3>' + table({ cols: ALL, rows: rows, total: { state: '', day: '' }, line: rows.length + (rows.length === 1 ? ' request' : ' requests') }, 'rp-help-all');
      }
      if (k === 'rd') {   /* 91 (18DEC 5 h): per day, kind, job and person; the notes */
        if (!d.rd) { return '<p class="muted">The R&amp;D and Service time comes with the database step of build 91.</p>'; }
        const r = R.rpRd(d.rd, f, d.rd.now);
        return '<h3>R&amp;D and Service per day, job and person</h3>' + table(r, 'rp-rd') + '<h3>Notes</h3>' + table(r.notes, 'rp-rd-notes');
      }
      if (k === 'calls') {   /* 84d (12DEC 5 m): each call to sign a hold or an asked ✗, then per person called (See time only) */
        if (!d.calls) { return '<p class="muted">The hold wait comes with the database step of build 84d.</p>'; }
        const c = R.rpCalls(d.calls, f, d.calls.now);
        if (!c) { return ''; }
        return '<h3>Hold wait per person called</h3>' + table(c.people, 'rp-calls-people') + '<h3>Every call</h3>' + table(c, 'rp-calls');
      }
      return '';
    }
    function choices() {
      const d = st.data.sections || { orders: [], runs: [], people: [] };
      const sops = {}, secs = {}, people = {};
      for (const o of (S.board.orders || []).concat(S.board.closed || [], d.orders || [])) { sops[o.sop_id] = true; }
      for (const o of d.orders || []) { for (const s of (o.plan && o.plan.sections) || []) { if (Number(s.section) >= 3 && (!filters().sop || o.sop_id === filters().sop)) { secs[s.section] = secs[s.section] || s.name; } } }
      for (const r of d.runs || []) { if (r.lead) { people[r.lead] = true; } }
      for (const p of d.people || []) { if (p.person) { people[p.person] = true; } }
      return { sops: Object.keys(sops).sort(), secs: Object.keys(secs).map(Number).sort((a, b) => a - b).map(n => [n, secs[n]]), people: Object.keys(people).sort() };
    }
    function filtersHtml() {
      const f = filters(), ch = choices();
      const box = (label, input, note) => '<div class="rp-f"><label>' + label + '</label>' + input + '<div class="note">' + note + '</div></div>';
      const sel = (id, v, opts, all) => '<select id="' + id + '"><option value="">' + all + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
      const tick = (id, v, text) => '<label class="rp-tick"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + text + '</label>';
      return '<div class="rp-filters" id="rp-filters">' +
        box('From', '<input type="date" id="rp-from" value="' + esc(f.from) + '">', 'First day, India time. Default: the 1st of this month. Example: 1 Dec 2026.') +
        box('To', '<input type="date" id="rp-to" value="' + esc(f.to) + '">', 'Last day, counted in full. Default: today. Example: 10 Dec 2026.') +
        box('SOP', sel('rp-sop', f.sop, ch.sops.map(x => [x, x]), 'All SOPs'), 'Only the work orders of this SOP. Example: BMC-L1-TANK-01.') +
        box('Serial', '<input id="rp-serial" value="' + esc(f.serial) + '" placeholder="All serials" style="width:150px">', 'One unit only. Empty for all. Example: B1K001SST1226.') +
        box('Section', sel('rp-section', f.section, ch.secs.map(x => [x[0], x[0] + ' ' + x[1]]), 'All sections'), 'One process section. Example: 9 Leak test.') +
        box('Person', sel('rp-person', f.person, ch.people.map(x => [x, x]), 'All people'), 'The runs this person was on. Example: Ramesh.') +
        '<div class="rp-f rp-ticks">' + tick('rp-test', f.test, 'test work orders') + tick('rp-cancelled', f.cancelled, 'cancelled work orders') + tick('rp-stopped', f.stopped, 'stopped runs') +
        '<div class="note">Left out unless ticked. Example: tick stopped runs to see the runs stopped at the repair limit.</div></div></div>';
    }
    function html() {
      if (!st.f || !S.rep) { return '<p class="muted">Reading the reports…</p>'; }
      if (!kinds().some(k => k[0] === st.kind)) { st.kind = 'sections'; }
      return '<div id="rp"><div class="rp-top">' + filtersHtml() + '<div class="rp-right"><button class="pm-plain" id="rp-refresh">↻ Refresh</button> <span class="muted" id="rp-read">read ' + esc(st.read_at) + '</span>' +
        (see() ? ' <button class="pm-go" id="rp-excel">Excel</button>' : '') + '</div></div>' +
        '<div class="pm-tabs rp-kinds">' + kinds().map(k => '<button data-kind="' + k[0] + '"' + (st.kind === k[0] ? ' class="active"' : '') + '>' + esc(k[0] === 'serials' && !see() ? 'Per serial' : k[1]) + '</button>').join('') + '</div>' +
        '<div id="rp-body">' + body() + '</div></div>';
    }
    function excel() {
      const d = st.data;
      const all = Object.assign({}, d.sections, { defects: (d.yield && d.yield.defects) || [], help: d.help || undefined, calls: d.calls || undefined, rd: d.rd || undefined });
      const f = enF();
      const at = new Intl.DateTimeFormat('en-CA', { timeZone: CONFIG.timezone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()).replace(',', '');
      const bytes = ENGINE_XLSX.xlsxBook(R.rpBook(all, f, all.now, { made_by: S.me.name, made_at: at, build: CONFIG.builder_build }));
      const name = 'SOP-reports-' + f.from + '-' + f.to + '-b' + CONFIG.builder_build + '.xlsx';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function click(t) {
      if (t.dataset.kind) { st.kind = t.dataset.kind; return draw(); }
      if (t.id === 'rp-refresh') { return act(async () => { await load(); draw(); }); }
      if (t.id === 'rp-excel') { return act(async () => excel()); }
    }
    const DB = { 'rp-from': 'from', 'rp-to': 'to', 'rp-sop': 'sop', 'rp-test': 'test', 'rp-cancelled': 'cancelled' };
    const PAGE = { 'rp-section': 'section', 'rp-person': 'person', 'rp-stopped': 'stopped' };
    function change(el) {
      const f = filters(), v = el.type === 'checkbox' ? el.checked : el.value;
      if (DB[el.id]) { f[DB[el.id]] = v; return act(async () => { await load(); draw(); }); }
      if (PAGE[el.id]) { f[PAGE[el.id]] = v; return draw(); }
      if (el.id === 'rp-serial') { f.serial = String(v).trim(); return act(async () => { await load(); draw(); }); }
    }
    function input() { /* the Serial box reads on change (Enter or leaving the box) */ }
    return { load, html, click, change, input, state: st };
  })();

  /* ---- build 91 (FROM_UI_CHAT_18DEC 5 b): the R&D and Service jobs; Divyal, Samrat, Raj or Vishal add one or close it ---- */
  const RD = { data: null, form: { kind: 'R&D', name: '', note: '' } };
  async function rdLoad() { try { RD.data = await rpc('sop_report_rd', { p: {} }); } catch (e) { RD.data = { error: e.message }; } }
  function rdHtml() {
    const d = RD.data;
    if (!d) { return '<p class="muted">Reading the R&amp;D and Service jobs…</p>'; }
    if (d.error) { return '<p class="muted" id="rd-none">The R&amp;D and Service jobs come with the database step of build 91. (' + esc(d.error) + ')</p>'; }
    const open = (d.runs || []).filter(r => r.status !== 'Stopped');
    const name = r => { const j = (d.jobs || []).find(x => x.job_id === r.job_id); return j ? j.name : 'Other: ' + (r.other_note || ''); };
    const f = RD.form;
    const form = d.can_edit ? '<div class="card" id="rd-form"><h3>New job</h3>' +
      '<div class="rd-f"><label>Kind</label><select id="rd-kind"><option' + (f.kind === 'R&D' ? ' selected' : '') + '>R&amp;D</option><option' + (f.kind === 'Service' ? ' selected' : '') + '>Service</option></select>' +
      '<div class="note">R&amp;D for trials and new designs, Service for a customer\'s machine. Example: R&amp;D.</div></div>' +
      '<div class="rd-f"><label>Job name</label><input id="rd-name" maxlength="80" value="' + esc(f.name) + '" style="width:320px"><div class="note">What the floor sees on the phone, 2 to 80 letters. Example: Heat exchanger trial.</div></div>' +
      '<div class="rd-f"><label>Note</label><input id="rd-note" maxlength="300" value="' + esc(f.note) + '" style="width:420px"><div class="note">Optional: the customer, the machine, what is wrong. Example: Amul Anand, BMC 2 KL, compressor trips.</div></div>' +
      '<button class="pm-go" id="rd-add">Add job</button></div>' : '';
    const jobRow = j => '<tr><td>' + esc(j.job_id) + '</td><td>' + esc(j.kind) + '</td><td>' + esc(j.name) + '</td><td>' + esc(j.note || '') + '</td><td>' + esc(j.status) + '</td><td>' + esc(j.added_by || '') + '</td><td>' +
      (d.can_edit ? '<button class="pm-plain" data-rdjob="' + esc(j.job_id) + '" data-rdto="' + (j.status === 'Open' ? 'Closed' : 'Open') + '">' + (j.status === 'Open' ? 'Close' : 'Open again') + '</button>' : '') + '</td></tr>';
    return '<div id="rd-tab">' + form + '<h3>Jobs</h3>' + ((d.jobs || []).length ? '<table class="grid" id="rd-jobs"><thead><tr><th>ID</th><th>Kind</th><th>Job</th><th>Note</th><th>Status</th><th>Added by</th><th></th></tr></thead><tbody>' +
      d.jobs.map(jobRow).join('') + '</tbody></table>' : '<p class="muted">No jobs yet.</p>') +
      '<h3>On the floor now</h3>' + (open.length ? '<ul id="rd-open">' + open.map(r => '<li>' + (r.status === 'Paused' ? '⏸ ' : '▶ ') + esc(r.kind) + ': ' + esc(name(r)) + ' · ' + esc(r.lead || '') + '</li>').join('') + '</ul>' : '<p class="muted">Nobody is on an R&amp;D or Service job.</p>') +
      '<p class="muted">Time per job, person and day: Reports, R&amp;D and Service.</p></div>';
  }

  /* ---- drawing and the clicks ---- */
  function draw() {
    if (!S.board) { return; }
    const keep = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.serial;
    $('pm').innerHTML = '<div class="pm-tabs"><button data-tab="board"' + (S.tab === 'board' ? ' class="active"' : '') + '>WIP board</button><button data-tab="list"' +
      (S.tab === 'list' ? ' class="active"' : '') + '>Work orders</button>' + '<button data-tab="rd"' + (S.tab === 'rd' ? ' class="active"' : '') + '>R&amp;D and Service</button>' + '<button data-tab="used"' + (S.tab === 'used' ? ' class="active"' : '') + '>Used today</button>' + (canReports() ? '<button data-tab="reports"' + (S.tab === 'reports' ? ' class="active"' : '') + '>Reports</button>' : '') +
      '</div><div id="pm-body">' + (S.tab === 'board' ? boardHtml() : S.tab === 'rd' ? rdHtml() : S.tab === 'used' ? USED.html() : S.tab === 'reports' && canReports() ? REPORTS.html() : listHtml()) + '</div>';
    if (keep !== undefined) { const el = document.querySelector('[data-serial="' + keep + '"]'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  }
  function refusalOnly() {
    const el = $('pm-form');
    if (!el) { return draw(); }
    const used = (S.board.serials || {})[S.form.sop_id] || [];
    const lines = S.form.sop_id ? E.pmCheckSerials(S.form.serials, S.form.fmt, used) : ['Pick an SOP.'];
    S.form.lines = lines;
    let r = $('pm-refusal');
    if (lines.length) {
      if (!r) { r = document.createElement('div'); r.className = 'refusal'; r.id = 'pm-refusal'; $('pm-release').parentNode.before(r); }
      r.innerHTML = lines.map(esc).join('<br>');
    } else if (r) { r.remove(); }
    $('pm-release').disabled = lines.length > 0;
  }
  async function act(fn) {
    try { banner(''); await fn(); } catch (e) { if (e.db) { alertLine(e.message); } else { banner('Not done: ' + e.message + '.'); console.log('[pm] ' + (e.stack || e)); } }
  }
  function alertLine(text) {
    S.msg = '';
    draw();
    const at = $('pm-refusal') || $('pm-list');
    const d = document.createElement('div');
    d.className = 'refusal'; d.id = 'pm-db-refusal'; d.textContent = text;
    if (at) { at.before(d); } else { $('pm-body').prepend(d); }
  }
  document.addEventListener('click', function (ev) {
    const t = ev.target.closest('button, summary');
    if (!t || !t.closest('#pm')) { return; }
    if (t.id === 'pm-store-flip' && S.store) {   /* 88: Raj, Samrat or Vishal; the database checks it again and writes the History row */
      const to = !S.store.wait_on;
      return act(async () => { await rpc('sop_store_switch_set', { p_wait: to }); S.msg = 'The floor waits for the store: ' + (to ? 'On' : 'Off') + '.'; await loadBoard(); draw(); });
    }
    if (t.dataset.tsave && S.calls) {   /* 90: the database checks the person and the numbers again and writes the History row */
      const k = t.dataset.tsave, a = document.querySelector('[data-t1="' + k + '"]').value, b = document.querySelector('[data-t2="' + k + '"]').value;
      const why = E.pmCallTimes(a, b);
      if (why) { return alertLine('Not changed: ' + why); }
      return act(async () => { await rpc('sop_call_times_set', { p_kind: k, p_first: Number(a), p_second: Number(b) }); S.msg = 'Calls that move up the line, ' + (KIND_WORD[k] || k) + ': ' + a + ' and ' + b + ' minutes.'; await loadBoard(); draw(); });
    }
    if (t.dataset.tab) { S.tab = t.dataset.tab; if (S.tab === 'rd') { return act(async () => { await rdLoad(); draw(); }); } if (S.tab === 'used') { return act(async () => { await USED.load(); draw(); }); } if (S.tab === 'reports' && !S.rep) { return act(async () => { await REPORTS.load(); draw(); }); } return draw(); }
    if (t.id === 'rd-add') {   /* 91: the database checks the person and the name again and writes the History row */
      const f = RD.form; f.kind = $('rd-kind').value; f.name = $('rd-name').value; f.note = $('rd-note').value;
      const why = E.pmRdJobCheck(f, (RD.data && RD.data.jobs) || []);
      if (why) { return alertLine('Not added: ' + why); }
      return act(async () => { const r = await rpc('sop_rd_job_save', { p: { kind: f.kind, name: f.name.trim(), note: f.note.trim() } }); S.msg = 'Added ' + r.job_id + ': ' + f.name.trim() + '. The floor sees it on the phone.'; RD.form = { kind: f.kind, name: '', note: '' }; await rdLoad(); draw(); });
    }
    if (t.dataset.rdjob) {
      const id = t.dataset.rdjob, to = t.dataset.rdto;
      return act(async () => { await rpc('sop_rd_job_save', { p: { job_id: id, status: to } }); S.msg = id + ': ' + to + '.'; await rdLoad(); draw(); });
    }
    if (t.closest('#rp')) { return REPORTS.click(t); }
    if (t.closest('#ud')) { return USED.click(t); }
    if (t.id === 'pm-reload') { return act(async () => { await loadBoard(); draw(); }); }
    if (t.dataset.wo) { S.open = S.open === t.dataset.wo ? null : t.dataset.wo; return draw(); }
    if (t.id === 'pm-new') { return act(async () => { await openForm(); draw(); }); }
    if (t.id === 'pm-cancel-form') { S.form = null; return draw(); }
    if (t.id === 'pm-release') {
      return act(async () => {
        const f = S.form;
        if (f.lines && f.lines.length) { return; }
        const r = await rpc('sop_pm_release', { p_sop: f.sop_id, p_serials: f.serials, p_parent: f.parent || null, p_note: f.note || null });
        S.form = null;
        S.msg = 'Released ' + r.wo_ids.map((w, i) => w + ' (' + r.serials[i] + ')').join(', ') + '. The leads see them on their phones.';
        await loadBoard(); draw();
      });
    }
    const why = wo => { const i = document.querySelector('input[data-why="' + wo + '"]'); return i ? i.value.trim() : ''; };
    if (t.dataset.cancel) {
      const wo = t.dataset.cancel;
      return act(async () => { await rpc('sop_pm_cancel', { p_wo: wo, p_why: why(wo) }); S.msg = 'Cancelled ' + wo + '. Its serial stays with it.'; await loadBoard(); draw(); });
    }
    if (t.dataset.stop) {
      const wo = t.dataset.stop;
      return act(async () => { const r = await rpc('sop_pm_stop', { p_wo: wo, p_why: why(wo) }); S.msg = 'Stopped ' + wo + (r.runs_stopped ? ' and its open section' : '') + '. It leaves the phones; its serial stays with it.'; await loadBoard(); draw(); });
    }
  });
  document.addEventListener('input', function (ev) {
    const el = ev.target;
    if (el.closest && el.closest('#rp-filters')) { return REPORTS.input(el); }
    if (!S.form || !el.closest('#pm-form')) { return; }
    if (el.dataset.serial !== undefined) { S.form.serials[Number(el.dataset.serial)] = el.value; return refusalOnly(); }
    if (el.id === 'pm-parent') { S.form.parent = el.value; return; }
    if (el.id === 'pm-note') { S.form.note = el.value; return; }
  });
  document.addEventListener('change', function (ev) {
    const el = ev.target;
    if (el.closest && el.closest('#rp-filters')) { return REPORTS.change(el); }
    if (el.id === 'ud-day') { return USED.change(el); }   /* 96 */
    if (!S.form || !el.closest('#pm-form')) { return; }
    if (el.id === 'pm-sop') { return act(async () => { await pickSop(el.value); draw(); }); }
    if (el.id === 'pm-n') { S.form.n = Math.max(1, Math.min(20, Math.round(Number(el.value) || 1))); fill(); return draw(); }
  });

  async function start() {
    topbar();
    try {
      const sess = await ONLINE.session();
      if (!sess) { $('pm').innerHTML = '<div class="card"><b>Log in to the Freezigo app first.</b><p><a href="' + esc(ERP()) + '">Open the Freezigo app</a></p></div>'; return; }
      S.me = await ONLINE.me(sess);
      if (!S.me.sop) { topbar(); $('pm').innerHTML = '<div class="card"><b>' + esc(S.me.name) + ' is not one of the SOP people.</b><p>Samrat adds the SOP people.</p></div>'; return; }
      await loadBoard();
      draw();
      S.timer = setInterval(() => { if (S.tab === 'board') { loadBoard().then(draw).catch(e => banner('The board was not read again: ' + e.message + '.')); } }, 30000);
    } catch (e) { banner('The work orders were not read: ' + e.message + '.'); console.log('[pm] ' + (e.stack || e)); }
  }
  window.PM_PAGE = { state: S, reload: () => loadBoard().then(draw), reports: REPORTS, used: USED };
  start();
})();
