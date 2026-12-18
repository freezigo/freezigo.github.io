/* SOP Builder logic pieces for the requests on a main SOP (build 77, spec/example_requests_77.md; job 2 stage 1, plan v2.4 sections 4.2
   and 4.2b): which rows take a request (askFields), who accepts (approverOf), where a request is asked (askOpen), a Request kept with
   the row's other asked values (askRow), the list Final change (finalList), the request rows of a Send (requestRows), the Requests tab
   (requestsView), an Accept's groups (acceptPlan), a decision (decideRows), the orange marks (askMarks), the counts (requestCounts,
   todayRequests) and the reason of a request (reasonOf). A value is kept as History writes it (engine/edit.js asText). Pure: the time,
   the names and the ids come in. Classic script (global ENGINE_REQUESTS); module in Node. Answer key: tests/golden51.js. */
const ENGINE_REQUESTS = (function () {
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const SC = (typeof ENGINE_SECTIONS !== 'undefined') ? ENGINE_SECTIONS : require('./sections.js');
  const LI = (typeof ENGINE_LISTS !== 'undefined') ? ENGINE_LISTS : require('./lists.js');
  const R = (typeof ENGINE_RELEASE !== 'undefined') ? ENGINE_RELEASE : require('./release.js');
  const PR = (typeof ENGINE_PROCESS !== 'undefined') ? ENGINE_PROCESS : require('./process.js');
  /* build 78 (spec/example_batch_78.md): a copy's batch: its rows in words, its groups */
  const BA = (typeof ENGINE_BATCH !== 'undefined') ? ENGINE_BATCH : require('./batch.js');
  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }
  const empty = T.empty;
  const txt = E.asText;
  const copy = v => JSON.parse(JSON.stringify(v));
  const isInt = v => typeof v === 'number' && Math.floor(v) === v;
  const refuse = message => ({ refusals: [{ field: 'form', message: message }] });
  const first = v => (empty(v) ? '' : String(v).trim().split(/\s+/)[0].toLowerCase());
  const show = v => (v === null || v === undefined ? '(empty)' : String(v));
  /* a value of more than 60 letters shows its first 50 and … (the marks, History's words) */
  const cut = v => (v === null || v === undefined ? v : (String(v).length > 60 ? String(v).slice(0, 50).replace(/\s+$/, '') + '…' : String(v)));

  /* ---- part 2: the rows that take a request ---- */
  /* 84c: the texts of contract 1.15 in their rows (the hazard icons are picked in the Builder, never asked for: no request) */
  const STEP_ROWS = { 'Action': ['action'], 'Gujarati line': ['action_gu'], 'Hindi line': ['action_hi'], 'Warning': ['warning', 'warning_gu', 'warning_hi'], 'Check': ['check', 'check_hi'], 'Gujarati check': ['check_gu'], 'Target': ['min', 'max', 'unit', 'limit_status'],
    'If fail': ['if_fail', 'if_fail_gu', 'if_fail_hi'], 'Tool': ['tool', 'gauge_id', 'tool_gu', 'tool_hi'], 'Material': ['material'], 'Skip if': ['skip_if'], 'Repeat and time': ['repeat_count', 'est_min'],
    'Photo required': ['photo_required'], 'Remark': ['remark'], 'Why': ['why'] };
  const SECTION_ROWS = { 'Needs': ['needs_note'], 'Ends with': ['ends_with'], 'Est min': ['est_min'], 'Skilled': ['skilled'], 'Helper': ['helper'],
    'Restart': ['restart_step'], 'Max wait': ['max_wait'], 'Manpower': ['manpower'] };
  const ABOUT_ROWS = {};
  for (const f of LI.SOP_TYPED.concat(LI.REV_TYPED)) { ABOUT_ROWS[LI.LABEL[f]] = [f]; }
  const KINDS = { step: STEP_ROWS, section: SECTION_ROWS, about: ABOUT_ROWS, vn: { 'Value': ['value'] } };
  const flat = rows => Object.keys(rows).reduce((a, k) => a.concat(rows[k]), []);
  /* the fields of each table that take a request, in the order of the card, the section details and the About tab */
  const FIELDS_OF = { steps: flat(STEP_ROWS), sections: flat(SECTION_ROWS), sops: LI.SOP_TYPED.slice(), sop_revisions: LI.REV_TYPED.slice(), values_needed: ['value'] };
  const SEC_LABEL = { needs_note: 'Needs', ends_with: 'Ends with', est_min: 'Est min', skilled: 'Skilled', helper: 'Helper', restart_step: 'Restart', max_wait: 'Max wait', manpower: 'Manpower' };
  function labelOf(table, field) {
    if (table === 'steps') { return E.LABEL[field] || field; }
    if (table === 'sections') { return SEC_LABEL[field] || field; }
    if (table === 'values_needed') { return field === 'value' ? 'Value' : field; }
    if (BA.LIST_BATCH.some(l => l.table === table)) { return BA.listLabel(table, field); }   /* build 78c: a list's field */
    return LI.LABEL[field] || field;
  }
  /* the row of the screen a field sits in: the card row, the section details row, the About row */
  function rowLabel(table, field) {
    const rows = table === 'steps' ? STEP_ROWS : (table === 'sections' ? SECTION_ROWS : null);
    if (rows) { return Object.keys(rows).find(k => rows[k].indexOf(field) >= 0) || field; }
    return labelOf(table, field);
  }
  /* the key of a row's mark: step|KEY|Target, section|9|Est min, about|Title, vn|VN-0012 */
  function rowKey(table, id, field) {
    if (table === 'steps') { return 'step|' + id + '|' + rowLabel(table, field); }
    if (table === 'sections') { return 'section|' + id + '|' + rowLabel(table, field); }
    if (table === 'values_needed') { return 'vn|' + id; }
    return 'about|' + rowLabel(table, field);
  }

  /* askFields(kind, row) → the fields a row asks: kind step (a card row), section (a section details row), about (an About row) or vn
     (the Values Needed row's Value); [] for a row that takes none */
  function askFields(kind, row) {
    const k = KINDS[kind];
    if (!k) { fail('askFields', 'unknown kind "' + kind + '"'); }
    return Object.prototype.hasOwnProperty.call(k, row) ? k[row].slice() : [];
  }

  /* approverOf(me, online) → true when me accepts and declines requests: online the approve role (sop_people); on the PC page, which
     has no roles, Samrat or Raj at the top (guess 35) */
  function approverOf(me, online) {
    if (!me) { return false; }
    if (online) { return Array.isArray(me.roles) && me.roles.indexOf('approve') >= 0; }
    const f = first(me.name);
    return f === 'samrat' || f === 'raj';
  }

  /* askOpen(tables, sopId) → { ok, line }: a request is asked on a main SOP whose current revision is not Released or Superseded */
  function askOpen(tables, sopId) {
    const sop = SEL.sopOf(tables, sopId);
    if (!empty(sop.copy_of)) { return { ok: false, line: 'A copy changes in place: a request is asked on the main SOP.' }; }
    if (empty(sop.current_rev)) { return { ok: false, line: sop.sop_id + ' has no revision yet.' }; }
    const lock = R.lockText(SEL.revisionOf(tables, sop.sop_id, sop.current_rev));
    return lock ? { ok: false, line: lock } : { ok: true, line: null };
  }

  /* build 78b2 (spec/example_rev_78b2.md part 3): nextRevOpen(tables, sopId, approver) → { ok, line, rev, next, live }: the next revision of a
     main SOP is made by Samrat or Raj when its current revision is Released (on the floor) and no live edit of it waits to be confirmed */
  function nextRevOpen(tables, sopId, approver) {
    const sop = SEL.sopOf(tables, sopId);
    if (!empty(sop.copy_of)) { return { ok: false, line: 'A copy has no new revision: send its changes with Final change.', rev: sop.current_rev || null, next: null, live: 0 }; }
    if (empty(sop.current_rev)) { return { ok: false, line: sop.sop_id + ' has no revision yet.', rev: null, next: null, live: 0 }; }
    const rv = SEL.revisionOf(tables, sop.sop_id, sop.current_rev);
    const next = R.nextRev(rv.rev);
    const live = (tables.requests || []).filter(q => q.sop_id === sop.sop_id && q.rev === rv.rev && q.status === 'Live').length;
    const out = line => ({ ok: !line, line: line || null, rev: rv.rev, next: next, live: live });
    if (rv.status === 'Superseded') { return out(rv.rev + ' is Superseded: a newer revision is the current one.'); }
    if (rv.status === 'Draft') { return out(rv.rev + ' is a Draft: it takes changes as it is.'); }
    if (rv.status !== 'Released') { return out(rv.rev + ' is ' + rv.status + ', not on the floor: it takes changes as it is.'); }
    if (!approver) { return out('Only Samrat or Raj makes the next revision of ' + sop.sop_id + '.'); }
    if (live) { return out(rv.rev + ' has ' + live + ' live edit' + (live === 1 ? '' : 's') + ' to confirm first (Requests tab).'); }
    return out(null);
  }
  /* revisionNote(requests) → the revision note of an Accept that makes the next revision (guess 145): "Accepted request 5 (Divyal): <why>";
     two Sends: "Accepted requests 5, 6 (Divyal, Raj)", in Send order, each name once */
  function revisionNote(requests) {
    const list = (requests || []).slice().sort((a, b) => Number(a.batch) - Number(b.batch));
    const batches = list.map(q => Number(q.batch)).filter((b, i, a) => a.indexOf(b) === i);
    const names = list.map(q => String(q.asked_by || '').trim()).filter((n, i, a) => n && a.indexOf(n) === i);
    if (!batches.length) { fail('revisionNote', 'no request given'); }
    if (batches.length === 1) {
      const why = list.map(q => q.why).find(w => !empty(w));
      return 'Accepted request ' + batches[0] + ' (' + names.join(', ') + ')' + (why ? ': ' + String(why).trim() : '');
    }
    return 'Accepted requests ' + batches.join(', ') + ' (' + names.join(', ') + ')';
  }

  /* the row a request names in the SOP's current revision, or null */
  function rowOf(tables, sop, table, id) {
    const rev = sop.current_rev;
    if (empty(rev)) { return null; }
    switch (table) {
      case 'steps': return SEL.stepsOf(tables, sop.sop_id, rev).find(s => s.key === id) || null;
      case 'sections': return SEL.sectionsOf(tables, sop.sop_id, rev).find(s => String(s.section) === String(id)) || null;
      case 'sops': return id === sop.sop_id ? sop : null;
      case 'sop_revisions': return id === sop.sop_id ? SEL.revisionOf(tables, sop.sop_id, rev) : null;
      case 'values_needed': return (tables.values_needed || []).find(v => v.vn_id === id && v.sop_id === sop.sop_id) || null;
      default:
        if (BA.LIST_BATCH.some(l => l.table === table)) { return BA.listRowOf(tables, sop.sop_id, rev, table, id); }   /* build 78c: a list's row */
        return fail('askRow', 'table ' + table + ' takes no request');
    }
  }
  function missing(sop, table, id) {
    if (table === 'steps') { return sop.sop_id + ' ' + sop.current_rev + ' has no step ' + id; }
    if (table === 'sections') { return sop.sop_id + ' ' + sop.current_rev + ' has no section ' + id; }
    if (table === 'values_needed') { return sop.sop_id + ' has no Values Needed row ' + id; }
    if (BA.LIST_BATCH.some(l => l.table === table)) { return sop.sop_id + ' ' + sop.current_rev + ' has no ' + BA.listPlace(table, id); }
    return id + ' is not ' + sop.sop_id;
  }
  /* where a row sits: { group, place, words, order } (Final change, the tab, the marks) */
  function placeOf(tables, sop, table, id, row) {
    if (!row) { return { group: 'Not in ' + (sop.current_rev || 'the SOP'), place: BA.LIST_BATCH.some(l => l.table === table) ? BA.listPlace(table, id) : String(id), words: 'not in ' + (sop.current_rev || 'the SOP') + ' now', order: [3, 0, 0, 0] }; }
    if (table === 'sops' || table === 'sop_revisions') { return { group: 'About', place: 'About', words: '', order: [0, 0, 0, 0] }; }
    if (table === 'sections') { return { group: 'Section ' + row.section, place: 'Section ' + row.section, words: row.name || '', order: [1, row.section, 0, 0] }; }
    if (table === 'steps') { return { group: 'Section ' + row.section, place: String(row.step_no), words: T.firstPart(row.action), order: [1, row.section, 1, row.seq] }; }
    if (BA.LIST_BATCH.some(l => l.table === table)) { return { group: 'Lists', place: BA.listPlace(table, id), words: '', order: [2, 0, 0, 0] }; }   /* build 78c */
    return { group: 'Values Needed', place: row.vn_id, words: row.step_text || '', order: [2, Number(row.no) || 0, 0, 0] };
  }
  const fieldAt = (table, field) => { const l = FIELDS_OF[table === 'sop_revisions' ? 'sops' : table] || []; const i = (table === 'sop_revisions' ? LI.SOP_TYPED.length + LI.REV_TYPED.indexOf(field) : l.indexOf(field)); return i < 0 ? 999 : i; };

  /* the typed value in the field's type, as the edit of that table takes it */
  function yesNo(v) {
    if (v === true || v === false) { return v; }
    const s = String(v === null || v === undefined ? '' : v).trim().toUpperCase();
    return s === 'Y' || s === 'YES' || s === 'TRUE' ? true : (s === 'N' || s === 'NO' || s === 'FALSE' ? false : undefined);
  }
  const clean = v => (v === null || v === undefined || String(v).trim() === '' ? null : String(v).trim());
  function coerced(table, field, v) {
    if (table === 'steps') { return E.coerce(field, v); }
    if (table === 'sections') { const o = {}; o[field] = v; return SC.coerceSection(o)[field]; }
    if (table === 'sops' && field === 'output_serial_tracked') { const y = yesNo(v); return y === undefined ? v : y; }
    return clean(v);
  }
  /* the refusals the row's asked values add (a fault the row has already is not the asker's) */
  const CTX0 = { who: 'request', now: '2026-01-01T00:00:00+05:30', next_hist_id: 1, reason: 'request' };
  const newOnly = (before, after) => after.filter(a => !before.some(b => b.field === a.field && b.message === a.message));
  function rowRefusals(tables, sop, table, row, changes, typed) {
    if (table === 'steps') {
      const next = copy(row);
      for (const f in changes) { next[f] = changes[f]; }
      E.derive(next);
      return newOnly(E.checkStep(row), E.checkStep(next));
    }
    if (table === 'sections') {
      const secs = SEL.sectionsOf(tables, sop.sop_id, sop.current_rev), steps = SEL.stepsOf(tables, sop.sop_id, sop.current_rev), ids = tables.sops.map(s => s.sop_id);
      return newOnly(SC.checkSection(row, secs, steps, ids), SC.checkSection(Object.assign(copy(row), changes), secs, steps, ids));
    }
    if (table === 'sops' || table === 'sop_revisions') {
      const r = LI.editHeader(sop, SEL.revisionOf(tables, sop.sop_id, sop.current_rev), typed, CTX0);
      return r.refusals ? r.refusals.filter(x => x.field !== 'reason' && x.message !== 'Nothing changed') : [];
    }
    return empty(changes.value) ? [{ field: 'value', message: 'Value is empty' }] : [];
  }

  /* askRow(tables, sopId, asks, ask) → { refusals } or { refusals: null, asks }: one Request of the editor. asks = the values asked on the
     SOP and not sent, [{ table, id, field, value, at }]; ask = { table, id, values: { field: typed }, at }. The row is checked with all
     its asked values, by the rules of its edit; each field that differs from the SOP's value replaces its ask, a field typed back to the
     SOP's value takes its ask out (guess 40) */
  function askRow(tables, sopId, asks, ask) {
    const sop = SEL.sopOf(tables, sopId);
    const open = askOpen(tables, sopId);
    if (!open.ok) { return refuse(open.line); }
    if (!ask || !ask.values || typeof ask.values !== 'object') { fail('askRow', 'no values asked'); }
    const table = ask.table, id = String(ask.id);
    if (!FIELDS_OF[table]) { fail('askRow', 'table ' + table + ' takes no request'); }
    for (const f in ask.values) { if (FIELDS_OF[table].indexOf(f) < 0) { fail('askRow', table + '.' + f + ' takes no request'); } }
    const row = rowOf(tables, sop, table, id);
    if (!row) { fail('askRow', missing(sop, table, id)); }
    if (table === 'steps' && row.link_mode === 'Standard') { return refuse(PR.lockedText(row)); }
    const list = Array.isArray(asks) ? asks.slice() : [];
    const sameRow = a => a.table === table && String(a.id) === id;
    const changes = {}, typed = {};
    for (const a of list) { if (sameRow(a) && !(a.field in ask.values)) { typed[a.field] = a.value; changes[a.field] = coerced(table, a.field, a.value); } }
    for (const f in ask.values) { typed[f] = ask.values[f]; changes[f] = coerced(table, f, ask.values[f]); }
    const refusals = rowRefusals(tables, sop, table, row, changes, typed);
    if (refusals.length) { return { refusals: refusals }; }
    const out = list.filter(a => !(sameRow(a) && a.field in ask.values));
    for (const f of Object.keys(ask.values)) {
      const v = txt(changes[f]);
      if (v === txt(row[f])) { continue; }
      out.push({ table: table, id: id, field: f, value: v, at: ask.at });
    }
    return { refusals: null, asks: out };
  }

  /* finalList(tables, sopId, asks) → { rows, count, sendable }: the list Final change (spec part 5.1). A row: { table, id, field, group,
     place, words, label, old (the SOP's value now), new, same (the SOP has it now: not sent, guess 46), gone (the row is not in the
     revision now) }; in order: About, then the sections in number order (a section's own rows, then its steps by Seq, each step's fields in
     the card's order), then the Values Needed rows by number (guess 47) */
  function finalList(tables, sopId, asks) {
    const sop = SEL.sopOf(tables, sopId);
    const rows = (asks || []).map(function (a) {
      const id = String(a.id), r = FIELDS_OF[a.table] ? rowOf(tables, sop, a.table, id) : null;
      const p = placeOf(tables, sop, a.table, id, r);
      const old = r ? txt(r[a.field]) : null, nw = a.value === undefined ? null : a.value;
      return { table: a.table, id: id, field: a.field, group: p.group, place: p.place, words: p.words, label: labelOf(a.table, a.field), old: old, new: nw,
        same: !!r && old === nw, gone: !r, o: p.order.concat([fieldAt(a.table, a.field)]) };
    });
    rows.sort(function (a, b) { for (let i = 0; i < a.o.length; i++) { if (a.o[i] !== b.o[i]) { return a.o[i] - b.o[i]; } } return 0; });
    for (const r of rows) { delete r.o; }
    return { rows: rows, count: rows.length, sendable: rows.filter(r => !r.same && !r.gone).length };
  }

  /* reasonOf(q) → the History reason of a request: "Request 3 by Divyal: <why>" (q = a request row, or an Accept's group) */
  function reasonOf(q) {
    const who = q.asked_by !== undefined ? q.asked_by : q.asker;
    return 'Request ' + q.batch + ' by ' + who + (empty(q.why) ? '' : ': ' + String(q.why).trim());
  }

  /* requestRows(tables, sopId, asks, ids, ctx) → { refusals } or { refusals: null, requests, history }: the ticked asks of Final change as
     request rows of one Send (ids = { req_id: the first number, batch: the Send's number }), Open, asked by ctx.who at ctx.now, the old
     value at Send; ctx.why = the Send's one line (empty in draft mode); a History row "added" each */
  function requestRows(tables, sopId, asks, ids, ctx) {
    E.checkCtx(ctx, 'requestRows');
    if (!ids || !isInt(ids.req_id) || !isInt(ids.batch)) { fail('requestRows', 'ids.req_id and ids.batch are needed'); }
    const sop = SEL.sopOf(tables, sopId);
    const open = askOpen(tables, sopId);
    if (!open.ok) { return refuse(open.line); }
    if (!Array.isArray(asks) || !asks.length) { return refuse('Tick a change to send.'); }
    const fl = finalList(tables, sopId, asks);
    const bad = fl.rows.filter(r => r.same || r.gone);
    if (bad.length) {
      return { refusals: bad.map(r => ({ field: 'form', message: r.gone ? r.place + ' ' + r.label + ': not in ' + sop.current_rev + ' now. Take it out of the list.'
        : r.place + ' ' + r.label + ': the SOP has ' + show(r.old) + ' now. Take it out of the list.' })) };
    }
    const why = empty(ctx.why) ? null : String(ctx.why).trim();
    const reason = reasonOf({ batch: ids.batch, asked_by: ctx.who, why: why });
    let id = ids.req_id, h = ctx.next_hist_id;
    const requests = [], history = [];
    for (const r of fl.rows) {
      requests.push({ req_id: id, batch: ids.batch, sop_id: sop.sop_id, rev: sop.current_rev, kind: 'Field', target_table: r.table, target_id: r.id, field: r.field,
        old_value: r.old, new_value: r.new, why: why, status: 'Open', asked_by: ctx.who, asked_at: ctx.now, decided_by: null, decided_at: null, decline_reason: null });
      history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: sop.sop_id, rev: sop.current_rev, table: 'requests', row_id: String(id), field: 'row', old_value: null,
        new_value: 'added: request ' + id + ': ' + r.place + ' ' + r.label + ' ' + show(cut(r.old)) + ' → ' + show(cut(r.new)), reason: reason });
      id++;
    }
    return { refusals: null, requests: requests, history: history };
  }

  /* "9 Dec 14:02" */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenOf(at) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(at || ''));
    return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[4] + ':' + m[5] : String(at || '');
  }
  const ms = at => { const t = Date.parse(String(at || '')); return isFinite(t) ? t : null; };
  const WEEK = 7 * 24 * 3600 * 1000;
  /* decided in the 7 days before now (guess 27); no time given: every one */
  const recent = (at, now) => { if (empty(now)) { return true; } const a = ms(at), n = ms(now); return a !== null && n !== null && a >= n - WEEK; };
  const bySend = q => [q.batch, q.req_id];

  /* requestsView(tables, sopId, canAccept, now) → { waiting, live, declined, accepted, can_accept, waiting_count, live_count }: the Requests
     tab of the SOP's current revision (spec part 6). waiting: by Send, the newest first: { batch, by, at, when, why, rows: [{ req_id, place,
     words, label, old, new, stale, now_value }] }; live (build 77b, spec/example_live_77b.md part 7): the live edits waiting, the same way,
     stale when the value live now is not the edit's; declined: the last 7 days (guess 27); accepted: the newest first */
  /* build 82: me = { name, roles } (optional): the live group holds the Waiting ones too; each live Send says status, own (made by me:
     another of the four decides it) and page (Waiting, or a step added or removed: decided on the Live edits page); can_decide_live (the
     roles edit or approve, or an approver) */
  function requestsView(tables, sopId, canAccept, now, me) {
    const sop = SEL.sopOf(tables, sopId);
    const mine = (tables.requests || []).filter(q => q.sop_id === sop.sop_id && !empty(sop.current_rev) && q.rev === sop.current_rev);
    const view = function (q, live) {
      if (q.kind !== 'Field') {   /* build 78: a step or section added, retired, clubbed, split or moved by a copy's batch */
        const w = BA.requestWords(tables, sop.sop_id, q);
        return { req_id: q.req_id, batch: q.batch, place: w.place, words: '', label: w.label, old: w.old, new: w.new, stale: w.stale, now_value: null, kind: q.kind };
      }
      const isList = BA.isListRequest(q);
      const r = FIELDS_OF[q.target_table] || isList ? rowOf(tables, sop, q.target_table, String(q.target_id)) : null;
      const p = placeOf(tables, sop, q.target_table, String(q.target_id), r);
      const nowV = r ? (isList ? BA.listText(q.target_table, q.field, r[q.field]) : txt(r[q.field])) : null, old = q.old_value === undefined ? null : q.old_value, nw = q.new_value === undefined ? null : q.new_value;
      return { req_id: q.req_id, batch: q.batch, place: p.place, words: p.words, label: labelOf(q.target_table, q.field), old: old,
        new: nw, stale: !r || nowV !== (live ? nw : old), now_value: nowV };
    };
    const bySend = function (status, live) {
      const rows = mine.filter(q => (Array.isArray(status) ? status.indexOf(q.status) >= 0 : q.status === status)).sort((a, b) => a.req_id - b.req_id);
      const sends = [];
      for (const q of rows) {
        let s = sends.find(x => x.batch === q.batch);
        if (!s) {
          s = { batch: q.batch, by: q.asked_by, at: q.asked_at, when: whenOf(q.asked_at), why: empty(q.why) ? null : q.why, rows: [], reqs: [] };
          if (live) { s.status = q.status; s.own = !!me && first(me.name) === first(q.asked_by); s.page = false; }
          sends.push(s);
        }
        if (live && (q.status === 'Waiting' || q.kind !== 'Field')) { s.page = true; s.status = q.status; }
        const v = view(q, live);
        delete v.batch;
        s.rows.push(v);
        s.reqs.push(q);
      }
      /* build 78 (spec/example_batch_78.md part 3): the rows that tick together */
      for (const s of sends) { s.groups = BA.requestGroups(s.reqs).map(g => g.req_ids); delete s.reqs; }
      sends.sort((a, b) => (String(b.at).localeCompare(String(a.at))) || (b.batch - a.batch));
      return { sends: sends, count: rows.length };
    };
    const open = bySend('Open', false), live = bySend(['Live', 'Waiting'], true);
    const decided = (status, extra) => mine.filter(q => q.status === status && extra(q)).sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)) || (b.req_id - a.req_id))
      .map(q => Object.assign(view(q, false), { by: q.decided_by, when: whenOf(q.decided_at) }, status === 'Declined' ? { reason: q.decline_reason } : {}));
    const strip = list => list.map(x => { delete x.stale; delete x.now_value; return x; });
    /* build 78b2 (spec/example_rev_78b2.md part 3): on a Released main SOP, Accept makes the next revision first */
    const rv = empty(sop.copy_of) && !empty(sop.current_rev) ? SEL.revisionOf(tables, sop.sop_id, sop.current_rev) : null;
    const nextRev = rv && rv.status === 'Released' ? R.nextRev(rv.rev) : null;
    const floorLine = nextRev ? rv.rev + ' is on the floor. Accept makes ' + nextRev + ', a new Draft, with the rows you accept; ' + rv.rev + ' stays on the floor until ' + nextRev + ' is released.' : null;
    return { waiting: open.sends, live: live.sends, declined: strip(decided('Declined', q => recent(q.decided_at, now))), accepted: strip(decided('Accepted', () => true)),
      can_accept: !!canAccept, waiting_count: open.count, live_count: live.count, floor_line: floorLine, next_rev: nextRev,
      can_decide_live: !!canAccept || (!!me && Array.isArray(me.roles) && me.roles.indexOf('edit') >= 0) };
  }

  /* acceptPlan(tables, reqIds, approver) → { refusals } or { refusals: null, groups }: the ticked requests checked (an approver; Open; the
     current revision, not Released; the old value still the SOP's, guess 30) and grouped by Send and row, in Send order: { batch, sop_id,
     rev, table, id, changes: { field: value }, req_ids, asker, asked_at, why, place } */
  function acceptPlan(tables, reqIds, approver) {
    if (!approver) { return refuse('Only Samrat or Raj accepts a request.'); }
    const ids = Array.isArray(reqIds) ? reqIds : [];
    if (!ids.length) { return refuse('Tick a request first.'); }
    const reqs = ids.map(function (i) {
      const q = (tables.requests || []).find(x => Number(x.req_id) === Number(i));
      if (!q) { fail('acceptPlan', 'no request ' + i); }
      return q;
    });
    for (const q of reqs) { if (q.status !== 'Open') { return refuse('Request ' + q.req_id + ' is ' + q.status + ' already.'); } }
    for (const q of reqs) {
      const open = askOpen(tables, q.sop_id);
      if (!open.ok) { return refuse(open.line); }
      const sop = SEL.sopOf(tables, q.sop_id);
      if (sop.current_rev !== q.rev) { return refuse('Request ' + q.req_id + ' is for ' + q.rev + '; ' + sop.sop_id + ' is on ' + sop.current_rev + ' now: decline it.'); }
    }
    /* build 78 (spec/example_batch_78.md part 4): a group ticks whole */
    const placeOfReq = function (q) {
      if (q.kind !== 'Field') { return BA.requestWords(tables, q.sop_id, q).place; }
      const sop = SEL.sopOf(tables, q.sop_id);
      return placeOf(tables, sop, q.target_table, String(q.target_id), rowOf(tables, sop, q.target_table, String(q.target_id))).place;
    };
    const tickedIds = reqs.map(q => Number(q.req_id));
    const batches = reqs.map(q => q.batch).filter((b, i, a) => a.indexOf(b) === i);
    const openOf = (tables.requests || []).filter(x => x.status === 'Open' && batches.indexOf(x.batch) >= 0 && reqs.some(q => q.sop_id === x.sop_id && q.rev === x.rev));
    const groupsOf = BA.requestGroups(openOf);
    for (const q of reqs) {
      const g = groupsOf.find(x => x.req_ids.indexOf(Number(q.req_id)) >= 0);
      if (g && g.req_ids.some(id => tickedIds.indexOf(id) < 0)) {
        const head = openOf.find(x => Number(x.req_id) === (g.req_ids.find(id => tickedIds.indexOf(id) < 0)));   /* 78c2: a row not ticked, never the row itself */
        return refuse(placeOfReq(q) + ' goes with ' + placeOfReq(head) + ': tick the whole group.');
      }
    }
    const lines = [];
    for (const q of reqs) {
      if (q.kind !== 'Field') { continue; }   /* build 78: applyStructure checks a step's place */
      const sop = SEL.sopOf(tables, q.sop_id), r = rowOf(tables, sop, q.target_table, String(q.target_id));
      const p = placeOf(tables, sop, q.target_table, String(q.target_id), r), label = labelOf(q.target_table, q.field);
      if (!r) { lines.push(p.place + ' ' + label + ' is not in ' + q.rev + ' now: decline it.'); continue; }
      const nowV = BA.isListRequest(q) ? BA.listText(q.target_table, q.field, r[q.field]) : txt(r[q.field]), old = q.old_value === undefined ? null : q.old_value;
      if (nowV !== old) { lines.push(p.place + ' ' + label + ' changed since it was asked (now ' + show(nowV) + '): decline it or ask again.'); }
    }
    if (lines.length) { return { refusals: lines.map(m => ({ field: 'form', message: m })) }; }
    /* build 78c (spec/example_lists_78c.md part 5): the lists' requests apart (engine/batch.js applyLists, after the fields) */
    const lists = reqs.filter(q => BA.isListRequest(q)).sort((a, b) => a.req_id - b.req_id);
    const sorted = reqs.filter(q => q.kind === 'Field' && !BA.isListRequest(q)).sort((a, b) => (a.batch - b.batch) || (a.req_id - b.req_id));
    /* build 94, the job 78c3: the notes' requests apart (engine/batch.js applyNotes, after the lists) */
    const notes = reqs.filter(q => BA.NOTE_KINDS.indexOf(q.kind) >= 0).sort((a, b) => a.req_id - b.req_id);
    const structure = reqs.filter(q => q.kind !== 'Field' && !BA.isListRequest(q) && BA.NOTE_KINDS.indexOf(q.kind) < 0).sort((a, b) => a.req_id - b.req_id);
    const groups = [], by = {};
    for (const q of sorted) {
      const k = q.batch + '|' + q.target_table + '|' + q.target_id;
      if (!by[k]) {
        const sop = SEL.sopOf(tables, q.sop_id), r = rowOf(tables, sop, q.target_table, String(q.target_id));
        by[k] = { batch: q.batch, sop_id: q.sop_id, rev: q.rev, table: q.target_table, id: String(q.target_id), changes: {}, req_ids: [], asker: q.asked_by, asked_at: q.asked_at,
          why: empty(q.why) ? null : q.why, place: placeOf(tables, sop, q.target_table, String(q.target_id), r).place };
        groups.push(by[k]);
      }
      by[k].changes[q.field] = q.new_value === undefined ? null : q.new_value;
      by[k].req_ids.push(q.req_id);
    }
    return { refusals: null, groups: groups, structure: structure, structure_ids: structure.map(q => q.req_id), lists: lists, list_ids: lists.map(q => q.req_id), notes: notes };
  }

  /* decideRows(tables, reqIds, decision, ctx, approver) → { refusals } or { refusals: null, requests, history }: decision = { status:
     Accepted } or { status: Declined, reason }; the rows decided by ctx.who at ctx.now; a History row "status" each, the reason of an Accept
     the request's (reasonOf), of a Decline "Declined: <why>" */
  function decideRows(tables, reqIds, decision, ctx, approver) {
    E.checkCtx(ctx, 'decideRows');
    const status = decision ? decision.status : undefined;
    if (status !== 'Accepted' && status !== 'Declined') { fail('decideRows', status + ' is not a decision (Accepted or Declined)'); }
    if (!approver) { return refuse('Only Samrat or Raj ' + (status === 'Accepted' ? 'accepts' : 'declines') + ' a request.'); }
    const why = status === 'Declined' ? clean(decision.reason) : null;
    if (status === 'Declined' && why === null) { return { refusals: [{ field: 'reason', message: 'Decline needs one line why.' }] }; }
    const ids = Array.isArray(reqIds) ? reqIds : [];
    if (!ids.length) { return refuse('Tick a request first.'); }
    const reqs = ids.map(function (i) {
      const q = (tables.requests || []).find(x => Number(x.req_id) === Number(i));
      if (!q) { fail('decideRows', 'no request ' + i); }
      return q;
    });
    for (const q of reqs) { if (q.status !== 'Open') { return refuse('Request ' + q.req_id + ' is ' + q.status + ' already.'); } }
    let h = ctx.next_hist_id;
    const requests = [], history = [];
    for (const q of reqs.slice().sort((a, b) => (a.batch - b.batch) || (a.req_id - b.req_id))) {
      requests.push(Object.assign({}, q, { status: status, decided_by: ctx.who, decided_at: ctx.now, decline_reason: why }));
      history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: q.sop_id, rev: q.rev, table: 'requests', row_id: String(q.req_id), field: 'status', old_value: 'Open',
        new_value: status, reason: status === 'Accepted' ? reasonOf(q) : 'Declined: ' + why });
    }
    return { refusals: null, requests: requests, history: history };
  }

  /* askMarks(tables, sopId, asks) → { steps: { KEY: [lines] }, rows: { rowKey: [lines] } }: the orange marks (guess 41): each value asked
     and not sent, then each request waiting on the current revision, "Max 1295 → 1300 (not sent)", "… (waiting, request 2)" */
  function askMarks(tables, sopId, asks) {
    const sop = SEL.sopOf(tables, sopId);
    const out = { steps: {}, rows: {} };
    if (empty(sop.current_rev)) { return out; }
    const add = function (table, id, field, old, nw, tail) {
      const line = labelOf(table, field) + ' ' + show(cut(old)) + ' → ' + show(cut(nw)) + ' (' + tail + ')';
      const k = rowKey(table, id, field);
      (out.rows[k] = out.rows[k] || []).push(line);
      if (table === 'steps') { (out.steps[id] = out.steps[id] || []).push(line); }
    };
    for (const a of asks || []) {
      const r = FIELDS_OF[a.table] ? rowOf(tables, sop, a.table, String(a.id)) : null;
      if (r) { add(a.table, String(a.id), a.field, txt(r[a.field]), a.value === undefined ? null : a.value, 'not sent'); }
    }
    const waiting = (tables.requests || []).filter(q => q.sop_id === sop.sop_id && q.rev === sop.current_rev && q.status === 'Open').sort((a, b) => a.req_id - b.req_id);
    for (const q of waiting) { add(q.target_table, String(q.target_id), q.field, q.old_value, q.new_value, 'waiting, request ' + q.batch); }
    return out;
  }

  /* requestCounts(tables, sopId) → { waiting }: the requests waiting on the SOP's current revision (the SOP line's door, the card) */
  function requestCounts(tables, sopId) {
    const sop = SEL.sopOf(tables, sopId);
    return { waiting: (tables.requests || []).filter(q => q.sop_id === sop.sop_id && !empty(sop.current_rev) && q.rev === sop.current_rev && q.status === 'Open').length };
  }

  /* todayRequests(tables, me, now) → the Today counts of the requests, per main SOP: To accept (the approve role, online: the PC page has
     no roles, guess 43), Sent, waiting (asked by me, Open) and Declined (asked by me, declined in the 7 days before now; none without now) */
  function todayRequests(tables, me, now) {
    const who = first(me && me.name), roles = (me && Array.isArray(me.roles)) ? me.roles : [];
    if (!who || !tables || !Array.isArray(tables.sops)) { return []; }
    const reqs = tables.requests || [], out = [];
    const mains = tables.sops.filter(s => empty(s.copy_of) && !empty(s.current_rev) && s.status !== 'Retired');
    const per = test => mains.map(s => ({ sop_id: s.sop_id, title: s.title, count: reqs.filter(q => q.sop_id === s.sop_id && q.rev === s.current_rev && test(q)).length,
      tab: 'requests', section: null, key: null })).filter(l => l.count);
    const add = (kind, label, lines) => { const n = lines.reduce((a, l) => a + l.count, 0); if (n) { out.push({ kind: kind, label: label, count: n, lines: lines }); } };
    if (roles.indexOf('approve') >= 0) { add('accept', 'To accept', per(q => q.status === 'Open')); }
    add('sent', 'Sent, waiting', per(q => q.status === 'Open' && first(q.asked_by) === who));
    if (!empty(now)) { add('declined', 'Declined', per(q => q.status === 'Declined' && first(q.asked_by) === who && recent(q.decided_at, now))); }
    return out;
  }

  return { askFields, approverOf, askOpen, nextRevOpen, revisionNote, askRow, finalList, reasonOf, requestRows, requestsView, acceptPlan, decideRows, askMarks, requestCounts, todayRequests,
    FIELDS_OF, STEP_ROWS, SECTION_ROWS, ABOUT_ROWS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_REQUESTS;
