/* SOP Builder: the SOPs page of build 75 (spec/example_cards_75.md parts 1 to 4): show (the cards, the Today strip, the New SOP card),
   its clicks (a product, a card, a line, the plus lines, a Today count and its lines), Change photo (take a photo or pick a step photo;
   the reason as for a header change; a new file put in source/Photos, never over one; ENGINE.setCardPhoto), New copy, and the Settings
   page (the builds, the data layout, the counts, "+ details", the admin tools of build 73 for an admin). What is open stays while the
   page is open; nothing is kept in the browser. Classic script (global APP_CARDS); loaded after ui/app.js and ui/app_photos.js. */
const APP_CARDS = (function () {
  const $ = APP.el, esc = RENDER.esc, state = APP.state, guard = APP.guard;
  const ui = { openProducts: {}, openCards: {}, othersOpen: {}, plusOpen: {}, todayOpen: null, photoFor: null, settingsDetails: false, kickOpen: false, find: '' };
  const me = () => ({ name: state.editor || (state.me && state.me.name) || '', roles: state.me && Array.isArray(state.me.roles) ? state.me.roles : [] });
  const canEdit = () => !state.viewOnly && (!state.online || me().roles.indexOf('edit') >= 0);
  const main = () => APP.main();
  let view = null, today = [];

  function show() {
    view = ENGINE.sopCards({ tables: state.tables, files: state.files || [], me: me().name });
    today = ENGINE.todayCounts({ tables: state.tables, me: me(), now: APP.nowIso() });   /* build 77: now, for Declined (the last 7 days) */
    if (ui.todayOpen && !today.some(x => x.kind === ui.todayOpen)) { ui.todayOpen = null; }
    console.log('[engine → ui] sopCards: ' + view.totals.built + ' cards, ' + view.totals.listed + ' listed, ' + view.totals.retired + ' retired; today: ' +
      (today.length ? today.map(x => x.label + ' ' + x.count).join(', ') : 'nothing'));
    main().innerHTML = RENDER_CARDS.page(view, today, Object.assign({}, ui, { canEdit: canEdit(), kick: !state.viewOnly }));
    if (!state.viewOnly && ui.kickOpen) { APP_KICK.draw(); }   /* New SOP: its card behind the button (plan row 75, the drawing of 27 Nov) */
    wire();
    photos(main());
    if (ui.photoFor && $('card-photo-slot')) { openPhotoForm(ui.photoFor); }
    recordings();
  }
  /* build 84f (FROM_UI_CHAT_15DEC 3 a): the recordings sent from the floor, online only, for the four (edit or approve); the table's own rule
     shows none to anyone else; a database without the table (before the step of 84f) shows nothing */
  let recRows = null;
  function recordings() {
    const slot = $('rec-slot');
    if (!slot || !state.online || typeof ONLINE === 'undefined' || typeof ENGINE_RECORD === 'undefined') { return; }
    if (recRows) { slot.innerHTML = RENDER_CARDS.recordings(recRows); }
    ONLINE.clientOf().from('sop_recordings').select('rec_id, name, product, made_by, status, sections, step_count, open_count, sop_id').range(0, 199).then(function (r) {
      if (r.error) { console.log('[ui] recordings: ' + r.error.message + ' (none shown)'); return; }
      recRows = ENGINE_RECORD.rcPcRows(r.data || []);
      const s2 = $('rec-slot'); if (s2) { s2.innerHTML = RENDER_CARDS.recordings(recRows); }
      console.log('[engine → ui] recordings from the floor: ' + recRows.length);
    }, function (e) { console.log('[ui] recordings: ' + (e && e.message) + ' (none shown)'); });
  }
  /* the card photos and the small images of the form, by file name (APP_PHOTOS.load: the file store or the folder) */
  function photos(root) {
    for (const el of root.querySelectorAll('[data-photo]')) {
      APP_PHOTOS.load({ name: el.dataset.photo }).then(function (r) {
        if (r.url) { el.innerHTML = '<img src="' + esc(r.url) + '" alt="' + esc(el.dataset.photo) + '">'; el.classList.remove('none'); }
        else if (el.classList.contains('card-photo')) { el.classList.add('none'); el.innerHTML = 'Photo to take'; el.title = el.dataset.photo + ' ' + r.why; }
      });
    }
  }
  function redraw(fn) { return function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } guard('ui sopCards', function () { fn.apply(null, arguments); return show(); }); }; }
  function wire() {
    for (const b of main().querySelectorAll('.prod-head')) {
      b.onclick = redraw(() => { const code = b.dataset.prod; ui.openProducts[code] = b.getAttribute('aria-expanded') !== 'true'; console.log('[ui] product ' + code + (ui.openProducts[code] ? ' opened' : ' folded')); });
    }
    for (const f of main().querySelectorAll('.card-face')) {
      f.onclick = redraw(() => { const id = f.dataset.sop; ui.openCards[id] = !ui.openCards[id]; if (!ui.openCards[id] && ui.photoFor === id) { ui.photoFor = null; } console.log('[ui] card ' + id + (ui.openCards[id] ? ' opened' : ' folded')); });
    }
    for (const a of main().querySelectorAll('.sop-link')) {
      a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); guard('ui showSop', () => APP.showSop(a.dataset.sop, 'sections')); };   /* build 74: opens on Steps */
    }
    for (const b of main().querySelectorAll('.copies-more')) { b.onclick = redraw(() => { ui.othersOpen[b.dataset.sop] = true; }); }
    for (const kind of ['listed', 'retired']) {
      for (const b of main().querySelectorAll('.' + kind + '-more')) { b.onclick = redraw(() => { const k = kind + ' ' + b.dataset.prod; ui.plusOpen[k] = !ui.plusOpen[k]; }); }
    }
    for (const b of main().querySelectorAll('.today-count')) {
      b.onclick = redraw(() => { ui.todayOpen = ui.todayOpen === b.dataset.kind ? null : b.dataset.kind; console.log('[ui] today ' + b.dataset.kind + (ui.todayOpen ? ' opened' : ' closed')); });
    }
    for (const a of main().querySelectorAll('.today-line')) { a.onclick = e => { e.preventDefault(); guard('ui todayLine', () => openLine(a.dataset)); }; }
    $('btn-settings').onclick = e => { e.preventDefault(); guard('ui settings', showSettings); };
    for (const a of main().querySelectorAll('.shared-list')) { a.onclick = e => { e.preventDefault(); guard('ui sharedList', () => showShared(a.dataset.list)); }; }   /* 85b (item 7) */
    if ($('btn-new-sop')) { $('btn-new-sop').onclick = redraw(() => { ui.kickOpen = !ui.kickOpen; console.log('[ui] New SOP ' + (ui.kickOpen ? 'opened' : 'closed')); }); }
    /* Find an SOP: the page again at each letter, the box keeps the caret; Enter opens the first card found; Esc empties the box */
    const box = $('find-sop');
    box.oninput = () => guard('ui findSop', function () {
      const at = box.selectionStart;
      ui.find = box.value;
      show();
      const b = $('find-sop'); b.focus(); try { b.setSelectionRange(at, at); } catch (x) { /* a search box in an old browser: the caret goes to the end */ }
    });
    box.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = main().querySelector('.sop-card');
        if (first) { guard('ui findOpen', () => { ui.openCards[first.dataset.sop] = true; show(); const b = $('find-sop'); b.focus(); }); }
      } else if (e.key === 'Escape' && ui.find) { e.preventDefault(); guard('ui findClear', () => { ui.find = ''; show(); $('find-sop').focus(); }); }
    };
    for (const b of main().querySelectorAll('.btn-card-photo')) { b.onclick = redraw(() => { ui.photoFor = b.dataset.sop; ui.openCards[b.dataset.sop] = true; }); }
    for (const b of main().querySelectorAll('.btn-card-copy')) {
      b.onclick = e => { e.preventDefault(); e.stopPropagation(); guard('ui newCopy', async function () { await APP.showSop(b.dataset.sop, 'sections'); if ($('tm-copy')) { $('tm-copy').click(); } }); };
    }
    APP_SYNC.wireTags(main());
  }
  /* a line of a Today count: the SOP at the tab of the count */
  async function openLine(d) {
    console.log('[ui] today line: ' + d.sop + ' (' + d.tab + ')');
    if (d.tab === 'vn') { state.vnFilter = { state: 'open', section: '', mine: true }; return APP.showSop(d.sop, 'vn'); }
    if (d.tab === 'sections' && d.section) {
      await APP.showSop(d.sop, 'sections');
      return APP.showSection(Number(d.section), d.key || undefined);
    }
    return APP.showSop(d.sop, d.tab || 'sections');
  }

  /* ---- Change photo ---- */
  function openPhotoForm(sopId) {
    const slot = $('card-photo-slot');
    slot.innerHTML = RENDER_CARDS.photoForm(sopId, ENGINE_CARDS.cardPhotoChoices(state.tables, state.files || [], sopId));
    photos(slot);
    const say = refs => { if ($('card-photo-refusal')) { $('card-photo-refusal').textContent = refs.map(x => x.message).join(' · '); } };
    /* the reason as for a header change: none in draft mode (the SOP's current revision decides) */
    const sopRow = state.tables.sops.find(s => s.sop_id === sopId);
    const at = { sop: sopRow, rev: sopRow ? state.tables.sop_revisions.find(r => r.sop_id === sopId && r.rev === sopRow.current_rev) || null : null };
    const save = (file, blob) => APP_REASON.ask('Card photo of ' + sopId, async function (reason, dry) {
      const ctx = { who: state.editor, now: APP.nowIso(), next_hist_id: await STORE.nextId('history', 'hist_id'), reason: reason };
      const r = ENGINE.setCardPhoto({ tables: state.tables, sop_id: sopId, file: file, ctx: ctx });
      if (r.refusals) { return r.refusals; }
      if (dry) { return null; }
      if (blob) {
        const p = CONFIG.photos_dir + '/' + file;
        await STORE.writePhoto(p, blob);
        state.files = (state.files || []).concat([p]).sort();
        console.log('[ui → store] card photo ' + p + ' (' + blob.size + ' bytes)');
      }
      console.log('[ui → engine] setCardPhoto ' + sopId + ': ' + file);
      await APP.writeTables(r.tables, ctx);
      ui.photoFor = null;
      return show();
    }, say, at);
    $('card-photo-take-btn').onclick = () => $('card-photo-take').click();
    $('card-photo-take').onchange = () => guard('ui cardPhotoTake', function () {
      const blob = $('card-photo-take').files && $('card-photo-take').files[0];
      if (!blob) { return null; }
      const name = ENGINE_CARDS.cardPhotoPath(state.files || [], sopId);
      return save(name.file, blob);
    });
    for (const b of slot.querySelectorAll('.card-photo-pick')) { b.onclick = () => guard('ui cardPhotoPick', () => save(b.dataset.file, null)); }
    $('card-photo-cancel').onclick = redraw(() => { ui.photoFor = null; });
  }

  /* ---- 85b (item 7): a list shared by every SOP, from the SOPs page (read only here) ---- */
  function showShared(kind) {
    state.sop_id = null; state.section = null; state.tab = null; state.page = 'shared';
    document.body.classList.remove('tab-flow', 'flow-big');
    const names = { glossary: 'Glossary', gauges: 'Gauges', defects: 'Defects' };
    if ($('crumb-rest')) { $('crumb-rest').innerHTML = ' › <span>' + RENDER.esc(names[kind] || kind) + '</span>'; }
    const v = { glossary: state.tables.glossary || [], gauges: state.tables.gauges || [], defects: state.tables.defects || [], rev: null, sop: null };
    const T = RENDER_TABS;
    const body = kind === 'glossary' ? T.glossaryTab(v, ui.sharedFind || '', [], false) : kind === 'gauges' ? T.gaugesTab(v) : T.defectsTab(v);
    APP.main().innerHTML = RENDER_CARDS.sharedList(body);
    $('btn-shared-back').onclick = e => { e.preventDefault(); guard('ui showSopList', APP.showSopList); };
    if ($('gl-find')) {
      const f = $('gl-find');
      f.oninput = () => guard('ui sharedFind', () => { ui.sharedFind = f.value; showShared('glossary'); const g = $('gl-find'); g.focus(); g.setSelectionRange(g.value.length, g.value.length); });
    }
    console.log('[ui] shared list ' + kind);
  }
  /* ---- Settings ---- */
  function showSettings() {
    state.sop_id = null; state.section = null; state.tab = null; state.page = 'settings';
    document.body.classList.remove('tab-flow', 'flow-big');
    if ($('crumb-rest')) { $('crumb-rest').innerHTML = ' › <span>Settings</span>'; }
    const v = ENGINE.sopCards({ tables: state.tables, files: state.files || [], me: me().name });
    const sw = state.switch || null;   /* ENGINE_ONLINE.switchState: { master, since, by, line } */
    const s = { builder: CONFIG.builder_build, floor: CONFIG.floor_build, online: !!state.online, layout: CONFIG.contract,
      master: sw && sw.master === 'online' && sw.since ? sw.since + (sw.by ? ' (' + sw.by + ')' : '') : null, masterRow: sw && sw.line ? sw.line : null,
      pcLine: state.folderName ? 'This PC\'s folder ' + state.folderName + ' (read only since switch day)' : '', totals: v.totals, meta: v.meta };
    APP.main().innerHTML = RENDER_CARDS.settings(s, ui.settingsDetails);
    if (state.online) { APP_ONLINE.drawCard($('settings-admin'), state.me, state.switch); }
    $('btn-settings-back').onclick = e => { e.preventDefault(); guard('ui showSopList', APP.showSopList); };
    $('btn-settings-details').onclick = () => guard('ui settingsDetails', () => { ui.settingsDetails = !ui.settingsDetails; return showSettings(); });
    console.log('[ui] settings: build ' + s.builder + ', layout ' + s.layout + (state.online ? ', online' : ', PC'));
  }
  return { show, showSettings, ui };
})();
