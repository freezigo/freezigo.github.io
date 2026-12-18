/* SOP Builder logic pieces for who changes what (spec/example_rights.md, build 50; Samrat 2026-11-14: "any one login in can view
   any sop but only can change in their own copy"): ownerOf (who saved a copy), rightsOf (what the name at the top may do on one SOP or
   copy, and the line that says why not), checkSave (the History rows of one save, checked before it is written). Nobody changes the
   good version directly: a change is made in your own copy and Make this the good version brings it in; on the good version only
   the Values Needed, the sign-offs, the floor trial walks, the release, Done or Open again on a note and the shared lists (Glossary,
   Gauges) change. Pure. Classic script (global ENGINE_RIGHTS); module in Node. Answer key: tests/golden28.js. */
const ENGINE_RIGHTS = (function () {
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const empty = v => v === null || v === undefined || String(v).trim() === '';
  const norm = v => String(v === null || v === undefined ? '' : v).trim().toLowerCase();
  const isCopy = sop => !!sop && !empty(sop.copy_of);
  /* the tables that every SOP shares: changed from a good version, any time (build 33) */
  const SHARED = ['glossary', 'gauges', 'defects'];   /* build 79c2: the Defects list (its Gujarati names) */
  /* what a save may write on a good version besides a release, a copy made the good version and a new SOP's first revision */
  const GOOD_TABLES = ['values_needed', 'validation_log', 'revision_history'];
  const SIGN_FIELDS = ['status', 'checked_by', 'checked_date', 'approved_by', 'approved_date', 'release_note'];
  const NOTE_STATES = ['Open', 'Done'];

  /* build 75: "(About tab)" (build 74 renamed the Header tab About), with the database step of build 75: the database's sop_check_save
     and sop_check_changes say the same words (tools/online_sql.js; tools/edit_check.js compares the two) */
  /* build 78 (spec/example_batch_78.md part 6): Make this the good version is gone; a copy's changes reach its main SOP as a batch (Final change,
     Send); the database step of 78 says the same words */
  const goodLine = id => id + ' is the main SOP: change it in your own copy, then Final change and Send.';
  const BATCH_ONLY = 'Make this the good version is gone: send the copy\'s changes with Final change.';
  const otherLine = owner => 'This copy is ' + owner + '\'s: only ' + owner + ' changes it. Save a copy to work on your own.';

  /* ownerOf(tables, sopId) → who owns a copy: its owner field (contract 1.6, build 51), else the name on its "added: copy" History row
     (Save a copy, build 39; the copies saved before 1.6), else null; a good version has no owner */
  function ownerOf(tables, sopId) {
    const sop = (tables.sops || []).find(s => s.sop_id === sopId);
    if (sop && !isCopy(sop)) { return null; }
    if (sop && !empty(sop.owner)) { return String(sop.owner).trim(); }
    const h = (tables.history || []).find(x => x.sop_id === sopId && x.table === 'sops' && x.row_id === sopId && x.field === 'row' && /^added: copy /.test(String(x.new_value || '')));
    return h && !empty(h.who) ? String(h.who).trim() : null;
  }

  /* rightsOf(tables, sopId, who) → { kind, owner, can_change, read_only, lock_text, tag }: kind good (nobody changes it directly), own
     copy, other copy (read only; build 66: but its notes, noteOk), or copy (owner not known: anyone changes it) */
  function rightsOf(tables, sopId, who) {
    const sop = SEL.sopOf(tables, sopId);
    if (!isCopy(sop)) { return { kind: 'good', owner: null, can_change: false, read_only: false, lock_text: goodLine(sop.sop_id), tag: 'Good version: change it through a copy' }; }
    const owner = ownerOf(tables, sop.sop_id);
    if (owner === null) { return { kind: 'copy', owner: null, can_change: true, read_only: false, lock_text: null, tag: 'Copy (owner not known)' }; }
    if (norm(owner) === norm(who)) { return { kind: 'own copy', owner: owner, can_change: true, read_only: false, lock_text: null, tag: 'Your copy' }; }
    return { kind: 'other copy', owner: owner, can_change: false, read_only: true, lock_text: otherLine(owner), tag: owner + '\'s copy: read only' };
  }

  /* a History row a save may write on a good version */
  function goodOk(r) {
    if (GOOD_TABLES.indexOf(r.table) >= 0) { return true; }
    if (r.table === 'requests') { return true; }   /* build 77 (spec/example_requests_77.md): a request sent or decided (who decides: the page and the database) */
    if (r.table === 'sop_revisions') { return SIGN_FIELDS.indexOf(r.field) >= 0 || /^accepted item \d+$/.test(String(r.field)); }
    if (r.table === 'chart_notes') { return r.field === 'status' && NOTE_STATES.indexOf(r.old_value) >= 0 && NOTE_STATES.indexOf(r.new_value) >= 0; }
    if (r.table === 'sops') { return r.field === 'card_photo'; }   /* build 75 (contract 1.8): any editor sets the card photo of a main SOP */
    return false;
  }
  /* build 66 (spec/example_notes_list.md part 1): a note in another person's copy: anyone adds one, turns one Done or Open again;
     the writer changes or deletes their own; nothing else there */
  function noteOk(tables, r, who) {
    if (r.table !== 'chart_notes') { return false; }
    if (r.field === 'status' && NOTE_STATES.indexOf(r.old_value) >= 0 && NOTE_STATES.indexOf(r.new_value) >= 0) { return true; }
    if (r.field === 'row' && empty(r.old_value) && /^added: /.test(String(r.new_value || ''))) { return true; }
    const m = /^(\d+) (.+)$/.exec(String(r.row_id || ''));
    const note = m ? (tables.chart_notes || []).find(n => String(n.note_id) === m[1] && n.rev === m[2] && n.sop_id === r.sop_id) : null;
    return !!note && norm(note.written_by) === norm(who);
  }
  const PROMOTED = /^removed: copy .*, now (Rev \d+) of (.+)$/;
  /* build 78c: the lists a copy's batch carries (engine/batch.js LIST_BATCH) */
  const BATCH_LISTS = ['safety_items', 'materials', 'tools', 'worked_examples', 'ref_tables', 'pictures'];

  /* checkSave(tables, rows, who, after) → null, or [{ field: 'form', message }] (each line once): tables = before the save, rows = the History
     rows the save writes. A release passes whole (it may write into the main SOPs and copies that use a process SOP, build 31); Make
     this the good version and Delete this copy pass for the copy's owner only; Save a copy passes for anyone; a new SOP's first
     revision passes; then each row: no SOP or a shared list passes, a copy passes for its owner, a good version for the rows of goodOk
     and (build 77) the rows of a request the save accepts (after = the tables after the save; without it, as before) */
  /* build 77 (spec/example_requests_77.md part 7): the History row_id of the row a request names */
  function reqRowId(q) {
    if (q.target_table === 'sections') { return q.sop_id + ' ' + q.rev + ' ' + q.target_id; }
    if (q.target_table === 'sops') { return q.sop_id; }
    if (q.target_table === 'sop_revisions') { return q.sop_id + ' ' + q.rev; }
    return String(q.target_id);
  }
  function checkSave(tables, rows, who, after) {
    if (!Array.isArray(rows) || !rows.length) { return null; }
    /* build 77: after = the tables after the save; the requests it accepts (Accepted now, not before) open their rows of a main SOP: the
       field each names, with its new value, and Edited in (the mark an edit sets) */
    const was = {};
    for (const q of tables.requests || []) { was[q.req_id] = q.status; }
    const now = after && Array.isArray(after.requests) ? after.requests : [];
    const acc = now.filter(q => q.status === 'Accepted' && was[q.req_id] !== 'Accepted');
    /* build 77b (spec/example_live_77b.md part 8): a live edit (Live now, or Accepted at once by an approver) opens its row the same way; a
       live edit declined now (Live before) opens its row for the old value */
    const live = now.filter(q => q.status === 'Live' && was[q.req_id] !== 'Live');
    const dec = now.filter(q => q.status === 'Declined' && was[q.req_id] === 'Live');
    const val = v => (v === undefined ? null : v);
    const names = (q, r) => q.sop_id === r.sop_id && q.target_table === r.table && reqRowId(q) === String(r.row_id) && q.field === r.field;
    /* build 78 (spec/example_batch_78.md part 7.5): an Accept of a step's or a section's structure (a request that is not Field) writes the
       rows of that SOP's steps and sections (added, retired, moved, their numbers) and may turn a Listed SOP Built */
    const shaped = acc.filter(q => q.kind !== undefined && q.kind !== 'Field');
    const covered = r => acc.concat(live).some(q => names(q, r) && val(q.new_value) === val(r.new_value)) ||
      dec.some(q => names(q, r) && val(q.old_value) === val(r.new_value)) ||
      (r.table === 'sops' && r.field === 'edited_in' && acc.some(q => q.sop_id === r.sop_id)) ||
      ((r.table === 'steps' || r.table === 'sections') && shaped.some(q => q.sop_id === r.sop_id && q.rev === r.rev)) ||
      (r.table === 'sops' && r.field === 'status' && r.old_value === 'Listed' && r.new_value === 'Built' && shaped.some(q => q.sop_id === r.sop_id)) ||
      /* build 78c (spec/example_lists_78c.md part 5): a list row of a main SOP, when the save accepts a request on that revision naming that list */
      (BATCH_LISTS.indexOf(r.table) >= 0 && acc.some(q => q.sop_id === r.sop_id && q.rev === r.rev && q.target_table === r.table)) ||
      /* build 94, the job 78c3: a note of a main SOP, when the save accepts a note request on that revision */
      (r.table === 'chart_notes' && acc.some(q => q.sop_id === r.sop_id && q.rev === r.rev && q.target_table === 'chart_notes'));
    if (rows.some(r => r.table === 'sop_revisions' && r.field === 'status' && r.new_value === 'Released')) { return null; }
    const sopOf = id => tables.sops.find(s => s.sop_id === id) || null;
    const nameOf = id => { const s = sopOf(id); return s && !empty(s.copy_name) ? s.copy_name : id; };
    const freed = {};
    for (const r of rows) {
      if (r.table !== 'sops' || r.field !== 'row' || empty(r.sop_id)) { continue; }
      const v = String(r.new_value || '');
      const m = PROMOTED.exec(v);
      if (m) { return [{ field: 'form', message: 'Not saved: ' + BATCH_ONLY }]; }   /* build 78: a copy made the good version, by anyone */
      if (/^removed: copy /.test(v)) {
        const owner = ownerOf(tables, r.sop_id);
        if (owner !== null && norm(owner) !== norm(who)) {
          return [{ field: 'form', message: 'Not saved: Only ' + owner + (m ? ' makes copy ' + nameOf(r.sop_id) + ' the good version.' : ' deletes copy ' + nameOf(r.sop_id) + '.') }];
        }
        freed[r.sop_id] = true;
        if (m) { freed[m[2]] = true; }
      } else if (/^added: copy /.test(v)) { freed[r.sop_id] = true; }
    }
    /* build 78b2 (spec/example_rev_78b2.md part 3): the next revision of a main SOP whose current revision is Released, made by Samrat or Raj
       (the database checks the approve role and that it is a plain copy of the Released revision) */
    const removed = {};
    for (const r of rows) {
      if (r.table === 'sops' && r.field === 'row' && /^removed: copy /.test(String(r.new_value || ''))) { removed[String(r.new_value).replace(/^removed: copy /, '')] = true; }
    }
    const approver = ['samrat', 'raj'].indexOf(norm(String(who || '').trim().split(/\s+/)[0])) >= 0;
    for (const r of rows) {
      const m = r.table === 'sop_revisions' && r.field === 'row' ? /^added: (Rev \d+) from (Rev \d+)$/.exec(String(r.new_value || '')) : null;
      const sop = m ? sopOf(r.sop_id) : null;
      if (sop && !isCopy(sop) && sop.current_rev === m[2] && approver) {
        const rv = (tables.sop_revisions || []).find(x => x.sop_id === sop.sop_id && x.rev === m[2]);
        if (rv && rv.status === 'Released') { freed[sop.sop_id] = true; }
      }
    }
    /* build 78b2 (part 1): Delete this copy names the main SOP's retired Key of each step of the copy's own */
    const delOk = r => r.table === 'retired_keys' && r.field === 'row' && empty(r.old_value) &&
      (function () { const m2 = /^retired: made in copy (.+); the copy was deleted$/.exec(String(r.new_value || '')); return !!m2 && !!removed[m2[1]]; })();
    const out = [];
    const say = line => { const message = 'Not saved: ' + line; if (!out.some(x => x.message === message)) { out.push({ field: 'form', message: message }); } };
    for (const r of rows) {
      const id = r.sop_id;
      if (empty(id) || freed[id] || SHARED.indexOf(r.table) >= 0 || delOk(r)) { continue; }
      const sop = sopOf(id);
      if (!sop || empty(sop.current_rev)) { continue; }   /* a new SOP: its first revision */
      if (isCopy(sop)) {
        const rt = rightsOf(tables, id, who);
        if (!rt.can_change && !noteOk(tables, r, who)) { say(rt.lock_text); }
        continue;
      }
      if (!goodOk(r) && !covered(r)) { say(goodLine(id)); }
    }
    return out.length ? out : null;
  }

  return { ownerOf, rightsOf, checkSave };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_RIGHTS;
