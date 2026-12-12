/* SOP Builder logic pieces for the Live edits page (/sop/live/, build 82, spec/example_live_floor_82.md; Vishal 11 Dec 2026 01:07 to 01:13
   IST, FROM_UI_CHAT_11DEC.md part 4): the SOPs on the floor (lvSops), their steps (lvSteps), the short form in two levels (lvForm), what a
   save sends (lvChanges), which removal waits for Samrat or Raj (lvWaitsRemove), a request in words (lvRowText) and the list "Live edits
   to confirm" (lvConfirm). The database writes and checks the same rules (tools/live_floor_sql.js); these pieces only show them. Pure: the
   tables come in. Classic script (global ENGINE_LIVE_FLOOR); module in Node. Answer key: tests/golden71.js. */
const ENGINE_LIVE_FLOOR = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const FM = (typeof ENGINE_FORMS !== 'undefined') ? ENGINE_FORMS : require('./forms.js');
  const empty = T.empty;
  const txt = E.asText;
  const first = v => (empty(v) ? '' : String(v).trim().split(/\s+/)[0].toLowerCase());
  const show = v => (v === null || v === undefined || v === '' ? '(empty)' : String(v));
  const cut = v => (String(v).length > 60 ? String(v).slice(0, 50).replace(/\s+$/, '') + '…' : String(v));
  const bySeq = (a, b) => (Number(a.seq) - Number(b.seq)) || String(a.key).localeCompare(String(b.key));
  /* the fields of a step a live edit changes (tools/live_floor_sql.js LIVE_STEP_FIELDS), in the form's order: the two of level 1 first */
  const FIRST = ['action', 'action_gu'];
  const MORE = ['check', 'check_gu', 'if_fail', 'why', 'warning', 'tool', 'material', 'gauge_id', 'min', 'max', 'unit', 'limit_status', 'skip_if', 'repeat_count',
    'photo_ref', 'photo_required', 'est_min', 'remark', 'action_hi', 'check_hi', 'if_fail_gu', 'if_fail_hi', 'warning_gu', 'warning_hi', 'tool_gu', 'tool_hi'];   /* 84b: the texts of 1.15 */
  const LIMITS = ['min', 'max', 'limit_status'];
  const WAITS_WHEN_EMPTIED = ['check', 'warning', 'if_fail'];
  const parseJson = v => { try { return JSON.parse(v); } catch (e) { return null; } };

  /* lvSops(tables) → [{ sop_id, rev, title }]: the main SOPs whose current revision is on the floor (Released), by SOP ID */
  function lvSops(tables) {
    const out = [];
    for (const s of tables.sops || []) {
      if (!empty(s.copy_of) || empty(s.current_rev)) { continue; }
      const r = (tables.sop_revisions || []).find(x => x.sop_id === s.sop_id && x.rev === s.current_rev);
      if (r && r.status === 'Released') { out.push({ sop_id: s.sop_id, rev: s.current_rev, title: s.title || '' }); }
    }
    return out.sort((a, b) => a.sop_id.localeCompare(b.sop_id));
  }

  /* lvSteps(tables, sopId) → the steps of its current revision in order: { key, step_no, section, step_type, hold, action, action_gu, live }
     live = 'Waiting' when a waiting live edit names the step, else 'Live' when one waits to be confirmed, else null */
  function lvSteps(tables, sopId) {
    const sop = (tables.sops || []).find(s => s.sop_id === sopId);
    if (!sop || empty(sop.current_rev)) { return []; }
    const reqs = (tables.requests || []).filter(q => q.sop_id === sopId && q.rev === sop.current_rev && (q.status === 'Live' || q.status === 'Waiting'));
    const mark = function (key) {
      const mine = reqs.filter(q => q.target_table === 'steps' && (q.target_id === key || (q.kind === 'Step added' && (parseJson(q.new_value) || {}).after === key)));
      if (mine.some(q => q.status === 'Waiting')) { return 'Waiting'; }
      return mine.length ? 'Live' : null;
    };
    return (tables.steps || []).filter(s => s.sop_id === sopId && s.rev === sop.current_rev).sort(bySeq).map(s => ({
      key: s.key, step_no: s.step_no, section: s.section, step_type: s.step_type, hold: s.hold, action: s.action, action_gu: empty(s.action_gu) ? null : s.action_gu, live: mark(s.key) }));
  }

  /* lvForm(step) → { first, more }: the fields of the live form, each { field, label, value (as text), note, example }; the limits only for a
     Reading or Hold step (spec part 3: two levels, as 78d2) */
  function lvForm(step) {
    const row = f => { const n = FM.formNote('steps', f); return { field: f, label: E.LABEL[f], value: txt(step[f]), note: n.note, example: n.example }; };
    const lim = step.step_type === 'Reading' || step.step_type === 'Hold';
    return { first: FIRST.map(row), more: MORE.filter(f => lim || LIMITS.indexOf(f) < 0).map(row) };
  }

  /* lvChanges(step, typed) → { values, waits }: only the fields whose text differs from the step's (empty = ''); waits when a Check, a
     Warning or an If fail is emptied (the database's private.sop_live_guarded) */
  function lvChanges(step, typed) {
    const values = {};
    let waits = false;
    for (const f of Object.keys(typed || {})) {
      const t = typed[f] === null || typed[f] === undefined ? '' : String(typed[f]).trim();
      const was = txt(step[f]);
      if ((was === null ? '' : was.trim()) === t) { continue; }
      values[f] = t;
      if (WAITS_WHEN_EMPTIED.indexOf(f) >= 0 && t === '' && !empty(was)) { waits = true; }
    }
    return { values: values, waits: waits };
  }

  /* lvWaitsRemove(step) → true when removing the step waits for Samrat or Raj: a hold, a reading, a check (every Action part starts with
     Check or Inspect), a step of section 1 (Safety and PPE) or a step with a Warning (the skill: a hold, a check or a safety item) */
  function lvWaitsRemove(step) {
    if (step.step_type === 'Reading' || step.step_type === 'Hold' || (!empty(step.hold) && step.hold !== 'N')) { return true; }
    if (Number(step.section) === 1 || !empty(step.warning)) { return true; }
    const parts = String(step.action || '').split('\n').map(l => l.replace(/^\s*[ivx]+\.\s*/i, '').trim()).filter(Boolean);
    return parts.length > 0 && parts.every(l => /^(check|inspect)\b/i.test(l));
  }

  /* lvRowText(q, tables) → one request in words: "9.5 Max: 1295 → 1300", "New step under 9.5: ...", "Step 3.8 removed: ..." */
  function lvRowText(q, tables) {
    if (q.kind === 'Step added') {
      const j = parseJson(q.new_value) || {};
      return 'New step ' + (j.place || '') + ': ' + (((j.fields || {}).action) || '');
    }
    if (q.kind === 'Step retired') {
      const j = parseJson(q.old_value) || {};
      return 'Step ' + (j.step_no || q.target_id) + ' removed: ' + (j.action || '');
    }
    const s = (tables.steps || []).find(x => x.sop_id === q.sop_id && x.rev === q.rev && x.key === q.target_id);
    return (s ? s.step_no : q.target_id) + ' ' + (E.LABEL[q.field] || q.field) + ': ' + cut(show(q.old_value)) + ' → ' + cut(show(q.new_value));
  }

  const WHEN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const whenOf = at => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(at || '')); return m ? Number(m[3]) + ' ' + WHEN[Number(m[2]) - 1] + ' ' + m[4] + ':' + m[5] : ''; };

  /* lvConfirm(tables, me) → { others, mine }: the live edits waiting (Live or Waiting), by Send, the newest first: { batch, sop_id, rev, by, when,
     why, status, rows (in words), can, line }. others = another's (can: me may Accept or Decline it; a Waiting one only Samrat or Raj);
     mine = my own (another of the four decides them) */
  function lvConfirm(tables, me) {
    const roles = (me && me.roles) || [];
    const approve = roles.indexOf('approve') >= 0, edit = approve || roles.indexOf('edit') >= 0;
    const sends = [];
    for (const q of (tables.requests || []).filter(x => x.status === 'Live' || x.status === 'Waiting').sort((a, b) => a.req_id - b.req_id)) {
      let s = sends.find(x => x.batch === q.batch);
      if (!s) {
        s = { batch: q.batch, sop_id: q.sop_id, rev: q.rev, by: q.asked_by, at: q.asked_at, when: whenOf(q.asked_at), why: empty(q.why) ? null : q.why, status: q.status, rows: [] };
        sends.push(s);
      }
      if (q.status === 'Waiting') { s.status = 'Waiting'; }
      s.rows.push(lvRowText(q, tables));
    }
    sends.sort((a, b) => String(b.at).localeCompare(String(a.at)) || (b.batch - a.batch));
    const others = [], mine = [];
    for (const s of sends) {
      if (me && first(s.by) === first(me.name)) { mine.push(Object.assign(s, { can: false, line: s.status === 'Waiting' ? 'Waits for Raj or Samrat.' : 'Another of the four accepts it.' })); continue; }
      const can = s.status === 'Waiting' ? approve : edit;
      others.push(Object.assign(s, { can: can, line: can ? null : (s.status === 'Waiting' ? 'Waits for Raj or Samrat.' : 'Only Divyal, Samrat, Raj or Vishal decides.') }));
    }
    return { others: others, mine: mine };
  }

  return { lvSops, lvSteps, lvForm, lvChanges, lvWaitsRemove, lvRowText, lvConfirm, FIRST, MORE };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_LIVE_FLOOR;
