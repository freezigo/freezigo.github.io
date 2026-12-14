/* SOP Builder engine piece: the neat forms of build 76b (spec/example_forms_76b.md). Pure functions, no screen: a form's title, the
   note and example of an input in plain words, the pick lists of a step form, the lines under a box while typing, the "Saved" line
   from the History rows a save wrote, and an error in plain words. Classic script (global ENGINE_FORMS); also a Node module. */
const ENGINE_FORMS = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const LI = (typeof ENGINE_LISTS !== 'undefined') ? ENGINE_LISTS : require('./lists.js');
  const TY = () => ((typeof TYPES !== 'undefined') ? TYPES : require('../schema/types.js'));
  const empty = T.empty;
  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }

  /* ---- 2.1 the title of a form: what it is, nothing else ---- */
  /* formTitle(step, added): "Step 9.5", "Step 3.8 · HOLD H1"; added = { kind: 'step' | 'sub' } for a new row: "New step 9.8", "New sub-step 9.5.1" */
  function formTitle(step, added) {
    if (!step || empty(step.step_no)) { fail('formTitle', 'the step has no step number'); }
    const no = String(step.step_no);
    if (added) { return (added.kind === 'sub' ? 'New sub-step ' : 'New step ') + no; }
    return 'Step ' + no + (step.step_type === 'Hold' && /^H\d+$/.test(String(step.hold || '')) ? ' · HOLD ' + step.hold : '');
  }

  /* ---- 2.3 plain notes: the contract's note where it is plain; these where it talks about the import or needs more words ---- */
  const GU_STEP = ['The step in Gujarati, with the Gujarati words of the Glossary. A draft ends with (draft) until Divyal checks it. Empty: the floor copy shows English only.', 'પાઇપના છેડા સાફ કરો'];
  const GU_SEC = ['The section name in Gujarati. A draft ends with (draft) until Divyal checks it. Empty: the floor copy shows English only.', 'લીક ટેસ્ટ અને રિપેર'];
  const PLAIN = {
    steps: { action_gu: GU_STEP },
    sections: { name_gu: GU_SEC },
    sops: { output_serial_tracked: ['Y when each piece this SOP makes gets its own serial number. N for a lot check or site work.', 'Y for BMC-L1-TANK-01'],
      level: ['L0 incoming check, L1 part, L2 sub-assembly, L3 final assembly, L4 test and handover, Site.', 'L1'] },
    sop_revisions: { est_min_total: ['Minutes for the whole SOP, a number. Leave it empty when not known.', '240'] },
    gauges: { gauge_id: ['G- then capitals, digits or dashes; small letters are taken in capitals. It cannot change later.', 'G-TORQUE'] }
  };
  /* build 76c (spec/example_words_76c.md part 3, I2): Who does it says what the Builder shows when it is left empty */
  const MORE = { steps: { step_type: ' Class and Signed by follow it; a Hold gets its number (H1, H2) from the Builder.' },
    sops: { who_does_it: ' Empty: the Builder fills it from the Skilled and Helper of each section.' } };
  /* formNote(table, name) → { note, example }: the words under an input of a form */
  function formNote(table, name) {
    const p = PLAIN[table] && PLAIN[table][name];
    if (p) { return { note: p[0], example: p[1] }; }
    const t = TY().tables[table];
    if (!t) { fail('formNote', 'the contract has no table "' + table + '"'); }
    const d = t.fields.find(f => f.name === name);
    if (!d) { fail('formNote', 'the contract has no field "' + table + '.' + name + '"'); }
    return { note: String(d.note) + ((MORE[table] && MORE[table][name]) || ''), example: String(d.example) };
  }
  const FAULT = /\bbuild\b|import|\.docx/i;
  /* noteFaults(table, names) → the names whose note or example in a form talks about a build, the import or a file, or whose note does
     not end as a sentence ends */
  function noteFaults(table, names) {
    return (names || []).filter(function (n) {
      const x = formNote(table, n);
      return FAULT.test(x.note) || FAULT.test(x.example) || !/[.!?)]$/.test(x.note.trim());
    });
  }

  /* ---- 2.5 pick lists of the step form; the box takes any text too ---- */
  const SIX = ['Goggles', 'Fumes', 'Fire', 'Lifting', 'Wet floor', 'Nitrogen cylinder'];
  const NONE = /^none\.?$/i;
  /* uniq(list): each text once, whatever its case, the first spelling kept; no empty text and no "None" */
  function uniq(list) {
    const out = [], seen = {};
    for (const x of list) {
      if (empty(x)) { continue; }
      const v = String(x).trim(), k = v.toLowerCase();
      if (!v || NONE.test(v) || seen[k]) { continue; }
      seen[k] = true; out.push(v);
    }
    return out;
  }
  /* pickLists(tables, sopId, rev, key) → { unit, tool, material, warning, skip_if }: key = the step in the form (a new step: any key) */
  function pickLists(tables, sopId, rev, key) {
    if (!tables || !Array.isArray(tables.steps)) { fail('pickLists', 'table steps is missing'); }
    const steps = SEL.stepsOf(tables, sopId, rev);
    const me = steps.find(s => s.key === key) || null;
    /* Unit: this SOP's units, most used first (a tie: the first in the SOP), then the other SOPs' units, most used first (a tie: A to Z) */
    const count = (rows, key2) => { const c = {}, first = {}, name = {}; rows.forEach(function (s, i) { if (empty(s.unit)) { return; } const u = String(s.unit).trim(), k = u.toLowerCase();
      c[k] = (c[k] || 0) + 1; if (!(k in first)) { first[k] = key2 ? s.seq : i; name[k] = u; } }); return { c: c, first: first, name: name }; };
    const mine = count(steps, true);
    const mineKeys = Object.keys(mine.c).sort((a, b) => (mine.c[b] - mine.c[a]) || (mine.first[a] - mine.first[b]));
    const others = count(tables.steps.filter(s => s.sop_id !== sopId), false);
    const otherKeys = Object.keys(others.c).filter(k => !(k in mine.c)).sort((a, b) => (others.c[b] - others.c[a]) || others.name[a].localeCompare(others.name[b]));
    const unit = mineKeys.map(k => mine.name[k]).concat(otherKeys.map(k => others.name[k]));
    const rowsOf = (name, order) => (tables[name] || []).filter(r => r.sop_id === sopId && r.rev === rev).slice().sort((a, b) => Number(a[order]) - Number(b[order]));
    const tool = uniq(rowsOf('tools', 'no').map(r => r.name).concat([].concat.apply([], steps.filter(s => !empty(s.tool)).map(s => String(s.tool).split(',')))));
    const material = uniq(rowsOf('materials', 'sr').map(r => r.material).concat(steps.map(s => s.material)));
    const warning = uniq(SIX.concat(steps.map(s => s.warning)));
    const before = steps.filter(s => s.step_type === 'Reading' && (!me || s.seq < me.seq));
    const skip_if = uniq(steps.map(s => s.skip_if).concat(before.map(s => 'Skip if ' + s.step_no + ' = OK.')));
    return { unit: unit, tool: tool, material: material, warning: warning, skip_if: skip_if };
  }

  /* ---- 2.6 the lines under a box while typing; never a refusal ---- */
  const MAX_WORDS = 7;
  const REF_FIELDS = ['action', 'why', 'warning', 'check', 'if_fail', 'skip_if', 'remark'];
  /* a unit after a number: the number is a value, not a step number */
  const UNIT_AFTER = /^\s*(mm\/s|l\/min|mm|cm|m|bar|mbar|psi|kpa|mpa|nm|kg|g|l|ml|litres?|liters?|min|minutes?|sec|seconds?|s|h|hours?|°c|°|%|v|a|w|kw|hp|rpm|degrees?)(?![a-z])/i;
  const words = text => String(text).trim().split(/\s+/).filter(w => w).length;
  /* typingChecks(field, text, stepNos, sectionNos) → [{ text, red }]: stepNos = the step numbers of the revision, sectionNos = its sections */
  function typingChecks(field, text, stepNos, sectionNos) {
    const out = [];
    if (empty(text)) { return out; }
    const s = String(text);
    if (field === 'action') {
      const p = T.parts(s);
      if (p.length > 1) {
        p.forEach(function (part, i) { const n = words(part); out.push({ text: T.partLabel(i + 1) + ': ' + n + ' of ' + MAX_WORDS + ' words', red: n > MAX_WORDS }); });
      } else {
        const n = words(p[0] || s);
        out.push({ text: n + ' of ' + MAX_WORDS + ' words', red: n > MAX_WORDS });
      }
    }
    if (field === 'if_fail') {
      const n = (s.match(/\bif\b/gi) || []).length;
      if (n > 1) { out.push({ text: n + ' IFs: one IF at most', red: true }); }
    }
    if (REF_FIELDS.indexOf(field) >= 0) {
      const nos = (stepNos || []).map(String), secs = (sectionNos || []).map(Number), seen = {};
      const re = /\d+(?:\.\d+)+/g;
      let m;
      while ((m = re.exec(s)) !== null) {
        const no = m[0], at = m.index, before = at ? s.charAt(at - 1) : '';
        if (/[\w.\-]/.test(before)) { continue; }   /* a part of a key, a code or a bigger number */
        if (secs.indexOf(Number(no.split('.')[0])) < 0) { continue; }
        if (UNIT_AFTER.test(s.slice(at + no.length))) { continue; }
        if (nos.indexOf(no) >= 0 || seen[no]) { continue; }
        seen[no] = true;
        out.push({ text: no + ' is not a step of this SOP', red: true });
      }
    }
    return out;
  }

  /* ---- 5 "Saved": the History rows a save wrote, in words ---- */
  /* the side rows a change writes with it (a first edit: Edited in; an edit of a signed revision: its status) */
  const SIDE = { sops: ['edited_in', 'status', 'current_rev'], sop_revisions: ['status', 'checked_date', 'approved_date'] };
  const SEC_LABEL = { name: 'Name', name_gu: 'Gujarati name', needs_sections: 'Needs sections', needs_sops: 'Needs SOPs', needs_setup: 'Set-up this shift',
    wait_after: 'Wait after section', wait_min: 'Wait minutes', any_time_steps: 'Any time steps', ends_with: 'Ends with', max_wait: 'Max wait', restart_step: 'Restart step',
    manpower: 'Manpower', skilled: 'Skilled', helper: 'Helper', est_min: 'Est min', needs_note: 'Needs note', source_ref: 'Chart ref', section: 'Number' };
  const VN_LABEL = { value: 'Value', date_given: 'Date given', sign: 'Sign', step_text: 'Step text', value_needed: 'Value needed', unit: 'Unit', owner: 'Owner',
    blocks_release: 'Blocks release' };
  const REV_LABEL = { status: 'Status', checked_by: 'Checked by', checked_date: 'Checked date', approved_by: 'Approved by', approved_date: 'Approved date',
    release_note: 'Release note', prepared_by: 'Prepared by', rev_date: 'Date', current_rev: 'Revision', card_photo: 'Card photo', edited_in: 'Edited in' };
  const WORD = { safety_items: 'Safety item', materials: 'Material', tools: 'Tool', worked_examples: 'Worked example', gauges: 'Gauge', glossary: 'Glossary term',
    chart_notes: 'Note', validation_log: 'Walk', pictures: 'Picture', routing: 'Routing', defects: 'Defect' };
  const PLURAL = { steps: 'steps', sections: 'sections', values_needed: 'values needed' };
  function labelOf(h) {
    if (h.field === 'row') {
      const v = String(h.new_value || '');
      return /^added/.test(v) ? 'added' : (/^retired/.test(v) ? 'deleted' : 'moved');
    }
    if (h.table === 'steps') { return E.LABEL[h.field] || h.field; }
    if (h.table === 'sections') { return SEC_LABEL[h.field] || h.field; }
    if (h.table === 'values_needed') { return VN_LABEL[h.field] || h.field; }
    return LI.LABEL[h.field] || REV_LABEL[h.field] || h.field;
  }
  /* savedLine(rows, tables) → { text, keys }: rows = the History rows the save wrote; tables = the tables after it; keys = the steps to light */
  function savedLine(rows, tables) {
    const every = (rows || []).filter(h => h && h.table);
    if (!every.length) { return { text: null, keys: [] }; }
    /* build 77 (spec/example_requests_77.md part 5.2): requests alone say what was sent or decided; an Accept says what it wrote */
    const req = every.filter(h => h.table === 'requests'), all = every.filter(h => h.table !== 'requests');
    /* build 77b (spec/example_live_77b.md part 9): a live edit says "Live 9.5 · Max"; its Accept or Decline "Accepted 1 live edit" */
    const liveN = (test, word) => { const k = req.filter(test).length; return k ? word + ' ' + k + (k === 1 ? ' live edit' : ' live edits') : null; };
    const decided = liveN(h => h.field === 'status' && h.old_value === 'Live' && h.new_value === 'Accepted', 'Accepted') || liveN(h => h.field === 'status' && h.old_value === 'Live' && h.new_value === 'Declined', 'Declined');
    if (decided && !req.some(h => h.field === 'row' && /^added: live edit/.test(String(h.new_value || '')))) {
      return { text: decided, keys: all.filter(h => h.table === 'steps').map(h => h.row_id).filter((x, i, a) => a.indexOf(x) === i) };
    }
    const isLive = req.some(h => h.field === 'row' && /^added: live edit/.test(String(h.new_value || '')));
    if (!all.length) {
      const n = (test, word) => { const k = req.filter(test).length; return k ? word + ' ' + k + (k === 1 ? ' request' : ' requests') : null; };
      return { text: n(h => h.field === 'row', 'Sent') || n(h => h.field === 'status' && h.new_value === 'Declined', 'Declined') ||
        n(h => h.field === 'status' && h.new_value === 'Accepted', 'Accepted') || 'Saved ' + req.length + (req.length === 1 ? ' request' : ' requests'), keys: [] };
    }
    let main = all.filter(h => !(SIDE[h.table] && SIDE[h.table].indexOf(h.field) >= 0));
    if (!main.length) { main = all; }
    const about = h => h.table === 'sops' || h.table === 'sop_revisions';
    const groups = [], byG = {};
    for (const h of main) {
      const g = about(h) ? 'about' : h.table + '|' + h.row_id;
      if (!byG[g]) { byG[g] = { table: about(h) ? 'about' : h.table, row_id: h.row_id, h: h }; groups.push(g); }
    }
    const labels = [];
    for (const h of main) { const l = labelOf(h); if (labels.indexOf(l) < 0) { labels.push(l); } }
    const keys = groups.filter(g => byG[g].table === 'steps').map(g => byG[g].row_id);
    let name;
    if (groups.length === 1) {
      const g = byG[groups[0]];
      if (g.table === 'about') { name = 'About'; }
      else if (g.table === 'steps') {
        const st = ((tables && tables.steps) || []).find(s => s.key === g.row_id && s.sop_id === g.h.sop_id && s.rev === g.h.rev);
        name = st ? String(st.step_no) : String(g.row_id);
      } else if (g.table === 'sections') { name = 'section ' + String(g.row_id).split(' ').pop(); }
      else if (g.table === 'values_needed') { name = String(g.row_id); }
      else { name = (WORD[g.table] || g.table) + ' ' + String(g.row_id).split(' ').pop(); }
    } else {
      const tablesOf = groups.map(g => byG[g].table).filter((x, i, a) => a.indexOf(x) === i);
      name = groups.length + ' ' + (tablesOf.length === 1 ? (PLURAL[tablesOf[0]] || 'rows') : 'changes');
    }
    const shown = labels.slice(0, 3);
    const text = (isLive ? 'Live ' : 'Saved ') + name + (shown.length ? ' · ' + shown.join(', ') + (labels.length > 3 ? ' + ' + (labels.length - 3) : '') : '');
    return { text: text, keys: keys };
  }

  /* ---- 6 an error in plain words: the place goes behind + details ---- */
  const PLACE = /^(?:(?:ui|engine|store|online|sync|app|chart)(?:[ .][A-Za-z_][\w ]*?)?|window|promise): /;
  /* plainError(text) → the message without its places, as a sentence */
  function plainError(text) {
    let s = String(text === null || text === undefined ? '' : text).trim();
    while (PLACE.test(s)) { s = s.replace(PLACE, '').trim(); }
    if (!s) { s = 'Something went wrong'; }
    /* the message keeps its own first letter (a file name or a quote stays as written) */
    return /[.!?)]$/.test(s) ? s : s + '.';
  }

  /* ---- build 76c (spec/example_words_76c.md part 1): one word per action ---- */
  /* the verbs a label starts with (claude/ui_builder_changes.md B1); "Open again" is two words */
  const WORDS = ['Add', 'Edit', 'Move', 'Delete', 'Save', 'Cancel', 'Send', 'Accept', 'Decline', 'Compare', 'Release', 'Create', 'Use', 'Close', 'Done',
    'Open again', 'Note', 'Request', 'Copy', 'Sign'];
  /* kept, with the reason in example_words_76c.md 1.1: the skill's operations, labels the database writes, the Add ▾ items, the browser's
     own words, the admin tools, doors, folds and view switches */
  const KEPT = [/^(Club|Split|Renumber|Undo|Merge)\b/, /^Make this the good version$/, /^Make it a Revised copy$/, /^Gujarati checked\b/, /^Hindi checked\b/,
    /^(Step|Sub-step|Section|Process SOP) (after|under|at the start of)\b/, /^Print \/ Save as PDF$/, /^(Pick|Open) folder$/, /^Switch\b/,
    /^Put this PC's new files online$/, /^Mark a PC folder as an archive$/, /^Pick the folder and put it online$/, /^Save the data online as a SOP App folder$/,
    /^Admin tools\b/, /^Back to main SOP$/, /^Open\b/, /^New SOP$/, /▸$/, /▾$/, /^[−+] /, /^(Short|Full|Big view|Minimise|Show in full|Unpin)$/,
    /^Accept for a floor trial$/, /^Section \d/, /^Gujarati lines\b/, /^Section fields$/,
    /^Final change\b/,   /* build 77: Vishal's own name of the list (plan 4.2b), a door */
    /^Read\b/];   /* 84h: Read on a step from the floor, as Gujarati checked: a person read it, the draft tag comes off (FROM_UI_CHAT_15DEC 3 d) */
  /* the labels of 76b and before, and their word (example_words_76c.md 1.2) */
  const OLD = { 'Start the blank SOP': 'Create', 'Make the SOP': 'Create', 'Bring it in': 'Create', 'Make the new revision': 'Create revision',
    'Add the first step': 'Add step', 'Add a note': 'Add note', 'Add a note here': 'Add note', 'Add a section at the end': 'Add section', 'Add a row': 'Add row',
    'Add a walk': 'Add walk', 'Add a picture': 'Add picture', 'Add an OK photo': 'Add OK photo', 'Add a BAD photo': 'Add BAD photo', 'Draw a Needs arrow': 'Add arrow',
    'Connect to…': 'Add arrow to…', 'Remove this arrow': 'Delete arrow', 'Remove': 'Delete', 'Delete this copy': 'Delete my copy', 'Another copy': 'Copy',
    'New copy': 'Copy', 'Edit the whole step': 'Edit step', 'Change photo': 'Edit photo', 'Take a photo': 'Add photo', 'Use on this step': 'Use',
    'Add this picture': 'Use', 'Choose the photo': 'Use', 'Choose the file': 'Open file', 'Apply': 'Use', 'Yes, apply': 'Use', 'Keep as it is': 'Done', 'No': 'Decline',
    'Skip': 'Decline', "Later: keep it in the copy's list": 'Close', 'Insert': 'Add', 'OK': 'Save', 'Save note': 'Save', 'Save the final PDF': 'Save final PDF',
    'Save the prompt as a file': 'Save prompt', 'Split now': 'Split', 'Club the ticked steps': 'Club', 'Clear the picked steps': 'Cancel', 'Exit big view': 'Close big view' };
  /* labelFault(label) → null when the label starts with a word of the list or is kept; else the word to use (an old label's own word,
     or "a word of the list first") */
  function labelFault(label) {
    const raw = String(label === null || label === undefined ? '' : label).replace(/\s+/g, ' ').trim();
    /* marks before the words: ✎ ↶ ⛶ ☰ ＋ and the like */
    const t = raw.replace(/^[^A-Za-z0-9+−]+/, '').trim();
    if (!t) { return null; }
    if (Object.prototype.hasOwnProperty.call(OLD, t)) { return OLD[t]; }
    if (/^Apply all suggestions\b/.test(t)) { return 'Use all'; }
    if (/^(Apply|Skip) (to|for) /.test(t)) { return /^Apply/.test(t) ? 'Use in' : 'Decline for'; }
    if (/^Club the \d+ picked steps into one$/.test(t)) { return 'Club ' + t.match(/\d+/)[0] + ' steps'; }
    if (WORDS.some(w => t === w || t.indexOf(w + ' ') === 0 || t.indexOf(w + ' (') === 0)) { return null; }
    if (KEPT.some(re => re.test(t))) { return null; }
    return 'a word of the list first';
  }

  /* ---- build 78d2 (spec/example_write_78d2.md part 3; claude/ui_builder_changes.md D1, D2): the step form and the section form in two
     levels. formLevels(table, row, typed) → { first, more, filled }: first = the fields shown when the form opens, in the form's order;
     more = the rest, behind "+ all fields"; filled = how many of more hold a value (None, N, Not applicable and an empty list are none) ---- */
  const LEVEL_ONE = { steps: ['step_type', 'action', 'action_gu'], sections: ['name', 'name_gu', 'skilled', 'helper', 'est_min', 'needs_sops'] };
  const READING_ONE = ['min', 'max', 'unit'];
  function hasValue(v) {
    if (v === null || v === undefined || v === false) { return false; }
    if (Array.isArray(v)) { return v.length > 0; }
    const t = String(v).trim();
    return t !== '' && !/^(none\.?|n|not applicable)$/i.test(t);
  }
  function formLevels(table, row, typed) {
    if (!LEVEL_ONE[table]) { fail('formLevels', 'no two levels for the table "' + table + '"'); }
    const r = row || {};
    const want = LEVEL_ONE[table].concat(table === 'steps' && r.step_type === 'Reading' ? READING_ONE : []);
    const first = want.filter(n => typed.indexOf(n) >= 0);
    const more = typed.filter(n => first.indexOf(n) < 0);
    return { first: first, more: more, filled: more.filter(n => hasValue(r[n])).length };
  }

  return { formLevels, formTitle, formNote, noteFaults, pickLists, typingChecks, savedLine, plainError, labelFault, SIX, REF_FIELDS, WORDS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_FORMS;
