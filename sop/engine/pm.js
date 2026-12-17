/* Build 80 (S5, the Production Manager; spec/example_pm_80.md): the pieces of the Work orders page (app/pm/). Answer key tests/golden66.js.
     pmSerialFormat(text)                 the serial format an SOP's own step gives ("Format B1K···SST MMYY", TANK-01 3.2), or null
     pmNextSerials(fmt, used, n, day)     the next n serials: the running number after the highest used, never restarting; MMYY of day
     pmCheckSerials(serials, fmt, used)   the refusal lines shown above Release (the database checks them again, the format aside)
     pmTiles(board)                       the WIP board's tiles from public.sop_pm_board(), red first, done last
     pmCounts(tiles)                      the counts line
     pmTable(order, seeTime)              the table under a tile
   Time (minutes, stuck) only when the board says see_time (Vishal 10 Dec 15:44 and 15:50; guesses 217, 223). Classic script (global
   ENGINE_PM); module in Node. */
const ENGINE_PM = (function () {
  function fail(piece, msg) { throw new Error('engine.' + piece + ': ' + msg); }
  const DOTS = '·';
  function pmSerialFormat(text) {
    if (text === null || text === undefined) { fail('pmSerialFormat', 'the text is missing'); }
    const m = /Format\s+([A-Z0-9]*?)([·.]{2,}|…+)([A-Z0-9]*)\s+MMYY/.exec(String(text));
    if (!m) { return null; }
    const digits = m[2].replace(/…/g, '...').length;
    return { prefix: m[1], digits: digits, suffix: m[3], text: m[1] + DOTS.repeat(digits) + m[3] + ' MMYY' };
  }
  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function rx(fmt) { return new RegExp('^' + esc(fmt.prefix) + '([0-9]{' + fmt.digits + ',})' + esc(fmt.suffix) + '(0[1-9]|1[0-2])([0-9]{2})$'); }
  function pmNextSerials(fmt, used, n, day) {
    if (!(n >= 1 && n <= 20)) { fail('pmNextSerials', 'how many must be 1 to 20'); }
    if (!fmt) { return Array.from({ length: n }, () => ''); }
    const r = rx(fmt);
    let top = 0;
    for (const s of used || []) { const m = r.exec(String(s)); if (m) { top = Math.max(top, Number(m[1])); } }
    const d = String(day || '');
    const mmyy = d.slice(5, 7) + d.slice(2, 4);
    const out = [];
    for (let i = 1; i <= n; i++) { out.push(fmt.prefix + String(top + i).padStart(fmt.digits, '0') + fmt.suffix + mmyy); }
    return out;
  }
  function pmCheckSerials(serials, fmt, used) {
    const list = serials || [];
    if (list.length < 1 || list.length > 20) { return ['Release 1 to 20 work orders at a time.']; }
    const out = [], seen = {}, taken = {};
    for (const u of used || []) { taken[u] = true; }
    const r = fmt ? rx(fmt) : null;
    list.forEach(function (s0, i) {
      const s = String(s0 === null || s0 === undefined ? '' : s0);
      if (!s.trim()) { out.push('Serial ' + (i + 1) + ' is empty.'); return; }
      if (/\s/.test(s)) { out.push('Serial ' + (i + 1) + ' has a space: "' + s + '".'); return; }
      if (seen[s]) { if (seen[s] === 1) { out.push(s + ' is typed twice.'); } seen[s]++; return; }
      seen[s] = 1;
      if (taken[s]) { out.push(s + ' is used already.'); return; }
      if (r && !r.test(s)) { out.push(s + ' does not match ' + fmt.text + '.'); }
    });
    return out;
  }
  const OPEN = { Running: 1, Paused: 1, 'On hold': 1 };
  function lastRun(order, section) {
    let r = null;
    for (const x of order.runs || []) { if (Number(x.section) === Number(section)) { r = x; } }
    return r;
  }
  const RANK = { stuck: 0, hold: 0, paused: 1, running: 2, waiting: 3, done: 4 };
  /* shortSop("BMC-L1-TANK-01") → "TANK-01" (85b): the SOP ID without its product and level, as the SOPs page's chip (85) */
  function pmShortSop(id) { const p = String(id || '').split('-'); return p.length > 2 ? p.slice(2).join('-') : String(id || ''); }
  function pmTiles(board) {
    if (!board) { fail('pmTiles', 'the board is missing'); }
    const see = !!board.see_time;
    const tiles = [];
    (board.orders || []).forEach(function (o, idx) {
      const secs = (o.sections || []).filter(s => Number(s.section) >= 3);
      const t = { wo_id: o.wo_id, serial: o.serial || '', sop_id: o.sop_id, rev: o.rev, test: !!o.test, line: pmShortSop(o.sop_id),   /* 85b (item 14): the serial and the SOP's short ID; the work order's number and Rev are in the table under the tile */ order: o, idx: idx };
      let run = null;
      for (const s of secs) {
        const r = lastRun(o, s.section);
        if (r && (OPEN[r.status] || (r.status === 'Stopped' && r.stop_why === 'repair_limit' && !r.released))) { run = { r: r, s: s }; break; }
      }
      if (o.status === 'Done') { Object.assign(t, { state: 'done', icon: '✓', what: 'Done' }); }
      else if (run) {
        const r = run.r, s = run.s;
        Object.assign(t, { section: Number(s.section), section_name: s.name, lead: r.lead || '', people: r.people || [] });
        if (r.status === 'Stopped') { Object.assign(t, { state: 'hold', icon: '⏳', what: 'Stopped: supervisor called' }); }
        else if (r.status === 'On hold') { Object.assign(t, { state: 'hold', icon: '⏳', what: 'On hold' }); }
        else if (r.status === 'Paused') { Object.assign(t, { state: 'paused', icon: '⏸', what: 'Paused: ' + (r.pause_reason || '') }); }
        else {
          const stuck = see && r.actual_min !== undefined && r.actual_min !== null &&
            ((s.est_min !== undefined && s.est_min !== null && s.est_min > 0) ? r.actual_min > 2 * s.est_min : r.actual_min > 240);
          Object.assign(t, stuck ? { state: 'stuck', icon: '⏳', what: 'Stuck' } : { state: 'running', icon: '▶', what: 'Running' });
        }
        if (see && r.actual_min !== undefined && r.actual_min !== null) {
          let time = r.actual_min + ' min' + (s.est_min !== undefined && s.est_min !== null ? ' of ' + s.est_min + ' min' : '');
          if (r.status === 'Paused' && r.paused_min) { time += ' · ⏸ ' + r.paused_min + ' min'; }
          t.time = time;
        }
      } else {
        const next = secs.find(s => { const r = lastRun(o, s.section); return !r || r.status !== 'Finished'; });
        const started = (o.runs || []).length > 0;
        Object.assign(t, { state: 'waiting', icon: '', what: started && next ? 'Next: ' + next.section + ' ' + next.name : 'Not started' });
        if (next) { t.section = Number(next.section); t.section_name = next.name; }
      }
      tiles.push(t);
    });
    tiles.sort((a, b) => (RANK[a.state] - RANK[b.state]) || (a.state === 'hold' || a.state === 'stuck' ? (a.state === 'stuck' ? -1 : 0) - (b.state === 'stuck' ? -1 : 0) : 0) || (a.idx - b.idx));
    return tiles.map(t => { delete t.idx; return t; });
  }
  function pmCounts(tiles) {
    const n = { running: 0, paused: 0, hold: 0, waiting: 0, done: 0 };
    for (const t of tiles || []) { if (t.state === 'stuck' || t.state === 'hold') { n.hold++; } else if (n[t.state] !== undefined) { n[t.state]++; } }
    n.line = 'Running ' + n.running + ' · Paused ' + n.paused + ' · On hold or stuck ' + n.hold + ' · Waiting ' + n.waiting + ' · Done in 7 days ' + n.done;
    return n;
  }
  const WORD = { Finished: 'Done', Running: 'Running', Paused: 'Paused', 'On hold': 'On hold', Stopped: 'Stopped' };
  function pmTable(order, seeTime) {
    return (order.sections || []).filter(s => Number(s.section) >= 3).map(function (s) {
      const r = lastRun(order, s.section);
      const row = { section: Number(s.section), name: s.name, status: r ? (WORD[r.status] || r.status) : 'Waiting', lead: r ? r.lead || '' : '', people: r ? (r.people || []).join(' · ') : '' };
      if (seeTime) {
        row.est_min = s.est_min === undefined ? null : s.est_min;
        if (r && r.actual_min !== undefined) { row.actual_min = r.actual_min; }
        if (r && r.labour_min !== undefined) { row.labour_min = r.labour_min; }
      }
      return row;
    });
  }
  /* build 88 (FROM_UI_CHAT_14DEC 2 and 3; tests/golden87.js): the store's word for one work order on the board (public.sop_store_board) */
  function pmStoreLine(order, board) {
    if (!board || !order) { return ''; }
    if (order.status === 'Done') {
      const h = (board.handovers || []).find(x => x.wo_id === order.wo_id);
      if (!h) { return 'Not sent to the store yet'; }
      if (h.state === 'Accepted') { return 'In store' + (h.answer_by_name ? ' (' + h.answer_by_name + ')' : ''); }
      if (h.state === 'Not accepted') { return 'Not accepted: ' + (h.why || '') + (h.answer_by_name ? ' (' + h.answer_by_name + ')' : ''); }
      return 'Sent to the store' + (h.sent_by_name ? ' by ' + h.sent_by_name : '');
    }
    const r = (board.requests || []).filter(x => x.wo_id === order.wo_id && (x.issued || x.requested));
    const given = r.filter(x => x.issued).map(x => x.section), wait = r.filter(x => !x.issued).map(x => x.section);
    if (!given.length && !wait.length) { return ''; }
    const secs = l => (l.length > 1 ? 'sections ' : 'section ') + l.join(', ');   /* 89 (erp_sop88's finding 2): "3" read as three parts */
    if (!given.length) { return 'Parts waiting: ' + secs(wait); }
    return 'Parts given: ' + secs(given) + (wait.length ? ' · waiting: ' + secs(wait) : '');
  }

  /* build 90 (FROM_UI_CHAT_16DEC 3 c, d; tests/golden89.js): calls that move up the line on the Work orders page (public.sop_call_board) */
  function pmCallTone(level) { return level === 2 ? 'red' : level === 1 ? 'amber' : ''; }
  const CALL_WHAT = { hold: 'Hold to sign', machine: 'Machine down', store: 'Parts not given' };
  function pmCallRows(board) {
    if (!board || !Array.isArray(board.calls)) { return []; }
    return board.calls.filter(c => c && (c.level === 1 || c.level === 2)).map(function (c, i) {
      const r = { tone: pmCallTone(c.level), what: c.kind === 'help' ? 'Help' + (c.reason ? ': ' + c.reason : '') : (CALL_WHAT[c.kind] || String(c.kind || '')),
        serial: c.serial || '', section: c.section === undefined ? null : c.section, caller: c.caller || '', called: c.called || '',
        also: Array.isArray(c.also) ? c.also.join(', ') : '' };
      if (typeof c.min === 'number') { r.min = c.min; }   /* only the board of a person with See time gives minutes */
      return { r: r, i: i, lv: c.level };
    }).sort((a, b) => (b.lv - a.lv) || (a.i - b.i)).map(x => x.r);
  }
  /* pmCallTimes(first, second) → '' when right, else the reason (the same rule as public.sop_call_times_set) */
  function pmCallTimes(first, second) {
    const a = Number(first), b = Number(second);
    if (!Number.isInteger(a) || !Number.isInteger(b) || String(first).trim() === '' || String(second).trim() === '') { return 'Type whole minutes.'; }
    if (a < 1 || a > 240) { return 'The first time is 1 to 240 minutes.'; }
    if (b > 480) { return 'The second time is at most 480 minutes.'; }
    if (b <= a) { return 'The second time must be more than the first.'; }
    return '';
  }

  /* build 91 (FROM_UI_CHAT_18DEC 5 b): a new R&D or Service job on the Work orders page: '' or the plain reason (the database checks again) */
  function pmRdJobCheck(job, jobs) {
    const j = job || {};
    if (j.kind !== 'R&D' && j.kind !== 'Service') { return 'Pick R&D or Service.'; }
    const name = String(j.name || '').trim();
    if (name.length < 2 || name.length > 80) { return 'Write the job name: 2 to 80 letters.'; }
    if (String(j.note || '').length > 300) { return 'The note is at most 300 letters.'; }
    const same = (jobs || []).find(x => x.status === 'Open' && x.kind === j.kind && String(x.name || '').trim().toLowerCase() === name.toLowerCase());
    return same ? 'An open job has this name already: ' + same.job_id + '.' : '';
  }
  return { pmRdJobCheck, pmCallTone, pmCallRows, pmCallTimes, pmShortSop, pmSerialFormat, pmNextSerials, pmCheckSerials, pmTiles, pmCounts, pmTable, pmStoreLine };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_PM;
