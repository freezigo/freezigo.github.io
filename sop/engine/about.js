/* SOP Builder engine piece: the About fields the Builder fills (build 76c, spec/example_words_76c.md part 3; claude/ui_builder_changes.md
   I1 and I2). Process flow, Hold points, Set-up rule, Est min total and Scope repeat what the sections and steps already say, so the
   Builder writes them from the data; Who does it is filled from the crews when it is empty. Pure functions, no screen. The stored text
   of these fields stays in the data, untouched. Classic script (global ENGINE_ABOUT); also a Node module. */
const ENGINE_ABOUT = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const FL = (typeof ENGINE_FLOW !== 'undefined') ? ENGINE_FLOW : require('./flow.js');
  const empty = T.empty;
  const num = v => (empty(v) ? null : Number(v));
  /* the process sections: 3 onwards (FLOOR RULES: sections 1 and 2 are read only, no time), in number order */
  const processSections = sections => (sections || []).filter(s => Number(s.section) >= 3).sort((a, b) => Number(a.section) - Number(b.section));
  const processSteps = steps => (steps || []).filter(s => Number(s.section) >= 3).sort((a, b) => a.seq - b.seq);
  /* the first line of a text, without its last full stop */
  const firstLine = t => String(t || '').split('\n')[0].trim().replace(/\.$/, '');

  /* listText(["3", "4", "12"]) → "3, 4 and 12"; a run of three or more whole numbers is "5 to 8" */
  function listText(nos) {
    const n = nos.map(String);
    const parts = [];
    for (let i = 0; i < n.length;) {
      let j = i;
      while (j + 1 < n.length && /^\d+$/.test(n[j]) && /^\d+$/.test(n[j + 1]) && Number(n[j + 1]) === Number(n[j]) + 1) { j++; }
      if (j - i >= 2) { parts.push(n[i] + ' to ' + n[j]); i = j + 1; } else { parts.push(n[i]); i++; }
    }
    return parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  }
  const sectionsWord = nos => (nos.length === 1 && !/ to /.test(listText(nos)) ? 'section ' : 'sections ') + listText(nos);

  /* processFlowText(sections) → "3 Incoming inspection of SS tank set → 4 … → 12 Final inspection and handover"; '' without a process section */
  function processFlowText(sections) {
    return processSections(sections).map(s => s.section + ' ' + String(s.name || '').trim()).join(' → ');
  }

  /* holdPointsText(steps) → "HOLD H1 at 3.8, 10 min (Operator + Supervisor); HOLD H2 at 9.6 (QC)"; '' without a Hold step */
  function holdPointsText(steps) {
    return (steps || []).filter(s => s.step_type === 'Hold').sort((a, b) => a.seq - b.seq).map(function (s) {
      const h = /^H\d+$/.test(String(s.hold || '')) ? 'HOLD ' + s.hold : 'HOLD';
      return h + ' at ' + s.step_no + (num(s.est_min) !== null ? ', ' + num(s.est_min) + ' min' : '') + (empty(s.signed_by) ? '' : ' (' + String(s.signed_by).trim() + ')');
    }).join('; ');
  }

  /* setupRuleText(sections, steps) → the set-up section's Skip if lines, a run of steps with the same line as one:
     "4.3 to 4.9: Skip if 4.2 = YES (…)."; '' without a set-up section or without a Skip if there */
  function setupRuleText(sections, steps) {
    const setup = FL.setupSection(sections || []);
    if (setup === null) { return ''; }
    const own = (steps || []).filter(s => Number(s.section) === Number(setup)).sort((a, b) => a.seq - b.seq);
    const runs = [];
    for (const s of own) {
      const line = empty(s.skip_if) ? null : String(s.skip_if).trim();
      const last = runs[runs.length - 1];
      if (line !== null && last && last.line === line && last.open) { last.to = s.step_no; continue; }
      if (last) { last.open = false; }
      if (line !== null) { runs.push({ from: s.step_no, to: s.step_no, line: line, open: true }); }
    }
    return runs.map(r => (r.from === r.to ? r.from : r.from + ' to ' + r.to) + ': ' + (/[.!?)]$/.test(r.line) ? r.line : r.line + '.')).join(' ');
  }

  /* estMinTotal(sections) → { total, missing: [section numbers as text], text }: the sum of the process sections' Est min */
  function estMinTotal(sections) {
    const list = processSections(sections);
    if (!list.length) { return { total: null, missing: [], text: '' }; }
    let total = 0;
    const missing = [];
    for (const s of list) { if (num(s.est_min) === null) { missing.push(String(s.section)); } else { total += num(s.est_min); } }
    if (!missing.length) { return { total: total, missing: missing, text: total + ' min' }; }
    const need = sectionsWord(missing) + (missing.length === 1 ? ' needs Est min' : ' need Est min');
    return { total: total, missing: missing, text: (total ? total + ' min so far; ' : '') + need };
  }

  /* scopeText(steps) → "From 3.1 <its line> to 12.7 <its line>.": the first and the last step of the process sections; '' without one */
  function scopeText(steps) {
    const list = processSteps(steps);
    if (!list.length) { return ''; }
    const a = list[0], b = list[list.length - 1];
    return 'From ' + a.step_no + ' ' + firstLine(a.action) + ' to ' + b.step_no + ' ' + firstLine(b.action) + '.';
  }

  /* crewText(sections) → "1 skilled: sections 3, 4 and 12 · 1 skilled + 1 helper: sections 5 to 8 and 11 · needed: sections 9 and 10" */
  function crewText(sections) {
    const groups = [];
    const needed = [];
    for (const s of processSections(sections)) {
      const k = num(s.skilled), h = num(s.helper);
      if (k === null || h === null) { needed.push(s.section); continue; }
      const parts = [];
      if (k > 0) { parts.push(k + ' skilled'); }
      if (h > 0) { parts.push(h + (h === 1 ? ' helper' : ' helpers')); }
      const label = parts.length ? parts.join(' + ') : 'nobody';
      const g = groups.find(x => x.label === label);
      if (g) { g.nos.push(s.section); } else { groups.push({ label: label, nos: [s.section] }); }
    }
    if (needed.length) { groups.push({ label: 'needed', nos: needed }); }
    return groups.map(g => g.label + ': ' + sectionsWord(g.nos)).join(' · ');
  }

  /* aboutFilled(sop, revision, sections, steps) → what the About tab and the floor copy show for the five fields and Who does it */
  function aboutFilled(sop, revision, sections, steps) {
    if (!sop) { throw new Error('engine.aboutFilled: no SOP'); }
    const est = estMinTotal(sections);
    const crew = crewText(sections);
    const typed = empty(sop.who_does_it) ? null : String(sop.who_does_it);
    return {
      process_flow: processFlowText(sections), hold_points: holdPointsText(steps), setup_rule: setupRuleText(sections, steps),
      est_min_total: est.total, est_min_text: est.text, scope: scopeText(steps),
      who_does_it: typed !== null ? typed : crew, who_filled: typed === null && crew !== ''
    };
  }

  return { processFlowText, holdPointsText, setupRuleText, estMinTotal, scopeText, crewText, aboutFilled, FILLED: ['process_flow', 'hold_points', 'setup_rule', 'est_min_total', 'scope'] };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_ABOUT;
