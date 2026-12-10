/* SOP Builder: the Gujarati draft path and the Glossary check (build 78d3, spec/example_gu_78d3.md parts 3 and 4; claude/ui_builder_changes.md
   F2 and F4). On Steps: Save for a draft saves one file of the English lines with no Gujarati line, by Key (ENGINE.exportGujarati); a chat
   drafts the Gujarati with the Glossary words; Open the draft reads the file back, shows the lines it fills and the lines it skips for
   one look, then Save (the Reason pop-up) fills only empty lines, each with "(draft)" (ENGINE.importGujarati). On the Glossary tab: the
   words of the SOP the Glossary lacks, folded, each with Add to Glossary (the row form with the term and Used in filled). The engine
   decides; this file wires and draws. Classic script (global APP_GU); loaded after ui/app_keys.js. */
const APP_GU = (function () {
  const state = APP.state;
  const $ = APP.el, guard = APP.guard, writeTables = APP.writeTables, esc = s => RENDER.esc(s);
  const sopId = () => state.view.sop.sop_id;
  const rev = () => state.view.sop.current_rev;
  const say = msg => { if ($('gu-refusal')) { $('gu-refusal').textContent = msg || ''; } };

  function exportFile() {
    const r = ENGINE.exportGujarati({ tables: state.tables, sop_id: sopId(), rev: rev(), made: APP.nowIso() });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(r.file, null, 2) + '\n'], { type: 'application/json' }));
    a.download = r.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    console.log('[engine → ui] exportGujarati ' + r.name + ': ' + r.count + ' lines');
    $('gu-saved').innerHTML = '<div class="given-note">Saved ' + esc(r.name) + ': ' + esc(r.count) + (r.count === 1 ? ' line' : ' lines') +
      ' in the Downloads folder. Give the file to a chat to draft the Gujarati, then Open the draft.</div>';
  }

  /* the look before Save: the lines the file fills, then the lines it skips with the reason (a stand-in context: nothing written) */
  function showLook(text) {
    say(''); $('gu-preview').innerHTML = '';
    const look = ENGINE.importGujarati({ tables: state.tables, sop_id: sopId(), rev: rev(), text: text, ctx: { who: state.editor || 'look', now: APP.nowIso(), next_hist_id: 1, reason: 'look' } });
    if (look.refusals) { say(look.refusals.map(x => x.message).join(' · ')); return; }
    const en = {};
    for (const s of state.tables.steps) { if (s.sop_id === sopId() && s.rev === rev()) { en[s.key] = s.action; } }
    const n = look.filled.length, k = look.skipped.length;
    $('gu-preview').innerHTML = '<div class="card gu-look"><p><b>' + n + (n === 1 ? ' line' : ' lines') + ' to fill</b>, each ending with (draft) until Divyal checks it.' +
      (k ? ' <button class="plus" id="btn-gu-skipped" type="button">' + k + (k === 1 ? ' line' : ' lines') + ' skipped ▸</button>' : '') + '</p>' +
      '<table class="grid write-list">' + look.filled.map(f => '<tr><td class="c-step">' + esc(f.step_no) + '</td><td>' + RENDER.lines(en[f.key]) + '<div class="gu">' + RENDER.lines(f.action_gu) + '</div></td></tr>').join('') + '</table>' +
      (k ? '<table class="grid gu-skipped" id="gu-skipped" hidden>' + look.skipped.map(x => '<tr><td class="c-step">' + esc(x.step_no || x.key || '') + '</td><td>' + esc(x.why) + '</td></tr>').join('') + '</table>' : '') +
      '<p><button id="btn-gu-save" type="button">Save</button> <button id="btn-gu-cancel" type="button">Cancel</button></p></div>';
    if ($('btn-gu-skipped')) { $('btn-gu-skipped').onclick = () => { const t = $('gu-skipped'); t.hidden = !t.hidden; $('btn-gu-skipped').textContent = $('btn-gu-skipped').textContent.replace(t.hidden ? '▾' : '▸', t.hidden ? '▸' : '▾'); }; }
    $('btn-gu-cancel').onclick = () => { $('gu-preview').innerHTML = ''; };
    $('btn-gu-save').onclick = () => guard('ui importGujarati', () => save(text, n));
  }
  function save(text, n) {
    return APP_FLOW.change('Import ' + n + ' Gujarati ' + (n === 1 ? 'draft' : 'drafts'),
      ctx => ENGINE.importGujarati({ tables: state.tables, sop_id: sopId(), rev: rev(), text: text, ctx: ctx }),
      async function (r, ctx) {
        console.log('[engine → ui] importGujarati: ' + r.filled.length + ' filled, ' + r.skipped.length + ' skipped');
        await writeTables(r.tables, ctx);
        await APP.showSop(sopId(), 'sections');
      },
      refs => say(refs.map(x => x.message).join(' · ')));
  }

  /* wireSteps(body): the line on Steps (RENDER.sectionsTab's guPath); nothing when the line is not drawn */
  function wireSteps(body) {
    if (!$('gu-path')) { return; }
    $('btn-gu-export').onclick = () => guard('ui exportGujarati', exportFile);
    const pick = $('gu-file');
    if (!pick) { return; }
    $('btn-gu-import').onclick = () => { pick.value = ''; pick.click(); };
    pick.onchange = () => {
      const f = pick.files && pick.files[0];
      if (!f) { return; }
      const rd = new FileReader();
      rd.onload = () => guard('ui importLook', () => showLook(String(rd.result)));
      rd.onerror = () => say('The file could not be read. Pick it again.');
      rd.readAsText(f, 'utf-8');
    };
  }

  /* wireGlossary(body): the plus line and Add to Glossary on the Glossary tab */
  function wireGlossary(body) {
    if ($('btn-gl-gaps')) {
      $('btn-gl-gaps').onclick = () => {
        const box = $('gl-gaps');
        box.hidden = !box.hidden;
        state.glGapsOpen = !box.hidden;
        $('btn-gl-gaps').textContent = $('btn-gl-gaps').textContent.replace(box.hidden ? '▾' : '▸', box.hidden ? '▸' : '▾');
      };
    }
    for (const b of body.querySelectorAll('.btn-gl-add')) {
      b.onclick = () => guard('ui glossaryAdd', function () {
        const w = b.dataset.word;
        const v = state.view.sop;
        APP_LISTS.openRow('glossary', null, { term: w.charAt(0).toUpperCase() + w.slice(1), used_in: ENGINE_TEXT.sopName(v.copy_of || v.sop_id) });
        const form = $('row-form');
        if (form) { form.scrollIntoView({ block: 'nearest' }); const m = form.querySelector('[name="meaning"]'); if (m) { m.focus(); } }
      });
    }
  }

  return { wireSteps, wireGlossary };
})();
