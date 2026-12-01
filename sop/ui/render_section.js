/* SOP Builder screen builders for one section: the section card, the
   step table and the read-only step cards (example.md parts 6 and 8).
   HTML from data only. Classic script (global RENDER_SECTION). */
const RENDER_SECTION = (function () {
  const R = RENDER;
  const esc = R.esc, show = R.show, lines = R.lines, list = R.list;
  /* a draft Gujarati line (it ends with "(draft)", build 33) shows lighter; key given = the card of an open revision: "Gujarati checked";
     attr = more attributes of the line (the step card's data-row, build 35) */
  /* build 74 (spec/example_say_once_74.md part 2): a missing line is a small "no Gujarati" tag; its meaning is the tag's title */
  const NO_GU = 'No Gujarati line: the floor copy shows English only';
  const noGu = (a, title) => '<div class="gu-none"' + (a || '') + '><span class="tag nogu" title="' + esc(title || NO_GU) + '">no Gujarati</span></div>';
  function gu(text, key, attr) {
    const a = attr || '';
    if (!text) { return noGu(a); }
    if (!ENGINE_TEXT.guDraft(text)) { return '<div class="gu"' + a + '>' + esc(text) + '</div>'; }
    return '<div class="gu draft"' + a + '>' + esc(text) + (key ? ' <button class="btn-gu-check" data-key="' + esc(key) + '" title="Read it, fix it if needed, then click: (draft) comes off">Gujarati checked</button>' : '') + '</div>';
  }
  function vnLabel(vn) {
    return 'No. ' + esc(vn.no) + ' (' + (vn.state === 'open' ? 'open' + (vn.blocks_release ? ', blocks release' : '') : 'given') + ')';
  }

  /* build 74 (spec/example_say_once_74.md part 2.2): an empty Est min, Skilled or Helper says "needed" in red */
  const filled = v => !(v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length));
  const needed = v => (filled(v) ? esc(v) : '<span class="needed">needed</span>');
  const joined = v => (Array.isArray(v) ? v.join(', ') : String(v));
  /* sectionCard(s, locked): the section's rows that hold something; Est min, Skilled and Helper always; the door to its values needed */
  function sectionCard(s, locked) {
    const rows = [];
    for (const [label, v] of [['Needs note', s.needs_note], ['Ends with', s.ends_with], ['Restart', s.restart_step], ['Max wait', s.max_wait], ['Manpower', s.manpower]]) {
      if (filled(v)) { rows.push([label, lines(v)]); }
    }
    rows.push(['Est min', needed(s.est_min)], ['Skilled', needed(s.skilled)], ['Helper', needed(s.helper)]);
    if (filled(s.source_ref)) { rows.push(['Chart ref', esc(s.source_ref)]); }
    const needs = [];
    if (filled(s.needs_sections)) { needs.push('Needs sections ' + esc(joined(s.needs_sections))); }
    if (filled(s.needs_sops)) { needs.push('Needs SOPs ' + esc(joined(s.needs_sops))); }
    if (s.needs_setup === true || s.needs_setup === false) { needs.push('Set-up this shift ' + (s.needs_setup ? 'Y' : 'N')); }
    if (filled(s.wait_after)) { needs.push('Wait after ' + esc(s.wait_after) + (filled(s.wait_min) ? ', ' + esc(s.wait_min) + ' min' : '')); }
    if (filled(s.any_time_steps)) { needs.push('Any time steps ' + esc(joined(s.any_time_steps))); }
    if (needs.length) { rows.push(['Needs (set on the Flow tab)', needs.join(' · ')]); }
    let h = '<div class="card" id="sec-card"><h2>Section ' + esc(s.section) + ' ' + esc(s.name) +
      ' <span class="muted">' + esc(s.steps_count) + ' steps' + (s.first_step ? ', ' + esc(s.first_step) + ' to ' + esc(s.last_step) : '') + (s.sub_steps ? ' (' + esc(s.sub_steps) + ' sub-step' + (s.sub_steps > 1 ? 's' : '') + ' not counted)' : '') + '</span></h2>';
    h += s.name_gu ? '<div class="gu">' + esc(s.name_gu) + '</div>' : noGu('', 'No Gujarati section name: the floor copy shows English only');
    h += '<table class="kv sec-kv">' + rows.map(r => '<tr data-sec-row="' + esc(r[0]) + '"><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>').join('') + '</table>';
    if (s.vn_open) { h += '<p><a href="#" class="vn-door" data-section="' + esc(s.section) + '">' + esc(s.vn_open) + (s.vn_open === 1 ? ' value needed' : ' values needed') + ' ▸</a></p>'; }
    return h + (locked ? '' : '<p><button class="btn-add" data-section="' + esc(s.section) + '" data-after="" data-kind="step">Add a step at the start of section ' + esc(s.section) + '</button></p>') + '</div>';
  }
  /* the marks of a row: the step's icons but the plain action one, the hold label, and ⚠ for a Warning */
  function marks(st) {
    const ic = (st.icons || []).filter(i => i !== 'action');
    return (ic.length ? RENDER_ICONS.icons(ic) : '') + (st.step_type === 'Hold' && st.hold && st.hold !== 'N' ? ' <span class="hold">' + esc(st.hold) + '</span>' : '') +
      (st.warning ? ' <span class="warn-mark" title="' + esc('Warning: ' + st.warning) + '">⚠</span>' : '');
  }
  const DOT_WORD = { red: 'Stops the release', amber: 'A value needed is open', green: 'Nothing open' };
  function dotTitle(st) { return st.dot === 'green' ? DOT_WORD.green : DOT_WORD[st.dot] + ': ' + (st.dot_why || []).join(' · '); }

  /* sectionView(v, vnById, openKey): v = ENGINE.sectionView(...); vnById = Values Needed rows by vn_id (for the labels); openKey = the
     step whose card is open under its row (build 74, spec/example_say_once_74.md parts 2.2 to 2.4), else none */
  function sectionView(v, vnById, openKey) {
    const s = v.section;
    /* the lock line: a Released or Superseded revision (engine), or build 50 the good version or someone else's copy (APP.showSection) */
    const locked = !!v.sop.lock_text;
    let h = sectionCard(s, locked);
    if (!locked) {
      h += '<div class="club-bar"><button id="btn-club" title="Tick 2 or 3 steps that follow each other (up to 6 checks), then click: they become one row. ▲ ▼ move a step inside the section. Each change asks its reason.">Club the ticked steps</button> ' +
        '<label title="Up to 6 screen settings in one row"><input type="checkbox" id="club-screen"> screen settings (up to 6 parts)</label><div class="refusal" id="club-refusal"></div></div>';
    }
    h += '<table class="grid steps"><tr><th></th><th></th><th>Step</th><th>Action</th><th></th><th>Target</th><th></th></tr>';
    for (const st of v.steps) {
      const open = openKey === st.key, k = esc(st.key);
      const target = st.limit_status && st.limit_status !== 'Not applicable' ? esc(st.target) : '';
      h += '<tr class="step-row' + (open ? ' open' : '') + '" data-key="' + k + '"><td class="c-tick">' + (locked ? '' : '<input type="checkbox" class="club-tick" data-key="' + k + '">') + '</td>' +
        '<td class="c-dot"><span class="dot ' + esc(st.dot || 'green') + '" title="' + esc(dotTitle(st)) + '"></span></td>' +
        '<td class="c-step">' + esc(st.step_no) + '</td><td class="c-action">' + lines(st.action) + gu(st.action_gu) + '</td>' +
        '<td class="c-marks">' + marks(st) + '</td><td class="c-target">' + target + '</td><td class="move">' + (locked ? '' :
        '<button class="btn-move" data-key="' + k + '" data-dir="up" title="Move up">▲</button><button class="btn-move" data-key="' + k + '" data-dir="down" title="Move down">▼</button>') + '</td></tr>';
      if (open) { h += '<tr class="card-row" data-key="' + k + '"><td colspan="7">' + stepCard(st, vnById, locked) + '</td></tr>'; }
    }
    return h + '</table>';
  }

  /* the Hold and Photo required values in words (example_flow.md part 19.2) */
  function holdWords(hold) {
    if (hold === null || hold === undefined || hold === '') { return null; }
    return hold === 'N' ? 'N: no hold. The next step starts without a supervisor sign.'
      : hold + ': hold. The operator signs that the hold started; the supervisor signs the result before the next step starts.';
  }
  function photoWords(v) {
    return v === true ? 'Y: the operator takes a photo at this step on the Floor App (📷 photo needed).'
      : v === false ? 'N: the operator takes no photo at this step.' : v;
  }
  /* photoTools(st): the photo names of Photo ref with ✕ (the file stays), Add an OK photo, Add a BAD photo (build 34, example_new_sop.md part 12) */
  function photoTools(st) {
    const refs = Array.isArray(st.photo_ref) ? st.photo_ref : [];
    /* build 43 (example_pictures.md part 5): the Pictures the step names, with ✕, and Add a picture */
    const pics = (st.images || []).filter(m => m.kind === 'picture').map(m => m.name);
    return '<div class="photo-tools" data-key="' + esc(st.key) + '">' + refs.map(n => '<span class="pref">' + esc(n) + ' <button class="btn-photo-del" data-key="' + esc(st.key) + '" data-file="' + esc(n) +
      '" title="Take this photo off the step; the file stays in source\\Photos">✕</button></span>').join('') +
      pics.map(n => '<span class="pref">' + esc(n) + ' <button class="btn-pic-del" data-key="' + esc(st.key) + '" data-pic="' + esc(n) +
      '" title="Take this picture off the step; it stays in the SOP (Pictures tab)">✕</button></span>').join('') +
      '<button class="btn-photo-add" data-key="' + esc(st.key) + '" data-kind="OK">Add an OK photo</button> <button class="btn-photo-add" data-key="' + esc(st.key) + '" data-kind="BAD">Add a BAD photo</button>' +
      ' <button class="btn-pic-add" data-key="' + esc(st.key) + '">Add a picture</button>' +
      '<div class="photo-slot"></div></div>';
  }
  /* stepCard(st, vnById, locked): the read-only card of one step; its title line, Gujarati line and rows carry data-row: a right-click
     there edits only that row (example_flow.md part 20, build 35). Build 74 (spec/example_say_once_74.md part 2.4): only the rows that
     hold something; in an open copy the empty ones wait behind "+ n empty fields", so a right-click or a double-click still fills them */
  function stepCard(st, vnById, locked) {
    const vns = st.vn_ids.map(id => (vnById && vnById[id] ? vnLabel(vnById[id]) : esc(id)));
    const has = v => !(v === null || v === undefined || v === '');
    const parts = [has(st.repeat_count) ? 'Repeat count ' + esc(st.repeat_count) : null, has(st.est_min) ? 'Est min ' + esc(st.est_min) : null].filter(x => x);
    const tools = (locked || st.link_mode === 'Standard' ? '' : photoTools(st));
    /* [label, html or null when empty]; Warning first, then Check with its Target and If fail, Why after Remark (Samrat 2026-11-12, part 19.2) */
    const rows = [['Warning', has(st.warning) ? '⚠ ' + lines(st.warning) : null], ['Check', has(st.check) ? lines(st.check) : null],
      ['Target', st.limit_status && st.limit_status !== 'Not applicable' ? '<b>' + esc(st.target) + '</b>' : null],
      ['If fail', has(st.if_fail) ? lines(st.if_fail) : null],
      ['Type', esc(st.step_type) + ' · Class ' + esc(st.class) + ' · Signed by ' + esc(st.signed_by)],
      ['Hold', has(st.hold) && st.hold !== 'N' ? esc(holdWords(st.hold)) : null],
      ['Tool', has(st.tool) || has(st.gauge_id) ? (has(st.tool) ? lines(st.tool) : '') + (st.gauge_id ? (has(st.tool) ? ' · ' : '') + 'Gauge ' + esc(st.gauge_id) : '') : null],
      ['Material', has(st.material) ? lines(st.material) : null], ['Skip if', has(st.skip_if) ? lines(st.skip_if) : null],
      ['Repeat and time', parts.length ? parts.join(' · ') : null],
      ['Photo required', st.photo_required === true ? esc(photoWords(true)) : null],
      ['Photos and pictures', (st.images || []).length || tools ? RENDER_POP.thumbs(st.key, st.images || []) + tools : null],
      ['Remark', has(st.remark) ? lines(st.remark) : null], ['Why', has(st.why) ? lines(st.why) : null],
      ['Values Needed on this step', vns.length ? vns.join(', ') : null],
      ['Defects found at this step', st.defect_codes.length ? esc(st.defect_codes.join(', ')) : null]]
      .concat(st.link_text ? [['Process SOP', RENDER_PROC.cardRow(st)]] : []);
    /* the rows in their own order; an empty one, in an open copy, waits hidden in its place (Values Needed and Defects are not typed on
       the card: none when empty) */
    const canFill = r => !locked && r[0] !== 'Values Needed on this step' && r[0] !== 'Defects found at this step';
    const empty = rows.filter(r => r[1] === null && canFill(r));
    const tr = (r, cls) => '<tr data-row="' + esc(r[0]) + '"' + (cls ? ' class="' + cls + '" hidden' : '') + '><th>' + esc(r[0]) + '</th><td>' + (r[1] === null ? '' : r[1]) + '</td></tr>';
    const kv = '<table class="kv">' + rows.map(r => (r[1] !== null ? tr(r) : (canFill(r) ? tr(r, 'kv-empty') : ''))).join('') + '</table>' +
      (empty.length ? '<p><button class="plus btn-empty-rows" data-n="' + empty.length + '">+ ' + empty.length + (empty.length === 1 ? ' empty field' : ' empty fields') + '</button></p>' : '');
    return '<div class="card step-card" id="step-' + esc(st.key) + '" data-key="' + esc(st.key) + '"><h3 data-row="Action">' + (st.icons ? RENDER_ICONS.icons(st.icons) + ' ' : '') + esc(st.step_no) + ' ' + lines(st.action) +
      (st.hold !== 'N' ? ' <span class="hold">HOLD ' + esc(st.hold) + '</span>' : '') +
      (st.link_text ? ' <span class="link-chip' + (st.link_mode === 'Standard' ? ' std' : '') + '">' + esc(st.link_text) + '</span>' : '') +
      ' <span class="muted">Key ' + esc(st.key) + ' · Seq ' + esc(st.seq) + '</span>' +
      (locked ? '' : ' <button class="btn-edit" data-key="' + esc(st.key) + '">Edit</button>' +
      ' <button class="btn-add" data-section="' + esc(st.section) + '" data-after="' + esc(st.key) + '" data-kind="step">Add a step after this one</button>' +
      ' <button class="btn-add" data-section="' + esc(st.section) + '" data-after="' + esc(st.key) + '" data-kind="sub">Add a sub-step under this one</button>' +
      (st.parts_count > 1 ? ' <button class="btn-split" data-key="' + esc(st.key) + '">Split into ' + esc(st.parts_count) + ' rows</button>' : '')) +
      '</h3><div class="split-slot" id="split-' + esc(st.key) + '"></div>' + gu(st.action_gu, locked || st.link_mode === 'Standard' ? null : st.key, ' data-row="Gujarati line"') + kv + '</div>';
  }

  /* splitForm(st): which part keeps the reading (Reading steps only), a reason, Split now */
  function splitForm(st) {
    let h = '<div class="split-form">';
    if (st.step_type === 'Reading') {
      h += '<label>The reading (' + esc(st.unit) + ') stays with part <select id="split-part"><option value="">choose</option>';
      for (let i = 1; i <= st.parts_count; i++) { h += '<option value="' + i + '">' + esc(i) + '</option>'; }
      h += '</select></label> ';
    }
    const sub = String(st.step_no).split('.').length > 2;
    h += '<label>New rows are <select id="split-kind"><option value="sub">sub-steps (' + esc(sub ? st.step_no.split('.').slice(0, 2).join('.') : st.step_no) + '.1, ...)</option>' +
      (sub ? '' : '<option value="step">steps (the next steps move up)</option>') + '</select></label> ';
    h += '<button id="btn-split-now">Split now</button> <button id="btn-split-cancel">Cancel</button>' +
      '<div class="refusal" id="split-refusal"></div><div class="note">A sub-step is part of the step above and is not counted. Example: Set laser machine is a step; power 500 W is a sub-step.</div></div>';
    return h;
  }

  return { sectionView, stepCard, splitForm, vnLabel };
})();
