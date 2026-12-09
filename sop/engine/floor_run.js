/* Floor App engine (build 79, S3; project doc claude/ui_floor_screens_79.md, spec/example_floor_79.md): what the phone works out from the
   work order it was given (the steps and sections locked at release) and the rows it holds. Pure functions, no screen, no network.
   Cases: tests/golden55.js. Classic script (global ENGINE_FLOOR_RUN); also a Node module. The floor page (app/floor/floor.js) and the
   database step (tools/floor_sql.js) follow the same rules: the ready list and the one-lead rule are checked again by the database. */
const ENGINE_FLOOR_RUN = (function () {
  const OPEN = ['Running', 'On hold', 'Paused'];

  /* flNeeds(sections, section) → the section numbers that must be Finished first. needs_sections as given; an empty list = none; not
     given (null) = the process section before it by number (guess 2, 75%: the safe order when unknown); the first process section none */
  function flNeeds(sections, section) {
    const row = sections.find(s => s.section === section);
    if (row && Array.isArray(row.needs_sections)) { return row.needs_sections.slice(); }
    const before = sections.map(s => s.section).filter(n => n >= 3 && n < section).sort((a, b) => b - a);
    return before.length ? [before[0]] : [];
  }

  /* flCards(workOrders, runs, me) → the cards of My jobs (F2): first the sections I run (blue), then the ready ones (green), then the ones
     on hold that I lead (red); each group by work order in list order, then section. A work order: { wo_id, serial, status, sections,
     steps: { section: count } }; a run: { run_id, wo_id, section, lead, status, done }. A section another lead runs shows only on his phone.
     Sections 1 and 2 are never cards. A work order Done or Cancelled has none. */
  function flCards(workOrders, runs, me) {
    const run = [], ready = [], hold = [];
    workOrders.forEach(function (wo) {
      if (wo.status === 'Done' || wo.status === 'Cancelled') { return; }
      const mine = runs.filter(r => r.wo_id === wo.wo_id);
      const finished = n => mine.some(r => r.section === n && r.status === 'Finished');
      const open = n => mine.find(r => r.section === n && OPEN.indexOf(r.status) >= 0);
      const secs = wo.sections.map(s => s.section).filter(n => n >= 3).sort((a, b) => a - b);
      secs.forEach(function (n) {
        const of = (wo.steps && wo.steps[n]) || 0;
        const card = { wo_id: wo.wo_id, serial: wo.serial, section: n, of: of, done: 0 };
        const o = open(n);
        if (o) {
          if (o.lead !== me) { return; }
          card.run_id = o.run_id; card.done = o.done || 0;
          card.state = o.status === 'On hold' ? 'hold' : 'running';
          (card.state === 'hold' ? hold : run).push(card);
          return;
        }
        if (finished(n)) { return; }
        if (flNeeds(wo.sections, n).every(finished)) { card.state = 'ready'; ready.push(card); }
      });
    });
    return run.concat(ready, hold);
  }

  /* flSteps(steps, section) → the section's steps in Seq order (a sub-step is a step on the phone: 4.4.1 is a reading) */
  function flSteps(steps, section) {
    return steps.filter(s => s.section === section).sort((a, b) => a.seq - b.seq);
  }

  /* flNext(list, records) → { index, wait, end }: the first step with no record; a hold whose record has no supervisor_at is waited on
     (the steps after it wait: spec FLOOR RULES); end when every step has a record. A NOT OK is a record (S4 adds the repair path). */
  function flNext(list, records) {
    for (let i = 0; i < list.length; i++) {
      const r = records.find(x => x.key === list[i].key);
      if (!r) { return { index: i, wait: false }; }
      if (list[i].step_type === 'Hold' && !r.supervisor_at) { return { index: i, wait: true }; }
    }
    return { index: list.length, wait: false, end: true };
  }

  /* flJudge(step, value) → { result, slip }: OK inside Min and Max (either may be missing), NOT OK outside; RECORDED when the step is Record
     only or no limit is given. slip (guess 6, 70%): more than ten times Max, or under a tenth of Min when Min is over 0: Enter asks twice */
  function flJudge(step, value) {
    const v = Number(value);
    const has = x => x !== null && x !== undefined && x !== '';
    const lo = has(step.min) ? Number(step.min) : null, hi = has(step.max) ? Number(step.max) : null;
    if (step.limit_status !== 'Given' || (lo === null && hi === null)) { return { result: 'RECORDED', slip: false }; }
    const ok = (lo === null || v >= lo) && (hi === null || v <= hi);
    const slip = (hi !== null && hi > 0 && v > hi * 10) || (lo !== null && lo > 0 && v < lo / 10);
    return { result: ok ? 'OK' : 'NOT OK', slip: slip };
  }

  /* flWarnIcons(text) → the icons of a Warning, by keywords anywhere in the text (F4; TANK-01's warnings start with none of the skill's
     six words): goggles, fire, fumes, cylinder, lifting, wet; a warning with no keyword: the general sign (85%) */
  const WARN = [['goggles', /\b(laser|goggles?)\b/i], ['fire', /\b(acetone|spray|fire|sr ?998)\b/i], ['fumes', /\b(vapou?r|fumes?|ventilated)\b/i],
    ['cylinder', /\b(nitrogen|cylinders?)\b/i], ['lifting', /\b(lift|turn|persons|kg)\b/i], ['wet', /\b(floor dry|wet)\b/i]];
  function flWarnIcons(text) {
    if (!text || !String(text).trim()) { return []; }
    const out = WARN.filter(w => w[1].test(text)).map(w => w[0]);
    return out.length ? out : ['warning'];
  }

  /* flDefects(defects, sectionName) → up to six codes for a section (F4d, part 6: the section's type from its name, 85%); codes with a photo
     first, then table order. Set-up: the test weld codes; leak test: leak, pinhole and root; final: final and a lifted edge */
  const KINDS = [
    [/incoming/i, [['Incoming']]], [/set-?up/i, [['Weld', ['WLD-LOW', 'WLD-HIGH', 'WLD-BURN']]]],
    [/leak/i, [['Leak test'], ['Weld', ['WLD-PIN', 'WLD-ROOT']]]], [/paint/i, [['Paint']]], [/insulation/i, [['Insulation']]],
    [/final|handover/i, [['Final'], ['Insulation', ['INS-LIFT']]]], [/fit-?up/i, [['Fit-up'], ['Weld']]], [/marking/i, [['Dimension'], ['Weld']]],
    [/weld/i, [['Weld']]]
  ];
  function flDefects(defects, sectionName) {
    const k = KINDS.find(x => x[0].test(sectionName || ''));
    const photoFirst = list => list.filter(d => d.photo).concat(list.filter(d => !d.photo));
    let out = [];
    if (!k) { out = photoFirst(defects); } else {
      k[1].forEach(function (part) {
        const list = defects.filter(d => d.section_type === part[0] && (!part[1] || part[1].indexOf(d.code) >= 0));
        out = out.concat(photoFirst(list));
      });
    }
    return out.slice(0, 6).map(d => d.code);
  }

  /* flSummary(run, people, records) → { minutes, labour, ok, notok, people }: the section's minutes start to finish; labour minutes = the sum
     over everyone's join to leave (an open leave = the finish); ✓ = OK and RECORDED, ✗ = NOT OK; a hold is neither */
  const ms = t => new Date(t).getTime();
  function flSummary(run, people, records) {
    const end = ms(run.finished_at);
    const minutes = Math.round((end - ms(run.started_at)) / 60000);
    let labour = 0;
    const who = [];
    people.forEach(function (p) {
      labour += (Math.min(p.left_at ? ms(p.left_at) : end, end) - ms(p.joined_at)) / 60000;
      if (who.indexOf(p.person_id) < 0) { who.push(p.person_id); }
    });
    return { minutes: minutes, labour: Math.round(labour), ok: records.filter(r => r.result === 'OK' || r.result === 'RECORDED').length,
      notok: records.filter(r => r.result === 'NOT OK').length, people: who };
  }

  /* flLine(step, lang) → one language on the screen (F9): Gujarati when the step has a line (the "(draft)" mark is for the Builder, not
     the floor), else English; Hindi shows English until Hindi lines exist */
  function flLine(step, lang) {
    if (lang === 'gu' && step.action_gu && String(step.action_gu).trim()) { return String(step.action_gu).replace(/\s*\(draft\)\s*$/i, '').trim(); }
    return step.action;
  }

  /* flQueue(rows) → { send, refused }: the rows waiting on the phone, in the order they were made (n), the refused ones kept apart */
  function flQueue(rows) {
    const s = rows.slice().sort((a, b) => a.n - b.n);
    return { send: s.filter(r => !r.refused), refused: s.filter(r => r.refused) };
  }

  return { flNeeds, flCards, flSteps, flNext, flJudge, flWarnIcons, flDefects, flSummary, flLine, flQueue };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_FLOOR_RUN;
