/* SOP Builder Flow tab wiring, the notes (example_flow.md parts 14 and
   18.3): the note form pinned to a box, an arrow or a free spot, Done and
   Open again, Edit, a drag that keeps the note with its box, step or arrow,
   Unpin, Delete (a yes or no pop-up), folding (build 75: one note open at a
   time, all folded on every visit; nothing kept, nothing written) and the
   notes list under the tiles. Split from ui/app_flow.js on 2026-11-12 (the notes
   are one job; the mouse menus call them too).
   Each action hands the engine its input, shows refusals, writes the
   tables the engine returns and redraws through APP. Classic script
   (global APP_NOTES); loaded after ui/app_flow.js. */
const APP_NOTES = (function () {
  const state = APP.state;
  const $ = APP.el, guard = APP.guard, writeTables = APP.writeTables;
  const F = () => APP_FLOW;
  const FORMS = () => RENDER_FLOW_FORMS;
  const ui = () => APP_FLOW.ui();
  const sopId = () => state.view.sop.sop_id;
  const ctxOf = r => APP_FLOW.ctxOf(r), refuse = r => APP_FLOW.refuse(r), log = (d, w) => APP_FLOW.log(d, w), showForm = h => APP_FLOW.showForm(h);

  function openNoteForm(pin, chart) {
    const u = ui();
    showForm(FORMS().noteForm(pin));
    $('btn-nf-cancel').onclick = () => { $('flow-form').innerHTML = ''; };
    $('btn-nf-save').onclick = () => guard('ui noteAdd', async function () {
      const ctx = Object.assign(await ctxOf('Chart note'), { next_note_id: await STORE.nextId('chart_notes', 'note_id') });
      const fields = { chart: chart, section: chart === 'steps' ? u.section : null, pin: pin.pin, pin_ref: pin.pin_ref === undefined ? null : pin.pin_ref, x: pin.x === undefined ? null : pin.x, y: pin.y === undefined ? null : pin.y, text: $('nf-text').value };
      log('ui → engine', 'noteAdd ' + chart + ' ' + pin.pin + ' ' + (pin.pin_ref || ''));
      const r = ENGINE_CHART.noteAdd({ tables: state.tables, sop_id: sopId(), fields: fields, ctx: ctx });
      if (r.refusals) { RENDER_EDIT.showRefusals($('note-form'), r.refusals.map(x => (x.field === 'pin_ref' || x.field === 'xy' ? Object.assign({}, x, { field: 'form' }) : x))); return; }
      await writeTables(r.tables, ctx);
      setOpen(ctx.next_note_id);   /* build 75: the note just written opens, the others fold */
      await APP.showSop(sopId(), 'flow');
    });
  }
  function noteAt(p, chart) { return openNoteForm({ pin: 'free', pin_ref: null, x: Math.max(0, p.x), y: Math.max(0, p.y), label: 'free, at ' + Math.max(0, p.x) + ', ' + Math.max(0, p.y) }, chart); }
  async function noteChange(fn, noteId) {
    const ctx = await ctxOf('Chart note');
    log('ui → engine', fn + ' ' + noteId);
    const r = ENGINE_CHART[fn]({ tables: state.tables, sop_id: sopId(), note_id: noteId, ctx: ctx });
    if (r.refusals) { return refuse(r); }
    await writeTables(r.tables, ctx);
    /* build 75: a Done or deleted note leaves the chart; a note opened again comes back open */
    if (fn === 'noteReopen') {
      setOpen(noteId);
      const n = state.tables.chart_notes.find(x => x.note_id === noteId && x.sop_id === sopId() && x.rev === state.view.sop.current_rev), u = ui();
      if (n && n.chart === 'steps' && u.selected !== String(n.section)) { u.selected = String(n.section); u.step = null; u.selectedArrow = null; }   /* its chart C shows */
    } else if (openId() === noteId) { setOpen(null); }
    await APP.showSop(sopId(), 'flow');
  }
  /* a note let go after a drag (part 18.3): place = { pin, pin_ref, x, y } from APP_FLOW (pinned there, or the same pin at its new distance) */
  async function noteMoved(noteId, place) {
    const ctx = await ctxOf('Chart note');
    log('ui → engine', 'noteMove ' + noteId + ' to ' + place.pin + ' ' + (place.pin_ref || '') + ' ' + place.x + ', ' + place.y);
    const r = ENGINE_CHART.noteMove({ tables: state.tables, sop_id: sopId(), note_id: noteId, place: place, ctx: ctx });
    if (r.refusals) { refuse(r); return APP.showSop(sopId(), 'flow'); }
    await writeTables(r.tables, ctx);
    await APP.showSop(sopId(), 'flow');
  }
  /* Unpin: the note becomes a free note where it is drawn now; v = the view of the chart it is on */
  function unpin(noteId, v) {
    const at = v.note_layout.notes[noteId];
    if (!at) { throw new Error('ui unpin: note ' + noteId + ' is not drawn on this chart'); }
    return noteMoved(noteId, { pin: 'free', pin_ref: null, x: Math.round(at.x), y: Math.round(at.y) });
  }
  /* Delete note: a yes or no pop-up, then status Deleted */
  function askDelete(noteId) {
    APP_REASON.confirm('Delete note ' + noteId + '?', 'It leaves the chart; History keeps its text.', 'Delete', () => noteChange('noteDelete', noteId));
  }
  /* Folded notes (build 75, spec/example_cards_75.md part 6; check doc part 2 rows 11 to 13): every visit of the Flow tab starts with all
     notes folded to tags. One note open at a time: a click on a tag opens that note and folds the one open before; a second click on its
     tag, a click anywhere else on a chart, or opening another note folds it. A note written in this visit opens; so does a note opened
     again from the notes list. The notes list (the notes tile) and its "+ n done" start closed on every visit. Per SOP and revision,
     while the page stays open; nothing is kept in the browser, nothing is written */
  let open = null, list = { open: false, done: false }, pending = false, wired = false;
  const where = () => sopId() + ' ' + state.view.sop.current_rev;
  const notesHere = () => (state.tables.chart_notes || []).filter(n => n.sop_id === sopId() && n.rev === state.view.sop.current_rev).map(n => n.note_id);
  /* visit(): a new visit of the Flow tab (APP.showTab from another tab, APP.showSop of another SOP): all folded, the list closed */
  function visit() { open = null; list = { open: false, done: false }; pending = false; }
  function openId() { return open && open.w === where() ? open.id : null; }
  function minimised() { const id = openId(); return notesHere().filter(x => x !== id); }
  function listState() { return list; }
  function setOpen(noteId) { open = noteId === null ? null : { w: where(), id: noteId }; }
  /* setMin(noteId, on): fold the note (on) or open it and fold the one open before (the menus: Minimise, Show in full) */
  function setMin(noteId, on) {
    if (on) { if (openId() === noteId) { setOpen(null); } } else { setOpen(noteId); }
    log('ui', 'note ' + noteId + (on ? ' folded' : ' open (one at a time)'));
    return APP_FLOW.showFlow();
  }
  /* tagClicked(noteId): a tag opens its note; the open note's own tag folds it */
  function tagClicked(noteId) { return setMin(noteId, openId() === noteId); }
  /* a press with the main button anywhere else on a chart folds the open note (not on the note, not on a tag). The drawing waits until the
     click is done, so a click on a box still selects it and a click in Add a note still opens the form; when that click drew the chart
     again already, nothing more is drawn; else only the charts are drawn again (APP_FLOW.redrawCharts), so a form or a mode stays */
  function wireFold() {
    if (wired) { return; }
    wired = true;
    document.addEventListener('pointerdown', e => {
      if (e.button !== 0 || state.tab !== 'flow' || !state.view || !e.target.closest || openId() === null) { return; }
      if (!e.target.closest('#flow-svg, #steps-svg') || e.target.closest('.fnote, .ftag')) { return; }
      setOpen(null); pending = true;
      log('ui', 'note folded (a click elsewhere on the chart)');
    }, true);
    const after = () => {
      if (!pending) { return; }
      pending = false;
      setTimeout(() => { if (document.querySelector('#flow-svg .fnote, #steps-svg .fnote')) { guard('ui noteFold', APP_FLOW.redrawCharts); } }, 0);
    };
    document.addEventListener('pointerup', after);
    document.addEventListener('pointercancel', after);
  }
  /* the notes list: the tile opens or closes it, "+ n done" the done notes; a line opens its note on the chart (chart C: its section
     selected), folds the one open before and shows it */
  function toggleList() { list = { open: !list.open, done: list.open ? false : list.done }; log('ui', 'notes list ' + (list.open ? 'open' : 'closed')); return APP_FLOW.showFlow(); }
  function toggleDone() { list = { open: true, done: !list.done }; log('ui', 'done notes ' + (list.done ? 'shown' : 'hidden')); return APP_FLOW.showFlow(); }
  async function openFromList(noteId, chart, section) {
    const u = ui();
    if (chart === 'steps' && section !== null && section !== undefined && u.selected !== String(section)) { u.selected = String(section); u.step = null; u.selectedArrow = null; }
    setOpen(noteId);
    log('ui', 'note ' + noteId + ' opened from the list');
    await APP_FLOW.showFlow();
    const el = document.querySelector('.fnote[data-note="' + noteId + '"]');
    if (el && el.scrollIntoView) { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  function openNoteEdit(noteId) {
    const note = state.tables.chart_notes.find(n => n.note_id === noteId && n.sop_id === sopId() && n.rev === state.view.sop.current_rev);
    if (!note) { throw new Error('ui noteEdit: no note ' + noteId); }
    showForm(FORMS().noteForm({ label: note.pin === 'free' ? 'free' : note.pin + ' ' + note.pin_ref }, note.text));
    $('btn-nf-cancel').onclick = () => { $('flow-form').innerHTML = ''; };
    $('btn-nf-save').onclick = () => guard('ui noteEdit', async function () {
      const ctx = await ctxOf('Chart note');
      const r = ENGINE_CHART.noteEdit({ tables: state.tables, sop_id: sopId(), note_id: noteId, text: $('nf-text').value, ctx: ctx });
      if (r.refusals) { RENDER_EDIT.showRefusals($('note-form'), r.refusals); return; }
      await writeTables(r.tables, ctx);
      await APP.showSop(sopId(), 'flow');
    });
  }

  return { openNoteForm, noteAt, noteChange, noteMoved, openNoteEdit, unpin, askDelete, minimised, setMin, tagClicked, visit, openId, listState, toggleList, toggleDone, openFromList, wireFold };
})();
