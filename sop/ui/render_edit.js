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
    'check', 'if_fail', 'skip_if', 'repeat_count', 'photo_ref', 'photo_required', 'est_min', 'remark'];
  const WIDE = ['action', 'action_gu', 'why', 'check', 'if_fail', 'remark'];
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
      return '<textarea id="' + id + '" name="' + name + '" rows="' + rows + '"' + (name === 'action_gu' ? ' lang="gu" class="gu-in"' : '') + holder(name) + '>' + esc(val(v)) + '</textarea>';
    }
    return '<input id="' + id + '" name="' + name + '" value="' + esc(val(v)) + '"' + (d.type === 'number' || d.type === 'int' ? ' size="8"' : ' size="40"') + holder(name) + '>';
  }

  /* editForm(step, fieldDefs, sets, gauges, added, picks): fieldDefs = TYPES.tables.steps.fields; added = { key_rule, kind, renumbered } for a new
     row; picks = ENGINE_FORMS.pickLists of the step (build 76b). The title says what it is ("Step 9.5", "Step 3.8 · HOLD H1", "New step 9.8");
     the fields that cannot be typed (Key, Seq, Section, Hold, Class, Signed by) are on the card, not here (2.1, 2.2) */
  function editForm(step, fieldDefs, sets, gauges, added, picks) {
    let h = '<div class="card edit-card step-form" id="edit-' + esc(step.key) + '" data-key="' + esc(step.key) + '"><h3>' + esc(FORMS().formTitle(step, added || null)) + '</h3>' +
      (added && added.renumbered && added.renumbered.length ? '<p class="note">On save these steps get a new number: ' + added.renumbered.map(m => esc(m.old) + ' becomes ' + esc(m.new)).join(', ') + '. Keys do not change.</p>' : '') +
      '<form id="edit-form" onsubmit="return false" data-typing="steps">';
    for (const name of TYPED) {
      const d = def(fieldDefs, name);
      if (!d) { throw new Error('ui editForm: the contract has no field "' + name + '"'); }
      h += '<div class="f"><label for="f-' + name + '">' + esc(labelOf(name)) + '</label><div class="v">' + input(step, name, d, sets, gauges, picks) + typingLine(name) +
        noteOf(name) + '<div class="refusal" data-for="' + name + '"></div></div></div>';
    }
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
      const el = form.querySelector('.refusal[data-for="' + r.field + '"]') || form.querySelector('.refusal[data-for="form"]');
      el.textContent = (el.textContent ? el.textContent + ' · ' : '') + r.message;
    }
  }

  return { editForm, readForm, fieldForm, readFields, fillForm, showRefusals, TYPED };
})();
