/* SOP Builder logic pieces for a copy's changes as one batch of requests (build 78, spec/example_batch_78.md; job 2 stage 2, plan v2.4
   section 4.2c): copyBatch (Final change of a copy: every difference from its main SOP's current revision, in groups that tick together),
   batchRequests (a Send of the ticked groups: request rows of the main SOP), requestGroups (the groups of the requests of a Send),
   requestWords (a request of a batch in words, for the Requests tab), applyStructure (what an Accept writes for the steps and sections
   added, retired, clubbed, split and moved), placeText and parsePlace (a step's place: its number and the Key before it), fieldValue (a
   value as History writes it, back in the field's type). Pure: the time, the names and the ids come in. Classic script (global
   ENGINE_BATCH); module in Node. Answer key: tests/golden53.js. */
const ENGINE_BATCH = (function () {
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const SC = (typeof ENGINE_SECTIONS !== 'undefined') ? ENGINE_SECTIONS : require('./sections.js');
  const LI = (typeof ENGINE_LISTS !== 'undefined') ? ENGINE_LISTS : require('./lists.js');
  const R = (typeof ENGINE_RELEASE !== 'undefined') ? ENGINE_RELEASE : require('./release.js');
  const NU = (typeof ENGINE_NUMBER !== 'undefined') ? ENGINE_NUMBER : require('./number.js');
  const TYPESX = (typeof TYPES !== 'undefined') ? TYPES : require('../schema/types.js');
  const SY = (typeof ENGINE_SYNC !== 'undefined') ? ENGINE_SYNC : require('./sync.js');
  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }
  const empty = T.empty;
  const txt = E.asText;
  const copy = v => JSON.parse(JSON.stringify(v));
  const isInt = v => typeof v === 'number' && Math.floor(v) === v;
  const refuse = message => ({ refusals: [{ field: 'form', message: message }] });
  const show = v => (v === null || v === undefined ? '(empty)' : String(v));
  const cut = v => (v === null || v === undefined ? v : (String(v).length > 60 ? String(v).slice(0, 50).replace(/\s+$/, '') + '…' : String(v)));
  const isSub = no => String(no).split('.').length > 2;
  const bySeq = (a, b) => a.seq - b.seq;

  /* ---- part 2.2: the fields a copy's batch carries ---- */
  const BATCH_STEP = ['step_type', 'action', 'action_gu', 'warning', 'check', 'min', 'max', 'unit', 'limit_status', 'if_fail', 'tool', 'gauge_id', 'material',
    'skip_if', 'repeat_count', 'est_min', 'photo_required', 'photo_ref', 'remark', 'why', 'check_gu',   /* build 80c2: check_gu (contract 1.12) */
    'action_hi', 'check_hi', 'if_fail_gu', 'if_fail_hi', 'warning_gu', 'warning_hi', 'tool_gu', 'tool_hi', 'hazards'];   /* build 84b: contract 1.15, last */
  const BATCH_STEP_80C2 = BATCH_STEP.slice(0, BATCH_STEP.indexOf('check_gu') + 1);   /* 84b: the fields as 80c2 to 84 sent them (the SQL of those steps, byte for byte) */
  const BATCH_SECTION = SC.EDITABLE.slice();
  const BATCH_SECTION_80C2 = BATCH_SECTION.filter(f => f !== 'name_hi');   /* 84b: the section fields as 78 to 84 sent them */
  /* About: the typed fields of 77; the revision note is the copy's own (Save a copy writes it), not a row */
  const ABOUT_SOP = LI.SOP_TYPED.slice(), ABOUT_REV = LI.REV_TYPED.filter(f => f !== 'revision_note');
  const SEC_LABEL = { name: 'Name', name_gu: 'Gujarati name', needs_note: 'Needs', ends_with: 'Ends with', max_wait: 'Max wait', restart_step: 'Restart', manpower: 'Manpower',
    skilled: 'Skilled', helper: 'Helper', est_min: 'Est min', needs_sections: 'Needs sections', needs_sops: 'Needs SOPs', needs_setup: 'Needs set-up', wait_after: 'Wait after',
    wait_min: 'Wait min', any_time_steps: 'Any time steps' };
  /* build 78c (spec/example_lists_78c.md part 2): the lists of a revision a copy's batch carries, in Final change's order: table, the field that
     numbers a row, the label of its place (P-1 6), the fields of its words; a table's Columns and Rows go as JSON text (guess 181) */
  const LIST_BATCH = [
    { table: 'safety_items', id: 'no', label: 'P-1', shown: ['item', 'status'] },
    { table: 'materials', id: 'sr', label: 'M-1', shown: ['material', 'status'] },
    { table: 'tools', id: 'no', label: 'T-1', shown: ['name', 'type'] },
    { table: 'worked_examples', id: 'we_id', label: null, shown: ['what'] },
    { table: 'ref_tables', id: 'table_id', label: null, shown: ['title'], json: ['columns', 'rows'] },
    { table: 'pictures', id: 'picture_id', label: null, shown: ['caption'] }];
  for (const l of LIST_BATCH) {
    if (!TYPESX.tables[l.table]) { fail('LIST_BATCH', 'no table ' + l.table); }
    l.fields = TYPESX.tables[l.table].fields.map(f => f.name).filter(n => n !== 'sop_id' && n !== 'rev' && n !== l.id);
    l.json = l.json || [];
  }
  const LIST_OF = {};
  for (const l of LIST_BATCH) { LIST_OF[l.table] = l; }
  const LIST_LABEL = Object.assign({}, LI.LABEL, { title: 'Title', columns: 'Columns', rows: 'Rows', caption: 'Caption', file: 'File' });
  const ROWK = ['Row added', 'Row removed'];
  const STRUCT = ['Step added', 'Step split', 'Step retired', 'Steps clubbed', 'Step moved', 'Section added', 'Section retired'];
  const PLACED = ['Step added', 'Step split', 'Step moved'];
  const GONE = ['Step retired', 'Steps clubbed'];
  const ADDS = ['Step added', 'Step split'];
  /* build 78c2 (spec/example_process_78c2.md part 2): a process SOP's steps in a copy's batch. relOf: the released revision of an SOP now;
     procWhy: why a new step of the copy that follows a process SOP cannot be sent (null: it can); linkOf: the link a Step added carries */
  function relOf(t, sopId) { return (t.sop_revisions || []).find(r => r.sop_id === sopId && r.status === 'Released') || null; }
  function procWhy(t, main, s) {
    if (main.sop_type === 'Process') { return 'A Process SOP cannot go inside a Process SOP: take ' + s.link_sop + '\'s steps out of the copy.'; }
    if (s.link_mode !== 'Standard') { return null; }   /* guess 521: a Revised copy is the copy's own text */
    const rel = relOf(t, s.link_sop);
    if (!rel || rel.rev !== s.link_rev) {
      return s.link_sop + ' ' + s.link_rev + ' is not the released revision now (' + (rel ? rel.rev : 'none released') + '): take its steps out of the copy and insert ' + s.link_sop + ' again.';
    }
    return null;
  }
  const linkOf = s => ({ sop: s.link_sop, rev: s.link_rev, key: s.link_key, mode: s.link_mode });
  /* build 94, the job 78c3 (spec/example_notes_78c3.md part 2): a copy's notes. NOTE_KINDS, the note's place in words, the fields a Note added
     carries, and "the same note" (chart, section and words) */
  const NOTE_KINDS = ['Note added', 'Note done'];
  const NOTE_FIELDS = ['chart', 'section', 'pin', 'pin_ref', 'x', 'y', 'text'];
  const notePlace = n => (n.chart === 'steps' ? 'Note · section ' + n.section + ' steps' : 'Note · section chart');
  const noteSame = (a, b) => a.chart === b.chart && txt(a.section) === txt(b.section) && String(a.text || '').trim() === String(b.text || '').trim();
  function noteFields(n) { const o = {}; for (const f of NOTE_FIELDS) { o[f] = n[f] === undefined ? null : n[f]; } return o; }
  /* headOf(ordered, s): the Key of the first step of the use of s (consecutive steps of one section that follow the same process SOP
     revision); the same shape as engine/process.js uses, without a step twice */
  function headOf(ordered, s) {
    const list = ordered.slice().sort(bySeq);
    let i = list.findIndex(x => x.key === s.key);
    const seen = {};
    seen[s.link_key] = true;
    while (i > 0) {
      const p = list[i - 1];
      if (p.section !== s.section || p.link_sop !== s.link_sop || p.link_rev !== s.link_rev || empty(p.link_sop) || seen[p.link_key]) { break; }
      seen[p.link_key] = true; i--;
    }
    return list[i].key;
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenOf(at) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(at || ''));
    return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[4] + ':' + m[5] : String(at || '');
  }

  /* fieldValue(table, field, text) → a value as History writes it (engine/edit.js asText), back in the field's type: a number, Y and N as
     true and false, a list from " | " (steps and sections) */
  function fieldValue(table, field, v) {
    const spec = TYPESX.tables[table];
    if (!spec) { fail('fieldValue', 'no table ' + table); }
    const f = spec.fields.find(x => x.name === field);
    if (!f) { fail('fieldValue', field + ' is not a field of ' + table); }
    if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) { return null; }
    if (typeof v !== 'string') { return v; }
    const s = v.trim();
    switch (f.type) {
      case 'int': case 'number': return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s;
      case 'bool': return s === 'Y' || s === 'true' ? true : (s === 'N' || s === 'false' ? false : s);
      case 'list_text': return s.split('|').map(x => x.trim()).filter(x => x);
      case 'list_int': { const p = s.split(/[|,]/).map(x => x.trim()).filter(x => x); return p.every(x => /^\d+$/.test(x)) ? p.map(Number) : s; }
      default: return s;
    }
  }

  /* placeText(steps, key) → "9.5.2 after TANK01-2500" or "13.1 first of section 13": a step's number and the step before it in its section */
  function placeText(steps, key) {
    const list = (steps || []).slice().sort(bySeq);
    const row = list.find(s => s.key === key);
    if (!row) { fail('placeText', 'no step ' + key); }
    const sec = list.filter(s => s.section === row.section);
    const pred = sec[sec.indexOf(row) - 1];
    return row.step_no + (pred ? ' after ' + pred.key : ' first of section ' + row.section);
  }
  /* parsePlace(text) → { step_no, section, after, kind } */
  const PLACE = /^(\d+(?:\.\d+)+) (?:after ([A-Za-z0-9]+-\d{4})|first of section (\d+))$/;
  function parsePlace(text) {
    const m = PLACE.exec(String(text === null || text === undefined ? '' : text).trim());
    if (!m) { fail('parsePlace', '"' + text + '" is not a place'); }
    const section = Number(m[1].split('.')[0]);
    if (m[3] !== undefined && Number(m[3]) !== section) { fail('parsePlace', '"' + text + '": ' + m[1] + ' is not in section ' + m[3]); }
    return { step_no: m[1], section: section, after: m[2] || null, kind: isSub(m[1]) ? 'sub' : 'step' };
  }
  /* "after 9.5.1" or "first of section 13", with the step numbers of the steps given */
  function whereOf(steps, row) {
    const sec = steps.filter(s => s.section === row.section).sort(bySeq);
    const pred = sec[sec.indexOf(row) - 1];
    return pred ? 'after ' + pred.step_no : 'first of section ' + row.section;
  }

  function keyNo(key) { const m = /^([A-Z0-9]+)-(\d{4})$/.exec(String(key || '')); return m ? { short: m[1], n: Number(m[2]) } : null; }
  /* ---- build 78c: a row of a list (spec/example_lists_78c.md part 2) ---- */
  /* isListRequest(q) → true for a request on a list: Row added, Row removed, or a Field of a list's table */
  function isListRequest(q) { return !!q && !!LIST_OF[q.target_table] && (q.kind === 'Field' || ROWK.indexOf(q.kind) >= 0); }
  /* listText(table, field, v) → a list value as a request carries it: JSON text for a table's Columns and Rows, else as History writes it */
  function listText(table, field, v) {
    const l = LIST_OF[table] || fail('listText', 'no list ' + table);
    if (l.json.indexOf(field) >= 0) { return v === null || v === undefined ? null : JSON.stringify(v); }
    return txt(v);
  }
  /* listValue(table, field, text) → the value back in the field's type */
  function listValue(table, field, v) {
    const l = LIST_OF[table] || fail('listValue', 'no list ' + table);
    if (l.json.indexOf(field) >= 0) {
      if (v === null || v === undefined || String(v).trim() === '') { return null; }
      try { return JSON.parse(v); } catch (x) { return fail('listValue', table + ' ' + field + ' is not JSON text: ' + v); }
    }
    return fieldValue(table, field, v);
  }
  /* listPlace(table, id) → "P-1 6", "WE-12", "W-1", "Picture 17" */
  function listPlace(table, id) { const l = LIST_OF[table] || fail('listPlace', 'no list ' + table); return (l.label ? l.label + ' ' : '') + id; }
  /* listShown(table, row) → the row in a few words: "Gloves (Available)", "Try square (Tool)", a picture's caption */
  function listShown(table, row) {
    const l = LIST_OF[table];
    const a = row[l.shown[0]], b = l.shown[1] ? row[l.shown[1]] : null;
    const main = a === null || a === undefined ? '' : String(a);
    return (main + (empty(b) ? '' : ' (' + b + ')')).trim() || String(row[l.id]);
  }
  /* listWords(table, row) → History's words of a row: "M-1 16 Gloves (Available)" (as engine/lists.js); a caption that starts with its
     picture's name stands alone */
  function listWords(table, row) {
    const place = listPlace(table, row[LIST_OF[table].id]), shown = listShown(table, row);
    return shown.indexOf(place) === 0 ? shown : place + ' ' + shown;
  }
  /* listLabel(table, field) → the form's word for a field of a list (a picture's used_at holds its steps' Keys, build 79c3: Steps) */
  function listLabel(table, field) { return table === 'pictures' && field === 'used_at' ? 'Steps' : (LIST_LABEL[field] || field); }
  /* listRowOf(tables, sopId, rev, table, id) → the row of a list, by its number, or null */
  function listRowOf(tables, sopId, rev, table, id) {
    const l = LIST_OF[table] || fail('listRowOf', 'no list ' + table);
    return (tables[table] || []).find(r => r.sop_id === sopId && r.rev === rev && String(r[l.id]) === String(id)) || null;
  }
  /* listRowId(table, sopId, rev, id) → History's row_id of a list row: "<SOP> <rev> <number>" (engine/lists.js); a picture's is its name
     (engine/main_flow.js addPicture) */
  function listRowId(table, sopId, rev, id) { return table === 'pictures' ? String(id) : sopId + ' ' + rev + ' ' + id; }
  const listFields = (l, r) => { const o = {}; for (const f of l.fields) { o[f] = r[f] === undefined ? null : r[f]; } return o; };

  /* the retired row that covers a key (one key or a range), or null (engine/copies.js retiredRow) */
  function retiredRow(key, rows) {
    const k = keyNo(key);
    if (!k) { return rows.find(r => r.key === key) || null; }
    return rows.find(function (r) {
      const a = keyNo(r.key);
      if (!a || a.short !== k.short) { return false; }
      const b = empty(r.range_to) ? a : keyNo(r.range_to);
      return k.n >= a.n && k.n <= (b ? b.n : a.n);
    }) || null;
  }

  /* the fewest Keys that move (a longest common run): main and mine are the Keys both have, in each one's order; the run keeps the main's
     earlier Key on a tie (guess 77) */
  function movedOf(main, mine) {
    const n = main.length, m = mine.length;
    const dp = [];
    for (let i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (let i = 1; i <= n; i++) { for (let j = 1; j <= m; j++) { dp[i][j] = main[i - 1] === mine[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]); } }
    const keep = {};
    let i = n, j = m;
    while (i > 0 && j > 0) {
      if (main[i - 1] === mine[j - 1]) { keep[main[i - 1]] = true; i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) { i--; } else { j--; }
    }
    return mine.filter(k => !keep[k]);
  }

  /* the step's fields as a request carries them (as History writes them) */
  function stepFields(s) { const o = {}; for (const f of BATCH_STEP) { o[f] = txt(s[f]); } return o; }
  function sectionFields(s) { const o = {}; for (const f of BATCH_SECTION) { o[f] = txt(s[f]); } return o; }

  /* the copy's History says a Key came from a split: "added: split from 9.7 (TANK01-2580)" */
  function splitFrom(t, cp, key) {
    const h = (t.history || []).find(x => x.sop_id === cp.sop_id && x.table === 'steps' && x.row_id === key && x.field === 'row' && /^added: split from /.test(String(x.new_value || '')));
    const m = h ? /\(([A-Za-z0-9]+-\d{4})\)\s*$/.exec(String(h.new_value)) : null;
    return m ? m[1] : null;
  }

  /* ---- build 78b (spec/example_base_78b.md): the base of a copy, the main SOP's values when the copy was saved ---- */
  const norm = v => (v === null || v === undefined || String(v) === '' ? null : String(v));
  const MOVED = /^\S+ (after \S+|first of section \d+)$/;
  /* baseOf(tables, cp, main, rev) → null (no Save a copy row in History: compared with the main SOP now, as 78) or { field: { "table|row_id|
     field": base text }, added: { key: true }, sections: { row_id: true }, moved: { key: true }, copy_moved: { key: true } }: the main SOP's
     saves after the copy was saved (engine/sync.js mainChanges), oldest first; a field's base is the value before the first of them; a save
     the copy used (applied) moves the base to its new value; one the copy declined (skipped) or has not decided leaves it */
  function baseOf(t, cp, main, rev) {
    const from = SY.savedAt(t.history, cp.sop_id);
    if (from === null) { return null; }
    const done = SY.decisionsOf(t.history, cp.sop_id);
    const out = { field: {}, added: {}, sections: {}, moved: {}, copy_moved: {}, lists: {} };
    for (const ch of SY.mainChanges(t.history, main.sop_id, from)) {
      const used = !!done[ch.change_id] && done[ch.change_id].state === 'applied';
      for (const h of ch.rows) {
        if (h.table !== 'sops' && h.rev !== rev) { continue; }
        if (h.field === 'row') {
          const v = String(h.new_value || '');
          if (h.table === 'steps' && /^added: /.test(v)) { out.added[h.row_id] = !used; }
          if (h.table === 'steps' && MOVED.test(v)) { out.moved[h.row_id] = !used; }
          if (h.table === 'sections' && /^added: /.test(v)) { out.sections[h.row_id] = !used; }
          /* build 78c: a list row the main SOP added or removed after the copy was saved */
          if (LIST_OF[h.table] && /^(added|removed): /.test(v) && !used) { out.lists[h.table + '|' + h.row_id] = /^added: /.test(v) ? 'added' : 'removed'; }
          continue;
        }
        const k = h.table + '|' + h.row_id + '|' + h.field;
        if (!Object.prototype.hasOwnProperty.call(out.field, k)) { out.field[k] = norm(h.old_value); }
        if (used) { out.field[k] = norm(h.new_value); }
      }
    }
    for (const h of t.history || []) {
      if (h.sop_id === cp.sop_id && h.hist_id > from && h.table === 'steps' && h.field === 'row' && MOVED.test(String(h.new_value || ''))) { out.copy_moved[h.row_id] = true; }
    }
    return out;
  }
  /* threeWay(bs, key, a, b) → 'main' (only the main SOP changed since the copy was saved: not a row), 'both' (both changed), null (the copy's
     own change, or no base); a = the main SOP's value now, b = the copy's, which differ */
  function threeWay(bs, key, a, b) {
    if (!bs || !Object.prototype.hasOwnProperty.call(bs.field, key)) { return null; }
    const base = bs.field[key];
    if (norm(b) === base) { return 'main'; }
    return norm(a) !== base ? 'both' : null;
  }

  /* ---- union of rows that tick together (part 2.3) ---- */
  function unionFind(n) {
    const p = []; for (let i = 0; i < n; i++) { p.push(i); }
    const find = i => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
    const join = (a, b) => { const x = find(a), y = find(b); if (x !== y) { if (x < y) { p[y] = x; } else { p[x] = y; } } };
    return { find: find, join: join };
  }

  /* copyBatch(tables, copyId) → { copy_id, main_id, rev, open, rows, groups, count, later, main_only }: Final change of a copy (spec part 2;
     build 78b: three ways, spec/example_base_78b.md: a difference that only the main SOP made since the copy was saved is no row, counted in
     main_only; one both made is state 'both', unticked at first, with base). A row: { gid,
     kind, table, id, field, place, label, old, new, old_value, new_value, state (send, waiting, declined, blocked), req, declined, why, after,
     section, base }; groups: { gid, rows, state }; count = the rows that can go (send, declined and both, not blocked); later = what a batch does not carry yet */
  function copyBatch(tables, copyId) {
    const t = tables;
    const cp = SEL.sopOf(t, copyId);
    if (empty(cp.copy_of)) { fail('copyBatch', cp.sop_id + ' is not a copy'); }
    const main = SEL.sopOf(t, cp.copy_of);
    const rev = main.current_rev, crev = cp.current_rev;
    const out = { copy_id: cp.sop_id, main_id: main.sop_id, rev: rev, open: { ok: true, line: null }, rows: [], groups: [], count: 0, later: [], main_only: 0 };
    if (empty(rev)) { out.open = { ok: false, line: main.sop_id + ' has no revision yet.' }; return out; }
    const mainRev = SEL.revisionOf(t, main.sop_id, rev);
    /* build 78b2 (spec/example_rev_78b2.md part 2): a Released main SOP takes the batch as Open requests; the Accept makes the next revision */
    if (mainRev.status === 'Released') {
      const nx = R.nextRev(rev);
      out.open = { ok: true, line: rev + ' is on the floor (Released): what Samrat or Raj accepts goes into ' + nx + ', a new Draft. ' + rev + ' stays on the floor until ' + nx + ' is released.' };
    } else {
      const lock = R.lockText(mainRev);
      if (lock) { out.open = { ok: false, line: lock }; }
    }
    if (empty(crev)) { return out; }
    const mSteps = SEL.stepsOf(t, main.sop_id, rev).slice().sort(bySeq), cSteps = SEL.stepsOf(t, cp.sop_id, crev).slice().sort(bySeq);
    const mByKey = {}, cByKey = {};
    for (const s of mSteps) { mByKey[s.key] = s; }
    for (const s of cSteps) { cByKey[s.key] = s; }
    const mSecs = SEL.sectionsOf(t, main.sop_id, rev), cSecs = SEL.sectionsOf(t, cp.sop_id, crev);
    const mainRetired = (t.retired_keys || []).filter(r => r.sop_id === main.sop_id), cRetired = (t.retired_keys || []).filter(r => r.sop_id === cp.sop_id);
    const rows = [];
    const push = (r, order) => { r.o = order; rows.push(r); };
    /* build 78b: a Field row three ways (part 2 of spec/example_base_78b.md) */
    const bs = baseOf(t, cp, main, rev);
    let mainOnly = 0;
    const pushField = function (key, r, order) {
      const w = threeWay(bs, key, r.old, r.new);
      if (w === 'main') { mainOnly++; return; }
      if (w === 'both') { r.state = 'both'; r.base = bs.field[key]; }
      push(r, order);
    };
    /* About */
    const mRev = SEL.revisionOf(t, main.sop_id, rev), cRev = SEL.revisionOf(t, cp.sop_id, crev);
    ABOUT_SOP.forEach(function (f, i) {
      const a = txt(main[f]), b = txt(cp[f]);
      if (a !== b) { pushField('sops|' + main.sop_id + '|' + f, { gid: 'f|sops|' + main.sop_id + '|' + f, kind: 'Field', table: 'sops', id: main.sop_id, field: f, place: 'About', label: LI.LABEL[f] || f, old: a, new: b, old_value: a, new_value: b }, [0, 0, 0, i]); }
    });
    ABOUT_REV.forEach(function (f, i) {
      const a = txt(mRev[f]), b = txt(cRev[f]);
      if (a !== b) { pushField('sop_revisions|' + main.sop_id + ' ' + rev + '|' + f, { gid: 'f|sop_revisions|' + main.sop_id + '|' + f, kind: 'Field', table: 'sop_revisions', id: main.sop_id, field: f, place: 'About', label: LI.LABEL[f] || f, old: a, new: b, old_value: a, new_value: b }, [0, 0, 0, 100 + i]); }
    });
    /* sections, by number */
    const numbers = mSecs.map(s => s.section).concat(cSecs.map(s => s.section)).filter((n, i, a) => a.indexOf(n) === i).sort((a, b) => a - b);
    const later = [];
    for (const n of numbers) {
      const ms = mSecs.find(s => s.section === n), cs = cSecs.find(s => s.section === n);
      if (ms && cs) {
        BATCH_SECTION.forEach(function (f, i) {
          const a = txt(ms[f]), b = txt(cs[f]);
          if (a !== b) { pushField('sections|' + main.sop_id + ' ' + rev + ' ' + n + '|' + f, { gid: 'f|sections|' + n + '|' + f, kind: 'Field', table: 'sections', id: String(n), field: f, place: 'Section ' + n, label: SEC_LABEL[f] || f, old: a, new: b, old_value: a, new_value: b, section: n }, [1, n, 0, i]); }
        });
      } else if (cs) {
        push({ gid: 'section|' + n, kind: 'Section added', table: 'sections', id: String(n), field: 'row', place: 'Section ' + n, label: 'New section', old: null, new: txt(cs.name),
          old_value: null, new_value: JSON.stringify({ fields: sectionFields(cs) }), section: n }, [1, n, 0, 0]);
      } else if (bs && bs.sections[main.sop_id + ' ' + rev + ' ' + n]) {
        mainOnly++;   /* build 78b: a section the main SOP added after the copy was saved */
      } else {
        /* build 78c (spec/example_lists_78c.md part 2): a section the copy retired; its reason the copy's own retire, else "Not in copy" */
        const name = empty(ms.name) ? '' : String(ms.name);
        const own = (t.history || []).filter(h => h.sop_id === cp.sop_id && h.table === 'sections' && h.field === 'row' &&
          new RegExp('^retired: \\d+ ' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$').test(String(h.new_value || ''))).pop();
        const reason = own && !empty(own.reason) ? String(own.reason) : 'Not in copy ' + cp.copy_name;
        push({ gid: 'section|' + n, kind: 'Section retired', table: 'sections', id: String(n), field: 'row', place: 'Section ' + n, label: 'Retire section', old: name || null,
          new: 'retired: ' + reason, old_value: n + ' ' + name, new_value: reason, section: n, lost_section: n }, [1, n, 0, 0]);
      }
      /* the copy's steps of the section, in the copy's order */
      const cSec = cSteps.filter(s => s.section === n), mSec = mSteps.filter(s => s.section === n);
      /* build 78b: a step the main SOP moved after the copy was saved is left out of the common order (not the copy's move) */
      const mMoved = k => !!bs && !!bs.moved[k];
      const common = { main: mSec.filter(s => cByKey[s.key] && cByKey[s.key].section === n && !mMoved(s.key)).map(s => s.key), mine: cSec.filter(s => mByKey[s.key] && mByKey[s.key].section === n && !mMoved(s.key)).map(s => s.key) };
      const moved = movedOf(common.main, common.mine);
      for (const s of cSec) {
        const o = [1, n, 1, s.seq];
        const m = mByKey[s.key];
        const pred = cSec[cSec.indexOf(s) - 1] || null;
        const where = pred ? 'after ' + pred.step_no : 'first of section ' + n;
        if (!m) {
          const gone = retiredRow(s.key, mainRetired);
          const from = splitFrom(t, cp, s.key);
          const r = { gid: 'step|' + s.key, kind: from ? 'Step split' : 'Step added', table: 'steps', id: s.key, field: 'row', place: s.step_no,
            label: from ? 'Split from ' + (cByKey[from] ? cByKey[from].step_no : from) : 'New step · ' + where, old: null, new: T.firstPart(s.action) || null, old_value: null,
            new_value: JSON.stringify(Object.assign({ place: placeText(cSteps, s.key) }, from ? { from: from } : {}, { fields: stepFields(s) })), after: pred ? pred.key : null, section: n, from: from };
          if (gone) { r.state = 'blocked'; r.why = s.key + ' was retired in ' + main.sop_id + ' ' + gone.retired_in + (empty(gone.reason) ? '' : ' (' + gone.reason + ')') + ': retire it in the copy.'; }
          if (!empty(s.link_sop)) {
            /* build 78c2: the step and its link go; a Standard use only of the revision released now */
            r.label = 'From ' + s.link_sop + ' ' + s.link_rev + ' · ' + s.link_mode + ' · ' + where;
            r.new_value = JSON.stringify(Object.assign({ place: placeText(cSteps, s.key) }, from ? { from: from } : {}, { fields: stepFields(s), link: linkOf(s) }));
            const why = procWhy(t, main, s);
            if (why) { r.state = 'blocked'; r.why = why; }
            r.use = 'new|' + headOf(cSteps, s);   /* the steps of one insert tick together */
          }
          push(r, o);
          continue;
        }
        /* build 78c2 (part 2): a main SOP's Standard use made a Revised copy in the copy: a Use as row per step, with the use's other rows */
        const useHead = (m.link_mode === 'Standard' && s.link_mode === 'Revised' && m.link_sop === s.link_sop && m.link_rev === s.link_rev) ? headOf(cSteps, s) : null;
        if (useHead) {
          pushField('steps|' + s.key + '|link_mode', { gid: (useHead === s.key ? 'use|' : 'f|steps|') + s.key + (useHead === s.key ? '' : '|link_mode'), kind: 'Field', table: 'steps', id: s.key,
            field: 'link_mode', place: s.step_no, label: E.LABEL.link_mode || 'Use as', old: 'Standard', new: 'Revised', old_value: 'Standard', new_value: 'Revised', section: n, use: useHead }, o.concat([-1]));
        } else if (txt(m.link_mode) !== txt(s.link_mode) || txt(m.link_sop) !== txt(s.link_sop)) {
          push({ gid: 'f|steps|' + s.key + '|link_mode', kind: 'Field', table: 'steps', id: s.key, field: 'link_mode', place: s.step_no, label: E.LABEL.link_mode || 'Use as',
            old: txt(m.link_mode), new: txt(s.link_mode), old_value: txt(m.link_mode), new_value: txt(s.link_mode), section: n, state: 'blocked',
            why: s.step_no + ': only a Standard use made a Revised copy goes from a copy (guess 523).' }, o.concat([-1]));
        }
        const inUse = (s.link_mode === 'Revised' && m.link_mode === 'Standard') ? headOf(cSteps, s) : null;
        BATCH_STEP.forEach(function (f, i) {
          const a = txt(m[f]), b = txt(s[f]);
          if (a !== b) { pushField('steps|' + s.key + '|' + f, { gid: 'f|steps|' + s.key + '|' + f, kind: 'Field', table: 'steps', id: s.key, field: f, place: s.step_no, label: E.LABEL[f] || f, old: a, new: b, old_value: a, new_value: b, section: n, use: inUse || undefined }, o.concat([i])); }
        });
        if (mMoved(s.key)) {
          /* build 78b: moved in the main SOP since the copy was saved: the copy's own move too (its History) is a row of both; else main only */
          if (placeText(mSteps, s.key) === placeText(cSteps, s.key)) { continue; }
          if (!bs.copy_moved[s.key]) { mainOnly++; continue; }
          push({ gid: 'step|' + s.key, kind: 'Step moved', table: 'steps', id: s.key, field: 'place', place: s.step_no, label: 'Move', old: whereOf(mSteps, m), new: where,
            old_value: placeText(mSteps, s.key), new_value: placeText(cSteps, s.key), after: pred ? pred.key : null, section: n, state: 'both', base: null }, o.concat([99]));
          continue;
        }
        if (m.section !== n || moved.indexOf(s.key) >= 0 || isSub(m.step_no) !== isSub(s.step_no)) {
          push({ gid: 'step|' + s.key, kind: 'Step moved', table: 'steps', id: s.key, field: 'place', place: s.step_no, label: 'Move', old: whereOf(mSteps, m), new: where,
            old_value: placeText(mSteps, s.key), new_value: placeText(cSteps, s.key), after: pred ? pred.key : null, section: n, from_section: m.section }, o.concat([99]));
        }
      }
      /* the main's steps of the section that the copy has not: retired in the copy, where the main has them */
      for (const m of mSec) {
        if (cByKey[m.key]) { continue; }
        if (bs && (bs.added[m.key] || (!cs && bs.sections[main.sop_id + ' ' + rev + ' ' + n]))) { mainOnly++; continue; }   /* build 78b: added in the main SOP after the copy was saved */
        let before = null;
        for (const x of mSec.slice(0, mSec.indexOf(m)).reverse()) { if (cByKey[x.key] && cByKey[x.key].section === n) { before = cByKey[x.key]; break; } }
        const o = [1, n, 1, (before ? before.seq : 0) + 0.5, m.seq];
        const cr = retiredRow(m.key, cRetired);
        const reason = cr && !empty(cr.reason) ? String(cr.reason) : 'Not in copy ' + cp.copy_name;
        const club = /^Clubbed into (\S+) \(([A-Za-z0-9]+-\d{4})\)$/.exec(reason);
        const r = { gid: 'step|' + m.key, kind: club ? 'Steps clubbed' : 'Step retired', table: 'steps', id: m.key, field: 'row', place: m.step_no,
          label: club ? 'Clubbed into ' + club[1] : 'Retire', old: T.firstPart(m.action) || null, new: club ? null : 'retired: ' + reason,
          old_value: m.step_no + ' ' + T.firstPart(m.action), new_value: reason, section: n, into: club ? club[2] : null, main_no: m.step_no };
        if (!cs) { r.lost_section = n; }   /* build 78c: with its section's retire */
        push(r, o);
      }
    }
    /* build 78c (spec/example_lists_78c.md part 2): the lists, by number, three ways as the fields */
    LIST_BATCH.forEach(function (l, li) {
      const a = (t[l.table] || []).filter(r => r.sop_id === main.sop_id && r.rev === rev), b = (t[l.table] || []).filter(r => r.sop_id === cp.sop_id && r.rev === crev);
      const num = v => { const m = /(\d+)$/.exec(String(v)); return m ? Number(m[1]) : 0; };
      const ids = a.map(r => String(r[l.id])).concat(b.map(r => String(r[l.id]))).filter((v, i, z) => z.indexOf(v) === i)
        .sort((x, y) => (num(x) - num(y)) || (x < y ? -1 : x > y ? 1 : 0));
      ids.forEach(function (id, ii) {
        const x = a.find(r => String(r[l.id]) === id), y = b.find(r => String(r[l.id]) === id);
        const rowId = listRowId(l.table, main.sop_id, rev, id), gone = bs ? bs.lists[l.table + '|' + rowId] : undefined;
        const place = listPlace(l.table, id), o = [2, li, ii];
        if (x && y) {
          const differs = l.fields.filter(f => listText(l.table, f, x[f]) !== listText(l.table, f, y[f]));
          if (!differs.length) { return; }
          if (gone === 'added') {
            push({ gid: 'row|' + l.table + '|' + id, kind: 'Row added', table: l.table, id: id, field: 'row', place: place, label: 'New row', old: null, new: listShown(l.table, y),
              old_value: null, new_value: JSON.stringify({ fields: listFields(l, y) }), state: 'blocked',
              why: place + ' was added in ' + main.sop_id + ' too since this copy was saved: remove the copy\'s row and add it again (it takes the next number).' }, o);
            return;
          }
          l.fields.forEach(function (f, fi) {
            const A = listText(l.table, f, x[f]), B = listText(l.table, f, y[f]);
            if (A === B) { return; }
            pushField(l.table + '|' + rowId + '|' + f, { gid: 'f|' + l.table + '|' + id + '|' + f, kind: 'Field', table: l.table, id: id, field: f, place: place,
              label: listLabel(l.table, f), old: A, new: B, old_value: A, new_value: B }, o.concat([fi]));
          });
        } else if (y) {
          if (gone === 'removed') { mainOnly++; return; }
          push({ gid: 'row|' + l.table + '|' + id, kind: 'Row added', table: l.table, id: id, field: 'row', place: place, label: 'New row', old: null, new: listShown(l.table, y),
            old_value: null, new_value: JSON.stringify({ fields: listFields(l, y) }) }, o);
        } else {
          if (gone === 'added') { mainOnly++; return; }
          push({ gid: 'row|' + l.table + '|' + id, kind: 'Row removed', table: l.table, id: id, field: 'row', place: place, label: 'Remove', old: listShown(l.table, x), new: null,
            old_value: listWords(l.table, x), new_value: null }, o);
        }
      });
    });
    /* build 94 (78c3): the copy's notes: one written in the copy (Open, no note of the main SOP says the same), and one the copy made Done
       whose note the main SOP has Open. A note deleted in the copy stays with the copy (guess 529); a note whose words changed is new (530) */
    const mNotes = (t.chart_notes || []).filter(n => n.sop_id === main.sop_id && n.rev === rev);
    const cNotes = (t.chart_notes || []).filter(n => n.sop_id === cp.sop_id && n.rev === crev).slice().sort((a, b) => a.note_id - b.note_id);
    cNotes.forEach(function (n, ni) {
      if (n.status === 'Open' && !mNotes.some(m => noteSame(m, n))) {
        push({ gid: 'note|' + n.note_id, kind: 'Note added', table: 'chart_notes', id: String(n.note_id), field: 'row', place: notePlace(n), label: 'New note', old: null,
          new: String(n.text || ''), old_value: null, new_value: JSON.stringify({ fields: noteFields(n) }) }, [3, ni]);
      } else if (n.status === 'Done') {
        const m = mNotes.find(x => noteSame(x, n) && x.status === 'Open');
        if (m) {
          push({ gid: 'note|' + m.note_id + '|done', kind: 'Note done', table: 'chart_notes', id: String(m.note_id), field: 'status', place: notePlace(m), label: 'Done · ' + cut(String(m.text || '')),
            old: 'Open', new: 'Done', old_value: 'Open', new_value: 'Done' }, [3, ni]);
        }
      }
    });
    out.later = later;
    out.main_only = mainOnly;
    /* order, then the groups: a club with the clubbed step's rows, a split with the step it came from, a step placed after a step added,
       split or moved, a section added with its steps, a retired step with its retired sub-steps, the steps of a section the copy has not */
    rows.sort(function (a, b) { for (let i = 0; i < Math.max(a.o.length, b.o.length); i++) { const x = a.o[i] === undefined ? -1 : a.o[i], y = b.o[i] === undefined ? -1 : b.o[i]; if (x !== y) { return x - y; } } return 0; });
    const uf = unionFind(rows.length);
    const idxOf = (pred) => rows.map((r, i) => (pred(r) ? i : -1)).filter(i => i >= 0);
    rows.forEach(function (r, i) {
      if (r.kind === 'Steps clubbed' && r.into) { for (const j of idxOf(x => x.table === 'steps' && x.id === r.into)) { uf.join(i, j); } }
      if (r.kind === 'Step split' && r.from) { for (const j of idxOf(x => x.table === 'steps' && x.id === r.from)) { uf.join(i, j); } }
      if (PLACED.indexOf(r.kind) >= 0 && r.after) { for (const j of idxOf(x => PLACED.indexOf(x.kind) >= 0 && x.id === r.after)) { uf.join(i, j); } }
      if (PLACED.indexOf(r.kind) >= 0) { for (const j of idxOf(x => x.kind === 'Section added' && Number(x.id) === r.section)) { uf.join(i, j); } }
      if (GONE.indexOf(r.kind) >= 0) { for (const j of idxOf(x => GONE.indexOf(x.kind) >= 0 && x !== r && String(r.main_no).indexOf(x.main_no + '.') === 0)) { uf.join(i, j); } }
      if (r.lost_section) { for (const j of idxOf(x => x.lost_section === r.lost_section)) { uf.join(i, j); } }
      if (r.use) { for (const j of idxOf(x => x.use === r.use)) { uf.join(i, j); } }   /* build 78c2: a use made Revised ticks whole */
      /* build 78c: a step that leaves a retired section goes with it; a picture added with the step fields that name it */
      if (r.kind === 'Step moved' && r.from_section !== undefined) { for (const j of idxOf(x => x.kind === 'Section retired' && x.section === r.from_section)) { uf.join(i, j); } }
      if (r.kind === 'Row added' && r.table === 'pictures') {
        for (const j of idxOf(x => x.kind === 'Field' && x.table === 'steps' && String(x.new_value || '').indexOf('(' + r.id + ')') >= 0)) { uf.join(i, j); }
      }
    });
    const firstOf = {};
    rows.forEach(function (r, i) { const root = uf.find(i); if (firstOf[root] === undefined) { firstOf[root] = i; } });
    rows.forEach(function (r, i) { r.gid = rows[firstOf[uf.find(i)]].gid; r.g = firstOf[uf.find(i)]; r.i = i; });
    rows.sort((a, b) => (a.g - b.g) || (a.i - b.i));
    /* states: a request of the main SOP's revision that asks the same (part 2.4) */
    const reqs = (t.requests || []).filter(q => q.sop_id === main.sop_id && q.rev === rev);
    for (const r of rows) {
      if (r.state === 'blocked') { continue; }
      const mine = r.state;   /* build 78b: 'both' stays unless a request waits */
      const same = reqs.filter(q => (r.kind === 'Field' ? q.kind === 'Field' && q.target_table === r.table && String(q.target_id) === r.id && q.field === r.field &&
        (q.new_value === undefined ? null : q.new_value) === r.new_value : q.kind === r.kind && String(q.target_id) === r.id));
      const open = same.filter(q => q.status === 'Open').sort((a, b) => b.req_id - a.req_id)[0];
      if (open) { r.state = 'waiting'; r.req = open.batch; continue; }
      const dec = same.filter(q => q.status === 'Declined' || q.status === 'Accepted').sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)) || (b.req_id - a.req_id))[0];
      if (dec && dec.status === 'Declined') { r.declined = { by: dec.decided_by, when: whenOf(dec.decided_at), reason: dec.decline_reason }; r.state = mine === 'both' ? 'both' : 'declined'; continue; }
      r.state = mine === 'both' ? 'both' : 'send';
    }
    const groups = [];
    for (const r of rows) {
      let g = groups.find(x => x.gid === r.gid);
      if (!g) { g = { gid: r.gid, rows: 0, states: [] }; groups.push(g); }
      g.rows++; g.states.push(r.state);
    }
    for (const g of groups) {
      g.state = g.states.indexOf('blocked') >= 0 ? 'blocked' : (g.states.every(s => s === 'waiting') ? 'waiting' : (g.states.indexOf('both') >= 0 ? 'both' : (g.states.indexOf('declined') >= 0 ? 'declined' : 'send')));
      delete g.states;
    }
    for (const r of rows) { delete r.o; delete r.g; delete r.i; delete r.use; }
    out.rows = rows;
    out.groups = groups;
    out.count = rows.filter(r => (r.state === 'send' || r.state === 'declined' || r.state === 'both') && groups.find(g => g.gid === r.gid).state !== 'blocked').length;
    return out;
  }

  /* batchRequests(tables, copyId, gids, ids, ctx) → { refusals } or { refusals: null, requests, history, values_needed }: the ticked groups of
     Final change as request rows of the main SOP, one Send (ids = { req_id, batch }), Open, asked by ctx.who at ctx.now, ctx.why the Send's
     line; a History row "added" each on the main SOP; the copy's own Values Needed rows go to the main SOP with it (guess 80) */
  function batchRequests(tables, copyId, gids, ids, ctx) {
    E.checkCtx(ctx, 'batchRequests');
    if (!ids || !isInt(ids.req_id) || !isInt(ids.batch)) { fail('batchRequests', 'ids.req_id and ids.batch are needed'); }
    const t = tables;
    const b = copyBatch(t, copyId);
    if (!b.open.ok) { return refuse(b.open.line); }
    const ticked = Array.isArray(gids) ? gids : [];
    if (!ticked.length) { return refuse('Tick a change to send.'); }
    for (const g of ticked) { if (!b.groups.some(x => x.gid === g)) { return refuse('The list changed: open Final change again.'); } }
    for (const g of ticked) {
      const grp = b.groups.find(x => x.gid === g);
      if (grp.state === 'blocked') { return refuse(b.rows.find(r => r.gid === g && r.state === 'blocked').why); }
      if (grp.state === 'waiting') { const r = b.rows.find(x => x.gid === g); return refuse(r.place + ' ' + r.label + ' waits already (request ' + r.req + ').'); }
    }
    const send = b.rows.filter(r => ticked.indexOf(r.gid) >= 0 && (r.state === 'send' || r.state === 'declined' || r.state === 'both'));
    const why = empty(ctx.why) ? null : String(ctx.why).trim();
    const reason = 'Request ' + ids.batch + ' by ' + ctx.who + (why ? ': ' + why : '');
    let id = ids.req_id, h = ctx.next_hist_id;
    const requests = [], history = [];
    for (const r of send) {
      requests.push({ req_id: id, batch: ids.batch, sop_id: b.main_id, rev: b.rev, kind: r.kind, target_table: r.table, target_id: r.id, field: r.field, old_value: r.old_value,
        new_value: r.new_value, why: why, status: 'Open', asked_by: ctx.who, asked_at: ctx.now, decided_by: null, decided_at: null, decline_reason: null });
      history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: b.main_id, rev: b.rev, table: 'requests', row_id: String(id), field: 'row', old_value: null,
        new_value: 'added: request ' + id + ': ' + r.place + ' ' + r.label + ' ' + show(cut(r.old)) + ' → ' + show(cut(r.new)), reason: reason });
      id++;
    }
    const own = (t.values_needed || []).filter(v => v.sop_id === copyId);
    let values = null;
    if (own.length) {
      values = t.values_needed.map(v => (v.sop_id === copyId ? Object.assign(copy(v), { sop_id: b.main_id }) : v));
      for (const v of own) {
        history.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: b.main_id, rev: null, table: 'values_needed', row_id: v.vn_id, field: 'sop_id', old_value: copyId,
          new_value: b.main_id, reason: reason });
      }
    }
    return { refusals: null, requests: requests, history: history, values_needed: values };
  }

  /* the machine facts of a request of a batch: { after, section, from, into, no } */
  function factsOf(q) {
    const f = { after: null, section: null, from: null, into: null, no: null, fields: null, place: null, old_section: null, gone_section: null, link: null };
    if (ADDS.indexOf(q.kind) >= 0) {
      let j = null;
      try { j = JSON.parse(q.new_value); } catch (x) { fail('requestGroups', 'request ' + q.req_id + ' (' + q.kind + ') holds no place'); }
      const p = parsePlace(j.place);
      Object.assign(f, { after: p.after, section: p.section, from: j.from || null, no: p.step_no, fields: j.fields || {}, place: p, link: j.link || null });   /* 78c2: link */
    } else if (q.kind === 'Step moved') {
      const p = parsePlace(q.new_value);
      Object.assign(f, { after: p.after, section: p.section, no: p.step_no, place: p });
      try { f.old_section = parsePlace(q.old_value).section; } catch (x) { f.old_section = null; }   /* build 78c: the section it leaves */
    } else if (q.kind === 'Section retired') {
      f.gone_section = Number(q.target_id);
    } else if (GONE.indexOf(q.kind) >= 0) {
      f.no = String(q.old_value || '').split(' ')[0];
      const m = /\(([A-Za-z0-9]+-\d{4})\)\s*$/.exec(String(q.new_value || ''));
      if (q.kind === 'Steps clubbed' && m) { f.into = m[1]; }
    } else if (q.kind === 'Section added') {
      let j = null;
      try { j = JSON.parse(q.new_value); } catch (x) { fail('requestGroups', 'request ' + q.req_id + ' (Section added) holds no fields'); }
      f.fields = j.fields || {}; f.section = Number(q.target_id);
    }
    return f;
  }

  /* requestGroups(requests) → [{ gid, req_ids }]: the requests that tick together, Send by Send (part 3): a Field request alone (77), a club
     with the rows of the step it was clubbed into, a split with the step it came from, a step placed after a step added, split or moved in
     the same Send, a section added with the steps placed in it, a retired step with its retired sub-steps */
  function requestGroups(requests) {
    const list = (requests || []).slice().sort((a, b) => a.req_id - b.req_id);
    const facts = list.map(factsOf);
    const uf = unionFind(list.length);
    list.forEach(function (q, i) {
      const f = facts[i];
      list.forEach(function (x, j) {
        if (i === j || x.batch !== q.batch) { return; }
        const g = facts[j];
        if (q.kind === 'Steps clubbed' && f.into && x.target_table === 'steps' && String(x.target_id) === f.into) { uf.join(i, j); }
        if (q.kind === 'Step split' && f.from && x.target_table === 'steps' && String(x.target_id) === f.from) { uf.join(i, j); }
        if (PLACED.indexOf(q.kind) >= 0 && f.after && PLACED.indexOf(x.kind) >= 0 && String(x.target_id) === f.after) { uf.join(i, j); }
        if (PLACED.indexOf(q.kind) >= 0 && x.kind === 'Section added' && Number(x.target_id) === f.section) { uf.join(i, j); }
        if (GONE.indexOf(q.kind) >= 0 && GONE.indexOf(x.kind) >= 0 && g.no && f.no && String(f.no).indexOf(g.no + '.') === 0) { uf.join(i, j); }
        /* build 78c: a section retired with its steps' retires and the steps that leave it; a picture added with the step fields that name it */
        if (x.kind === 'Section retired' && GONE.indexOf(q.kind) >= 0 && f.no && String(f.no).indexOf(g.gone_section + '.') === 0) { uf.join(i, j); }
        if (x.kind === 'Section retired' && q.kind === 'Step moved' && f.old_section === g.gone_section) { uf.join(i, j); }
        /* build 78c2: the Use as rows of one Send tick together, with the other Field rows of their steps */
        if (q.kind === 'Field' && q.target_table === 'steps' && q.field === 'link_mode' && x.kind === 'Field' && x.target_table === 'steps' &&
          (x.field === 'link_mode' || String(x.target_id) === String(q.target_id))) { uf.join(i, j); }
        if (q.kind === 'Row added' && q.target_table === 'pictures' && x.kind === 'Field' && x.target_table === 'steps' &&
          String(x.new_value || '').indexOf('(' + q.target_id + ')') >= 0) { uf.join(i, j); }
      });
    });
    const out = [];
    list.forEach(function (q, i) {
      const root = uf.find(i);
      let g = out.find(x => x.root === root);
      if (!g) { g = { root: root, gid: 'g' + list[root].req_id, req_ids: [] }; out.push(g); }
      g.req_ids.push(q.req_id);
    });
    return out.map(g => ({ gid: g.gid, req_ids: g.req_ids }));
  }

  /* requestWords(tables, sopId, q) → { place, label, old, new, stale }: a request of a batch (not Field) in words, against the SOP now */
  function requestWords(tables, sopId, q) {
    const sop = SEL.sopOf(tables, sopId);
    const steps = empty(sop.current_rev) ? [] : SEL.stepsOf(tables, sop.sop_id, sop.current_rev).slice().sort(bySeq);
    const byKey = {};
    for (const s of steps) { byKey[s.key] = s; }
    const f = factsOf(q);
    /* a Key's number: the SOP's now, else the number a request of the same Send gives it */
    const noOf = function (key) {
      if (byKey[key]) { return byKey[key].step_no; }
      const o = (tables.requests || []).find(x => x.batch === q.batch && String(x.target_id) === key && ADDS.indexOf(x.kind) >= 0);
      return o ? factsOf(o).no : key;
    };
    const where = p => (p.after ? 'after ' + noOf(p.after) : 'first of section ' + p.section);
    if (ADDS.indexOf(q.kind) >= 0) {
      return { place: f.no, label: q.kind === 'Step split' ? 'Split from ' + noOf(f.from) : (f.link ? 'From ' + f.link.sop + ' ' + f.link.rev + ' · ' + f.link.mode + ' · ' : 'New step · ') + where(f.place), old: null,
        new: T.firstPart(f.fields.action) || null, stale: !!byKey[q.target_id] };
    }
    if (q.kind === 'Step moved') {
      const was = parsePlace(q.old_value);
      return { place: f.no, label: 'Move', old: where(was), new: where(f.place), stale: !byKey[q.target_id] || placeText(steps, q.target_id) !== q.old_value };
    }
    if (GONE.indexOf(q.kind) >= 0) {
      const words = String(q.old_value || '').split(' ').slice(1).join(' ') || null;
      const club = /^Clubbed into (\S+) \(/.exec(String(q.new_value || ''));
      return { place: f.no, label: club && q.kind === 'Steps clubbed' ? 'Clubbed into ' + club[1] : 'Retire', old: words,
        new: q.kind === 'Steps clubbed' ? null : 'retired: ' + q.new_value, stale: !byKey[q.target_id] };
    }
    if (q.kind === 'Section added') {
      const secs = empty(sop.current_rev) ? [] : SEL.sectionsOf(tables, sop.sop_id, sop.current_rev);
      return { place: 'Section ' + q.target_id, label: 'New section', old: null, new: f.fields.name === undefined ? null : f.fields.name,
        stale: secs.some(s => String(s.section) === String(q.target_id)) };
    }
    /* build 78c (spec/example_lists_78c.md part 4) */
    if (q.kind === 'Section retired') {
      const secs = empty(sop.current_rev) ? [] : SEL.sectionsOf(tables, sop.sop_id, sop.current_rev);
      const words = String(q.old_value || '').split(' ').slice(1).join(' ') || null;
      return { place: 'Section ' + q.target_id, label: 'Retire section', old: words, new: 'retired: ' + q.new_value, stale: !secs.some(s => String(s.section) === String(q.target_id)) };
    }
    if (ROWK.indexOf(q.kind) >= 0 && LIST_OF[q.target_table]) {
      const now = empty(sop.current_rev) ? null : listRowOf(tables, sop.sop_id, sop.current_rev, q.target_table, q.target_id);
      const place = listPlace(q.target_table, q.target_id);
      if (q.kind === 'Row added') {
        let j = null;
        try { j = JSON.parse(q.new_value); } catch (x) { fail('requestWords', 'request ' + q.req_id + ' (Row added) holds no fields'); }
        const r = Object.assign({}, j.fields || {});
        r[LIST_OF[q.target_table].id] = q.target_id;
        return { place: place, label: 'New row', old: null, new: listShown(q.target_table, r), stale: !!now };
      }
      const w = String(q.old_value || '');
      return { place: place, label: 'Remove', old: w.indexOf(place + ' ') === 0 ? w.slice(place.length + 1) : w, new: null, stale: !now };
    }
    /* build 94 (78c3): a note */
    if (q.kind === 'Note added') {
      let j = null;
      try { j = JSON.parse(q.new_value); } catch (x) { fail('requestWords', 'request ' + q.req_id + ' (Note added) holds no fields'); }
      const f = j.fields || {};
      const now = (tables.chart_notes || []).filter(n => n.sop_id === sop.sop_id && n.rev === sop.current_rev);
      return { place: notePlace(f), label: 'New note', old: null, new: f.text === undefined ? null : String(f.text), stale: now.some(n => n.status !== 'Deleted' && noteSame(n, f)) };
    }
    if (q.kind === 'Note done') {
      const n = (tables.chart_notes || []).find(x => x.sop_id === sop.sop_id && x.rev === sop.current_rev && String(x.note_id) === String(q.target_id));
      return { place: n ? notePlace(n) : 'Note ' + q.target_id, label: n ? 'Done · ' + cut(String(n.text || '')) : 'Done', old: 'Open', new: 'Done', stale: !n || n.status !== 'Open' };   /* the note's words: which note */
    }
    return fail('requestWords', 'request ' + q.req_id + ' is ' + q.kind + ', not a request of a batch');
  }

  /* applyStructure(tables, sopId, rev, requests, ctx) → { refusals } or { refusals: null, steps, sections, retired, history, renumbered, touched }:
     what an Accept writes for the steps and sections of a batch (part 4 steps 1 to 4): the retires, the sections added, the steps added, split
     and moved in the order asked, each section touched numbered (engine/number.js numberSection: old rows keep a number that fits, the new
     and moved ones take the next number at their place); ctx = { who, now, next_hist_id, reasons: { batch: reason } }. steps = the revision's
     steps in their new order (Seq, Hold, Class and Signed by follow in the edit's afterChange) */
  function applyStructure(tables, sopId, rev, requests, ctx) {
    E.checkCtx(ctx, 'applyStructure');
    const t = tables;
    const sop = SEL.sopOf(t, sopId);
    const orig = SEL.stepsOf(t, sopId, rev).slice().sort(bySeq);
    let steps = orig.map(s => copy(s));
    const secs = SEL.sectionsOf(t, sopId, rev);
    const mainRetired = (t.retired_keys || []).filter(r => r.sop_id === sopId);
    const reqs = (requests || []).filter(q => STRUCT.indexOf(q.kind) >= 0).slice().sort((a, b) => a.req_id - b.req_id);
    const reasonOf = q => (ctx.reasons && ctx.reasons[q.batch]) || ('Request ' + q.batch + ' by ' + q.asked_by + (empty(q.why) ? '' : ': ' + String(q.why).trim()));
    const day = String(ctx.now).slice(0, 10);
    const retired = [], added = [], kinds = {}, placedKeys = {}, touched = {}, fresh = {};
    const hist = [];
    const h = (q, over) => Object.assign({ at: ctx.now, who: ctx.who, sop_id: sopId, rev: rev, table: 'steps', old_value: null, reason: reasonOf(q) }, over);
    const noOfRef = q => String(q.old_value || '').split(' ')[0];
    /* 1. retires */
    for (const q of reqs.filter(x => GONE.indexOf(x.kind) >= 0)) {
      const s = steps.find(x => x.key === q.target_id);
      if (!s) { return refuse(noOfRef(q) + ' (' + q.target_id + ') is not in ' + rev + ' now: decline it.'); }
      steps = steps.filter(x => x.key !== q.target_id);
      touched[s.section] = true;
      retired.push({ key: s.key, sop_id: sopId, range_to: null, retired_in: rev, reason: q.new_value, source: 'Builder: ' + ctx.who + ' ' + day });
      hist.push(h(q, { row_id: s.key, field: 'row', new_value: 'retired: ' + s.step_no + ' ' + T.firstPart(s.action) + ' (' + s.key + ')' }));
    }
    /* 2. sections added */
    const newSecs = [];
    for (const q of reqs.filter(x => x.kind === 'Section added')) {
      const n = Number(q.target_id);
      if (secs.some(s => s.section === n) || newSecs.some(s => s.section === n)) { return refuse('Section ' + n + ' is in ' + rev + ' already: decline it.'); }
      const f = factsOf(q).fields;
      const row = { sop_id: sopId, rev: rev, section: n };
      for (const k of BATCH_SECTION) { row[k] = fieldValue('sections', k, f[k] === undefined ? null : f[k]); }
      row.source_ref = null;
      newSecs.push(row);
      hist.push(h(q, { table: 'sections', row_id: sopId + ' ' + rev + ' ' + n, field: 'row', new_value: 'added: ' + n + ' ' + (row.name === null ? '' : row.name) }));
    }
    /* 3. steps added, split and moved, in the order asked */
    const places = [];
    for (const q of reqs.filter(x => PLACED.indexOf(x.kind) >= 0)) {
      const f = factsOf(q), p = f.place, key = String(q.target_id);
      const name = p.step_no + ' (' + key + ')';
      let row;
      if (q.kind === 'Step moved') {
        row = steps.find(x => x.key === key);
        if (!row) { return refuse(parsePlace(q.old_value).step_no + ' (' + key + ') is not in ' + rev + ' now: decline it.'); }
        const now = orig.find(x => x.key === key) ? placeText(orig, key) : null;
        if (now !== q.old_value) {
          const was = parsePlace(q.old_value).step_no;
          return refuse(was + ' (' + key + ') moved since it was asked (now ' + whereOf(orig, orig.find(x => x.key === key)) + '): decline it or ask again.');
        }
        touched[row.section] = true;
        steps = steps.filter(x => x.key !== key);
        row.section = p.section;
      } else {
        if (steps.some(x => x.key === key)) { return refuse(name + ' is in ' + rev + ' already: decline it.'); }
        if (retiredRow(key, mainRetired)) { return refuse(name + ' was retired in ' + sopId + ': decline it.'); }
        if (!secs.some(s => s.section === p.section) && !newSecs.some(s => s.section === p.section)) { return refuse(name + ' goes in section ' + p.section + ', which is not in ' + rev + ': tick its group.'); }
        row = E.draftStep(sop, rev, p.section, null, key);
        for (const k of BATCH_STEP) { if (f.fields[k] !== undefined) { row[k] = E.coerce(k, f.fields[k]); } }
        if (f.link) {
          /* build 78c2 (spec/example_process_78c2.md part 4): a process SOP's step; a Standard one as the revision released now has it */
          const L = f.link;
          if (sop.sop_type === 'Process') { return refuse(name + ' follows ' + L.sop + ': a Process SOP cannot go inside a Process SOP: decline it.'); }
          if (L.mode !== 'Standard' && L.mode !== 'Revised') { return refuse(name + ': Use as is not Standard or Revised: decline it.'); }
          if (L.mode === 'Standard') {
            const rel = relOf(t, L.sop);
            if (!rel || rel.rev !== L.rev) { return refuse(L.sop + ' ' + L.rev + ' is not the released revision now (' + (rel ? rel.rev : 'none released') + '): decline it; the copy inserts ' + L.sop + ' again.'); }
            const ps = (t.steps || []).find(x => x.sop_id === L.sop && x.rev === L.rev && x.key === L.key);
            if (!ps) { return refuse(name + ': ' + L.sop + ' ' + L.rev + ' has no step ' + L.key + ': decline it.'); }
            const off = BATCH_STEP.find(k => txt(E.coerce(k, ps[k] === undefined ? null : ps[k])) !== txt(row[k]));
            if (off) { return refuse(name + ' is not as ' + L.sop + ' ' + L.rev + ' has it (' + (E.LABEL[off] || off) + '): decline it.'); }
          }
          Object.assign(row, { link_sop: L.sop, link_rev: L.rev, link_key: L.key, link_mode: L.mode });
        }
        E.derive(row);
        fresh[key] = true;
      }
      let at;
      if (p.after) {
        const a = steps.findIndex(x => x.key === p.after);
        if (a < 0) { return refuse(name + ' goes after ' + p.after + ', which is not in ' + rev + ': tick its group.'); }
        if (steps[a].section !== p.section) { return refuse(name + ' goes after ' + p.after + ', which is in section ' + steps[a].section + ' now: tick its group.'); }
        at = a + 1;
      } else {
        at = steps.findIndex(x => x.section === p.section);
        if (at < 0) { at = steps.length; while (at > 0 && steps[at - 1].section > p.section) { at--; } }
      }
      steps.splice(at, 0, row);
      kinds[key] = p.kind;
      placedKeys[key] = q;
      touched[p.section] = true;
      places.push({ q: q, key: key, kind: p.kind });
    }
    /* build 78c (spec/example_lists_78c.md part 5): a section retired, once its steps are retired or moved out: empty, and the last section(s) */
    const goneSecs = [];
    const goneReqs = reqs.filter(x => x.kind === 'Section retired');
    for (const q of goneReqs) {
      const n = Number(q.target_id);
      const sec = secs.find(x => x.section === n);
      if (!sec) { return refuse('Section ' + n + ' is not in ' + rev + ' now: decline it.'); }
      const left = steps.find(x => x.section === n);
      if (left) { return refuse('Section ' + n + ' still has ' + left.step_no + ' (' + left.key + '): tick its group or decline it.'); }
      goneSecs.push(n);
    }
    for (const n of goneSecs) {
      const kept = secs.map(x => x.section).concat(newSecs.map(x => x.section)).filter(x => goneSecs.indexOf(x) < 0);
      if (kept.some(x => x > n)) { return refuse('Section ' + n + ' is not the last section of ' + rev + ': decline it.'); }
    }
    for (const q of goneReqs) {
      const n = Number(q.target_id), sec = secs.find(x => x.section === n);
      delete touched[n];
      hist.push(h(q, { table: 'sections', row_id: sopId + ' ' + rev + ' ' + n, field: 'row', new_value: 'retired: ' + n + ' ' + (sec.name === null || sec.name === undefined ? '' : sec.name) }));
    }
    /* 4. the numbers of each section touched */
    const renumbered = [], olds = {};
    for (const s of orig) { olds[s.key] = s.step_no; }
    const touchedList = Object.keys(touched).map(Number).sort((a, b) => a - b);
    for (const n of touchedList) {
      const rows = steps.filter(x => x.section === n);
      const k = {};
      for (const r of rows) { if (kinds[r.key]) { k[r.key] = kinds[r.key]; } }
      const num = NU.numberSection(rows, k);
      if (num.refusals) {
        const first = rows.find(r => placedKeys[r.key]);
        const p = first ? factsOf(placedKeys[first.key]).place : null;
        return refuse((p ? p.step_no + ' (' + first.key + '): ' : 'Section ' + n + ': ') + num.refusals[0].message);
      }
      for (const r of rows) {
        const no = num.numbers[r.key];
        if (!fresh[r.key] && olds[r.key] !== undefined && olds[r.key] !== no) { renumbered.push({ key: r.key, old: olds[r.key], new: no }); }
        r.step_no = no;
      }
    }
    /* History of the places, with the numbers they took; then the numbers that changed */
    const numberNow = key => { const r = steps.find(x => x.key === key); return r ? r.step_no : key; };
    for (const pl of places) {
      const r = steps.find(x => x.key === pl.key), q = pl.q;
      if (q.kind === 'Step moved') {
        const o = orig.find(x => x.key === pl.key), oSec = orig.filter(x => x.section === o.section), oPred = oSec[oSec.indexOf(o) - 1];
        const nSec = steps.filter(x => x.section === r.section), nPred = nSec[nSec.indexOf(r) - 1];
        hist.push(h(q, { row_id: pl.key, field: 'row', old_value: o.step_no + (oPred ? ' after ' + oPred.step_no : ' first'),
          new_value: o.step_no + (nPred ? ' after ' + numberNow(nPred.key) : ' first of section ' + r.section) }));
        continue;
      }
      const from = factsOf(q).from;
      const lk = factsOf(q).link;
      const how = (q.kind === 'Step split' ? 'split from ' + (from ? numberNow(from) + ' (' + from + ')' : 'a step') + ' in a copy, request ' + q.req_id : 'from a copy, request ' + q.req_id) +
        (lk ? ' (' + lk.sop + ' ' + lk.rev + ', ' + lk.mode + ')' : '');   /* 78c2 */
      hist.push(h(q, { row_id: pl.key, field: 'row', new_value: 'added: ' + r.step_no + ' ' + T.firstPart(r.action) + ' (' + (pl.kind === 'sub' ? 'sub-step' : 'step') + ', key ' + pl.key + ': ' + how + ')' }));
    }
    const lastQ = reqs[reqs.length - 1];
    for (const m of renumbered) { hist.push(h(lastQ, { row_id: m.key, field: 'step_no', old_value: m.old, new_value: m.new })); }
    let id = ctx.next_hist_id;
    for (const x of hist) { x.hist_id = id++; }
    const ordered = hist.map(x => ({ hist_id: x.hist_id, at: x.at, who: x.who, sop_id: x.sop_id, rev: x.rev, table: x.table, row_id: x.row_id, field: x.field,
      old_value: x.old_value === undefined ? null : x.old_value, new_value: x.new_value, reason: x.reason }));
    return { refusals: null, steps: steps, sections: newSecs, sections_gone: goneSecs, retired: retired, history: ordered, renumbered: renumbered,
      touched: touchedList.map(n => ({ section: n, keys: steps.filter(x => x.section === n).map(x => x.key) })) };
  }

  /* applyLists(tables, sopId, rev, requests, ctx) → { refusals } or { refusals: null, tables, history }: build 78c (spec/example_lists_78c.md
     part 5 step 6): what an Accept writes for the list requests of a batch (Row added, Row removed, a Field of a list), in the order asked,
     History as a list edit writes it (engine/lists.js: "added: <words>", "removed: <words>", the field), row_id "<SOP> <rev> <number>";
     ctx = { who, now, next_hist_id, reasons: { batch: reason } }; tables = the list tables that changed, whole */
  function applyLists(tables, sopId, rev, requests, ctx) {
    E.checkCtx(ctx, 'applyLists');
    const t = tables;
    const reqs = (requests || []).filter(isListRequest).slice().sort((a, b) => a.req_id - b.req_id);
    const reasonOf = q => (ctx.reasons && ctx.reasons[q.batch]) || ('Request ' + q.batch + ' by ' + q.asked_by + (empty(q.why) ? '' : ': ' + String(q.why).trim()));
    const out = {}, hist = [];
    let id = ctx.next_hist_id;
    const h = (q, over) => hist.push(Object.assign({ hist_id: id++, at: ctx.now, who: ctx.who, sop_id: sopId, rev: rev, table: q.target_table, row_id: listRowId(q.target_table, sopId, rev, q.target_id),
      field: 'row', old_value: null, new_value: null, reason: reasonOf(q) }, over));
    for (const q of reqs) {
      const l = LIST_OF[q.target_table];
      const rows = out[l.table] || (t[l.table] || []).slice();
      const at = rows.findIndex(r => r.sop_id === sopId && r.rev === rev && String(r[l.id]) === String(q.target_id));
      const place = listPlace(l.table, q.target_id);
      if (q.kind === 'Row added') {
        if (at >= 0) { return refuse(place + ' is in ' + rev + ' already: decline it.'); }
        let j = null;
        try { j = JSON.parse(q.new_value); } catch (x) { fail('applyLists', 'request ' + q.req_id + ' (Row added) holds no fields'); }
        const idDef = TYPESX.tables[l.table].fields.find(f => f.name === l.id);
        const row = { sop_id: sopId, rev: rev };
        row[l.id] = idDef.type === 'int' ? Number(q.target_id) : String(q.target_id);
        for (const f of l.fields) { row[f] = j.fields && j.fields[f] !== undefined ? j.fields[f] : null; }
        rows.push(row);
        h(q, { new_value: 'added: ' + listWords(l.table, row) });
      } else if (at < 0) {
        return refuse(place + ' is not in ' + rev + ' now: decline it.');
      } else if (q.kind === 'Row removed') {
        h(q, { new_value: 'removed: ' + listWords(l.table, rows[at]) });
        rows.splice(at, 1);
      } else {
        if (l.fields.indexOf(q.field) < 0) { fail('applyLists', q.field + ' is not a field of ' + l.table + ' a request changes'); }
        const was = rows[at], next = Object.assign({}, was);
        next[q.field] = listValue(l.table, q.field, q.new_value === undefined ? null : q.new_value);
        rows[at] = next;
        h(q, { field: q.field, old_value: listText(l.table, q.field, was[q.field]), new_value: listText(l.table, q.field, next[q.field]) });
      }
      out[l.table] = rows;
    }
    return { refusals: null, tables: out, history: hist };
  }

  /* applyNotes(tables, sopId, rev, requests, ctx) → { refusals } or { refusals: null, chart_notes, history, next_note_id }: build 94, the job 78c3
     (spec/example_notes_78c3.md part 4): what an Accept writes for the notes of a batch, in the order asked: a Note added becomes a new Open
     note of the main SOP's revision (the next note number, written by the one who accepts, the copy's words and place); a Note done makes the
     main SOP's note Done (closed by the one who accepts). History as a note edit writes it; ctx = { who, now, next_hist_id, next_note_id, reasons } */
  function applyNotes(tables, sopId, rev, requests, ctx) {
    E.checkCtx(ctx, 'applyNotes');
    const reqs = (requests || []).filter(q => NOTE_KINDS.indexOf(q.kind) >= 0).slice().sort((a, b) => a.req_id - b.req_id);
    if (reqs.length && !isInt(ctx.next_note_id)) { fail('applyNotes', 'ctx.next_note_id (the next note number) is missing'); }
    const reasonOf = q => (ctx.reasons && ctx.reasons[q.batch]) || ('Request ' + q.batch + ' by ' + q.asked_by + (empty(q.why) ? '' : ': ' + String(q.why).trim()));
    let notes = (tables.chart_notes || []).slice(), hid = ctx.next_hist_id, nid = ctx.next_note_id;
    const hist = [];
    const h = (q, over) => hist.push(Object.assign({ hist_id: hid++, at: ctx.now, who: ctx.who, sop_id: sopId, rev: rev, table: 'chart_notes', old_value: null, reason: reasonOf(q) }, over));
    for (const q of reqs) {
      if (q.kind === 'Note added') {
        let j = null;
        try { j = JSON.parse(q.new_value); } catch (x) { fail('applyNotes', 'request ' + q.req_id + ' (Note added) holds no fields'); }
        const f = j.fields || {};
        const same = notes.find(n => n.sop_id === sopId && n.rev === rev && n.status !== 'Deleted' && noteSame(n, f));
        if (same) { return refuse('Note ' + same.note_id + ' of ' + sopId + ' says the same already: decline it.'); }
        const row = { note_id: nid++, sop_id: sopId, rev: rev };
        for (const k of NOTE_FIELDS) { row[k] = f[k] === undefined ? null : f[k]; }
        Object.assign(row, { status: 'Open', written_by: ctx.who, written_at: ctx.now, closed_by: null, closed_at: null });
        notes.push(row);
        h(q, { row_id: row.note_id + ' ' + rev, field: 'row', new_value: 'added: ✎ ' + row.note_id + ' ' + row.text + ' (' + notePlace(row) + '; from a copy, request ' + q.req_id + ')' });
      } else {
        const at = notes.findIndex(n => n.sop_id === sopId && n.rev === rev && String(n.note_id) === String(q.target_id));
        if (at < 0) { return refuse('Note ' + q.target_id + ' is not in ' + rev + ' now: decline it.'); }
        if (notes[at].status !== 'Open') { return refuse('Note ' + q.target_id + ' is ' + notes[at].status + ' now, not Open: decline it.'); }
        notes[at] = Object.assign({}, notes[at], { status: 'Done', closed_by: ctx.who, closed_at: ctx.now });
        h(q, { row_id: notes[at].note_id + ' ' + rev, field: 'status', old_value: 'Open', new_value: 'Done' });
      }
    }
    return { refusals: null, chart_notes: notes, history: hist, next_note_id: nid };
  }

  /* retiredNeeds(tables, sopId, rev, numbers) → null or [{ field: 'form', message }]: build 78c (part 5 step 7): after the fields of an Accept,
     no section left in the revision needs a retired section (its Needs sections or Wait after) */
  function retiredNeeds(tables, sopId, rev, numbers) {
    const gone = (numbers || []).map(Number);
    if (!gone.length) { return null; }
    const left = SEL.sectionsOf(tables, sopId, rev).filter(s => gone.indexOf(s.section) < 0).sort((a, b) => a.section - b.section);
    for (const s of left) {
      const needs = Array.isArray(s.needs_sections) ? s.needs_sections.map(Number) : (empty(s.needs_sections) ? [] : String(s.needs_sections).split(/[,|]/).map(x => Number(x.trim())));
      const n = gone.find(g => needs.indexOf(g) >= 0 || Number(s.wait_after) === g);
      if (n !== undefined) { return [{ field: 'form', message: 'Section ' + s.section + ' needs section ' + n + ': decline it, or send section ' + s.section + '\'s Needs too.' }]; }
    }
    return null;
  }

  return { copyBatch, batchRequests, requestGroups, requestWords, applyStructure, applyLists, applyNotes, retiredNeeds, NOTE_KINDS, placeText, parsePlace, fieldValue, isListRequest, listText, listValue, listPlace,
    listLabel, listRowOf, BATCH_STEP, BATCH_STEP_80C2, BATCH_SECTION, BATCH_SECTION_80C2, STRUCT, LIST_BATCH };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_BATCH;
