/* SOP Builder: Write fast (build 78d, spec/example_write_78d.md part 4; claude/ui_builder_changes.md C1 and C2), the box at the end of a
   section on Steps. Type a step and press Enter: it is added at the end of the section and the box stays for the next line. Tab moves to
   the Gujarati line of the same step. A line that starts with "-" is a sub-step of the step above. Lines pasted at once are shown
   numbered for one look, then Save or Cancel. The engine (ENGINE.writeSteps, engine/write.js) decides; this file wires and draws.
   Build 78d2: "i." begins a clubbed row; Enter writes the next part label. Every save goes through the Reason pop-up as Add step does
   (in draft mode it saves at once). Classic script (global APP_WRITE);
   loaded after ui/app_steps.js. */
const APP_WRITE = (function () {
  const state = APP.state;
  const $ = APP.el, guard = APP.guard, writeTables = APP.writeTables, esc = s => RENDER.esc(s);
  let refocus = 0;   /* after a save the box gets the cursor back: every redraw of the next 2 s (the page may draw the section twice) */

  function sopId() { return state.view.sop.sop_id; }
  function rev() { return state.view.sop.current_rev; }
  function say(msg) { const el = $('write-refusal'); if (el) { el.textContent = msg || ''; } }
  function textOf() {
    const en = $('write-lines').value, gu = $('write-gu').value.trim();
    return gu ? en.replace(/\r?\n+$/, '') + '\t' + gu : en;
  }
  /* the numbers the lines would get, nothing written (the engine with a stand-in context) */
  function preview(section, text) {
    return ENGINE.writeSteps({ tables: state.tables, sop_id: sopId(), rev: rev(), section: section, text: text, ctx: { who: state.editor || 'preview', now: APP.nowIso(), next_hist_id: 1, reason: 'preview' } });
  }
  function save(section, text) {
    say('');
    const n = (preview(section, text).added || []).length;
    return APP_FLOW.change('Add ' + n + ' step' + (n === 1 ? '' : 's') + ' to section ' + section,
      ctx => ENGINE.writeSteps({ tables: state.tables, sop_id: sopId(), rev: rev(), section: section, text: text, ctx: ctx }),
      async function (r, ctx) {
        console.log('[engine → ui] writeSteps section ' + section + ': ' + r.added.map(a => a.step_no + ' ' + a.key).join(', '));
        await writeTables(r.tables, ctx);
        refocus = Date.now() + 2000;
        await APP.refreshSection(r.added.length ? r.added[r.added.length - 1].key : null);
      },
      refs => say(refs.map(x => x.message).join(' · ')));
  }
  function showPreview(section, text) {
    const p = preview(section, text);
    if (p.refusals) { say(p.refusals.map(x => x.message).join(' · ')); return; }
    say('');
    $('write-preview').innerHTML = '<p class="muted">' + p.added.length + ' new steps. Look, then Save.</p><table class="grid write-list">' +
      p.added.map(a => { const st = p.tables.steps.find(s => s.key === a.key && s.sop_id === sopId() && s.rev === rev());
        return '<tr><td class="c-step">' + esc(a.step_no) + '</td><td>' + RENDER.lines(st.action) + (st.action_gu ? '<div class="gu">' + RENDER.lines(st.action_gu) + '</div>' : '') + '</td></tr>'; }).join('') +
      '</table><button id="btn-write-save" type="button">Save</button> <button id="btn-write-cancel" type="button">Cancel</button>';
    $('write-lines').value = text.split('\t').join('    ');
    $('btn-write-save').onclick = () => guard('ui writeSteps', () => save(section, text));
    $('btn-write-cancel').onclick = () => { $('write-preview').innerHTML = ''; $('write-lines').value = ''; $('write-gu').value = ''; $('write-lines').focus(); };
  }

  /* wire(section): the box under the steps of the section (RENDER_SECTION.writeBox); nothing when the section is locked (no box) */
  function wire(section) {
    const box = $('write-lines');
    if (!box) { return; }
    /* build 78d2 (part 1): inside a clubbed row Enter writes the next part label ("ii. "); Enter on a label with no words ends the row;
       one row saves at once, two or more rows are shown first (ENGINE_WRITE.enterKey) */
    const grow = () => { box.rows = Math.min(8, Math.max(1, box.value.split('\n').length)); };
    const enter = e => {
      if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey) { return; }
      e.preventDefault();
      if ($('btn-write-save')) { $('btn-write-save').click(); return; }
      const k = ENGINE_WRITE.enterKey(box.value);
      if (k.act === 'line') { box.value = k.text; grow(); box.focus(); box.selectionStart = box.selectionEnd = box.value.length; say(''); return; }
      box.value = k.text; grow();
      const text = textOf();
      const p = ENGINE_WRITE.parseLines(text, true);
      if (p.lines.length > 1) { showPreview(section, text); return; }
      guard('ui writeSteps', () => save(section, text));
    };
    box.onkeydown = e => {
      /* build 78d2 (C5): ↑ in the empty box goes back to the last row of the list */
      if (e.key === 'ArrowUp' && !box.value && typeof APP_KEYS !== 'undefined' && APP_KEYS.selectLast()) { e.preventDefault(); return; }
      enter(e);
    };
    $('write-gu').onkeydown = enter;
    box.onpaste = function (e) {
      const t = e.clipboardData ? e.clipboardData.getData('text') : '';
      if (!/\n/.test(t.trim())) { return; }
      e.preventDefault();
      guard('ui writePreview', () => showPreview(section, t));
    };
    if (Date.now() < refocus) { box.focus(); box.scrollIntoView({ block: 'nearest' }); }
    box.addEventListener('input', () => { refocus = 0; }, { once: true });
  }

  return { wire, preview };
})();
