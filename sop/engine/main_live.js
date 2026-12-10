/* SOP Builder main engine for the live edits on a released revision (build 77b, spec/example_live_77b.md): a manager, not a worker. It
   calls the live pieces (engine/live.js) and passes their results along: saveLive (one live edit: the row written at once with its request
   rows), checkGujaratiLive ("(draft)" off a step's Gujarati line as a live edit), acceptLive and declineLive (the Requests tab's live group).
   Nothing here reads the clock, files or settings. Classic script (global ENGINE_LIVE_MAIN); module in Node. */
const ENGINE_LIVE_MAIN = (function () {
  const LV = (typeof ENGINE_LIVE !== 'undefined') ? ENGINE_LIVE : require('./live.js');
  const RQ = (typeof ENGINE_REQUESTS !== 'undefined') ? ENGINE_REQUESTS : require('./requests.js');
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  function need(input, names, place) {
    if (!input) { throw new Error('engine.' + place + ': no input'); }
    for (const n of names) { if (input[n] === undefined) { throw new Error('engine.' + place + ': input needs ' + names.join(', ') + ' (' + n + ' missing)'); } }
  }
  const KEYS = { steps: ['sop_id', 'key', 'rev'], sections: ['sop_id', 'rev', 'section'], values_needed: ['vn_id'] };
  /* the tables to write after a live edit or a Decline: the rows changed, the requests and History */
  function written(t, rows, requests, history) {
    const tables = { requests: SEL.mergeRows(t.requests || [], requests, ['req_id']), history: t.history.concat(history) };
    for (const r of rows) { tables[r.table] = SEL.mergeRows(tables[r.table] || t[r.table], [r.row], KEYS[r.table]); }
    return tables;
  }

  /* saveLive({ tables, sop_id, table, id, values, ids, ctx, me, online }) → { refusals } or { refusals: null, live, accepted, new_history,
     tables }: one live edit (LV.liveRow); Live for an approver too since build 82 (guess 57 changed: another of the four accepts it) */
  function saveLive(input) {
    need(input, ['tables', 'sop_id', 'table', 'id', 'values', 'ids', 'ctx', 'me', 'online'], 'saveLive');
    const t = input.tables;
    const approver = RQ.approverOf(input.me, input.online);
    const r = LV.liveRow(t, input.sop_id, { table: input.table, id: input.id, values: input.values }, input.ids, input.ctx, approver);
    if (r.refusals) { return { refusals: r.refusals }; }
    return { refusals: null, live: r.requests.length, accepted: false, new_history: r.history, tables: written(t, [{ table: r.table, row: r.row }], r.requests, r.history) };
  }
  /* checkGujaratiLive({ tables, sop_id, key, ids, ctx, me, online }) → saveLive of the Gujarati line without its "(draft)" mark */
  function checkGujaratiLive(input) {
    need(input, ['tables', 'sop_id', 'key', 'ids', 'ctx', 'me', 'online'], 'checkGujaratiLive');
    const sop = SEL.sopOf(input.tables, input.sop_id);
    const step = sop.current_rev ? SEL.stepsOf(input.tables, sop.sop_id, sop.current_rev).find(s => s.key === input.key) : null;
    if (!step) { throw new Error('engine.checkGujaratiLive: ' + input.sop_id + ' ' + (sop.current_rev || '') + ' has no step with key ' + input.key); }
    /* build 80c2: the Gujarati Check (check_gu) too, when it is a draft */
    const off = {};
    for (const f of ['action_gu', 'check_gu']) { if (T.guDraft(step[f])) { off[f] = T.guChecked(step[f]); } }
    if (!Object.keys(off).length) {
      if (T.empty(step.action_gu)) { return { refusals: [{ field: 'action_gu', message: 'Step ' + step.step_no + ' has no Gujarati line.' }] }; }
      return { refusals: [{ field: 'action_gu', message: 'The Gujarati line of ' + step.step_no + ' is not a draft.' }] };
    }
    return saveLive(Object.assign({}, input, { table: 'steps', id: input.key, values: off }));
  }
  /* build 82: who decides a live edit: any of the four (the role edit or approve online; on the PC the name at the top) */
  function rightsOf(me, online) {
    const approve = RQ.approverOf(me, online);
    if (!me) { return { edit: false, approve: false }; }
    if (online) { return { edit: Array.isArray(me.roles) && me.roles.indexOf('edit') >= 0, approve: approve }; }
    const f = String(me.name || '').trim().split(/\s+/)[0].toLowerCase();
    return { edit: ['divyal', 'samrat', 'raj', 'vishal'].indexOf(f) >= 0, approve: approve };
  }
  /* acceptLive({ tables, req_ids, ctx, me, online }) → { refusals } or { refusals: null, accepted, new_history, tables } */
  function acceptLive(input) {
    need(input, ['tables', 'req_ids', 'ctx', 'me', 'online'], 'acceptLive');
    const t = input.tables;
    const d = LV.liveDecide(t, input.req_ids, { status: 'Accepted' }, input.ctx, rightsOf(input.me, input.online));
    if (d.refusals) { return { refusals: d.refusals }; }
    return { refusals: null, accepted: d.requests.length, new_history: d.history, tables: written(t, d.rows, d.requests, d.history) };
  }
  /* declineLive({ tables, req_ids, reason, ctx, me, online }) → { refusals } or { refusals: null, declined, new_history, tables }: the rows
     back to the old values by the decliner */
  function declineLive(input) {
    need(input, ['tables', 'req_ids', 'reason', 'ctx', 'me', 'online'], 'declineLive');
    const t = input.tables;
    const d = LV.liveDecide(t, input.req_ids, { status: 'Declined', reason: input.reason }, input.ctx, rightsOf(input.me, input.online));
    if (d.refusals) { return { refusals: d.refusals }; }
    return { refusals: null, declined: d.requests.length, new_history: d.history, tables: written(t, d.rows, d.requests, d.history) };
  }

  return { saveLive, checkGujaratiLive, acceptLive, declineLive, rightsOf };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_LIVE_MAIN;
