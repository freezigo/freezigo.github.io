/* SOP Builder page: state, navigation, tabs and the section view; the
   hand-offs screen → store → engine → screen. No logic here beyond "which
   page". A log line marks every hand-off. The editing actions are in
   ui/app_actions.js (global APP_ACTIONS). Classic script (global APP). */
const APP = (function () {
  /* rightsMode: null = who changes what is checked (build 50, spec/example_rights.md); 'open' = the test seam of the page checks made
     before build 50 (every SOP changes as it did then) */
  const state = { editor: null, tables: null, files: null, sop_id: null, tab: null, section: null, folderName: null,
    builtOnly: true, vnFilter: { state: 'open', section: '', mine: false }, glossaryFind: '', pictureUrls: {}, accepts: {}, rightsMode: null,
    /* build 74 (spec/example_say_once_74.md): per SOP while the page is open, the section last opened on Steps and the step whose card is
       open; the History rows past the newest 20 and its raw columns, and the Floor PDF words, while the page is open */
    lastSection: {}, secOpen: {}, histMore: false, histDetails: false, floorWords: false, relOpen: {}, relWords: false,
    /* build 76 (spec/example_folded_76.md parts 1, 2 and 5): per SOP the section details and their "+ more" open on Steps and Flow, for
       every card "+ more", and the To release lines whose parts are open, while the page is open */
    secDetails: {}, secMore: {}, cardMore: false, relParts: {},
    viewOnly: false, me: null,   /* build 52: viewOnly = the page inside the Freezigo app (spec/example_online.md part 6); me = the login */
    online: false, master: null, viewLine: null, fileUrls: null, contractLine: null };   /* build 56 (spec/example_edit_online.md): online = the page inside the
    Freezigo app; viewOnly there unless editRights lets the login edit (the edit role, switch day come); viewLine = the line of a view-only
    page; fileUrls = the links to the files online */

  function $(id) { return document.getElementById(id); }
  function main() { return $('main'); }

  async function guard(place, fn) {
    const t0 = Date.now();
    try { const r = await fn(); ERRORS.clearOlder(t0); return r; }   /* build 76b (spec/example_forms_76b.md part 6): an action that works clears an older error */
    catch (e) { ERRORS.show(place, e); return undefined; }
  }

  function drawTopBar() {
    if (state.online) {
      /* build 52: the page inside the Freezigo app: the login's name, View only (build 56: or Editing online), the way back to the
         Freezigo app; no folder, no name to pick */
      $('topbar').innerHTML = RENDER.topBarOnline(CONFIG, state.me, !state.viewOnly);
      /* build 69: the database has another data layout: the line says why the page only reads */
      if (state.contractLine) { $('topbar').insertAdjacentHTML('beforeend', ' <span class="layout-line" id="layout-line">' + RENDER.esc(state.contractLine) + '</span>'); }
      if ($('btn-home')) { $('btn-home').onclick = function (e) { e.preventDefault(); guard('ui home', showSopList); }; }
      return;
    }
    $('topbar').innerHTML = RENDER.topBar(CONFIG, STORE.status(), state.folderName, state.editor, SETS.editor);
    if (state.viewOnly) { $('topbar').insertAdjacentHTML('beforeend', ' <span class="tag view-tag" id="archive-tag" title="' + RENDER.esc(state.viewLine || '') + '">Archive: reads only</span>'); }   /* build 57 */
    $('btn-pick').onclick = function () { guard('ui pickFolder', pickFolder); };
    $('btn-open').onclick = function () { guard('ui openFolder', openFolder); };
    $('btn-home').onclick = function (e) { e.preventDefault(); guard('ui home', showSopList); };   /* build 71: the SOPs link of the top bar */
    /* build 50: the name at the top is the login; it is kept in this browser, and the page is drawn again for the new name */
    $('editor').onchange = function (e) {
      state.editor = e.target.value;
      editorKeep(state.editor);
      console.log('[ui] editor: ' + state.editor);
      if (state.sop_id) { guard('ui showSop', function () { return showSop(state.sop_id, state.tab); }); } else if (state.tables) { guard('ui showSopList', showHome); }
    };
  }
  const EDITOR_KEY = 'sopBuilder.editor';
  function editorKept() { try { const v = window.localStorage.getItem(EDITOR_KEY); return v && SETS.editor.indexOf(v) >= 0 ? v : null; } catch (e) { return null; } }
  function editorKeep(v) { try { window.localStorage.setItem(EDITOR_KEY, v); } catch (e) { /* private window: the name lasts this visit */ } }

  /* ---- who changes what (build 50, spec/example_rights.md) ---- */
  /* rightsOf(sopId) → ENGINE_RIGHTS.rightsOf for the name at the top, or null in the test seam rightsMode 'open' */
  function rightsOf(sopId) {
    if (state.viewOnly) { return ENGINE_ONLINE.viewRights(state.viewLine); }   /* build 52: nothing changes on the view-only page */
    return state.rightsMode === 'open' || !state.tables ? null : ENGINE_RIGHTS.rightsOf(state.tables, sopId, state.editor);
  }
  /* lockOn(v, sopId): a view of an SOP the name at the top does not change is locked with the line of its rights, as a released
     revision is; read_only = someone else's copy (since build 66 its notes: notes_ok, the login's name in me) */
  function lockOn(v, sopId) {
    const r = rightsOf(sopId);
    if (r && !r.can_change) {
      v.locked = true; v.lock_text = r.lock_text; v.read_only = r.read_only;
      /* build 66 (spec/example_notes_list.md): in another person's copy a login who edits adds notes and changes their own */
      v.notes_ok = r.kind === 'other copy' && !state.viewOnly; v.me = state.editor;
    }
    return v;
  }

  async function pickFolder() {
    console.log('[ui → store] pickFolder');
    await STORE.pickFolder();
    await loadTables();
  }
  async function openFolder() {
    console.log('[ui → store] reopenFolder');
    const name = await STORE.reopenFolder();
    if (!name) { throw new Error('ui openFolder: no folder remembered, or permission not given. Click Pick folder.'); }
    await loadTables();
  }
  async function loadTables() {
    ERRORS.clear();
    return guard('ui loadTables', async function () {
      console.log('[ui → store] readAll');
      state.tables = await STORE.readAll();
      state.files = await STORE.listFiles(CONFIG.photos_dir);
      console.log('[store → ui] ' + Object.keys(state.tables).length + ' tables, ' + state.files.length + ' photo files');
      state.pictureUrls = {};
      /* build 57: a folder archived on switch day only reads; every view is locked with its line */
      const arch = state.online ? null : STORE.archiveInfo();
      if (!state.online) {
        state.viewOnly = !!arch;
        state.viewLine = arch ? arch.line : null;
        document.body.classList.toggle('view-only', !!arch);
        if (arch) { console.log('[store → ui] ' + arch.line); }
      }
      drawTopBar();
      await showSopList();
    });
  }
  /* the screen reads the clock and hands the time in: ISO text with the PC's offset (contract part 1) */
  function nowIso() {
    const d = new Date();
    const p = n => (n < 10 ? '0' : '') + n;
    const off = -d.getTimezoneOffset();
    const a = Math.abs(off);
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) +
      (off < 0 ? '-' : '+') + p(Math.floor(a / 60)) + ':' + p(a % 60);
  }
  async function writeTables(tables, ctx) {
    /* build 45: the History rows written now are the ones above beforeMax (a save of a main SOP with a copy opens the pop-up) */
    if (state.viewOnly) { throw new Error('ui writeTables: ' + (state.viewLine || ENGINE_ONLINE.VIEW_LINE)); }   /* build 52: never a save on the view-only page */
    const beforeMax = state.tables && state.tables.history ? state.tables.history.reduce((m, h) => Math.max(m, Number(h.hist_id) || 0), 0) : 0;
    /* build 50: a save the name at the top may not make is never written (the screens do not offer one) */
    if (state.rightsMode !== 'open' && state.tables && tables.history) {
      const no = ENGINE_RIGHTS.checkSave(state.tables, tables.history.filter(h => h.hist_id > beforeMax), ctx.who, Object.assign({}, state.tables, tables));   /* build 77: the tables after it (the requests it accepts) */
      if (no) { throw new Error('ui writeTables: ' + no.map(x => x.message).join(' · ')); }
    }
    /* test seam (tests/save_log.cjs): every save handed to a check, as it goes (tools/edit_check.js runs each in the database) */
    if (typeof window !== 'undefined' && typeof window.__saveLog === 'function') { window.__saveLog(JSON.stringify({ who: ctx.who, mode: state.rightsMode, before: state.tables, changed: tables })); }
    if (state.online) {
      /* build 56: online, one save in one call (the database checks it and writes all or nothing), then the newest data; a refused save
         loads the newest data too, draws the page again and says why */
      const after = Object.assign({}, state.tables, tables);
      console.log('[ui → online] save: ' + Object.keys(tables).join(', '));
      try { await ONLINE.save(state.tables, after); }
      catch (e) { await guard('ui online reload', reloadOnline); await guard('ui redraw', redraw); throw new Error('ui writeTables: ' + e.message); }
      await reloadOnline();
      drawTabs(false);   /* build 70: Undo on the SOP line follows every save */
      APP_SYNC.afterWrite(tables, beforeMax);
      saidSaved(tables, beforeMax);
      return;
    }
    for (const name in tables) {
      console.log('[ui → store] writeTable ' + name + ': ' + tables[name].length + ' rows');
      await STORE.writeTable(name, tables[name], 'Builder build ' + CONFIG.builder_build + ' (' + ctx.who + ')', ctx.now);
      state.tables[name] = tables[name];
    }
    drawTabs(false);   /* build 70: Undo on the SOP line follows every save */
    APP_SYNC.afterWrite(tables, beforeMax);
    saidSaved(tables, beforeMax);
  }
  /* ---- build 76b (spec/example_forms_76b.md part 5): "Saved 9.5 · Action" under the top bar for 3 seconds, the step's row lit for one ---- */
  function saidSaved(tables, beforeMax) {
    const rows = (tables.history || []).filter(h => Number(h.hist_id) > beforeMax);
    const s = ENGINE_FORMS.savedLine(rows, state.tables);
    if (!s.text) { return; }
    console.log('[ui] ' + s.text);
    let el = $('saved-line');
    if (!el) { document.body.insertAdjacentHTML('beforeend', '<div id="saved-line" class="saved-line" role="status" hidden></div>'); el = $('saved-line'); }
    el.textContent = s.text; el.hidden = false;
    clearTimeout(state.savedTimer);
    state.savedTimer = setTimeout(function () { el.hidden = true; }, 3000);
    /* the page draws the section again after a save: the row is lit on the rows drawn in the next moments, then no more */
    const until = Date.now() + 1000;
    const light = () => { if (Date.now() > until) { return; } for (const k of s.keys) { for (const r of document.querySelectorAll('tr.step-row[data-key="' + k + '"]')) { r.classList.add('lit'); } } };
    for (const ms of [0, 40, 100, 180, 300, 500, 750]) { setTimeout(light, ms); }
    setTimeout(function () { for (const r of document.querySelectorAll('tr.step-row.lit')) { r.classList.remove('lit'); } }, 1050);
  }
  /* picksFor(key) → the pick lists of the step form (build 76b 2.5) for a step of the SOP on the page */
  function picksFor(key) { return ENGINE_FORMS.pickLists(state.tables, state.view.sop.sop_id, state.view.sop.current_rev, key); }
  function needData(place) {
    if (!state.tables) { throw new Error('ui ' + place + ': no data loaded. Pick or open the SOP App folder first.'); }
  }

  /* showHome(): the SOPs page, or Settings when Settings was the page open (build 75: an admin tool run from Settings comes back there) */
  function showHome() { return state.page === 'settings' ? APP_CARDS.showSettings() : showSopList(); }
  async function showSopList() {
    needData('showSopList');
    state.sop_id = null; state.section = null; state.tab = null; state.page = 'sops';
    document.body.classList.remove('tab-flow', 'flow-big');
    if ($('crumb-rest')) { $('crumb-rest').innerHTML = ''; }   /* build 71: the top bar ends at SOPs */
    /* the rows New SOP reads (APP_KICK: the listed SOPs to start) */
    state.sopListRows = ENGINE.sopList({ tables: state.tables, files: state.files }).rows;
    /* build 75 (spec/example_cards_75.md): the SOPs page as cards, the Today strip, Settings (the admin card of build 52 moved there);
       New SOP as before (build 57: online too, for the page that edits) */
    APP_CARDS.show();
  }

  /* saveDraftFile(): build 60 (spec/example_draft_file.md part 8): the open SOP (a copy: under its good version's ID) as a draft file in
     the Downloads folder */
  function saveDraftFile() {
    const d = ENGINE_DRAFT.exportDraft(state.tables, state.sop_id, { on: nowIso().slice(0, 10), by: state.editor + ' (SOP Builder build ' + CONFIG.builder_build + ')' });
    const name = d.sop.sop_id + ' draft.json';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2) + '\n'], { type: 'application/json' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    console.log('[ui] saved ' + name + ': ' + d.sections.length + ' sections, ' + d.steps.length + ' steps');
    if ($('draft-saved')) { $('draft-saved').innerHTML = '<div class="given-note">Saved ' + RENDER.esc(name) + ': ' + d.sections.length + ' sections, ' + d.steps.length + ' steps, ' + d.values_needed.length + ' open Values Needed rows.</div>'; }
  }
  async function showSop(sopId, tab) {
    needData('showSop');
    console.log('[ui → engine] sopView ' + sopId);
    const view = ENGINE.sopView({ tables: state.tables, files: state.files, sop_id: sopId, erp: state.erp || null });
    view.erp = state.erp || null;   /* 88b: the item list and the BOM (the ERP's copy, or a file) */
    console.log('[engine → ui] sopView: ' + view.sections.length + ' sections, ' + view.vn.rows.length + ' Values Needed rows');
    /* build 50: what the name at the top may do here; lock_text = the line of the rights, else the Released line, else null */
    view.rights = rightsOf(sopId);
    view.lock_text = (view.rights && !view.rights.can_change ? view.rights.lock_text : null) || (view.rev ? ENGINE_RELEASE.lockText(view.rev) : null);
    view.read_only = !!(view.rights && view.rights.read_only);
    view.me = state.editor;
    /* build 77 (spec/example_requests_77.md part 2): a main SOP whose revision is not Released takes requests from whoever may change SOPs */
    view.ask = !!(view.rights && view.rights.kind === 'good' && view.ask_open && view.ask_open.ok && !state.viewOnly);
    /* build 77b (spec/example_live_77b.md part 1): a main SOP whose revision is on the floor takes live edits from whoever may change SOPs */
    view.live = !!(view.rights && view.rights.kind === 'good' && view.live_open && view.live_open.ok && !state.viewOnly);
    view.live_line = view.live ? ENGINE_LIVE.liveLockText(view.rev) : null;
    /* build 78b2 (spec/example_rev_78b2.md part 1, guess 144): Samrat or Raj makes the next revision of a main SOP on the floor (Released) */
    const meNow = state.online && state.me ? state.me : { name: state.editor, roles: [] };
    view.next_rev = view.rev && view.rights && view.rights.kind === 'good' && !state.viewOnly ? ENGINE_REQUESTS.nextRevOpen(state.tables, sopId, ENGINE_REQUESTS.approverOf(meNow, !!state.online)) : null;
    view.next_rev_ok = !!(view.next_rev && view.next_rev.ok);
    if (state.sop_id !== sopId) { state.compareAgainst = null; state.flow = null; if (typeof APP_NOTES !== 'undefined') { APP_NOTES.visit(); } }
    view.notes_open = ENGINE_CHART.notesOpen({ tables: state.tables, sop_id: sopId });
    state.sop_id = sopId; state.view = view; state.section = null; state.page = 'sop';
    view.texts_count = APP_TEXTS.list().length;   /* the count on the Texts to check tab (build 40) */
    /* build 71 (spec/example_job4_71.md): the words of the SOP line, the copies of a main SOP, whether a header row opens its form, and
       what the person opened last ("+ details", "+ more fields") */
    /* build 78 (spec/example_batch_78.md part 8): your own copy: its Final change (the rows to send) and your requests waiting on the main SOP */
    view.batch_on = !!(view.copy && view.rev && (!view.rights || view.rights.can_change) && !state.viewOnly && typeof APP_REQUESTS !== 'undefined');
    const cpc = view.batch_on ? APP_REQUESTS.copyCounts(sopId) : null;
    view.line = ENGINE_LINE.sopLine({ sop: view.sop, rev: view.rev, copy: view.copy, rights: view.rights, release: view.release, draft_mode: view.draft_mode,
      floor_rev: view.floor_rev, main_changes: view.main_changes, online: state.online, editing: state.online && !state.viewOnly, who: state.editor,
      requests: cpc ? cpc.waiting : (view.requests ? view.requests.waiting : 0), batch: cpc ? cpc.count : 0,
      asks: typeof APP_REQUESTS !== 'undefined' && !view.copy ? APP_REQUESTS.count() : 0, ask: view.ask,   /* build 77 */
      live: ENGINE_LIVE.liveCounts(state.tables, sopId).live, live_ok: view.live });   /* build 77b: the live edits waiting, the door */
    view.copy_rows = view.copy ? [] : ENGINE_LINE.copyRows(state.tables, sopId, state.editor);
    view.hdr_edit = !!view.rev && !view.lock_text && !state.viewOnly;
    view.details_open = APP_LINE.kept('details'); view.hdr_open = APP_LINE.kept('hdr');
    main().innerHTML = RENDER.sopPage(view);
    if ($('crumb-rest')) { $('crumb-rest').innerHTML = RENDER.crumbRest(view.line); }
    APP_SYNC.wireTags(main());
    APP_LINE.wire();
    if (typeof APP_REQUESTS !== 'undefined') { APP_REQUESTS.wireLine(); }   /* build 77: Final change and the requests door */
    await showTab(tab || 'sections');   /* build 74: an SOP opens on Steps */
  }

  /* ---- the SOP line: pinned tabs and the "☰ All tabs" menu (spec/example_look.md part 5); the pins are kept in this browser ---- */
  const PINS_KEY = 'sopBuilder.tabs.pinned';
  const TAB_IDS = RENDER.TABS.map(t => t[0]);
  function pinsKept() {
    try { const v = window.localStorage.getItem(PINS_KEY); const a = v === null ? null : JSON.parse(v); return Array.isArray(a) ? a : null; } catch (e) { return null; }
  }
  function pinsKeep(list) { try { window.localStorage.setItem(PINS_KEY, JSON.stringify(list)); } catch (e) { /* private window: the pins last this visit */ } }
  function pinned() { return state.pins || pinsKept() || ENGINE_MENUS.DEFAULT_PINS.slice(); }
  /* undoState() → ENGINE_UNDO.undoPlan for the name at the top on the open SOP, or null where the page does not change it (build 70) */
  function undoState() {
    const v = state.view;
    if (!v || !v.rev || v.lock_text || state.viewOnly || !state.tables || !state.sop_id || !state.tables.sops.some(s => s.sop_id === state.sop_id)) { return null; }
    return ENGINE_UNDO.undoPlan(state.tables, state.sop_id, state.editor);
  }
  /* undo(): the last change of the name at the top on this SOP, back; no pop-up (the reason is the undo's own); the same tab again */
  async function undo() {
    needData('undo');
    const ctx = { who: state.editor, now: nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: null };
    console.log('[ui → engine] undoLast ' + state.sop_id + ' by ' + ctx.who);
    const r = ENGINE_UNDO_MAIN.undoLast({ tables: state.tables, sop_id: state.sop_id, ctx: ctx });
    if (r.refusals) { throw new Error('ui undo: ' + r.refusals.map(x => x.message).join(' · ')); }
    console.log('[engine → ui] undoLast: ' + r.label + ', ' + r.new_history.length + ' History rows');
    await writeTables(r.tables, r.ctx);
    await redraw();
  }
  function drawTabs(menuOpen) {
    const box = $('tabs');
    if (!box || !state.view) { return; }
    box.innerHTML = RENDER.tabsLine(state.view, ENGINE_MENUS.topTabs(TAB_IDS, pinned(), state.tab), pinned(), !!menuOpen);
    /* build 70: Undo, drawn with the SOP line (on every tab and after every save); build 71: in the SOP line's actions */
    if ($('undo-slot')) {
      $('undo-slot').innerHTML = RENDER.undoButton(undoState());
      if ($('btn-undo')) { $('btn-undo').onclick = function () { guard('ui undo', undo); }; }
    }
    for (const b of box.querySelectorAll('.tab')) { b.onclick = function () { guard('ui showTab', function () { return showTab(b.dataset.tab); }); }; }
    $('btn-tabs').onclick = function (e) { e.stopPropagation(); drawTabs($('tab-menu').hidden); };
    for (const b of box.querySelectorAll('.tm-open')) { b.onclick = function () { guard('ui showTab', function () { return showTab(b.dataset.tab); }); }; }
    APP_LINE.wireMenu(box);   /* build 71: ☰ Another copy, Delete this copy */
    if ($('tm-more')) { $('tm-more').onclick = function (e) { e.stopPropagation(); const d = $('tm-details'), open = d.hidden; d.hidden = !open; this.textContent = open ? '− details' : '+ details'; this.setAttribute('aria-expanded', open ? 'true' : 'false'); }; }   /* 85b (item 7) */
    for (const b of box.querySelectorAll('.tm-pin')) {
      b.onclick = function (e) {
        e.stopPropagation();
        state.pins = ENGINE_MENUS.pinToggle(TAB_IDS, pinned(), b.dataset.pin);
        pinsKeep(state.pins);
        console.log('[ui] pins: ' + state.pins.join(', '));
        drawTabs(true);
      };
    }
  }
  let menusWired = false;
  function wireMenus() {
    if (menusWired) { return; }
    menusWired = true;
    /* hide only (no redraw): a click on a tab of the SOP line while the menu is open still opens that tab */
    const close = function (e) {
      const m = $('tab-menu');
      if (!m || m.hidden || (e && e.target && e.target.closest && e.target.closest('.tabmenu'))) { return; }
      m.hidden = true;
      if ($('btn-tabs')) { $('btn-tabs').classList.remove('active'); }
    };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(null); } });
  }

  async function showTab(tab) {
    const view = state.view;
    if (!view) { throw new Error('ui showTab: no SOP open'); }
    /* build 75 (spec/example_cards_75.md part 6): every visit of the Flow tab starts with all notes folded (a redraw after a change is no visit) */
    if (tab === 'flow' && state.tab !== 'flow') { APP_NOTES.visit(); }
    state.tab = tab;
    document.body.classList.toggle('tab-flow', tab === 'flow');
    document.body.classList.toggle('flow-big', tab === 'flow' && !!state.flowBig);
    wireMenus();
    drawTabs(false);
    const body = $('tab-body');
    const T = RENDER_TABS;
    switch (tab) {
      case 'header':
        body.innerHTML = RENDER.headerTab(view);
        if ($('btn-new-rev')) { $('btn-new-rev').onclick = function () { guard('ui newRevision', APP_ACTIONS.newRevision); }; }
        APP_COPIES.wire(body);
        APP_SYNC.wireCard(body);
        APP_LISTS.wire(body);
        APP_LINE.wireHeader(body);   /* build 71: + more fields, the copies door, a double-click on a row */
        APP_REQUESTS.marks(body);   /* build 77: the orange marks */
        APP_LIVE.marks(body);   /* build 77b: the live edits' marks */
        break;
      case 'floor':
        body.innerHTML = T.floorTab(view, state.floorWords);
        if ($('btn-floor-details')) { $('btn-floor-details').onclick = function () { state.floorWords = !state.floorWords; guard('ui floorTab', function () { return showTab('floor'); }); }; }
        if ($('btn-floor')) { $('btn-floor').onclick = function () { guard('ui floorCopy', function () { return APP_ACTIONS.openFloorCopy(null); }); }; }
        if ($('btn-floor-on')) { $('btn-floor-on').onclick = function () { guard('ui floorCopy', function () { return APP_ACTIONS.openFloorCopy($('btn-floor-on').dataset.rev); }); }; }
        if ($('btn-draft-save')) { $('btn-draft-save').onclick = function () { guard('ui exportDraft', saveDraftFile); }; }
        await APP_FINAL.wire(body);   /* build 50: the Final PDF line and its button */
        break;
      case 'compare':
        body.innerHTML = T.compareTab(APP_ACTIONS.compareNow(state.compareAgainst));
        /* build 60: a draft file brought in as a copy opens here, with its report on top */
        if (state.kickReport) { body.insertAdjacentHTML('afterbegin', '<div class="given-note kick-report">' + RENDER.esc(state.kickReport) + '</div>'); state.kickReport = null; }
        if ($('cmp-against')) { $('cmp-against').onchange = function (e) { state.compareAgainst = e.target.value; guard('ui compareTab', function () { return showTab('compare'); }); }; }
        break;
      case 'flow': await APP_FLOW.showFlow(); break;
      case 'sections': {
        body.innerHTML = RENDER.sectionsTab(view);
        APP_GU.wireSteps(body);   /* build 78d3 (F2) */
        for (const b of body.querySelectorAll('.section-btn')) {
          b.onclick = function () { guard('ui showSection', function () { return showSection(Number(b.dataset.section)); }); };
        }
        /* build 74 (spec/example_say_once_74.md part 1): Steps opens at the section last opened on this SOP while the page is open, else
           at section 3, else at the first section */
        const nums = view.sections.map(x => x.section), want = state.lastSection[view.sop.sop_id];
        const first = nums.indexOf(want) >= 0 ? want : (nums.indexOf(3) >= 0 ? 3 : nums[0]);
        if (first !== undefined) { await showSection(first); }
        break;
      }
      case 'vn':
        const nos = {};
        for (const x of state.tables.steps) { if (x.sop_id === view.sop.sop_id && x.rev === view.sop.current_rev) { nos[x.key] = x.step_no; } }
        body.innerHTML = T.vnTab(view, state.vnFilter, state.editor, nos);
        $('vn-state').onchange = function (e) { state.vnFilter.state = e.target.value; guard('ui vnTab', function () { return showTab('vn'); }); };
        $('vn-section').onchange = function (e) { state.vnFilter.section = e.target.value.trim(); guard('ui vnTab', function () { return showTab('vn'); }); };
        $('vn-mine').onchange = function (e) { state.vnFilter.mine = e.target.checked; guard('ui vnTab', function () { return showTab('vn'); }); };
        /* build 74 (spec/example_say_once_74.md part 3): the row is the button (a click or Enter opens Give the value under it); the
           step numbers are links to the step's card; "70 steps ▸" shows the list in place */
        for (const r of body.querySelectorAll('tr.vn-row.can-give')) {
          const go = function () { guard('ui showGive', function () { return APP_ACTIONS.showGive(r.dataset.vn); }); };
          r.onclick = function (e) { if (!e.target.closest('a, button, input, select, textarea, .give-form')) { go(); } };
          r.onkeydown = function (e) { if (e.key === 'Enter' && e.target === r) { e.preventDefault(); go(); } };
        }
        /* build 76c (H3): Merge on a row that asks an older row's ask */
        for (const b of body.querySelectorAll('.btn-vn-merge')) {
          b.onclick = function (e) { e.stopPropagation(); guard('ui mergeValue', function () { return APP_ACTIONS.mergeValue(b.dataset.keep, b.dataset.drop); }); };
        }
        for (const b of body.querySelectorAll('.steps-more')) {
          b.onclick = function (e) { e.stopPropagation(); const l = b.nextElementSibling; l.hidden = !l.hidden; b.textContent = (l.hidden ? '' : '− ') + b.dataset.n + ' steps' + (l.hidden ? ' ▸' : ''); };
        }
        wireStepLinks(body);
        if (state.givenNote) { body.insertAdjacentHTML('afterbegin', state.givenNote); state.givenNote = null; APP_ACTIONS.wireGotoSteps(body); }
        APP_REQUESTS.marks(body);   /* build 77: the orange marks */
        APP_LIVE.marks(body);   /* build 77b: the live edits' marks */
        break;
      case 'safety': body.innerHTML = T.safetyTab(view); APP_LISTS.wire(body); break;
      case 'materials': body.innerHTML = T.materialsTab(view); APP_LISTS.wire(body); break;
      case 'glossary':
        /* build 78d3 (F4): the words of this SOP the Glossary lacks */
        body.innerHTML = T.glossaryTab(view, state.glossaryFind, view.rev ? ENGINE.glossaryGapsOf({ tables: state.tables, sop_id: view.sop.sop_id, rev: view.rev.rev }) : [], !!state.glGapsOpen);
        APP_GU.wireGlossary(body);
        $('gl-find').oninput = function (e) { state.glossaryFind = e.target.value; guard('ui glossaryTab', function () { return showTab('glossary'); }); };
        $('gl-find').focus(); $('gl-find').setSelectionRange(state.glossaryFind.length, state.glossaryFind.length);
        APP_LISTS.wire(body);
        break;
      case 'gauges': body.innerHTML = T.gaugesTab(view); APP_LISTS.wire(body); break;
      case 'defects': body.innerHTML = T.defectsTab(view); APP_LISTS.wire(body); break;   /* build 79c2 */
      case 'pictures':
        await loadPictureUrls(view.pictures);
        body.innerHTML = T.picturesTab(view, state.pictureUrls);
        break;
      case 'examples': body.innerHTML = T.examplesTab(view); APP_LISTS.wire(body); break;
      case 'release': {
        view.today = nowIso().slice(0, 10); view.editor = state.editor;
        /* build 59: online, the login signs as itself; who may check, approve and release (spec/example_edit_online.md part 11.3) */
        view.sign_state = state.online && state.me && view.rev ? ENGINE_RELEASE.signState(view.rev, state.me) : null;
        /* the Accept ticks and reasons stay while the page is open (example_release.md part 8.3), per SOP and revision; build 74b
           (spec/example_to_release_74b.md part 4): so do the open Accept boxes */
        const keepKey = view.sop.sop_id + '|' + view.sop.current_rev;
        const kept = state.accepts[keepKey] || (state.accepts[keepKey] = {});
        const ro = state.relOpen[keepKey] || (state.relOpen[keepKey] = { acceptOpen: false });
        body.innerHTML = T.releaseTab(view, kept, { acceptOpen: ro.acceptOpen, walkOpen: false, words: state.relWords, partsOpen: state.relParts });
        /* build 76 (spec/example_folded_76.md part 5): ▸ shows a line's items under it (the safety items), kept while the page is open */
        for (const b of body.querySelectorAll('.btn-rel-parts')) {
          b.onclick = function () {
            const open = !state.relParts[b.dataset.item]; state.relParts[b.dataset.item] = open;
            const l = b.closest('.rel-line').querySelector('.rel-parts-list'); if (l) { l.hidden = !open; }
            b.textContent = open ? '▾' : '▸'; b.setAttribute('aria-expanded', open ? 'true' : 'false');
          };
        }
        const lines = (view.release && view.release.lines) || [];
        const grey = function () { const b = $('btn-release'); if (b) { b.classList.toggle('grey', T.relGrey(lines, kept)); } };
        const keep = function (no) { kept[no] = { on: $('acc-tick-' + no).checked, reason: $('acc-reason-' + no).value }; grey(); };
        for (const t of body.querySelectorAll('.acc-tick')) { t.onchange = function () { keep(t.dataset.no); }; }
        for (const r of body.querySelectorAll('.acc-reason')) { r.oninput = function () { keep(r.dataset.no); }; }
        /* the name of a sign: online the login's (build 59), on the PC the one picked from the list; the date: online today, one line with
           the name (build 70, spec/example_job1_70.md part 1), on the PC the date box */
        const signName = id => (view.sign_state ? state.me.name : $(id).value);
        const signDate = id => ($(id) ? $(id).value : nowIso().slice(0, 10));
        if ($('btn-sign-checked')) { $('btn-sign-checked').onclick = function () { guard('ui sign', function () { return APP_ACTIONS.sign('checked', signName('sg-check-name'), signDate('sg-check-date')); }); }; }
        if ($('btn-sign-approved')) { $('btn-sign-approved').onclick = function () { guard('ui sign', function () { return APP_ACTIONS.sign('approved', signName('sg-appr-name'), signDate('sg-appr-date')); }); }; }
        if ($('btn-walk')) { $('btn-walk').onclick = function () { guard('ui walk', APP_ACTIONS.addWalk); }; }
        if ($('btn-release')) { $('btn-release').onclick = function () { guard('ui release', APP_ACTIONS.release); }; }
        if ($('btn-accept')) { $('btn-accept').onclick = function () { ro.acceptOpen = true; guard('ui accept', function () { return showTab('release'); }); }; }
        if ($('btn-walk-open')) {
          $('btn-walk-open').onclick = function () { const f = body.querySelector('.walk-form'); $('btn-walk-open').remove(); if (f) { f.hidden = false; } $('wk-walked').focus(); };
        }
        if ($('btn-rel-details')) {
          $('btn-rel-details').onclick = function () {
            state.relWords = !state.relWords; const w = body.querySelector('.rel-words'); if (w) { w.hidden = !state.relWords; }
            for (const n of body.querySelectorAll('.sign-note')) { n.hidden = !state.relWords; }   /* build 76: the sign notes go with "+ details" */
            this.textContent = state.relWords ? '− details' : '+ details'; this.setAttribute('aria-expanded', state.relWords ? 'true' : 'false');
          };
        }
        for (const a of body.querySelectorAll('a.rel-go')) {
          a.onclick = function (e) { e.preventDefault(); guard('ui relGo', function () { return relGo(a.dataset.go, a.dataset.section, a.dataset.key); }); };
        }
        wireStepLinks(body);
        break;
      }
      case 'texts': APP_TEXTS.tab(body); break;
      case 'requests': await APP_REQUESTS.tab(body); break;   /* build 77 (spec/example_requests_77.md part 6) */
      case 'routing': body.innerHTML = T.routingTab(view); break;
      case 'revisions': body.innerHTML = T.revisionsTab(view); break;
      case 'history': {
        /* build 74 (spec/example_say_once_74.md part 5): in words, newest 20, "+ n more", "+ details" for the raw columns */
        body.innerHTML = T.historyTab(view, { more: state.histMore, details: state.histDetails, steps: state.tables.steps });
        if ($('btn-hist-more')) { $('btn-hist-more').onclick = function () { state.histMore = true; guard('ui historyTab', function () { return showTab('history'); }); }; }
        $('btn-hist-details').onclick = function () { state.histDetails = !state.histDetails; guard('ui historyTab', function () { return showTab('history'); }); };
        break;
      }
      default: throw new Error('ui showTab: unknown tab "' + tab + '"');
    }
  }

  async function loadPictureUrls(pictures) {
    if (!STORE.canReadFiles()) { return; }
    for (const p of pictures) {
      if (state.pictureUrls[p.file] === undefined) {
        console.log('[ui → store] fileURL ' + p.file);
        state.pictureUrls[p.file] = await STORE.fileURL(p.file);
      }
    }
  }

  /* showSection(section, openKey): the section's card and rows under the section buttons (build 74, spec/example_say_once_74.md part 2);
     openKey: a step whose card opens under its row, null for none, undefined for the one open before on this SOP */
  async function showSection(section, openKey) {
    const sop = state.view.sop;
    if (openKey !== undefined) { state.secOpen[sop.sop_id] = openKey; }
    const input = { tables: state.tables, files: state.files || [], sop_id: sop.sop_id, rev: sop.current_rev, section: section };
    console.log('[ui → engine] sectionView ' + sop.sop_id + ' ' + sop.current_rev + ' section ' + section);
    const view = ENGINE.sectionView(input);
    console.log('[engine → ui] sectionView: ' + (view && view.steps ? view.steps.length : '?') + ' steps');
    if (!view || !view.section || !Array.isArray(view.steps)) { throw new Error('ui showSection: the engine returned no section view'); }
    const rt = rightsOf(sop.sop_id);
    if (rt && !rt.can_change) { view.sop.lock_text = rt.lock_text; view.sop.read_only = rt.read_only; }
    state.section = section;
    state.lastSection[sop.sop_id] = section;
    state.sectionSteps = view.steps;
    const vnById = {};
    for (const v of state.view.vn.rows) { vnById[v.vn_id] = v; }
    const openKey2 = view.steps.some(x => x.key === state.secOpen[sop.sop_id]) ? state.secOpen[sop.sop_id] : null;
    $('section-view').innerHTML = RENDER_SECTION.sectionView(view, vnById, openKey2, { secOpen: !!state.secDetails[sop.sop_id], secMore: !!state.secMore[sop.sop_id], cardMore: state.cardMore, ask: !!state.view.ask, live: !!state.view.live });
    for (const b of main().querySelectorAll('.section-btn')) { b.classList.toggle('active', Number(b.dataset.section) === section); }
    /* a click on a row (not on its tick, a button or a link) opens its card under it; a second click closes it; the ticks stay */
    for (const tr of $('section-view').querySelectorAll('tr.step-row')) {
      tr.onclick = function (e) {
        if (e.target.closest('input, button, a, select, textarea, label')) { return; }
        guard('ui stepCard', function () { return toggleCard(tr.dataset.key); });
      };
    }
    /* build 76 (part 1): the section's title opens or shuts its details, kept for this SOP while the page is open */
    if ($('sec-name')) {
      $('sec-name').onclick = function () {
        const open = !state.secDetails[sop.sop_id];
        state.secDetails[sop.sop_id] = open;
        $('sec-box').hidden = !open;
        $('sec-name').setAttribute('aria-expanded', open ? 'true' : 'false');
        $('sec-name').textContent = $('sec-name').textContent.replace(/[▸▾]$/, open ? '▾' : '▸');
        console.log('[ui] section details ' + (open ? 'open' : 'shut'));
      };
    }
    /* build 76 (part 4): Delete step from the card's button row: the Delete form of the Flow tab under the card */
    for (const b of $('section-view').querySelectorAll('.btn-del')) {
      b.onclick = function () { guard('ui deleteStepForm', function () { return openDeleteStep(b.dataset.key); }); };
    }
    const door = $('section-view').querySelector('.vn-door');
    if (door) {
      door.onclick = function (e) {
        e.preventDefault();
        state.vnFilter = { state: 'open', section: door.dataset.section, mine: false };
        guard('ui vnTab', function () { return showTab('vn'); });
      };
    }
    const images = {};
    for (const st of view.steps) { images[st.key] = st.images; }
    APP_PHOTOS.wire($('section-view'), images);
    for (const b of $('section-view').querySelectorAll('.btn-edit')) {
      b.onclick = function () { guard('ui showEdit', function () { return APP_ACTIONS.showEdit(b.dataset.key); }); };
    }
    for (const b of $('section-view').querySelectorAll('.btn-add')) {
      b.onclick = function () { guard('ui showAdd', function () { return APP_ACTIONS.showAdd(Number(b.dataset.section), b.dataset.after || null, b.dataset.kind); }); };
    }
    for (const b of $('section-view').querySelectorAll('.btn-split')) {
      b.onclick = function () { guard('ui showSplit', function () { return APP_ACTIONS.showSplit(b.dataset.key); }); };
    }
    if ($('btn-club')) { $('btn-club').onclick = function () { guard('ui clubTicked', APP_ACTIONS.clubTicked); }; }
    APP_LISTS.wireGu($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });
    APP_LISTS.wireHi($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });   /* 84c */
    APP_LISTS.wireGuSection($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });   /* build 76b */
    APP_LISTS.wireFloor($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });   /* 84h */
    APP_PHOTOS.wireAdd($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });
    APP_PICTURES.wireAdd($('section-view'), async function (r, ctx) { await writeTables(r.tables, ctx); await refreshSection(null); });
    for (const b of $('section-view').querySelectorAll('.btn-move')) {
      b.onclick = function () { guard('ui moveStep', function () { return APP_ACTIONS.moveStep(b.dataset.key, b.dataset.dir); }); };
    }
    /* a right-click on a row of a step card edits only that row (example_flow.md part 20, build 35) */
    APP_FIELD.wire($('section-view'), { lockText: view.sop.lock_text, ask: !!state.view.ask, cardOf: k => view.steps.find(s => s.key === k) || null, openFull: k => APP_ACTIONS.showEdit(k),
      done: async function (r, ctx, k, row) { await writeTables(r.tables, ctx); await refreshSection(null); APP_FIELD.reveal(k, row); } });
    /* build 58: the red and blue marks on the step cards of a copy (spec/example_edit_online.md part 10) */
    APP_MARKS.draw($('section-view'), state.tables, sop.sop_id);
    APP_REQUESTS.marks($('section-view'));   /* build 77: the orange marks of the requests */
    APP_LIVE.marks($('section-view'));   /* build 77b: the marks of the live edits, the old value on the card row */
    APP_WRITE.wire(section);   /* build 78d: Write fast, the box at the end of the section */
    if (typeof APP_KEYS !== 'undefined') { APP_KEYS.paint(); }   /* build 78d2 (C5): the selected row */
  }

  /* openDeleteStep(key): the Delete form (ui/render_flow_forms.js, build 40) under the step's card on Steps; Delete through the Reason
     pop-up (ENGINE_CHART.retireStep: the Key is kept as retired), Cancel takes the form away (build 76, spec/example_folded_76.md part 4) */
  function openDeleteStep(key) {
    const sop = state.view.sop;
    const step = state.sectionSteps.find(s => s.key === key);
    if (!step) { throw new Error('ui deleteStep: no step ' + key + ' on this section'); }
    if ($('retire-step-form') || $('edit-form') || $('field-form')) { throw new Error('ui deleteStep: finish or cancel the open form first'); }
    $('del-' + key).innerHTML = RENDER_FLOW_FORMS.retireStepForm(step);
    $('btn-rt-cancel').onclick = function () { $('del-' + key).innerHTML = ''; };
    $('btn-rt-retire').onclick = function () {
      guard('ui deleteStep', function () {
        return APP_FLOW.change((String(step.step_no).split('.').length > 2 ? 'Delete sub-step ' : 'Delete step ') + step.step_no,
          ctx => ENGINE_CHART.retireStep({ tables: state.tables, sop_id: sop.sop_id, key: key, ctx: ctx }),
          async function (r, ctx) {
            console.log('[engine → ui] retireStep ' + key + ': ' + r.new_history.length + ' History rows');
            await writeTables(r.tables, ctx);
            state.secOpen[sop.sop_id] = null;
            await refreshSection(null);
          }, refs => RENDER_EDIT.showRefusals($('retire-step-form'), refs.map(x => (x.field === 'retire' ? Object.assign({}, x, { field: 'form' }) : x))));
      });
    };
  }

  /* toggleCard(key): the step's card opens under its row, or closes when it is the open one; the ticked club boxes stay ticked */
  async function toggleCard(key) {
    const sop = state.view.sop;
    const ticked = Array.from($('section-view').querySelectorAll('.club-tick')).filter(x => x.checked).map(x => x.dataset.key);
    const next = state.secOpen[sop.sop_id] === key ? null : key;
    state.secSel = state.secSel || {};
    state.secSel[sop.sop_id] = key;   /* build 78d2 (C5): a click selects the row as ↓ ↑ do */
    console.log('[ui] step card ' + (next ? 'open ' + next : 'closed'));
    await showSection(state.section, next);
    for (const k of ticked) { const b = $('section-view').querySelector('.club-tick[data-key="' + k + '"]'); if (b) { b.checked = true; } }
  }
  /* openStepCard(key): the Steps view at the step's section with its card open (the search box, the step links, Edit from elsewhere) */
  async function openStepCard(key) {
    const sop = state.view.sop;
    const step = state.tables.steps.find(x => x.key === key && x.sop_id === sop.sop_id && x.rev === sop.current_rev);
    if (!step) { throw new Error('ui openStepCard: no step ' + key + ' in ' + sop.sop_id + ' ' + sop.current_rev); }
    if (state.tab !== 'sections') { state.lastSection[sop.sop_id] = step.section; state.secOpen[sop.sop_id] = key; await showTab('sections'); }
    else { await showSection(step.section, key); }
    const card = $('step-' + key);
    if (card && card.scrollIntoView) { card.scrollIntoView({ block: 'nearest' }); }
  }
  /* relGo(go, section): a link of the To release list (build 74b, spec/example_to_release_74b.md part 2) */
  async function relGo(go, section, key) {
    const sop = state.view.sop;
    if (go === 'vn-open') { state.vnFilter = { state: 'open', section: '', mine: false }; return showTab('vn'); }   /* build 85: no blocks filter */
    if (go === 'gu') { state.lastSection[sop.sop_id] = Number(section); return showTab('sections'); }
    if (go === 'gu-draft') { return key ? openStepCard(key) : (state.lastSection[sop.sop_id] = Number(section), showTab('sections')); }   /* build 75: the first draft */
    if (go === 'safety' || go === 'floor') { return showTab(go); }
    throw new Error('ui relGo: unknown link "' + go + '"');
  }
  /* wireStepLinks(root): a.step-link[data-key] opens the step's card on Steps */
  function wireStepLinks(root) {
    for (const a of root.querySelectorAll('a.step-link')) {
      a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); guard('ui stepLink', function () { return openStepCard(a.dataset.key); }); };
    }
  }

  async function refreshSection(scrollKey) {
    const sop = state.view.sop;
    const section = state.section;
    await showSop(sop.sop_id, 'sections');
    if (state.section !== section) { await showSection(section); }
    const card = $('step-' + scrollKey);
    if (card) { card.scrollIntoView(); }
  }

  async function openFile(relPath) {
    if (!relPath) { throw new Error('ui openFile: no file'); }
    if (!STORE.canReadFiles()) { throw new Error('ui openFile: files open only when the SOP App folder is open (' + relPath + ')'); }
    if (!(await STORE.fileExists(relPath))) { throw new Error('ui openFile: ' + relPath + ' does not exist'); }
    window.open(await STORE.fileURL(relPath), '_blank');
  }

  /* ---- build 52: the page inside the Freezigo app (spec/example_online.md part 6) ---- */
  /* startOnline(): the login of the Freezigo app on this browser, then every table and file from the ERP's Supabase; view only, but
     build 56: a login with the edit role edits once switch day has come (ENGINE_ONLINE.editRights; spec/example_edit_online.md) */
  async function startOnline() {
    state.online = true;
    state.viewOnly = true;
    document.body.classList.add('online', 'view-only');
    main().innerHTML = '<p class="muted">Loading the SOPs …</p>';
    const sess = await guard('ui online session', ONLINE.session);
    if (!sess) { state.me = null; drawTopBar(); main().innerHTML = RENDER.loginFirst(CONFIG); return; }
    await guard('ui online load', async function () {
      state.me = await ONLINE.me(sess);
      console.log('[online → ui] ' + state.me.name + ' (' + (state.me.sop ? state.me.roles.join(', ') : 'not one of the SOP people') + ')');
      state.editor = state.me.name;
      if (!state.me.sop) { drawTopBar(); main().innerHTML = RENDER.noAccess(); return; }   /* build 53: only the SOP people read (Samrat "2. b") */
      /* build 56: the login edits once switch day has come and it has the edit role; else view only, with the line of the login */
      state.switch = ENGINE_ONLINE.switchState(await ONLINE.masterRow());   /* build 57: who switched, and when */
      state.master = state.switch.master;
      const er = ENGINE_ONLINE.editRights(state.me, state.master);
      /* build 69 (spec/example_people_69.md part 6): a database of another data layout: view only, read with the fields this page does
         not know left out */
      state.contractLine = ENGINE_ONLINE.contractLine(await ONLINE.dbContract());
      state.viewOnly = !er.can_edit || !!state.contractLine;
      state.viewLine = state.contractLine || er.line;
      document.body.classList.toggle('view-only', state.viewOnly);
      document.body.classList.toggle('online-edit', !state.viewOnly);
      console.log('[online → ui] master ' + state.master + ': ' + (state.viewOnly ? 'view only' : 'editing online'));
      if (state.contractLine) { console.log('[online → ui] ' + state.contractLine); }
      const data = await ONLINE.loadAll(!!state.contractLine);
      state.fileUrls = data.files;
      STORE.useOnline(data, { edit: !state.viewOnly, maxNo: ONLINE.maxNo, putFile: ONLINE.putFile });
      state.tables = await STORE.readAll();
      state.files = await STORE.listFiles(CONFIG.photos_dir);
      state.pictureUrls = {};
      /* 88b (FROM_UI_CHAT_18DEC 2 a and c): the ERP's item and BOM copies; none (no ERP): a file loaded on this PC, else no list */
      state.erp = await ONLINE.erpLists().catch(e => { console.log('[online] item list: ' + e.message); return null; });
      if (!state.erp || !state.erp.items) { state.erp = APP_ITEMS.fromFile() || state.erp; }
      drawTopBar();
      await showHome();
    });
    if (!state.signOutWired) {
      state.signOutWired = true;
      ONLINE.onSignedOut(function () { state.tables = null; state.me = null; drawTopBar(); main().innerHTML = RENDER.loginFirst(CONFIG); });
    }
  }

  /* build 57: the files the page knows now (from the start, and the ones it put online since), with their links */
  const STORE_FILES = () => Object.assign({}, state.fileUrls || {}, STORE.fileLinks ? STORE.fileLinks() : {});
  /* build 56: reloadOnline() → the newest tables from the database (after a save, or a refused one); the links to the files stay */
  async function reloadOnline() {
    const d = await ONLINE.loadTables(!!state.contractLine);
    STORE.useOnline({ tables: d.tables, files: STORE_FILES() }, { edit: !state.viewOnly, maxNo: ONLINE.maxNo, putFile: ONLINE.putFile });
    state.tables = await STORE.readAll();
    console.log('[online → ui] newest data: ' + Object.keys(state.tables).length + ' tables');
  }
  /* redraw(): the page again on the newest data: the SOP and tab open (the section too), else the SOP list */
  async function redraw() {
    if (!state.sop_id) { return showHome(); }
    const id = state.sop_id, tab = state.tab, section = state.section;
    if (!state.tables.sops.some(s => s.sop_id === id)) { return showSopList(); }
    await showSop(id, tab);
    if (section !== null && section !== undefined && tab === 'sections') { await showSection(section); }
  }

  /* build 73 (spec/example_fix_73.md part 1): on the Freezigo site the page joins the SOP Builder's own service worker (sw_sop.js, scope
     /sop/, no files held), so the Freezigo app's worker no longer sends an open SOP Builder page away when a new Freezigo build goes live.
     Not awaited: the page starts as before; a browser without service workers starts as before too */
  function joinOwnWorker() {
    try {
      if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) { return; }
      navigator.serviceWorker.register('sw_sop.js', { scope: './' }).catch(function (e) { console.log('[ui] own service worker: ' + e.message); });
    } catch (e) { console.log('[ui] own service worker: ' + e.message); }
  }

  async function start() {
    if (CONFIG.online && CONFIG.online.site) {
      ERRORS.install(); console.log('[ui] ' + CONFIG.app_name + ' build ' + CONFIG.builder_build + ' online');
      joinOwnWorker();
      return startOnline();
    }
    ERRORS.install();
    state.editor = editorKept() || SETS.editor[0];
    state.folderName = await guard('ui rememberedFolder', STORE.rememberedFolderName);
    drawTopBar();
    main().innerHTML = '<p class="muted">Pick the SOP App folder (D:\\Claude\\Projects\\SOP App) once. Next time click Open folder.</p>';
    console.log('[ui] ' + CONFIG.app_name + ' build ' + CONFIG.builder_build + ' ready');
  }

  /* build 76 (spec/example_folded_76.md parts 1, 2 and 4): "+ n more" of a section's details and of a step card (Steps and Flow), kept
     while the page is open; "Add ▾" opens its list under it, a click elsewhere or Esc shuts every list */
  const shutMenus = except => { for (const m of document.querySelectorAll('.add-menu')) { if (m !== except) { m.hidden = true; } } };
  document.addEventListener('click', function (e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) { return; }
    const menuBtn = t.closest('.btn-add-menu');
    if (menuBtn) {
      const m = menuBtn.parentNode.querySelector('.add-menu');
      shutMenus(m);
      if (m) { m.hidden = !m.hidden; }
      return;
    }
    if (t.closest('.add-menu')) { setTimeout(() => shutMenus(null), 0); return; }
    shutMenus(null);
    const more = t.closest('.btn-sec-more, .btn-card-more');
    if (!more) { return; }
    const sec = more.classList.contains('btn-sec-more');
    const box = sec ? more.closest('.sec-box, .sec-details') : more.closest('.step-card');
    const rows = box ? box.querySelectorAll(sec ? 'tr.sec-more' : 'tr.kv-more:not(.kv-empty)') : [];
    const show = !!rows.length && rows[0].hidden;
    for (const r of rows) { r.hidden = !show; }
    more.textContent = (show ? '− ' : '+ ') + more.dataset.n + ' more';
    if (sec) { if (state.sop_id) { state.secMore[state.sop_id] = show; } } else { state.cardMore = show; }
    console.log('[ui] ' + (sec ? 'section' : 'card') + ' more ' + (show ? 'shown' : 'hidden'));
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { shutMenus(null); } });

  /* build 76b (spec/example_forms_76b.md 2.6): the lines under a box of a step form while typing; never a refusal */
  document.addEventListener('input', function (e) {
    const t = e.target, form = t && t.closest ? t.closest('form[data-typing]') : null;
    if (!form || !t.name || !state.view || !state.view.sop) { return; }
    const box = form.querySelector('.typing[data-for="' + t.name + '"]');
    if (!box) { return; }
    const sop = state.view.sop;
    const nos = state.tables.steps.filter(s => s.sop_id === sop.sop_id && s.rev === sop.current_rev).map(s => s.step_no);
    const secs = state.tables.sections.filter(s => s.sop_id === sop.sop_id && s.rev === sop.current_rev).map(s => s.section);
    const lines = ENGINE_FORMS.typingChecks(t.name, t.value, nos, secs);
    box.innerHTML = lines.map(l => '<span' + (l.red ? ' class="red"' : '') + '>' + RENDER.esc(l.text) + '</span>').join(' · ');
    box.classList.toggle('red', lines.some(l => l.red));
  });
  /* build 78d2 (D1, D2): "+ all fields" on the step form and "+ more fields" on the section form; a step form's Type Reading shows Min,
     Max and Unit at the first level */
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('.btn-all-fields') : null;
    if (b) { RENDER_EDIT.toggleAll(b); }
  });
  document.addEventListener('change', function (e) {
    const t = e.target;
    if (!t || t.name !== 'f-step_type') { return; }
    const form = t.closest('form');
    if (form) { form.classList.toggle('is-reading', t.value === 'Reading'); }
  });
  /* build 76b (M): "/" puts the cursor in the search box, unless the cursor is in a box already */
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) { return; }
    const t = e.target, tag = t && t.tagName ? t.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) { return; }
    const box = $('sop-find');
    if (!box) { return; }
    e.preventDefault();
    box.focus(); box.select();
  });

  /* build 74 (spec/example_say_once_74.md part 2.4): "+ n empty fields" on a step card (Steps and Flow) shows the card's empty rows, so a
     right-click or a double-click fills them in place; a second click hides them */
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('.btn-empty-rows') : null;
    if (!b) { return; }
    const card = b.closest('.step-card');
    const rows = card ? card.querySelectorAll('tr.kv-empty') : [];
    const show = rows.length && rows[0].hidden;
    for (const r of rows) { r.hidden = !show; }
    b.textContent = (show ? '− ' : '+ ') + b.dataset.n + (b.dataset.n === '1' ? ' empty field' : ' empty fields');
    console.log('[ui] empty fields ' + (show ? 'shown' : 'hidden'));
  });

  /* the actions (edit, add, club, split, move, give, sign, walk, release, new revision, floor copy) live in ui/app_actions.js;
     APP keeps their names so callers and checks see one object */
  const ACT = ['showEdit', 'saveEdit', 'showAdd', 'saveAdd', 'clubTicked', 'showSplit', 'splitNow', 'moveStep', 'showGive', 'saveGive',
    'newRevision', 'sign', 'addWalk', 'release', 'floorHtml', 'openFloorCopy', 'compareNow', 'wireGotoSteps'];
  const api = { start, startOnline, state, loadTables, showSopList, showSop, showTab, showSection, refreshSection, openStepCard, toggleCard, wireStepLinks, openFile, guard, nowIso, writeTables, rightsOf, lockOn, picksFor, el: $, main };
  for (const name of ACT) { api[name] = function () { return APP_ACTIONS[name].apply(null, arguments); }; }
  return api;
})();
