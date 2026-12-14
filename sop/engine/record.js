/* SOP App build 84f: a new SOP recorded on the floor, part 1 (spec.md NEXT JOB 0t23; handover\ui_design_chat\FROM_UI_CHAT_15DEC.md;
   spec/example_record_84f.md). Divyal stands by the worker and records one photo and 3 to 7 words per action, with five marks; the PC
   completes it. These pieces have no screen and no network: the page app/record/ draws them, the database (public.sop_record_send)
   checks the rows again. Answer key: tests/golden79.js.
   A recording: { rec_id, name, product, sections: [{ sid, name, skilled, helper }], steps: [{ uid, sid, words, photo, marks, at }],
   asks: { id: 'yes' | 'add' | 'no' } }; the order of steps is the order of the list; sections are numbered from 3 in their order.
   Marks: { danger: [hazard icons], measure: unit, sign: 'Supervisor' | 'QC', tool: name, part: name }.
   Classic script in the browser (global ENGINE_RECORD); module in Node. */
const ENGINE_RECORD = (function () {
  'use strict';
  /* the hazard icons of 84b (sets.js hazard) */
  const HAZARDS = ['goggles', 'fire', 'fumes', 'cylinder', 'lifting', 'wet', 'warning'];
  /* the unit tiles of Measure: the units TANK-01 uses, with °C and kg (guess, the doc "SOP App: guesses to check") */
  const UNITS = ['mm', 'bar', '°C', 'L/min', 'mm/s', 'min', 'kg', 'nos'];
  /* verb first (the skill: a step starts with what the worker does): the first words of TANK-01's steps and the shop's common verbs. A
     first word not in the list leaves the Action empty with a to check line (the editor decides): never a refusal */
  const VERBS = ('add apply bring check clean compare cut draw fill fit follow get grind hand hold inspect insulate lay leave mark measure move place ' +
    'pour push re-weld read remove return set sign spray stand stitch trim wait weld wipe wrap write clamp tighten loosen open close turn lift lower ' +
    'press drill braze solder test pack cover load unload attach bend screw bolt glue paste put take keep connect align flush dry seal label count ' +
    'record wear switch start stop tack polish deburr file sand paint rinse blow purge fix repair scan show call cool heat level slide insert fold ' +
    'peel tape unpack lock unlock rotate flip hang carry stack sort fasten mount').split(' ');
  const WELD = /\b(weld\w*|braz\w*|re-weld)\b/i;
  const LIFT = /\b(lift\w*|turn\w*|crane|hoist\w*|flip\w*)\b/i;

  function words(t) { return String(t || '').trim().split(/\s+/).filter(Boolean); }
  /* rcWords(text) → { count, state, script } */
  function rcWords(text) {
    const t = String(text || '').trim(), n = words(t).length;
    let script = '';
    if (/[઀-૿]/.test(t)) { script = 'gu'; } else if (/[ऀ-ॿ]/.test(t)) { script = 'hi'; } else if (/[A-Za-z]/.test(t)) { script = 'en'; }
    return { count: n, state: n === 0 ? 'empty' : n <= 7 ? 'ok' : 'over', script: script };
  }
  function verbFirst(t) { const w = words(t)[0]; return !!w && VERBS.indexOf(w.toLowerCase().replace(/[^a-z-]/g, '')) >= 0; }

  /* rcFill(step) → the fields one recorded step fills, and its to check codes (action, words, photo, warning, values) */
  function rcFill(step) {
    const s = step || {}, m = s.marks || {}, w = rcWords(s.words), t = String(s.words || '').trim();
    const out = { uid: s.uid, action: '', action_gu: '', action_hi: '', floor_words: t, step_type: 'Action', unit: '', min: '', max: '', limit_status: '',
      hazards: [], warning: '', signed_by: '', hold: '', tool: String(m.tool || '').trim(), part: String(m.part || '').trim(), photo: s.photo || null, amber: false, to_check: [] };
    if (w.script === 'gu') { out.action_gu = t; } else if (w.script === 'hi') { out.action_hi = t; }
    else if (w.script === 'en' && w.count <= 7 && verbFirst(t)) { out.action = t; }
    if (!out.action) { out.to_check.push('action'); }
    if (!t) { out.to_check.push('words'); }
    if (!out.photo) { out.to_check.push('photo'); }
    out.amber = !t || !out.photo;
    const hz = (Array.isArray(m.danger) ? m.danger : []).map(x => String(x).toLowerCase()).filter(x => HAZARDS.indexOf(x) >= 0);
    if (hz.length || m.danger === true) { out.hazards = hz.filter((x, i) => hz.indexOf(x) === i); out.to_check.push('warning'); }
    if (m.sign === 'Supervisor' || m.sign === 'QC') { out.step_type = 'Hold'; out.signed_by = 'Operator + ' + m.sign; }
    if (m.measure) {
      out.unit = String(m.measure); out.limit_status = 'Needed'; out.to_check.push('values');
      if (out.step_type !== 'Hold') { out.step_type = 'Reading'; }
    }
    return out;
  }

  /* rcNumber(rec) → { sections: { sid: n }, steps: { uid: 'x.n' } } */
  function rcNumber(rec) {
    const secs = {}, steps = {}, count = {};
    ((rec && rec.sections) || []).forEach(function (s, i) { secs[s.sid] = 3 + i; count[s.sid] = 0; });
    for (const s of (rec && rec.steps) || []) {
      if (!(s.sid in secs)) { continue; }
      count[s.sid] += 1; steps[s.uid] = secs[s.sid] + '.' + count[s.sid];
    }
    return { sections: secs, steps: steps };
  }
  function copyRec(rec) { return Object.assign({}, rec, { sections: (rec.sections || []).slice(), steps: (rec.steps || []).slice() }); }
  /* rcPlace(rec, step, after, sid) → a new recording with the step put after the step uid "after", first in section sid (after = null), or
     after the last step of sid (after = 'last') */
  function rcPlace(rec, step, after, sid) {
    const r = copyRec(rec), s = Object.assign({}, step, { sid: sid });
    let at;
    if (after && after !== 'last') { at = r.steps.findIndex(x => x.uid === after) + 1; }
    if (!at) {
      const idx = r.steps.map((x, i) => (x.sid === sid ? i : -1)).filter(i => i >= 0);
      if (after === 'last' && idx.length) { at = idx[idx.length - 1] + 1; }
      else if (idx.length) { at = idx[0]; }
      else {   /* an empty section: after the steps of the sections before it */
        const order = r.sections.map(x => x.sid), mine = order.indexOf(sid);
        at = 0; r.steps.forEach(function (x, i) { if (order.indexOf(x.sid) < mine) { at = i + 1; } });
      }
    }
    r.steps.splice(at, 0, s);
    return r;
  }
  /* rcMove(rec, uid, sid, index) → the step taken out and put at place index of section sid */
  function rcMove(rec, uid, sid, index) {
    const r = copyRec(rec), i = r.steps.findIndex(x => x.uid === uid);
    if (i < 0 || !r.sections.some(x => x.sid === sid)) { return r; }
    const s = r.steps.splice(i, 1)[0];
    const inSec = r.steps.filter(x => x.sid === sid);
    const after = index > 0 ? (inSec[Math.min(index, inSec.length) - 1] || null) : null;
    return rcPlace(r, s, after ? after.uid : null, sid);
  }

  /* the skill's standard questions (2 f), in its order; weld questions only when a step's words name welding or brazing; lift only when a
     step lifts or turns */
  const ASKS = [
    { id: 'incoming', q: 'Incoming check first?', find: (s, n, first) => first && /\b(incoming|check\w*|inspect\w*)\b/i.test(s.words || '') },
    { id: 'serial', q: 'Serial number written?', find: s => /\bserial\b/i.test(s.words || '') },
    { id: 'setup', q: 'Machine set-up before first weld?', weld: true, find: s => /\b(set[- ]?up|test weld\w*)\b/i.test(s.words || '') },
    { id: 'cleaning', q: 'Cleaning before each weld?', weld: true, find: s => /\b(clean\w*|wipe\w*)\b/i.test(s.words || '') },
    { id: 'repair', q: 'Each test: repair if it fails?', find: s => /\b(repair\w*|re-?weld\w*|redo)\b/i.test(s.words || '') },
    { id: 'sign', q: 'Sign points marked?', find: s => !!(s.marks && (s.marks.sign === 'Supervisor' || s.marks.sign === 'QC')) },
    { id: 'lift', q: 'Lift or turn: who and how heavy?', lift: true, find: s => /\b(\d+\s*kg|two (men|persons|people)|\d+ (men|persons|people))\b/i.test(s.words || '') },
    { id: 'final', q: 'Final check, cover, handover?', find: s => /\b(final|cover\w*|hand ?over|pack\w*)\b/i.test(s.words || '') }
  ];
  /* rcAsks(rec) → [{ id, q, found, state }]: found = the step number the phone found (a guess), state = his answer, else yes when found,
     else null (open) */
  function rcAsks(rec) {
    const r = rec || {}, nums = rcNumber(r), steps = (r.steps || []).filter(s => nums.steps[s.uid]);
    const weld = steps.some(s => WELD.test(s.words || '')), lift = steps.some(s => LIFT.test(s.words || ''));
    const firstSid = (r.sections || [])[0] && r.sections[0].sid, ans = r.asks || {};
    const out = [];
    for (const a of ASKS) {
      if ((a.weld && !weld) || (a.lift && !lift)) { continue; }
      const hit = steps.find(s => a.find(s, nums.steps[s.uid], s.sid === firstSid));
      const found = hit ? nums.steps[hit.uid] : null;
      const answer = ['yes', 'add', 'no'].indexOf(ans[a.id]) >= 0 ? ans[a.id] : null;
      out.push({ id: a.id, q: a.q, found: found, state: answer || (found ? 'yes' : null) });
    }
    return out;
  }
  /* rcToCheck(rec) → [{ kind, step_no | section | id, text }]: what goes to the PC as "to check" (never blocking) */
  function rcToCheck(rec) {
    const r = rec || {}, nums = rcNumber(r), out = [];
    const TEXT = { action: 'no step line in English yet: write it from the floor words', words: 'photo only: add the words', photo: 'no photo',
      warning: 'danger marked: write the warning', values: 'a reading: give Min and Max (Values Needed)' };
    for (const s of r.steps || []) {
      const no = nums.steps[s.uid]; if (!no) { continue; }
      for (const k of rcFill(s).to_check) { out.push({ kind: k, step_no: no, text: no + ': ' + TEXT[k] }); }
    }
    for (const s of r.sections || []) { if (!String(s.name || '').trim()) { out.push({ kind: 'section', section: nums.sections[s.sid], text: 'Section ' + nums.sections[s.sid] + ' has no name' }); } }
    for (const a of rcAsks(r)) { if (!a.state || a.state === 'add') { out.push({ kind: 'ask', id: a.id, text: a.q.replace(/\?$/, '') + ': no step recorded' }); } }
    return out;
  }
  /* rcPayload(rec) → the rows for public.sop_record_send */
  function rcPayload(rec) {
    const r = rec || {}, nums = rcNumber(r);
    const steps = (r.steps || []).filter(s => nums.steps[s.uid]);
    return { rec_id: r.rec_id, name: String(r.name || '').trim(), product: r.product, made_at: r.made_at || null, sent_at: r.sent_at || null,
      sections: (r.sections || []).map(s => ({ sid: s.sid, no: nums.sections[s.sid], name: String(s.name || '').trim(),
        skilled: typeof s.skilled === 'number' ? s.skilled : 1, helper: typeof s.helper === 'number' ? s.helper : 0 })),
      asks: rcAsks(r).map(a => ({ id: a.id, found: a.found, state: a.state })), open_count: rcToCheck(r).length,
      steps: steps.map((s, i) => ({ uid: s.uid, sid: s.sid, seq: i + 1, step_no: nums.steps[s.uid], words: String(s.words || '').trim(),
        script: rcWords(s.words).script, marks: s.marks || {}, photo: s.photo || null, at: s.at || null })) };
  }
  function ddmmyy(iso) { const m = /^(\d{2})(\d{2})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[4] + '.' + m[3] + '.' + m[2] : ''; }
  /* the date in the id (REC-yymmdd-XXXX): a table read gets no time (the times are See time only) */
  function idDate(id) { const m = /^REC-(\d{2})(\d{2})(\d{2})-/.exec(String(id || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
  /* rcPcRows(recs) → the PC list, newest first (by sent_at, else by the id: its date comes first) */
  function rcPcRows(recs) {
    return (recs || []).slice().sort((a, b) => (String(a.sent_at || '') + a.rec_id < String(b.sent_at || '') + b.rec_id ? 1 : -1)).map(x => ({
      rec_id: x.rec_id, name: x.name, who: x.made_by, date: ddmmyy(x.sent_at) || idDate(x.rec_id), sections: (x.sections || []).length,
      steps: x.step_count || 0, open: x.open_count || 0, sop_id: x.sop_id || null }));
  }
  /* rcPhotoSize(w, h, max) → the size the phone keeps: the longest side at most max (1600) */
  function rcPhotoSize(w, h, max) {
    const m = max || 1600, big = Math.max(w, h);
    if (big <= m) { return { w: w, h: h }; }
    return { w: Math.round(w * m / big), h: Math.round(h * m / big) };
  }
  function rcPhotoName(recId, uid) { return recId + '-' + uid + '.jpg'; }
  /* rcNewId(now, rand) → REC-yymmdd-XXXX (made on the phone: a recording has its id before it is online) */
  function rcNewId(now, rand) {
    const d = new Date(now || Date.now()), p = n => (n < 10 ? '0' : '') + n;
    const ist = new Date(d.getTime() + 330 * 60000);
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = ''; const r = rand || Math.random;
    for (let i = 0; i < 4; i++) { s += A[Math.floor(r() * A.length) % A.length]; }
    return 'REC-' + String(ist.getUTCFullYear()).slice(2) + p(ist.getUTCMonth() + 1) + p(ist.getUTCDate()) + '-' + s;
  }
  /* build 84g (FROM_UI_CHAT_15DEC 3 a to 3 c): rcDraft(rec, steps, opts) → a sent recording (its row and its step rows, as the database
     keeps them) as a draft file of build 60 (format freezigo-sop-draft 1), so the reader of build 60 checks it and makes the SOP as a
     draft file does. Never a number: a Measure gives the unit and a Values Needed row; an empty Action, section name or warning is
     [VALUE NEEDED: <who>] (the reader takes no empty Action; the release check lists the tag); the floor words in the Remark (part 3
     shows them as "From the floor"). opts = { sop_id, today } */
  const HZ_ITEM = { goggles: 'Safety goggles', fire: 'Fire: welding gloves and apron', fumes: 'Fume mask', cylinder: 'Gas cylinder chained',
    lifting: 'Lifting: safety shoes and two persons', wet: 'Wet floor: safety shoes', warning: 'Take care (see the warning)' };
  function rcDraft(rec, steps, opts) {
    const r = rec || {}, o = opts || {}, who = r.made_by || 'Divyal', tag = '[VALUE NEEDED: ' + who + ']';
    const id = String(o.sop_id || '').trim().toUpperCase(), lv = /^[A-Z]+-((L[0-4])|(S[1-4]))-/.exec(id);
    const secNo = {}; for (const x of r.sections || []) { secNo[x.sid] = x.no; }
    const list = (steps || []).slice().sort((a, b) => a.seq - b.seq);
    const serial = (r.asks || []).find(a => a.id === 'serial');
    const out = { format: 'freezigo-sop-draft', version: 1, prompt: null, made_on: o.today || null, made_by: who,
      source: 'Recording from the floor ' + r.rec_id + ' "' + r.name + '" (' + who + ')',
      sop: { sop_id: id, sop_type: 'Main', level: lv ? lv[1] : null, product: r.product || null, title: r.name || null, who_does_it: null, input_from: null,
        output_to: null, output_serial_tracked: !!(serial && serial.state === 'yes') },
      revision: { purpose: null, scope: null, process_flow: null, reference_drawings: null, how_to_use: null, setup_rule: null, hold_points: null, est_min_total: null,
        prepared_by: who, revision_note: 'First draft from the floor recording ' + r.rec_id + ': every step text is a draft to read.' },
      sections: (r.sections || []).map(x => ({ section: x.no, name: String(x.name || '').trim() || tag, skilled: typeof x.skilled === 'number' ? x.skilled : null,
        helper: typeof x.helper === 'number' ? x.helper : null, est_min: null })),
      steps: [], safety_items: [], materials: [], tools: [], worked_examples: [], ref_tables: [], values_needed: [], notes: [] };
    /* 84h (3 e): each open question of Before you send (no answer, or Add now) an open note on the first section's box */
    const first = (r.sections || [])[0];
    for (const a of r.asks || []) {
      const q = ASKS.find(x => x.id === a.id);
      if (q && first && (a.state === null || a.state === undefined || a.state === 'add')) { out.notes.push({ section: first.no, step: null, text: 'From the floor: ' + q.q.replace(/\?$/, '') + ': no step recorded' }); }
    }
    const hz = [], tools = [], parts = [];
    const add = (arr, name, no, extra) => { let x = arr.find(y => y.name === name); if (!x) { x = Object.assign({ name: name, at: [] }, extra); arr.push(x); } if (x.at.indexOf(no) < 0) { x.at.push(no); } };
    let holds = 0;
    for (const s of list) {
      const f = rcFill({ uid: s.uid, words: s.words, photo: s.photo, marks: s.marks || {} }), no = s.step_no, rem = ['From the floor: ' + (f.floor_words || '(photo only)')];
      if (f.signed_by) { rem.push('Sign mark: ' + f.signed_by.replace('Operator + ', '') + ' (Signed by ' + f.signed_by + ')'); }   /* 84h: Signed by from the mark */
      if (s.photo) { rem.push('Photo ' + s.photo); }
      out.steps.push(Object.assign({ step_no: no, section: secNo[s.sid], step_type: f.step_type, action: f.action || tag, action_gu: f.action_gu || null, action_hi: f.action_hi || null,
        why: null, warning: f.hazards.length ? tag : null, hazards: f.hazards.length ? f.hazards.slice() : null, tool: f.tool || null, gauge_id: null,
        material: f.part || null, min: null, max: null, unit: f.unit || null, limit_status: f.limit_status || 'Not applicable', check: null, if_fail: null, skip_if: null,
        hold: f.step_type === 'Hold' ? 'H' + (++holds) : 'N', repeat_count: 1, photo_ref: s.photo ? ['{Key}-OK.jpg'] : null, photo_required: false, est_min: null,
        remark: rem.join(' · ') }, f.signed_by ? { signed_by: f.signed_by } : {}));   /* 84h: the floor photo is the OK photo ({Key}: the reader gives it) */
      for (const h of f.hazards) { add(hz, h, no); }
      if (f.tool) { add(tools, f.tool, no); }
      if (f.part) { add(parts, f.part, no, { sec: secNo[s.sid] }); }
      if (f.step_type === 'Reading' || f.unit) {
        out.values_needed.push({ step_text: no + ' ' + (f.action || f.floor_words), value_needed: 'Lowest and highest OK value of ' + no + ' (recorded on the floor)', unit: f.unit, owner: who, blocks_release: true });
      }
    }
    out.safety_items = hz.map((x, i) => ({ no: i + 1, status: 'Soon', item: HZ_ITEM[x.name] + ' (draft)', who: 'Operator', used_at: x.at.join(', '), tag: null, icon: x.name }));
    out.tools = tools.map((x, i) => ({ no: i + 1, type: 'Tool', name: x.name, used_at: x.at.join(', ') }));
    out.materials = parts.map((x, i) => ({ sr: i + 1, status: 'Available', material: x.name, qty: '[VALUE NEEDED: ' + who + ']', note: 'From the floor; first marked in section ' + x.sec, used_at: x.at.join(', ') }));
    return out;
  }
  return { rcWords, rcFill, rcNumber, rcPlace, rcMove, rcAsks, rcToCheck, rcPayload, rcPcRows, rcPhotoSize, rcPhotoName, rcNewId, rcDraft, HAZARDS, UNITS, ASKS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_RECORD;
