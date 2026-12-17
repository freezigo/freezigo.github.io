/* SOP Builder screen builders for the SOP page tabs: Values Needed,
   Safety and PPE, Materials and tools, Glossary, Gauges, Pictures,
   Worked examples and reference tables, Release check, Routing,
   Revisions, History. HTML from data only. Classic script (global
   RENDER_TABS). */
const RENDER_TABS = (function () {
  const R = RENDER;
  const esc = R.esc, show = R.show, lines = R.lines, grid = R.grid, yn = R.yn;

  /* build 74 (spec/example_say_once_74.md part 3) */
  const txt = v => (v === null || v === undefined ? '' : esc(v).replace(/\n/g, '<br>'));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* shortDate('2026-10-27') → '27 Oct' */
  function shortDate(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    return m ? Number(m[3]) + ' ' + MON[Number(m[2]) - 1] : txt(d);
  }
  /* a run of 10 or more step numbers in a text ("Steps: 3.2, 3.7, …") folds into "70 steps ▸"; the click shows them in place */
  const STEP_RUN = /\d+(?:\.\d+)+(?:\s*,\s*\d+(?:\.\d+)+){9,}/;
  function folded(text) {
    const t = String(text === null || text === undefined ? '' : text), m = STEP_RUN.exec(t);
    if (!m) { return txt(t); }
    const n = m[0].split(',').length;
    return txt(t.slice(0, m.index)) + '<button class="plus steps-more" data-n="' + n + '">' + n + ' steps ▸</button><span class="steps-list" hidden>' + esc(m[0]) + '</span>' + txt(t.slice(m.index + m[0].length));
  }
  /* the Step cell: the text as written; one linked step: a link to its card; several: "▸" opens their numbers as links. Keys never show */
  function stepCell(v, stepNos) {
    const keys = v.links && v.links.scope === 'Step' ? v.links.keys : [];
    const link = k => '<a href="#" class="step-link" data-key="' + esc(k) + '">' + esc(stepNos[k] || k) + '</a>';
    if (keys.length === 1) { return '<a href="#" class="step-link" data-key="' + esc(keys[0]) + '">' + txt(v.step_text) + '</a>'; }
    if (keys.length > 1) {
      return txt(v.step_text) + ' <button class="plus steps-more" data-n="' + keys.length + '">' + keys.length + ' steps ▸</button><span class="steps-list" hidden>' + keys.map(link).join(' · ') + '</span>';
    }
    return txt(v.step_text);
  }
  /* vnTab(view, filter, me, stepNos): filter = { state, section, mine }; me = the name at the top; stepNos = { key: step number } */
  function vnTab(view, filter, me, stepNos) {
    const f = filter || {}, nos = stepNos || {};
    let h = '<h2>Values Needed</h2>';
    /* build 39: a copy shows the Values Needed of its good version for reading; they are given there */
    const own = (view.vn.own || []);
    if (view.copy) {
      h += '<p class="copy-line">Values Needed belong to the main SOP (' + esc(view.copy.of) + '): give them there. They show here for reading.' +
        /* build 64: the rows of the copy's draft file stay with the copy; build 78 (spec/example_batch_78.md part 2.5): they go with the copy's Send */
        (own.length ? ' ' + (own.length === 1 ? 'One row came' : own.length + ' rows came') + ' with this copy\'s draft file (marked "this copy\'s"): ' + (own.length === 1 ? 'it goes' : 'they go') +
          ' to ' + esc(view.copy.of) + ' with the copy\'s Send, and with Delete this copy ' + (own.length === 1 ? 'it goes' : 'they go') + ' too.' : '') + '</p>';
    }
    /* build 85 (CHECKS_BY_UI_CHAT_15DEC item 2): no value blocks a release: no "blocks release" filter and no tag */
    const st = f.state === 'all' || f.state === 'given' ? f.state : 'open';
    h += '<p class="vn-filters"><label>Show <select id="vn-state"><option value="all"' + (st === 'all' ? ' selected' : '') + '>all</option>' +
      '<option value="open"' + (st === 'open' ? ' selected' : '') + '>open</option>' +
      '<option value="given"' + (st === 'given' ? ' selected' : '') + '>given</option></select></label> ' +
      '<label>Section <input id="vn-section" size="4" placeholder="all" value="' + esc(f.section || '') + '"></label> ' +
      '<label title="The rows whose Owner is ' + esc(me || 'the name at the top') + '"><input type="checkbox" id="vn-mine"' + (f.mine ? ' checked' : '') + '> Only mine</label></p>';
    const rows = view.vn.rows.filter(function (v) {
      if (st === 'given' && v.state !== 'given') { return false; }
      if (st === 'open' && v.state !== 'open') { return false; }
      if (f.section && v.links.sections.indexOf(Number(f.section)) < 0) { return false; }
      if (f.mine && String(v.owner || '').toLowerCase() !== String(me || '').toLowerCase()) { return false; }
      return true;
    });
    const withGiven = st === 'all' || st === 'given';
    const heads = ['No.', 'Step', 'Value needed', 'Unit', 'Owner'].concat(withGiven ? ['Value', 'Given'] : []);
    h += '<table class="grid vn-grid"><tr>' + heads.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr>';
    if (!rows.length) { h += '<tr><td colspan="' + heads.length + '" class="empty">(no rows)</td></tr>'; }
    for (const v of rows) {
      const cls = v.state === 'given' ? 'given' : 'amber';
      const can = !view.copy;
      h += '<tr class="vn-row ' + cls + (can ? ' can-give' : '') + '" data-vn="' + esc(v.vn_id) + '"' + (can ? ' tabindex="0" title="' + (v.state === 'open' ? 'Click to give the value' : 'Click to change the value') + '"' : '') + '>' +
        '<td>' + esc(v.no) + '</td><td>' + stepCell(v, nos) + '</td><td>' + folded(v.value_needed) +
        /* build 76c (spec/example_words_76c.md part 2, H3): an open row that asks an older row's ask; Merge is a person's decision, on the main SOP */
        (v.state === 'open' && view.vn_same && view.vn_same[v.vn_id] ? '<br><span class="same-as muted" data-same="' + esc(view.vn_same[v.vn_id]) + '">Same as ' + esc(view.vn_same[v.vn_id]) +
          (can ? ' · <button class="btn-vn-merge" data-keep="' + esc(view.vn_same[v.vn_id]) + '" data-drop="' + esc(v.vn_id) + '" title="Take ' + esc(v.vn_id) + ' out: ' + esc(view.vn_same[v.vn_id]) + ' asks the same">Merge</button><span class="refusal" data-for="form"></span>' : '') + '</span>' : '') + (view.copy && own.indexOf(v.vn_id) >= 0 ? ' <span class="tag">this copy\'s</span>' : '') + '</td>' +
        '<td>' + txt(v.unit) + '</td><td>' + txt(v.owner) + '</td>' +
        (withGiven ? '<td>' + (v.state === 'given' ? txt(v.value) : '') + '</td><td>' + (v.state === 'given' ? txt(v.sign) + (v.date_given ? ' · ' + shortDate(v.date_given) : '') : '') + '</td>' : '') + '</tr>';
    }
    return h + '</table>';
  }
  function vnLinksText(links) {
    return links.scope === 'Step' ? 'steps ' + esc(links.keys.join(', ')) : (links.scope === 'Section' ? 'sections ' + esc(links.sections.join(', ')) : 'the SOP');
  }
  /* giveForm(vn, today, editor): Value, then one sign line (build 70, spec/example_job1_70.md part 1: the name at the top and today, not
     typed), Save; Enter in Value saves, Esc cancels */
  function giveForm(vn, today, editor) {
    return '<div class="give-form"><b>No. ' + esc(vn.no) + '</b> ' + esc(vn.value_needed) + (vn.unit ? ' (' + esc(vn.unit) + ')' : '') +
      '<div class="f"><label for="g-value">Value</label><div class="v"><input id="g-value" size="50" value="' + esc(vn.value || '') + '">' +
      '<div class="note">The value as it will be written into the step. Example: 1282 from the inside floor.</div><div class="refusal" data-for="value"></div></div></div>' +
      '<div class="f"><label></label><div class="v"><span class="sg-line" id="g-sign-line">Signed: ' + esc(ENGINE_MENUS.signLine(editor, today)) + '</span>' +
      '<div class="note">Enter saves, Esc cancels.</div><div class="refusal" data-for="date_given"></div><div class="refusal" data-for="sign"></div></div></div>' +
      '<div class="f"><label></label><div class="v"><button id="btn-give-save">Save</button> <button id="btn-give-cancel">Cancel</button><div class="refusal" data-for="form"></div></div></div></div>';
  }
  /* givenNote(links, steps): after a value is given, where to change the step by hand */
  function givenNote(vnId, links, stepsByKey) {
    if (links.scope === 'Step') {
      return '<div class="given-note">Value of ' + esc(vnId) + ' saved. Now change the step by hand: ' +
        links.keys.map(k => '<a href="#" class="goto-step" data-key="' + esc(k) + '" data-section="' + esc(stepsByKey[k] ? stepsByKey[k].section : '') + '">' + esc(stepsByKey[k] ? stepsByKey[k].step_no : k) + ' (' + esc(k) + ')</a>').join(', ') + '.</div>';
    }
    return '<div class="given-note">Value of ' + esc(vnId) + ' saved. It links to ' + vnLinksText(links) + ': change the SOP by hand where it applies.</div>';
  }

  /* the lists can change in the Builder unless the revision is Released or Superseded (build 32, example_new_sop.md part 10); build 50:
     or the name at the top does not change this SOP (view.lock_text: the good version, someone else's copy; example_rights.md part 5) */
  const open = view => !!view.rev && !view.lock_text;
  /* build 71 (rule 6): the lock is said once, on the SOP line; the tabs no longer repeat it */
  const lockLine = () => '';
  /* 85b (CHECKS_BY_UI_CHAT_15DEC item 11): Status alone says if an item is there (Tag was Divyal's old word for it: kept in the data, shown on
     the Edit form); Who blank where the SOP gives none ("Not given in Rev 02"); Icon only when a row has one. The rows shown are copies: Edit
     reads the row by its No. */
  function safetyCols(rows) {
    const cols = [['No.', 'no'], ['Status', 'status'], ['Item', 'item'], ['Who', 'who'], ['Used at', 'used_at']];
    return (rows || []).some(r => r.icon !== null && r.icon !== undefined && String(r.icon).trim()) ? cols.concat([['Icon', 'icon']]) : cols;
  }
  function safetyRows(rows) { return (rows || []).map(r => (/^Not given\b/i.test(String(r.who || '')) ? Object.assign({}, r, { who: null }) : r)); }
  function safetyTab(view) {
    return '<h2>1 Safety and PPE <span class="muted">(read only on the floor)</span></h2>' + lockLine(view) +
      RENDER_LISTS.listGrid('safety_items', safetyCols(view.safety_items), safetyRows(view.safety_items), open(view));
  }
  /* 88b (FROM_UI_CHAT_18DEC 2 a and c): the item list's line: where it came from, how many, Copy now (the ERP's) and Load from a file */
  function itemsLine(view) {
    const e = view.erp, n = e && Array.isArray(e.items) ? e.items.length : 0;
    const when = e && e.copied_at ? ', copied ' + ENGINE_ONLINE.indiaDate(e.copied_at) : '';
    const said = n ? 'Item list: ' + n + ' items' + (e.from === 'file' ? ' from the file ' + (e.file || '') : ' from ERPNext' + when) + (e.bom ? ', ' + e.bom.length + ' BOM rows' : ', no BOM')
      : 'No item list: Copy now, or load the list from a file (a CSV with item_code, item_name, unit, active).';
    return '<p class="items-line" id="items-line"><span class="muted">' + esc(said) + '</span> ' +
      (document.body.classList.contains('online') ? '<button type="button" id="btn-items-copy">Copy now</button> ' : '') +
      '<button type="button" id="btn-items-file">Use a file</button> <span id="items-said" class="muted"></span></p>';
  }
  function materialsTab(view) {
    const rows = (view.materials || []).map(r => Object.assign({}, r, { item_code: r.item_code ? r.item_code + (ENGINE_STOCK.itemOf(view.erp && view.erp.items, r.item_code) && ENGINE_STOCK.itemOf(view.erp.items, r.item_code).active === false ? ' (switched off)' : '') : r.item_code }));
    return '<h2>2 Materials, tools and machines <span class="muted">(read only on the floor)</span></h2>' + lockLine(view) + '<h3>Materials (M-1)</h3>' + itemsLine(view) +
      RENDER_LISTS.listGrid('materials', [['Sr', 'sr'], ['Status', 'status'], ['Material', 'material'], ['Qty', 'qty'], ['Note', 'note'], ['Used at', 'used_at'], ['From the store', 'store_kind'], ['Given for', 'issue_section'], ['Item code', 'item_code']], rows, open(view)) +
      '<h3>Tools and machines (T-1)</h3>' + RENDER_LISTS.listGrid('tools', [['No.', 'no'], ['Type', 'type'], ['Name', 'name'], ['Used at', 'used_at']], view.tools, open(view));
  }
  /* glossaryGaps(view, gaps, open): build 78d3 (spec/example_gu_78d3.md part 4; F4): the words of this SOP the Glossary lacks, folded behind one
     plus line, each with Add to Glossary; nothing when there are none */
  function glossaryGaps(view, gaps, open) {
    if (!gaps || !gaps.length) { return ''; }
    const name = ENGINE_TEXT.sopName(view.sop.copy_of || view.sop.sop_id);
    const steps = g => g.steps.slice(0, 6).join(', ') + (g.steps.length > 6 ? ' and ' + (g.steps.length - 6) + ' more' : '');
    return '<p><button class="plus" id="btn-gl-gaps" type="button">' + esc(gaps.length) + (gaps.length === 1 ? ' word' : ' words') + ' of ' + esc(name) + ' not in the Glossary ' + (open ? '▾' : '▸') + '</button></p>' +
      '<div class="card gl-gaps" id="gl-gaps"' + (open ? '' : ' hidden') + '><p class="muted">Words of Action, Check and If fail that are not a Glossary term or a plain word. Add each term the floor must know; a plain word needs nothing.</p>' +
      '<table class="grid gaps"><tr><th>Word</th><th>Used</th><th>Steps</th><th></th></tr>' +
      gaps.map(g => '<tr class="gap-row" data-word="' + esc(g.word) + '"><td>' + esc(g.word) + '</td><td>' + esc(g.count) + (g.count === 1 ? ' time' : ' times') + '</td><td>' + esc(steps(g)) + '</td><td>' +
        (view.rev ? '<button class="btn-gl-add" type="button" data-word="' + esc(g.word) + '">Add to Glossary</button>' : '') + '</td></tr>').join('') + '</table></div>';
  }
  function glossaryTab(view, filter, gaps, gapsOpen) {
    const q = (filter || '').toLowerCase();
    const rows = view.glossary.filter(g => !q || [g.term, g.meaning, g.gujarati, g.used_in].some(x => x && String(x).toLowerCase().indexOf(q) >= 0));
    /* shared by every SOP; the Builder's Glossary is the master (build 33): Add a row, Edit and Remove any time */
    return '<h2>Glossary <span class="muted">' + esc(view.glossary.length) + ' terms, shared by every SOP</span></h2>' +
      glossaryGaps(view, gaps, gapsOpen) +
      '<p><label>Find <input id="gl-find" value="' + esc(filter || '') + '"></label></p>' +
      RENDER_LISTS.listGrid('glossary', [['No.', 'no'], ['Term', 'term'], ['Meaning', 'meaning'], ['BOM name', 'bom_name'], ['Store label', 'store_label'], ['Gujarati', 'gujarati'], ['Hindi', 'hindi'], ['Used in', 'used_in']], rows, !!view.rev);
  }
  function gaugesTab(view) {
    return '<h2>Gauges <span class="muted">shared by every SOP; a change here shows in all of them</span></h2>' +
      RENDER_LISTS.listGrid('gauges', [['Gauge ID', 'gauge_id'], ['Name', 'name'], ['Measures', 'measures'], ['Range', 'range'], ['Calibration', 'calibration'], ['Cal due', 'cal_due']], view.gauges, !!view.rev);
  }
  /* build 79c2 (spec/example_defects_gu_79c2.md part 3): the Defects list, shared by every SOP; the codes and their English words come from
     the master's Defects sheet, the Gujarati name is typed here (Edit), and Gujarati checked takes "(draft)" off */
  function defectsTab(view) {
    const n = ENGINE_LISTS.defectGuCounts(view.defects);
    const line = n.codes + ' codes, shared by every SOP · ' + (n.drafts ? n.drafts + ' Gujarati ' + (n.drafts === 1 ? 'draft' : 'drafts') + ' to check' : 'no Gujarati draft to check') +
      (n.empty ? ' · ' + n.empty + ' with no Gujarati name' : '');
    return '<h2>Defects <span class="muted">' + esc(line) + '</span></h2>' +
      RENDER_LISTS.listGrid('defects', [['Code', 'code'], ['Name', 'name'], ['Gujarati', 'name_gu'], ['Hindi', 'name_hi'], ['Kind of section', 'section_type'], ['Found at', 'found_at'], ['Looks like', 'looks_like'], ['Photo', 'photo']],
        view.defects, !!view.rev);
  }
  /* picturesTab(view, urls): urls = { file: object URL } from the store, or {} when not in a folder */
  function picturesTab(view, urls) {
    let h = '<h2>Pictures</h2>';   /* build 85 (item 12): no PC folder words */
    if (!view.pictures.length) { return h + '<p class="empty">(no pictures)</p>'; }
    for (const p of view.pictures) {
      const u = urls && urls[p.file];
      h += '<div class="card"><b>' + esc(p.picture_id) + '</b> ' + esc(p.caption) + ' <span class="muted">' + ((p.on_steps || []).length ? 'on step' + (p.on_steps.length > 1 ? 's ' : ' ') + esc(p.on_steps.join(', ')) : 'on no step') + '</span>' +
        (u ? '<br><img class="picture" src="' + esc(u) + '" alt="' + esc(p.picture_id) + '">' : '<br><span class="empty">(image shown when the SOP App folder is open)</span>') + '</div>';
    }
    return h;
  }
  function examplesTab(view) {
    let h = '<h2>Worked examples</h2>' + lockLine(view) + RENDER_LISTS.listGrid('worked_examples', [['No.', 'we_id'], ['Step', 'step_text'], ['What to measure', 'what'], ['How', 'how'], ['Decide', 'decide'], ['Example', 'example']], view.worked_examples, open(view));
    h += '<h2>Reference tables</h2>';
    if (!view.ref_tables.length) { h += '<p class="empty">(none)</p>'; }
    for (const t of view.ref_tables) {
      h += '<h3>' + esc(t.table_id) + ' ' + esc(t.title) + '</h3><table class="grid"><tr>';
      for (const c of t.columns) { h += '<th>' + esc(c) + '</th>'; }
      h += '</tr>';
      for (const row of t.rows) { h += '<tr>' + row.map(c => '<td>' + lines(c) + '</td>').join('') + '</tr>'; }
      h += '</table>';
    }
    return h;
  }
  /* names(id, list, now): the sign list (build 36: names from the skill only); now = the name signed, picked when its first word matches */
  function names(id, list, now) {
    const w = String(now || '').trim().split(/\s+/)[0].toLowerCase();
    return '<select id="' + esc(id) + '"><option value="">choose</option>' + list.map(n => '<option' + (w && n.toLowerCase() === w ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>';
  }
  /* build 74b (spec/example_to_release_74b.md): the To release list. relList(view, o): one line per release item in fix order
     (ENGINE_RELEASE.releaseLines), the person who must act, each line a link to its item; o = { acceptOpen, kept, canAccept, signs,
     walks, locked }. A passing line stays, green and struck through; the Gujarati line is amber and never blocks */
  const REL_GO = { 3: 'vn-open', 5: 'safety', 7: 'floor', gu: 'gu', 'gu-draft': 'gu-draft' };   /* build 75: the drafts' line opens the first draft */
  function relLine(ln, o) {
    const go = REL_GO[ln.item];
    if (ln.state === 'green') {
      return '<li class="rel-line green" data-item="' + esc(ln.item) + '"><span class="rel-dot"></span><s>' + esc(ln.words) + '</s>' +
        (o.signs && o.signs[ln.item] ? o.signs[ln.item] : '') + (ln.item === 8 && o.walks ? o.walks : '') + '</li>';
    }
    const gu = ln.item === 'gu' || ln.item === 'gu-draft';
    const words = go ? '<a href="#" class="rel-go" data-go="' + go + '"' + (gu ? ' data-section="' + esc(ln.section) + '"' : '') + (ln.item === 'gu-draft' && ln.steps.length ? ' data-key="' + esc(ln.steps[0].key) + '"' : '') + '>' + esc(ln.words) + '</a>' : esc(ln.words);
    const steps = ln.steps.length && ln.item !== 'gu-draft' ? ' · ' + ln.steps.map(x => '<a href="#" class="step-link" data-key="' + esc(x.key) + '">' + esc(x.step_no) + '</a>').join(', ') : '';
    const count = ln.item === 'gu' ? ' · ' + esc(ln.count) + (ln.count === 1 ? ' step' : ' steps') : (ln.item === 'gu-draft' ? ' · ' + esc(ln.count) : '');
    /* build 76 (spec/example_folded_76.md part 5): the safety items wait behind ▸, one per line under the line */
    const folded = ln.item === 5 && ln.parts.length > 0;
    const pOpen = folded && !!(o.partsOpen && o.partsOpen[ln.item]);
    const parts = folded ? ' <button class="plus btn-rel-parts" data-item="' + esc(ln.item) + '" aria-expanded="' + (pOpen ? 'true' : 'false') + '" title="The items">' + (pOpen ? '▾' : '▸') + '</button>'
      : (ln.parts.length ? ' · <span class="rel-parts">' + ln.parts.map(esc).join('; ') + '</span>' : '');
    const plist = folded ? '<ul class="rel-parts-list"' + (pOpen ? '' : ' hidden') + '>' + ln.parts.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
    const who = ln.who.length ? ' · <span class="rel-who">' + esc(ln.who.join(' or ')) + '</span>' : '';
    const acc = ln.accepted ? ' <span class="tag acc">accepted for the floor trial</span>' : '';
    let box = '';
    if (o.acceptOpen && !gu && ln.state === 'red') {   /* build 85: an amber line (values, Gujarati) is never accepted */
      const k = (o.kept || {})[ln.item] || {};
      box = '<div class="acc-box"><label class="radio"><input type="checkbox" class="acc-tick" id="acc-tick-' + esc(ln.item) + '" data-no="' + esc(ln.item) + '"' + (k.on ? ' checked' : '') + '> Accept for the floor trial</label> ' +
        '<span class="muted">reason</span> <input class="acc-reason" id="acc-reason-' + esc(ln.item) + '" data-no="' + esc(ln.item) + '" size="44" value="' + esc(k.reason || '') + '"></div>';
    }
    return '<li class="rel-line ' + esc(ln.state) + '" data-item="' + esc(ln.item) + '"><span class="rel-dot"></span>' + words + steps + count + parts + who + acc + plist + box +
      (o.signs && o.signs[ln.item] ? o.signs[ln.item] : '') + (ln.item === 8 && o.walks ? o.walks : '') + '</li>';
  }
  /* build 85 (CHECKS_BY_UI_CHAT_15DEC item 9): the passed checks fold into one line "n passed" at the end, a door to them; the sign-offs
     (Checked by, Approved by) and the Floor trial stay in their place when green: they carry the sign and the walks */
  const SIGN_ITEMS = [1, 2, 8];
  function relList(lines, o) {
    const fold = ln => ln.state === 'green' && SIGN_ITEMS.indexOf(ln.item) < 0;
    const open = lines.filter(ln => !fold(ln)), passed = lines.filter(fold);
    return '<ul class="rel-list" id="rel-list">' + open.map(ln => relLine(ln, o)).join('') +
      (passed.length ? '<li class="rel-passed" id="rel-passed"><details><summary>' + passed.length + ' passed</summary><ul class="rel-list rel-passed-list">' +
        passed.map(ln => relLine(ln, o)).join('') + '</ul></details></li>' : '') + '</ul>';
  }
  /* relGrey(lines, kept): Release stays grey until every red line is ticked Accept with a reason (the release rule; the engine decides) */
  function relGrey(lines, kept) {
    return lines.some(ln => ln.state === 'red' && !(kept && kept[ln.item] && kept[ln.item].on && String(kept[ln.item].reason || '').trim()));
  }
  /* relWords(view): "+ details" of the tab, the rule in words */
  function relWords(view, open) {
    const items = view.release.check.items.map(it => '<li>' + esc(it.no) + ' ' + esc(it.name) + '</li>').join('');
    return '<p class="rel-more"><button class="plus" id="btn-rel-details" aria-expanded="' + (open ? 'true' : 'false') + '">' + (open ? '− details' : '+ details') + '</button></p>' +
      '<div class="rel-words"' + (open ? '' : ' hidden') + '><p>Release needs every red line green, or ticked Accept with a reason for a floor trial. An amber line (a value or a Gujarati line to check) never stops the release. The earlier Released revision becomes Superseded. ' +
      'A missing Gujarati line never stops the release: the floor copy shows the English line.</p><p class="muted">The release check of the skill:</p><ol class="rel-items">' + items + '</ol></div>';
  }
  /* signBox(view, role): the sign on the Checked by (role checked) or Approved by line: on the PC the name list, the date and the button;
     online the login's name and today with the button, or who signs (ENGINE_RELEASE.signState) */
  function signBox(view, role, words) {
    const rv = view.rev, sg = view.sign_state || null, today = view.today || '';
    const c = role === 'checked';
    const by = c ? rv.checked_by : rv.approved_by, date = c ? rv.checked_date : rv.approved_date;
    const btn = c ? 'btn-sign-checked' : 'btn-sign-approved', word = c ? 'Sign as checked' : 'Sign as approved';
    if (sg) {
      const s = c ? sg.checked : sg.approved;
      const now = date ? '<span class="muted sg-now">Now: ' + esc(by) + ', ' + esc(date) + '.</span> ' : '';
      return '<div class="rel-sign sign-box">' + now + (s.can ? '<span class="sg-who" id="' + (c ? 'sg-check-who' : 'sg-appr-who') + '">' + esc(ENGINE_MENUS.signLine(s.name, today)) + '</span> <button id="' + btn + '">' + word + '</button>' +
        '<div class="note sign-note"' + (words ? '' : ' hidden') + '>You sign with your login name and today\'s date.' + (c ? '' : ' A new check clears the approval.') + '</div>' :   /* build 76: behind "+ details" (rule 6) */
        '<span class="muted" id="' + (c ? 'sg-check-line' : 'sg-appr-line') + '">' + esc(s.line) + '</span>') + '<div class="refusal" data-for="' + role + '"></div></div>';
    }
    const list = c ? view.release.signers.checked : view.release.signers.approved;
    const nameId = c ? 'sg-check-name' : 'sg-appr-name', dateId = c ? 'sg-check-date' : 'sg-appr-date';
    const note = c ? esc(list.join(' or ')) + ', never the preparer' + (rv.prepared_by ? ' (' + esc(rv.prepared_by) + ')' : '') + '. Date YYYY-MM-DD. Example: ' + esc(list[0] || 'Raj') + ', ' + esc(today) + '.'
      : esc(list.join(' or ')) + ', after the check. A new check clears the approval. Example: ' + esc(list[0] || 'Samrat') + ', ' + esc(today) + '.';
    return '<div class="rel-sign sign-box">' + names(nameId, list, date ? by : '') + ' <input id="' + dateId + '" size="12" value="' + esc(date || today) + '"> <button id="' + btn + '">' + word + '</button>' +
      '<div class="note">' + note + '</div><div class="refusal" data-for="' + role + '"></div></div>';
  }
  /* walkBox(view, open): the walks so far under the Floor trial line, Add walk, and its form (H5) */
  function walkBox(view, open) {
    const walks = (view.validation_log || []).map(w => '<div class="walk-line">' + esc(shortDate(w.date) || w.date) + ' · ' + esc(w.walked_by) + (w.watched_by ? ', watched by ' + esc(w.watched_by) : '') + ' · ' +
      esc(w.questions_asked) + (Number(w.questions_asked) === 1 ? ' question' : ' questions') + (w.defects_found ? ' · ' + esc(w.defects_found) : '') + '</div>').join('');
    return '<div class="walk-box">' + walks + (open ? '' : '<button class="plus" id="btn-walk-open">Add walk</button>') +
      '<div class="walk-form"' + (open ? '' : ' hidden') + '><div class="f"><label>Add walk</label><div class="v">Date <input id="wk-date" size="12" value="' + esc(view.today || '') + '"> Newcomer <input id="wk-walked" size="14"> Watched by <input id="wk-watched" size="14" value="' + esc(view.editor || '') + '"> ' +
      'Questions asked <input id="wk-q" size="3" value="0"> Defects found <input id="wk-defects" size="24"> <button id="btn-walk">Add</button>' +
      '<div class="note">One row per walk: the newcomer runs the SOP, the watcher counts the questions. Two walks in a row with 0 questions pass. Example: 2026-11-20, Ramesh, Divyal, 0 questions.</div><div class="refusal" data-for="walk"></div></div></div></div></div>';
  }
  /* releaseTab(view, kept, o): kept = { [item no]: { on, reason } }, the Accept ticks and reasons typed so far on this page; they stay when
     the tab is drawn again (a sign, a walk, another tab and back; example_release.md part 8.3); o = { acceptOpen, walkOpen, words } */
  function releaseTab(view, kept, opt) {
    if (!view.release) { return '<h2>To release</h2><p class="empty">(no revision)</p>'; }
    if (view.release.copy) { return copyReleaseTab(view); }
    const o = opt || {}, keep = kept || {};
    const lines = view.release.lines || [];
    const rv = view.rev;
    const locked = rv.status === 'Released' || rv.status === 'Superseded';
    const head = t => '<div class="rel-head"><h2>To release <span class="muted">' + esc(view.sop.sop_id) + ' ' + esc(view.sop.current_rev) + '</span></h2>' + t + '</div>';
    if (locked) {
      return head('') + '<p class="ok" id="release-result"><b>Result: ' + esc(view.release.result) + '</b> · ' + esc(view.release.label) + '</p>' + relList(lines, { partsOpen: o.partsOpen }) +
        '<p class="ok">' + esc(rv.rev) + ' is ' + esc(rv.status) + '. ' + show(rv.release_note) + '</p>' + relWords(view, o.words);
    }
    /* build 59: online, only a login that releases accepts items for a floor trial and releases */
    const sg = view.sign_state || null;
    const canRelease = !(sg && !sg.release.can);
    const anyRed = lines.some(ln => ln.state === 'red');
    const acceptOpen = canRelease && anyRed && (o.acceptOpen || Object.keys(keep).some(k => keep[k] && (keep[k].on || String(keep[k].reason || '').trim())));
    const acts = canRelease ? (anyRed && !acceptOpen ? '<button id="btn-accept">Accept for a floor trial</button> ' : '') +
      '<button id="btn-release"' + (relGrey(lines, keep) ? ' class="grey"' : '') + '>Release ' + esc(rv.rev) + ' to the floor</button>'
      : '<span class="muted" id="release-line">' + esc(sg.release.line) + '</span>';
    let h = head('<span class="rel-acts">' + acts + '</span>') + '<div class="refusal" data-for="release"></div>';
    h += relList(lines, { acceptOpen: acceptOpen, kept: keep, signs: { 2: signBox(view, 'checked', o.words), 1: signBox(view, 'approved', o.words) }, walks: walkBox(view, o.walkOpen), partsOpen: o.partsOpen });
    if (acceptOpen) {
      h += '<div class="note acc-note">Accepted items need a reason each. Ticks and reasons stay while this page is open. Example: Divyal gives the datum next week; trial with the Rev 02 value.</div>';
    }
    return h + toCheck(view) + relWords(view, o.words);
  }
  /* 84b (FROM_UI_CHAT_11DEC 6.4 item 25, 6.8): the to check lines under the list; they never stop a release */
  function toCheck(view) {
    const L = (view.release && view.release.to_check) || [];
    if (!L.length) { return ''; }
    return '<details class="to-check" id="to-check"><summary>To check (does not stop the release): ' + L.length + '</summary><ul>' + L.map(x => '<li data-what="' + esc(x.what) + '">' + esc(x.text) + (x.items && x.items.length ? '<ul class="bom-items">' + x.items.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</ul></details>';
  }
  /* textsTab(list, lockText): the Texts to check tab (example_renumber.md part 7, build 40): each text in a box of its own, with what
     it names, Save and Done; list = ENGINE_CHART.textsToCheck(...); lockText = the lock line of a Released revision, else null */
  function namesLine(m, x) {
    const of = x.of || m.link_sop || null;
    if (of) { return esc(x.old) + ' of ' + esc(of) + (x.new === null ? ': not in this copy' : ': here ' + esc(x.new)); }
    if (x.new !== null) { return esc(x.old) + ': now ' + esc(x.new); }
    /* build 74 (spec/example_say_once_74.md part 7): the number it went into, not its Key */
    if (x.into) { return esc(x.old) + ': clubbed into ' + esc(x.into_now); }
    return esc(x.old) + ': deleted' + (x.reason ? ' (' + esc(x.reason) + ')' : '');
  }
  function textsTab(list, lockText) {
    let h = '<h2>Texts to check</h2>';
    if (!list.length) { return h + '<p class="ok" id="tc-none">No text names a step number that changed.</p>'; }
    /* build 74 (spec/example_say_once_74.md part 7): each changed number once, at the top */
    const changed = [];
    for (const m of list) { for (const x of m.mentions) { const l = namesLine(m, x); if (changed.indexOf(l) < 0) { changed.push(l); } } }
    h += '<p class="muted">These texts name a step number that changed since they were written:</p><ul class="tc-changed">' + changed.map(l => '<li>' + l + '</li>').join('') + '</ul>';
    /* build 71: the lock is said on the SOP line */
    {
      /* build 41 (example_renumber.md part 10): the options, and Apply all suggestions */
      const n = list.filter(m => m.suggested).length;
      h += (n ? '<p><button id="btn-tc-all">Use all (' + esc(n) + ')</button> <span class="muted">every option of every text, in one save; you see the list first</span></p>' : '') +
        '<p class="note">Click an option to put the new number in the box, then Save. Example: Use 3.3 for 3.6. Or change the text yourself. Done: the text is right (for example it names a value, not a step).</p>';
    }
    list.forEach(function (m, i) {
      h += '<div class="card tc-card" id="tc-' + i + '" data-i="' + i + '"><div class="tc-where"><b>' + esc(RENDER_FLOW.whereOf(m)) + '</b></div>';
      if (lockText) { h += '<div class="tc-ro">' + lines(m.full === undefined ? m.text : m.full) + '</div></div>'; return; }
      if (m.options && m.options.length) {
        h += '<p class="tc-opts">' + m.options.map((o, j) => '<button class="tc-opt" data-i="' + i + '" data-o="' + j + '">' + esc(o.label) + '</button>').join(' ') + '</p>';
      }
      h += '<textarea class="tc-text" id="tc-text-' + i + '" rows="' + Math.min(8, Math.max(2, Math.ceil(String(m.full || '').length / 90))) + '">' + esc(m.full === undefined ? m.text : m.full) + '</textarea>' +
        '<div class="refusal" data-for="text"></div><div class="refusal" data-for="form"></div>' +
        '<p class="tc-btns"><button class="tc-save" data-i="' + i + '">Save</button> <button class="tc-keep" data-i="' + i + '">Done</button></p></div>';
    });
    return h;
  }
  /* copyReleaseTab(view): the 8 items of a copy for reading only; no sign-offs, no floor trial, no release (example_copy.md part 6) */
  function copyReleaseTab(view) {
    return '<div class="rel-head"><h2>To release <span class="muted">' + esc(view.sop.sop_id) + ' ' + esc(view.sop.current_rev) + ' · for reading</span></h2></div>' +
      '<p class="copy-line" id="release-result"><b>' + esc(view.release.result) + '</b></p>' + relList(view.release.lines || [], {});
  }
  /* compareTab(cmp): cmp = ENGINE.compare(...), or ENGINE.compareCopy(...) for a copy (copy_name set); build 50 (example_rights.md part
     6.6): a copy is compared with the good version or with any other copy of the same SOP (cmp.choices) */
  function compareTab(cmp) {
    if (cmp.copy_name) {
      const choices = cmp.choices || [];
      const pick = choices.length > 1 ? '<select id="cmp-against">' + choices.map(o => '<option value="' + esc(o.id) + '"' + ((o.id || null) === (cmp.against_id || null) ? ' selected' : '') + '>' +
        esc(o.label) + '</option>').join('') + '</select>' : esc(cmp.against_id ? cmp.against : 'the good version ' + cmp.against);
      return '<h2>Compare <span class="muted">copy ' + esc(cmp.copy_name) + ' (' + esc(cmp.rev) + ') against ' + (cmp.against_id ? esc(cmp.against) : 'the good version ' + esc(cmp.against)) + ', by Key</span></h2>' +
        '<p><label>Against ' + pick + '</label> <span class="muted">' + esc(cmp.counts.kept) + ' kept, ' + esc(cmp.counts.changed) + ' changed, ' + esc(cmp.counts.new) + ' new, ' + esc(cmp.counts.retired) + ' retired</span></p>' +
        compareGrid(cmp);
    }
    let h = '<h2>Compare <span class="muted">' + esc(cmp.rev) + ' (current) against an earlier revision, by Key</span></h2>';
    if (!cmp.others.length) {
      h += '<p>No earlier revision of this SOP is in the data. Keys retired before ' + esc(cmp.rev) + ' (from the key map and the revision history):</p>' +
        grid([['Key', 'key'], ['To', 'range_to'], ['Retired in', 'retired_in'], ['Reason', 'reason'], ['Source', 'source']], cmp.retired_before);
      return h;
    }
    h += '<p><label>Against <select id="cmp-against">' + cmp.others.map(o => '<option' + (o === cmp.against ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></label> ' +
      '<span class="muted">' + esc(cmp.counts.kept) + ' kept, ' + esc(cmp.counts.changed) + ' changed, ' + esc(cmp.counts.new) + ' new, ' + esc(cmp.counts.retired) + ' retired</span></p>';
    return h + compareGrid(cmp);
  }
  function compareGrid(cmp) {
    return grid([['Key', 'key'], ['Old step', 'old_step_no'], ['New step', 'new_step_no'], ['Change', 'change'], ['Fields', 'fields'], ['Old action / note', 'note']], cmp.rows, function (r, f) {
      if (f === 'fields') { return esc(r.fields.join(', ')); }
      if (f === 'note') { return (r.change === 'Retired' ? esc(r.old_action) + (r.note ? ': ' + esc(r.note) : '') : esc(r.note || '')); }
      if (f === 'change') { return '<span class="chg-' + esc(r.change.split(' ')[0].toLowerCase()) + '">' + esc(r.change) + '</span>'; }
      return show(r[f]);
    });
  }
  /* floorTab(view, words): while a draft sits over a released revision, the copy of the revision on the floor comes first (example_release.md
     part 8.1). Build 74 (spec/example_say_once_74.md part 6): the buttons first, in one row; the words behind "+ details" (words = open) */
  /* recordSheet(view): the record sheet rows of the floor copy (build 74b: on the Floor PDF tab, spec/example_to_release_74b.md part 5) */
  function recordSheet(view) {
    if (!view.record_sheet) { return ''; }
    return '<h3>Record sheet rows (from the Reading and Hold steps)</h3>' +
      grid([['Sec', 'section'], ['Steps', 'step_nos'], ['Signed by', 'signed_by'], ['Readings and signs', 'items']], view.record_sheet.rows, function (r, f) {
        if (f === 'step_nos') { return esc(r.step_nos.join(', ')); }
        if (f === 'items') { return r.items.map(i => esc(i.label)).join('<br>'); }
        return esc(r[f]);
      }) + '<p>' + esc(view.record_sheet.handover) + '</p>';
  }
  function floorTab(view, words) {
    if (!view.rev) { return '<h2>Floor PDF</h2><p class="empty">(no revision)</p>'; }
    const fr = view.floor_rev, cur = esc(view.sop.current_rev);
    const more = '<button class="plus" id="btn-floor-details" aria-expanded="' + (words ? 'true' : 'false') + '">' + (words ? '− details' : '+ details') + '</button>';
    const save = '<button id="btn-draft-save">Save as a draft file</button>';
    const tail = '<div id="draft-saved"></div><div class="refusal" data-for="floor"></div>';
    if (view.copy) {
      return '<h2>Floor PDF <span class="muted">' + esc(view.sop.sop_id) + ' ' + cur + '</span></h2>' +
        '<p class="floor-btns"><button id="btn-floor">Open the copy for review</button> ' + save + ' ' + more + '</p>' +
        '<div class="floor-words"' + (words ? '' : ' hidden') + '><p class="copy-line">A copy never goes to the floor. Its floor copy prints for review, with the band "for review only, never for the floor" on top.</p>' +
        '<p class="muted">The copy opens in a new tab; there, Print / Save as PDF.</p>' + draftWords(view) + '</div>' + tail + recordSheet(view);
    }
    return '<h2>Floor PDF <span class="muted">' + esc(view.sop.sop_id) + ' ' + cur + '</span></h2>' +
      '<p class="floor-btns">' + (fr ? '<button id="btn-floor-on" data-rev="' + esc(fr.rev) + '">Open the floor copy of ' + esc(fr.rev) + ' (on the floor)</button> ' : '') +
      '<button id="btn-floor">' + (fr ? 'Open the draft ' + cur + ' (for review, not for the floor)' : 'Open the floor copy') + '</button> ' + save + ' ' + more + '</p>' +
      (view.rev.status === 'Released' ? '' : '<p class="notok">' + cur + ' is ' + esc(view.rev.status) + ', not Released: this copy is for review, not for the floor.</p>') +
      '<div class="floor-words"' + (words ? '' : ' hidden') + '>' +
      '<p>The floor copy is made from the data each time: page 1 header and revision history, 1 Safety and PPE, 2 Materials, tools and machines, then every process section with the English line and the Gujarati line under it, warnings in boxes, HOLD marks and tick boxes; the record sheet last.</p>' +
      (fr ? '<p class="muted">' + esc(fr.label) + '</p>' : '') +
      '<p class="muted">The floor copy opens in a new tab; there, Print / Save as PDF. Pictures and OK photos are included when the SOP App folder is open.</p>' + draftWords(view) + '</div>' +
      tail + '<div id="final-slot"></div>' + recordSheet(view);
  }
  /* draftWords(view): build 60 (spec/example_draft_file.md part 8): what Save as a draft file does (the SOP's data as a draft file, the same
     format a chat makes) */
  function draftWords(view) {
    const id = view.copy ? view.copy.of : view.sop.sop_id;
    return '<p class="muted draft-save">Save as a draft file: ' + esc(view.sop.sop_id) + ' ' + esc(view.sop.current_rev) + ' as ' + esc(id) +
      ' draft.json in your Downloads folder: the same format a chat makes with the draft prompt. New SOP, Start from: A draft file brings it back as your own copy.</p>';
  }
  /* finalCard(f): build 50 (example_rights.md part 9.4): the Final PDF line of the revision on the floor; f = { name, rev, saved } */
  function finalCard(f) {
    return '<div class="card final-pdf" id="final-pdf"><b>Final PDF</b> ' + esc(f.name) + '.pdf in Final SOPs · <span class="' + (f.saved ? 'ok' : 'notok') + '" id="final-state">' +
      (f.saved ? 'saved' : 'not saved yet') + '</span> <button id="btn-final-save">Save final PDF</button>' +
      '<div class="note">Opens the floor copy of ' + esc(f.rev) + ' and Chrome\'s print window: pick Save as PDF and the folder D:\\Claude\\Projects\\SOP App\\Final SOPs, then Save. ' +
      'Older PDFs of ' + esc(f.sop_id) + ' there move to Final SOPs\\Old.</div><div class="refusal" data-for="final"></div></div>';
  }
  function routingTab(view) {
    return '<h2>Routing <span class="muted">rows that name ' + (view.copy ? 'the good version ' + esc(view.copy.of) + ' (a copy has no routing of its own)' : 'this SOP') + '</span></h2>' +
      grid([['No.', 'no'], ['From', 'from_id'], ['To', 'to_id'], ['Qty', 'qty'], ['Serial consumed', 'serial_consumed'], ['Note', 'note']], view.routing, function (r, f) { return f === 'serial_consumed' ? yn(r.serial_consumed) : lines(r[f]); });
  }
  function revGrid(rows) {
    return grid([['No.', 'rh_id'], ['Rev', 'rev'], ['Date', 'date'], ['What changed', 'what_changed'], ['Changed by', 'changed_by'], ['Approved by', 'approved_by']], rows);
  }
  function revisionsTab(view) {
    const split = ENGINE_TEXT.revWorkbook(view.revision_history);
    return '<h2>Revision history <span class="muted">the human log' + (view.copy ? ' of the main SOP ' + esc(view.copy.of) + '; its next revision adds the next row' : '') + '</span></h2>' +
      revGrid(split.own) +
      /* build 85c (CHECKS_BY_UI_CHAT_15DEC item 5): the draft workbook's rows (Rev 1 to Rev 7, before Rev 00) folded, closed */
      (split.before.length ? '<details class="rh-before"><summary>Before Rev 00: the draft workbook (' + split.before.length + ' row' + (split.before.length === 1 ? '' : 's') + ')</summary>' +
        revGrid(split.before) + '</details>' : '');
  }
  /* build 74 (spec/example_say_once_74.md part 5): History in words; newest 20, "+ n more"; "+ details" for the raw columns */
  const HIST_THING = {
    sections: id => 'Section ' + String(id).split(' ').pop(), values_needed: id => 'Values Needed ' + id, sops: () => 'Header',
    sop_revisions: id => 'Revision ' + String(id).split(' ').slice(-2).join(' '), chart_notes: id => 'Note ' + String(id).split(' ')[0],
    tools: id => 'Tool ' + String(id).split(' ').pop(), materials: id => 'Material ' + String(id).split(' ').pop(),
    safety_items: id => 'Safety item ' + String(id).split(' ').pop(), worked_examples: id => 'Worked example ' + String(id).split(' ').pop(),
    ref_tables: id => 'Table ' + String(id).split(' ').pop(), revision_history: id => 'Revision history row ' + id, validation_log: id => 'Walk-through ' + id,
    routing: id => 'Routing row ' + id, pictures: id => 'Picture ' + String(id).split(' ').slice(-2).join(' '), glossary: id => 'Glossary ' + id, gauges: id => 'Gauge ' + id };
  const HIST_FIELD = { skilled: 'Skilled', helper: 'Helper', est_min: 'Est min', est_min_total: 'Est min total', status: 'Status', step_no: 'Step no', name_gu: 'Gujarati name',
    action_gu: 'Gujarati line', check_gu: 'Gujarati check', photo_ref: 'Photo ref', needs_sections: 'Needs sections', needs_sops: 'Needs SOPs', wait_after: 'Wait after', wait_min: 'Wait min',
    pin_ref: 'Pin', x: 'Place across', y: 'Place down', checked_by: 'Checked by', approved_by: 'Approved by', checked_date: 'Checked date', approved_date: 'Approved date',
    prepared_by: 'Prepared by', rev_date: 'Rev date', revision_note: 'Revision note', who_does_it: 'Who does it', input_from: 'Input from', output_to: 'Output to',
    edited_in: 'Edited in', hold_points: 'Hold points', from_id: 'From', to_id: 'To' };
  const fieldWord = f => HIST_FIELD[f] || (typeof ENGINE_EDIT !== 'undefined' && ENGINE_EDIT.LABEL[f]) || (String(f).charAt(0).toUpperCase() + String(f).slice(1).replace(/_/g, ' '));
  const HEADS = ['added', 'retired', 'removed', 'replaced', 'applied', 'draft file'];
  /* histWords(r, stepNo) → { what, old, new } for one History row */
  function histWords(r, stepNo) {
    const thing = r.table === 'steps' ? (stepNo[r.row_id] ? 'Step ' + stepNo[r.row_id] : r.row_id) : (HIST_THING[r.table] ? HIST_THING[r.table](r.row_id) : r.table + ' ' + r.row_id);
    if (r.field !== 'row') { return { what: thing + ' · ' + fieldWord(r.field) + ' changed', old: r.old_value, new: r.new_value }; }
    const nv = String(r.new_value === null || r.new_value === undefined ? '' : r.new_value);
    const head = HEADS.find(x => nv.indexOf(x + ':') === 0);
    if (head) { return { what: thing + ' ' + head, old: r.old_value, new: nv.slice(head.length + 1).trim() }; }
    if (r.table === 'steps') { return { what: thing + ' moved', old: r.old_value, new: r.new_value }; }
    return { what: thing + ' changed', old: r.old_value, new: r.new_value };
  }
  /* historyTab(view, opt): opt = { more: all rows, details: the raw columns, steps: the steps table (a Key named by its step number now) } */
  function historyTab(view, opt) {
    const o = opt || {};
    const all = ENGINE_TEXT.historyGroups(view.history.slice().reverse());   /* 85b (item 13): the rows of one data step folded */
    const shown = o.more ? all : all.slice(0, 20);
    const stepNo = {};
    for (const s of (o.steps || [])) { if (s.sop_id === view.sop.sop_id && s.rev === view.sop.current_rev) { stepNo[s.key] = s.step_no; } }
    const heads = ['When', 'Who', 'What', 'Old value', 'New value', 'Reason'].concat(o.details ? ['No.', 'Table', 'Row', 'Field'] : []);
    let h = '<h2>History <span class="muted">every change made in the Builder, newest first</span> <button class="plus" id="btn-hist-details" aria-expanded="' + (o.details ? 'true' : 'false') + '">' +
      (o.details ? '− details' : '+ details') + '</button></h2><table class="grid hist-grid"><tr>' + heads.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr>';
    if (!all.length) { h += '<tr><td colspan="' + heads.length + '" class="empty">(no rows)</td></tr>'; }
    /* 85b (item 13): the Reason short (its build notes off; the whole text on hover); + details shows it whole */
    const why = r => (o.details ? txt(r.reason) : '<span title="' + esc(r.reason || '') + '">' + txt(ENGINE_TEXT.shortReason(r.reason)) + '</span>');
    const line = r => {
      const w = histWords(r, stepNo);
      return '<tr><td>' + esc(String(r.at).slice(0, 16).replace('T', ' ')) + '</td><td>' + txt(r.who) + '</td><td>' + esc(w.what) + '</td><td>' + txt(w.old) + '</td><td>' + txt(w.new) + '</td><td>' + why(r) + '</td>' +
        (o.details ? '<td>' + esc(r.hist_id) + '</td><td>' + txt(r.table) + '</td><td>' + txt(r.row_id) + '</td><td>' + txt(r.field) + '</td>' : '') + '</tr>';
    };
    for (const g of shown) {
      if (g.kind === 'row') { h += line(g.row); continue; }
      const things = Array.from(new Set(g.rows.map(r => r.table))).map(t => (t === 'steps' ? 'steps' : t.replace(/_/g, ' '))).join(', ');
      h += '<tr class="hist-fold"><td>' + esc(String(g.at).slice(0, 16).replace('T', ' ')) + '</td><td>' + txt(g.who) + '</td><td colspan="' + (heads.length - 2) + '"><details><summary>' +
        esc(g.n + ' changes to ' + things) + ' · ' + why(g) + '</summary><table class="grid hist-grid">' + g.rows.map(line).join('') + '</table></details></td></tr>';
    }
    h += '</table>';
    if (all.length > shown.length) { h += '<p><button class="plus" id="btn-hist-more">+ ' + (all.length - shown.length) + ' more</button></p>'; }   /* lines: a fold counts one */
    return h;
  }

  return { finalCard, vnTab, giveForm, givenNote, safetyTab, materialsTab, glossaryTab, gaugesTab, defectsTab, picturesTab, examplesTab, releaseTab, relGrey, compareTab, floorTab, routingTab, revisionsTab, historyTab, textsTab };
})();
