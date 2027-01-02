/* Floor App engine (build 79, S3; build 79b, S4: rounds, skips, the repeat after a failed test, the repair limit, set-ups, pauses, the
   supervisor's list, tests/golden56.js; project doc claude/ui_floor_screens_79.md, spec/example_floor_79.md): what the phone works out from the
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
          card.run_id = o.run_id; card.done = Math.min(o.done || 0, of);   /* never past the section's steps (FLOOR_TRY_10DEC finding 1) */
          card.state = o.status === 'On hold' ? 'hold' : o.status === 'Paused' ? 'paused' : 'running';
          (card.state === 'hold' ? hold : run).push(card);
          return;
        }
        if (finished(n)) { return; }
        /* 79b: a run stopped at the repair limit keeps the section until the supervisor answers the call (released); 84: a run stopped
           for safety (🛡️) keeps it until a Supervisor or QC person releases it */
        const stop = mine.filter(r => r.section === n && r.status === 'Stopped' && ((r.stop_why === 'repair_limit' && !r.released) || r.stop_why === 'safety'));
        if (stop.length) {
          if (stop[stop.length - 1].lead === me) { card.run_id = stop[stop.length - 1].run_id; card.done = stop[stop.length - 1].done || 0; card.state = 'stopped'; hold.push(card); }
          return;
        }
        if (flNeeds(wo.sections, n).every(finished)) { card.state = 'ready'; ready.push(card); }
      });
    });
    return run.concat(ready, hold);
  }

  /* flSteps(steps, section) → the section's steps in Seq order (a sub-step is a step on the phone: 4.4.1 is a reading) */
  function flSteps(steps, section) {
    return steps.filter(s => s.section === section).sort((a, b) => a.seq - b.seq);
  }

  /* flView(list, records, run) → per step of the list the record that counts (79b): the run's round is run.attempt (1, then 2 after the
     first repeat ...); a step of the round (run.round_keys) counts only with a record of this attempt; any other step keeps its newest
     record. No run: the newest record per step. null = not done */
  function flView(list, records, run) {
    const att = run && run.attempt ? run.attempt : null;
    const round = run && Array.isArray(run.round_keys) ? run.round_keys : [];
    return list.map(function (s) {
      let mine = records.filter(r => r.key === s.key && !r.undone_at);   /* an untick does not count (79b, finding 4) */
      if (att && att > 1 && round.indexOf(s.key) >= 0) { mine = mine.filter(r => (r.attempt || 1) === att); }
      if (att) { mine = mine.filter(r => (r.attempt || 1) <= att); }
      return mine.reduce((a, r) => (!a || (r.attempt || 1) >= (a.attempt || 1) ? r : a), null);
    });
  }
  /* build 83: a NOT OK the supervisor let go ahead (🙋, sign_result OK) is passed: no failed step (it stays a fail in the reports) */
  const passedRec = r => !!r && r.result === 'NOT OK' && r.sign_result === 'OK';
  const failedOf = (list, view) => list.filter((s, i) => view[i] && ((view[i].result === 'NOT OK' && !passedRec(view[i])) || view[i].sign_result === 'NOT OK')).map(s => s.key);
  /* a test section (its Restart step says "full test": TANK-01 9) keeps the repair path of 79b: a ✗ goes on to the repair step */
  const isTestSection = sec => !!sec && /full test/i.test(String(sec.restart_step || ''));

  /* flNext(list, records, run) → { index, wait, skip, end, repair, failed }: the first step not done; a hold whose record has no
     supervisor_at is waited on (the steps after it wait: spec FLOOR RULES); a hold signed NOT OK stops there for the repeat; a step with
     no record shows its skip rule (flSkip: auto = the phone skips it, may = the lead may). At the end, failed = the steps whose record
     that counts is NOT OK: the section cannot finish until they are done again (repair: true; flRepeat) */
  /* build 83 (FROM_UI_CHAT_11DEC 5.1): with the section given, a NOT OK of an Action or Reading step outside a test section stops there:
     choose (🔁 do again or 🙋 ask the supervisor); asked and not signed: wait (ask); signed "go ahead": passed, on to the next step; signed
     no: the repeat of that step (repair). With no section (the callers of 79b) a NOT OK counts as done, as before */
  function flNext(list, records, run, section) {
    const view = flView(list, records, run);
    const choose = !!section && !isTestSection(section);
    for (let i = 0; i < list.length; i++) {
      const r = view[i];
      if (!r) {
        const out = { index: i, wait: false };
        const k = flSkip(list[i], list, records, run);
        if (k) { out.skip = k; }
        return out;
      }
      if (list[i].step_type === 'Hold' && !r.supervisor_at) { return { index: i, wait: true }; }
      if (list[i].step_type === 'Hold' && r.sign_result === 'NOT OK') { return { index: i, wait: false, repair: true, failed: [list[i].key] }; }
      if (list[i].step_type !== 'Hold' && r.result === 'NOT OK' && !passedRec(r)) {
        if (r.asked_at && !r.supervisor_at) { return { index: i, wait: true, ask: true }; }
        if (r.asked_at && r.sign_result === 'NOT OK') { return { index: i, wait: false, repair: true, failed: [list[i].key] }; }
        if (choose && !r.asked_at) { return { index: i, wait: false, choose: true }; }
      }
    }
    const failed = failedOf(list, view);
    const out = { index: list.length, wait: false, end: true, failed: failed };
    if (failed.length) { out.repair = true; }
    return out;
  }

  /* step numbers compared part by part: 3.10 after 3.9 */
  const noCmp = function (a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) { return d; } }
    return 0;
  };
  const GOOD = ['OK', 'RECORDED', 'SKIPPED'];

  /* flSkip(step, list, records, run) → 'auto' | 'may' | null: the step's Skip if rule, read from its words (guess 121, 80%):
     "Skip if 4.2 = YES" auto when 4.2 was answered YES; "Skip if 9.6 = PASS" auto when 9.6 counts OK; "Skip if 3.1 to 3.6 are all OK" auto
     when every step of that range counts OK (or skipped); any other rule: the lead may skip (⏭); no rule: null */
  function flSkip(step, list, records, run) {
    const rule = step && step.skip_if ? String(step.skip_if) : '';
    if (!rule.trim()) { return null; }
    const view = flView(list, records, run);
    const recOf = no => { const i = list.findIndex(s => s.step_no === no); return i >= 0 ? view[i] : null; };
    let m = rule.match(/(\d+(?:\.\d+)+)\s*=\s*YES/i);
    if (m) { const r = recOf(m[1]); return r && r.answer === 'YES' ? 'auto' : null; }
    m = rule.match(/(\d+(?:\.\d+)+)\s*=\s*PASS/i);
    if (m) { const r = recOf(m[1]); return r && (r.result === 'OK' || r.result === 'RECORDED') ? 'auto' : null; }
    m = rule.match(/(\d+(?:\.\d+)+)\s+to\s+(\d+(?:\.\d+)+)\s+are\s+all\s+OK/i);
    if (m) {
      const idx = list.map((s, i) => i).filter(i => list[i].key !== step.key && noCmp(list[i].step_no, m[1]) >= 0 && noCmp(list[i].step_no, m[2]) <= 0);
      return idx.length && idx.every(i => view[i] && GOOD.indexOf(view[i].result) >= 0) ? 'auto' : null;
    }
    return 'may';
  }

  /* flAsks(step, list) → 'yesno' when another step skips on "<this step> = YES" (TANK-01 4.2: machine set this shift?), else null */
  function flAsks(step, list) {
    const re = new RegExp('(^|[^0-9.])' + String(step.step_no).replace(/\./g, '\\.') + '\\s*=\\s*YES', 'i');
    return list.some(s => s.key !== step.key && s.skip_if && re.test(s.skip_if)) ? 'yesno' : null;
  }

  /* flRepeat(section, list, records, run) → { from, keys } | null: after a failed test the steps done again (the next attempt). A section
     whose Restart step says "full test" (TANK-01 9: "9.1 (the full test)") repeats from that step to its end; any other section repeats only
     the failed steps (4.4 read again; a hold signed NOT OK: the hold again) (guess 122, 70%) */
  function flRepeat(section, list, records, run) {
    const view = flView(list, records, run);
    const failed = failedOf(list, view);
    if (!failed.length) { return null; }
    const rs = section && section.restart_step ? String(section.restart_step) : '';
    const m = rs.match(/^\s*(\d+(?:\.\d+)+)/);
    if (m && /full test/i.test(rs)) {
      const at = list.findIndex(s => s.step_no === m[1]);
      if (at >= 0) { return { from: m[1], keys: list.slice(at).map(s => s.key) }; }
    }
    const keys = list.filter(s => failed.indexOf(s.key) >= 0).map(s => s.key);
    return { from: list.find(s => s.key === keys[0]).step_no, keys: keys };
  }

  /* flRepairs(list, run) → { done, limit, stop }: repairs done = attempt - 1; the limit = the Max of the section's step counted in
     "repairs" (TANK-01 9.7; VN-0014, open) when given; stop when the repairs done reach it: the app stops and tells the supervisor */
  function flRepairs(list, run) {
    const done = Math.max(0, ((run && run.attempt) || 1) - 1);
    const s = list.find(x => /^repairs?$/i.test(String(x.unit || '').trim()) && x.max !== null && x.max !== undefined && x.max !== '' && !isNaN(Number(x.max)));
    const limit = s ? Number(s.max) : null;
    return { done: done, limit: limit, stop: limit !== null && done >= limit };
  }

  /* flSetups(setups, sopId, section, at, hours) → the set-ups a section may use instead of its own: the same SOP and section (the same
     machine, guess 124), finished in the last 12 hours (this shift, guess 123), done there (not taken from another); newest first */
  function flSetups(setups, sopId, section, at, hours) {
    const h = hours || 12, t = new Date(at).getTime();
    return setups.filter(x => x.sop_id === sopId && x.section === section && !x.setup_from_wo && x.finished_at &&
        new Date(x.finished_at).getTime() <= t && t - new Date(x.finished_at).getTime() <= h * 3600000)
      .sort((a, b) => new Date(b.finished_at) - new Date(a.finished_at))
      .map(x => ({ wo_id: x.wo_id, serial: x.serial, finished_at: x.finished_at }));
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
  const HAZARDS = WARN.map(w => w[0]).concat(['warning']);
  function flWarnIcons(text, hazards) {
    /* 84b (6.4): the icons picked on the step (hazards: a list or "a, b") when any is known; the keyword search only for a step with none */
    const hz = (Array.isArray(hazards) ? hazards : String(hazards || '').split(',')).map(x => String(x).trim().toLowerCase()).filter(x => HAZARDS.indexOf(x) >= 0);
    if (hz.length) { return hz; }
    if (!text || !String(text).trim()) { return []; }
    const out = WARN.filter(w => w[1].test(text)).map(w => w[0]);
    return out.length ? out : ['warning'];
  }

  /* flDefects(defects, sectionName) → up to six codes for a section (F4d, part 6: the section's type from its name, 85%); codes with a photo
     first, then table order. Set-up: the test weld codes; leak test: leak, pinhole and root; final: final and a lifted edge */
  const KINDS = [
    [/incoming/i, [['Incoming']]], [/set-?up/i, [['Set-up'], ['Weld', ['WLD-LOW', 'WLD-HIGH', 'WLD-BURN']]]],   /* 83: the Set-up codes first (SET-OUT) */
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

  /* flSummary(run, people, records, pauses) → { minutes, labour, paused, ok, notok, skipped, people }: the section's minutes start to finish
     less the pauses; labour minutes = the sum over everyone's join to leave (an open leave = the finish) less the pauses inside it (a pause
     stops the clock for everyone); ✓ = OK and RECORDED, ✗ = NOT OK and a hold signed NOT OK; a skip is neither */
  const ms = t => new Date(t).getTime();
  const overlap = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  function flSummary(run, people, records, pauses) {
    const start = ms(run.started_at), end = ms(run.finished_at);
    const P = (pauses || []).map(p => [ms(p.paused_at), p.resumed_at ? ms(p.resumed_at) : end]);
    const stopped = (a, b) => P.reduce((t, p) => t + overlap(a, b, p[0], p[1]), 0);
    const paused = stopped(start, end);
    const minutes = Math.round((end - start - paused) / 60000);
    let labour = 0;
    const who = [];
    people.forEach(function (p) {
      const a = ms(p.joined_at), b = Math.min(p.left_at ? ms(p.left_at) : end, end);
      labour += Math.max(0, b - a - stopped(a, b)) / 60000;
      if (who.indexOf(p.person_id) < 0) { who.push(p.person_id); }
    });
    return { minutes: minutes, labour: Math.round(labour), paused: Math.round(paused / 60000), ok: records.filter(r => r.result === 'OK' || r.result === 'RECORDED').length,
      notok: records.filter(r => r.result === 'NOT OK' || r.sign_result === 'NOT OK').length, skipped: records.filter(r => r.result === 'SKIPPED').length, people: who };
  }

  /* flDoneView(summary) → { people, ok, notok }: what F6 shows after Finish (79d, FLOOR RULES "No work time on the floor"): the names and the
     ✓ and ✗ counts; the minutes stay in the summary and in the database, only hidden */
  function flDoneView(summary) {
    if (!summary) { throw new Error('engine.flDoneView: the summary is missing'); }
    return { people: (summary.people || []).slice(), ok: summary.ok, notok: summary.notok };
  }
  /* flTimeShown(text, planLines) → the time words, numbers and clock times on a screen's text (79d): the SOP's own lines (a step may say
     "30 min": the plan) are taken out first; a reading unit per minute (L/min) is no time; each find once, in the order found */
  const TIME_RE = /(\d+(?:\.\d+)?\s*(?:minutes|minute|mins|min|seconds|second|secs|sec|hours|hour|hrs|hr)(?![A-Za-z/]))|(\b\d{1,2}:\d{2}(?::\d{2})?\b)|([⏱⏲⌚🕐-🕧])|(મિનિટ|કલાક|સેકન્ડ)/gu;
  function flTimeShown(text, planLines) {
    if (typeof text !== 'string') { throw new Error('engine.flTimeShown: the screen text is missing'); }
    let t = text;
    (planLines || []).filter(x => typeof x === 'string' && x.trim()).sort((a, b) => b.length - a.length).forEach(function (l) { t = t.split(l).join(' '); });
    const out = [];
    let m; TIME_RE.lastIndex = 0;
    while ((m = TIME_RE.exec(t)) !== null) {
      if (m[1] && /\/\s*$/.test(t.slice(0, m.index))) { continue; }
      const f = m[0].trim(); if (out.indexOf(f) < 0) { out.push(f); }
    }
    return out;
  }

  /* flSuper(workOrders, holds, calls) → the supervisor's list (79b): the repair-limit stops first, then the holds that wait (oldest first),
     then the bells (oldest first) (guess 125); each with the serial */
  function flSuper(workOrders, holds, calls, me) {
    const serial = id => { const w = workOrders.find(x => x.wo_id === id); return w ? w.serial : ''; };
    const by = k => (a, b) => ms(a[k]) - ms(b[k]);
    const call = x => ({ kind: 'call', call_id: x.call_id, why: x.why || 'bell', wo_id: x.wo_id, serial: serial(x.wo_id), section: x.section, person_id: x.person_id, run_id: x.run_id, at: x.at });
    const lim = calls.filter(x => x.why === 'repair_limit').sort(by('at')).map(call);
    /* 84c (12DEC 5 k): a hold with a person called reaches only that person */
    const hl = holds.filter(x => !x.called || !me || x.called === me || x.next === true).sort(by('operator_at')).map(x => Object.assign({ kind: 'hold', rec_id: x.rec_id, run_id: x.run_id, wo_id: x.wo_id,
      serial: serial(x.wo_id), section: x.section, key: x.key, lead: x.lead, at: x.operator_at, called: x.called || null, crew: x.crew || [], ask: !!x.ask, serial_photo: x.serial_photo || null },   /* 84d (12DEC 5 k): the serial's photo */
      x.next === true && x.called !== me ? { next: true } : {}));   /* 90 (16DEC 3 b): a hold not signed in time moved to me */
    const bell = calls.filter(x => x.why !== 'repair_limit').sort(by('at')).map(call);
    return lim.concat(hl, bell);
  }

  /* flHoldPhotoNames(holds) → the serial photos of the holds (sop_floor_jobs serial_photo, 84d), each once, for the photo read door (12DEC 5 k) */
  function flHoldPhotoNames(holds) {
    const out = [];
    (holds || []).forEach(h => { const n = h && h.serial_photo; if (n && out.indexOf(n) < 0) { out.push(n); } });
    return out;
  }

  /* flCanSign(person, run) → a Supervisor or QC person signs a hold, never on a run they lead (spec USERS AND ROLES; FLOOR_PEOPLE part 6.8) */
  function flCanSign(person, run, step, qcNone) {
    const r = flRoles(person), named = flSignRole(step);   /* 84b (12DEC 4 g): a hold that names a role is signed only by that role */
    const need = named === 'QC' && qcNone === true ? 'Supervisor' : named;   /* 84e (14DEC 3): no QC person yet: the supervisor signs */
    if (!person || person.id === (run && run.lead)) { return false; }
    if (inCrew(run, person.id)) { return false; }   /* 96 (FOUND NOT FIXED (95) (5)): nobody in the run's crew signs its hold, not a helper either */
    return need ? r.indexOf(need) >= 0 : (r.indexOf('Supervisor') >= 0 || r.indexOf('QC') >= 0);
  }
  /* inCrew(run, id) → true when id is in the run's crew (96): run.crew holds ids or { person_id } rows, a helper who left included */
  function inCrew(run, id) {
    return !!(run && Array.isArray(run.crew) && run.crew.some(x => (x && typeof x === 'object' ? x.person_id : x) === id));
  }
  /* flSignUndoLeft(sign, me, now) → the whole seconds left to undo a hold sign (96, FOUND NOT FIXED (95) (4) shape a: 1 minute, as a tick),
     0 when it is final or not mine; a phone clock behind the sign gives the whole minute (the server checks by the two phone times) */
  function flSignUndoLeft(sign, me, now) {
    if (!sign || !me || sign.by !== me || !sign.at) { return 0; }
    const d = ms(now) - ms(sign.at);
    if (d < 0) { return 60; }
    return d >= 60000 ? 0 : Math.ceil((60000 - d) / 1000);
  }
  /* flQcNone(jobs) → true while no active floor person holds the QC role (84e, FROM_UI_CHAT_14DEC section 3): the jobs' held roles, else the
     people list; nothing known: true (the database decides the same way: private.sop_floor_sign_role) */
  function flQcNone(jobs) {
    if (jobs && Array.isArray(jobs.held)) { return jobs.held.indexOf('QC') < 0; }
    return !((jobs && jobs.people) || []).some(p => flRoles(p).indexOf('QC') >= 0);
  }
  /* flPicCaption(pic, lang) → the caption under a picture on the phone (84e, FROM_UI_CHAT_13DEC 2 h; contract 1.16): caption_gu or caption_hi
     in the phone's language with the "(draft)" mark off and the caption's "Picture n:" label in front, else the caption as written */
  function flPicCaption(pic, lang) {
    if (!pic || typeof pic !== 'object') { return ''; }
    const en = String(pic.caption || '').trim();
    const f = lang === 'gu' ? pic.caption_gu : lang === 'hi' ? pic.caption_hi : null;
    const t = f && String(f).trim() ? String(f).replace(/\s*\(draft\)\s*$/i, '').trim() : '';
    if (!t) { return en; }
    const m = /^(Picture\s+\d+)\s*:/i.exec(en);
    return m && t.indexOf(m[1]) !== 0 ? m[1] + ': ' + t : t;
  }
  /* flCallList(people, run, step, not) → the people the lead may call to sign a hold or an asked ✗ (84c, FROM_UI_CHAT_12DEC 5 i): those who may
     sign it (flCanSign: the role the hold names, never the lead), less the ids in not (🔁 call another: the list again without him), by name */
  function flCallList(people, run, step, not, qcNone) {
    const out = (people || []).filter(p => flCanSign(p, run, step, qcNone) && (not || []).indexOf(p.id) < 0);   /* 84e: the QC fallback */
    return out.sort((a, b) => String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1 : 1);
  }
  /* flCalls(rec) → the calls of a record, oldest first (84c, 12DEC 5 j): each earlier call with "changed, did not come", then the one now */
  function flCalls(rec) {
    if (!rec) { return []; }
    const old = Array.isArray(rec.calls) ? rec.calls.map(c => ({ person: c.person, by: c.by, at: c.at, ended: c.ended || null, ended_at: c.ended_at || null })) : [];
    return rec.called ? old.concat([{ person: rec.called, by: rec.called_by || null, at: rec.called_at || null, ended: null, ended_at: null }]) : old;
  }
  /* flSignRole(step) → the role a hold names (84b, FROM_UI_CHAT_12DEC 4 g; 84e: its Signed by first): "QC" → QC, "supervisor" → Supervisor, else null */
  function flSignRole(step) {
    if (!step || step.step_type !== 'Hold') { return null; }
    const by = String(step.signed_by || '');   /* 84e (14DEC 3): the hold's Signed by first ("Operator + QC"), then its words (plans before 84e) */
    if (/\bQC\b/.test(by)) { return 'QC'; }
    if (/\bsupervisor\b/i.test(by)) { return 'Supervisor'; }
    const t = String(step.action || '') + ' ' + String(step.check || '');
    return /\bQC\b/.test(t) ? 'QC' : /\bsupervisor\b/i.test(t) ? 'Supervisor' : null;
  }
  /* flRoles(person) → the floor roles of a person (build 82, Vishal 11 Dec 01:38 IST: "one person can be given multiple roles"): floor_roles
     when the ERP gives it, else [floor_role] */
  /* flCrewList(people, me) → the ids of the people the lead may add at Start (85b, item 19): a Lead or Helper among their floor roles, me
     left out, in the list's order; a Supervisor or QC person only when one of his roles is Lead or Helper */
  function flCrewList(people, me) {
    return (people || []).filter(p => p && p.id !== me && flRoles(p).some(r => r === 'Lead' || r === 'Helper')).map(p => p.id);
  }
  function flRoles(person) {
    if (!person) { return []; }
    if (Array.isArray(person.floor_roles) && person.floor_roles.length) { return person.floor_roles.slice(); }
    return person.floor_role ? [person.floor_role] : [];
  }
  /* flInstallCase({ ua, standalone, installed, dismissed }) → the first screen of the floor link (build 82b, spec.md NEXT JOB 0t13): 'app' (the
     installed app, or this phone installed it or chose ✕ before: sign-in), 'install' (Chrome on Android: one Install button), 'chrome'
     (an app's own browser, WhatsApp, Facebook, a web view, or another Android browser: one Open in Chrome button), 'ios' (an iPhone: the
     two taps as a picture), 'none' (a PC or no browser name: sign-in as before) */
  function flInstallCase(o) {
    const ua = String((o && o.ua) || '');
    if (o && (o.standalone || o.installed || o.dismissed)) { return 'app'; }
    if (/iPhone|iPad|iPod/.test(ua)) { return 'ios'; }
    if (!/Android/.test(ua)) { return 'none'; }
    if (/; wv\)|WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|Telegram|SamsungBrowser|MiuiBrowser|OPR\/|UCBrowser|Firefox/.test(ua)) { return 'chrome'; }
    return /Chrome\//.test(ua) ? 'install' : 'chrome';
  }
  /* flNewMark(step, run) → the small "new" beside a step's number (build 82, FROM_UI_CHAT_11DEC.md 4.2): the step changed live (live_at in
     the plan) after the lead started the section; no run, no mark */
  function flNewMark(step, run) {
    if (!step || !step.live_at || !run || !run.started_at) { return false; }
    return ms(step.live_at) > ms(run.started_at);
  }

  /* the four pause reasons (spec FLOOR RULES; S4) and their icons */
  const PAUSE_REASONS = [['No material', '📦'], ['Waiting for QC', '🔍'], ['Machine down', '🛠️'], ['Called away', '🚶']];

  /* flLine(step, lang) → one language on the screen (F9): Gujarati when the step has a line (the "(draft)" mark is for the Builder, not
     the floor), else English; Hindi shows English until Hindi lines exist */
  const undraft = t => String(t).replace(/\s*\(draft\)\s*$/i, '').trim();
  const inLang = (o, en, gu, hi, lang) => { const f = lang === 'gu' ? gu : lang === 'hi' ? hi : null; return f && o[f] && String(o[f]).trim() ? undraft(o[f]) : o[en]; };
  function flLine(step, lang) {
    return inLang(step, 'action', 'action_gu', 'action_hi', lang);   /* build 83: ह shows action_hi when it exists (contract of 83b), else English */
  }

  /* flDefectName(defect, lang) → the name under the code on F4d (build 79c2): a Gujarati phone shows name_gu with the "(draft)" mark off
     (the mark is for the Builder, as flLine), else the English name; no code: empty */
  function flDefectName(d, lang) {
    if (!d) { return ''; }
    return inLang(d, 'name', 'name_gu', 'name_hi', lang) || '';
  }

  /* flQueue(rows) → { send, refused, dropped }: the rows waiting on the phone, in the order they were made (n), the refused ones kept apart;
     a row refused because its step is in the database already (done_already: a double tap) is dropped by itself (79b, finding 2); a row
     the server took (sent) stays until the next My jobs answer has it, so the screen never goes back a step (the ERP chat's finding 8) */
  const MOOT = ['done_already'];
  function flQueue(rows) {
    const s = rows.slice().sort((a, b) => a.n - b.n);
    return { send: s.filter(r => !r.refused && !r.sent), sent: s.filter(r => !r.refused && r.sent), refused: s.filter(r => r.refused && MOOT.indexOf(r.refused) < 0),
      dropped: s.filter(r => r.refused && MOOT.indexOf(r.refused) >= 0) };
  }

  /* flCanUndo(rec, run, now) → the lead may untick a step in the "3 / 12" list within one minute of its tick (79b, finding 4): not a skip,
     not a hold already signed, not while paused or after the run ended; the untick is kept as an edit (old, new, who, when) */
  function flCanUndo(rec, run, now) {
    if (!rec || rec.undone_at || rec.result === 'SKIPPED' || rec.supervisor_at) { return false; }
    if (!run || (run.status !== 'Running' && run.status !== 'On hold')) { return false; }
    const d = ms(now) - ms(rec.operator_at || rec.at);
    return d >= 0 && d <= 60000;
  }

  /* flWhyIcon(why) → the icon of a refused row's reason (the red cloud's list, 79b finding 2) */
  const WHY = { hold: '⏳', done_already: '✓', run_paused: '⏸', run_stopped: '🛑', run_finished: '🏁', not_yours: '👤', taken: '👥', needs: '🔒', defect_code: '✗',
    photo: '📷', result: '❓', skip: '⏭', setup: '🔧', stopped: '🛑', finished: '🏁', steps_open: '○', failed: '✗', sign_in: '🔑', role: '👤', own: '👤', signed: '✍',
    no_run: '❓', no_step: '❓', reason: '⏸', keys: '🔁', nothing_failed: '🔁', helper: '👥', undo: '↩️' };
  function flWhyIcon(why) { return WHY[String(why || '')] || '⚠️'; }


  /* ---- build 79c, the photo hook (spec/example_photos_79c.md part 2; FLOOR_PEOPLE.md part 10: the read door floor-photo-read takes file
     names of source/Photos alone, or a floor path; send file names only, the ERP chat's finding 6 on erp_sop79) ---- */
  const PHOTO_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png|webp)$/i;
  /* flPhotoFiles(text or list) → the file names in it, in order, each once; "source/Photos/" cut; words, other folders and types left out */
  function flPhotoFiles(v) {
    /* a list holds one name per element (a space makes it no file name); a text is words: split at spaces too; brackets cut both */
    const list = Array.isArray(v), words = list ? v.map(x => String(x === null || x === undefined ? '' : x)) : (typeof v === 'string' ? [v] : []);
    const out = [];
    words.forEach(function (t) {
      t.split(list ? /[|,;()]+/ : /[\s|,;()]+/).forEach(function (w) {
        let x = w.trim();
        if (x.indexOf('source/Photos/') === 0) { x = x.slice('source/Photos/'.length); }
        if (PHOTO_FILE.test(x) && out.indexOf(x) < 0) { out.push(x); }
      });
    });
    return out;
  }
  /* flPhotoNames(plan) → the card photo, the steps' photo_ref by Seq, the defect codes' photos by code: each name once */
  function flPhotoNames(plan) {
    const P = plan || {}, out = [];
    const add = list => list.forEach(n => { if (out.indexOf(n) < 0) { out.push(n); } });
    add(flPhotoFiles(P.sop && P.sop.card_photo));
    (P.steps || []).slice().sort((a, b) => Number(a.seq) - Number(b.seq)).forEach(s => add(flPhotoFiles(s.photo_ref)));
    (P.defects || []).slice().sort((a, b) => String(a.code).localeCompare(String(b.code))).forEach(d => add(flPhotoFiles(d.photo)));
    /* 79c3: then the steps' pictures by Seq, then the drawing views (paths in source/Pictures) */
    (P.steps || []).slice().sort((a, b) => Number(a.seq) - Number(b.seq)).forEach(s => add(flStepPictures(s, P)));
    add(flDrawings(P));
    return out;
  }
  /* ---- build 79c3 (spec/example_pictures_79c3.md part 4): the pictures of the plan (plan.pictures, a work order released after the step
     20261210140000_sop_floor_pictures_79c3); the same rule as ENGINE_TEXT.pictureRefs: the pictures the step's text names, in text order,
     then the ones whose used_at holds the step's Key, in the plan's order; each once; a file path (source/Pictures/...) ---- */
  const PIC_FIELDS = ['action', 'warning', 'check', 'if_fail', 'skip_if'];
  const picKeys = u => String(u === null || u === undefined ? '' : u).match(/\b[A-Z][A-Z0-9]*-\d{4}\b/g) || [];
  /* flStepPictures(step, plan) → the files of the step's pictures */
  function flStepPictures(step, plan) {
    const pics = (plan && plan.pictures) || [], ids = [];
    if (!step || !pics.length) { return []; }
    PIC_FIELDS.forEach(function (f) {
      const re = /Picture (\d+)/g; let m;
      while ((m = re.exec(String(step[f] === null || step[f] === undefined ? '' : step[f]))) !== null) {
        const id = 'Picture ' + m[1];
        if (ids.indexOf(id) < 0 && pics.some(p => p.picture_id === id)) { ids.push(id); }
      }
    });
    pics.forEach(p => { if (ids.indexOf(p.picture_id) < 0 && picKeys(p.used_at).indexOf(step.key) >= 0) { ids.push(p.picture_id); } });
    const out = [];
    ids.forEach(id => { const p = pics.find(x => x.picture_id === id); if (p && p.file && out.indexOf(p.file) < 0) { out.push(p.file); } });
    return out;
  }
  /* flDrawings(plan) → the files of the drawing views D-1, D-2, ... in the plan's order */
  function flDrawings(plan) {
    return ((plan && plan.pictures) || []).filter(p => /^D-\d+$/.test(String(p.picture_id)) && p.file).map(p => p.file);
  }
  /* flStepPhoto(step) → the photo F4 shows: the OK photo first, else the first; none = null */
  function flStepPhoto(step) {
    const l = flPhotoFiles(step && step.photo_ref);
    return l.find(n => /-OK\./i.test(n)) || l[0] || null;
  }
  /* flDefectPhoto(defect) → the first file name in the code's photo words, else null */
  function flDefectPhoto(defect) { return flPhotoFiles(defect && defect.photo)[0] || null; }
  /* flPhotoAsk(names, kept, now) → parts of up to 200 names to ask the door for: not kept, and not missing in the last 12 hours */
  const MISSING_MS = 12 * 3600 * 1000;
  function flPhotoAsk(names, kept, now) {
    const K = kept || {}, have = K.have || {}, miss = K.missing || {}, t = new Date(now).getTime();
    const ask = (names || []).filter((n, i, a) => a.indexOf(n) === i && !have[n] && !(miss[n] && t - new Date(miss[n]).getTime() < MISSING_MS));
    const out = []; for (let i = 0; i < ask.length; i += 200) { out.push(ask.slice(i, i + 200)); }
    return out;
  }
  /* flPhotoKeep(kept, answer, now) → { have: name → path, missing: name → time }; a refused call changes nothing */
  function flPhotoKeep(kept, answer, now) {
    const K = kept || {}, have = Object.assign({}, K.have || {}), missing = Object.assign({}, K.missing || {});
    if (!answer || !answer.ok) { return { have: have, missing: missing }; }
    (answer.photos || []).forEach(p => { have[p.name] = p.path; delete missing[p.name]; });
    (answer.missing || []).forEach(n => { missing[n] = now; });
    (answer.refused || []).forEach(r => { missing[r.name] = now; });
    return { have: have, missing: missing };
  }

  /* build 80b (Change row 130): flRestartNext(runs, woId, section) → the step a new run starts at after a repair-limit stop (restart_next of
     the newest such stop of this work order and section, worked out by the database), else null; flRunSteps(list, run) → the steps of a
     run from its restart step on (every step when it has none, or names a step not in the list) */
  function flRestartNext(runs, woId, section) {
    const st = (runs || []).filter(r => r.wo_id === woId && Number(r.section) === Number(section) && r.status === 'Stopped' && r.stop_why === 'repair_limit')
      .sort((a, b) => String(a.started_at || '') < String(b.started_at || '') ? -1 : 1);
    const last = st[st.length - 1];
    return last && last.restart_next ? String(last.restart_next) : null;
  }
  function flRunSteps(list, run) {
    const rs = run && run.restart_step ? String(run.restart_step) : '';
    const at = rs ? list.findIndex(s => String(s.step_no) === rs) : -1;
    return at > 0 ? list.slice(at) : list;
  }

  /* build 80c (Floor App build 8; FROM_UI_CHAT_11DEC.md, Vishal 11 Dec 2026 00:10 IST: "a newcomer should get what exactly to do without
     help or thinking"). Cases: tests/golden69.js.
     flValues(text) → the target numbers of a Check text, in the order written, each once: a number with its unit (400 W, 85 %, 90°), a range
     (125 to 175 mm), a list with one unit at the end (115, 220, 880 mm), a size (380 × 70 mm; 35 × 35 with no unit), a tolerance (±3 mm);
     "about" keeps the number with ≈. Not a target: a number inside a name or code (SST-01, 3/8", S11), a step number (3.7), a count (12 angles). */
  const UNITS = ['mm/s', 'L/min', 'minutes', 'minute', 'mins', 'min', 'inch', 'mm', 'cm', 'kW', 'kHz', 'Hz', 'W', 'bar', 'Nm', 'kg', '°C', '°', '%', 'sec', 's', 'V', 'mA', 'A', 'ml', 'm'];
  const NUM = '\\d+(?:\\.\\d+)?';
  const UNIT = '(?:' + UNITS.map(u => u.replace(/[/.%°]/g, m => '\\' + m)).join('|') + ')(?![A-Za-z0-9])';
  const VAL_RE = new RegExp('(?<![\\w\\-/.±"])(about\\s+|approx\\.?\\s+)?(±\\s*)?(' + NUM + '(?:\\s*,\\s*' + NUM + ')*(?:\\s*(?:to|-|–)\\s*' + NUM + ')?(?:\\s*×\\s*' + NUM + ')*)' +
    '(?:\\s*(' + UNIT + ')|(?<=×\\s*' + NUM + '))', 'gi');
  function flValues(text) {
    const out = [];
    String(text || '').replace(VAL_RE, function (m, about, pm, num, unit) {
      if (!unit && !/×/.test(num)) { return m; }
      if (/,/.test(num) && !unit) { return m; }
      if (unit && unit.length === 1 && /[A-Za-z]/.test(unit) && unit !== unit.toUpperCase() && unit !== 's' && unit !== 'm') { return m; }
      const v = (about ? '≈' : '') + (pm ? '±' : '') + num.replace(/\s*×\s*/g, ' × ').replace(/\s*,\s*/g, ', ') + (unit ? (unit === '%' ? ' %' : /^°/.test(unit) ? unit : ' ' + unit) : '');
      if (out.indexOf(v) < 0) { out.push(v); }
      return m;
    });
    return out;
  }
  /* the lines of a clubbed text by their part label (i., ii. ...); a text with no label is one part with label '' */
  function partsOf(text) {
    const out = [];
    String(text || '').split('\n').forEach(function (ln) {
      const m = ln.match(/^\s*([ivx]+)\.\s+(.*)$/);
      if (m) { out.push({ label: m[1], text: m[2].trim() }); } else if (out.length) { out[out.length - 1].text += ' ' + ln.trim(); } else if (ln.trim()) { out.push({ label: '', text: ln.trim() }); }
    });
    return out.map(p => ({ label: p.label, text: p.text.replace(/\s*\(draft\)\s*$/i, '').trim() }));
  }
  const NEEDED = /\[VALUE NEEDED/i;
  /* 85b (item 23): a length the Check gives as a position ("60 mm below the top edge", "80 mm from the left edge") is where to work, not a
     value to set: it stays in the Check line and gets no chip */
  const PLACE_RE = /(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b(?=\s+(?:below|above|from|left of|right of|behind|in front of|away|inside|outside|deep|under|over)\b)/gi;
  const notPlace = t => String(t || '').replace(PLACE_RE, ' ');
  /* the verb of a part line: Gujarati ends with it (the last two words when the last is "કરો": "સેટ કરો", "ચેક કરો"), English starts with it */
  function verbOf(text, gu) {
    const w = text.split(/\s+/);
    if (w.length < 2) { return null; }
    if (gu) { const n = w[w.length - 1] === 'કરો' && w.length > 2 ? 2 : 1; return { verb: w.slice(-n).join(' '), rest: w.slice(0, -n).join(' ') }; }
    return { verb: w[0], rest: w.slice(1).join(' ') };
  }
  /* flParts(step, lang) → { verb, parts: [{ label, text, values, ask }] }: the line in the phone's language (flLine) cut into its parts; when
     at least two parts and at least half of them share one verb, the verb goes once at the top and those parts show the rest of their line
     (a part with another verb keeps its whole line); each part takes the values of its own Check part (flValues) on an Action step (a
     reading keeps its bar, a hold its line); ask (the amber ?) = the Check part waits for a value ([VALUE NEEDED]), or a part of a shared-verb
     row has no number (a setting with no value in the SOP). Never a value the Check does not give. */
  function flParts(step, lang) {
    const gu = lang === 'gu' && step.action_gu && String(step.action_gu).trim();
    const lines = partsOf(flLine(step, lang)), checks = partsOf(step.check), ckl = partsOf(inLang(step, 'check', 'check_gu', 'check_hi', lang) || '');
    const verbs = lines.map(p => (p.label ? verbOf(p.text, !!gu) : null));
    let verb = null;
    if (lines.length >= 2) {
      const n = {}; verbs.forEach(v => { if (v) { n[v.verb] = (n[v.verb] || 0) + 1; } });
      const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
      if (best && n[best] >= 2 && n[best] * 2 >= lines.length) { verb = best; }
    }
    const action = step.step_type === 'Action';
    const waits = action && !!flWait(step);   /* 85b (item 23): a wait step shows no chip: the ▶ and the countdown carry the wait */
    const parts = lines.map(function (p, i) {
      const ck = (lines.length === 1 && !p.label) ? String(step.check || '') : ((checks.find(x => x.label === p.label) || {}).text || '');
      const values = action && !waits ? flValues(notPlace(ck)) : [];
      const shared = verb && verbs[i] && verbs[i].verb === verb;
      const own = p.label ? ((ckl.find(x => x.label === p.label) || checks.find(x => x.label === p.label) || {}).text || '') : '';   /* 84b (12DEC 2 c) */
      return { label: p.label, text: shared ? verbs[i].rest : p.text, values: values, check: own ? noTag(own) : '',
        ask: action && (NEEDED.test(ck) || (!!verb && p.label !== '' && values.length === 0)) };
    });
    return { verb: verb, parts: parts };
  }
  /* flCheckText(step, lang) → the Check the ? button shows: the Gujarati Check (check_gu, build 80c2) on a Gujarati phone when given, the
     "(draft)" mark off (as flLine), else the English Check */
  function flCheckText(step, lang) {
    const t = inLang(step, 'check', 'check_gu', 'check_hi', lang);
    return t ? String(t) : '';
  }

  /* ---- build 83 (FROM_UI_CHAT_11DEC part 5) ---- */
  /* flFailView(step, entry) → { reading, target }: the ✗ screen's reading against its target ("1 bar", "1.5 – 2 bar"; "≥ 5 mm" with only a
     Min, "≤ 0.5 mm" with only a Max); a plain step or no reading: null; a limit not given: the reading only */
  function flFailView(step, entry) {
    const has = x => x !== null && x !== undefined && x !== '';
    const u = step && step.unit ? ' ' + step.unit : '';
    const reading = step && step.step_type === 'Reading' && has(entry) ? String(entry) + u : null;
    let target = null;
    if (step && step.step_type === 'Reading' && step.limit_status === 'Given') {
      if (has(step.min) && has(step.max)) { target = step.min + ' – ' + step.max + u; }
      else if (has(step.min)) { target = '≥ ' + step.min + u; } else if (has(step.max)) { target = '≤ ' + step.max + u; }
    }
    return { reading: reading, target: target };
  }
  /* flIfFail(step, lang) → the If fail line in the phone's language: if_fail_gu or if_fail_hi when given (the "(draft)" mark off), else the
     English line; none: empty */
  function flIfFail(step, lang) {
    if (!step) { return ''; }
    const t = inLang(step, 'if_fail', 'if_fail_gu', 'if_fail_hi', lang);
    return t ? String(t) : '';
  }
  /* flDoneFails(list, records) → F6: the steps that were ✗ in the run (a NOT OK, or a hold signed NOT OK; an untick left out), number and
     code, once each step and code, in step order */
  function flDoneFails(list, records) {
    const out = [];
    list.forEach(function (s) {
      records.filter(r => r.key === s.key && !r.undone_at && (r.result === 'NOT OK' || r.sign_result === 'NOT OK')).forEach(function (r) {
        const code = r.defect_code || '';
        if (!out.some(x => x.step_no === s.step_no && x.code === code)) { out.push({ step_no: s.step_no, code: code }); }
      });
    });
    return out;
  }
  /* flCanEdit(person) → the long press ✏ (5.5): only a floor person the database marks sop_edit (an SOP person with edit or approve) */
  function flCanEdit(person) { return !!(person && person.sop_edit === true); }

  /* ---- build 84, the zero-question floor (FROM_UI_CHAT_11DEC part 6; tests/golden74.js; spec/example_floor_84.md) ---- */
  /* the sentences of a text, each with its full stop; a sentence about the record sheet (the phone is the record: 6.1 item 12) left out */
  /* 84b (12DEC 2 c): a [VALUE NEEDED ...] tag is never printed: a ? stands for it (the amber ? on a part) */
  const noTag = t => String(t).replace(/\s*\[VALUE NEEDED[^\]]*\]/gi, ' ?').replace(/ \?(?=[.,;:])/g, ' ?').replace(/\s{2,}/g, ' ').trim();
  const SHEET = /record sheet|રેકોર્ડ શીટ|रिकॉर्ड शीट/i;
  const sentences = t => String(t).split(/(?<=[.।])\s+(?=[A-Z0-9"(\u0A80-\u0AFF\u0900-\u097F])/);
  const noSheet = t => sentences(t).map(s => s.trim()).filter(s => s && !SHEET.test(s)).join(' ').trim();
  /* flCheckLine(step, lang) → { text, long }: the Check under the action (6.1 item 1), in the phone's language, the "(draft)" mark off,
     the record sheet left out; long = over 160 characters (the phone shows 3 lines and …, a tap shows all) */
  function flCheckLine(step, lang) {
    const t = step ? inLang(step, 'check', 'check_gu', 'check_hi', lang) : '';
    if (step && step.step_type === 'Action' && flWait(step)) { return { text: '', long: false }; }   /* 85b (item 23): the ▶ carries the wait */
    if (!t || !String(t).trim()) { return { text: '', long: false }; }
    const text = noTag(noSheet(undraft(t)));
    return { text: text, long: text.length > 160 };
  }
  /* flToolName(step, lang, glossary) → the tool under the step (item 10): none for "None", "-" or empty; the Glossary's word in the
     phone's language when the plan carries the Glossary (term, gu, hi; "(draft)" off), else the tool as written */
  function flToolName(step, lang, glossary) {
    const t = step && step.tool !== null && step.tool !== undefined ? String(step.tool).trim() : '';
    if (!t || /^(none|-|–|n\/a)$/i.test(t)) { return ''; }
    const own = (lang === 'gu' || lang === 'hi') && step['tool_' + lang] && String(step['tool_' + lang]).trim() ? undraft(step['tool_' + lang]) : '';   /* 84b: contract 1.15 */
    if (own) { return own; }
    if ((lang === 'gu' || lang === 'hi') && Array.isArray(glossary)) {
      const g = glossary.find(x => x && x.term && String(x.term).trim().toLowerCase() === t.toLowerCase());
      if (g && g[lang] && String(g[lang]).trim()) { return undraft(g[lang]); }
    }
    return t;
  }
  /* flRepeatOf(step) → the Repeat count when a whole number over 1, else 1 (item 4); flTapView(step, taps) → { n, of, full } */
  function flRepeatOf(step) {
    const n = Number(step && step.repeat_count);
    return Number.isInteger(n) && n > 1 ? n : 1;
  }
  function flTapView(step, taps) {
    const of = flRepeatOf(step), n = Math.min((taps || []).length, of);
    return { n: n, of: of, full: n >= of };
  }
  /* flWait(step) → { min, about, reading } | null (item 5): a wait the SOP itself gives: a Reading in min with its Min (9.5.1: the phone
     writes the minutes held), or an Action whose Check says "Wait n min", "n minutes passed" or "About n minutes" (about: ✓ before zero) */
  function flWait(step) {
    if (!step) { return null; }
    const has = x => x !== null && x !== undefined && x !== '';
    if (step.step_type === 'Reading' && /^\s*min(utes?)?\s*$/i.test(String(step.unit || '')) && has(step.min)) { return { min: Number(step.min), about: false, reading: true }; }
    if (step.step_type !== 'Action') { return null; }
    const t = String(step.check || '');
    let m = t.match(/\babout\s+(\d+)\s*(?:minutes?|mins?)\b/i);
    if (m) { return { min: Number(m[1]), about: true, reading: false }; }
    m = t.match(/\bwait\s+(\d+)\s*(?:minutes?|mins?)\b/i) || t.match(/\b(\d+)\s*(?:minutes?|mins?)\s+(?:have\s+)?passed\b/i);
    return m ? { min: Number(m[1]), about: false, reading: false } : null;
  }
  /* flWaitLeft(start, min, now) → the seconds left (0 at the end): counted from the start time kept on the phone, so it runs on while
     the phone sleeps or the app shuts */
  function flWaitLeft(start, min, now) {
    return Math.max(0, Math.ceil((ms(start) + Number(min) * 60000 - ms(now)) / 1000));
  }
  /* flGoodBad(step, defects, lang) → { good, bad: [{ file, name }] } | null (item 6): the step's OK photo and each BAD photo; a BAD's name:
     the defect code whose photo it is (its name in the phone's language), else the words of its file name ("low power") */
  function flGoodBad(step, defects, lang) {
    const l = flPhotoFiles(step && step.photo_ref);
    const good = l.find(n => /-OK\./i.test(n));
    const bad = l.filter(n => /-BAD\b/i.test(n));
    if (!good || !bad.length) { return null; }
    return { good: good, bad: bad.map(function (f) {
      const words = (f.match(/-BAD-?([A-Za-z0-9-]*)\./i) || [])[1] || '';
      const ws = words.replace(/-/g, ' ').trim().toLowerCase();   /* 84b (12DEC 2 a): else the code whose English name holds the file's words */
      const d = (defects || []).find(x => flPhotoFiles(x && x.photo).indexOf(f) >= 0) ||
        (ws ? (defects || []).find(x => x && x.name && (' ' + String(x.name).toLowerCase() + ' ').indexOf(' ' + ws + ' ') >= 0) : null);
      return { file: f, name: d ? flDefectName(d, lang) : words.replace(/-/g, ' ').trim() };
    }) };
  }
  /* flListItems(step, lang) → the items of a Check that is a list (item 7), else null: the part after the first ":" split at " · ", or at
     ", " when it holds no second sentence; at least 3 items of at most 40 characters. The phone's language first, else the English Check */
  function listOf(t) {
    const s = String(t || ''), i = s.indexOf(':');
    if (i < 0) { return null; }
    const tail = s.slice(i + 1).trim().replace(/\.\s*$/, '');
    let items;
    if (tail.indexOf(' · ') >= 0) { items = tail.split(' · '); }
    else if (/[.।]\s/.test(tail)) { return null; }
    else { items = tail.split(/,\s*/); }
    items = items.map(x => x.trim()).filter(Boolean);
    return items.length >= 3 && items.every(x => x.length <= 40) ? items : null;
  }
  function flListItems(step, lang) {
    if (!step) { return null; }
    return listOf(flCheckLine(step, lang).text) || (lang !== 'en' ? listOf(flCheckLine(step, 'en').text) : null);
  }
  /* flSerialWrite(step) → the step writes the serial number (item 8: the work order's serial big, with its picture) */
  function flSerialWrite(step) { return /\bwrite\s+(the\s+)?serial\s+(number|no\.?)\b/i.test(String((step && step.action) || '')); }
  /* flSetupAnswer(setups) → item 9 (4.2): the newest set-up of this shift to use (one button ✓), or NO by itself when there is none */
  function flSetupAnswer(setups) {
    const s = (setups || [])[0];
    return s ? { use: { wo_id: s.wo_id, serial: s.serial } } : { auto: 'NO' };
  }
  /* flHelpers(section) → the helpers the section needs (item 14; sections.helper; empty = 0) */
  function flHelpers(section) { const n = Number(section && section.helper); return Number.isInteger(n) && n > 0 ? n : 0; }
  /* flUnitWord(unit, lang) → a unit that is a word in the phone's language (part 6.9; drafts, Divyal checks); mm, bar, W stay */
  const UNIT_WORDS = { passes: { gu: 'પાસ', hi: 'पास' }, pass: { gu: 'પાસ', hi: 'पास' }, repairs: { gu: 'રિપેર', hi: 'रिपेयर' }, repair: { gu: 'રિપેર', hi: 'रिपेयर' },
    pieces: { gu: 'ટુકડા', hi: 'टुकड़े' }, min: { gu: 'મિનિટ', hi: 'मिनट' } };
  function flUnitWord(unit, lang) {
    const u = String(unit || '').trim(), w = UNIT_WORDS[u.toLowerCase()];
    return w && w[lang] ? w[lang] : u;
  }
  /* ---- 🙋 Help (items 17 to 22) ---- */
  const HELP_REASONS = [['unclear', '📋'], ['tool', '🔧'], ['material', '📦'], ['machine', '⚙️'], ['safety', '🛡️'], ['other', '📝']];
  /* flAutoHelp(step) → a ✗ on a step whose If fail says "tell the store" or "tell the supervisor" makes the 🙋 by itself */
  function flAutoHelp(step) {
    const t = String((step && step.if_fail) || '');
    return /tell\s+the\s+store/i.test(t) ? 'store' : /tell\s+the\s+supervisor/i.test(t) ? 'supervisor' : null;
  }
  /* flHelpRoute(reason, auto, held) → who gets it: 🛡️ everyone (All: every Supervisor, QC person and the Production Manager); 📦 and
     "tell the store" Store, ⚙️ Maintenance, while somebody holds that role (held: the roles active people hold); else the Supervisors */
  function flHelpRoute(reason, auto, held) {
    const H = held || [];
    if (reason === 'safety') { return 'All'; }
    if ((reason === 'material' || auto === 'store') && H.indexOf('Store') >= 0) { return 'Store'; }
    if (reason === 'machine' && H.indexOf('Maintenance') >= 0) { return 'Maintenance'; }
    return 'Supervisor';
  }
  /* flHelpState(req) → saved (only on this phone), sent (the server has it), seen, done */
  function flHelpState(q) {
    if (!q || q.local || !q.synced_at) { return 'saved'; }
    return q.done_at ? 'done' : q.seen_at ? 'seen' : 'sent';
  }
  /* flHelpInbox(reqs, me, roles) → the open requests this person answers, by id: to his role (Supervisor and QC take Supervisor and All;
     Store, Maintenance their own) or passed to him; never his own; 🛡️ first, then oldest */
  function flHelpInbox(reqs, me, roles) {
    const R = roles || [], sup = R.indexOf('Supervisor') >= 0 || R.indexOf('QC') >= 0;
    const mine = q => q.passed_to === me || (q.to_role === 'All' && sup) || (q.to_role === 'Supervisor' && sup) ||
      ((q.to_role === 'Store' || q.to_role === 'Maintenance') && R.indexOf(q.to_role) >= 0 && !(q.to_role === 'Maintenance' && q.called && q.called !== me && q.passed_to !== me && q.next !== true));   /* 89: a called Maintenance call to him only; 90: or moved to me (next) */
    return (reqs || []).filter(q => !q.done_at && q.person_id !== me && mine(q))
      .sort((a, b) => ((a.reason === 'safety' ? 0 : 1) - (b.reason === 'safety' ? 0 : 1)) || (ms(a.at) - ms(b.at))).map(q => q.help_id);
  }
  /* flHelpOpen(reqs, me, key, reason) → the open request of this person for this step and reason (a second tap opens it), else null;
     🛡️ is never merged */
  function flHelpOpen(reqs, me, key, reason) {
    if (reason === 'safety') { return null; }
    const q = (reqs || []).find(x => x.person_id === me && !x.done_at && x.reason === reason && (x.key || null) === (key || null));
    return q ? q.help_id : null;
  }
  /* flEscalate(req, settings, now) → late answers (item 22): to the next Supervisor, then the Production Manager, after the minutes Samrat
     gives; none given (Vishal 15:55): switched off, null */
  function flEscalate(q, settings, now) {
    const S0 = settings || {}, a = Number(S0.next_supervisor_min), b = Number(S0.manager_min);
    const hasA = S0.next_supervisor_min !== null && S0.next_supervisor_min !== undefined && S0.next_supervisor_min !== '' && a > 0;
    const hasB = S0.manager_min !== null && S0.manager_min !== undefined && S0.manager_min !== '' && b > 0;
    if (!q || q.done_at || q.seen_at || (!hasA && !hasB)) { return null; }
    const m = (ms(now) - ms(q.at)) / 60000;
    if (hasB && m >= b) { return 'manager'; }
    if (hasA && m >= a) { return 'next'; }
    return null;
  }
  /* ---- build 84b (FROM_UI_CHAT_12DEC; contract 1.15; tests/golden75.js) ---- */
  /* flSecName(section, lang) → the section's name in the phone's language (name_gu, name_hi; "(draft)" off), else English */
  function flSecName(sec, lang) { return sec ? String(inLang(sec, 'name', 'name_gu', 'name_hi', lang) || '') : ''; }
  /* flWarnText(step, lang) → the warning's sentence in the phone's language (warning_gu, warning_hi; "(draft)" off), else English */
  function flWarnText(step, lang) { return step ? String(inLang(step, 'warning', 'warning_gu', 'warning_hi', lang) || '') : ''; }
  /* flNeedsDraft(sections) → the Needs to draft (6.4): a process section after the first with no needs_sections takes the section before it */
  function flNeedsDraft(sections) {
    const P = (sections || []).filter(x => Number(x.section) >= 3).sort((a, b) => a.section - b.section);
    return P.slice(1).filter((x, i) => !(Array.isArray(x.needs_sections) && x.needs_sections.length)).map(function (x) {
      const before = P[P.indexOf(x) - 1];
      return { section: x.section, needs_sections: [before.section] };
    });
  }
  /* ---- build 86, the switch view (FROM_UI_CHAT_15DEC section 8; tests/golden84.js; spec/example_view_86.md) ---- */
  /* flViewScope(jobs) → 8 c: a role view shows the runs of view_runs as its own (lead 'VIEW', the role's stand-in person); else as it came */
  function flViewScope(J) {
    if (!J) { return null; }
    if (!J.viewing || !J.viewing.role || !Array.isArray(J.view_runs) || !J.view_runs.length) { return J; }
    const mine = J.view_runs;
    return Object.assign({}, J, { runs: (J.runs || []).map(r => (mine.indexOf(r.run_id) >= 0 ? Object.assign({}, r, { lead: 'VIEW' }) : r)) });
  }
  /* flViewBar(viewing, lang) → 8 g: "Viewing as Umesh" / "Viewing as QC" (Gujarati and Hindi: drafts, Divyal checks) */
  const VIEW_ROLE_WORDS = { Lead: { gu: 'લીડ', hi: 'लीड' }, Helper: { gu: 'હેલ્પર', hi: 'हेल्पर' }, Supervisor: { gu: 'સુપરવાઇઝર', hi: 'सुपरवाइज़र' }, QC: { gu: 'QC', hi: 'QC' } };
  function flViewBar(viewing, lang) {
    if (!viewing) { return ''; }
    const n = viewing.role ? ((VIEW_ROLE_WORDS[viewing.role] || {})[lang] || viewing.role) : String(viewing.name || '');
    if (lang === 'gu') { return n + ' તરીકે જુઓ છો'; }
    if (lang === 'hi') { return n + ' के रूप में देख रहे हैं'; }
    return 'Viewing as ' + n;
  }
  /* flViewAllowed(act) → 8 a, d: while viewing, only the taps that look */
  const VIEW_TAPS = ['card', 'home', 'close', 'tools', 'steps', 'photo', 'pics', 'drawings', 'check', 'check-more', 'warn-more', 'lang-open', 'lang', 'settings', 'view-back', 'refused'];
  function flViewAllowed(act) { return VIEW_TAPS.indexOf(act) >= 0; }

  /* ---- build 88, the store part 2 (FROM_UI_CHAT_14DEC sections 2 and 3; tests/golden87.js; spec/example_store_88.md) ---- */
  /* flStoreWait(store, wo, section) → while the switch is On and the database lists the section in waits: { store: the Store people }; else null */
  function flStoreWait(store, wo, section) {
    if (!store || !store.wait_on) { return null; }
    const hit = (store.waits || []).some(x => x.wo_id === wo && Number(x.section) === Number(section));
    return hit ? { store: (store.store_people || []).slice() } : null;
  }
  /* flStoreCards(store, queue) → the store cards: tanks to send (Supervisor), requests (Store), tanks to accept (Store); a tap waiting in the
     phone's queue hides its card */
  function flStoreCards(store, queue) {
    if (!store) { return []; }
    const waiting = (queue || []).filter(r => r && r.kind === 'store' && r.store).map(r => r.store);
    const queued = (kinds, wo, sec) => waiting.some(x => kinds.indexOf(x.kind) >= 0 && x.wo_id === wo && (sec === undefined || Number(x.section) === Number(sec)));
    const out = [];
    (store.to_send || []).forEach(function (x) {
      if (queued(['to_store'], x.wo_id)) { return; }
      const o = { kind: 'send', wo_id: x.wo_id, serial: x.serial };
      if (x.why) { o.why = x.why; o.by = x.answer_by_name || ''; }
      out.push(o);
    });
    (store.requests || []).forEach(function (x) {
      if (queued(['issued'], x.wo_id, x.section)) { return; }
      out.push({ kind: 'issue', wo_id: x.wo_id, section: x.section, serial: x.serial, items: x.items || [] });
    });
    (store.to_accept || []).forEach(function (x) {
      if (queued(['accepted', 'not_accepted'], x.wo_id)) { return; }
      out.push({ kind: 'accept', wo_id: x.wo_id, serial: x.serial, by: x.sent_by_name || '' });
    });
    return out;
  }
  /* flStoreItems(items) → one line per part, the quantity first */
  function flStoreItems(items) {
    return (items || []).map(i => (i.qty && String(i.qty).trim() ? String(i.qty).trim() + ' · ' : '') + String(i.material || ''));
  }

  /* ---- build 89, the photo door while viewing and the Maintenance role (FROM_UI_CHAT_16DEC sections 1 and 2; tests/golden88.js) ---- */
  /* flDoorAsk(token, access, names) → the read door's question: a floor token with the site key; else, viewing, the office login (no
     p_token is ever sent then); neither: null (erp_sop86's REPLY "The question, answered") */
  function flDoorAsk(token, access, names) {
    if (token) { return { bearer: 'site', body: { p_token: token, p_names: names || [] } }; }
    if (access) { return { bearer: 'login', body: { p_names: names || [] } }; }
    return null;
  }
  /* flDoorWhy(answer, lang) → 1 b: the door's 403 "floor_view" in plain words (Gujarati and Hindi: drafts, Divyal checks); else '' */
  const DOOR_WHY = { en: 'Photos need "floor view". Ask Raj, Samrat or Vishal.', gu: 'ફોટા માટે "floor view" જોઈએ. રાજ, સમ્રાટ કે વિશાલને પૂછો.', hi: 'फ़ोटो के लिए "floor view" चाहिए. राज, सम्राट या विशाल से पूछें.' };
  function flDoorWhy(a, lang) {
    if (!a || a.status !== 403 || !a.j || a.j.why !== 'floor_view') { return ''; }
    return DOOR_WHY[lang] || DOOR_WHY.en;
  }
  /* flSectionMachines(plan, section) → 2 c: the plan's tools of type Machine named in the section's steps' tool text (the name before ':'),
     in the plan's order; none: [] */
  function flSectionMachines(plan, section) {
    if (!plan) { return []; }
    const text = (plan.steps || []).filter(s => Number(s.section) === Number(section)).map(s => String(s.tool || '').toLowerCase()).join(' | ');
    return (plan.tools || []).filter(t => /^machine$/i.test(String(t.type || '').trim())).map(t => String(t.name || '').split(':')[0].trim())
      .filter((n, i, a) => n && a.indexOf(n) === i && text.indexOf(n.replace(/\s*\([^)]*\)\s*$/, '').toLowerCase()) >= 0);   /* "(welding gas)" is not in the step's words */
  }
  /* flMaintPeople(people, me) → 2 b: the active floor people who hold Maintenance, never me, by name */
  function flMaintPeople(people, me) {
    return (people || []).filter(p => p.active !== false && p.id !== me && flRoles(p).indexOf('Maintenance') >= 0)
      .map(p => ({ id: p.id, name: p.name })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  /* flMaintState(req) → 2 c: a Machine down call to Maintenance: called, onway (On my way), fixed; else null */
  function flMaintState(q) {
    if (!q || q.reason !== 'machine' || q.to_role !== 'Maintenance') { return null; }
    return q.done_at ? 'fixed' : q.seen_at ? 'onway' : 'called';
  }
  /* ---- build 90, calls that move up the line (FROM_UI_CHAT_16DEC section 3; tests/golden89.js; spec/example_escalate_90.md) ---- */
  /* flAlsoLine(also, lang) → 3 b: the caller sees "Also called: <names>", never minutes (Gujarati and Hindi: drafts, Divyal checks) */
  const ALSO = { en: 'Also called: ', gu: 'આમને પણ બોલાવ્યા: ', hi: 'इन्हें भी बुलाया: ' };
  function flAlsoLine(also, lang) {
    const l = Array.isArray(also) ? also.filter(x => x && String(x).trim()) : [];
    return l.length ? (ALSO[lang] || ALSO.en) + l.join(', ') : '';
  }
  /* flFirstCalled(row, me, people) → on the card of a person the call moved to: the name of the one called first; else '' */
  function flFirstCalled(row, me, people) {
    if (!row || !row.called || row.called === me || row.next !== true) { return ''; }
    const p = (people || []).find(x => x.id === row.called);
    return p ? String(p.name || '') : '';
  }
  /* flHomeShown(roles, office) → the Home button on the Floor App (build 88b, FROM_UI_CHAT_18DEC 4 a; Vishal 18 Dec 2026 01:35 IST "except leads
     and helpers other person do have erp logins"): an office sign-in, or a person with any role but Lead and Helper (guess 484, 80%) */
  function flHomeShown(roles, office) {
    if (office) { return true; }
    return (roles || []).some(r => r !== 'Lead' && r !== 'Helper');
  }
  /* flPeopleShown(answer, office) → the 👥 People button in the ⚙ sheet (build 97, FROM_UI_CHAT_28DEC part 1 (1); Vishal 28 Dec 2026 13:20 IST
     "2"): only for an ERP login (office: the Office sign-in, Work as or 👁 View) that the ERP's rule public.floor_people_rights() lets in,
     manage or roles exactly true. answer: that rule's answer read now (an object, or the same as a one-row list; guess 560, 75%); null
     (offline, refused, not asked) → no button. A PIN sign-in never shows it. */
  function flPeopleShown(answer, office) {
    if (!office) { return false; }
    const a = Array.isArray(answer) ? answer[0] : answer;
    if (!a || typeof a !== 'object' || a.ok === false) { return false; }
    return a.manage === true || a.roles === true;
  }
  /* flPeopleUrl(home) → the ERP's Production people page (#/floor-people) on the ERP's home address (CONFIG.online.home_url); no home → ''
     (no button: never a made-up address) */
  function flPeopleUrl(home) {
    const h = String(home || '').trim();
    if (!h) { return ''; }
    const base = h.split('#')[0];
    return (base.endsWith('/') ? base : base + '/') + '#/floor-people';
  }
  /* ---- build 91 (handover\FLOOR_PEOPLE.md part 12 A; spec/example_push_rd_91.md): ringing a shut phone (web push) ---- */
  const RING_WORDS = {
    token: { en: 'Sign in again.', gu: 'ફરી સાઇન ઇન કરો.', hi: 'फिर से साइन इन करें।' },
    service: { en: 'This phone cannot ring here. Use Chrome; on an iPhone, the Floor App from the Home Screen.', gu: 'આ ફોન અહીં વાગી શકતો નથી. Chrome વાપરો; iPhone પર હોમ સ્ક્રીનથી Floor App.', hi: 'यह फ़ोन यहाँ नहीं बज सकता। Chrome चलाएँ; iPhone पर होम स्क्रीन से Floor App।' },
    keys: { en: 'Turn ringing off and on again.', gu: 'રિંગ બંધ કરીને ફરી ચાલુ કરો.', hi: 'रिंग बंद करके फिर चालू करें।' },
    no_phone: { en: 'Turn ringing on first.', gu: 'પહેલાં રિંગ ચાલુ કરો.', hi: 'पहले रिंग चालू करें।' },
    not_ready: { en: 'Ringing is not ready on the server. Tell Samrat.', gu: 'સર્વર પર રિંગ તૈયાર નથી. સમ્રાટને કહો.', hi: 'सर्वर पर रिंग तैयार नहीं है। सम्राट को बताएँ।' },
    denied: { en: 'Notifications are blocked. Allow them for freezigo.github.io in Chrome, Site settings.', gu: 'નોટિફિકેશન બંધ છે. Chrome, Site settings માં freezigo.github.io માટે ચાલુ કરો.', hi: 'नोटिफ़िकेशन बंद हैं। Chrome, Site settings में freezigo.github.io के लिए चालू करें।' },
    wait: { en: 'Wait a little, then Test ring again.', gu: 'થોડી રાહ જુઓ, પછી ફરી ટેસ્ટ રિંગ.', hi: 'थोड़ा रुकें, फिर से टेस्ट रिंग।' },
    net: { en: 'No network.', gu: 'નેટવર્ક નથી.', hi: 'नेटवर्क नहीं है।' },
    on: { en: 'This phone rings for your calls.', gu: 'આ ફોન તમારા કોલ માટે વાગશે.', hi: 'यह फ़ोन आपकी कॉल पर बजेगा।' },
    off: { en: 'This phone does not ring.', gu: 'આ ફોન વાગશે નહીં.', hi: 'यह फ़ोन नहीं बजेगा।' },
    test: { en: 'Test ring sent.', gu: 'ટેસ્ટ રિંગ મોકલી.', hi: 'टेस्ट रिंग भेजी।' }
  };
  /* the line for a ringing answer in the phone's language (English when there is no other); a code the page does not know is said as it is */
  function flRingWhy(why, lang) {
    const o = RING_WORDS[why];
    if (!o) { return 'Not done: ' + why + '.'; }
    return o[lang] || o.en;
  }
  /* the card "Ring this phone?" once after a sign-in (a tap turns it on: an iPhone refuses without one) */
  function flRingCard(st) {
    if (!st || !st.push || !st.token || st.viewing) { return false; }
    if (st.permission !== 'default' || st.ring === 'off') { return false; }
    return st.asked !== st.token;
  }
  /* the quiet save again (part 12 A step 2): ringing on and allowed, and a new sign-in, a new language or an hour since the last save */
  function flRingKeep(st, now) {
    if (!st || st.ring !== 'on' || st.permission !== 'granted' || !st.token) { return false; }
    const v = st.saved;
    if (!v || v.token !== st.token || v.lang !== st.lang) { return true; }
    return new Date(now).getTime() - new Date(v.at).getTime() >= 3600000;
  }
  /* the server's key (base64url, no padding) as bytes for applicationServerKey; null when it is not base64url */
  function flRingKey(b64) {
    if (typeof b64 !== 'string' || !b64 || !/^[A-Za-z0-9_-]+$/.test(b64)) { return null; }
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const out = [];
    let buf = 0, bits = 0;
    for (const ch of b64) {
      buf = (buf << 6) | A.indexOf(ch); bits += 6;
      if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
    }
    return out;
  }
  function flRingSameKey(a, b) {
    if (!a || !b || a.length !== b.length) { return false; }
    for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) { return false; } }
    return true;
  }

  /* ---- build 91 (FROM_UI_CHAT_18DEC part 5): the R&D and Service time on the phone ---- */
  /* Other: the note typed in place of a job of the list, 2 to 120 letters */
  function flRdOtherCheck(text) {
    const t = String(text || '').trim();
    if (t.length < 2) { return 'short'; }
    return t.length > 120 ? 'long' : '';
  }
  /* my open job: the database's (sop_rd_floor "mine") with the phone's rows not sent yet on top, in the order made; a refused row counts
     for nothing; null when none is open */
  function flRdState(F, queue) {
    const m = F && F.mine && F.mine[0];
    let st = m ? { run_id: m.run_id, kind: m.kind, job_id: m.job_id || null, other_note: m.other_note || null, name: m.name, status: m.status, helpers: (m.helpers || []).slice() } : null;
    for (const r of queue || []) {
      if (!r || r.refused || String(r.kind || '').indexOf('rd_') !== 0) { continue; }
      if (r.kind === 'rd_start') {
        const job = r.job_id ? ((F && F.jobs) || []).find(j => j.job_id === r.job_id) : null;
        st = { run_id: r.id, kind: r.rd_kind, job_id: r.job_id || null, other_note: r.other_note || null, name: r.name || (job && job.name) || r.other_note || '', status: 'Running', helpers: (r.helpers || []).slice() };
        continue;
      }
      if (!st || r.run_id !== st.run_id) { continue; }
      if (r.kind === 'rd_pause') { st.status = 'Paused'; }
      else if (r.kind === 'rd_resume') { st.status = 'Running'; }
      else if (r.kind === 'rd_stop') { st = null; }
      else if (r.kind === 'rd_join' && st.helpers.indexOf(r.person_id) < 0) { st.helpers.push(r.person_id); }
      else if (r.kind === 'rd_leave') { st.helpers = st.helpers.filter(h => h !== r.person_id); }
    }
    return st;
  }
  /* may this person start an R&D or Service job now: '' or 'busy' (one open already) or 'section' (on a running section: pause or leave
     it first; 18DEC 5 e) */
  function flRdCanStart(state, runs, crew, personId) {
    if (state) { return 'busy'; }
    const live = (runs || []).filter(r => r.status === 'Running' || r.status === 'On hold');
    if (live.some(r => r.lead === personId)) { return 'section'; }
    const ids = live.map(r => r.run_id);
    return (crew || []).some(c => c.person_id === personId && !c.left_at && ids.indexOf(c.run_id) >= 0) ? 'section' : '';
  }
  /* a job still open 12 hours after its start, or after the last "Still working?" yes (18DEC 5 g) */
  function flRdLong(run, now) {
    if (!run || (run.status !== 'Running' && run.status !== 'Paused')) { return false; }
    const from = new Date(run.still_at || run.started_at).getTime();
    return new Date(now).getTime() - from >= 12 * 3600000;
  }

  /* ---- build 92 (FROM_UI_CHAT_18DEC part 6; handover\FLOOR_PEOPLE.md part 14 C, ERP w312; spec/example_office_92.md): the floor sign-in
     with the ERP login (tests/golden92.js) ---- */
  /* the name tiles: only people with no ERP login (6 d: erp_login true = no tile; before the door every tile) */
  function flSignInTiles(people) { return (people || []).filter(p => p && p.erp_login !== true); }
  /* after the office sign-in, from floor_office_me's answer (null: no door yet or the call failed: the switch of 86) */
  function flOfficeNext(me) {
    if (!me) { return { screen: 'switch' }; }
    if (me.ok) {
      const roles = flRoles(me.person), view = !!me.view;
      return { screen: 'workas', roles: roles, view: view, auto: roles.length === 1 && !view ? roles[0] : null, why: null };   /* one choice: no pick (guess 510) */
    }
    if (me.why === 'not_linked') { return me.view ? { screen: 'switch' } : { screen: 'workas', roles: [], view: false, auto: null, why: 'not_linked' }; }
    if (me.why === 'sign_in') { return { screen: 'office', why: null }; }
    return { screen: 'office', why: me.why || 'net' };
  }
  const OFFICE_WORDS = {
    not_linked: { en: 'No floor roles.', gu: 'કોઈ ફ્લોર રોલ નથી.', hi: 'कोई फ़्लोर रोल नहीं।' },
    erp_off: { en: 'This login is switched off.', gu: 'આ લોગિન બંધ છે.', hi: 'यह लॉगिन बंद है।' },
    off: { en: 'Your floor name is switched off.', gu: 'તમારું ફ્લોર નામ બંધ છે.', hi: 'आपका फ़्लोर नाम बंद है।' },
    role: { en: 'Pick one of your floor roles.', gu: 'તમારો એક ફ્લોર રોલ પસંદ કરો.', hi: 'अपना एक फ़्लोर रोल चुनें।' },
    ended: { en: 'Sign in again.', gu: 'ફરી સાઇન ઇન કરો.', hi: 'फिर से साइन इन करें।' },
    net: { en: 'No network.', gu: 'નેટવર્ક નથી.', hi: 'नेटवर्क नहीं है।' }
  };
  function flOfficeWhy(why, lang) {
    const o = OFFICE_WORDS[why];
    if (!o) { return 'Not done: ' + why + '.'; }
    return o[lang] || o.en;
  }
  /* the person as the phone shows him while he works as one of his roles: the role picked is the phone's choice of screens (part 14 C) */
  function flWorkAsPerson(person, role) {
    if (!person) { return null; }
    if (!role) { return Object.assign({}, person); }
    const all = Array.isArray(person.all_roles) && person.all_roles.length ? person.all_roles.slice() : flRoles(person);
    return Object.assign({}, person, { floor_role: role, floor_roles: [role], all_roles: all });
  }
  /* the Work as switch in the top bar: an ERP login sign-in with another role, or View, to move to */
  function flWorkAsShown(st) {
    if (!st || st.via !== 'ERP login' || st.viewing) { return false; }
    return (st.roles || []).length > 1 || !!st.view;
  }
  return { flSignInTiles, flOfficeNext, flOfficeWhy, flWorkAsPerson, flWorkAsShown,
    flRingWhy, flRingCard, flRingKeep, flRingKey, flRingSameKey, flRdOtherCheck, flRdState, flRdCanStart, flRdLong,
    flHomeShown, flPeopleShown, flPeopleUrl, flAlsoLine, flFirstCalled, flDoorAsk, flDoorWhy, flSectionMachines, flMaintPeople, flMaintState, flStoreWait, flStoreCards, flStoreItems, flViewScope, flViewBar, flViewAllowed, flSecName, flWarnText, flNeedsDraft, flSignRole, flCheckLine, flToolName, flRepeatOf, flTapView, flWait, flWaitLeft, flGoodBad, flListItems, flSerialWrite, flSetupAnswer, flHelpers, flUnitWord,
    flAutoHelp, flHelpRoute, flHelpState, flHelpInbox, flHelpOpen, flEscalate, HELP_REASONS,
    flFailView, flIfFail, flDoneFails, flCanEdit, flValues, flParts, flCheckText, flRestartNext, flRunSteps, flNeeds, flCards, flSteps, flView, flNext, flSkip, flAsks, flRepeat, flRepairs, flSetups, flJudge, flWarnIcons, flDefects, flSummary, flSuper, flCanSign, flQcNone, flPicCaption, flCallList, flCalls, flRoles, flCrewList, flNewMark, flInstallCase,
    flLine, flDefectName, flDoneView, flTimeShown, flQueue, flCanUndo, flSignUndoLeft, flWhyIcon, flPhotoFiles, flPhotoNames, flStepPhoto, flDefectPhoto, flPhotoAsk, flPhotoKeep, flStepPictures, flDrawings, flHoldPhotoNames, PAUSE_REASONS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_FLOOR_RUN;
