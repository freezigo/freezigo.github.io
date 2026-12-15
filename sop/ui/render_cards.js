/* SOP Builder: the SOPs page of build 75 as HTML (spec/example_cards_75.md parts 1 to 4): page (the title with Settings, the Today
   strip, the New SOP card's place, one product heading each with its cards and plus lines), cardOpen (the main SOP and its copies inside
   an opened card), photoForm (Edit photo), todayList (the lines of a count) and settings (the Settings page). The words come from the
   engine (ENGINE.sopCards, ENGINE.todayCounts). Classic script (global RENDER_CARDS); loaded after ui/render.js. */
const RENDER_CARDS = (function () {
  const esc = RENDER.esc;
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const PHOTO_NOTE = 'Photo of the finished part. Example: the SS tank after the final check.';

  /* the Today strip: only the counts that are not 0; nothing when none */
  function strip(today, openKind) {
    if (!today || !today.length) { return ''; }
    return '<div class="today" id="today">' + today.map(x => '<button class="today-count' + (x.kind === openKind ? ' open' : '') + '" data-kind="' + esc(x.kind) + '" aria-expanded="' +
      (x.kind === openKind ? 'true' : 'false') + '">' + esc(x.label) + (x.name ? ': ' + esc(x.name) : '') + ' <b>' + esc(x.count) + '</b></button>').join('<span class="today-dot">·</span>') + '</div>' +
      (openKind ? todayList(today.find(x => x.kind === openKind)) : '');
  }
  function todayList(item) {
    if (!item) { return ''; }
    return '<div class="today-list" id="today-list">' + item.lines.map(l => '<a href="#" class="today-line" data-sop="' + esc(l.sop_id) + '" data-tab="' + esc(l.tab) + '"' +
      (l.section !== null && l.section !== undefined ? ' data-section="' + esc(l.section) + '"' : '') + (l.key ? ' data-key="' + esc(l.key) + '"' : '') + '>' +
      esc(l.sop_id) + ' · ' + esc(l.title || '') + ' · <b>' + esc(l.count) + '</b></a>').join('') + '</div>';
  }

  /* the photo of a card: an <img> filled by the page (data-photo names the file) or the grey tile */
  function photo(c) {
    return c.card_photo ? '<div class="card-photo" data-photo="' + esc(c.card_photo) + '"><span class="card-photo-why">' + esc(c.card_photo) + '</span></div>'
      : '<div class="card-photo none">Photo to take</div>';
  }
  function card(c, ui) {
    const open = !!ui.openCards[c.sop_id];
    const notes = (c.open_notes ? '<div class="st-notes-n card-notes">' + plural(c.open_notes, 'note open', 'notes open') + '</div>' : '') +
      (c.requests ? '<div class="card-req">' + plural(c.requests, 'request', 'requests') + '</div>' : '') +   /* build 77: the requests waiting, orange */
      (c.live ? '<div class="card-req card-live">' + plural(c.live, 'live edit', 'live edits') + '</div>' : '');   /* build 77b: the live edits waiting */
    return '<div class="sop-card' + (open ? ' open' : '') + (c.open_notes ? ' has-notes' : '') + '" data-sop="' + esc(c.sop_id) + '">' +
      '<div class="card-face" data-sop="' + esc(c.sop_id) + '" title="Click to show the main SOP and its copies">' + photo(c) +
      '<div class="card-words"><div class="card-title">' + esc(c.title || c.sop_id) + (c.on_hold ? ' <span class="badge hold">On hold</span>' : '') + '</div>' +
      '<div class="card-id muted">' + esc(c.sop_id) + (c.level_text ? ' · ' + esc(c.level_text) : '') + '</div>' +
      '<div class="card-rev">' + esc(c.rev) + ' · ' + esc(c.rev_status || '') + (c.copies ? ' · ' + plural(c.copies, 'copy', 'copies') : '') + '</div>' + notes + '</div></div>' +
      (open ? cardOpen(c, ui) : '') + '</div>';
  }
  /* the inside of an opened card: the main SOP, the copies (yours first; other people's behind a plus), Edit photo and New copy */
  function cardOpen(c, ui) {
    /* 85b (item 10): the card face above says Rev, status and notes; the main SOP line says what the face does not */
    const main = '<a href="#" class="sop-link card-line main-line" data-sop="' + esc(c.sop_id) + '">🔒 Main SOP · ' +
      plural(c.steps, 'step', 'steps') + (c.vn_open ? ' · ' + plural(c.vn_open, 'value needed', 'values needed') : '') +
      ' <span class="open-arrow">Open →</span></a>';
    const row = r => '<a href="#" class="sop-link card-line copy-line' + (r.open_notes ? ' has-notes' : '') + '" data-sop="' + esc(r.sop_id) + '">⧉ Copy ' + esc(r.number) +
      (r.owner ? ' · ' + esc(r.owner) : '') + (r.at ? ' · ' + esc(r.at) : '') + (r.open_notes ? ' · <span class="st-notes-n">' + plural(r.open_notes, 'note open', 'notes open') + '</span>' : '') +
      ' <span class="open-arrow">Open →</span><span class="copy-name muted">' + esc(r.name || '') + '</span></a>' +
      (r.main_changes ? '<div class="copy-sync">' + RENDER_SYNC.tag(r.main_changes, r.sop_id) + '</div>' : '');
    const mine = c.copy_rows.filter(r => r.yours), others = c.copy_rows.filter(r => !r.yours);
    const showOthers = !!ui.othersOpen[c.sop_id] || !mine.length;
    const more = others.length && !showOthers ? '<button class="plus copies-more" data-sop="' + esc(c.sop_id) + '">+ ' + plural(others.length, 'other copy', 'other copies') + '</button>' : '';
    const tools = ui.canEdit ? '<div class="card-tools"><button class="btn-card-photo" data-sop="' + esc(c.sop_id) + '">Edit photo</button> ' +
      '<button class="btn-card-copy" data-sop="' + esc(c.sop_id) + '">Copy</button></div>' : '';
    return '<div class="card-open">' + main + mine.map(row).join('') + (showOthers ? others.map(row).join('') : more) + tools +
      (ui.photoFor === c.sop_id ? '<div class="card-photo-slot" id="card-photo-slot"></div>' : '') + '</div>';
  }
  function lineOf(l) {
    return '<div class="listed-line">' + esc(l.sop_id) + ' · ' + esc(l.title || '') + (l.level_text ? ' · ' + esc(l.level_text) : '') + (l.on_hold ? ' · <span class="badge hold">On hold</span>' : '') + '</div>';
  }
  function product(p, ui) {
    const open = Object.prototype.hasOwnProperty.call(ui.openProducts, p.code) ? ui.openProducts[p.code] : p.cards.length > 0;
    const parts = [plural(p.cards.length, 'SOP', 'SOPs')];
    /* 85b (item 10): while the cards are open the listed and retired lines are the two buttons under them: the line says them only when shut */
    if (p.listed.length && !open) { parts.push('+ ' + p.listed.length + ' listed, not started'); }
    if (p.retired.length && !open) { parts.push('+ ' + p.retired.length + ' retired'); }
    const key = (kind, code) => kind + ' ' + code;
    const plusLine = (kind, rows, words) => (!rows.length ? '' : '<button class="plus ' + kind + '-more" data-prod="' + esc(p.code) + '" aria-expanded="' + (ui.plusOpen[key(kind, p.code)] ? 'true' : 'false') + '">' +
      (ui.plusOpen[key(kind, p.code)] ? '− ' : '+ ') + rows.length + ' ' + words + '</button>' + (ui.plusOpen[key(kind, p.code)] ? '<div class="' + kind + '-lines">' + rows.map(lineOf).join('') + '</div>' : ''));
    return '<div class="prod" data-prod="' + esc(p.code) + '"><button class="prod-head" data-prod="' + esc(p.code) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      (open ? '▾ ' : '▸ ') + esc(p.code) + '</button> <span class="prod-line muted">' + esc(parts.join(' · ')) + '</span>' +
      (open ? '<div class="cards">' + p.cards.map(c => card(c, ui)).join('') + '</div>' + plusLine('listed', p.listed, 'listed, not started') + plusLine('retired', p.retired, 'retired') : '') + '</div>';
  }
  /* find(view, q) → the products with only what matches q (a part of an SOP ID, a title, a copy's ID, name or owner), in the same order;
     a product with nothing left goes */
  function find(view, q) {
    const has = v => String(v || '').toLowerCase().indexOf(q) >= 0;
    const cardHit = c => has(c.sop_id) || has(c.title) || c.copy_rows.some(r => has(r.sop_id) || has(r.name) || has(r.owner));
    const lineHit = l => has(l.sop_id) || has(l.title);
    return view.products.map(p => Object.assign({}, p, { cards: p.cards.filter(cardHit), listed: p.listed.filter(lineHit), retired: p.retired.filter(lineHit) }))
      .filter(p => p.cards.length + p.listed.length + p.retired.length > 0);
  }
  /* page(view, today, ui) → the SOPs page; ui = { openProducts, openCards, othersOpen, plusOpen, todayOpen, canEdit, photoFor, kick (New SOP
     on this page: not on a page that only reads), kickOpen (its card open), find (the Find an SOP words) }. While Find an SOP has words,
     every product with a match is open, with its plus lines open, and shows only what matches */
  function page(view, today, ui) {
    const q = String(ui.find || '').trim().toLowerCase();
    const findBox = '<input type="search" id="find-sop" class="find-sop" placeholder="🔍 Find an SOP" value="' + esc(ui.find || '') + '" title="Part of an SOP ID, a title or a copy\'s name. Example: TANK" autocomplete="off">';
    const acts = '<span class="sops-acts">' + findBox + (ui.kick ? ' <button id="btn-new-sop" aria-expanded="' + (ui.kickOpen ? 'true' : 'false') + '"' + (ui.kickOpen ? ' class="active"' : '') + '>New SOP</button>' : '') +
      ' <a href="#" id="btn-settings" class="settings-door">⚙ Settings</a></span>';
    let products = view.products, u = ui, none = '';
    if (q) {
      products = find(view, q);
      const open = {}, plus = {};
      for (const p of products) { open[p.code] = true; plus['listed ' + p.code] = true; plus['retired ' + p.code] = true; }
      u = Object.assign({}, ui, { openProducts: open, plusOpen: plus });
      if (!products.length) { none = '<p class="muted" id="find-none">No SOP matches "' + esc(ui.find.trim()) + '".</p>'; }
    }
    return '<div id="sops"><div class="sops-head"><h1>SOPs</h1>' + acts + '</div>' +
      '<div id="today-slot">' + strip(today, ui.todayOpen) + '</div>' + (ui.kick && ui.kickOpen ? '<div id="kick-card"></div>' : '') + '<div id="rec-slot"></div>' + none +
      products.map(p => product(p, u)).join('') +
      /* 85b (CHECKS_BY_UI_CHAT_15DEC item 7): the lists shared by every SOP open from the SOPs page */
      '<p class="shared-lists muted">Lists shared by every SOP: <a href="#" class="shared-list" data-list="glossary">Glossary</a> · <a href="#" class="shared-list" data-list="gauges">Gauges</a> · ' +
      '<a href="#" class="shared-list" data-list="defects">Defects</a></p></div>';
  }
  /* sharedList(kind, html) → 85b (item 7): a shared list on a page of its own, read here; it is edited from an SOP (☰ More, + details), in a copy */
  function sharedList(html) {
    return '<div id="shared"><p><a href="#" id="btn-shared-back">‹ SOPs</a></p>' + html + '<p class="muted">Read here. To change a row: open an SOP, ☰ More, + details, then the list (in your copy).</p></div>';
  }

  /* recordings(rows) → build 84f (FROM_UI_CHAT_15DEC 3 a): "Recordings from the floor" on the SOPs page: each sent recording (name, who, date,
     sections, steps, open to check lines) opens its plain view (the record page, #view=); empty when none */
  function recordings(rows) {
    if (!rows || !rows.length) { return ''; }
    return '<div class="card recs" id="recs"><h2>Recordings from the floor</h2><table class="recs-t"><thead><tr><th>Name</th><th>Who</th><th>Date</th><th>Sections</th><th>Steps</th><th>To check</th><th></th></tr></thead><tbody>' +
      rows.map(r => '<tr data-rec="' + esc(r.rec_id) + '"><td>' + esc(r.name) + '</td><td>' + esc(r.who) + '</td><td>' + esc(r.date) + '</td><td>' + r.sections + '</td><td>' + r.steps + '</td><td>' +
        (r.sop_id ? 'SOP ' + esc(r.sop_id) : r.open ? '<span class="amber">' + r.open + ' open</span>' : '0') + '</td><td><a class="rec-open" href="record/#view=' + esc(r.rec_id) + '" target="_blank" rel="noopener">Open</a></td></tr>').join('') +
      '</tbody></table><p class="muted">A recording is one worker on one day: a draft. Make an SOP from it: New SOP, Start from: A recording from the floor.</p></div>';
  }

  /* photoForm(sopId, choices) → Edit photo: take one, or pick a step photo; the note and its example under */
  function photoForm(sopId, choices) {
    return '<div class="card photo-form" id="card-photo-form" data-sop="' + esc(sopId) + '"><b>Card photo of ' + esc(sopId) + '</b>' +
      '<div class="photo-take"><button id="card-photo-take-btn">Add photo</button><input type="file" id="card-photo-take" accept=".jpg,.jpeg,image/jpeg" capture="environment" style="display:none"></div>' +
      (choices.length ? '<div class="photo-picks"><span class="muted">or pick a step photo:</span>' + choices.map(f => '<button class="card-photo-pick" data-file="' + esc(f) + '">' +
        '<span class="pick-img" data-photo="' + esc(f) + '"></span><span class="pick-name">' + esc(f) + '</span></button>').join('') + '</div>' : '<p class="muted">No step photo yet.</p>') +
      '<p class="field-note">' + esc(PHOTO_NOTE) + '</p><div class="refusal" id="card-photo-refusal"></div><button id="card-photo-cancel">Cancel</button></div>';
  }

  /* settings(s) → the Settings page; s = { builder, floor, layout, master, totals, meta, admin } */
  function settings(s, detailsOpen) {
    const t = s.totals;
    const counts = [plural(t.built, 'SOP with steps', 'SOPs with steps'), t.listed + ' listed', t.on_hold + ' on hold', t.retired + ' retired', plural(t.copies, 'copy', 'copies')].join(' · ');
    const data = s.online ? 'Data layout ' + esc(s.layout) + (s.master ? ' · edited online since ' + esc(s.master) : '') : esc(s.pcLine || '');
    const details = '<button class="plus" id="btn-settings-details" aria-expanded="' + (detailsOpen ? 'true' : 'false') + '">' + (detailsOpen ? '− details' : '+ details') + '</button>' +
      (detailsOpen ? '<div class="settings-details muted">' + (s.meta ? 'Data: build ' + esc(s.meta.data_build) + ', imported ' + esc(String(s.meta.imported_at || '').slice(0, 16).replace('T', ' ')) +
        ' (' + esc(s.meta.import_note || '') + ') · contract ' + esc(s.meta.contract_version) : 'No data line') + '</div>' : '');   /* 85b (item 10): "online since" once, in the data line */
    return '<div id="settings"><p><a href="#" id="btn-settings-back">‹ SOPs</a></p><h1>Settings</h1>' +
      '<p class="settings-builds"><b>SOP Builder build ' + esc(s.builder) + '</b> · Floor App: ' + (s.floor ? 'build ' + esc(s.floor) : 'not built yet') + '</p>' +
      '<p class="settings-data">' + data + '</p><p class="settings-counts">' + esc(counts) + '</p>' + details + '<div id="settings-admin"></div></div>';
  }

  return { recordings, page, find, strip, todayList, card, cardOpen, photoForm, settings, sharedList, PHOTO_NOTE };
})();
