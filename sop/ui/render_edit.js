/* SOP Builder screen builder for the step edit form (example.md part 7)
   and the editor of one row of the step card (example_flow.md part 20,
   build 35): every input with a short note and a worked example under it,
   from the contract (schema/types.js note and example). Red refusal lines
   go under the input they name. HTML from data only. Classic script
   (global RENDER_EDIT). */
const RENDER_EDIT = (function () {
  const R = RENDER;
  const esc = R.esc;
  const FORMS = () => ENGINE_FORMS;
  /* fields the editor types, in form order; the rest are shown on the card, never in the form (build 76b, spec/example_forms_76b.md 2.2) */
  const TYPED = ['step_no', 'step_type', 'action', 'action_gu', 'why', 'warning', 'tool', 'gauge_id', 'material', 'min', 'max', 'unit', 'limit_status',
    'check', 'check_gu', 'if_fail', 'skip_if', 'repeat_count', 'photo_ref', 'photo_required', 'est_min', 'remark',
    'action_hi', 'check_hi', 'if_fail_gu', 'if_fail_hi', 'warning_gu', 'warning_hi', 'tool_gu', 'tool_hi', 'hazards'];   /* 84b: contract 1.15, last in the form */
  const WIDE = ['action', 'action_gu', 'why', 'check', 'check_gu', 'if_fail', 'remark', 'action_hi', 'check_hi', 'if_fail_gu', 'if_fail_hi', 'warning_gu', 'warning_hi'];   // build 80c2: check_gu under Check (contract 1.12)
  /* build 76b (2.5): a box with a pick list under it; the box takes any text too */
  const PICK = ['unit', 'tool', 'material', 'warning', 'skip_if'];
  /* build 76b (2.6): the boxes with a line under them while typing */
  const TYPING = ['action', 'why', 'warning', 'check', 'if_fail', 'skip_if', 'remark'];

  function def(fieldDefs, name) { return fieldDefs.find(f => f.name === name); }
  const dot = ex => (/[.!?)]$/.test(String(ex)) ? '' : '.');
  /* noteOf(name): the note under an input (build 76b 2.3 and 2.4): plain words; its example in a span the page hides while the empty box
     shows the example itself */
  function noteOf(name) {
    const n = FORMS().formNote('steps', name);
    return '<div class="note">' + esc(n.note) + ' <span class="ex">Example: ' + esc(n.example) + dot(n.example) + '</span></div>';
  }
  const holder = name => ' placeholder="' + esc('Example: ' + FORMS().formNote('steps', name).example) + '"';
  function val(v) { return v === null || v === undefined ? '' : (Array.isArray(v) ? v.join(' | ') : String(v)); }
  function labelOf(name) { return ENGINE_EDIT.LABEL[name] || name; }
  const typingLine = name => (TYPING.indexOf(name) >= 0 ? '<div class="typing" data-for="' + name + '"></div>' : '');

  function input(step, name, d, sets, gauges, picks) {
    const v = step[name];
    const id = 'f-' + name;
    if (d.type === 'set') {
      const opts = (sets[d.set] || []).map(o => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('');
      if (name === 'step_type') { return (sets[d.set] || []).map(o => '<label class="radio"><input type="radio" name="' + id + '" value="' + esc(o) + '"' + (o === v ? ' checked' : '') + '> ' + esc(o) + '</label>').join(' '); }
      return '<select id="' + id + '" name="' + name + '">' + opts + '</select>';
    }
    if (d.type === 'bool') {
      return '<select id="' + id + '" name="' + name + '"><option value="N"' + (v === false ? ' selected' : '') + '>N</option><option value="Y"' + (v === true ? ' selected' : '') + '>Y</option></select>';
    }
    if (name === 'gauge_id') {
      let opts = '<option value=""' + (v ? '' : ' selected') + '>(none)</option>';
      for (const g of gauges) { opts += '<option value="' + esc(g.gauge_id) + '"' + (g.gauge_id === v ? ' selected' : '') + '>' + esc(g.gauge_id) + ' = ' + esc(g.name) + '</option>'; }
      return '<select id="' + id + '" name="' + name + '">' + opts + '</select>';
    }
    /* a pick list (2.5): one line with the list under it; a value of several lines keeps its box of lines, so nothing is lost */
    if (PICK.indexOf(name) >= 0 && val(v).indexOf('\n') < 0) {
      const list = (picks && picks[name]) || [];
      return '<input id="' + id + '" name="' + name + '" value="' + esc(val(v)) + '" list="dl-' + name + '" autocomplete="off" class="' + (name === 'unit' ? 'pick-short' : 'pick-wide') + '"' + holder(name) + '>' +
        '<datalist id="dl-' + name + '">' + list.map(o => '<option value="' + esc(o) + '"></option>').join('') + '</datalist>';
    }
    if (WIDE.indexOf(name) >= 0 || PICK.indexOf(name) >= 0) {
      const rows = (name === 'action' || name === 'check' || name === 'if_fail' || name === 'why') ? 3 : 2;
      return '<textarea id="' + id + '" name="' + name + '" rows="' + rows + '"' + (/_gu$/.test(name) ? ' lang="gu" class="gu-in"' : /_hi$/.test(name) ? ' lang="hi" class="hi-in"' : '') + holder(name) + '>' + esc(val(v)) + '</textarea>';
    }
    return '<input id="' + id + '" name="' + name + '" value="' + esc(val(v)) + '"' + (d.type === 'number' || d.type === 'int' ? ' size="8"' : ' size="40"') + holder(name) + '>';
  }


  /* ---- build 78d2 (D1, D2): the two levels of a form ---- */
  const READING = ['min', 'max', 'unit'];
  const levels = { all: false };   /* the person's choice while the page is open: every field shown */
  function formClass(step) { return (levels.all ? 'lv-all' : 'lv-short') + (step && step.step_type === 'Reading' ? ' is-reading' : ''); }
  /* allButton(lv): "+ all fields (18 more, 4 filled)" or "− fewer fields" */
  function allButton(lv) {
    const n = lv.more.length;
    return '<div class="f f-all"><label></label><div class="v"><button type="button" class="plus btn-all-fields" data-more="' + n + '" data-filled="' + lv.filled + '">' +
      allWords(levels.all, n, lv.filled) + '</button></div></div>';
  }
  function allWords(open, n, filled) { return open ? '− fewer fields' : '+ all fields (' + n + ' more' + (filled ? ', ' + filled + ' filled' : '') + ')'; }
  /* toggleAll(button): the form shows every field, or the first level again */
  function toggleAll(b) {
    const form = b.closest('form');
    const open = form.classList.contains('lv-short');
    form.classList.toggle('lv-short', !open); form.classList.toggle('lv-all', open);
    if (form.id === 'edit-form') { levels.all = open; } else { levels.secAll = open; }
    b.textContent = form.id === 'edit-form' ? allWords(open, Number(b.dataset.more), Number(b.dataset.filled)) : (open ? '− fewer fields' : '+ more fields (' + b.dataset.more + (Number(b.dataset.filled) ? ', ' + b.dataset.filled + ' filled' : '') + ')');
    console.log('[ui] form fields: ' + (open ? 'all' : 'first level'));
  }
  /* openFor(form, field): a refusal or a link to a field of the second level opens every field */
  function openFor(form, field) {
    const row = form.querySelector('.refusal[data-for="' + field + '"]');
    const f = row ? row.closest('.f') : null;
    if (!f || !form.classList.contains('lv-short')) { return; }
    const lvl = f.dataset.level;
    if (lvl === '2' || (lvl === 'r' && !form.classList.contains('is-reading'))) { const b = form.querySelector('.btn-all-fields'); if (b) { toggleAll(b); } }
  }

  /* editForm(step, fieldDefs, sets, gauges, added, picks): fieldDefs = TYPES.tables.steps.fields; added = { key_rule, kind, renumbered } for a new
     row; picks = ENGINE_FORMS.pickLists of the step (build 76b). The title says what it is ("Step 9.5", "Step 3.8 · HOLD H1", "New step 9.8");
     the fields that cannot be typed (Key, Seq, Section, Hold, Class, Signed by) are on the card, not here (2.1, 2.2) */
  function editForm(step, fieldDefs, sets, gauges, added, picks) {
    let h = '<div class="card edit-card step-form" id="edit-' + esc(step.key) + '" data-key="' + esc(step.key) + '"><h3>' + esc(FORMS().formTitle(step, added || null)) + '</h3>' +
      (added && added.renumbered && added.renumbered.length ? '<p class="note">On save these steps get a new number: ' + added.renumbered.map(m => esc(m.old) + ' becomes ' + esc(m.new)).join(', ') + '. Keys do not change.</p>' : '') +
      '<form id="edit-form" onsubmit="return false" data-typing="steps" class="' + formClass(step) + '">';
    /* build 78d2 (D1, spec/example_write_78d2.md part 3): two levels. Type, Action and Gujarati first (Min, Max and Unit too for a Reading);
       the rest behind "+ all fields", in the same order; the choice stays while the page is open (levels.all) */
    const lv = FORMS().formLevels('steps', step, TYPED);
    for (const name of TYPED) {
      const d = def(fieldDefs, name);
      if (!d) { throw new Error('ui editForm: the contract has no field "' + name + '"'); }
      const level = lv.first.indexOf(name) >= 0 && READING.indexOf(name) < 0 ? '1' : READING.indexOf(name) >= 0 ? 'r' : '2';
      h += '<div class="f" data-level="' + level + '"><label for="f-' + name + '">' + esc(labelOf(name)) + '</label><div class="v">' + input(step, name, d, sets, gauges, picks) + typingLine(name) +
        noteOf(name) + '<div class="refusal" data-for="' + name + '"></div></div></div>';
    }
    h += allButton(lv);
    h += '<div class="f"><label></label><div class="v"><button id="btn-save" type="button">Save</button> <button id="btn-cancel" type="button">Cancel</button>' +
      '<div class="note">Save checks the form, then asks the reason for the change.' + (added ? ' Ctrl+Enter saves and opens the next new step.' : '') + '</div><div class="refusal" data-for="form"></div></div></div>';
    return h + '</form></div>';
  }

  /* fieldForm(step, fields, fieldDefs, sets, gauges, row, picks): the editor of one row of the step card (part 20): the inputs of that row's
     fields (ENGINE_MENUS.cardFields), each with its note and example, then Save, Cancel and Edit step. A field gets its own
     label when the row has more than one, or when its name is not the row's (Hold edits Step type). */
  /* build 76: the card has no Hold row (its sentence is the H1 mark's title), so the Type row says the hold number's line too */
  const ROW_NOTE = { Hold: 'Step type Hold makes the step a hold; the Builder gives its number (H1, H2) in order.',
    Type: 'Class and Signed by follow the Step type. Step type Hold makes the step a hold; the Builder gives its number (H1, H2) in order.' };
  /* build 77 (spec/example_requests_77.md part 3.1): opts.ask = the request editor on a main SOP: Request and Cancel, no Edit step */
  function fieldForm(step, fields, fieldDefs, sets, gauges, row, picks, opts) {
    let h = '<div class="field-editor" id="field-editor" data-key="' + esc(step.key) + '" data-row="' + esc(row) + '"><form id="field-form" onsubmit="return false" data-typing="steps">';
    for (const name of fields) {
      const d = def(fieldDefs, name);
      if (!d || TYPED.indexOf(name) < 0) { throw new Error('ui fieldForm: "' + name + '" is not a typed field of the step'); }
      const label = fields.length > 1 || labelOf(name) !== row ? '<label for="f-' + name + '">' + esc(labelOf(name)) + '</label>' : '';
      h += '<div class="ff">' + label + input(step, name, d, sets, gauges, picks) + typingLine(name) + noteOf(name) + '<div class="refusal" data-for="' + name + '"></div></div>';
    }
    if (ROW_NOTE[row]) { h += '<div class="note">' + esc(ROW_NOTE[row]) + '</div>'; }
    /* build 77b (spec/example_live_77b.md part 3): opts.live = the live editor on a revision on the floor: Save and Cancel, the live note */
    if (opts && opts.live) { return h + RENDER_LIVE.liveButtons(fields) + '</form></div>'; }
    h += opts && opts.ask ? '<div class="ff-buttons"><button id="btn-rq-ask" type="button" class="primary">Request</button> <button id="btn-fd-cancel" type="button">Cancel</button>' +
      '<div class="note">Enter adds the change to Final change; nothing is sent yet. Esc cancels. In a box of several lines Enter starts a new line.</div>' +
      '<div class="refusal" data-for="form"></div></div>'
      : '<div class="ff-buttons"><button id="btn-fd-save" type="button">Save</button> <button id="btn-fd-cancel" type="button">Cancel</button> ' +
      '<button id="btn-fd-full" type="button">Edit step</button><div class="note">Enter saves, Esc cancels. In a box of several lines Enter starts a new line.</div>' +
      '<div class="refusal" data-for="form"></div></div>';
    return h + '</form></div>';
  }

  /* readFields(form, fields): the typed values of those fields by name; bool fields as Y/N text, lists as text with | */
  function readFields(form, fields) {
    const out = {};
    for (const name of fields) {
      if (name === 'step_type') { const r = form.querySelector('input[name="f-step_type"]:checked'); out.step_type = r ? r.value : ''; continue; }
      const el = form.querySelector('[name="' + name + '"]');
      out[name] = el ? el.value : '';
    }
    return out;
  }
  /* readForm(form): every typed value of the edit form */
  function readForm(form) { return readFields(form, TYPED); }
  /* fillForm(form, typed): values typed in a row editor put into the edit form (Edit step, part 20.2) */
  function fillForm(form, typed) {
    for (const name in typed) {
      if (name === 'step_type') {
        for (const r of form.querySelectorAll('input[name="f-step_type"]')) { r.checked = r.value === typed[name]; }
        continue;
      }
      const el = form.querySelector('[name="' + name + '"]');
      if (el) { el.value = typed[name]; }
    }
  }

  /* showRefusals(form, refusals): a red line under each named input; clears the others */
  function showRefusals(form, refusals) {
    for (const el of form.querySelectorAll('.refusal')) { el.textContent = ''; }
    for (const r of refusals) {
      openFor(form, r.field);   /* build 78d2: a refusal on a field of the second level shows every field */
      const el = form.querySelector('.refusal[data-for="' + r.field + '"]') || form.querySelector('.refusal[data-for="form"]');
      el.textContent = (el.textContent ? el.textContent + ' · ' : '') + r.message;
    }
  }

  return { editForm, readForm, fieldForm, readFields, fillForm, showRefusals, toggleAll, levels, TYPED };
})();
