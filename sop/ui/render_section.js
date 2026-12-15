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
  /* build 76 (spec/example_folded_76.md part 2, check doc row 10): a clubbed row's Gujarati line breaks per part, as the English does */
  function gu(text, key, attr) {
    const a = attr || '';
    if (!text) { return noGu(a); }
    if (!ENGINE_TEXT.guDraft(text)) { return '<div class="gu"' + a + '>' + lines(text) + '</div>'; }
    return '<div class="gu draft"' + a + '>' + lines(text) + (key ? ' <button class="btn-gu-check" data-key="' + esc(key) + '" title="Read it, fix it if needed, then click: (draft) comes off">Gujarati checked</button>' : '') + '</div>';
  }
  function vnLabel(vn) {
    return 'No. ' + esc(vn.no) + ' (' + (vn.state === 'open' ? 'open' : 'given') + ')';
  }

  /* build 74 (spec/example_say_once_74.md part 2.2): an empty Est min, Skilled or Helper says "needed" in red */
  const filled = v => !(v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length));
  const needed = v => (filled(v) ? esc(v) : '<span class="needed">needed</span>');
  const joined = v => (Array.isArray(v) ? v.join(', ') : String(v));
  /* build 76 (spec/example_folded_76.md part 1): the section's details, five rows (Needs, Ends with, Est min, Skilled, Helper) and the
     other filled rows behind "+ n more"; one renderer for the Steps view and the Flow tab's right column (check doc rows 2, 3 and 15) */
  function flowNeeds(s) {
    const needs = [];
    if (filled(s.needs_sections)) { needs.push('Needs sections ' + esc(joined(s.needs_sections))); }
    if (filled(s.needs_sops)) { needs.push('Needs SOPs ' + esc(joined(s.needs_sops))); }
    if (s.needs_setup === true || s.needs_setup === false) { needs.push('Set-up this shift ' + (s.needs_setup ? 'Y' : 'N')); }
    if (filled(s.wait_after)) { needs.push('Wait after ' + esc(s.wait_after) + (filled(s.wait_min) ? ', ' + esc(s.wait_min) + ' min' : '')); }
    if (filled(s.any_time_steps)) { needs.push('Any time steps ' + esc(joined(s.any_time_steps))); }
    return needs.join(' · ');
  }
  function secRows(s) {
    const five = [], more = [], fn = flowNeeds(s);
    if (filled(s.needs_note)) { five.push(['Needs', lines(s.needs_note)]); if (fn) { more.push(['Needs (set on the Flow tab)', fn]); } }
    else if (fn) { five.push(['Needs', fn]); }
    if (filled(s.ends_with)) { five.push(['Ends with', lines(s.ends_with)]); }
    five.push(['Est min', needed(s.est_min)], ['Skilled', needed(s.skilled)], ['Helper', needed(s.helper)]);
    for (const [label, v] of [['Restart', s.restart_step], ['Max wait', s.max_wait], ['Manpower', s.manpower]]) { if (filled(v)) { more.push([label, lines(v)]); } }
    if (filled(s.source_ref)) { more.push(['Chart ref', esc(s.source_ref)]); }
    return { five: five, more: more };
  }
  /* secDetails(s, more): the five rows, the others hidden until "+ n more" (more = shown) */
  function secDetails(s, more) {
    const r = secRows(s);
    const tr = (x, cls) => '<tr data-sec-row="' + esc(x[0]) + '"' + (cls ? ' class="' + cls + '"' + (more ? '' : ' hidden') : '') + '><th>' + esc(x[0]) + '</th><td>' + x[1] + '</td></tr>';
    return '<table class="kv sec-kv">' + r.five.map(x => tr(x)).join('') + r.more.map(x => tr(x, 'sec-more')).join('') + '</table>' +
      (r.more.length ? '<p><button class="plus btn-sec-more" id="btn-sec-more" data-n="' + r.more.length + '">' + (more ? '− ' : '+ ') + r.more.length + ' more</button></p>' : '');
  }
  /* addWrap(id, items): "Add ▾" and its list under it, shut (rule 7: one label per action); items = HTML buttons */
  function addWrap(id, items) {
    return '<span class="add-wrap"><button class="btn-add-menu"' + (id ? ' id="' + id + '"' : '') + ' aria-haspopup="true">Add ▾</button><span class="add-menu"' + (id ? ' id="' + id.replace(/^btn-/, '').replace(/-menu$/, '') + '-menu"' : '') + ' hidden>' + items + '</span></span>';
  }
  /* sectionCard(s, locked, o): o = { open, more } (the person's choice while the page is open). Level 1: the title line as one button,
     the Gujarati name, the door to its values needed, the section's button row (an open copy); the details under the title on a click */
  function sectionCard(s, locked, o) {
    const op = !!(o && o.open);
    let h = '<div class="card" id="sec-card"><h2><button class="sec-name" id="sec-name" aria-expanded="' + (op ? 'true' : 'false') + '" title="Section details">Section ' + esc(s.section) + ' ' + esc(s.name) + ' ' + (op ? '▾' : '▸') + '</button>' +
      ' <span class="muted">' + esc(s.steps_count) + ' steps' + (s.first_step ? ', ' + esc(s.first_step) + ' to ' + esc(s.last_step) : '') + (s.sub_steps ? ' (' + esc(s.sub_steps) + ' sub-step' + (s.sub_steps > 1 ? 's' : '') + ' not counted)' : '') + '</span></h2>';
    h += s.name_gu ? '<div class="gu">' + esc(s.name_gu) + '</div>' : noGu('', 'No Gujarati section name: the floor copy shows English only');
    h += '<div class="sec-box" id="sec-box" data-section="' + esc(s.section) + '"' + (op ? '' : ' hidden') + '>' + secDetails(s, !!(o && o.more)) + '</div>';
    if (s.vn_open) { h += '<p><a href="#" class="vn-door" data-section="' + esc(s.section) + '">' + esc(s.vn_open) + (s.vn_open === 1 ? ' value needed' : ' values needed') + ' ▸</a></p>'; }
    if (!locked) {
      h += '<div class="row-btns sec-btns club-bar">' + addWrap(null, '<button class="btn-add" data-section="' + esc(s.section) + '" data-after="" data-kind="step">Step at the start of section ' + esc(s.section) + '</button>') +
        ' <button id="btn-club" title="Tick 2 or 3 steps that follow each other (up to 6 checks), then click: they become one row. ▲ ▼ move a step inside the section. Each change asks its reason.">Club</button> ' +
        '<label title="Up to 6 screen settings in one row"><input type="checkbox" id="club-screen"> screen settings (up to 6 parts)</label>' +
        /* build 76b (spec/example_forms_76b.md part 7): the section's draft Gujarati lines checked in one click, after Divyal reads them */
        (o && o.gu ? ' <button class="btn-gu-section" data-section="' + esc(s.section) + '" title="Read every Gujarati line of the section first, fix any, then click: (draft) comes off each">' +
          'Gujarati checked: section ' + esc(s.section) + ' (' + o.gu + (o.gu === 1 ? ' line' : ' lines') + ')</button>' : '') +
        /* 84h (FROM_UI_CHAT_15DEC 3 d): the steps of the section made from a floor recording, read in one click */
        (o && o.floor ? ' <button class="btn-floor-section" data-section="' + esc(s.section) + '" title="Read each step from the floor first (its photo, the floor words, the step line), fix any, then click: the draft tag comes off each">' +
          'Read: section ' + esc(s.section) + ' (' + o.floor + (o.floor === 1 ? ' step' : ' steps') + ' from the floor)</button>' : '') +
        '<div class="refusal" id="club-refusal"></div></div>';
    }
    return h + '</div>';
  }
  /* the marks of a row: the step's icons but the plain action one, the hold label, and ⚠ for a Warning */
  function marks(st) {
    const ic = (st.icons || []).filter(i => i !== 'action');
    return (ic.length ? RENDER_ICONS.icons(ic) : '') + (st.step_type === 'Hold' && st.hold && st.hold !== 'N' ? ' <span class="hold" title="' + esc(holdWords(st.hold)) + '">' + esc(st.hold) + '</span>' : '') +
      (st.warning ? ' <span class="warn-mark" title="' + esc('Warning: ' + st.warning) + '">⚠</span>' : '');
  }
  const DOT_WORD = { red: 'Stops the release', amber: 'A value to check (never stops the release)', green: 'Nothing open' };
  function dotTitle(st) { return st.dot === 'green' ? DOT_WORD.green : DOT_WORD[st.dot] + ': ' + (st.dot_why || []).join(' · '); }

  /* sectionView(v, vnById, openKey): v = ENGINE.sectionView(...); vnById = Values Needed rows by vn_id (for the labels); openKey = the
     step whose card is open under its row (build 74, spec/example_say_once_74.md parts 2.2 to 2.4), else none */
  /* o (build 76) = { secOpen, secMore, cardMore }: what the person opened while the page is open */
  function sectionView(v, vnById, openKey, o) {
    const s = v.section, f = o || {};
    /* the lock line: a Released or Superseded revision (engine), or build 50 the good version or someone else's copy (APP.showSection) */
    const locked = !!v.sop.lock_text;
    const guDrafts = v.steps.filter(st => ENGINE_TEXT.guDraft(st.action_gu)).length + (ENGINE_TEXT.guDraft(s.name_gu) ? 1 : 0);
    const unread = v.steps.filter(st => { const x = ENGINE_TEXT.floorRemark(st.remark); return x.floor && !x.read; }).length;   /* 84h */
    let h = sectionCard(s, locked, { open: f.secOpen, more: f.secMore, gu: guDrafts, floor: unread });
    /* build 85 (CHECKS_BY_UI_CHAT_15DEC item 16): no column that stays empty: the tick and the move columns only where a person can edit,
       Target only in a section with a target */
    const tgt = st => (st.limit_status && st.limit_status !== 'Not applicable' ? esc(st.target) : '');
    const hasTarget = v.steps.some(st => tgt(st) !== '');
    const cols = 4 + (locked ? 0 : 2) + (hasTarget ? 1 : 0);
    h += '<table class="grid steps"><tr>' + (locked ? '' : '<th></th>') + '<th></th><th>Step</th><th>Action</th><th></th>' + (hasTarget ? '<th>Target</th>' : '') + (locked ? '' : '<th></th>') + '</tr>';
    for (const st of v.steps) {
      const open = openKey === st.key, k = esc(st.key);
      const target = tgt(st);
      h += '<tr class="step-row' + (open ? ' open' : '') + '" data-key="' + k + '">' + (locked ? '' : '<td class="c-tick"><input type="checkbox" class="club-tick" data-key="' + k + '"></td>') +
        '<td class="c-dot"><span class="dot ' + esc(st.dot || 'green') + '" title="' + esc(dotTitle(st)) + '"></span></td>' +
        '<td class="c-step">' + esc(st.step_no) + '</td><td class="c-action">' + floorRow(st) + lines(st.action) + floorTag(st) + gu(st.action_gu) + '</td>' +
        '<td class="c-marks">' + marks(st) + '</td>' + (hasTarget ? '<td class="c-target">' + target + '</td>' : '') + (locked ? '' : '<td class="move">' +
        '<button class="btn-move" data-key="' + k + '" data-dir="up" title="Move up">▲</button><button class="btn-move" data-key="' + k + '" data-dir="down" title="Move down">▼</button></td>') + '</tr>';
      if (open) { h += '<tr class="card-row" data-key="' + k + '"><td colspan="' + cols + '">' + stepCard(st, vnById, locked, { more: f.cardMore, ask: f.ask, live: f.live }) + '</td></tr>'; }
    }
    return h + '</table>' + (locked ? '' : writeBox(s));
  }

  /* 84h (FROM_UI_CHAT_15DEC 3 d): a step made from a floor recording shows its photo small at the start of its row, and "draft" until a
     person reads it (Read on the card, or Read: section on the section's row) */
  const FLOOR_DRAFT = 'From the floor: the step texts are drafts made from the floor words. Open the step, read it against the photo, fix it, then Read.';
  function floorRow(st) {
    if (!ENGINE_TEXT.floorRemark(st.remark).floor || !(st.images || []).length) { return ''; }
    return '<span class="thumbs row-thumb" data-key="' + esc(st.key) + '"><button class="thumb" data-i="0" title="' + esc(st.images[0].name) + '"><span class="thumb-img"><span class="thumb-wait">…</span></span></button></span>';
  }
  function floorTag(st) {
    const x = ENGINE_TEXT.floorRemark(st.remark);
    return x.floor && !x.read ? ' <span class="tag floor-draft" title="' + esc(FLOOR_DRAFT) + '">draft</span>' : '';
  }
  /* the card's line above the Action: his words as typed, and Read (an open revision) or who read it */
  function floorLine(st, locked) {
    const x = ENGINE_TEXT.floorRemark(st.remark);
    if (!x.floor) { return ''; }
    return '<div class="floor-line" data-row="From the floor"><span class="floor-lbl">From the floor</span> ' + (x.words ? '<span class="floor-words">' + esc(x.words) + '</span>' : '<span class="muted">(photo only)</span>') +
      (x.read ? ' <span class="muted floor-read">read by ' + esc(x.by) + ' ' + esc(x.date) + '</span>'
        : ' <span class="tag floor-draft" title="' + esc(FLOOR_DRAFT) + '">draft</span>' + (locked ? '' : ' <button class="btn-floor-read" data-key="' + esc(st.key) + '" title="Read the step against its photo and the floor words, fix it if needed, then click: the draft tag comes off">Read</button>')) + '</div>';
  }

  /* build 78d Write fast (spec/example_write_78d.md part 4; 78d2: the "i." line in the note): the box at the end of the section, wired by ui/app_write.js. The note shows
     while a box has the cursor (76b D6); the example is the grey text inside the empty box */
  function writeBox(s) {
    return '<div class="write-box" id="write-box" data-section="' + esc(s.section) + '"><label for="write-lines">New step at the end of section ' + esc(s.section) + '</label>' +
      '<div class="write-row"><textarea id="write-lines" rows="1" placeholder="Example: Wipe the tank top with a cloth"></textarea>' +
      '<input id="write-gu" class="gu-in" placeholder="Gujarati line. Example: ટાંકીનો ઉપરનો ભાગ સાફ કરો"></div>' +
      '<div class="note write-note">One line is one step: Enter adds it, the box stays for the next. Tab moves to the Gujarati line. Start a line with - for a sub-step of the step above, with i. for a clubbed row (Enter writes ii. for the next part; Enter on an empty part ends the row). Paste many lines to add them all at once. ↑ goes back to the steps.</div>' +
      '<div class="refusal" id="write-refusal"></div><div id="write-preview"></div></div>';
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
  /* photoTools(st): the photo names of Photo ref with ✕ (the file stays), Add OK photo, Add BAD photo (build 34, example_new_sop.md part 12) */
  function photoTools(st) {
    const refs = Array.isArray(st.photo_ref) ? st.photo_ref : [];
    /* build 43 (example_pictures.md part 5): the Pictures the step names, with ✕, and Add a picture */
    const pics = (st.images || []).filter(m => m.kind === 'picture').map(m => m.name);
    return '<div class="photo-tools" data-key="' + esc(st.key) + '">' + refs.map(n => '<span class="pref">' + esc(n) + ' <button class="btn-photo-del" data-key="' + esc(st.key) + '" data-file="' + esc(n) +
      '" title="Take this photo off the step; the file stays">✕</button></span>').join('') +
      pics.map(n => '<span class="pref">' + esc(n) + ' <button class="btn-pic-del" data-key="' + esc(st.key) + '" data-pic="' + esc(n) +
      '" title="Take this picture off the step; it stays in the SOP (Pictures tab)">✕</button></span>').join('') +
      '<button class="btn-photo-add" data-key="' + esc(st.key) + '" data-kind="OK">Add OK photo</button> <button class="btn-photo-add" data-key="' + esc(st.key) + '" data-kind="BAD">Add BAD photo</button>' +
      ' <button class="btn-pic-add" data-key="' + esc(st.key) + '">Add picture</button>' +
      '<div class="photo-slot"></div></div>';
  }
  /* stepBtns(st): the step's one button row on the Steps view (build 76, rule 7): Edit · Add ▾ · Split (a clubbed row) · a gap · Delete
     step; ▲ ▼ stay at the row's right end */
  function stepBtns(st) {
    const k = esc(st.key), no = esc(st.step_no), sub = String(st.step_no).split('.').length > 2;
    return '<div class="row-btns step-btns"><button class="btn-edit" data-key="' + k + '">Edit</button> ' +
      addWrap(null, '<button class="btn-add" data-section="' + esc(st.section) + '" data-after="' + k + '" data-kind="step">Step after ' + no + '</button>' +
        '<button class="btn-add" data-section="' + esc(st.section) + '" data-after="' + k + '" data-kind="sub">Sub-step under ' + no + '</button>') +
      (st.parts_count > 1 ? ' <button class="btn-split" data-key="' + k + '">Split into ' + esc(st.parts_count) + ' rows</button>' : '') +
      '<span class="btn-gap"></span><button class="btn-del danger" data-key="' + k + '">' + (sub ? 'Delete sub-step' : 'Delete step') + '</button></div>';
  }
  /* the rows of level 2 (plan v3 section 3: with the title and the Gujarati line, the card's six rows); the rest wait behind "+ n more" */
  const LEVEL2 = ['Warning', 'Check', 'Gujarati check', 'Target', 'If fail', 'Photos and pictures'];
  /* "None" in Tool or Material says nothing: an empty field (check doc row 5) */
  const none = v => /^none\.?$/i.test(String(v === null || v === undefined ? '' : v).trim());
  /* stepCard(st, vnById, locked, o): the read-only card of one step; its title line, Gujarati line and rows carry data-row: a right-click
     there edits only that row (example_flow.md part 20, build 35). Build 74 (spec/example_say_once_74.md part 2.4): only the rows that
     hold something; in an open copy the empty ones wait behind "+ n empty fields", so a right-click or a double-click still fills them.
     Build 76 (spec/example_folded_76.md part 2): o = { more, flow }: the level 2 rows first, the rest behind "+ n more" (more = shown);
     Key and Seq last there; the title line has no Key, no Seq and no button; the button row on top (not on the Flow tab: its row is
     above the card) */
  function stepCard(st, vnById, locked, o) {
    const f = o || {};
    const vns = st.vn_ids.map(id => (vnById && vnById[id] ? vnLabel(vnById[id]) : esc(id)));
    const has = v => !(v === null || v === undefined || v === '');
    const rep = has(st.repeat_count) && Number(st.repeat_count) !== 1;
    const parts = [rep ? 'Repeat count ' + esc(st.repeat_count) : null, has(st.est_min) ? 'Est min ' + esc(st.est_min) : null].filter(x => x);
    const tools = (locked || st.link_mode === 'Standard' ? '' : photoTools(st));
    const tool = has(st.tool) && !none(st.tool);
    /* [label, html or null when empty]; Warning first, then Check with its Target and If fail, Why after Remark (Samrat 2026-11-12, part 19.2) */
    /* 84b (contract 1.15): the hazard icons and the Gujarati and Hindi warning in the Warning row; the Hindi Check in the Check row */
    const hz = [].concat(st.hazards || []).filter(Boolean);
    const rows = [
      /* 84c: the Hindi line as a row of its own (right-click edits it); a draft has Hindi checked on an open revision */
      ['Hindi line', has(st.action_hi) ? '<span class="hi' + (ENGINE_TEXT.guDraft(st.action_hi) ? ' draft' : '') + '" lang="hi">' + lines(st.action_hi) + '</span>' +
        (!locked && [st.action_hi, st.check_hi, st.if_fail_hi, st.warning_hi, st.tool_hi].some(x => has(x) && ENGINE_TEXT.guDraft(x)) ? ' <button class="btn-hi-check" data-key="' + esc(st.key) + '" title="Read the Hindi texts, fix them if needed, then click: (draft) comes off">Hindi checked</button>' : '') : null],
      ['Warning', has(st.warning) ? '⚠ ' + (hz.length ? '[' + esc(hz.join(', ')) + '] ' : '') + lines(st.warning) + (has(st.warning_gu) ? '<br><span class="gu" lang="gu">' + lines(st.warning_gu) + '</span>' : '') +
        (has(st.warning_hi) ? '<br><span class="hi" lang="hi">' + lines(st.warning_hi) + '</span>' : '') : null],
      ['Check', has(st.check) ? lines(st.check) + (has(st.check_hi) ? '<br><span class="hi" lang="hi">' + lines(st.check_hi) + '</span>' : '') : null],
      ['Gujarati check', has(st.check_gu) ? '<span class="gu" lang="gu">' + lines(st.check_gu) + '</span>' : null],   /* build 80c2 (contract 1.12): under the Check */
      ['Target', st.limit_status && st.limit_status !== 'Not applicable' ? '<b>' + esc(st.target) + '</b>' : null],
      ['If fail', has(st.if_fail) ? lines(st.if_fail) + (has(st.if_fail_gu) ? '<br><span class="gu" lang="gu">' + lines(st.if_fail_gu) + '</span>' : '') +
        (has(st.if_fail_hi) ? '<br><span class="hi" lang="hi">' + lines(st.if_fail_hi) + '</span>' : '') : null],   /* 84b (1.15): in Gujarati and Hindi under it */
      ['Photos and pictures', (st.images || []).length || tools ? RENDER_POP.thumbs(st.key, st.images || []) + tools : null],
      ['Type', esc(st.step_type) + ' · Class ' + esc(st.class) + ' · Signed by ' + esc(st.signed_by)],
      ['Tool', tool || st.gauge_id ? (tool ? lines(st.tool) : '') + (st.gauge_id ? (tool ? ' · ' : '') + 'Gauge ' + esc(st.gauge_id) : '') : null],
      ['Material', has(st.material) && !none(st.material) ? lines(st.material) : null], ['Skip if', has(st.skip_if) ? lines(st.skip_if) : null],
      ['Repeat and time', parts.length ? parts.join(' · ') : null],
      ['Photo required', st.photo_required === true ? esc(photoWords(true)) : null],
      ['Remark', has(st.remark) ? lines(st.remark) : null], ['Why', has(st.why) ? lines(st.why) : null],
      ['Values Needed on this step', vns.length ? vns.join(', ') : null],
      ['Defects found at this step', st.defect_codes.length ? esc(st.defect_codes.join(', ')) : null]]
      .concat(st.link_text ? [['Process SOP', RENDER_PROC.cardRow(st)]] : []).concat([['Key · Seq', esc(st.key) + ' · ' + esc(st.seq)]]);
    /* the rows in their own order; an empty one, in an open copy, waits hidden in its place (Values Needed, Defects and Key · Seq are not
       typed on the card: none when empty) */
    /* build 77 (guess 38): on a main SOP that takes requests (f.ask) the rows that take one wait behind "+ n empty fields" too */
    const canFill = r => (!locked && ['Values Needed on this step', 'Defects found at this step', 'Key · Seq'].indexOf(r[0]) < 0) ||
      (locked && !!f.ask && ENGINE_REQUESTS.askFields('step', r[0]).length > 0) ||
      (locked && !!f.live && ENGINE_LIVE.liveFields('step', r[0], st).length > 0);   /* build 77b: the limits of a Hold step on the floor */
    const empty = rows.filter(r => r[1] === null && canFill(r));
    const isMore = r => LEVEL2.indexOf(r[0]) < 0;
    const moreN = rows.filter(r => isMore(r) && r[1] !== null).length;
    const tr = (r, cls, hide) => '<tr data-row="' + esc(r[0]) + '"' + (cls ? ' class="' + cls + '"' : '') + (hide ? ' hidden' : '') + '><th>' + esc(r[0]) + '</th><td>' + (r[1] === null ? '' : r[1]) + '</td></tr>';
    const kv = '<table class="kv">' + rows.map(r => (r[1] !== null ? tr(r, isMore(r) ? 'kv-more' : '', isMore(r) && !f.more)
      : (canFill(r) ? tr(r, 'kv-empty' + (isMore(r) ? ' kv-more' : ''), true) : ''))).join('') + '</table>' +
      '<p class="card-plus">' + (moreN ? '<button class="plus btn-card-more" data-n="' + moreN + '">' + (f.more ? '− ' : '+ ') + moreN + ' more</button> ' : '') +
      (empty.length ? '<button class="plus btn-empty-rows" data-n="' + empty.length + '">+ ' + empty.length + (empty.length === 1 ? ' empty field' : ' empty fields') + '</button>' : '') + '</p>';
    const hold = st.hold !== 'N' && has(st.hold) ? ' <span class="hold" title="' + esc(holdWords(st.hold)) + '">HOLD ' + esc(st.hold) + '</span>' : '';
    return '<div class="card step-card" id="step-' + esc(st.key) + '" data-key="' + esc(st.key) + '">' + (locked || f.flow ? '' : stepBtns(st)) + floorLine(st, locked || !!f.flow) +
      '<h3 data-row="Action">' + (st.icons ? RENDER_ICONS.icons(st.icons) + ' ' : '') + esc(st.step_no) + ' ' + lines(st.action) + hold +
      (st.link_text ? ' <span class="link-chip' + (st.link_mode === 'Standard' ? ' std' : '') + '">' + esc(st.link_text) + '</span>' : '') +
      '</h3><div class="split-slot" id="split-' + esc(st.key) + '"></div><div class="del-slot" id="del-' + esc(st.key) + '"></div>' +
      gu(st.action_gu, locked || st.link_mode === 'Standard' ? null : st.key, ' data-row="Gujarati line"') + kv + '</div>';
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
    h += '<button id="btn-split-now">Split</button> <button id="btn-split-cancel">Cancel</button>' +
      '<div class="refusal" id="split-refusal"></div><div class="note">A sub-step is part of the step above and is not counted. Example: Set laser machine is a step; power 500 W is a sub-step.</div></div>';
    return h;
  }

  return { sectionView, stepCard, splitForm, vnLabel, secDetails, addWrap, holdWords };
})();
