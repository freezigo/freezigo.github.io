/* SOP Builder logic pieces for the live edits on a released revision (build 77b, spec/example_live_77b.md): which rows of a locked step
   or section take one (liveFields, liveRowsOf), where one is made (liveOpen, liveLockText), the tag rule (tagReplaced), a live edit
   written with its request rows (liveRow), Accept and Decline (liveDecide), the marks (liveMarks, liveFieldsNow) and the counts
   (liveCounts, todayLive). A live edit is a request of build 77 (engine/requests.js) with the status Live, written before it is
   accepted. Pure: the time, the names and the ids come in. Classic script (global ENGINE_LIVE); module in Node. Answer key:
   tests/golden52.js. */
const ENGINE_LIVE = (function () {
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const SC = (typeof ENGINE_SECTIONS !== 'undefined') ? ENGINE_SECTIONS : require('./sections.js');
  const PR = (typeof ENGINE_PROCESS !== 'undefined') ? ENGINE_PROCESS : require('./process.js');
  const RQ = (typeof ENGINE_REQUESTS !== 'undefined') ? ENGINE_REQUESTS : require('./requests.js');
  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }
  const empty = T.empty;
  const txt = E.asText;
  const copy = v => JSON.parse(JSON.stringify(v));
  const isInt = v => typeof v === 'number' && Math.floor(v) === v;
  const refuse = (message, field) => ({ refusals: [{ field: field || 'form', message: message }] });
  const first = v => (empty(v) ? '' : String(v).trim().split(/\s+/)[0].toLowerCase());
  const show = v => (v === null || v === undefined ? '(empty)' : String(v));
  const cut = v => (v === null || v === undefined ? v : (String(v).length > 60 ? String(v).slice(0, 50).replace(/\s+$/, '') + '…' : String(v)));
  const TAG = /\[VALUE NEEDED[^\]]*\]/g;
  const hasTag = v => !empty(v) && /\[VALUE NEEDED/.test(String(v));
  const LIMITS = ['min', 'max', 'limit_status'];
  const TAG_ROWS = { 'Action': 'action', 'Check': 'check', 'If fail': 'if_fail' };
  const SEC_ROWS = { 'Est min': ['est_min'], 'Skilled': ['skilled'], 'Helper': ['helper'] };
  /* the fields of each table a live edit may change (spec part 2, guess 52) */
  const FIELDS_OF = { steps: LIMITS.concat(['action', 'check', 'if_fail', 'action_gu', 'check_gu']), sections: ['est_min', 'skilled', 'helper'], values_needed: ['value'] };
  const STEP_ORDER = Object.keys(RQ.STEP_ROWS);

  /* liveFields(kind, row, item) → the fields a row of a locked step (item = the step), section (item = the section) or vn takes live; [] when none */
  function liveFields(kind, row, item) {
    if (kind === 'step') {
      const s = item || {};
      if (row === 'Target') { return s.step_type === 'Reading' || s.step_type === 'Hold' ? LIMITS.slice() : []; }
      if (TAG_ROWS[row]) { return hasTag(s[TAG_ROWS[row]]) ? [TAG_ROWS[row]] : []; }
      if (row === 'Gujarati check') { return ['check_gu']; }   /* build 80c2: as the Gujarati line */
      if (row === 'Hindi line') { return ['action_hi']; }   /* 84c: as the Gujarati line (the step of 84b lets a live edit change it) */
      return row === 'Gujarati line' ? ['action_gu'] : [];
    }
    if (kind === 'section') { return SEC_ROWS[row] ? SEC_ROWS[row].slice() : []; }
    if (kind === 'vn') { return row === 'Value' ? ['value'] : []; }
    return fail('liveFields', 'unknown kind "' + kind + '"');
  }
  /* liveRowsOf(kind, item) → the rows (labels) of a step or a section that take a live edit, in the card's order */
  function liveRowsOf(kind, item) {
    if (kind === 'step') { return STEP_ORDER.filter(r => liveFields('step', r, item).length > 0); }
    if (kind === 'section') { return Object.keys(SEC_ROWS); }
    return fail('liveRowsOf', 'unknown kind "' + kind + '"');
  }

  /* liveOpen(tables, sopId) → { ok, line }: a live edit is made on a main SOP whose current revision is on the floor (Released) */
  function liveOpen(tables, sopId) {
    const sop = SEL.sopOf(tables, sopId);
    if (!empty(sop.copy_of)) { return { ok: false, line: 'A copy changes in place: a live edit is made on the main SOP.' }; }
    if (empty(sop.current_rev)) { return { ok: false, line: sop.sop_id + ' has no revision yet.' }; }
    const rev = SEL.revisionOf(tables, sop.sop_id, sop.current_rev);
    if (rev.status !== 'Released') { return { ok: false, line: rev.rev + ' is ' + rev.status + ', not on the floor: a live edit changes the revision on the floor.' }; }
    return { ok: true, line: null };
  }
  /* liveLockText(revision) → the lock line of a revision on the floor (spec part 3, guess 54), or null */
  function liveLockText(revision) {
    if (!revision) { fail('liveLockText', 'no revision'); }
    if (revision.status !== 'Released') { return null; }
    return revision.rev + ' is on the floor. These changes go live at once; another of the four accepts them.';
  }

  /* tagReplaced(oldText, newText) → true when newText is oldText with each [VALUE NEEDED …] tag replaced by words (not empty, no tag) and
     the rest unchanged (spec part 5) */
  function tagReplaced(oldText, newText) {
    const o = String(oldText === null || oldText === undefined ? '' : oldText), n = String(newText === null || newText === undefined ? '' : newText);
    const parts = o.split(TAG);
    if (parts.length < 2 || hasTag(n)) { return false; }
    let pos = 0;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (i === 0) { if (n.indexOf(p) !== 0) { return false; } pos = p.length; continue; }
      if (i === parts.length - 1) {
        if (p.length && n.slice(n.length - p.length) !== p) { return false; }
        return n.length - p.length - pos >= 1;   /* at least one letter where the tag was */
      }
      const at = n.indexOf(p, pos + 1);
      if (at < 0) { return false; }
      pos = at + p.length;
    }
    return false;
  }

  /* the row a live edit names in the SOP's current revision, or null */
  function rowOf(tables, sop, table, id) {
    const rev = sop.current_rev;
    switch (table) {
      case 'steps': return SEL.stepsOf(tables, sop.sop_id, rev).find(s => s.key === id) || null;
      case 'sections': return SEL.sectionsOf(tables, sop.sop_id, rev).find(s => String(s.section) === String(id)) || null;
      case 'values_needed': return (tables.values_needed || []).find(v => v.vn_id === id && v.sop_id === sop.sop_id) || null;
      default: return fail('liveRow', 'table ' + table + ' takes no live edit');
    }
  }
  function placeOf(table, row) {
    if (table === 'steps') { return { place: String(row.step_no), words: T.firstPart(row.action) }; }
    if (table === 'sections') { return { place: 'Section ' + row.section, words: row.name || '' }; }
    return { place: row.vn_id, words: row.step_text || '' };
  }
  function labelOf(table, field) {
    if (table === 'steps') { return E.LABEL[field] || field; }
    if (table === 'sections') { return { est_min: 'Est min', skilled: 'Skilled', helper: 'Helper' }[field] || field; }
    return field === 'value' ? 'Value' : field;
  }
  function rowKey(table, id, field) {
    if (table === 'steps') { return 'step|' + id + '|' + (LIMITS.indexOf(field) >= 0 ? 'Target' : labelOf('steps', field)); }
    if (table === 'sections') { return 'section|' + id + '|' + labelOf('sections', field); }
    return 'vn|' + id;
  }
  const reasonOf = (batch, who) => 'Live edit ' + batch + ' by ' + who;
  /* the edit of the row, by its own rules; ctx2 carries the reason */
  function editRow(tables, sop, table, row, values, ctx2) {
    if (table === 'steps') {
      const sopSteps = SEL.stepsOf(tables, sop.sop_id, sop.current_rev);
      const r = E.editStep(row, values, ctx2, sopSteps);
      return r.refusals ? r : { row: r.step, history: r.history };
    }
    if (table === 'sections') {
      const secs = SEL.sectionsOf(tables, sop.sop_id, sop.current_rev);
      const r = SC.editSection(row, values, ctx2, secs, SEL.stepsOf(tables, sop.sop_id, sop.current_rev), tables.sops.map(s => s.sop_id));
      if (r.refusals) { return { refusals: r.refusals.map(x => Object.assign({}, x, { message: String(x.message).replace(/\.$/, '') === 'Nothing changed' ? 'Nothing changed' : x.message })) }; }
      return { row: r.section, history: r.history };
    }
    const r = E.giveValue(row, { value: values.value, date_given: String(ctx2.now).slice(0, 10), sign: ctx2.who }, ctx2);
    return r.refusals ? r : { row: r.vn, history: r.history };
  }

  /* liveRow(tables, sopId, edit, ids, ctx, approver) → { refusals } or { refusals: null, table, row, requests, history }: one live edit
     (spec part 4). edit = { table, id, values: { field: typed } }; ids = { req_id: the first number, batch: the Send's number }; ctx = { who,
     now, next_hist_id }. The row is changed by its own edit (the revision stays Released); a request row per changed field, Live, or
     Accepted at once by an approver (guess 57); History: the row's rows, then "added: live edit n" each, then "status Live → Accepted" */
  function liveRow(tables, sopId, edit, ids, ctx, approver) {
    E.checkCtx(ctx, 'liveRow');
    if (!ids || !isInt(ids.req_id) || !isInt(ids.batch)) { fail('liveRow', 'ids.req_id and ids.batch are needed'); }
    if (!edit || !edit.values || typeof edit.values !== 'object') { fail('liveRow', 'no values typed'); }
    const sop = SEL.sopOf(tables, sopId);
    const open = liveOpen(tables, sopId);
    if (!open.ok) { return refuse(open.line); }
    const table = edit.table, id = String(edit.id);
    if (!FIELDS_OF[table]) { fail('liveRow', 'table ' + table + ' takes no live edit'); }
    for (const f in edit.values) { if (FIELDS_OF[table].indexOf(f) < 0) { fail('liveRow', table + '.' + f + ' takes no live edit'); } }
    const row = rowOf(tables, sop, table, id);
    if (!row) { fail('liveRow', table === 'steps' ? sop.sop_id + ' ' + sop.current_rev + ' has no step ' + id : (table === 'sections' ? sop.sop_id + ' ' + sop.current_rev + ' has no section ' + id : sop.sop_id + ' has no Values Needed row ' + id)); }
    if (table === 'steps') {
      if (row.link_mode === 'Standard') { return refuse(PR.lockedText(row)); }
      if (LIMITS.some(f => f in edit.values) && row.step_type !== 'Reading' && row.step_type !== 'Hold') { return refuse('Step ' + row.step_no + ' is an ' + row.step_type + ' step: it has no limits.'); }
      for (const f of ['action', 'check', 'if_fail']) {
        if (!(f in edit.values)) { continue; }
        if (!hasTag(row[f])) { return refuse(E.LABEL[f] + ' of ' + row.step_no + ' has no [VALUE NEEDED] tag: it changes in a new revision.', f); }
        const typed = E.coerce(f, edit.values[f]);
        if (txt(typed) !== txt(row[f]) && !tagReplaced(row[f], typed)) { return refuse('Only the [VALUE NEEDED] tag changes here: type the value in its place.', f); }
      }
    }
    const reason = reasonOf(ids.batch, ctx.who);
    const ctx2 = { who: ctx.who, now: ctx.now, next_hist_id: ctx.next_hist_id, reason: reason };
    const r = editRow(tables, sop, table, row, edit.values, ctx2);
    if (r.refusals) { return { refusals: r.refusals }; }
    const changed = r.history.filter(x => FIELDS_OF[table].indexOf(x.field) >= 0);
    if (!changed.length) { return refuse('Nothing changed'); }
    const p = placeOf(table, row);
    let reqId = ids.req_id, h = r.history.length ? r.history[r.history.length - 1].hist_id + 1 : ctx.next_hist_id;
    const requests = [], history = r.history.slice();
    for (const x of changed) {
      const q = { req_id: reqId, batch: ids.batch, sop_id: sop.sop_id, rev: sop.current_rev, kind: 'Field', target_table: table, target_id: id, field: x.field,
        old_value: x.old_value, new_value: x.new_value, why: null, status: 'Live', asked_by: ctx.who, asked_at: ctx.now,
        decided_by: null, decided_at: null, decline_reason: null };   /* build 82: Live for an approver too (Vishal 01:13 IST: another approves) */
      requests.push(q);
      history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: sop.sop_id, rev: sop.current_rev, table: 'requests', row_id: String(reqId), field: 'row', old_value: null,
        new_value: 'added: live edit ' + reqId + ': ' + p.place + ' ' + labelOf(table, x.field) + ' ' + show(cut(x.old_value)) + ' → ' + show(cut(x.new_value)), reason: reason });
      reqId++;
    }
    return { refusals: null, table: table, row: r.row, requests: requests, history: history };
  }

  /* the value of a History text back in the field's type */
  function typed(table, field, text) {
    if (text === null || text === undefined) { return null; }
    if (table === 'steps') { return E.coerce(field, String(text)); }
    if (table === 'sections') { const o = {}; o[field] = String(text); return SC.coerceSection(o)[field]; }
    return String(text);
  }
  /* liveDecide(tables, reqIds, decision, ctx, approver) → { refusals } or { refusals: null, requests, rows: [{ table, row }], history }: the
     ticked live edits Accepted (nothing else written) or Declined with the reason, the row back to each request's old value by the
     decliner (spec part 7, guess 58: a live edit whose field changed again since is declined newest first) */
  /* build 82: rights = { edit, approve } (true, as before 82: an approver); another of the four decides, never the one who made it; a
     Waiting one, a step added or removed live: on the Live edits page (its Decline puts a step back) */
  const OWN = 'A live edit is accepted or declined by another of the four (Divyal, Samrat, Raj, Vishal), never by the one who made it.';
  const PAGE = 'Accept or Decline this live edit on the Live edits page (/sop/live/).';
  function liveDecide(tables, reqIds, decision, ctx, rights) {
    E.checkCtx(ctx, 'liveDecide');
    const status = decision ? decision.status : undefined;
    if (status !== 'Accepted' && status !== 'Declined') { fail('liveDecide', status + ' is not a decision (Accepted or Declined)'); }
    const can = rights === true ? { edit: true, approve: true } : (rights || {});
    if (!can.edit && !can.approve) { return refuse('Only Divyal, Samrat, Raj or Vishal ' + (status === 'Accepted' ? 'accepts' : 'declines') + ' a live edit.'); }
    const why = status === 'Declined' ? (empty(decision.reason) ? null : String(decision.reason).trim()) : null;
    if (status === 'Declined' && why === null) { return refuse('Decline needs one line why.', 'reason'); }
    const ids = Array.isArray(reqIds) ? reqIds : [];
    if (!ids.length) { return refuse('Tick a live edit first.'); }
    const reqs = ids.map(function (i) {
      const q = (tables.requests || []).find(x => Number(x.req_id) === Number(i));
      if (!q) { fail('liveDecide', 'no request ' + i); }
      return q;
    });
    for (const q of reqs) {
      if (q.status === 'Waiting' || (q.status === 'Live' && q.kind !== 'Field')) { return refuse(PAGE); }
      if (q.status === 'Live' && first(q.asked_by) === first(ctx.who)) { return refuse(OWN); }
      if (q.status === 'Open') { return refuse('Request ' + q.req_id + ' is Open, not Live: it is accepted on the Requests tab.'); }
      if (q.status !== 'Live') { return refuse('Request ' + q.req_id + ' is ' + q.status + ' already.'); }
    }
    for (const q of reqs) {
      const open = liveOpen(tables, q.sop_id);
      if (!open.ok) { return refuse(open.line); }
      const sop = SEL.sopOf(tables, q.sop_id);
      if (sop.current_rev !== q.rev) { return refuse('Live edit ' + q.req_id + ' is for ' + q.rev + '; ' + sop.sop_id + ' is on ' + sop.current_rev + ' now.'); }
    }
    const sorted = reqs.slice().sort((a, b) => (a.batch - b.batch) || (a.req_id - b.req_id));
    let h = ctx.next_hist_id;
    const rows = [], history = [], out = [];
    if (status === 'Declined') {
      /* a Decline: the rows back, grouped by row */
      const groups = [], by = {};
      for (const q of sorted) {
        const sop = SEL.sopOf(tables, q.sop_id), r = rowOf(tables, sop, q.target_table, String(q.target_id));
        if (!r) { return refuse(placeOfId(q) + ' ' + labelOf(q.target_table, q.field) + ' is not in ' + q.rev + ' now.'); }
        const nowV = txt(r[q.field]);
        if (nowV !== (q.new_value === undefined ? null : q.new_value)) {
          return refuse(placeOf(q.target_table, r).place + ' ' + labelOf(q.target_table, q.field) + ' changed since the live edit (now ' + show(nowV) + '): decline the newer live edit first.');
        }
        const k = q.sop_id + '|' + q.target_table + '|' + q.target_id;
        if (!by[k]) { by[k] = { sop: sop, table: q.target_table, row: r, changes: {}, batch: q.batch, asker: q.asked_by }; groups.push(by[k]); }
        by[k].changes[q.field] = q.old_value === undefined ? null : q.old_value;
      }
      for (const g of groups) {
        const reason = 'Declined live edit ' + g.batch + ': ' + why;
        const ctx2 = { who: ctx.who, now: ctx.now, next_hist_id: h, reason: reason };
        let r;
        if (g.table === 'values_needed') {
          /* the value, the day and the name back: the live edit's own History rows hold what they were (an open row: all three empty) */
          const mine = (tables.history || []).filter(x => x.table === 'values_needed' && x.row_id === g.row.vn_id && x.reason === reasonOf(g.batch, g.asker));
          const back = Object.assign({}, g.row, { value: g.changes.value });
          for (const f of ['date_given', 'sign']) {
            const was = mine.find(x => x.field === f);
            back[f] = was ? (was.old_value === undefined ? null : was.old_value) : (g.changes.value === null ? null : g.row[f]);
          }
          const hist = E.historyRows({ table: 'values_needed', row_id: g.row.vn_id, sop_id: g.row.sop_id, rev: null, old: g.row, new: back, fields: ['value', 'date_given', 'sign'], ctx: ctx2, after: [] });
          r = { row: back, history: hist };
        } else {
          const values = {};
          for (const f in g.changes) { values[f] = typed(g.table, f, g.changes[f]); }
          r = editRow(tables, g.sop, g.table, g.row, values, ctx2);
          if (r.refusals) { return { refusals: r.refusals.map(x => Object.assign({}, x, { message: placeOf(g.table, g.row).place + ': ' + x.message })) }; }
        }
        rows.push({ table: g.table, row: r.row });
        for (const x of r.history) { history.push(x); }
        h = r.history.length ? r.history[r.history.length - 1].hist_id + 1 : h;
      }
    }
    for (const q of sorted) {
      out.push(Object.assign({}, q, { status: status, decided_by: ctx.who, decided_at: ctx.now, decline_reason: why }));
      history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: q.sop_id, rev: q.rev, table: 'requests', row_id: String(q.req_id), field: 'status', old_value: 'Live',
        new_value: status, reason: status === 'Accepted' ? reasonOf(q.batch, q.asked_by) : 'Declined: ' + why });
    }
    return { refusals: null, requests: out, rows: rows, history: history };
  }
  function placeOfId(q) { return q.target_table === 'sections' ? 'Section ' + q.target_id : String(q.target_id); }

  /* "9 Dec 14:02" */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenOf(at) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(at || ''));
    return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[4] + ':' + m[5] : String(at || '');
  }
  const ms = at => { const t = Date.parse(String(at || '')); return isFinite(t) ? t : null; };
  const DAY = 24 * 3600 * 1000;
  const liveOf = (tables, sop) => (tables.requests || []).filter(q => q.sop_id === sop.sop_id && !empty(sop.current_rev) && q.rev === sop.current_rev);

  /* liveMarks(tables, sopId, now) → { steps: { KEY: [lines] }, rows: { rowKey: [lines] }, old: { rowKey: oldText }, grey: { rowKey: [lines] } }: the
     orange marks of the live edits waiting ("Max 1295 → 1300 (live since 9 Dec 14:02 · Divyal · not yet accepted)"), the old value a card row
     shows struck through, and the grey marks of the live edits declined in the day before now (spec part 6, guess 59) */
  function liveMarks(tables, sopId, now) {
    const sop = SEL.sopOf(tables, sopId);
    const out = { steps: {}, rows: {}, old: {}, grey: {} };
    if (empty(sop.current_rev)) { return out; }
    const rev = SEL.revisionOf(tables, sop.sop_id, sop.current_rev);
    const mine = liveOf(tables, sop).slice().sort((a, b) => a.req_id - b.req_id);
    for (const q of mine.filter(q => q.status === 'Live')) {
      const line = labelOf(q.target_table, q.field) + ' ' + show(cut(q.old_value)) + ' → ' + show(cut(q.new_value)) + ' (live since ' + whenOf(q.asked_at) + ' · ' + q.asked_by + ' · not yet accepted)';
      const k = rowKey(q.target_table, String(q.target_id), q.field);
      (out.rows[k] = out.rows[k] || []).push(line);
      if (!(k in out.old)) { out.old[k] = q.old_value === undefined ? null : q.old_value; }
      if (q.target_table === 'steps') { (out.steps[q.target_id] = out.steps[q.target_id] || []).push(line); }
    }
    /* a Released revision's requests are live edits: those declined in the last day show grey (the value went back) */
    const n = ms(now);
    if (rev.status === 'Released' && n !== null) {
      for (const q of mine.filter(q => q.status === 'Declined')) {
        const d = ms(q.decided_at);
        if (d === null || d < n - DAY || d > n) { continue; }
        const line = labelOf(q.target_table, q.field) + ' ' + show(cut(q.new_value)) + ' → ' + show(cut(q.old_value)) + ' (declined by ' + q.decided_by + ' · ' + whenOf(q.decided_at) + ' · ' + (q.decline_reason || '') + ')';
        const k = rowKey(q.target_table, String(q.target_id), q.field);
        (out.grey[k] = out.grey[k] || []).push(line);
      }
    }
    return out;
  }
  /* liveFieldsNow(tables, sopId) → { steps: { KEY: [fields] }, sections: { n: [fields] } }: the fields with a live edit waiting (the floor PDF tag) */
  function liveFieldsNow(tables, sopId) {
    const sop = SEL.sopOf(tables, sopId);
    const out = { steps: {}, sections: {} };
    for (const q of liveOf(tables, sop).filter(q => q.status === 'Live')) {
      const at = q.target_table === 'steps' ? out.steps : (q.target_table === 'sections' ? out.sections : null);
      if (!at) { continue; }
      const k = String(q.target_id);
      if (!at[k]) { at[k] = []; }
      if (at[k].indexOf(q.field) < 0) { at[k].push(q.field); }
    }
    return out;
  }
  /* liveCounts(tables, sopId) → { live }: the live edits waiting on the SOP's current revision (the SOP line's door, the card) */
  function liveCounts(tables, sopId) {
    const sop = SEL.sopOf(tables, sopId);
    return { live: liveOf(tables, sop).filter(q => q.status === 'Live').length };
  }
  /* todayLive(tables, me) → the Today counts of the live edits, per main SOP: Live edits to accept (the approve role online; the PC page has
     no roles) and Live, waiting (made by me) (spec part 6, guess 64) */
  function todayLive(tables, me) {
    const who = first(me && me.name), roles = (me && Array.isArray(me.roles)) ? me.roles : [];
    if (!who || !tables || !Array.isArray(tables.sops)) { return []; }
    const reqs = tables.requests || [], out = [];
    const mains = tables.sops.filter(s => empty(s.copy_of) && !empty(s.current_rev) && s.status !== 'Retired');
    const per = test => mains.map(s => ({ sop_id: s.sop_id, title: s.title, count: reqs.filter(q => q.sop_id === s.sop_id && q.rev === s.current_rev && q.status === 'Live' && test(q)).length,
      tab: 'requests', section: null, key: null })).filter(l => l.count);
    const add = (kind, label, lines) => { const n = lines.reduce((a, l) => a + l.count, 0); if (n) { out.push({ kind: kind, label: label, count: n, lines: lines }); } };
    if (roles.indexOf('approve') >= 0) { add('live_accept', 'Live edits to accept', per(() => true)); }
    add('live_sent', 'Live, waiting', per(q => first(q.asked_by) === who));
    return out;
  }

  return { liveFields, liveRowsOf, liveOpen, liveLockText, tagReplaced, liveRow, liveDecide, liveMarks, liveFieldsNow, liveCounts, todayLive, FIELDS_OF, LIMITS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_LIVE;
