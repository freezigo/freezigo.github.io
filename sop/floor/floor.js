/* Floor App, build 79 (S3: sign in, My jobs, start a section with helpers, one step at a time with ✓ and ✗, readings, NOT OK with a code
   and a photo, Hold started, Finish, Settings). spec/example_floor_79.md; project doc claude/ui_floor_screens_79.md; the calls of
   handover\FLOOR_PEOPLE.md (ERP w192) and of the database step 20261210100000_sop_floor_79 (tools/floor_sql.js).
   Offline first: every tap is a row in the phone's store first (rec_id = this phone's id + a running number), then the waiting rows go in
   the order they were made; the server keeps the phone's time and adds its own (synced_at). The rules of the screens are in
   engine/floor_run.js (tests/golden55.js); the database checks them again. No help text on the floor. Classic script.
   Build 79b (S4; spec/example_floor_79b.md): ⏸ with the four reasons and ▶; the steps a rule skips go by themselves, ⏭ where the lead
   decides; YES or NO on a step others skip on (4.2) with the serial of the set-up of this shift; after a failed test 🔧 the If fail line
   and 🔁 the steps again (the full test where the section says so); 🛑 at the limit of repairs (the supervisor is called); ✍ on a hold:
   a Supervisor or QC person signs on this phone with their own PIN; a Supervisor's or QC person's own My jobs lists the limit stops, the
   holds and the bells (tests/golden56.js).
   Build 79c (spec/example_photos_79c.md): the photo hook. After My jobs, the names of the plans' photos (card photo, steps' photo_ref,
   defect codes' photos) go to the read door floor-photo-read (FLOOR_PEOPLE.md part 10) once; each photo is kept on the phone by its path
   (IndexedDB "pics"), so it shows with no network: the card photo on F2 and F3, the step's photo on F4 (tap = full screen), the code's
   photo on F4d (tests/golden58.js, tests/photos79c_check.js).
   Build 79c3 (spec/example_pictures_79c3.md part 4): the plan's pictures (by the step's text or Key) go to the door too (source/Pictures; refused
   until the ERP chat opens that folder, then asked again after 12 hours); F4 shows the step's photo, else its first picture ("1/2" when more;
   tap = all of them full screen); F3 a 📐 for the drawing views (tests/golden60.js, tests/pictures79c3_check.js).
   Build 83 (FROM_UI_CHAT_11DEC.md part 5; spec/example_floor_83.md): the ✗ screen shows the reading against its target and the If fail line
   as the instruction, a code always needed, ✓ alone saves, ‹ goes back with nothing recorded; after ✓ the lead picks 🔁 (do it again: a new
   record, the first ✗ stays) or 🙋 (a Supervisor or QC person signs "go ahead" or no); F6 names the ✗ steps and has one 🏠 button; the tiles
   ગ ह E in the top bar of every screen; a long press on a step opens ✏ (the Live edits page on that step) for an SOP person with edit or
   approve (tests/golden73.js, tests/floor83_check.js). */
(function () {
  'use strict';
  const E = ENGINE_FLOOR_RUN;
  const O = CONFIG.online;
  const K = { token: 'fz.floor.token', person: 'fz.floor.person', lang: 'fz.floor.lang', dev: 'fz.floor.device', n: 'fz.floor.n', queue: 'fz.floor.queue',
    jobs: 'fz.floor.jobs', people: 'fz.floor.people', pics: 'fz.floor.pics' };
  const WORDS = {
    start: { en: 'Start', gu: 'શરૂ કરો', hi: 'शुरू करें' }, finish: { en: 'Finish', gu: 'પૂરું કરો', hi: 'पूरा करें' },
    hold: { en: 'Hold started', gu: 'હોલ્ડ શરૂ', hi: 'होल्ड शुरू' }, serial: { en: 'Serial', gu: 'સીરીયલ', hi: 'सीरियल' },
    out: { en: 'Sign out', gu: 'બહાર નીકળો', hi: 'बाहर निकलें' },
    yes: { en: 'YES', gu: 'હા', hi: 'हाँ' }, no: { en: 'NO', gu: 'ના', hi: 'नहीं' },
    'No material': { en: 'No material', gu: 'મટીરીયલ નથી', hi: 'मटीरियल नहीं' }, 'Waiting for QC': { en: 'Waiting for QC', gu: 'QC ની રાહ', hi: 'QC का इंतज़ार' },
    'Machine down': { en: 'Machine down', gu: 'મશીન બંધ', hi: 'मशीन बंद' }, 'Called away': { en: 'Called away', gu: 'બીજે બોલાવ્યા', hi: 'कहीं और बुलाया' },
    next: { en: 'Next job', gu: 'આગળનું કામ', hi: 'अगला काम' }   /* 83: drafts, Divyal checks (guesses doc) */
  };
  /* 83 (5.4): the three tiles of the top bar, Vishal 12:41 IST "not gu but ga, ha, e" */
  const LANG_TILES = [['gu', 'ગ'], ['hi', 'ह'], ['en', 'E']];
  const langTiles = () => '<span class="langtiles">' + LANG_TILES.map(l => '<button class="langtile' + (S.lang === l[0] ? ' on' : '') + '" data-act="lang" data-k="' + l[0] + '">' + l[1] + '</button>').join('') + '</span>';
  const WARN_ICON = { goggles: '🥽', fire: '🔥', fumes: '💨', cylinder: '🧯', lifting: '👥', wet: '💧', warning: '⚠️' };
  const PPE_ICON = [[/goggle|glass|eye/i, '🥽'], [/glove/i, '🧤'], [/shoe|boot/i, '🥾'], [/sleeve|apron|cloth/i, '🥼'], [/chain|cylinder/i, '⛓️'], [/mask|respirat/i, '😷'], [/ear/i, '🎧']];

  /* ---- the phone's store ---- */
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.log('[floor] store: ' + e.message); } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing */ } }
  };
  /* the phone's files: "photos" = photos taken here, waiting to be sent; "pics" (79c) = the SOP's photos read through the door, by path */
  const idb = (function () {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise(function (ok, no) {
      const r = indexedDB.open('fz-floor', 2);
      r.onupgradeneeded = function () { ['photos', 'pics'].forEach(n => { if (!r.result.objectStoreNames.contains(n)) { r.result.createObjectStore(n); } }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    }));
    return function (store) {
      const tx = (mode, fn) => open().then(db => new Promise(function (ok, no) { const t = db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }));
      return { put: (id, blob) => tx('readwrite', s => s.put(blob, id)), get: id => tx('readonly', s => s.get(id)), del: id => tx('readwrite', s => s.delete(id)) };
    };
  })();
  const photos = idb('photos'), pics = idb('pics');
  let dev = ls.get(K.dev, null);
  if (!dev) { dev = 'P' + Math.random().toString(36).slice(2, 6).toUpperCase(); ls.set(K.dev, dev); }
  const nextId = function () { const n = ls.get(K.n, 0) + 1; ls.set(K.n, n); return { id: dev + '-' + String(n).padStart(6, '0'), n: n }; };
  const nowIso = () => new Date().toISOString();

  /* ---- state ---- */
  const S = {
    token: ls.get(K.token, null), person: ls.get(K.person, null), lang: ls.get(K.lang, 'gu'), jobs: ls.get(K.jobs, null), queue: ls.get(K.queue, []),
    people: ls.get(K.people, []), screen: 'jobs', pick: null, pin: '', pinBad: false, wo: null, section: null, run: null, crewPick: [], entry: '', slip: false,
    flash: null, defect: null, shot: null, shotUrl: null, noPhotoOk: false, overlay: null, syncing: false, online: true, summary: null, sign: null,
    kept: ls.get(K.pics, { have: {}, missing: {} }), picUrl: {}, picBusy: false, photoName: null
  };
  const w = k => (WORDS[k] && (WORDS[k][S.lang] || WORDS[k].en)) || k;
  const esc = t => String(t === null || t === undefined ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const saveQueue = () => ls.set(K.queue, S.queue);

  /* ---- the network ---- */
  const rpc = function (name, args) {
    return fetch(O.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: O.key, Authorization: 'Bearer ' + O.key },
      body: JSON.stringify(args || {}) }).then(function (r) { if (!r.ok) { throw new Error(name + ' ' + r.status); } return r.json(); });
  };
  const sendPhoto = function (blob, key) {
    const fd = new FormData();
    fd.append('p_token', S.token); fd.append('p_key', key); fd.append('photo', blob, 'photo.jpg');
    return fetch(O.url + '/functions/v1/floor-photo', { method: 'POST', headers: { apikey: O.key, Authorization: 'Bearer ' + O.key }, body: fd })
      .then(r => r.json().then(j => ({ status: r.status, j: j })));
  };

  /* ---- 79c: the SOP's photos through the read door, kept on the phone by path ---- */
  const readDoor = function (names) {
    return fetch(O.url + '/functions/v1/floor-photo-read', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: O.key, Authorization: 'Bearer ' + O.key },
      body: JSON.stringify({ p_token: S.token, p_names: names }) }).then(r => r.json().then(j => ({ status: r.status, j: j })));
  };
  /* the photos kept on this phone, as links the page can show */
  async function showKept() {
    const have = S.kept.have || {};
    for (const n of Object.keys(have)) {
      if (S.picUrl[n]) { continue; }
      try { const b = await pics.get(have[n]); if (b) { S.picUrl[n] = URL.createObjectURL(b); } } catch (e) { console.log('[floor] pics: ' + e.message); }
    }
  }
  /* after My jobs: ask the door once for the names not kept yet; fetch each link (1 hour) and keep the file */
  async function fetchPics() {
    if (S.picBusy || !S.token || !S.jobs) { return; }
    S.picBusy = true;
    try {
      const names = [];
      (S.jobs.work_orders || []).forEach(x => E.flPhotoNames(x.plan).forEach(n => { if (names.indexOf(n) < 0) { names.push(n); } }));
      for (const part of E.flPhotoAsk(names, S.kept, nowIso())) {
        const a = await readDoor(part);
        if (a.status === 401) { S.picBusy = false; return signInAgain(); }
        if (!a.j || !a.j.ok) { console.log('[floor] photo door: ' + ((a.j && a.j.why) || a.status)); break; }
        const got = [];
        for (const p of a.j.photos || []) {
          try {
            const r = await fetch(p.url); if (!r.ok) { continue; }
            const b = await r.blob(); await pics.put(p.path, b);
            S.picUrl[p.name] = URL.createObjectURL(b); got.push(p);
          } catch (e) { console.log('[floor] photo: ' + p.name + ' ' + e.message); }
        }
        S.kept = E.flPhotoKeep(S.kept, Object.assign({}, a.j, { photos: got }), nowIso()); ls.set(K.pics, S.kept);
        draw();
      }
    } catch (e) { console.log('[floor] photo door: ' + e.message); }
    S.picBusy = false;
  }
  const picOf = n => (n && S.picUrl[n]) || null;
  const cardPic = wo => { const u = picOf(E.flPhotoFiles(wo && wo.plan && wo.plan.sop && wo.plan.sop.card_photo)[0]); return u ? '<img src="' + u + '" alt="">' : '🛢️'; };
  /* 79c3: what F4 shows for a step: its own photo (OK first), else its pictures (the plan's pictures by text or Key); only what the phone keeps */
  const stepShow = function (step, wo) {
    const n = E.flStepPhoto(step);
    if (picOf(n)) { return { kind: 'photo', n: n }; }
    const list = E.flStepPictures(step, wo && wo.plan).filter(x => picOf(x));
    return list.length ? { kind: 'pics', list: list, of: E.flStepPictures(step, wo && wo.plan).length } : null;
  };
  const stepPic = function (step, wo) {
    const x = stepShow(step, wo);
    if (!x) { return ''; }
    if (x.kind === 'photo') { return '<div class="photo" data-act="photo" data-n="' + esc(x.n) + '"><img src="' + picOf(x.n) + '" alt=""></div>'; }
    return '<div class="photo picture" data-act="pics" data-key="' + esc(step.key) + '"><img src="' + picOf(x.list[0]) + '" alt="">' + (x.of > 1 ? '<span class="count">1/' + x.of + '</span>' : '') + '</div>';
  };

  /* ---- the view: the server's last answer and the rows waiting on this phone ---- */
  function view() {
    const J = S.jobs || { work_orders: [], runs: [], records: [], crew: [], people: [] };
    const runs = J.runs.map(r => Object.assign({}, r));
    const records = J.records.slice();
    const crew = J.crew.map(c => Object.assign({}, c));
    const pauses = (J.pauses || []).map(p => Object.assign({}, p));
    const holds = (J.holds || []).slice(), calls = (J.calls || []).slice();
    const me = S.person && S.person.id;
    const Q = E.flQueue(S.queue);
    for (const q of Q.sent.concat(Q.send).sort((a, b) => a.n - b.n)) {   /* a refused row is no record (79b, FLOOR_TRY_10DEC finding 1); a sent one is until My jobs has it */
      if (q.kind === 'start' && !runs.some(r => r.run_id === q.id)) {
        runs.push({ run_id: q.id, wo_id: q.wo_id, section: q.section, lead: me, status: 'Running', started_at: q.at, local: true, restart_step: E.flRestartNext(runs, q.wo_id, q.section) || undefined });   /* 80b */
        [me].concat(q.helpers || []).forEach(p => crew.push({ run_id: q.id, person_id: p, joined_at: q.at, left_at: null }));
      } else if (q.kind === 'step' && !records.some(r => r.rec_id === q.id)) {
        const r = runs.find(x => x.run_id === q.run_id);
        records.push({ rec_id: q.id, run_id: q.run_id, key: q.key, result: q.result, reading: q.reading, answer: q.answer, defect_code: q.defect_code, attempt: (r && r.attempt) || 1, operator_at: q.at, local: true });
        if (r && q.result === 'HOLD') { r.status = 'On hold'; }
      } else if (q.kind === 'ask') {   /* 83: 🙋 waits for the sign at once on this phone */
        const x = records.find(r => r.rec_id === q.rec_id);
        if (x && !x.asked_at) { x.asked_at = q.at; const r = runs.find(y => y.run_id === q.run_id); if (r && r.status === 'Running') { r.status = 'On hold'; } }
      } else if (q.kind === 'repeat') {
        const r = runs.find(x => x.run_id === q.run_id);
        if (r && r.last_local !== q.id) {
          r.last_local = q.id;
          if (q.stop) { r.status = 'Stopped'; r.stop_why = 'repair_limit'; } else { r.attempt = (r.attempt || 1) + 1; r.round_keys = q.keys; }
        }
      } else if (q.kind === 'pause') {
        const r = runs.find(x => x.run_id === q.run_id);
        if (!pauses.some(p => p.pause_id === q.id)) { pauses.push({ pause_id: q.id, run_id: q.run_id, reason: q.reason, paused_at: q.at, local: true }); }
        if (r) { r.status = 'Paused'; }
      } else if (q.kind === 'resume') {
        const p = pauses.find(x => x.pause_id === q.pause_id); if (p && !p.resumed_at) { p.resumed_at = q.at; }
        const r = runs.find(x => x.run_id === q.run_id);
        if (r && r.status === 'Paused') { r.status = records.some(x => x.run_id === r.run_id && x.result === 'HOLD' && !x.supervisor_at) ? 'On hold' : 'Running'; }
      } else if (q.kind === 'undo') {
        const x = records.find(r => r.rec_id === q.rec_id);
        if (x && !x.undone_at) {
          x.undone_at = q.at;
          const r = runs.find(y => y.run_id === q.run_id);
          if (r && x.result === 'HOLD' && r.status === 'On hold') { r.status = 'Running'; }
        }
      } else if (q.kind === 'sign') {
        const i = holds.findIndex(h => h.rec_id === q.rec_id); if (i >= 0) { holds.splice(i, 1); }
      } else if (q.kind === 'answer') {
        const i = calls.findIndex(c => c.call_id === q.call_id); if (i >= 0) { calls.splice(i, 1); }
      } else if (q.kind === 'people') {
        if (q.left_at) { const c = crew.find(x => x.run_id === q.run_id && x.person_id === q.person_id && !x.left_at); if (c) { c.left_at = q.left_at; } }
        else if (!crew.some(x => x.run_id === q.run_id && x.person_id === q.person_id && x.joined_at === q.joined_at)) { crew.push({ run_id: q.run_id, person_id: q.person_id, joined_at: q.joined_at, left_at: null }); }
      } else if (q.kind === 'finish') {
        const r = runs.find(x => x.run_id === q.run_id); if (r) { r.status = 'Finished'; r.finished_at = q.at; }
      }
    }
    runs.forEach(function (r) {
      const wo = woOf(r.wo_id);
      const n = wo ? E.flView(E.flRunSteps(E.flSteps(wo.plan.steps, r.section), r), records.filter(x => x.run_id === r.run_id), r).filter(Boolean).length : records.filter(x => x.run_id === r.run_id).length;
      if (r.local || records.some(x => x.local && x.run_id === r.run_id) || n > (r.done || 0)) { r.done = n; }
    });
    return { J: J, runs: runs, records: records, crew: crew, pauses: pauses, holds: holds, calls: calls };
  }
  const woOf = id => ((S.jobs && S.jobs.work_orders) || []).find(x => x.wo_id === id);
  const secOf = (wo, n) => wo.plan.sections.find(s => s.section === n) || { section: n, name: '' };
  const secName = s => (S.lang === 'gu' && s.name_gu) ? s.name_gu : s.name;
  const nameOf = id => { const p = (S.people || []).concat((S.jobs && S.jobs.people) || []).find(x => x.id === id); return p ? p.name : '?'; };

  /* ---- sync: the waiting rows in order, then My jobs again ---- */
  async function sync() {
    if (!S.token) { return; }
    if (S.syncing) { S.again = true; return; }   /* a row made during a sync goes in the next one, at once */
    S.syncing = true; S.again = false;
    try {
      const q = E.flQueue(S.queue);
      for (const r of q.send) {
        if (r.photo_local && !r.photo_file) {
          const blob = await photos.get(r.photo_local);
          if (blob) {
            const a = await sendPhoto(blob, r.key);
            if (a.status === 401) { return signInAgain(); }
            if (!a.j.ok) { r.refused = 'photo_' + a.j.why; saveQueue(); continue; }
            r.photo_file = a.j.path; await photos.del(r.photo_local); delete r.photo_local; saveQueue();
          }
        }
      }
      const send = E.flQueue(S.queue).send.filter(r => !r.photo_local);   /* a row whose photo is not sent yet waits for the next round */
      if (send.length < E.flQueue(S.queue).send.length) { S.again = true; }
      if (send.length) {
        const out = await rpc('sop_floor_sync', { p_token: S.token, p_rows: send.map(clean) });
        if (!out.ok && out.why === 'sign_in') { return signInAgain(); }
        const res = {}; (out.results || []).forEach(x => { res[x.id] = x; });
        S.queue.forEach(function (r) { const x = res[r.id]; if (x && !x.ok) { r.refused = x.why; } if (x && x.ok) { r.sent = true; } });   /* kept until My jobs has it (ERP finding 8) */
        const moot = E.flQueue(S.queue).dropped.map(r => r.id);
        if (moot.length) { console.log('floor: dropped (in the database already): ' + moot.join(', ')); S.queue = S.queue.filter(r => moot.indexOf(r.id) < 0); }
        saveQueue();
      }
      const j = await rpc('sop_floor_jobs', { p_token: S.token });
      if (!j.ok && j.why === 'sign_in') { return signInAgain(); }
      if (j.ok) { S.jobs = j; ls.set(K.jobs, j); S.person = j.person; ls.set(K.person, j.person); S.queue = S.queue.filter(r => !r.sent); saveQueue(); setTimeout(fetchPics, 0); }
      S.online = true;
    } catch (e) {
      S.online = false; console.log('[floor] sync: ' + e.message);
    } finally { S.syncing = false; draw(); if (S.again && S.online && S.token) { S.again = false; sync(); } }
  }
  const clean = function (r) { const o = Object.assign({}, r); delete o.n; delete o.refused; delete o.photo_local; delete o.stop; return o; };
  function signInAgain() { S.syncing = false; S.token = null; ls.del(K.token); S.pick = S.person; S.screen = 'pin'; S.pin = ''; draw(); }
  function queue(row) { const id = row.id ? { id: row.id, n: nextId().n } : nextId(); const r = Object.assign({ recorded_at: nowIso(), at: nowIso() }, row, id); S.queue.push(r); saveQueue(); sync(); return r; }

  /* ---- screens ---- */
  const app = document.getElementById('app');
  function cloud() {
    const q = S.queue, bad = E.flQueue(q).refused.length > 0, wait = q.some(r => !r.refused) || !S.online;
    return '<span class="cloud ' + (bad ? 'bad' : wait ? 'wait' : 'none') + '"' + (bad ? ' data-act="refused"' : '') + ' title="">☁</span>';
  }
  function top(back, backAct) {
    return '<div class="top">' + (back ? '<button class="icon-btn" data-act="' + (backAct || 'home') + '">‹</button>' : '') + '<span class="me">' + esc(S.person ? S.person.name : '') + '</span>' +
      langTiles() + cloud() + (back ? '' : '<button class="icon-btn" data-act="bell">🔔</button><button class="icon-btn" data-act="settings">⚙</button>') + '</div>';
  }
  function drawSignIn() {
    const last = ls.get(K.person, null);
    /* build 82b (NEXT JOB 0t12, the thumb zone): the names fill from the bottom, the person last signed in on this phone last (nearest the thumb) */
    const list = (S.people || []).slice().sort((a, b) => (last && a.id === last.id ? 1 : last && b.id === last.id ? -1 : b.name.localeCompare(a.name)));
    return '<div class="top"><span class="me"></span>' + langTiles() + '</div><div class="grow"></div><div class="tiles">' + list.map(p => '<button class="tile' + (last && p.id === last.id ? ' last' : '') + '" data-act="pick" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>';
  }
  function drawPin() {
    let d = ''; for (let i = 0; i < 4; i++) { d += '<i class="' + (i < S.pin.length ? 'on' : '') + '"></i>'; }
    return '<div class="top"><button class="icon-btn" data-act="signin-list">‹</button><span class="me"></span>' + langTiles() + '</div><div class="grow"></div>' +   /* 82b: back is rare, at the top */
      '<div class="pin-name">' + esc(S.pick ? S.pick.name : '') + '</div><div class="dots' + (S.pinBad ? ' bad' : '') + '">' + d + '</div>' + pad('pin');
  }
  function pad(kind) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', kind === 'pin' || kind === 'sign' ? '' : '.', '0', '⌫'];
    return '<div class="pad">' + keys.map(k => k ? '<button data-act="key" data-k="' + k + '">' + k + '</button>' : '<span></span>').join('') + '</div>';
  }
  function drawJobs() {
    const v = view();
    const wos = v.J.work_orders.map(x => ({ wo_id: x.wo_id, serial: x.serial, status: x.status, sections: x.plan.sections, steps: stepCounts(x) }));
    const cards = E.flCards(wos, v.runs, S.person && S.person.id);
    const sup = isSuper() ? E.flSuper(v.J.work_orders, v.holds, v.calls).map(function (x) {
      const wo = woOf(x.wo_id), s = wo ? secOf(wo, x.section) : { section: x.section, name: '' };
      const icon = x.kind === 'hold' ? '✍' : x.why === 'repair_limit' ? '🛑' : '🔔';
      const sub = x.kind === 'hold' ? esc(stepNo(wo, x.key)) : x.why === 'bell' ? esc(nameOf(x.person_id)) : '';
      return '<button class="card ' + (x.kind === 'hold' ? 'hold' : x.why === 'repair_limit' ? 'stopped' : 'call') + '" data-act="super" data-kind="' + x.kind + '" data-id="' + esc(x.rec_id || x.call_id) + '">' +
        '<span class="pic">' + icon + '</span><span><div class="serial">' + esc(x.serial || '') + '</div><div class="sec">' + (x.section || '') + ' · ' + esc(secName(s)) + '</div></span>' +
        '<span class="state">' + sub + '</span></button>';
    }).join('\u0001') : '';
    /* 82b (0t12): the cards stack from the bottom up: the first of the list (the running section, then the holds and calls) lowest */
    const body = (cards.length || sup) ? '<div class="grow"></div>' + (sup + '\u0001' + cards.map(function (c) {
      const wo = woOf(c.wo_id), s = secOf(wo, c.section);
      const icon = c.state === 'running' ? '▶' : c.state === 'hold' ? '⏳' : c.state === 'paused' ? '⏸' : c.state === 'stopped' ? '🛑' : '✓';
      return '<button class="card ' + c.state + '" data-act="card" data-wo="' + esc(c.wo_id) + '" data-sec="' + c.section + '" data-run="' + esc(c.run_id || '') + '">' +
        '<span class="pic">' + cardPic(wo) + '</span><span><div class="serial">' + esc(c.serial || '') + '</div><div class="sec">' + c.section + ' · ' + esc(secName(s)) + '</div></span>' +
        '<span class="state">' + icon + (c.state !== 'ready' ? '<div class="count">' + c.done + ' / ' + c.of + '</div>' : '') + '</span></button>';
    }).join('\u0001')).split('\u0001').filter(Boolean).reverse().join('') : '<div class="empty">⏳</div>';
    return top(false) + body;
  }
  /* build 82: one person, several roles (engine flRoles) */
  const isSuper = () => !!S.person && E.flRoles(S.person).some(r => r === 'Supervisor' || r === 'QC');
  const stepNo = (wo, key) => { const t = wo && wo.plan.steps.find(x => x.key === key); return t ? t.step_no : ''; };
  const stepCounts = function (x) { const o = {}; x.plan.steps.forEach(s => { o[s.section] = (o[s.section] || 0) + 1; }); return o; };
  function drawStart() {
    const wo = woOf(S.wo), s = secOf(wo, S.section);
    const ppe = (wo.plan.safety || []).map(a => { const m = PPE_ICON.find(p => p[0].test(a.item)); return '<span>' + (m ? m[1] : '🦺') + '</span>'; }).join('');
    const me = S.person.id;
    const others = (S.jobs.people || []).filter(p => p.id !== me);
    return top(true) + '<div class="head"><span class="pic">' + cardPic(wo) + '</span><span><div class="serial">' + esc(wo.serial || '') + '</div><div class="sec">' + s.section + ' · ' + esc(secName(s)) + '</div></span></div>' +
      '<div class="ppe">' + ppe + '<span data-act="tools">🧰</span>' + (E.flDrawings(wo.plan).some(x => picOf(x)) ? '<span data-act="drawings">📐</span>' : '') + '</div>' +
      '<div class="grow"></div><div class="crew"><button class="person in">' + esc(S.person.name) + '</button>' +
      others.map(p => '<button class="person' + (S.crewPick.indexOf(p.id) >= 0 ? ' in' : '') + '" data-act="crew" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
      '<div class="bottom"><button class="main go" data-act="start">▶ ' + esc(w('start')) + '</button></div>';
  }
  function current() {
    const v = view(), wo = woOf(S.wo);
    const run = v.runs.find(r => r.run_id === S.run);
    const list = E.flRunSteps(E.flSteps(wo.plan.steps, S.section), run);   /* 80b: from the run's restart step */
    const recs = v.records.filter(r => r.run_id === S.run);
    return { v: v, wo: wo, run: run, list: list, recs: recs, next: E.flNext(list, recs, run, secOf(wo, S.section)) };   /* 83: the choice after a ✗ */
  }
  function drawStep() {
    const c = current();
    if (!c.run) { S.screen = 'jobs'; return drawJobs(); }
    const at = c.next.index, step = c.list[at];
    const crew = helpersOf(c.v, S.run);
    const helpers = crew.length ? '<div class="helpers">' + crew.map(h => '<button class="' + (h.in ? '' : 'out') + '" data-act="helper" data-id="' + esc(h.id) + '">' + esc(nameOf(h.id)) + '</button>').join('') + '</div>' : '';
    const canPause = c.run.status === 'Running' || c.run.status === 'On hold';
    const bar = '<div class="bar"><button class="of" data-act="steps">' + Math.min(at + 1, c.list.length) + ' / ' + c.list.length + '</button><span class="num">' + esc(c.wo.serial || '') + '</span>' +
      (c.run.attempt > 1 ? '<span class="num">🔁 ' + (c.run.attempt - 1) + '</span>' : '') + '</div>';
    /* 82b (0t12): ⏸ moves down beside ✗ (used every pause), in the bottom row of each step screen */
    const pz = canPause ? '<button class="icon-btn pause" data-act="pause">⏸</button>' : '';
    if (c.run.status === 'Paused') {
      const p = c.v.pauses.filter(x => x.run_id === S.run && !x.resumed_at).pop();
      const ic = p ? (E.PAUSE_REASONS.find(x => x[0] === p.reason) || ['', '⏸'])[1] : '⏸';
      return top(true) + '<div class="paused"><div class="big">⏸</div><div class="why">' + ic + ' ' + esc(p ? w(p.reason) : '') + '</div></div>' +
        '<div class="bottom"><button class="main go" data-act="resume">▶</button></div>';
    }
    if (c.run.status === 'Stopped') {
      return top(true) + bar + '<div class="paused stop"><div class="big">🛑</div><div class="why">🔔 ' + esc(c.wo.serial || '') + ' · ' + S.section + '</div></div>';
    }
    if (c.next.repair) {
      const failed = c.list.filter(s => c.next.failed.indexOf(s.key) >= 0);
      const rp = E.flRepeat(secOf(c.wo, S.section), c.list, c.recs, c.run);
      const lim = E.flRepairs(c.list, c.run);
      return top(true) + bar + helpers + '<div class="repair"><div class="big">🔧</div>' + failed.map(s => '<div class="fail"><span class="num">' + esc(s.step_no) + '</span> ✗ ' +
        esc(s.if_fail || '').replace(/\n/g, '<br>') + '</div>').join('') + '</div>' +
        '<div class="bottom"><button class="main ' + (lim.stop ? 'stop' : 'go') + '" data-act="repeat">' + (lim.stop ? '🛑 🔔' : '🔁 ' + esc(rp ? rp.from : '')) + '</button></div>';
    }
    if (c.next.end) {
      return top(true) + bar + helpers + '<div class="grow"></div><div class="bottom"><button class="main go" data-act="finish">✓ ' + esc(w('finish')) + '</button></div>';
    }
    const warn = E.flWarnIcons(step.warning);
    const pic = stepPic(step, c.wo);
    const head = (warn.length ? '<div class="warn">' + warn.map(x => WARN_ICON[x]).join(' ') + '</div>' : '') +
      lineHtml(step) + '</div>';
    /* 83 (5.1): after ✓ on the ✗ screen: 🔁 do it again or 🙋 ask the supervisor; ‹ unticks the ✗ (within the minute, as ↩️) */
    if (c.next.choose || (c.next.wait && c.next.ask)) {
      const rec = E.flView([step], c.recs, c.run)[0] || {};
      const fv = E.flFailView(step, rec.reading === undefined || rec.reading === null ? '' : rec.reading);
      const failBox = '<div class="failbox">' + (fv.reading ? '<div class="failread"><b class="bad">' + esc(fv.reading) + ' ✗</b>' + (fv.target ? '<span class="tgt">' + esc(fv.target) + '</span>' : '') + '</div>' : '') +
        '<div class="failcode">✗ ' + esc(rec.defect_code || '') + codeName(c.wo, rec.defect_code) + '</div>' +
        (E.flIfFail(step, S.lang) ? '<div class="iffail">🔧 ' + esc(E.flIfFail(step, S.lang)).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
      if (c.next.ask) {
        return top(true) + bar + helpers + pic + head + failBox + '<div class="grow"></div><div class="bottom"><span class="asked">🙋 ⏳</span><button class="main sign" data-act="sign-here">✍</button></div>';
      }
      const lim = E.flRepairs(c.list, c.run);
      return top(true, 'fail-undo') + bar + helpers + pic + head + failBox + '<div class="grow"></div><div class="bottom choose">' + pz +
        '<button class="ask" data-act="ask">🙋</button><button class="again ' + (lim.stop ? 'stop' : '') + '" data-act="again">' + (lim.stop ? '🛑 🔔' : '🔁') + '</button></div>';
    }
    if (c.next.skip === 'auto') { return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom"><button class="main skipping" disabled>⏭</button></div>'; }
    if (step.step_type === 'Hold') {
      if (c.next.wait) {   /* the hold's line big, as on F4: what the supervisor checks (FLOOR_TRY_10DEC finding 3) */
        return top(true) + bar + helpers + pic + '<div class="holdcard"><div class="big">⏳</div>' + head + '</div>' +
          '<div class="bottom">' + pz + '<button class="main sign" data-act="sign-here">✍</button></div>';
      }
      return top(true) + bar + helpers + pic + '<div class="holdcard"><div class="big">⏳</div>' + head + '</div><div class="bottom">' + pz + '<button class="main stop" data-act="hold">' + esc(w('hold')) + '</button></div>';
    }
    if (step.step_type === 'Reading') {
      const has = x => x !== null && x !== undefined;
      const lim = step.limit_status === 'Given' && (has(step.min) || has(step.max));
      const tgt = lim ? '<div class="target"><b>' + (has(step.min) ? esc(step.min) : '') + '</b><span class="scale"><span class="ok"></span>' + markOf(step) + '</span><b>' + (has(step.max) ? esc(step.max) : '') + '</b> ' + esc(step.unit || '') + '</div>'
        : '<div class="target">' + esc(step.unit || '') + '</div>';
      const cls = S.flash ? (S.flash === 'OK' || S.flash === 'RECORDED' ? 'good' : 'bad') : S.slip ? 'slip' : '';
      const sh = stepShow(step, c.wo);
      const pb = !sh ? '' : sh.kind === 'photo' ? '<button class="icon-btn picbtn" data-act="photo" data-n="' + esc(sh.n) + '">🖼</button>'
        : '<button class="icon-btn picbtn" data-act="pics" data-key="' + esc(step.key) + '">🖼</button>';
      return top(true) + bar.replace(/<\/div>$/, pb + '</div>') + helpers + head + '<div class="grow"></div>' + tgt + '<div class="entry ' + cls + '">' + esc(S.entry || ' ') + (S.flash ? (cls === 'good' ? ' ✓' : ' ✗') : '') + '</div>' + pad('num') +
        '<div class="bottom">' + pz + '<button class="main go" data-act="enter">⏎</button></div>';
    }
    if (E.flAsks(step, c.list) === 'yesno') {
      if (S.setupPick) {
        const su = E.flSetups(c.v.J.setups || [], c.wo.sop_id, S.section, nowIso());
        return top(true) + bar + head + '<div class="tiles">' + su.map(x => '<button class="tile" data-act="setup-from" data-wo="' + esc(x.wo_id) + '">' + esc(x.serial || x.wo_id) + '</button>').join('') +
          (su.length ? '' : '<div class="empty">✗</div>') + '</div><div class="bottom"><button class="icon-btn" data-act="setup-back">‹</button></div>';
      }
      return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom yesno">' + pz + '<button class="no" data-act="ans-no">' + esc(w('no')) + '</button><button class="yes" data-act="ans-yes">' + esc(w('yes')) + '</button></div>';
    }
    return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom">' + pz + '<button class="no" data-act="notok">✗</button>' +
      (c.next.skip === 'may' ? '<button class="skipbtn" data-act="skip">⏭</button>' : '') + '<button class="yes" data-act="ok">✓</button></div>';
  }
  /* build 80c (FROM_UI_CHAT_11DEC.md): the step line as a newcomer needs it (engine flParts): the verb once, big, when the clubbed parts share
     it; each part with the numbers of its own Check part, big and bold; an amber ? where the SOP gives no value; the ? button (data-act
     "check") opens the Check in the phone's language. The caller closes the div. */
  /* build 82 (FROM_UI_CHAT_11DEC.md 4.2): a step changed live since the lead started the section shows 🆕 beside its number (engine flNewMark) */
  function newMark(step) {
    const v = S.jobs ? view() : null;
    const run = v && S.run ? v.runs.find(r => r.run_id === S.run) : null;
    return E.flNewMark(step, run) ? '<span class="newmark" title="">🆕</span>' : '';
  }
  function lineHtml(step) {
    const p = E.flParts(step, S.lang);
    const val = x => (x.values.length ? x.values.map(v => '<b class="val">' + esc(v) + '</b>').join('') : '') + (x.ask ? '<b class="val ask">?</b>' : '');
    const tool = step.tool ? '<span class="tool">🔧</span>' : '';
    const q = E.flCheckText(step, S.lang) ? '<button class="icon-btn qbtn" data-act="check">?</button>' : '';
    if (p.parts.length === 1 && !p.parts[0].label) {
      const x = p.parts[0];
      return '<div class="line" data-key="' + esc(step.key) + '"><span class="num">' + esc(step.step_no) + '</span>' + newMark(step) + ' ' + esc(x.text) + tool + q +
        (x.values.length || x.ask ? '<div class="vals">' + val(x) + '</div>' : '');
    }
    const many = p.parts.length >= 5 ? ' many' : '';
    return '<div class="line parted' + many + '" data-key="' + esc(step.key) + '"><span class="num">' + esc(step.step_no) + '</span>' + newMark(step) + ' ' + (p.verb ? '<span class="verb">' + esc(p.verb) + '</span>' : '') + tool + q +
      '<div class="parts">' + p.parts.map(x => '<div class="part"><span class="pt"><span class="pl">' + esc(x.label) + '.</span>' + esc(x.text) + '</span>' +
        (x.values.length || x.ask ? '<span class="pv">' + val(x) + '</span>' : '') + '</div>').join('') + '</div>';
  }
  function markOf(step) {
    if (!S.entry) { return ''; }
    const v = Number(S.entry), lo = step.min === undefined || step.min === null ? null : Number(step.min), hi = step.max === undefined || step.max === null ? null : Number(step.max);
    const a = lo === null ? hi * 0.8 : lo, b = hi === null ? lo * 1.2 : hi;
    const span = (b - a) / 0.6, left = Math.max(0, Math.min(100, ((v - (a - span * 0.2)) / span) * 100));
    return '<span class="mark" style="left:' + left.toFixed(1) + '%"></span>';
  }
  function helpersOf(v, runId) {
    const me = S.person.id, out = [];
    v.crew.filter(x => x.run_id === runId && x.person_id !== me).forEach(function (x) {
      let h = out.find(o => o.id === x.person_id); if (!h) { h = { id: x.person_id, in: false }; out.push(h); }
      if (!x.left_at) { h.in = true; }
    });
    return out;
  }
  /* F4d: a code with a photo shows it small in place of ✗ (79c) */
  function codeIcon(wo, code) {
    const d = ((wo && wo.plan.defects) || []).find(x => x.code === code), u = picOf(E.flDefectPhoto(d));
    return u ? '<span class="ic"><img src="' + u + '" alt=""></span>' : '<span class="ic">✗</span>';
  }
  /* F4d: the code's name under it, in the phone's language (79c2: name_gu, the draft mark off; else English) */
  function codeName(wo, code) {
    const d = ((wo && wo.plan.defects) || []).find(x => x.code === code);
    const n = E.flDefectName(d, S.lang);
    return n ? '<span class="nm">' + esc(n) + '</span>' : '';
  }
  /* F4d (83, FROM_UI_CHAT_11DEC 5.1): ‹ back to the step with nothing recorded; the step and its line; the reading against its target, big
     (the reading red); the If fail line as the instruction (🔧); the codes of the section's type (one must be picked: no ✓ without a code);
     📷 asked, never forced; ✓ alone saves */
  function drawDefect() {
    const c = current(), step = c.list[c.next.index], s = secOf(c.wo, S.section), wo0 = c.wo;
    const codes = E.flDefects(c.wo.plan.defects || [], s.name);
    const fv = E.flFailView(step, S.entry), iff = E.flIfFail(step, S.lang);
    return top(true, 'fail-back') + '<div class="line"><span class="num">' + esc(step.step_no) + '</span> ' + esc(E.flLine(step, S.lang)) + '</div>' +
      (fv.reading ? '<div class="failread"><b class="bad">' + esc(fv.reading) + ' ✗</b>' + (fv.target ? '<span class="tgt">' + esc(fv.target) + '</span>' : '') + '</div>' : '') +
      (iff ? '<div class="iffail">🔧 ' + esc(iff).replace(/\n/g, '<br>') + '</div>' : '') +
      '<div class="grow"></div><div class="codes">' + codes.map(k => '<button class="code' + (S.defect === k ? ' on' : '') + '" data-act="code" data-k="' + esc(k) + '">' + codeIcon(wo0, k) + '<small>' + esc(k) + '</small>' + codeName(wo0, k) + '</button>').join('') + '</div>' +
      '<div class="bottom"><label class="shot camin">' + (S.shotUrl ? '<img src="' + S.shotUrl + '" alt="">' : '📷') +   /* 83: 📷 beside ✓, so ✓ stays on the screen */
      '<input id="cam" type="file" accept="image/*" capture="environment" hidden></label>' +
      '<button class="yes" data-act="save-notok"' + (S.defect ? '' : ' disabled style="opacity:.4"') + '>✓</button></div>';
  }
  /* ✍ the sign of a hold: on the lead's phone a Supervisor or QC person picks their name and types their PIN (their own token, signed
     out after); on their own phone they come from My jobs. Then ✓ or ✗ with a code */
  function drawSign() {
    const g = S.sign, wo = woOf(g.wo), step = wo && wo.plan.steps.find(x => x.key === g.key);
    const head = '<div class="head"><span class="pic">✍</span><span><div class="serial">' + esc(wo ? wo.serial : '') + '</div><div class="sec">' + esc(step ? step.step_no : '') + ' · ' +
      esc(step ? E.flLine(step, S.lang) : '') + '</div></span></div>';
    const back = '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button></div>';
    const tt = '<div class="top"><span class="me"></span>' + langTiles() + '</div>';   /* 83: the tiles on every screen */
    if (g.step === 'pick') {
      const list = ((S.jobs && S.jobs.people) || []).filter(p => E.flCanSign(p, { lead: g.lead }));
      return tt + head + '<div class="grow"></div><div class="tiles">' + list.map(p => '<button class="tile" data-act="sign-who" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
        (list.length ? '' : '<div class="empty">✗</div>') + back;
    }
    if (g.step === 'pin') {
      let d = ''; for (let i = 0; i < 4; i++) { d += '<i class="' + (i < g.pin.length ? 'on' : '') + '"></i>'; }
      return tt + head + '<div class="grow"></div><div class="pin-name">' + esc(g.who.name) + '</div><div class="dots' + (g.bad ? ' bad' : '') + '">' + d + '</div>' + pad('sign') + back;
    }
    if (g.step === 'code') {
      const s = secOf(wo, g.section), codes = E.flDefects(wo.plan.defects || [], s.name), wo0 = wo;
      return tt + head + '<div class="grow"></div><div class="codes">' + codes.map(k => '<button class="code' + (g.defect === k ? ' on' : '') + '" data-act="sign-code" data-k="' + esc(k) + '">' + codeIcon(wo0, k) + '<small>' + esc(k) + '</small>' + codeName(wo0, k) + '</button>').join('') + '</div>' +
        '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button><button class="yes" data-act="sign-save"' + (g.defect ? '' : ' disabled style="opacity:.4"') + '>✓</button></div>';
    }
    return tt + head + (g.by ? '<div class="pin-name">' + esc(g.by) + '</div>' : '') + (g.err ? '<div class="empty bad">☁ ✗</div>' : '') + '<div class="grow"></div>' +
      '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button><button class="no" data-act="sign-no">✗</button><button class="yes" data-act="sign-ok">✓</button></div>';
  }
  async function sendSign(result, code) {
    const g = S.sign, t = nowIso();
    const row = { kind: 'sign', rec_id: g.rec_id, result: result, defect_code: code || undefined };
    if (g.own) { queue(row); S.sign = null; return go('jobs'); }
    try {
      const id = nextId();
      const out = await rpc('sop_floor_sync', { p_token: g.token, p_rows: [Object.assign(row, { id: id.id, at: t, recorded_at: t })] });
      const x = (out.results || [])[0] || {};
      if (!x.ok) { g.err = x.why || out.why || 'x'; g.step = 'result'; return draw(); }
    } catch (e) { g.err = 'net'; g.step = 'result'; return draw(); }
    try { await rpc('floor_sign_out', { p_token: g.token }); } catch (e) { /* the token ends in 7 days */ }
    S.sign = null; S.screen = 'step'; draw(); return sync();
  }
  /* F6 after Finish: the names and ✓ ✗ only (79d, FLOOR RULES "No work time on the floor": no minutes on any floor screen; the times stay
     recorded on every tap and in the summary, shown later only to a person with See time) */
  /* 83 (5.3): the ✗ steps named (number and code) and one 🏠 button "next job" at the bottom; no hidden "tap anywhere" */
  function drawFinish() {
    const m = E.flDoneView(S.summary);
    return top(false) + '<div class="done"><div class="big">✓</div><div>' + m.people.map(p => esc(nameOf(p))).join(' · ') + '</div><div style="margin-top:12px">✓ ' + m.ok + ' · ✗ ' + m.notok + '</div>' +
      ((S.doneFails || []).length ? '<div class="fails">' + S.doneFails.map(x => '<div>✗ ' + esc(x.step_no) + ' ' + esc(x.code) + '</div>').join('') + '</div>' : '') +
      '<div class="grow"></div><div class="bottom"><button class="main go" data-act="home">🏠 ' + esc(w('next')) + '</button></div></div>';
  }
  function drawSettings() {
    const L = [['gu', 'ગુજરાતી'], ['en', 'English'], ['hi', 'हिंदी']];
    /* 82b (0t12): Sign out (rare) at the top, the languages at the bottom */
    return top(true) + '<button class="out-btn" data-act="signout">' + esc(w('out')) + '</button>' +
      '<div class="builds">Floor App ' + esc(CONFIG.floor_build) + ' · SOP Builder ' + esc(CONFIG.builder_build) + ' · ' + esc(dev) + '</div><div class="grow"></div>' +
      '<div class="langs">' + L.map(l => '<button class="lang' + (S.lang === l[0] ? ' on' : '') + '" data-act="lang" data-k="' + l[0] + '"' + '>' + l[1] + '</button>').join('') + '</div>';
  }
  function drawOverlay() {
    if (!S.overlay) { return ''; }
    const wo = woOf(S.wo);
    let inner = '';
    if (S.overlay === 'refused') {   /* the red cloud: each refused row, its step and its reason as an icon; ✕ lets it go (finding 2) */
      inner = '<div class="list refused">' + E.flQueue(S.queue).refused.map(function (r) {
        const w0 = woOf(r.wo_id || (view().runs.find(x => x.run_id === r.run_id) || {}).wo_id);
        const no = r.key && w0 ? stepNo(w0, r.key) : r.kind;
        return '<div><b>' + E.flWhyIcon(r.refused) + '</b> ' + esc(w0 ? w0.serial : '') + ' · ' + esc(no) + ' <button class="icon-btn" data-act="drop" data-id="' + esc(r.id) + '">✕</button></div>';
      }).join('') + '</div>';
    }
    if (S.overlay === 'pause') {
      inner = '<div class="reasons">' + E.PAUSE_REASONS.map(r => '<button class="reason" data-act="pause-why" data-k="' + esc(r[0]) + '"><span class="ic">' + r[1] + '</span>' + esc(w(r[0])) + '</button>').join('') + '</div>';
    }
    if (S.overlay === 'photo') {   /* the photo full screen; the page allows pinch to zoom */
      const u = picOf(S.photoName);
      inner = u ? '<img class="full" src="' + u + '" alt="">' : '';
    }
    if (S.overlay === 'pics') {   /* 79c3: the step's pictures or the drawings full screen, one under the other; pinch to zoom */
      inner = '<div class="pics">' + (S.picList || []).filter(x => picOf(x)).map(x => '<img class="full" src="' + picOf(x) + '" alt="">').join('') + '</div>';
    }
    if (S.overlay === 'check') {   /* 80c: the Check of the step in the phone's language, as one big text (FROM_UI_CHAT_11DEC 2.3) */
      const c = current(), st = c.list[c.next.index];
      inner = st ? '<div class="checktext"><span class="num">' + esc(st.step_no) + '</span><br>' + esc(E.flCheckText(st, S.lang)).replace(/\n/g, '<br>') + '</div>' : '';
    }
    if (S.overlay === 'edit') {   /* 83: ✏ the Live edits page on this step (its rules stay: FROM_UI_CHAT_11DEC part 4) */
      const st = wo && wo.plan.steps.find(x => x.key === S.editKey);
      const href = new URL('../live/?sop=' + encodeURIComponent(wo.sop_id) + '&rev=' + encodeURIComponent(wo.rev) + '&key=' + encodeURIComponent(S.editKey || ''), location.href).href;
      inner = st ? '<div class="editmenu"><div><span class="num">' + esc(st.step_no) + '</span> ' + esc(E.flLine(st, S.lang)) + '</div><a class="main go linkbtn" data-act="edit-step" href="' + esc(href) + '">✏</a></div>' : '';
    }
    if (S.overlay === 'tools') { inner = '<div class="list">' + (wo.plan.tools || []).map(t => '<div>🔧 ' + esc(t.name) + '</div>').join('') + '</div>'; }
    if (S.overlay === 'steps') {
      const c = current();
      inner = '<div class="list">' + c.list.map(function (s) {
        const r = E.flView([s], c.recs, c.run)[0];
        const m = !r ? '○' : r.result === 'NOT OK' || r.sign_result === 'NOT OK' ? '✗' : r.result === 'HOLD' ? '⏳' : r.result === 'SKIPPED' ? '⏭' : '✓';
        const can = r && E.flCanUndo(Object.assign({ operator_at: r.operator_at || r.at }, r), c.run, nowIso());   /* untick within a minute (finding 4) */
        return '<div data-key="' + esc(s.key) + '"' + (can ? ' class="undo" data-act="undo" data-rec="' + esc(r.rec_id) + '"' : '') + '><b>' + m + '</b> ' + esc(s.step_no) + ' ' + esc(E.flLine(s, S.lang)) + (can ? ' <span class="ic">↩️</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    return '<div class="overlay' + (S.overlay === 'check' ? ' solid' : '') + (S.overlay === 'pause' ? ' low' : '') + '"><button class="icon-btn close" data-act="close">✕</button><div style="margin-top:64px">' + inner + '</div></div>';
  }
  /* a short lock after each tick: the next step slides in, its buttons live again after 0.8 s (FLOOR_TRY_10DEC finding 4) */
  const LOCK_MS = 800;
  const TICKS = ['ok', 'notok', 'hold', 'skip', 'ans-no', 'ans-yes', 'enter'];
  function lockTicks() { S.lockUntil = Date.now() + LOCK_MS; setTimeout(draw, LOCK_MS + 20); }
  /* build 82b (NEXT JOB 0t13): the first screen of the floor link, before sign-in: one big button at the bottom (engine flInstallCase) */
  const INSTALL_KEYS = { installed: 'fz.floor.installed', no: 'fz.floor.noinstall' };
  function drawInstall() {
    const x = '<div class="top"><span class="me"></span><button class="icon-btn" data-act="no-install">✕</button></div>';
    const logo = '<div class="install-logo"><img src="icons/floor-512.png" alt=""></div><div class="grow"></div>';
    if (S.install === 'install') {
      return x + logo + '<div class="bottom"><button class="main go" data-act="install"' + (S.bip ? '' : ' data-wait="1"') + '>⬇ ઇન્સ્ટોલ / Install</button></div>';
    }
    if (S.install === 'chrome') {
      const href = 'intent://' + location.host + location.pathname + '#Intent;scheme=' + location.protocol.replace(':', '') + ';package=com.android.chrome;end';
      return x + logo + '<div class="bottom"><a class="main go linkbtn" data-act="open-chrome" href="' + esc(href) + '">🌐 Chrome માં ખોલો / Open in Chrome</a></div>';
    }
    /* an iPhone: Share, then Add to Home Screen, as a picture (no sentence) */
    return x + logo + '<div class="ios-taps"><span class="tap">⬆︎</span><span class="arrow">➜</span><span class="tap">⊞ ＋</span></div>';
  }
  function draw() {
    let h;
    if (!S.token && (S.install === 'install' || S.install === 'chrome' || S.install === 'ios')) { app.innerHTML = drawInstall(); app.dataset.screen = 'install'; return; }
    if (!S.token) { h = S.screen === 'pin' ? drawPin() : drawSignIn(); }
    else if (S.screen === 'start') { h = drawStart(); }
    else if (S.screen === 'step') { h = drawStep(); }
    else if (S.screen === 'defect') { h = drawDefect(); }
    else if (S.screen === 'finish') { h = drawFinish(); }
    else if (S.screen === 'settings') { h = drawSettings(); }
    else if (S.screen === 'sign' && S.sign) { h = drawSign(); }
    else { h = drawJobs(); }
    app.innerHTML = h + drawOverlay();
    if (S.lockUntil && Date.now() < S.lockUntil) { app.querySelectorAll(TICKS.map(t => '[data-act="' + t + '"]').join(',')).forEach(b => b.classList.add('locked')); }
    const fresh = app.querySelector('.line'); if (fresh && S.slideKey !== fresh.textContent) { S.slideKey = fresh.textContent; fresh.classList.add('slide'); }
    app.classList.toggle('reading', !!app.querySelector('[data-act="enter"]'));
    app.dataset.screen = S.token ? S.screen : (S.screen === 'pin' ? 'pin' : 'signin');
    /* 82b (0t12): a list that grows up opens at its bottom (the running section and the last name nearest the thumb) */
    const shown = app.dataset.screen + '|' + app.querySelectorAll('.card, .tile').length;
    if (shown !== S.shownScreen) { S.shownScreen = shown; if (/^(jobs|signin)\|/.test(shown)) { try { window.scrollTo(0, document.documentElement.scrollHeight); } catch (e) { /* none */ } } }
    const cam = document.getElementById('cam');
    if (cam) { cam.onchange = () => cam.files[0] && takePhoto(cam.files[0]); }
    if (app.querySelector('.skipping') && !S.skipTimer) { S.skipTimer = setTimeout(autoSkip, 350); }
  }
  /* a step its rule skips (flSkip auto: 4.3 to 4.9 after 4.2 = YES, 9.7 after 9.6 PASS, 3.7 after 3.1 to 3.6 OK) goes by itself */
  function autoSkip() {
    S.skipTimer = null;
    if (S.screen !== 'step' || !S.token) { return; }
    const c = current();
    if (!c.run || c.next.skip !== 'auto') { return; }
    queue({ kind: 'step', run_id: S.run, key: c.list[c.next.index].key, result: 'SKIPPED' }); draw();
  }
  function go(screen) { if (screen !== 'jobs' && S.screen === 'jobs') { try { history.pushState({ f: 1 }, ''); } catch (e) { /* file:// */ } } S.screen = screen; S.overlay = null; draw(); }
  window.addEventListener('popstate', function () { if (S.token) { S.screen = 'jobs'; S.overlay = null; draw(); } });

  /* ---- a photo made small on the phone: 1600 px on the long side, JPEG 0.8 (FLOOR_PEOPLE part 9.1) ---- */
  function takePhoto(file) {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob(function (b) { S.shot = b; S.shotUrl = URL.createObjectURL(b); URL.revokeObjectURL(url); draw(); }, 'image/jpeg', 0.8);
    };
    img.src = url;
  }

  /* ---- taps ---- */
  async function act(a, el) {
    const c = (S.screen === 'step' || S.screen === 'defect') ? current() : null;
    if (a === 'no-install') { ls.set(INSTALL_KEYS.no, true); S.install = 'app'; return draw(); }
    if (a === 'install') {
      if (!S.bip) { return; }
      const bip = S.bip; S.bip = null; bip.prompt();
      try { const ch = await bip.userChoice; if (ch && ch.outcome === 'accepted') { ls.set(INSTALL_KEYS.installed, true); S.install = 'app'; } } catch (e) { /* no choice */ }
      return draw();
    }
    if (a === 'pick') { S.pick = (S.people || []).find(p => p.id === el.dataset.id); S.pin = ''; S.screen = 'pin'; return draw(); }
    if (a === 'signin-list') { S.screen = 'signin'; S.pin = ''; return draw(); }
    if (a === 'key' && S.screen === 'sign' && S.sign && S.sign.step === 'pin') {
      const g = S.sign, k = el.dataset.k; g.bad = false;
      if (k === '⌫') { g.pin = g.pin.slice(0, -1); return draw(); }
      if (g.pin.length >= 4 || k === '.') { return; }
      g.pin += k; draw();
      if (g.pin.length === 4) {
        let r;
        try { r = await rpc('floor_sign_in', { p_person: g.who.id, p_pin: g.pin, p_device: 'Floor App ' + CONFIG.floor_build + ' ' + dev + ' (sign)' }); } catch (e) { r = { ok: false, why: 'net' }; }
        if (r.ok) { g.token = r.token; g.by = r.person.name; g.step = 'result'; g.pin = ''; return draw(); }
        g.bad = true; g.pin = ''; draw(); setTimeout(function () { g.bad = false; draw(); }, 1000);
      }
      return;
    }
    if (a === 'super') {
      const v = view();
      if (el.dataset.kind === 'call') { queue({ kind: 'answer', call_id: el.dataset.id }); return draw(); }
      const h = v.holds.find(x => x.rec_id === el.dataset.id); if (!h) { return; }
      S.sign = { rec_id: h.rec_id, wo: h.wo_id, section: h.section, key: h.key, lead: h.lead, own: true, step: 'result', ask: !!h.ask };
      return go('sign');
    }
    if (a === 'sign-here') {
      const c0 = current(), st = c0.list[c0.next.index], rec = E.flView([st], c0.recs, c0.run)[0];
      if (!rec || rec.local || !rec.rec_id) { return sync(); }   /* the hold must reach the server before it is signed */
      S.sign = { rec_id: rec.rec_id, wo: S.wo, section: S.section, key: st.key, lead: S.person.id, own: false, step: 'pick', pin: '', ask: rec.result === 'NOT OK' };
      return go('sign');
    }
    if (a === 'sign-who') { const p = ((S.jobs && S.jobs.people) || []).find(x => x.id === el.dataset.id); S.sign.who = p; S.sign.step = 'pin'; S.sign.pin = ''; return draw(); }
    if (a === 'sign-cancel') {
      const g = S.sign; S.sign = null;
      if (g && g.token && !g.own) { rpc('floor_sign_out', { p_token: g.token }).catch(() => null); }
      return go(g && g.own ? 'jobs' : 'step');
    }
    if (a === 'sign-ok') { return sendSign('OK'); }
    if (a === 'sign-no') { if (S.sign.ask) { return sendSign('NOT OK'); } S.sign.step = 'code'; S.sign.defect = null; return draw(); }   /* 83: an asked ✗ keeps its code */
    if (a === 'sign-code') { S.sign.defect = el.dataset.k; return draw(); }
    if (a === 'sign-save') { if (!S.sign.defect) { return; } return sendSign('NOT OK', S.sign.defect); }
    if (a === 'check') { S.overlay = 'check'; return draw(); }
    if (a === 'pause') { S.overlay = 'pause'; return draw(); }
    if (a === 'refused') { S.overlay = 'refused'; return draw(); }
    if (a === 'drop') { S.queue = S.queue.filter(r => r.id !== el.dataset.id); saveQueue(); if (!E.flQueue(S.queue).refused.length) { S.overlay = null; } return draw(); }
    if (a === 'undo') { queue({ kind: 'undo', run_id: S.run, rec_id: el.dataset.rec }); S.overlay = null; return draw(); }
    if (a === 'pause-why') { queue({ kind: 'pause', run_id: S.run, reason: el.dataset.k }); S.overlay = null; return draw(); }
    if (a === 'resume') {
      const p = view().pauses.filter(x => x.run_id === S.run && !x.resumed_at).pop();
      if (p) { queue({ kind: 'resume', run_id: S.run, pause_id: p.pause_id }); }
      return draw();
    }
    if (a === 'key' && !S.token) {
      const k = el.dataset.k; S.pinBad = false;
      if (k === '⌫') { S.pin = S.pin.slice(0, -1); return draw(); }
      if (S.pin.length >= 4) { return; }
      S.pin += k; draw();
      if (S.pin.length === 4) {
        let r;
        try { r = await rpc('floor_sign_in', { p_person: S.pick.id, p_pin: S.pin, p_device: 'Floor App ' + CONFIG.floor_build + ' ' + dev }); } catch (e) { r = { ok: false, why: 'net' }; }
        if (r.ok) { S.token = r.token; S.person = r.person; ls.set(K.token, r.token); ls.set(K.person, r.person); S.screen = 'jobs'; S.pin = ''; draw(); return sync(); }
        S.pinBad = true; S.pin = ''; draw(); setTimeout(function () { S.pinBad = false; draw(); }, 1000);
      }
      return;
    }
    if (a === 'home') { S.summary = null; return go('jobs'); }
    if (a === 'settings') { return go('settings'); }
    if (a === 'bell') { queue({ kind: 'call' }); return draw(); }
    if (a === 'lang') { S.lang = el.dataset.k; ls.set(K.lang, S.lang); return draw(); }
    if (a === 'signout') {
      try { await rpc('floor_sign_out', { p_token: S.token }); } catch (e) { /* offline: the token ends in 7 days */ }
      S.token = null; ls.del(K.token); S.screen = 'signin'; loadPeople(); return draw();
    }
    if (a === 'card') {
      S.wo = el.dataset.wo; S.section = Number(el.dataset.sec); S.run = el.dataset.run || null; S.entry = ''; S.slip = false;
      if (S.run) { return go('step'); }
      S.crewPick = []; return go('start');
    }
    if (a === 'crew') { const id = el.dataset.id, i = S.crewPick.indexOf(id); if (i >= 0) { S.crewPick.splice(i, 1); } else { S.crewPick.push(id); } return draw(); }
    if (a === 'tools' || a === 'steps') { S.overlay = a; return draw(); }
    if (a === 'close') { S.overlay = null; return draw(); }
    if (a === 'photo') { S.photoName = el.dataset.n; S.overlay = 'photo'; return draw(); }
    if (a === 'pics') { const wo = woOf(S.wo), st = wo && wo.plan.steps.find(x => x.key === el.dataset.key); S.picList = st ? E.flStepPictures(st, wo.plan) : []; S.overlay = 'pics'; return draw(); }
    if (a === 'drawings') { S.picList = E.flDrawings(woOf(S.wo).plan); S.overlay = 'pics'; return draw(); }
    if (a === 'start') {
      const r = queue({ kind: 'start', wo_id: S.wo, section: S.section, helpers: S.crewPick.slice() });
      S.run = r.id; return go('step');
    }
    if (a === 'helper') {
      const h = helpersOf(view(), S.run).find(x => x.id === el.dataset.id); const t = nowIso();
      if (h && h.in) { queue({ kind: 'people', run_id: S.run, person_id: h.id, left_at: t, at: t }); } else { queue({ kind: 'people', run_id: S.run, person_id: el.dataset.id, joined_at: t, at: t }); }
      return draw();
    }
    const step = c && c.list[c.next.index];
    if (a === 'skip') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'SKIPPED' }); lockTicks(); return draw(); }
    if (a === 'ans-no') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK', answer: 'NO' }); lockTicks(); return draw(); }
    if (a === 'ans-yes') { S.setupPick = true; return draw(); }
    if (a === 'setup-back') { S.setupPick = false; return draw(); }
    if (a === 'setup-from') { S.setupPick = false; queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK', answer: 'YES', setup_from_wo: el.dataset.wo }); return draw(); }
    if (a === 'ask') {   /* 83: 🙋 the step stays NOT OK with its code; a Supervisor or QC person signs "go ahead" or no */
      const rec = E.flView([step], c.recs, c.run)[0];
      if (!rec || !rec.rec_id) { return; }
      queue({ kind: 'ask', run_id: S.run, rec_id: rec.rec_id }); return draw();
    }
    if (a === 'fail-back') { S.entry = ''; S.defect = null; S.shot = null; S.shotUrl = null; S.slip = false; return go('step'); }   /* 83: nothing recorded */
    if (a === 'fail-undo') {   /* 83: ‹ after ✓: the ✗ unticked within the minute (as ↩️), else My jobs */
      const rec = step && E.flView([step], c.recs, c.run)[0];
      if (rec && E.flCanUndo(Object.assign({ operator_at: rec.operator_at || rec.at }, rec), c.run, nowIso()) && !rec.asked_at) { queue({ kind: 'undo', run_id: S.run, rec_id: rec.rec_id }); return draw(); }
      S.summary = null; return go('jobs');
    }
    if (a === 'repeat' || a === 'again') {   /* 83: 🔁 after a ✗ is the repeat of 79b (the step again in the next attempt; a test section: its repair path) */
      const rp = E.flRepeat(secOf(c.wo, S.section), c.list, c.recs, c.run); if (!rp) { return; }
      queue({ kind: 'repeat', run_id: S.run, keys: rp.keys, stop: E.flRepairs(c.list, c.run).stop || undefined }); return draw();
    }
    if (a === 'ok') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK' }); lockTicks(); return draw(); }
    if (a === 'hold') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'HOLD' }); lockTicks(); return draw(); }
    if (a === 'notok') { S.defect = null; S.shot = null; S.shotUrl = null; S.noPhotoOk = false; return go('defect'); }
    if (a === 'key') {
      const k = el.dataset.k; S.slip = false; S.flash = null;
      if (k === '⌫') { S.entry = S.entry.slice(0, -1); } else if (S.entry.length < 9 && !(k === '.' && S.entry.indexOf('.') >= 0)) { S.entry += k; }
      return draw();
    }
    if (a === 'enter') {
      if (!S.entry || isNaN(Number(S.entry))) { return; }
      const j = E.flJudge(step, S.entry);
      if (j.slip && !S.slip) { S.slip = true; return draw(); }
      S.flash = j.result; S.lockUntil = Date.now() + 1000 + LOCK_MS; draw();   /* no second ⏎ during the flash */
      await new Promise(r => setTimeout(r, 1000));
      S.flash = null; S.slip = false;
      if (j.result === 'NOT OK') { S.defect = null; S.shot = null; S.shotUrl = null; S.noPhotoOk = false; return go('defect'); }
      queue({ kind: 'step', run_id: S.run, key: step.key, reading: Number(S.entry), result: j.result }); S.entry = ''; lockTicks(); return draw();
    }
    if (a === 'code') { S.defect = el.dataset.k; return draw(); }
    if (a === 'save-notok') {
      if (!S.defect) { return; }
      const row = { kind: 'step', run_id: S.run, key: step.key, result: 'NOT OK', defect_code: S.defect };
      if (step.step_type === 'Reading') { row.reading = Number(S.entry); }
      const id = nextId();
      if (S.shot) { await photos.put(id.id, S.shot); row.photo_local = id.id; }
      queue(Object.assign(row, { id: id.id })); S.entry = ''; S.shot = null; S.shotUrl = null; S.defect = null;
      lockTicks(); return go('step');
    }
    if (a === 'finish') {
      const t = nowIso();
      queue({ kind: 'finish', run_id: S.run, at: t });
      const v = view(), run = v.runs.find(r => r.run_id === S.run);
      S.summary = E.flSummary({ started_at: run.started_at, finished_at: t }, v.crew.filter(x => x.run_id === S.run), v.records.filter(r => r.run_id === S.run),
        v.pauses.filter(x => x.run_id === S.run));
      S.doneFails = E.flDoneFails(c.list, v.records.filter(r => r.run_id === S.run));   /* 83: F6 names the ✗ steps */
      return go('finish');
    }
  }
  /* 83 (5.5): a long press (0.6 s) on a step (F4's line, the 3 / 12 list) opens ✏ for an SOP person with edit or approve; anyone else:
     nothing happens */
  let pressT = null;
  const pressEnd = () => { if (pressT) { clearTimeout(pressT); pressT = null; } };
  app.addEventListener('pointerdown', function (e) {
    const el = e.target.closest('.line[data-key], .list [data-key]');
    pressEnd();
    if (!el || !E.flCanEdit(S.person)) { return; }
    const key = el.dataset.key;
    pressT = setTimeout(function () { pressT = null; S.editKey = key; S.overlay = 'edit'; draw(); }, 600);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => app.addEventListener(n, pressEnd));
  app.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) { return; }
    if (TICKS.indexOf(el.dataset.act) >= 0 && S.lockUntil && Date.now() < S.lockUntil) { return; }   /* a double tap ticks nothing */
    act(el.dataset.act, el);
  });

  /* ---- start ---- */
  function loadPeople() {
    return rpc('floor_people_list', {}).then(function (p) { S.people = p; ls.set(K.people, p); S.online = true; draw(); }).catch(function () { S.online = false; draw(); });
  }
  async function begin() {
    /* 82b (0t13): which first screen this phone gets */
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (standalone) { ls.set(INSTALL_KEYS.installed, true); }
    S.install = E.flInstallCase({ ua: navigator.userAgent, standalone: standalone, installed: !!ls.get(INSTALL_KEYS.installed, false), dismissed: !!ls.get(INSTALL_KEYS.no, false) });
    await showKept().catch(() => null);
    if (S.token) {
      draw();
      try {
        const c = await rpc('floor_session_check', { p_token: S.token });
        if (!c.ok) { S.pick = S.person; S.token = null; ls.del(K.token); S.screen = 'pin'; await loadPeople(); return draw(); }
        S.person = c.person; ls.set(K.person, c.person);
      } catch (e) { S.online = false; }
      return sync();
    }
    draw(); loadPeople();
  }
  window.addEventListener('online', () => sync());
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.bip = e; if (S.install === 'install') { draw(); } });
  window.addEventListener('appinstalled', function () { ls.set(INSTALL_KEYS.installed, true); S.install = 'app'; draw(); });
  setInterval(function () { if (S.token && !S.syncing && S.screen === 'jobs') { sync(); } }, 20000);
  /* the SOP Builder's own worker (scope /sop/) keeps the floor files, so the page opens with no network (online only; never on file://) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('../sw_sop.js', { scope: '../' }).catch(function (e) { console.log('[floor] worker: ' + e.message); });
  }
  window.FLOOR = { state: S, sync: sync, view: view, fetchPics: fetchPics };
  begin();
})();
