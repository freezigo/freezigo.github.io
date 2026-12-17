/* SOP Builder wiring for the header and the lists typed in the Builder
   (spec/example_new_sop.md parts 9 and 10, job N2, build 32): Edit the
   header on the Header tab; Add a row, Edit and Remove on the tabs 1
   Safety and PPE, 2 Materials, tools and machines, Gauges and Worked
   examples. Each change goes through the Reason pop-up (no pop-up on a
   first draft), shows refusals under its input, writes the tables the
   engine returns and redraws the tab. No logic beyond that. Classic
   script (global APP_LISTS); loaded after ui/app_actions.js. */
const APP_LISTS = (function () {
  const state = APP.state;
  const $ = APP.el, guard = APP.guard, writeTables = APP.writeTables;
  const sopId = () => state.view.sop.sop_id;
  const log = (dir, what) => console.log('[' + dir + '] ' + what);
  const WORD = { safety_items: 'P-1', materials: 'M-1', tools: 'T-1', worked_examples: '', gauges: '', glossary: 'Glossary', defects: 'the Gujarati name of' };
  const TAB = { safety_items: 'safety', materials: 'materials', tools: 'materials', worked_examples: 'examples', gauges: 'gauges', glossary: 'glossary', defects: 'defects' };

  /* change(what, call, tab, onRefusals): one change through the Reason pop-up; the tab is drawn again after it */
  function change(what, call, tab, onRefusals) {
    return APP_REASON.ask(what, async function (reason, dry) {
      const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
      const r = call(ctx);
      if (r.refusals) { return r.refusals; }
      if (dry) { return null; }
      log('engine → ui', what + ': ' + r.new_history.length + ' History rows');
      await writeTables(r.tables, ctx);
      await APP.showSop(sopId(), tab);
      return null;
    }, onRefusals);
  }
  const busy = () => !!($('header-form') || $('row-form'));

  function openHeader() {
    if (busy()) { throw new Error('ui header: finish or cancel the open form first'); }
    $('header-slot').innerHTML = RENDER_LISTS.headerForm(state.view);
    const form = $('hd-form');
    $('btn-hd-cancel').onclick = () => { $('header-slot').innerHTML = ''; };
    $('btn-hd-save').onclick = () => guard('ui saveHeader', function () {
      const typed = RENDER_LISTS.readHeader(form, state.view);
      return change('Save the header', ctx => ENGINE_CHART.saveHeader({ tables: state.tables, sop_id: sopId(), changes: typed, ctx: ctx }), 'header', refs => RENDER_EDIT.showRefusals(form, refs));
    });
    $('header-form').scrollIntoView({ block: 'nearest' });
  }

  function rowsOf(table) {
    const v = state.view;
    return table === 'gauges' ? v.gauges : v[table];
  }
  function openRow(table, key, preset) {
    if (busy()) { throw new Error('ui list: finish or cancel the open form first'); }
    const spec = ENGINE_LISTS.LISTS[table];
    const row = key === null ? null : rowsOf(table).find(r => String(r[spec.id]) === String(key));
    if (key !== null && !row) { throw new Error('ui list: no row ' + key + ' in ' + table); }
    const next = row ? null : nextOf(table);
    const slot = document.querySelector('.row-slot[data-table="' + table + '"]');
    /* build 87 (FROM_UI_CHAT_14DEC section 2): a material with neither store field shows the guess (engine matGuess), marked */
    const guess = table === 'materials' && row && (row.store_kind === null || row.store_kind === undefined || row.store_kind === '') &&
      (row.issue_section === null || row.issue_section === undefined || row.issue_section === '') ? ENGINE_LISTS.matGuess(row, (state.tables.steps || []).filter(s => s.sop_id === row.sop_id && s.rev === row.rev)) : null;
    slot.innerHTML = RENDER_LISTS.rowForm(table, guess ? Object.assign({}, row, guess) : row, next, row ? null : preset, !!guess);
    const form = $('rw-form');
    if (table === 'materials' && typeof APP_ITEMS !== 'undefined') { APP_ITEMS.wirePicker(); }   /* 88b: the item code picker */
    $('btn-rw-cancel').onclick = () => { slot.innerHTML = ''; };
    $('btn-rw-save').onclick = () => guard('ui saveRow', function () {
      const typed = RENDER_LISTS.readRow(form, table);
      const what = table === 'glossary' ? (row ? 'Save the Glossary term ' + row.term : 'Add a Glossary term')
        : (row ? 'Save ' : 'Add ') + (WORD[table] ? WORD[table] + ' ' : '') + (row ? row[spec.id] : (table === 'gauges' ? 'a gauge' : next));
      return change(what, ctx => ENGINE_CHART.saveRow({ tables: state.tables, sop_id: sopId(), table: table, key: row ? row[spec.id] : null, changes: typed, ctx: ctx, items: state.erp ? state.erp.items : null }), TAB[table],
        refs => RENDER_EDIT.showRefusals(form, refs));
    });
    slot.scrollIntoView({ block: 'nearest' });
  }
  /* the number a new row will get: the engine gives it on Save; the form shows the same rule */
  function nextOf(table) {
    const spec = ENGINE_LISTS.LISTS[table];
    if (table === 'gauges') { return null; }
    const rows = rowsOf(table);
    if (spec.id === 'we_id') { const n = rows.map(r => /^WE-(\d+)$/.exec(String(r.we_id))).filter(Boolean).map(m => Number(m[1])); return 'WE-' + ((n.length ? Math.max.apply(null, n) : 0) + 1); }
    const n = rows.map(r => Number(r[spec.id])).filter(x => isFinite(x));
    return (n.length ? Math.max.apply(null, n) : 0) + 1;
  }
  function removeRow(table, key) {
    const spec = ENGINE_LISTS.LISTS[table];
    const row = rowsOf(table).find(r => String(r[spec.id]) === String(key));
    const name = row ? row[spec.shown[0]] : '';
    const line = document.querySelector('.btn-row-remove[data-table="' + table + '"][data-key="' + key + '"]').closest('tr');
    return change('Remove ' + (WORD[table] ? WORD[table] + ' ' : '') + key + (name ? ' ' + name : ''),
      ctx => ENGINE_CHART.removeRow({ tables: state.tables, sop_id: sopId(), table: table, key: spec.id === 'we_id' || table === 'gauges' ? key : Number(key), ctx: ctx }), TAB[table],
      refs => { const slot = document.querySelector('.row-slot[data-table="' + table + '"]'); slot.innerHTML = '<p class="refusal">' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</p>'; line.classList.add('refused'); });
  }

  /* wireGu(area, done): "Gujarati checked" on the step cards of area (build 33); done(r, ctx) writes and redraws */
  function wireGu(area, done) {
    for (const b of area.querySelectorAll('.btn-gu-check')) {
      b.onclick = () => guard('ui checkGujarati', function () {
        const st = state.tables.steps.find(s => s.key === b.dataset.key && s.sop_id === sopId() && s.rev === state.view.sop.current_rev);
        return APP_REASON.ask('Gujarati checked ' + (st ? st.step_no : b.dataset.key), async function (reason, dry) {
          const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
          const r = ENGINE_CHART.checkGujarati({ tables: state.tables, sop_id: sopId(), key: b.dataset.key, ctx: ctx });
          if (r.refusals) { return r.refusals; }
          if (dry) { return null; }
          log('engine → ui', 'checkGujarati ' + b.dataset.key);
          await done(r, ctx);
          return null;
        }, refs => { b.insertAdjacentHTML('afterend', '<span class="refusal"> ' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</span>'); });
      });
    }
  }

  /* wireHi(area, done): "Hindi checked" on the step cards of area (84c), as wireGu; done(r, ctx) writes and redraws */
  function wireHi(area, done) {
    for (const b of area.querySelectorAll('.btn-hi-check')) {
      b.onclick = () => guard('ui checkHindi', function () {
        const st = state.tables.steps.find(s => s.key === b.dataset.key && s.sop_id === sopId() && s.rev === state.view.sop.current_rev);
        return APP_REASON.ask('Hindi checked ' + (st ? st.step_no : b.dataset.key), async function (reason, dry) {
          const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
          const r = ENGINE_CHART.checkHindi({ tables: state.tables, sop_id: sopId(), key: b.dataset.key, ctx: ctx });
          if (r.refusals) { return r.refusals; }
          if (dry) { return null; }
          log('engine → ui', 'checkHindi ' + b.dataset.key);
          await done(r, ctx);
          return null;
        }, refs => { b.insertAdjacentHTML('afterend', '<span class="refusal"> ' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</span>'); });
      });
    }
  }

  /* build 76b (spec/example_forms_76b.md part 7): "Gujarati checked: section 9 (6 lines)" on the Steps view; done(r, ctx) writes and redraws */
  function wireGuSection(area, done) {
    for (const b of area.querySelectorAll('.btn-gu-section')) {
      b.onclick = () => guard('ui checkGujaratiSection', function () {
        const n = Number(b.dataset.section);
        return APP_REASON.ask('Gujarati checked: section ' + n, async function (reason, dry) {
          const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
          const r = ENGINE_CHART.checkGujaratiSection({ tables: state.tables, sop_id: sopId(), section: n, ctx: ctx });
          if (r.refusals) { return r.refusals; }
          if (dry) { return null; }
          log('engine → ui', 'checkGujaratiSection ' + n + ': ' + r.new_history.length + ' lines');
          await done(r, ctx);
          return null;
        }, refs => { b.insertAdjacentHTML('afterend', '<span class="refusal"> ' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</span>'); });
      });
    }
  }

  /* wireFloor(area, done) (84h, FROM_UI_CHAT_15DEC 3 d): Read on a step made from a floor recording (its card) and Read: section; done(r, ctx)
     writes and redraws */
  function wireFloor(area, done) {
    const run = (b, label, fn) => APP_REASON.ask(label, async function (reason, dry) {
      const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
      const r = fn(ctx);
      if (r.refusals) { return r.refusals; }
      if (dry) { return null; }
      log('engine → ui', label + ': ' + r.new_history.length + ' History rows');
      await done(r, ctx);
      return null;
    }, refs => { b.insertAdjacentHTML('afterend', '<span class="refusal"> ' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</span>'); });
    for (const b of area.querySelectorAll('.btn-floor-read')) {
      b.onclick = () => guard('ui readFloorStep', function () {
        const st = state.tables.steps.find(s => s.key === b.dataset.key && s.sop_id === sopId() && s.rev === state.view.sop.current_rev);
        return run(b, 'Read ' + (st ? st.step_no : b.dataset.key) + ' (from the floor)', ctx => ENGINE_CHART.readFloorStep({ tables: state.tables, sop_id: sopId(), key: b.dataset.key, ctx: ctx }));
      });
    }
    for (const b of area.querySelectorAll('.btn-floor-section')) {
      b.onclick = () => guard('ui readFloorSection', () => run(b, 'Read: section ' + b.dataset.section + ' (from the floor)',
        ctx => ENGINE_CHART.readFloorSection({ tables: state.tables, sop_id: sopId(), section: Number(b.dataset.section), ctx: ctx })));
    }
  }

  /* wire(body): the buttons of the tab just drawn */
  function wire(body) {
    if ($('btn-header-edit')) { $('btn-header-edit').onclick = () => guard('ui headerForm', openHeader); }
    for (const b of body.querySelectorAll('.btn-row-add')) { b.onclick = () => guard('ui rowForm', () => openRow(b.dataset.table, null)); }
    for (const b of body.querySelectorAll('.btn-row-edit')) {
      b.onclick = () => guard('ui rowForm', () => openRow(b.dataset.table, (b.dataset.table === 'gauges' || b.dataset.table === 'worked_examples' || b.dataset.table === 'defects') ? b.dataset.key : Number(b.dataset.key)));
    }
    /* build 79c2: Gujarati checked on a defect code */
    for (const b of body.querySelectorAll('.btn-gu-defect')) {
      b.onclick = () => guard('ui guDefect', () => change('Gujarati checked ' + b.dataset.key, ctx => ENGINE_CHART.guDefectRow({ tables: state.tables, sop_id: sopId(), key: b.dataset.key, ctx: ctx }), 'defects',
        refs => { b.insertAdjacentHTML('afterend', '<span class="refusal"> ' + RENDER.esc(refs.map(x => x.message).join(' · ')) + '</span>'); }));
    }
    for (const b of body.querySelectorAll('.btn-row-remove')) { b.onclick = () => guard('ui removeRow', () => removeRow(b.dataset.table, b.dataset.key)); }
  }

  return { wire, wireGu, wireHi, wireGuSection, wireFloor, openHeader, openRow, removeRow };
})();
