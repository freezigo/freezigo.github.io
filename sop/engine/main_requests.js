/* SOP Builder main engine for the requests on a main SOP (build 77, spec/example_requests_77.md): a manager, not a worker. It calls the
   request pieces (engine/requests.js) and, for an Accept, the edit each row uses (engine/main.js saveStep and giveValue,
   engine/main_flow.js saveSection and saveHeader), in order, and passes their results along. askChange (a Request of the editor),
   finalChange (the list), sendRequests (a Send; an approver's is written at once), acceptRequests, declineRequests and requestsTab
   (the Requests tab). Nothing here reads the clock, files or settings. Classic script (global ENGINE_REQUESTS_MAIN); module in Node. */
const ENGINE_REQUESTS_MAIN = (function () {
  const RQ = (typeof ENGINE_REQUESTS !== 'undefined') ? ENGINE_REQUESTS : require('./requests.js');
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  /* build 78 (spec/example_batch_78.md): a copy's batch */
  const BA = (typeof ENGINE_BATCH !== 'undefined') ? ENGINE_BATCH : require('./batch.js');
  /* the edits an Accept uses, looked up when called (main.js and main_flow.js load before this file in the page) */
  const MAIN = () => ((typeof ENGINE !== 'undefined') ? ENGINE : require('./main.js'));
  const CHART = () => ((typeof ENGINE_CHART !== 'undefined') ? ENGINE_CHART : require('./main_flow.js'));
  /* build 78c2: Make it a Revised copy (engine/process.js reviseLinked) for a Use as request of a copy's batch */
  const PROC = () => ((typeof ENGINE_PROCESS !== 'undefined') ? ENGINE_PROCESS : require('./process.js'));
  function need(input, names, place) {
    if (!input) { throw new Error('engine.' + place + ': no input'); }
    for (const n of names) { if (input[n] === undefined) { throw new Error('engine.' + place + ': input needs ' + names.join(', ') + ' (' + n + ' missing)'); } }
  }
  const lastId = (rows, start) => (rows && rows.length ? rows[rows.length - 1].hist_id + 1 : start);

  /* askChange({ tables, sop_id, asks, ask }) → { refusals } or { refusals: null, asks }: one Request of the editor (RQ.askRow) */
  function askChange(input) {
    need(input, ['tables', 'sop_id', 'asks', 'ask'], 'askChange');
    return RQ.askRow(input.tables, input.sop_id, input.asks, input.ask);
  }
  /* finalChange({ tables, sop_id, asks }) → the list Final change (RQ.finalList) */
  function finalChange(input) {
    need(input, ['tables', 'sop_id', 'asks'], 'finalChange');
    return RQ.finalList(input.tables, input.sop_id, input.asks);
  }
  /* requestsTab({ tables, sop_id, me, online, now }) → the Requests tab (RQ.requestsView), with Accept for an approver */
  function requestsTab(input) {
    need(input, ['tables', 'sop_id', 'me', 'online', 'now'], 'requestsTab');
    return RQ.requestsView(input.tables, input.sop_id, RQ.approverOf(input.me, input.online), input.now, input.me);
  }

  /* acceptRequests({ tables, req_ids, ctx, me, online }) → { refusals } or { refusals: null, accepted, new_history, tables }: the ticked
     requests checked and grouped (RQ.acceptPlan); each group written by the edit of its row, by ctx.who, with the request's reason; then
     the requests Accepted (RQ.decideRows). A refusal of an edit names its row; nothing is written then */
  function acceptRequests(input) {
    need(input, ['tables', 'req_ids', 'ctx', 'me', 'online'], 'acceptRequests');
    const t = input.tables, ctx = input.ctx;
    const approver = RQ.approverOf(input.me, input.online);
    const plan = RQ.acceptPlan(t, input.req_ids, approver);
    if (plan.refusals) { return { refusals: plan.refusals }; }
    const work = Object.assign({}, t), changed = {}, gone = [];
    let hist = [], next = ctx.next_hist_id;
    /* build 78 (spec/example_batch_78.md part 4): the steps and sections of a batch first (retires, sections, steps in the order asked, the
       numbers), written as an edit writes them; then the fields, as 77 */
    const shapes = (plan.structure || []).map(q => q.sop_id + '|' + q.rev).filter((k, i, a) => a.indexOf(k) === i);
    for (const k of shapes) {
      const qs = plan.structure.filter(q => q.sop_id + '|' + q.rev === k), sopId = qs[0].sop_id, rev = qs[0].rev;
      const reasons = {};
      for (const q of qs) { reasons[q.batch] = RQ.reasonOf(q); }
      const st = BA.applyStructure(work, sopId, rev, qs, { who: ctx.who, now: ctx.now, next_hist_id: next, reasons: reasons });
      if (st.refusals) { return { refusals: st.refusals }; }
      const r = MAIN().applyBatchSteps({ tables: work, sop_id: sopId, rev: rev, structure: st,
        ctx: { who: ctx.who, now: ctx.now, next_hist_id: lastId(st.history, next), reason: RQ.reasonOf(qs[0]) } });
      if (r.refusals) { return { refusals: r.refusals.map(x => ({ field: 'form', message: x.message })) }; }
      for (const t2 in r.tables) { work[t2] = r.tables[t2]; changed[t2] = true; }
      hist = hist.concat(r.new_history || []);
      next = lastId(r.new_history, next);
      if (st.sections_gone && st.sections_gone.length) { gone.push({ sop_id: sopId, rev: rev, numbers: st.sections_gone }); }
    }
    /* build 78c2 (spec/example_process_78c2.md part 4): a Use as request (Standard to Revised) first, as Make it a Revised copy does it on the whole
       use; then the use's other fields as any field */
    for (const g of plan.groups) {
      if (g.table !== 'steps' || g.changes.link_mode === undefined) { continue; }
      if (g.changes.link_mode !== 'Revised') { return { refusals: [{ field: 'form', message: g.place + ': Use as goes from Standard to Revised only: decline it.' }] }; }
      const steps = SEL.stepsOf(work, g.sop_id, g.rev);
      const row = steps.find(s => s.key === g.id);
      if (row && row.link_mode === 'Standard') {
        const rv = PROC().reviseLinked(steps, g.id, { who: ctx.who, now: ctx.now, next_hist_id: next, reason: RQ.reasonOf(g) });
        if (rv.refusals) { return { refusals: rv.refusals.map(x => ({ field: 'form', message: g.place + ': ' + x.message })) }; }
        const r = MAIN().applyBatchSteps({ tables: work, sop_id: g.sop_id, rev: g.rev, structure: { steps: rv.steps, history: rv.history, retired: [] },
          ctx: { who: ctx.who, now: ctx.now, next_hist_id: lastId(rv.history, next), reason: RQ.reasonOf(g) } });
        if (r.refusals) { return { refusals: r.refusals.map(x => ({ field: 'form', message: g.place + ': ' + x.message })) }; }
        for (const t2 in r.tables) { work[t2] = r.tables[t2]; changed[t2] = true; }
        hist = hist.concat(r.new_history || []);
        next = lastId(r.new_history, next);
      }
      delete g.changes.link_mode;
    }
    for (const g of plan.groups) {
      if (!Object.keys(g.changes).length) { continue; }   /* 78c2: a group of a Use as alone */
      const c2 = { who: ctx.who, now: ctx.now, next_hist_id: next, reason: RQ.reasonOf(g) };
      let r;
      if (g.table === 'steps') { r = MAIN().saveStep({ tables: work, sop_id: g.sop_id, rev: g.rev, key: g.id, changes: g.changes, ctx: c2 }); }
      else if (g.table === 'sections') {
        /* build 78: a value as History writes it, back in the field's type (a list of a copy's batch: Needs sections, Needs SOPs, Any time steps) */
        const ch = {};
        for (const f in g.changes) { const v = BA.fieldValue('sections', f, g.changes[f]); ch[f] = Array.isArray(v) ? v.join(', ') : v; }
        r = CHART().saveSection({ tables: work, sop_id: g.sop_id, section: Number(g.id), changes: ch, ctx: c2 });
      }
      else if (g.table === 'sops' || g.table === 'sop_revisions') { r = CHART().saveHeader({ tables: work, sop_id: g.sop_id, changes: g.changes, ctx: c2 }); }
      else if (g.table === 'values_needed') {
        r = MAIN().giveValue({ tables: work, vn_id: g.id, given: { value: g.changes.value, date_given: String(g.asked_at).slice(0, 10), sign: g.asker }, ctx: c2 });
      } else { throw new Error('engine.acceptRequests: table ' + g.table + ' takes no request'); }
      if (r.refusals) { return { refusals: r.refusals.map(x => ({ field: 'form', message: g.place + ': ' + x.message })) }; }
      for (const k in r.tables) { work[k] = r.tables[k]; changed[k] = true; }
      hist = hist.concat(r.new_history || []);
      next = lastId(r.new_history, next);
    }
    /* build 78c (spec/example_lists_78c.md part 5 steps 6 and 7): the lists after the fields, with the marks of a list edit; then no section left
       needs a section the batch retired */
    const lshapes = (plan.lists || []).map(q => q.sop_id + '|' + q.rev).filter((k, i, a) => a.indexOf(k) === i);
    for (const k of lshapes) {
      const qs = plan.lists.filter(q => q.sop_id + '|' + q.rev === k), sopId = qs[0].sop_id, rev = qs[0].rev;
      const reasons = {};
      for (const q of qs) { reasons[q.batch] = RQ.reasonOf(q); }
      const l = BA.applyLists(work, sopId, rev, qs, { who: ctx.who, now: ctx.now, next_hist_id: next, reasons: reasons });
      if (l.refusals) { return { refusals: l.refusals }; }
      const r = CHART().applyBatchLists({ tables: work, sop_id: sopId, lists: l.tables, history: l.history,
        ctx: { who: ctx.who, now: ctx.now, next_hist_id: lastId(l.history, next), reason: RQ.reasonOf(qs[0]) } });
      for (const t2 in r.tables) { work[t2] = r.tables[t2]; changed[t2] = true; }
      hist = hist.concat(r.new_history || []);
      next = lastId(r.new_history, next);
    }
    /* build 94, the job 78c3 (spec/example_notes_78c3.md part 4): the notes after the lists (a new note takes the next note number, ctx.next_note_id) */
    const nshapes = (plan.notes || []).map(q => q.sop_id + '|' + q.rev).filter((k, i, a) => a.indexOf(k) === i);
    let nextNote = ctx.next_note_id;
    for (const k of nshapes) {
      const qs = plan.notes.filter(q => q.sop_id + '|' + q.rev === k), sopId = qs[0].sop_id, rev = qs[0].rev;
      const reasons = {};
      for (const q of qs) { reasons[q.batch] = RQ.reasonOf(q); }
      const n = BA.applyNotes(work, sopId, rev, qs, { who: ctx.who, now: ctx.now, next_hist_id: next, next_note_id: nextNote, reasons: reasons });
      if (n.refusals) { return { refusals: n.refusals }; }
      work.chart_notes = n.chart_notes; changed.chart_notes = true;
      work.history = work.history.concat(n.history);
      hist = hist.concat(n.history);
      next = lastId(n.history, next);
      nextNote = n.next_note_id;
    }
    for (const g of gone) {
      const needs = BA.retiredNeeds(work, g.sop_id, g.rev, g.numbers);
      if (needs) { return { refusals: needs }; }
    }
    const d = RQ.decideRows(work, input.req_ids, { status: 'Accepted' }, { who: ctx.who, now: ctx.now, next_hist_id: next, reason: null }, approver);
    if (d.refusals) { return { refusals: d.refusals }; }
    const tables = { requests: SEL.mergeRows(work.requests || [], d.requests, ['req_id']), history: work.history.concat(d.history) };
    for (const k in changed) { if (k !== 'history') { tables[k] = work[k]; } }
    return { refusals: null, accepted: input.req_ids.length, new_history: hist.concat(d.history), tables: tables };
  }

  /* sendRequests({ tables, sop_id, asks, ids, ctx, me, online }) → { refusals } or { refusals: null, sent, accepted, new_history, tables }:
     the ticked asks as request rows of one Send (RQ.requestRows; ctx.why = the Send's line); Samrat or Raj: accepted in the same save
     (guess 48), so the SOP changes at once */
  function sendRequests(input) {
    need(input, ['tables', 'sop_id', 'asks', 'ids', 'ctx', 'me', 'online'], 'sendRequests');
    const t = input.tables, ctx = input.ctx;
    const r = RQ.requestRows(t, input.sop_id, input.asks, input.ids, ctx);
    if (r.refusals) { return { refusals: r.refusals }; }
    const tables = { requests: (t.requests || []).concat(r.requests), history: t.history.concat(r.history) };
    if (!RQ.approverOf(input.me, input.online)) { return { refusals: null, sent: r.requests.length, accepted: false, new_history: r.history, tables: tables }; }
    const a = acceptRequests({ tables: Object.assign({}, t, tables), req_ids: r.requests.map(q => q.req_id),
      ctx: { who: ctx.who, now: ctx.now, next_hist_id: lastId(r.history, ctx.next_hist_id), reason: null }, me: input.me, online: input.online });
    if (a.refusals) { return { refusals: a.refusals }; }
    return { refusals: null, sent: r.requests.length, accepted: true, new_history: r.history.concat(a.new_history), tables: Object.assign({}, tables, a.tables) };
  }

  /* declineRequests({ tables, req_ids, reason, ctx, me, online }) → { refusals } or { refusals: null, declined, new_history, tables } */
  function declineRequests(input) {
    need(input, ['tables', 'req_ids', 'reason', 'ctx', 'me', 'online'], 'declineRequests');
    const t = input.tables;
    const d = RQ.decideRows(t, input.req_ids, { status: 'Declined', reason: input.reason }, input.ctx, RQ.approverOf(input.me, input.online));
    if (d.refusals) { return { refusals: d.refusals }; }
    return { refusals: null, declined: d.requests.length, new_history: d.history,
      tables: { requests: SEL.mergeRows(t.requests || [], d.requests, ['req_id']), history: t.history.concat(d.history) } };
  }

  /* nextRevision({ tables, sop_id, ctx, me, online, note }) → { refusals } or { refusals: null, rev, moved, new_history, tables }: build 78b2
     (spec/example_rev_78b2.md part 3): Samrat or Raj makes the next revision of a main SOP whose current revision is Released (RQ.nextRevOpen):
     what New revision writes (engine/main.js newRevision, ctx.next_rh_id needed), and every Open request of the Released revision moved to the
     new one (its rev only), a History row each. note empty: the note of the Open requests (RQ.revisionNote) */
  function nextRevision(input) {
    need(input, ['tables', 'sop_id', 'ctx', 'me', 'online'], 'nextRevision');
    const t = input.tables, ctx = input.ctx;
    const open = RQ.nextRevOpen(t, input.sop_id, RQ.approverOf(input.me, input.online));
    if (!open.ok) { return { refusals: [{ field: 'form', message: open.line }] }; }
    const waiting = (t.requests || []).filter(q => q.sop_id === input.sop_id && q.rev === open.rev && q.status === 'Open').sort((a, b) => a.req_id - b.req_id);
    let note = input.note === undefined || input.note === null ? '' : String(input.note).trim();
    if (!note && waiting.length) { note = RQ.revisionNote(waiting); }
    const r = MAIN().newRevision({ tables: t, sop_id: input.sop_id, ctx: ctx, note: note });
    if (r.refusals) { return { refusals: r.refusals }; }
    let h = lastId(r.new_history, ctx.next_hist_id);
    const moved = [], hist = [];
    for (const q of waiting) {
      moved.push(Object.assign({}, q, { rev: r.rev }));
      hist.push({ hist_id: h++, at: ctx.now, who: ctx.who, sop_id: q.sop_id, rev: r.rev, table: 'requests', row_id: String(q.req_id), field: 'rev', old_value: open.rev,
        new_value: r.rev, reason: note });
    }
    const tables = Object.assign({}, r.tables);
    tables.history = r.tables.history.concat(hist);
    if (moved.length) { tables.requests = SEL.mergeRows(t.requests || [], moved, ['req_id']); }
    return { refusals: null, rev: r.rev, moved: moved.length, new_history: r.new_history.concat(hist), tables: tables };
  }

  /* copyFinal({ tables, copy_id }) → Final change of a copy (build 78, spec/example_batch_78.md part 2): ENGINE_BATCH.copyBatch */
  function copyFinal(input) {
    need(input, ['tables', 'copy_id'], 'copyFinal');
    return BA.copyBatch(input.tables, input.copy_id);
  }
  /* sendBatch({ tables, copy_id, gids, ids, ctx, me, online }) → { refusals } or { refusals: null, sent, accepted, main_id, new_history, tables }: the
     ticked groups of a copy's Final change as request rows of its main SOP (ENGINE_BATCH.batchRequests; ctx.why = the Send's line); Samrat or Raj:
     accepted in the same save (guess 48), so the main SOP changes at once */
  function sendBatch(input) {
    need(input, ['tables', 'copy_id', 'gids', 'ids', 'ctx', 'me', 'online'], 'sendBatch');
    const t = input.tables, ctx = input.ctx;
    const b = BA.batchRequests(t, input.copy_id, input.gids, input.ids, ctx);
    if (b.refusals) { return { refusals: b.refusals }; }
    const mainId = b.requests.length ? b.requests[0].sop_id : SEL.sopOf(t, input.copy_id).copy_of;
    const tables = { requests: (t.requests || []).concat(b.requests), history: t.history.concat(b.history) };
    if (b.values_needed) { tables.values_needed = b.values_needed; }
    if (!RQ.approverOf(input.me, input.online)) { return { refusals: null, sent: b.requests.length, accepted: false, main_id: mainId, new_history: b.history, tables: tables }; }
    /* build 78b2 (spec/example_rev_78b2.md part 2, guess 141): on a Released main SOP Samrat's or Raj's own Send waits; the page then makes
       the next revision (nextRevision) and accepts it there */
    const mainSop = SEL.sopOf(t, mainId), mainRev = mainSop.current_rev ? SEL.revisionOf(t, mainId, mainSop.current_rev) : null;
    if (mainRev && mainRev.status === 'Released') {
      return { refusals: null, sent: b.requests.length, accepted: false, next_rev: true, req_ids: b.requests.map(q => q.req_id), main_id: mainId, new_history: b.history, tables: tables };
    }
    const a = acceptRequests({ tables: Object.assign({}, t, tables), req_ids: b.requests.map(q => q.req_id),
      ctx: { who: ctx.who, now: ctx.now, next_hist_id: lastId(b.history, ctx.next_hist_id), next_note_id: ctx.next_note_id, reason: null }, me: input.me, online: input.online });
    if (a.refusals) { return { refusals: a.refusals }; }
    return { refusals: null, sent: b.requests.length, accepted: true, main_id: mainId, new_history: b.history.concat(a.new_history), tables: Object.assign({}, tables, a.tables) };
  }

  return { nextRevision, askChange, finalChange, requestsTab, sendRequests, acceptRequests, declineRequests, copyFinal, sendBatch };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_REQUESTS_MAIN;
