/* Build 81 (S6, the reports; handover\ui_design_chat\REPORTS_S6.md; spec/example_reports_81.md): the definitions of every report, written
   once. Answer key tests/golden68.js. The data D comes from the six database functions (public.sop_report_sections ... sop_report_plan):
     { see_time, now, orders: [{ wo_id, sop_id, rev, serial, status, test, released_day, plan: { sections: [{ section, name, est_min, skilled,
       helper }] } }], runs: [{ run_id, wo_id, section, attempt, status, stop_why, lead, started_at, finished_at, day }], people: [{ run_id,
       person, joined_at, left_at }], pauses: [{ run_id, reason, paused_at, resumed_at }], records: [{ rec_id, run_id, wo_id, section, key,
       step_no, result, sign_result, defect_code, attempt, operator_at, supervisor_at, undone_at, day }], defects: [{ code, name }] }
   Without See time the database sends no time of day, no minute, no Est min, Skilled or Helper (REPORTS_S6 part 1; guess 223).
     rpRunTimes(run, D, now)       Elapsed, Paused, Hold wait, Actual, Crew, Person min per person, Labour of one section run
     rpFirstPass(run, D)           attempt 1, no NOT OK of any kind (undone left out), no repeat round, no later attempt
     rpFilter(D, F)                the filters (From, To, SOP, Serial, Section, Person) and the three ticks (test, cancelled, stopped)
     rpSections, rpPeople, rpSerials, rpYield, rpPlan (D, F, now)   the six tables: { cols, rows, total, line } (People and Plan: null
                                   without See time)
     rpBook(D, F, now, meta)       the Excel workbook's sheets (Filters first), for engine/xlsx.js xlsxBook
     rpRd(D, F, now)               build 91: the R&D and Service time per day, kind, job and person (minutes with See time) and its notes
   Plan = the work order's locked plan; Actual = the floor rows. Minutes are whole numbers, half up; a total is the sum of the shown rows.
   Classic script (global ENGINE_REPORTS); module in Node. */
const ENGINE_REPORTS = (function () {
  const MS = 60000;
  const t = s => (s ? new Date(s).getTime() : NaN);
  const r0 = x => Math.floor(x + 0.5);
  const has = v => v !== null && v !== undefined && v !== '';
  const IST = 5.5 * 3600000;
  const clock = s => { if (!s) { return ''; } const d = new Date(t(s) + IST); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
  const dayOf = s => { if (!s) { return ''; } return new Date(t(s) + IST).toISOString().slice(0, 10); };
  const live = r => !has(r.undone_at);
  const notOk = r => live(r) && (r.result === 'NOT OK' || r.sign_result === 'NOT OK');
  /* build 83 (FROM_UI_CHAT_11DEC 5.1): a NOT OK the supervisor let go ahead (🙋): still NOT OK (first pass = fail), counted apart too */
  const passed = r => live(r) && r.result === 'NOT OK' && r.sign_result === 'OK';

  /* the union of intervals [a, b] clipped to [lo, hi], in ms */
  function union(list, lo, hi) {
    const xs = list.map(x => [Math.max(x[0], lo), Math.min(x[1], hi)]).filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]);
    let sum = 0, cur = null;
    for (const x of xs) {
      if (!cur || x[0] > cur[1]) { if (cur) { sum += cur[1] - cur[0]; } cur = [x[0], x[1]]; } else { cur[1] = Math.max(cur[1], x[1]); }
    }
    if (cur) { sum += cur[1] - cur[0]; }
    return sum;
  }
  const span = (list, lo, hi) => list.reduce((n, x) => n + Math.max(0, Math.min(x[1], hi) - Math.max(x[0], lo)), 0);

  function rpRunTimes(run, D, now) {
    const N = t(now || D.now);
    const a = t(run.started_at);
    const b = has(run.finished_at) ? t(run.finished_at) : N;
    const pz = (D.pauses || []).filter(p => p.run_id === run.run_id).map(p => [t(p.paused_at), has(p.resumed_at) ? t(p.resumed_at) : b]);
    const hz = (D.records || []).filter(r => r.run_id === run.run_id && r.result === 'HOLD' && live(r) && has(r.operator_at))
      .map(r => [t(r.operator_at), has(r.supervisor_at) ? t(r.supervisor_at) : b]);
    const idle = pz.concat(hz);
    const elapsed = Math.max(0, b - a);
    const paused = span(pz, a, b), holdWait = span(hz, a, b);
    const actual = Math.max(0, elapsed - union(idle, a, b));
    let rows = (D.people || []).filter(p => p.run_id === run.run_id);
    if (!rows.some(p => p.person === run.lead)) { rows = [{ run_id: run.run_id, person: run.lead, joined_at: run.started_at, left_at: null }].concat(rows); }
    const byP = [];
    for (const p of rows) {
      let e = byP.find(x => x.person === p.person);
      if (!e) { e = { person: p.person, role: p.person === run.lead ? 'Lead' : 'Helper', joined_at: p.joined_at, left_at: p.left_at || null, ms: 0, open: false }; byP.push(e); }
      const j = t(p.joined_at), l = has(p.left_at) ? Math.min(t(p.left_at), b) : b;
      if (l > j) { e.ms += (l - j) - union(idle, j, l); }
      if (t(p.joined_at) < t(e.joined_at)) { e.joined_at = p.joined_at; }
      if (!has(p.left_at)) { e.open = true; } else if (!e.open && (!e.left_at || t(p.left_at) > t(e.left_at))) { e.left_at = p.left_at; }
    }
    byP.sort((x, y) => (x.role === 'Lead' ? 0 : 1) - (y.role === 'Lead' ? 0 : 1) || t(x.joined_at) - t(y.joined_at) || (x.person < y.person ? -1 : 1));
    const people = byP.map(e => ({ person: e.person, role: e.role, joined_at: e.joined_at, left_at: e.open ? (has(run.finished_at) ? run.finished_at : null) : e.left_at, min: r0(e.ms / MS) }));
    return { elapsed: r0(elapsed / MS), paused: r0(paused / MS), hold_wait: r0(holdWait / MS), actual: r0(actual / MS), crew: people.length,
      people: people, labour: people.reduce((n, p) => n + p.min, 0), open: !has(run.finished_at) };
  }

  function rpFirstPass(run, D) {
    if (Number(run.attempt) !== 1) { return false; }
    const recs = (D.records || []).filter(r => r.run_id === run.run_id && live(r));
    if (recs.some(notOk)) { return false; }
    if (recs.some(r => Number(r.attempt) > 1)) { return false; }
    return !(D.runs || []).some(x => x.wo_id === run.wo_id && Number(x.section) === Number(run.section) && x.run_id !== run.run_id &&
      (Number(x.attempt) > 1 || t(x.started_at) > t(run.started_at)));
  }

  /* the filters: From and To on the run's start day (IST); a work order with no run in the period counts when released in it */
  function rpFilter(D, F) {
    F = F || {};
    const inDay = d => (!F.from || d >= F.from) && (!F.to || d <= F.to);
    const orders = (D.orders || []).filter(o => (F.test || !o.test) && (F.cancelled || o.status !== 'Cancelled') && (!F.sop || o.sop_id === F.sop) &&
      (!F.serial || String(o.serial || '').toUpperCase() === String(F.serial).trim().toUpperCase()));
    const ids = {};
    for (const o of orders) { ids[o.wo_id] = true; }
    const onRun = (r, p) => r.lead === p || (D.people || []).some(x => x.run_id === r.run_id && x.person === p);
    let runs = (D.runs || []).filter(r => ids[r.wo_id] && inDay(r.day || dayOf(r.started_at)) && (!has(F.section) || Number(r.section) === Number(F.section)) &&
      (!F.person || onRun(r, F.person)));
    const stopped = runs.filter(r => r.status === 'Stopped').length;
    const all = runs;
    if (!F.stopped) { runs = runs.filter(r => r.status !== 'Stopped'); }
    runs = runs.slice().sort((a, b) => (a.day || dayOf(a.started_at)) < (b.day || dayOf(b.started_at)) ? -1 : (a.day || dayOf(a.started_at)) > (b.day || dayOf(b.started_at)) ? 1 :
      t(a.started_at) - t(b.started_at) || (a.run_id < b.run_id ? -1 : 1));
    const runIds = {};
    for (const r of all) { runIds[r.run_id] = true; }
    return Object.assign({}, D, { orders: orders, runs: runs, all_runs: all, stopped: F.stopped ? 0 : stopped,
      records: (D.records || []).filter(r => runIds[r.run_id] && live(r)), released_in: orders.filter(o => inDay(o.released_day || '')).map(o => o.wo_id) });
  }

  const orderOf = (D, wo) => (D.orders || []).find(o => o.wo_id === wo) || {};
  const planSec = (o, s) => ((o.plan && o.plan.sections) || []).find(x => Number(x.section) === Number(s)) || {};
  const secName = (o, s) => { const p = planSec(o, s); return s + (p.name ? ' ' + p.name : ''); };
  const standardOf = p => (has(p.est_min) && has(p.skilled) && has(p.helper) ? (Number(p.skilled) + Number(p.helper)) * Number(p.est_min) : null);
  const sum = (rows, k) => rows.reduce((n, r) => n + (typeof r[k] === 'number' ? r[k] : 0), 0);
  const word = n => (n === 1 ? '' : 's');
  const WORD = { Finished: 'Finished', Running: 'Running', Paused: 'Paused', 'On hold': 'On hold', Stopped: 'Stopped' };
  const notOkOf = (D, runId) => (D.records || []).filter(r => r.run_id === runId && notOk(r)).length;
  /* a column list: name, key, type (text, number, date), total (sum), time (left out without See time) */
  const C = (name, key, type, total, time) => ({ name: name, key: key, type: type, total: total || null, time: !!time });
  const keep = (cols, see) => cols.filter(c => see || !c.time);
  function totalOf(cols, rows) {
    const tot = {};
    for (const c of cols) { if (c.total === 'sum') { tot[c.key] = sum(rows, c.key); } }
    return tot;
  }
  function strip(row, cols) {
    const keys = {};
    for (const c of cols) { keys[c.key] = true; }
    for (const k in row) { if (!keys[k] && k !== 'open') { delete row[k]; } }
    return row;
  }

  const SECTION_COLS = [C('Date', 'date', 'date'), C('Serial', 'serial', 'text'), C('SOP', 'sop_id', 'text'), C('Section', 'section', 'text'), C('Attempt', 'attempt', 'number'),
    C('Lead', 'lead', 'text'), C('Crew', 'crew', 'number'), C('Started', 'started', 'text', null, true), C('Finished', 'finished', 'text', null, true),
    C('Elapsed min', 'elapsed_min', 'number', 'sum', true), C('Paused min', 'paused_min', 'number', 'sum', true), C('Hold wait min', 'hold_wait_min', 'number', 'sum', true),
    C('Actual min', 'actual_min', 'number', 'sum', true), C('Est min', 'est_min', 'number', 'sum', true), C('Labour min', 'labour_min', 'number', 'sum', true),
    C('Standard min', 'standard_min', 'number', 'sum', true), C('Diff min', 'diff_min', 'number', 'sum', true), C('Status', 'status', 'text'), C('NOT OK', 'not_ok', 'number', 'sum'),
    C('Passed by supervisor', 'passed', 'number', 'sum')];
  function rpSections(D0, F, now) {
    const see = !!D0.see_time, D = rpFilter(D0, F), cols = keep(SECTION_COLS, see);
    const rows = D.runs.map(function (r) {
      const o = orderOf(D, r.wo_id), p = planSec(o, r.section);
      const row = { date: r.day || dayOf(r.started_at), serial: o.serial || '', sop_id: o.sop_id, section: secName(o, r.section), attempt: Number(r.attempt), lead: r.lead || '',
        status: WORD[r.status] || r.status, not_ok: notOkOf(D, r.run_id), passed: (D.records || []).filter(x => x.run_id === r.run_id && passed(x)).length };
      const tm = rpRunTimes(r, D, now);
      row.crew = tm.crew;
      if (see) {
        const std = standardOf(p);
        Object.assign(row, { started: clock(r.started_at), finished: clock(r.finished_at), elapsed_min: tm.elapsed, paused_min: tm.paused, hold_wait_min: tm.hold_wait,
          actual_min: tm.actual, est_min: has(p.est_min) ? Number(p.est_min) : 'needed', labour_min: tm.labour, standard_min: std === null ? 'needed' : std,
          diff_min: std === null ? null : tm.labour - std, open: tm.open });
      }
      return strip(row, cols.concat(see ? [{ key: 'open' }] : []));
    });
    const total = totalOf(cols, rows);
    const line = !rows.length ? 'No rows for these filters' : rows.length + ' section run' + word(rows.length) +
      (see ? ' · Labour ' + total.labour_min + ' min · Standard ' + total.standard_min + ' min' : '') + ' · NOT OK ' + total.not_ok +
      (D.stopped ? ' · ' + D.stopped + ' stopped run' + word(D.stopped) + ' left out' : '');
    return { cols: cols, rows: rows, total: total, line: line };
  }

  const PEOPLE_COLS = [C('Date', 'date', 'date'), C('Person', 'person', 'text'), C('Role', 'role', 'text'), C('Serial', 'serial', 'text'), C('SOP', 'sop_id', 'text'),
    C('Section', 'section', 'text'), C('Joined', 'joined', 'text', null, true), C('Left', 'left', 'text', null, true), C('Person min', 'person_min', 'number', 'sum', true),
    C('NOT OK on the run', 'not_ok', 'number', 'sum')];
  const SUMMARY_COLS = [C('Person', 'person', 'text'), C('Runs', 'runs', 'number', 'sum'), C('Person min', 'person_min', 'number', 'sum', true)];
  function rpPeople(D0, F, now) {
    if (!D0.see_time) { return null; }
    const D = rpFilter(D0, F);
    const rows = [];
    for (const r of D.runs) {
      const o = orderOf(D, r.wo_id), tm = rpRunTimes(r, D, now), nok = notOkOf(D, r.run_id);
      for (const p of tm.people) {
        if (F && F.person && p.person !== F.person) { continue; }
        rows.push({ date: r.day || dayOf(r.started_at), person: p.person, role: p.role, serial: o.serial || '', sop_id: o.sop_id, section: secName(o, r.section),
          joined: clock(p.joined_at), left: clock(p.left_at), person_min: p.min, not_ok: nok });
      }
    }
    const by = {};
    for (const x of rows) { const e = by[x.person] = by[x.person] || { person: x.person, runs: 0, person_min: 0 }; e.runs++; e.person_min += x.person_min; }
    const summary = Object.keys(by).map(k => by[k]).sort((a, b) => b.person_min - a.person_min || (a.person < b.person ? -1 : 1));
    const total = totalOf(PEOPLE_COLS, rows);
    const line = !rows.length ? 'No rows for these filters' : summary.length + ' ' + (summary.length === 1 ? 'person' : 'people') + ' · ' + rows.length + ' row' + word(rows.length) +
      ' · most minutes: ' + summary[0].person + ', ' + summary[0].person_min + ' min';
    return { cols: PEOPLE_COLS, rows: rows, total: total, line: line, summary: summary, summary_cols: SUMMARY_COLS, summary_total: totalOf(SUMMARY_COLS, summary) };
  }

  const SERIAL_COLS = [C('Serial', 'serial', 'text'), C('SOP', 'sop_id', 'text'), C('Rev', 'rev', 'text'), C('Released', 'released', 'date'), C('Started', 'started', 'date'),
    C('Finished', 'finished', 'date'), C('Sections done', 'sections_done', 'number', 'sum'), C('Sections total', 'sections_total', 'number', 'sum'),
    C('Labour min', 'labour_min', 'number', 'sum', true), C('Standard min', 'standard_min', 'number', 'sum', true), C('Diff min', 'diff_min', 'number', 'sum', true),
    C('Diff %', 'diff_pct', 'number', null, true), C('NOT OK', 'not_ok', 'number', 'sum'), C('First-pass sections', 'fp_sections', 'number', 'sum'),
    C('First-run sections', 'fp_total', 'number', 'sum'), C('Status', 'status', 'text')];
  function rpSerials(D0, F, now) {
    const see = !!D0.see_time, D = rpFilter(D0, F), cols = keep(SERIAL_COLS, see);
    const withRuns = {};
    for (const r of D.runs) { withRuns[r.wo_id] = true; }
    const list = D.orders.filter(o => withRuns[o.wo_id] || D.released_in.indexOf(o.wo_id) >= 0)
      .sort((a, b) => (a.released_day < b.released_day ? 1 : a.released_day > b.released_day ? -1 : (a.wo_id < b.wo_id ? 1 : -1)));
    const rows = list.map(function (o) {
      const runs = D.runs.filter(r => r.wo_id === o.wo_id);
      const secs = ((o.plan && o.plan.sections) || []).filter(s => Number(s.section) >= 3);
      const done = secs.filter(s => runs.some(r => Number(r.section) === Number(s.section) && r.status === 'Finished'));
      const firsts = runs.filter(r => Number(r.attempt) === 1 && r.status === 'Finished');
      const days = runs.map(r => r.day || dayOf(r.started_at)).sort();
      const fin = runs.filter(r => has(r.finished_at)).map(r => dayOf(r.finished_at)).sort();
      const row = { serial: o.serial || '', sop_id: o.sop_id, rev: o.rev, released: o.released_day || '', started: days[0] || '',
        finished: o.status === 'Done' && fin.length ? fin[fin.length - 1] : '', sections_done: done.length, sections_total: secs.length,
        not_ok: runs.reduce((n, r) => n + notOkOf(D, r.run_id), 0), fp_sections: firsts.filter(r => rpFirstPass(r, D)).length, fp_total: firsts.length, status: o.status };
      if (see) {
        const labour = runs.reduce((n, r) => n + rpRunTimes(r, D, now).labour, 0);
        const ran = {};
        for (const r of runs) { ran[r.section] = true; }
        let std = 0;
        for (const s in ran) { const v = standardOf(planSec(o, s)); if (v === null) { std = null; break; } std += v; }
        Object.assign(row, { labour_min: labour, standard_min: std === null ? 'needed' : std, diff_min: std === null ? null : labour - std,
          diff_pct: std ? r0((labour - std) / std * 100) : null });
      }
      return strip(row, cols);
    });
    const total = totalOf(cols, rows);
    const line = !rows.length ? 'No rows for these filters' : rows.length + ' serial' + word(rows.length) + (see ? ' · Labour ' + total.labour_min + ' min · Standard ' + total.standard_min + ' min' : '') +
      ' · NOT OK ' + total.not_ok;
    return { cols: cols, rows: rows, total: total, line: line };
  }

  const YIELD_COLS = [C('SOP', 'sop_id', 'text'), C('Section', 'section', 'text'), C('Runs', 'runs', 'number', 'sum'), C('First pass', 'first_pass', 'number', 'sum'),
    C('FPY %', 'fpy_pct', 'number'), C('NOT OK', 'not_ok', 'number', 'sum'), C('Passed by supervisor', 'passed', 'number', 'sum'), C('Repeats', 'repeats', 'number', 'sum'),
    C('Stopped', 'stopped', 'number', 'sum')];
  const DEFECT_COLS = [C('SOP', 'sop_id', 'text'), C('Section', 'section', 'text'), C('Code', 'code', 'text'), C('Name', 'name', 'text'), C('Count', 'count', 'number', 'sum'),
    C('Passed by supervisor', 'passed', 'number', 'sum'), C('Last seen', 'last_seen', 'text')];
  function rpYield(D0, F, now) {
    const D = rpFilter(D0, Object.assign({}, F, { stopped: true }));
    const groups = {}, order = [];
    const g = (o, s) => { const k = o.sop_id + '|' + s; if (!groups[k]) { groups[k] = { sop_id: o.sop_id, sec: Number(s), section: secName(o, s), runs: 0, first_pass: 0, not_ok: 0, passed: 0, repeats: 0, stopped: 0 }; order.push(k); } return groups[k]; };
    for (const r of D.runs) {
      if (Number(r.section) < 3) { continue; }
      const o = orderOf(D, r.wo_id), e = g(o, r.section);
      const recs = D.records.filter(x => x.run_id === r.run_id);
      e.not_ok += recs.filter(notOk).length;
      e.passed += recs.filter(passed).length;
      if (r.status === 'Stopped') { e.stopped++; }
      if (Number(r.attempt) > 1 || recs.some(x => Number(x.attempt) > 1)) { e.repeats++; }
      if (Number(r.attempt) === 1 && r.status === 'Finished') { e.runs++; if (rpFirstPass(r, D)) { e.first_pass++; } }
    }
    const rows = order.map(k => groups[k]).sort((a, b) => (a.sop_id < b.sop_id ? -1 : a.sop_id > b.sop_id ? 1 : a.sec - b.sec))
      .map(e => ({ sop_id: e.sop_id, section: e.section, runs: e.runs, first_pass: e.first_pass, fpy_pct: e.runs ? r0(e.first_pass / e.runs * 100) : null, not_ok: e.not_ok, passed: e.passed, repeats: e.repeats, stopped: e.stopped }));
    const total = totalOf(YIELD_COLS, rows);
    total.fpy_pct = total.runs ? r0(total.first_pass / total.runs * 100) : null;
    const yl = !rows.length ? 'No rows for these filters' : 'FPY ' + (total.fpy_pct === null ? 'none yet' : total.fpy_pct + '%') + ' · ' + total.first_pass + ' of ' + total.runs +
      ' first runs passed first time · NOT OK ' + total.not_ok + ' · ' + total.stopped + ' stopped';
    const names = {};
    for (const d of D.defects || []) { names[d.code] = d.name; }
    const dg = {}, dord = [];
    for (const x of D.records.filter(notOk)) {
      const r = D.runs.find(y => y.run_id === x.run_id);
      if (!r) { continue; }
      const o = orderOf(D, r.wo_id), code = x.defect_code || '(no code)', k = o.sop_id + '|' + r.section + '|' + code;
      if (!dg[k]) { dg[k] = { sop_id: o.sop_id, sec: Number(r.section), section: secName(o, r.section), code: code, name: names[code] || '', count: 0, passed: 0, at: '', last_seen: '' }; dord.push(k); }
      const e = dg[k], when = x.operator_at || x.day || r.day || '';
      e.count++;
      if (passed(x)) { e.passed++; }
      if (!e.at || when >= e.at) { e.at = when; e.last_seen = (x.day || dayOf(x.operator_at) || r.day || '') + ' ' + (o.serial || ''); }
    }
    const drows = dord.map(k => dg[k]).sort((a, b) => b.count - a.count || (a.sop_id < b.sop_id ? -1 : 1) || a.sec - b.sec || (a.code < b.code ? -1 : 1))
      .map(e => ({ sop_id: e.sop_id, section: e.section, code: e.code, name: e.name, count: e.count, passed: e.passed, last_seen: e.last_seen }));
    const dtot = totalOf(DEFECT_COLS, drows);
    const dl = !drows.length ? 'No rows for these filters' : dtot.count + ' NOT OK in ' + drows.length + ' code' + word(drows.length) + ' · most: ' + drows[0].code + ', ' + drows[0].count;
    return { yield: { cols: YIELD_COLS, rows: rows, total: total, line: yl }, defects: { cols: DEFECT_COLS, rows: drows, total: dtot, line: dl } };
  }

  const PLAN_COLS = [C('SOP', 'sop_id', 'text'), C('Section', 'section', 'text'), C('Runs', 'runs', 'number', 'sum'), C('Est min', 'est_min', 'number', null, true),
    C('Skilled', 'skilled', 'number'), C('Helper', 'helper', 'number'), C('Standard min', 'standard_min', 'number', null, true), C('Average Actual min', 'avg_actual_min', 'number', null, true),
    C('Average Labour min', 'avg_labour_min', 'number', null, true), C('Labour ÷ Standard', 'ratio', 'number', null, true), C('Best Labour min', 'best_labour_min', 'number', null, true),
    C('Worst Labour min', 'worst_labour_min', 'number', null, true)];
  const avg = xs => { const v = xs.reduce((n, x) => n + x, 0) / xs.length; return v < 10 ? Math.round(v * 10) / 10 : r0(v); };
  function rpPlan(D0, F, now) {
    if (!D0.see_time) { return null; }
    const D = rpFilter(D0, F);
    const groups = {}, order = [];
    for (const r of D.runs) {
      if (r.status !== 'Finished' || Number(r.section) < 3) { continue; }
      const o = orderOf(D, r.wo_id), k = o.sop_id + '|' + r.section;
      if (!groups[k]) { groups[k] = { sop_id: o.sop_id, sec: Number(r.section), o: o, list: [] }; order.push(k); }
      const e = groups[k];
      if ((o.released_day || '') >= (e.o.released_day || '')) { e.o = o; }
      e.list.push(rpRunTimes(r, D, now));
    }
    const rows = order.map(k => groups[k]).sort((a, b) => (a.sop_id < b.sop_id ? -1 : a.sop_id > b.sop_id ? 1 : a.sec - b.sec)).map(function (e) {
      const p = planSec(e.o, e.sec), std = standardOf(p), lab = e.list.map(x => x.labour), al = avg(lab);
      return { sop_id: e.sop_id, section: secName(e.o, e.sec), runs: e.list.length, est_min: has(p.est_min) ? Number(p.est_min) : 'needed',
        skilled: has(p.skilled) ? Number(p.skilled) : null, helper: has(p.helper) ? Number(p.helper) : null, standard_min: std === null ? 'needed' : std,
        avg_actual_min: avg(e.list.map(x => x.actual)), avg_labour_min: al, ratio: std ? Math.round(al / std * 100) / 100 : null,
        best_labour_min: Math.min.apply(null, lab), worst_labour_min: Math.max.apply(null, lab) };
    });
    const total = totalOf(PLAN_COLS, rows);
    const line = !rows.length ? 'No rows for these filters' : rows.length + ' section' + word(rows.length) + ' · ' + total.runs + ' finished run' + word(total.runs);
    return { cols: PLAN_COLS, rows: rows, total: total, line: line };
  }

  /* the Excel sheets: Filters first, then the reports in order; a cell is the row's value in the column's type (a date as YYYY-MM-DD,
     made an Excel date by xlsxBook); "needed" stays text in a number column (xlsxBook writes it as text) */
  /* build 84 (FROM_UI_CHAT_11DEC 6.5 item 26): rpHelp(H, F) → the help requests per step and reason (most first), the steps with "not clear"
     requests ("Steps to make clearer", for Divyal) and the requests per 100 steps per person. H: the answer of sop_report_help (help rows,
     steps done per person). The page filters Section and Person apply here; From, To, SOP, Serial and the ticks in the database. */
  const HELP_COLS = [{ key: 'sop_id', name: 'SOP', type: 'text' }, { key: 'section', name: 'Section', type: 'number' }, { key: 'step_no', name: 'Step', type: 'text' },
    { key: 'line', name: 'Step line', type: 'text' }, { key: 'reason', name: 'Reason', type: 'text' }, { key: 'requests', name: 'Requests', type: 'number', total: true }];
  const CLEAR_COLS = [{ key: 'sop_id', name: 'SOP', type: 'text' }, { key: 'step_no', name: 'Step', type: 'text' }, { key: 'line', name: 'Step line', type: 'text' },
    { key: 'requests', name: 'Not clear requests', type: 'number', total: true }];
  const PER_COLS = [{ key: 'person', name: 'Person', type: 'text' }, { key: 'requests', name: 'Help requests', type: 'number', total: true },
    { key: 'steps', name: 'Steps done', type: 'number', total: true }, { key: 'per_100', name: 'Per 100 steps', type: 'number' }];
  const REASON_WORDS = { unclear: 'Not clear', tool: 'Tool', material: 'Material', machine: 'Machine', safety: 'Safety', other: 'Other' };
  function rpHelp(H, F) {
    F = F || {};
    const all = ((H && H.help) || []).filter(q => (!has(F.section) || Number(q.section) === Number(F.section)) && (!F.person || q.person === F.person));
    const by = {}, order = [];
    all.forEach(function (q) {
      const k = [q.sop_id || '', q.section || '', q.step_no || '', q.reason].join('|');
      if (!by[k]) { by[k] = { sop_id: q.sop_id || '', section: has(q.section) ? Number(q.section) : null, step_no: q.step_no || '', line: q.line || '', reason: REASON_WORDS[q.reason] || q.reason, requests: 0 }; order.push(k); }
      by[k].requests++;
    });
    const rows = order.map(k => by[k]).sort((a, b) => b.requests - a.requests || String(a.sop_id).localeCompare(String(b.sop_id)) || (a.section || 0) - (b.section || 0) || String(a.step_no).localeCompare(String(b.step_no), undefined, { numeric: true }));
    const cl = {}, co = [];
    all.filter(q => q.reason === 'unclear' && q.step_no).forEach(function (q) { const k = q.sop_id + '|' + q.step_no; if (!cl[k]) { cl[k] = { sop_id: q.sop_id, step_no: q.step_no, line: q.line || '', requests: 0 }; co.push(k); } cl[k].requests++; });
    const clear = co.map(k => cl[k]).sort((a, b) => b.requests - a.requests || String(a.step_no).localeCompare(String(b.step_no), undefined, { numeric: true }));
    const people = {};
    all.forEach(q => { const n = q.person || '?'; people[n] = people[n] || { person: n, requests: 0, steps: 0 }; people[n].requests++; });
    ((H && H.steps) || []).filter(s => !F.person || s.person === F.person).forEach(s => { const n = s.person || '?'; people[n] = people[n] || { person: n, requests: 0, steps: 0 }; people[n].steps += Number(s.steps) || 0; });
    const per = Object.keys(people).sort().map(n => Object.assign(people[n], { per_100: people[n].steps ? Math.round(people[n].requests * 1000 / people[n].steps) / 10 : null }));
    const sum = (list, k) => list.reduce((a, r) => a + (Number(r[k]) || 0), 0);
    return { cols: HELP_COLS, rows: rows, total: { requests: sum(rows, 'requests') }, line: all.length + ' help request' + (all.length === 1 ? '' : 's') + (F.from || F.to ? ' from ' + (F.from || '…') + ' to ' + (F.to || '…') : ''),
      clear: { cols: CLEAR_COLS, rows: clear, total: { requests: sum(clear, 'requests') }, line: 'Steps to make clearer (not clear requests), for Divyal' },
      per100: { cols: PER_COLS, rows: per, total: { requests: sum(per, 'requests'), steps: sum(per, 'steps'),
        per_100: sum(per, 'steps') ? Math.round(sum(per, 'requests') * 1000 / sum(per, 'steps')) / 10 : null }, line: 'Help requests per 100 steps per person' } };
  }
  /* ---- build 84d (FROM_UI_CHAT_12DEC 5 m): the hold wait per called person, on the PC for See time only. C = sop_report_calls (names, not
     ids): one row per call, newest first: the earlier calls of a record (🔁 call another) end "changed, did not come"; the call now ends
     "came and signed" (he signed), "signed by another" (someone else signed on the lead's phone) or "waiting" (counted to now, open).
     Minutes from the call to its end, one decimal; times in India time. Then per called person: calls, came, signed by another, did not
     come, waiting, the average and the longest wait of the ended calls. Without See time: null (time only, as People). ---- */
  const CALL_COLS = [{ key: 'day', name: 'Day', type: 'date' }, { key: 'serial', name: 'Serial', type: 'text' }, { key: 'section', name: 'Section', type: 'number' },
    { key: 'step_no', name: 'Step', type: 'text' }, { key: 'kind', name: 'Kind', type: 'text' }, { key: 'called', name: 'Called', type: 'text' },
    { key: 'by', name: 'Called by', type: 'text' }, { key: 'called_time', name: 'Called at', type: 'text' }, { key: 'ended', name: 'Ended', type: 'text' },
    { key: 'ended_time', name: 'Ended at', type: 'text' }, { key: 'signed_by', name: 'Signed by', type: 'text' }, { key: 'wait_min', name: 'Wait min', type: 'number', total: true }];
  const CALL_PEOPLE_COLS = [{ key: 'person', name: 'Person called', type: 'text' }, { key: 'calls', name: 'Calls', type: 'number', total: true },
    { key: 'came', name: 'Came and signed', type: 'number', total: true }, { key: 'other', name: 'Signed by another', type: 'number', total: true },
    { key: 'not_came', name: 'Did not come', type: 'number', total: true }, { key: 'waiting', name: 'Waiting', type: 'number', total: true },
    { key: 'avg_min', name: 'Average wait min', type: 'number' }, { key: 'max_min', name: 'Longest wait min', type: 'number' }];
  const istOf = iso => { const t = Date.parse(iso); if (isNaN(t)) { return null; } const d = new Date(t + 330 * 60000).toISOString(); return { day: d.slice(0, 10), time: d.slice(11, 16) }; };
  const minOf = (a, b) => { const x = Date.parse(a), y = Date.parse(b); return isNaN(x) || isNaN(y) ? null : Math.round((y - x) / 6000) / 10; };
  const one = n => Math.round(n * 10) / 10;
  function rpCalls(C, F, now) {
    F = F || {};
    if (!C || !C.see_time) { return null; }
    const rows = [], steps = {};
    ((C && C.calls) || []).filter(r => !has(F.section) || Number(r.section) === Number(F.section)).forEach(function (r) {
      const base = { serial: r.serial || '', sop_id: r.sop_id || '', section: has(r.section) ? Number(r.section) : null, step_no: r.step_no || '', line: r.line || '', kind: r.kind === 'ask' ? 'Asked ✗' : 'Hold' };
      const add = function (person, by, at, ended, endAt, signedBy, open) {
        if (F.person && person !== F.person) { return; }
        const a = istOf(at) || { day: '', time: '' }, e = endAt ? istOf(endAt) : null;
        const row = Object.assign({}, base, { day: a.day, called: person || '', by: by || '', called_time: a.time, ended: ended, ended_time: e ? e.time : '', signed_by: signedBy || '',
          wait_min: minOf(at, endAt || now), at: at });
        if (open) { row.open = true; }
        rows.push(row); steps[r.rec_id] = true;
      };
      (r.calls || []).forEach(x => add(x.person, x.by, x.at, x.ended || 'changed, did not come', x.ended_at, '', false));
      if (r.called_at) {
        if (r.signed_at) { add(r.called, r.called_by, r.called_at, r.signed_by === r.called ? 'came and signed' : 'signed by another', r.signed_at, r.signed_by, false); }
        else { add(r.called, r.called_by, r.called_at, 'waiting', null, '', true); }
      }
    });
    rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    rows.forEach(r => { delete r.at; });
    const pp = {};
    rows.forEach(function (r) {
      const p = pp[r.called] = pp[r.called] || { person: r.called, calls: 0, came: 0, other: 0, not_came: 0, waiting: 0, ended: [] };
      p.calls++;
      if (r.ended === 'came and signed') { p.came++; } else if (r.ended === 'signed by another') { p.other++; } else if (r.ended === 'waiting') { p.waiting++; } else { p.not_came++; }
      if (r.ended !== 'waiting' && r.wait_min !== null) { p.ended.push(r.wait_min); }
    });
    const stat = l => l.length ? { avg_min: one(l.reduce((a, b) => a + b, 0) / l.length), max_min: Math.max.apply(null, l) } : { avg_min: null, max_min: null };
    const people = Object.keys(pp).sort((a, b) => a.localeCompare(b)).map(k => { const p = pp[k], o = Object.assign({}, p, stat(p.ended)); delete o.ended; return o; });
    const sum = k => people.reduce((a, r) => a + (Number(r[k]) || 0), 0);
    const allEnded = [].concat.apply([], Object.keys(pp).map(k => pp[k].ended));
    const n = rows.length, w = rows.filter(r => r.open).length, s = Object.keys(steps).length;
    return { cols: CALL_COLS, rows: rows, total: { wait_min: one(rows.filter(r => !r.open).reduce((a, r) => a + (Number(r.wait_min) || 0), 0)) },   /* the total: ended calls only (a wait still open counts to now) */
      line: n + ' call' + (n === 1 ? '' : 's') + ' to sign' + (n ? ' on ' + s + ' step' + (s === 1 ? '' : 's') : '') + (w ? ', ' + w + ' still waiting' : ''),
      people: { cols: CALL_PEOPLE_COLS, rows: people, total: Object.assign({ calls: sum('calls'), came: sum('came'), other: sum('other'), not_came: sum('not_came'), waiting: sum('waiting') }, stat(allEnded)),
        line: 'Minutes from the call to its end; average and longest of the ended calls only' } };
  }
  /* build 91 (FROM_UI_CHAT_18DEC 5 h): the report R&D and Service from public.sop_report_rd: one row per day, kind, job and person; the
     minutes (See time only) are the person's time on the job while it ran, a pause stopping everyone (as a section); an open job counted to
     now; then the notes. Other jobs read "Other: <note>". null before the step of 91 (no data). */
  function rpRd(D, F, now) {
    if (!D) { return null; }
    F = F || {};
    const see = !!D.see_time;
    const N = t(now || D.now);
    const jobs = {}; (D.jobs || []).forEach(j => { jobs[j.job_id] = j; });
    const label = r => (r.job_id && jobs[r.job_id] ? jobs[r.job_id].name : 'Other: ' + (r.other_note || ''));
    const inDays = d => (!F.from || d >= F.from) && (!F.to || d <= F.to);
    const groups = {}, order = [];
    for (const r of (D.runs || []).filter(x => inDays(x.day || ''))) {
      const a = t(r.started_at), b = has(r.finished_at) ? t(r.finished_at) : N;
      const pz = (D.pauses || []).filter(p => p.run_id === r.run_id).map(p => [t(p.paused_at), has(p.resumed_at) ? t(p.resumed_at) : b]);
      for (const p of (D.people || []).filter(x => x.run_id === r.run_id && (!F.person || x.person === F.person))) {
        const key = [r.day, r.kind, label(r), p.person].join('\u0001');
        if (!groups[key]) { groups[key] = { day: r.day, kind: r.kind, job: label(r), person: p.person, ms: 0, open: false }; order.push(key); }
        const g = groups[key];
        if (!has(r.finished_at)) { g.open = true; }
        if (see) {
          const lo = Math.max(a, t(p.joined_at)), hi = Math.min(b, has(p.left_at) ? t(p.left_at) : b);
          if (hi > lo) { g.ms += (hi - lo) - union(pz, lo, hi); }
        }
      }
    }
    const rows = order.map(k => groups[k]).sort((x, y) => (x.day < y.day ? -1 : x.day > y.day ? 1 : x.kind < y.kind ? -1 : x.kind > y.kind ? 1 : x.job < y.job ? -1 : x.job > y.job ? 1 : x.person < y.person ? -1 : x.person > y.person ? 1 : 0))
      .map(g => { const o = { day: g.day, kind: g.kind, job: g.job, person: g.person }; if (see) { o.minutes = r0(g.ms / MS); } if (g.open) { o.open = true; } return o; });
    const cols = [{ key: 'day', name: 'Day', type: 'date' }, { key: 'kind', name: 'Kind', type: 'text' }, { key: 'job', name: 'Job', type: 'text' }, { key: 'person', name: 'Person', type: 'text' }]
      .concat(see ? [{ key: 'minutes', name: 'Minutes', type: 'number', total: true }] : []);
    const nJobs = new Set(rows.map(x => x.kind + '\u0001' + x.job)).size, nPeople = new Set(rows.map(x => x.person)).size;
    const many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
    const runOf = {}; (D.runs || []).forEach(r => { runOf[r.run_id] = r; });
    const notes = (D.notes || []).filter(x => runOf[x.run_id] && inDays(x.day || '') && (!F.person || x.person === F.person)).map(function (x) {
      const r = runOf[x.run_id];
      return { day: x.day, kind: r.kind, job: label(r), person: x.person, note: [x.text, x.photo_file ? 'photo' : ''].filter(Boolean).join(' · ') };
    });
    return { cols: cols, rows: rows, total: see ? { minutes: rows.reduce((n, x) => n + x.minutes, 0) } : {},
      line: many(rows.length, 'row', 'rows') + ' · ' + many(nJobs, 'job', 'jobs') + ' · ' + many(nPeople, 'person', 'people'),
      notes: { cols: [{ key: 'day', name: 'Day', type: 'date' }, { key: 'kind', name: 'Kind', type: 'text' }, { key: 'job', name: 'Job', type: 'text' }, { key: 'person', name: 'Person', type: 'text' },
        { key: 'note', name: 'Note', type: 'text' }], rows: notes, total: {}, line: many(notes.length, 'note', 'notes') } };
  }

  function rpBook(D, F, now, meta) {
    F = F || {}; meta = meta || {};
    const see = !!D.see_time;
    const S = rpSections(D, F, now), P = rpPeople(D, F, now), R = rpSerials(D, F, now), Y = rpYield(D, F, now), L = rpPlan(D, F, now);
    const sheet = (name, table, rep) => ({ name: name, table: table, cols: rep.cols.map(c => ({ name: c.name, type: c.type, total: c.total })),
      rows: rep.rows.map(r => rep.cols.map(c => (r[c.key] === undefined ? null : r[c.key]))) });
    const tick = v => (v ? 'yes' : 'no');
    const fl = [['From', F.from || ''], ['To', F.to || ''], ['SOP', F.sop || 'all'], ['Serial', F.serial || 'all'], ['Section', has(F.section) ? String(F.section) : 'all'],
      ['Person', F.person || 'all'], ['Test work orders', tick(F.test)], ['Cancelled work orders', tick(F.cancelled)], ['Stopped runs', tick(F.stopped)],
      ['Made by', meta.made_by || ''], ['Made at', meta.made_at || ''], ['Builder build', String(meta.build || '')]];
    const out = [{ name: 'Filters', table: 'tFilters', cols: [{ name: 'Filter', type: 'text' }, { name: 'Value', type: 'text' }], rows: fl }];
    out.push(sheet('Sections', 'tSections', S));
    if (P && see) { out.push(sheet('People', 'tPeople', P)); }
    out.push(sheet('Serials', 'tSerials', R));
    out.push(sheet('Yield', 'tYield', Y.yield));
    out.push(sheet('Defects', 'tDefects', Y.defects));
    if (L && see) { out.push(sheet('Plan vs actual', 'tPlanActual', L)); }
    if (D.help) {   /* 84 (item 26): the Help sheets, each a named table */
      const Hh = rpHelp(D.help, F);
      out.push(sheet('Help', 'tHelp', Hh), sheet('Steps to make clearer', 'tClearer', Hh.clear), sheet('Help per person', 'tHelpPeople', Hh.per100));
    }
    const Cc = D.calls ? rpCalls(D.calls, F, now) : null;   /* 84d (12DEC 5 m): the hold wait, See time only */
    if (Cc && see) { out.push(sheet('Hold wait', 'tHoldWait', Cc), sheet('Hold wait per person', 'tHoldWaitPeople', Cc.people)); }
    const Rd = D.rd ? rpRd(D.rd, F, now) : null;   /* 91 (18DEC 5 h): the R&D and Service time and its notes */
    if (Rd) { out.push(sheet('R&D and Service', 'tRd', Rd), sheet('R&D notes', 'tRdNotes', Rd.notes)); }
    return out;
  }

  return { rpRunTimes, rpFirstPass, rpFilter, rpSections, rpPeople, rpSerials, rpYield, rpPlan, rpBook, rpHelp, rpCalls, rpRd };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_REPORTS;
