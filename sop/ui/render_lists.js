/* SOP Builder screen builders for the header and the lists typed in the
   Builder (spec/example_new_sop.md parts 9 and 10, job N2, build 32):
   the header form (the SOP and the revision text), the row form of a
   list (1 Safety and PPE, Materials, Tools and machines, Gauges, Worked
   examples) and the grids with Add a row, Edit and Remove. Every input
   has its note and example from the contract (schema/types.js). HTML
   from data only. Classic script (global RENDER_LISTS). */
const RENDER_LISTS = (function () {
  const R = RENDER;
  const esc = R.esc, show = R.show;
  const L = () => ENGINE_LISTS;
  const val = v => (v === null || v === undefined ? '' : String(v));
  const WIDE = ['meaning', 'who_does_it', 'input_from', 'output_to', 'purpose', 'scope', 'process_flow', 'reference_drawings', 'how_to_use', 'setup_rule', 'hold_points',
    'revision_note', 'item', 'used_at', 'how', 'decide', 'example', 'calibration', 'note', 'measures'];
  /* build 76b (spec/example_forms_76b.md part 4): the notes in plain words (engine/forms.js formNote: the plain words of build 27 for the
     serial, the level, Est min total and Gauge ID live there now), shown under the box in use; the example in the empty box */
  function noteOf(table, d) {
    const n = ENGINE_FORMS.formNote(table, d.name);
    return '<div class="note">' + esc(n.note) + ' <span class="ex">Example: ' + esc(n.example) + (/[.!?)]$/.test(String(n.example)) ? '' : '.') + '</span></div>';
  }
  function input(table, prefix, d, v, options) {
    const id = prefix + d.name;
    if (options) {
      return '<select id="' + id + '" name="' + d.name + '">' + (options.indexOf(v) < 0 ? '<option value=""' + (v ? '' : ' selected') + '>choose</option>' : '') +
        options.map(o => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    }
    const holder = ' placeholder="' + esc('Example: ' + ENGINE_FORMS.formNote(table, d.name).example) + '"';
    if (WIDE.indexOf(d.name) >= 0) { return '<textarea id="' + id + '" name="' + d.name + '" rows="2"' + holder + '>' + esc(val(v)) + '</textarea>'; }
    return '<input id="' + id + '" name="' + d.name + '" value="' + esc(val(v)) + '" size="' + (d.type === 'number' || d.type === 'int' ? 8 : (d.name === 'gauge_id' ? 20 : 40)) + '"' + holder + '>';
  }
  const fixedRow = (label, html) => '<div class="f"><label>' + esc(label) + '</label><div class="v fixed">' + html + '</div></div>';
  const typedRow = (table, prefix, d, v, options) => '<div class="f"><label for="' + prefix + d.name + '">' + esc(L().LABEL[d.name] || d.name) + '</label><div class="v">' +
    input(table, prefix, d, v, options) + noteOf(table, d) + '<div class="refusal" data-for="' + d.name + '"></div></div></div>';
  const itemRow = v => '<div class="f"><label for="rw-item-find">Item code</label><div class="v"><input id="rw-item_code" name="item_code" value="' + esc(val(v)) + '" size="18" readonly> ' +
    '<button type="button" id="btn-item-clear">Use no item</button> <input id="rw-item-find" size="30" placeholder="Type a word of the name or the code, as nitrile">' +
    '<div id="rw-item-hits" class="item-hits"></div><div class="note">The ERPNext item of this material: type a word, then pick it from the list. Empty for scrap or water. <span class="ex">Example: RM-NIT-0003 · Nitrile sheet 25 mm · Meter.</span></div>' +
    '<div class="refusal" data-for="item_code"></div></div></div>';
  const buttons = (save, cancel, what) => '<div class="f"><label></label><div class="v"><button id="' + save + '" type="button">Save</button> <button id="' + cancel + '" type="button">Cancel</button>' +
    '<div class="note">' + esc(what) + '</div><div class="refusal" data-for="form"></div></div></div>';

  /* headerForm(view): the SOP's fields, then the current revision's text */
  function headerForm(view) {
    const sop = view.sop, rev = view.rev, proc = sop.sop_type === 'Process';
    const sd = TYPES.tables.sops.fields, rd = TYPES.tables.sop_revisions.fields;
    const def = (defs, n) => defs.find(f => f.name === n);
    /* build 76b (spec/example_forms_76b.md part 4): the title says what it is; SOP ID and the revision's status line are not typed, so they
       are not in the form (the About tab shows them) */
    let h = '<div class="card edit-card" id="header-form"><h3>About</h3><form id="hd-form" onsubmit="return false">' +
      '<div class="fhead">SOP (every revision)</div>';
    for (const n of L().SOP_TYPED) {
      if (proc && n === 'level') { h += fixedRow('Level', 'Process <span class="muted">(a Process SOP)</span>'); continue; }
      if (proc && n === 'output_serial_tracked') { h += fixedRow('Output serial tracked', 'N <span class="muted">(a Process SOP works on the main part\'s serial)</span>'); continue; }
      const d = def(sd, n);
      if (n === 'output_serial_tracked') { h += typedRow('sops', 'hd-', d, sop[n] === true ? 'Y' : (sop[n] === false ? 'N' : ''), ['Y', 'N']); continue; }
      h += typedRow('sops', 'hd-', d, sop[n], n === 'level' ? SETS.level.filter(l => l !== 'Process') : null);
    }
    h += '<div class="fhead">This revision (' + esc(rev.rev) + ')</div>';
    for (const n of L().REV_TYPED) { h += typedRow('sop_revisions', 'hd-', def(rd, n), rev[n], null); }
    return h + buttons('btn-hd-save', 'btn-hd-cancel', 'Save checks the form, then asks the reason for the change.') + '</form></div>';
  }
  function readHeader(form, view) {
    const out = {};
    for (const n of L().SOP_TYPED.concat(L().REV_TYPED)) { const el = form.querySelector('[name="' + n + '"]'); if (el) { out[n] = el.value; } }
    return out;
  }

  /* rowForm(table, row): row null = a new row; next = its number (shown) */
  function rowForm(table, row, next, preset, guess) {
    const spec = L().LISTS[table], defs = TYPES.tables[table].fields;
    /* build 76b (spec/example_forms_76b.md part 4): the title says what it is, with its number ("Material M-3", "New material M-4"); the
       number is not typed, so it has no row */
    const word = { safety_items: 'safety item', materials: 'material', tools: 'tool', worked_examples: 'worked example', gauges: 'gauge', glossary: 'glossary term', defects: 'defect code' }[table];
    const pre = { safety_items: 'P-', materials: 'M-', tools: 'T-', worked_examples: '' }[table];
    const noText = x => (x === null || x === undefined || x === '' ? '' : ' ' + (pre && String(x).indexOf(pre) !== 0 ? pre : '') + x);
    const title = row ? word.charAt(0).toUpperCase() + word.slice(1) + (table === 'glossary' ? ' ' + row.term : (table === 'defects' ? ' ' + row.code + ' ' + row.name : noText(row[spec.id]))) : 'New ' + word + (spec.id === 'gauge_id' || table === 'glossary' ? '' : noText(next));
    let h = '<div class="card edit-card row-form" id="row-form" data-table="' + esc(table) + '"><h3>' + esc(title) + '</h3>' +
      /* build 87 (FROM_UI_CHAT_14DEC section 2): a material with no store mark shows the guess, filled in */
      (guess ? '<p class="note guess-line">From the store and Given for section: a guess: check it, then Save.</p>' : '') + '<form id="rw-form" onsubmit="return false">';
    for (const n of spec.typed) {
      const d = defs.find(f => f.name === n);
      if (n === 'gauge_id' && row) { continue; }
      /* 88b (FROM_UI_CHAT_18DEC 2 a): the item code is picked from the item list, never typed (app_items.js wires the search) */
      if (table === 'materials' && n === 'item_code') { h += itemRow(row ? row.item_code : null); continue; }
      /* build 78d3: a new row may come with values filled (Add to Glossary: the term and Used in) */
      h += typedRow(table, 'rw-', d, row ? row[n] : (preset && preset[n] !== undefined ? preset[n] : null), d.type === 'set' ? SETS[d.set] : null);
    }
    const what = table === 'gauges' || table === 'glossary' || table === 'defects' ? ({ gauges: 'Gauges', glossary: 'The Glossary', defects: 'The Defects list' })[table] + ' is shared by every SOP. Save asks the reason for the change.' : 'Save checks the form, then asks the reason for the change.';
    return h + buttons('btn-rw-save', 'btn-rw-cancel', what) + '</form></div>';
  }
  function readRow(form, table) {
    const out = {};
    for (const n of L().LISTS[table].typed) { const el = form.querySelector('[name="' + n + '"]'); if (el) { out[n] = el.value; } }
    return out;
  }

  /* listGrid(table, columns, rows, editable): the grid with Edit and Remove on every row, and Add a row under it, when editable */
  function listGrid(table, columns, rows, editable) {
    const id = L().LISTS[table].id;
    if (!editable) { return R.grid(columns, rows); }
    const cols = columns.concat([['', '__btn']]);
    /* build 79c2: a fixed list (Defects) has no Delete and no Add row; a Gujarati draft has Gujarati checked */
    const fixed = !!L().LISTS[table].fixed;
    const cell = (r, f) => (f === '__btn' ? '<button class="btn-row-edit" data-table="' + esc(table) + '" data-key="' + esc(r[id]) + '">Edit</button>' +
      (fixed ? (ENGINE_TEXT.guDraft(r.name_gu) ? ' <button class="btn-gu-defect" data-key="' + esc(r[id]) + '">Gujarati checked</button>' : '')
        : ' <button class="btn-row-remove" data-table="' + esc(table) + '" data-key="' + esc(r[id]) + '">Delete</button>') : R.lines(r[f]));
    return R.grid(cols, rows, cell, 'list-grid') + (fixed ? '' : '<p class="list-add"><button class="btn-row-add" data-table="' + esc(table) + '">Add row</button></p>') +
      '<div class="row-slot" data-table="' + esc(table) + '"></div>';
  }

  return { headerForm, readHeader, rowForm, readRow, listGrid };
})();
