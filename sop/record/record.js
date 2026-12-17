/* Record a new SOP on the floor (SOP App build 84f; spec/example_record_84f.md; FROM_UI_CHAT_15DEC.md section 2; the screens Main, Record,
   Words, List and EndCheck of record_screens_15DEC). Screens: start (1), record (2), words (3), list (4), end (5, Before you send), sent; on
   the PC #view=REC-... (3 a: a sent recording's rows and photos, read only). Every step and photo is saved on this phone at once
   (IndexedDB "sop-record": the recordings and the photos); a recording goes on after the app is shut; Send needs the network: the photos
   to source/Photos (ONLINE.putFile, the editors' file rule of build 57, never over a file), then public.sop_record_send, which checks every
   rule again. The pieces are in engine/record.js (ENGINE_RECORD). The SOP login (the Freezigo app). Classic script. */
(function () {
  'use strict';
  const R = ENGINE_RECORD;
  const $ = id => document.getElementById(id);
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } } };
  /* the button words in Gujarati and Hindi: drafts, Divyal checks (the doc "SOP App: guesses to check"); the notes under the inputs are
     English (editor screens, Vishal 1 Dec) */
  const WORDS = {
    newsop: { en: 'New SOP', gu: 'નવી SOP', hi: 'नई SOP' }, start: { en: 'Start recording', gu: 'રેકોર્ડિંગ શરૂ કરો', hi: 'रिकॉर्डिंग शुरू करें' },
    notfinished: { en: 'Not finished', gu: 'અધૂરું', hi: 'अधूरा' }, done: { en: 'Done', gu: 'પૂરું', hi: 'पूरा' },
    newsec: { en: 'New section', gu: 'નવો વિભાગ', hi: 'नया सेक्शन' }, list: { en: 'List', gu: 'યાદી', hi: 'सूची' },
    again: { en: 'Again', gu: 'ફરી', hi: 'फिर से' }, nophoto: { en: 'No photo: words only', gu: 'ફોટો વગર: ફક્ત શબ્દો', hi: 'बिना फ़ोटो: सिर्फ़ शब्द' },
    danger: { en: 'Danger', gu: 'જોખમ', hi: 'खतरा' }, measure: { en: 'Measure', gu: 'માપ', hi: 'माप' }, sign: { en: 'Sign', gu: 'સહી', hi: 'साइन' },
    tool: { en: 'Tool', gu: 'સાધન', hi: 'औज़ार' }, part: { en: 'Part', gu: 'ભાગ', hi: 'पुर्ज़ा' },
    Supervisor: { en: 'Supervisor', gu: 'સુપરવાઇઝર', hi: 'सुपरवाइज़र' }, QC: { en: 'QC', gu: 'QC', hi: 'QC' },
    addhere: { en: 'Add a missed step here', gu: 'છૂટેલું પગલું અહીં ઉમેરો', hi: 'छूटा हुआ स्टेप यहाँ जोड़ें' }, puthere: { en: 'Put it here', gu: 'અહીં મૂકો', hi: 'यहाँ रखें' },
    backrec: { en: 'Back to recording', gu: 'રેકોર્ડિંગ પર પાછા', hi: 'रिकॉर्डिंग पर वापस' }, backlist: { en: 'Back to the list', gu: 'યાદી પર પાછા', hi: 'सूची पर वापस' },
    yes: { en: 'Yes', gu: 'હા', hi: 'हाँ' }, addnow: { en: 'Add now', gu: 'હમણાં ઉમેરો', hi: 'अभी जोड़ें' }, notneeded: { en: 'Not needed', gu: 'જરૂર નથી', hi: 'ज़रूरत नहीं' },
    send: { en: 'Send', gu: 'મોકલો', hi: 'भेजें' }, move: { en: 'Move', gu: 'ખસેડો', hi: 'हटाएँ' }, del: { en: 'Delete', gu: 'કાઢી નાખો', hi: 'मिटाएँ' },
    undo: { en: 'Undo', gu: 'પાછું', hi: 'वापस' }, skilled: { en: 'Skilled', gu: 'કુશળ', hi: 'कुशल' }, helper: { en: 'Helper', gu: 'હેલ્પર', hi: 'हेल्पर' }
  };
  const HZ_ICON = { goggles: '🥽', fire: '🔥', fumes: '💨', cylinder: '🧯', lifting: '🏋️', wet: '💧', warning: '⚠️' };
  const MARK_ICON = { danger: '⚠️', measure: '📐', sign: '✍️', tool: '🧰', part: '📦' };
  const S = { me: null, screen: 'start', rec: null, recs: [], draft: null, mark: null, insert: null, moving: null, menu: null, undo: null, msg: null,
    lang: ls.get('fz.floor.lang', 'en'), name: '', product: null, urls: {}, busy: false, view: null };
  const w = k => (WORDS[k] ? (WORDS[k][S.lang] || WORDS[k].en) : k);
  const now = () => new Date().toISOString();

  function banner(text) {
    const b = $('error-banner');
    if (!text) { b.hidden = true; b.textContent = ''; return; }
    b.hidden = false; b.textContent = text;
  }

  /* ---- the phone's store (IndexedDB): recordings by rec_id, photos by name ---- */
  let dbp = null;
  function db() {
    if (dbp) { return dbp; }
    dbp = new Promise(function (ok, no) {
      const q = indexedDB.open('sop-record', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('recs', { keyPath: 'rec_id' }); q.result.createObjectStore('photos', { keyPath: 'name' }); };
      q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise(function (ok, no) {
      const t = d.transaction(store, mode), s = t.objectStore(store); let out;
      const r = fn(s); if (r) { r.onsuccess = () => { out = r.result; }; }
      t.oncomplete = () => ok(out); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
    });
  }
  const putRec = rec => tx('recs', 'readwrite', s => s.put(JSON.parse(JSON.stringify(rec))));
  const allRecs = () => tx('recs', 'readonly', s => s.getAll());
  const putPhoto = (name, blob) => tx('photos', 'readwrite', s => s.put({ name: name, blob: blob }));
  const getPhoto = name => tx('photos', 'readonly', s => s.get(name)).then(x => (x ? x.blob : null));
  const delPhoto = name => tx('photos', 'readwrite', s => s.delete(name));
  async function save() { if (S.rec) { await putRec(S.rec); } }
  async function urlOf(name) {
    if (!name) { return null; }
    if (S.urls[name]) { return S.urls[name]; }
    const b = await getPhoto(name);
    if (b) { S.urls[name] = URL.createObjectURL(b); }
    return S.urls[name] || null;
  }

  /* ---- a photo made small on the phone: the longest side 1600 px, JPEG (2 g) ---- */
  function small(file) {
    return new Promise(function (ok, no) {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        const z = R.rcPhotoSize(img.naturalWidth, img.naturalHeight, 1600), c = document.createElement('canvas');
        c.width = z.w; c.height = z.h; c.getContext('2d').drawImage(img, 0, 0, z.w, z.h); URL.revokeObjectURL(u);
        c.toBlob(b => (b ? ok(b) : no(new Error('the photo was not made small'))), 'image/jpeg', 0.8);
      };
      img.onerror = () => no(new Error('not a photo'));
      img.src = u;
    });
  }

  /* ---- the screens ---- */
  const langTile = () => '<button class="langtile" data-act="lang">' + (S.lang === 'gu' ? 'ગ' : S.lang === 'hi' ? 'ह' : 'E') + '</button>';
  const back = act => '<button class="icon-btn" data-act="' + act + '" aria-label="Back">‹</button>';
  function topRec(title, act, right) {
    return '<div class="top">' + back(act) + '<h1>' + esc(title) + '</h1><span class="saved" title="Saved on this phone">💾</span>' + langTile() + (right || '') + '</div>';
  }
  function drawStart() {
    const open = S.recs.filter(r => !r.sent);
    const ready = S.name.trim() && S.product;
    return '<div class="top">' + back('exit') + '<a class="homebtn" id="btn-erp-home" href="' + esc((CONFIG.online && CONFIG.online.home_url) || 'https://freezigo.github.io/') + '">🏠<small>ERP</small></a>' + '<span class="me">' + esc(S.me ? S.me.name : '') + '</span>' + langTile() + '</div>' +
      '<h1 style="margin:4px 0 0">' + esc(w('newsop')) + '</h1>' +
      '<label class="big" for="rec-name">What is made?</label><input class="big" id="rec-name" maxlength="60" autocomplete="off" value="' + esc(S.name) + '" placeholder="Example: SS tank">' +
      '<div class="note">The part or the job, in 2 or 3 words. <span class="ex">Example: SS tank</span></div>' +
      '<div class="head2">Product</div><div class="tiles">' + ['BMC', 'Reefer'].map(p => '<button class="tile' + (S.product === p ? ' on' : '') + '" data-act="product" data-p="' + p + '">' + p + '</button>').join('') + '</div>' +
      (open.length ? '<div class="head2">' + esc(w('notfinished')) + '</div>' + open.map(r => '<button class="rec-open" data-act="resume" data-id="' + esc(r.rec_id) + '"><span class="thumb">🎥</span><span><div class="t">' +
        esc(r.name) + '</div><div class="s">' + r.sections.length + ' sections · ' + r.steps.length + ' steps · saved on this phone</div></span></button>').join('') : '') +
      '<div class="grow"></div><button class="main-btn" data-act="begin"' + (ready ? '' : ' disabled') + '>● ' + esc(w('start')) + '</button>' +
      (ready ? '' : '<div class="note">Type what is made and pick the product first.</div>');
  }
  function secNo(sid) { return R.rcNumber(S.rec).sections[sid]; }
  function drawRecord() {
    const r = S.rec, n = R.rcNumber(r), inSec = r.steps.filter(s => s.sid === r.cur);
    const last = inSec[inSec.length - 1];
    return topRec(r.name, 'start', '<button class="done-btn" data-act="done">' + esc(w('done')) + '</button>') +
      '<div class="where"><b>Section ' + n.sections[r.cur] + '</b><span>' + inSec.length + ' steps so far</span></div>' +
      (last ? '<div class="last"><span class="thumb" data-photo="' + esc(last.photo || '') + '">' + (last.photo ? '' : '✏') + '</span><span class="no">' + esc(n.steps[last.uid]) + '</span><span>' + esc(last.words || '…') + '</span></div>' : '') +
      (S.insert ? '<div class="msg">The next step goes after ' + esc(S.insert.after ? n.steps[S.insert.after] : 'the start of section ' + n.sections[S.insert.sid]) + '.</div>' : '') +
      '<button class="cambox" data-act="shoot"><span class="big">📷</span><span>One photo for each action you see</span></button>' +
      '<button class="nophoto" data-act="nophoto">✏ ' + esc(w('nophoto')) + '</button>' +
      '<div class="bottom"><button class="side" data-act="newsec"><span class="ic">☰</span>' + esc(w('newsec')) + '</button>' +
      '<button class="shutter" data-act="shoot" aria-label="Photo">●</button>' +
      '<button class="side" data-act="list"><span class="ic">≡</span>' + esc(w('list')) + ' · ' + r.steps.length + '</button></div>';
  }
  function drawWords() {
    const d = S.draft, n = R.rcNumber(S.rec), wc = R.rcWords(d.words);
    const no = d.edit ? n.steps[d.uid] : (secNo(d.sid) + '.' + (S.rec.steps.filter(s => s.sid === d.sid).length + 1));
    const m = d.marks || {};
    const on = k => (k === 'danger' ? (m.danger || []).length > 0 : !!m[k]);
    let panel = '';
    if (S.mark === 'danger') { panel = '<div class="panel"><label class="big" style="margin-top:0">Which danger?</label><div class="chips">' + R.HAZARDS.map(h => '<button class="chip' + ((m.danger || []).indexOf(h) >= 0 ? ' on' : '') + '" data-act="hz" data-v="' + h + '">' + HZ_ICON[h] + ' ' + h + '</button>').join('') + '</div><div class="note">Tap each one you see. The warning sentence is written on the PC.</div></div>'; }
    if (S.mark === 'measure') { panel = '<div class="panel"><label class="big" style="margin-top:0">Which unit?</label><div class="chips">' + R.UNITS.map(u => '<button class="chip' + (m.measure === u ? ' on' : '') + '" data-act="unit" data-v="' + esc(u) + '">' + esc(u) + '</button>').join('') + '</div><div class="note">Only the unit: the lowest and highest OK values are given on the PC. <span class="ex">Example: mm</span></div></div>'; }
    if (S.mark === 'sign') { panel = '<div class="panel"><label class="big" style="margin-top:0">Who signs?</label><div class="tiles">' + ['Supervisor', 'QC'].map(x => '<button class="tile' + (m.sign === x ? ' on' : '') + '" data-act="signer" data-v="' + x + '">' + esc(w(x)) + '</button>').join('') + '</div></div>'; }
    if (S.mark === 'tool' || S.mark === 'part') {
      const k = S.mark, seen = [];
      for (const s of S.rec.steps) { const v = s.marks && s.marks[k]; if (v && seen.indexOf(v) < 0) { seen.push(v); } }
      panel = '<div class="panel"><label class="big" style="margin-top:0" for="rec-' + k + '">Which ' + k + '?</label><input class="big" id="rec-' + k + '" maxlength="60" value="' + esc(m[k] || '') + '" placeholder="Example: ' + (k === 'tool' ? 'C-clamp' : 'U-bend') + '">' +
        '<div class="note">Its name as the floor says it. <span class="ex">Example: ' + (k === 'tool' ? 'C-clamp' : 'U-bend') + '</span></div>' +
        (seen.length ? '<div class="chips">' + seen.map(v => '<button class="chip' + (m[k] === v ? ' on' : '') + '" data-act="pick" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(v) + '</button>').join('') + '</div>' : '') + '</div>';
    }
    return '<div class="top">' + back('words-back') + '<span class="no">' + esc(no) + '</span><h1>' + (d.edit ? 'Step' : 'New step') + '</h1>' + langTile() + '</div>' +
      '<div class="photo" data-photo="' + esc(d.photo || '') + '">' + (d.photo ? '' : '<span>No photo</span>') + '<button class="again" data-act="again">📷 ' + esc(w('again')) + '</button></div>' +
      '<label class="big" for="rec-words">What does he do?</label><textarea class="big" id="rec-words" maxlength="300" placeholder="Example: Fit the U-bend">' + esc(d.words || '') + '</textarea>' +
      '<div class="note">3 to 7 words, the action first. Gujarati or Hindi letters are fine. <span class="ex">Example: Fit the U-bend</span></div>' +
      '<div class="count ' + wc.state + '" id="rec-count">' + wc.count + ' words</div>' +
      '<div class="head2">Mark what you saw</div><div class="marks">' + ['danger', 'measure', 'sign', 'tool', 'part'].map(k => '<button class="mark' + (on(k) ? ' on' : '') + '" data-act="mark" data-k="' + k + '"><span class="ic">' + MARK_ICON[k] + '</span><span>' + esc(w(k)) + '</span></button>').join('') + '</div>' +
      panel + '<div class="grow"></div><div class="yesno"><button class="no" data-act="throw" aria-label="Throw away">✗</button><button class="yes" data-act="keep" aria-label="Save">✓</button></div>';
  }
  function marksOf(s) {
    const m = s.marks || {}, out = [];
    if ((m.danger || []).length) { out.push('⚠️'); } if (m.measure) { out.push('📐'); } if (m.sign) { out.push('✍️'); } if (m.tool) { out.push('🧰'); } if (m.part) { out.push('📦'); }
    return out.join(' ');
  }
  function drawList() {
    const r = S.rec, n = R.rcNumber(r);
    const gap = (sid, after, index) => S.moving ? '<button class="addhere put" data-act="puthere" data-sid="' + esc(sid) + '" data-i="' + index + '">⇩ ' + esc(w('puthere')) + '</button>'
      : '<button class="addhere" data-act="addhere" data-sid="' + esc(sid) + '" data-after="' + esc(after || '') + '">＋ ' + esc(w('addhere')) + '</button>';
    let h = topRec(r.name, 'record', '<button class="done-btn" data-act="done">' + esc(w('done')) + '</button>') +
      '<div class="sub">' + r.steps.length + ' steps · hold a row to move it</div>';
    if (S.undo) { h += '<div class="undo"><span>Step deleted.</span><button data-act="undo">' + esc(w('undo')) + '</button></div>'; }
    for (const sec of r.sections) {
      const rows = r.steps.filter(s => s.sid === sec.sid);
      h += '<div class="sec"><div class="row1"><span class="num">' + n.sections[sec.sid] + '</span><input data-sec="' + esc(sec.sid) + '" class="' + (sec.name ? '' : 'empty') + '" maxlength="60" value="' + esc(sec.name || '') + '" placeholder="Name it. Example: Check the coil"></div>' +
        '<div class="crew">' + esc(w('skilled')) + ' <button data-act="crew" data-sid="' + esc(sec.sid) + '" data-k="skilled" data-d="-1">−</button><b>' + (sec.skilled === undefined ? 1 : sec.skilled) + '</b><button data-act="crew" data-sid="' + esc(sec.sid) + '" data-k="skilled" data-d="1">+</button>' +
        '<span class="gap"></span>' + esc(w('helper')) + ' <button data-act="crew" data-sid="' + esc(sec.sid) + '" data-k="helper" data-d="-1">−</button><b>' + (sec.helper === undefined ? 0 : sec.helper) + '</b><button data-act="crew" data-sid="' + esc(sec.sid) + '" data-k="helper" data-d="1">+</button></div></div>';
      h += gap(sec.sid, null, 0);
      rows.forEach(function (s, i) {
        const f = R.rcFill(s);
        h += '<button class="srow' + (f.amber ? ' amber' : '') + (S.moving === s.uid ? ' picked' : '') + '" data-act="row" data-uid="' + esc(s.uid) + '"><span class="thumb" data-photo="' + esc(s.photo || '') + '">' + (s.photo ? '' : '✏') + '</span>' +
          '<span class="no">' + esc(n.steps[s.uid]) + '</span><span class="w' + (s.words ? '' : ' amber') + '">' + esc(s.words || 'Photo only: add words') + '</span><span class="mk">' + marksOf(s) + '</span></button>';
        if (S.menu === s.uid) { h += '<div class="rowmenu"><button data-act="move" data-uid="' + esc(s.uid) + '">↕ ' + esc(w('move')) + '</button><button class="del" data-act="del" data-uid="' + esc(s.uid) + '">🗑 ' + esc(w('del')) + '</button></div>'; }
        h += gap(sec.sid, s.uid, i + 1);
      });
    }
    return h + '<div class="grow"></div><button class="main-btn go" data-act="record">● ' + esc(w('backrec')) + '</button>';
  }
  function drawEnd() {
    const asks = R.rcAsks(S.rec), open = asks.filter(a => !a.state || a.state === 'add').length;
    return '<div class="top">' + back('list') + '<h1>Before you send</h1>' + langTile() + '<span class="open-n" id="open-n">' + open + ' open</span></div>' +
      asks.map(a => '<div class="ask' + (a.state && a.state !== 'add' ? '' : ' open') + '" data-ask="' + a.id + '"><div class="q">' + esc(a.q) + '</div><div class="opts">' +
        '<button data-act="ans" data-id="' + a.id + '" data-v="yes" class="' + (a.state === 'yes' ? 'on' : '') + '">' + esc(w('yes')) + (a.found ? ' · ' + esc(a.found) : '') + '</button>' +
        '<button data-act="addnow" data-id="' + a.id + '">' + esc(w('addnow')) + '</button>' +
        '<button data-act="ans" data-id="' + a.id + '" data-v="no" class="' + (a.state === 'no' ? 'on no' : '') + '">' + esc(w('notneeded')) + '</button></div></div>').join('') +
      '<div class="note">Open ones go to the PC as "to check". Nothing here stops Send.</div>' +
      (S.msg ? '<div class="msg">' + esc(S.msg) + '</div>' : '') +
      '<div class="grow"></div><div class="sendrow"><button class="back" data-act="list">' + esc(w('backlist')) + '</button><button class="send" data-act="send"' + (S.busy ? ' disabled' : '') + '>' + esc(w('send')) + '</button></div>';
  }
  function drawSent() {
    return '<div class="top">' + back('start') + '<h1>' + esc(S.rec ? S.rec.name : '') + '</h1>' + langTile() + '</div>' +
      '<div class="msg good">Sent: ' + esc(S.rec ? S.rec.steps.length : 0) + ' steps. It is on the SOP list on the PC under "Recordings from the floor".</div>' +
      '<div class="grow"></div><button class="main-btn" data-act="start">' + esc(w('newsop')) + '</button>';
  }
  function draw() {
    const app = $('app');
    app.className = S.screen === 'view' ? 'pc' : '';
    const f = { start: drawStart, record: drawRecord, words: drawWords, list: drawList, end: drawEnd, sent: drawSent, view: drawView, gate: () => S.gate }[S.screen];
    const focus = document.activeElement && document.activeElement.id;
    app.innerHTML = f();
    for (const el of app.querySelectorAll('[data-photo]')) {
      const n = el.dataset.photo; if (!n || S.screen === 'view') { continue; }
      urlOf(n).then(u => { if (u) { const i = document.createElement('img'); i.src = u; i.alt = n; el.prepend(i); } });
    }
    if (focus && $(focus) && S.screen !== 'view') { const e = $(focus); e.focus(); if (e.setSelectionRange && typeof e.value === 'string') { e.setSelectionRange(e.value.length, e.value.length); } }
  }
  function go(screen) { S.screen = screen; S.menu = null; draw(); window.scrollTo(0, 0); }

  /* ---- the actions ---- */
  async function begin() {
    const sid = 'A';
    S.rec = { rec_id: R.rcNewId(Date.now()), name: S.name.trim(), product: S.product, sections: [{ sid: sid, name: '', skilled: 1, helper: 0 }], steps: [], asks: {},
      made_at: now(), cur: sid, next: 1, nextSec: 1 };
    await save(); S.recs = await allRecs(); go('record');
  }
  function shoot() { $('cam').value = ''; $('cam').click(); }
  async function onPhoto(file) {
    if (!file) { return; }
    try {
      const blob = await small(file);
      if (S.draft && S.draft.retake) {
        const name = R.rcPhotoName(S.rec.rec_id, S.draft.uid);
        await putPhoto(name, blob); delete S.urls[name]; S.draft.photo = name; S.draft.retake = false; return go('words');
      }
      const uid = 'S' + S.rec.next, name = R.rcPhotoName(S.rec.rec_id, uid);
      await putPhoto(name, blob);
      S.draft = { uid: uid, sid: S.insert ? S.insert.sid : S.rec.cur, words: '', photo: name, marks: {}, at: now() };
      S.mark = null; go('words');
    } catch (e) { banner('The photo was not kept: ' + e.message + '. Take it again.'); }
  }
  function noPhoto() { S.draft = { uid: 'S' + S.rec.next, sid: S.insert ? S.insert.sid : S.rec.cur, words: '', photo: null, marks: {}, at: now() }; S.mark = null; go('words'); }
  function readDraft() {
    const d = S.draft; if (!d) { return; }
    const t = $('rec-words'); if (t) { d.words = t.value; }
    for (const k of ['tool', 'part']) { const i = $('rec-' + k); if (i) { const v = i.value.trim(); d.marks = Object.assign({}, d.marks); if (v) { d.marks[k] = v; } else { delete d.marks[k]; } } }
  }
  async function keep() {
    readDraft();
    const d = S.draft;
    if (!d.words.trim() && !d.photo) { banner('A step needs a photo or words.'); return; }
    banner('');
    const step = { uid: d.uid, sid: d.sid, words: d.words.trim(), photo: d.photo, marks: d.marks || {}, at: d.at };
    if (d.edit) {
      S.rec.steps = S.rec.steps.map(s => (s.uid === d.uid ? Object.assign({}, s, step) : s));
      S.draft = null; await save(); return go('list');
    }
    if (S.insert) { S.rec = Object.assign(R.rcPlace(S.rec, step, S.insert.after, S.insert.sid), { cur: S.insert.sid }); }
    else { S.rec = R.rcPlace(S.rec, step, 'last', S.rec.cur); }
    S.rec.next += 1;
    const wasInsert = S.insert; S.insert = null; S.draft = null;
    if (wasInsert && wasInsert.ask) { S.rec.asks = Object.assign({}, S.rec.asks, { [wasInsert.ask]: 'yes' }); }
    await save();
    return go(wasInsert ? (wasInsert.ask ? 'end' : 'list') : 'record');
  }
  async function throwAway() {
    const d = S.draft;
    if (d && d.photo && !d.edit && !S.rec.steps.some(s => s.photo === d.photo)) { await delPhoto(d.photo); delete S.urls[d.photo]; }
    S.draft = null; go(d && d.edit ? 'list' : 'record');
  }
  async function newSection() {
    const sid = 'X' + S.rec.nextSec; S.rec.nextSec += 1;
    S.rec.sections = S.rec.sections.concat([{ sid: sid, name: '', skilled: 1, helper: 0 }]); S.rec.cur = sid;
    await save(); draw();
  }
  function placeFor(id) {
    const r = S.rec, secs = r.sections;
    if (id === 'incoming' || id === 'serial') { return { sid: secs[0].sid, after: null, ask: id }; }
    if (id === 'final') { return { sid: secs[secs.length - 1].sid, after: 'last', ask: id }; }
    return { sid: r.cur, after: 'last', ask: id };
  }
  async function send() {
    if (S.busy) { return; }
    if (!navigator.onLine) { S.msg = 'No network: the recording stays on this phone. Send again when online.'; return draw(); }
    S.busy = true; S.msg = 'Sending…'; draw();
    try {
      for (const s of S.rec.steps) {
        if (!s.photo || (S.rec.up || []).indexOf(s.photo) >= 0) { continue; }
        const b = await getPhoto(s.photo);
        if (!b) { throw new Error('the photo of ' + s.uid + ' is not on this phone'); }
        try { await ONLINE.putFile(CONFIG.photos_dir + '/' + s.photo, b); }
        catch (e) { if (!/there|exist/i.test(String(e.message))) { throw e; } }   /* sent before: the file is online already */
        S.rec.up = (S.rec.up || []).concat([s.photo]); await save();
      }
      S.rec.sent_at = S.rec.sent_at || now();
      const p = R.rcPayload(S.rec);
      const r = await ONLINE.clientOf().rpc('sop_record_send', { p: p });
      if (r.error) { throw new Error(String(r.error.message || r.error)); }
      S.rec.sent = true; await save();
      for (const s of S.rec.steps) { if (s.photo) { await delPhoto(s.photo); } }
      S.busy = false; S.msg = null; S.recs = await allRecs(); go('sent');
    } catch (e) {
      S.busy = false; S.msg = 'Not sent: ' + String(e.message).replace(/^Not sent:\s*/, '') + ' The recording stays on this phone.';
      console.log('[record] ' + (e.stack || e)); draw();
    }
  }

  document.addEventListener('click', function (e) {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) { return; }
    const a = b.dataset.act;
    if (S.pressed) { S.pressed = false; if (b.classList.contains('srow')) { return; } }   /* the click that ends a long press on a row is no tap */
    run(a, b).catch(err => { banner('Something went wrong: ' + err.message); console.log('[record] ' + (err.stack || err)); });
  });
  async function run(a, b) {
    if (a === 'lang') { S.lang = S.lang === 'en' ? 'gu' : S.lang === 'gu' ? 'hi' : 'en'; ls.set('fz.floor.lang', S.lang); if (S.screen === 'words') { readDraft(); } return draw(); }
    if (a === 'exit') { location.href = '../floor/'; return; }
    if (a === 'product') { S.product = b.dataset.p; return draw(); }
    if (a === 'begin') { return begin(); }
    if (a === 'resume') { S.rec = S.recs.find(r => r.rec_id === b.dataset.id); return go('record'); }
    if (a === 'start') { S.rec = null; S.name = ''; S.product = null; S.recs = await allRecs(); return go('start'); }
    if (a === 'shoot') { return shoot(); }
    if (a === 'nophoto') { return noPhoto(); }
    if (a === 'again') { readDraft(); S.draft.retake = true; return shoot(); }
    if (a === 'newsec') { return newSection(); }
    if (a === 'list') { S.moving = null; return go('list'); }
    if (a === 'record') { S.insert = null; S.moving = null; return go('record'); }
    if (a === 'done') { return go('end'); }
    if (a === 'words-back') { return throwAway(); }
    if (a === 'mark') {
      readDraft();
      const k = b.dataset.k;
      if (S.mark === k) {   /* a second tap on an open mark takes it off */
        const m = Object.assign({}, S.draft.marks); delete m[k]; S.draft.marks = m; S.mark = null;
      } else { S.mark = k; if (k === 'danger' && !(S.draft.marks.danger || []).length) { S.draft.marks = Object.assign({}, S.draft.marks, { danger: [] }); } }
      return draw();
    }
    if (a === 'hz') { readDraft(); const m = Object.assign({}, S.draft.marks), l = (m.danger || []).slice(), v = b.dataset.v, i = l.indexOf(v); if (i >= 0) { l.splice(i, 1); } else { l.push(v); } m.danger = l; S.draft.marks = m; return draw(); }
    if (a === 'unit') { readDraft(); S.draft.marks = Object.assign({}, S.draft.marks, { measure: b.dataset.v }); return draw(); }
    if (a === 'signer') { readDraft(); S.draft.marks = Object.assign({}, S.draft.marks, { sign: b.dataset.v }); return draw(); }
    if (a === 'pick') { readDraft(); S.draft.marks = Object.assign({}, S.draft.marks, { [b.dataset.k]: b.dataset.v }); return draw(); }
    if (a === 'keep') { return keep(); }
    if (a === 'throw') { return throwAway(); }
    if (a === 'addhere') { S.insert = { sid: b.dataset.sid, after: b.dataset.after || null }; S.rec.cur = b.dataset.sid; return go('record'); }
    if (a === 'row') {
      if (S.moving) { return; }
      const s = S.rec.steps.find(x => x.uid === b.dataset.uid);
      S.draft = Object.assign({ edit: true }, JSON.parse(JSON.stringify(s))); S.mark = null; return go('words');
    }
    if (a === 'move') { S.moving = b.dataset.uid; S.menu = null; return draw(); }
    if (a === 'puthere') { S.rec = R.rcMove(S.rec, S.moving, b.dataset.sid, Number(b.dataset.i)); S.moving = null; await save(); return draw(); }
    if (a === 'del') {
      const i = S.rec.steps.findIndex(x => x.uid === b.dataset.uid);
      S.undo = { step: S.rec.steps[i], index: i }; S.rec.steps = S.rec.steps.filter((x, j) => j !== i); S.menu = null; await save(); return draw();
    }
    if (a === 'undo') { if (S.undo) { S.rec.steps.splice(S.undo.index, 0, S.undo.step); S.undo = null; await save(); } return draw(); }
    if (a === 'crew') {
      S.rec.sections = S.rec.sections.map(x => (x.sid === b.dataset.sid ? Object.assign({}, x, { [b.dataset.k]: Math.max(0, (x[b.dataset.k] === undefined ? (b.dataset.k === 'skilled' ? 1 : 0) : x[b.dataset.k]) + Number(b.dataset.d)) }) : x));
      await save(); return draw();
    }
    if (a === 'ans') { S.rec.asks = Object.assign({}, S.rec.asks, { [b.dataset.id]: b.dataset.v }); await save(); return draw(); }
    if (a === 'addnow') { S.rec.asks = Object.assign({}, S.rec.asks, { [b.dataset.id]: 'add' }); S.insert = placeFor(b.dataset.id); S.rec.cur = S.insert.sid; await save(); return go('record'); }
    if (a === 'send') { return send(); }
  }
  /* a long press on a row: Move or Delete under it */
  let pressT = null;
  document.addEventListener('pointerdown', function (e) {
    const row = e.target.closest('.srow'); if (!row || S.moving) { return; }
    pressT = setTimeout(function () { pressT = null; S.pressed = true; S.menu = row.dataset.uid; draw(); }, 550);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, function () { if (pressT) { clearTimeout(pressT); pressT = null; } }, true));
  document.addEventListener('input', function (e) {
    const t = e.target;
    if (t.id === 'rec-name') { const was = !!(S.name.trim() && S.product); S.name = t.value; if (was !== !!(S.name.trim() && S.product)) { draw(); } return; }
    if (t.id === 'rec-words' && S.draft) { S.draft.words = t.value; const wc = R.rcWords(t.value), c = $('rec-count'); if (c) { c.className = 'count ' + wc.state; c.textContent = wc.count + ' words'; } return; }
    if (t.dataset && t.dataset.sec && S.rec) {
      S.rec.sections = S.rec.sections.map(x => (x.sid === t.dataset.sec ? Object.assign({}, x, { name: t.value }) : x));
      t.classList.toggle('empty', !t.value.trim()); save();
    }
  });
  $('cam').addEventListener('change', function () { onPhoto(this.files && this.files[0]); });

  /* ---- the PC: a sent recording, read only (3 a) ---- */
  function drawView() {
    const v = S.view;
    if (!v) { return '<div class="pcview"><p>Reading the recording…</p></div>'; }
    if (v.error) { return '<div class="pcview"><h1>Recording</h1><div class="msg">' + esc(v.error) + '</div><p><a class="btn" href="../">‹ SOPs</a></p></div>'; }
    const r = v.rec, steps = v.steps, toCheck = R.rcToCheck(v.asRec), times = v.times;
    const mins = {}; if (times) { for (const t of times.steps || []) { mins[t.uid] = t.minutes; } }
    let h = '<div class="pcview"><p><a href="../">‹ SOPs</a> › Recordings from the floor</p><h1>' + esc(r.name) + '</h1><div class="meta">' + esc(r.made_by) + ' · ' + esc(r.product) +
      ' · recorded on the floor · ' + r.sections.length + ' sections · ' + r.step_count + ' steps · ' + esc(r.rec_id) + (r.sop_id ? ' · SOP ' + esc(r.sop_id) : '') + '</div>' +
      '<div class="note">A recording shows what one worker did on one day: a draft. ' + (r.sop_id ? 'The SOP made from it: ' + esc(r.sop_id) + '.' : 'Make an SOP from it in the SOP Builder: New SOP, Start from: A recording from the floor.') + '</div>';
    if (toCheck.length) { h += '<div class="tocheck"><b>To check, from the phone</b>' + toCheck.map(t => '<div>' + esc(t.text) + '</div>').join('') + '</div>'; }
    for (const sec of r.sections) {
      h += '<h2>' + esc(sec.no) + ' ' + (sec.name ? esc(sec.name) : '<span class="draft">name needed</span>') + ' <small class="note">Skilled ' + esc(sec.skilled) + ', Helper ' + esc(sec.helper) + '</small></h2>' +
        '<table><thead><tr><th>Step</th><th>Photo</th><th>Words from the floor</th><th>Marks</th>' + (times ? '<th>Minutes from the tap before</th>' : '') + '</tr></thead><tbody>';
      for (const s of steps.filter(x => x.sid === sec.sid)) {
        const m = s.marks || {}, mk = [];
        if ((m.danger || []).length) { mk.push('⚠️ ' + m.danger.join(', ')); } if (m.measure) { mk.push('📐 ' + m.measure); } if (m.sign) { mk.push('✍️ ' + m.sign); }
        if (m.tool) { mk.push('🧰 ' + m.tool); } if (m.part) { mk.push('📦 ' + m.part); }
        h += '<tr data-uid="' + esc(s.uid) + '"><th>' + esc(s.step_no) + '</th><td>' + (s.photo ? (v.urls[s.photo] ? '<img src="' + esc(v.urls[s.photo]) + '" alt="' + esc(s.photo) + '">' : esc(s.photo)) : '<span class="draft">no photo</span>') + '</td>' +
          '<td>' + (s.words ? esc(s.words) : '<span class="draft">photo only</span>') + '</td><td>' + esc(mk.join(' · ')) + '</td>' + (times ? '<td>' + (mins[s.uid] === null || mins[s.uid] === undefined ? '' : esc(mins[s.uid])) + '</td>' : '') + '</tr>';
      }
      h += '</tbody></table>';
    }
    return h + '</div>';
  }
  async function openView(id) {
    S.screen = 'view'; draw();
    try {
      const c = ONLINE.clientOf();
      const a = await c.from('sop_recordings').select('rec_id, name, product, made_by, status, sections, asks, step_count, open_count, sop_id').eq('rec_id', id).range(0, 0);
      if (a.error) { throw new Error(a.error.message); }
      if (!a.data || !a.data.length) { S.view = { error: 'No recording ' + id + ' (or it is read by Divyal, Samrat, Raj and Vishal only).' }; return draw(); }
      const st = await c.from('sop_recording_steps').select('rec_id, uid, seq, sid, step_no, words, script, marks, photo, key').eq('rec_id', id).range(0, 999);
      if (st.error) { throw new Error(st.error.message); }
      const steps = (st.data || []).sort((x, y) => x.seq - y.seq), rec = a.data[0], urls = {};
      const paths = steps.filter(s => s.photo).map(s => CONFIG.photos_dir + '/' + s.photo);
      if (paths.length) {
        const u = await c.storage.from(CONFIG.online.bucket).createSignedUrls(paths, 3600);
        for (const x of (u && u.data) || []) { if (x.signedUrl) { urls[x.path.slice(x.path.lastIndexOf('/') + 1)] = x.signedUrl; } }
      }
      let times = null;
      if ((S.me.roles || []).indexOf('see_time') >= 0) { const t = await c.rpc('sop_record_times', { p_rec: id }); if (!t.error) { times = t.data; } }
      const ans = {}; for (const x of rec.asks || []) { if (x.state) { ans[x.id] = x.state; } }
      const asRec = { rec_id: rec.rec_id, sections: rec.sections, asks: ans, steps: steps.map(s => ({ uid: s.uid, sid: s.sid, words: s.words, photo: s.photo, marks: s.marks })) };
      S.view = { rec: rec, steps: steps, urls: urls, times: times, asRec: asRec };
    } catch (e) { S.view = { error: 'The recording was not read: ' + e.message + '.' }; }
    draw();
  }

  async function start() {
    try {
      const sess = await ONLINE.session().catch(() => null);
      if (sess) { S.me = await ONLINE.me(sess); ls.set('fz.record.me', S.me); }
      else if (!navigator.onLine) { S.me = ls.get('fz.record.me', null); }   /* offline first: the last login on this phone records on */
      if (!S.me) { S.gate = '<div class="msg"><b>Log in to the Freezigo app first.</b><p><a class="btn" href="' + esc((CONFIG.online && CONFIG.online.erp_url) || '../../') + '">Open the Freezigo app</a></p></div>'; return go('gate'); }
      if (!(S.me.roles || []).some(r => r === 'edit' || r === 'approve')) { S.gate = '<div class="msg"><b>New SOPs are recorded by Divyal, Samrat, Raj and Vishal.</b><p>' + esc(S.me.name) + ' reads the SOPs in the SOP Builder.</p></div>'; return go('gate'); }
      const m = /#view=(REC-[0-9]{6}-[A-Z0-9]{4})/.exec(location.hash);
      if (m) { return openView(m[1]); }
      S.recs = await allRecs();
      draw();
    } catch (e) { banner('The page did not start: ' + e.message + '. Send this line to Vishal.'); console.log('[record] ' + (e.stack || e)); }
  }
  window.RECORD_PAGE = { state: S, draw: draw };
  /* offline first (2 g): the SOP's own worker (sw_sop.js) keeps this page's files */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('../sw_sop.js', { scope: '../' }).catch(function (e) { console.log('[record] worker: ' + e.message); });
  }
  start();
})();
