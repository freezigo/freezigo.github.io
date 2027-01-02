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
   approve (tests/golden73.js, tests/floor83_check.js).
   Build 86 (FROM_UI_CHAT_15DEC.md section 8; spec/example_view_86.md): the switch view. Under the name tiles a small "Office sign-in": the
   ERP login (the one the phone's browser holds, else email and password once); never a name and PIN. After it the switch: four role tiles
   and the active floor people; a tap shows the Floor App as that role or that person, look only (engine flViewScope, flViewAllowed): the
   phone holds no floor token while viewing, every tap that would write does nothing, and the database refuses (public.sop_floor_view
   reads, it writes nothing). A bar on top of every viewed screen ("Viewing as Umesh", engine flViewBar), one tap back to the switch. The
   long press stays for an SOP person with edit (8 e); the New SOP tile on the switch (8 h) (tests/golden84.js, tests/floor86_check.js).
   Build 91 (spec/example_push_rd_91.md): the phone rings for its person's calls with the app shut (handover\FLOOR_PEOPLE.md part 12 A: 🔔
   in Settings and once after a sign-in, from a tap; saved again quietly at a sign-in, a new language or each hour; dropped at Sign out;
   Test ring), and the R&D and Service time (FROM_UI_CHAT_18DEC part 5: the tile 🔬, a job from the list or Other with a note, ▶ ⏸ ⏹ 📝 and
   helpers; no minutes; "Still working?" after 12 hours) (tests/golden91.js, tests/push_rd91_check.js).
   Build 92 (spec/example_office_92.md; FROM_UI_CHAT_18DEC part 6; the ERP's door of handover\FLOOR_PEOPLE.md part 14 C, ERP w312): a person
   with an ERP login signs in with it (Office sign-in), no PIN, and picks one of his floor roles ("Work as"); the phone then holds a floor
   token from floor_office_sign_in and works as for a PIN sign-in, showing the screens of the role picked; the top bar's role button moves
   to another role (a new token, the old one signed out) or to View (86, for floor_view); the name tiles show only people with no ERP
   login (engine flSignInTiles, flOfficeNext, flWorkAsPerson, flWorkAsShown; tests/golden92.js, tests/office92_check.js).
   Build 96 (spec/example_final_96.md; FROM_UI_CHAT_22DEC parts 1 and 2; Floor App build 26): a hold sign can be undone for 1 minute by its
   signer, as a tick (My jobs: the signed card with ↩️ and the seconds left; the lead's phone: the result with ↩️ until the minute ends, the
   signer's token kept for it; the row kind sign_undo); nobody in the run's crew (the lead, a helper, one who left) is offered the sign or
   the call, and the database's refusal says "You worked on this section. Call another supervisor." in the phone's language (engine
   flCanSign, flCallList, flSignUndoLeft; tests/golden96.js, tests/final96_check.js). */
(function () {
  'use strict';
  const E = ENGINE_FLOOR_RUN;
  const O = CONFIG.online;
  const K = { token: 'fz.floor.token', person: 'fz.floor.person', lang: 'fz.floor.lang', dev: 'fz.floor.device', n: 'fz.floor.n', queue: 'fz.floor.queue',
    jobs: 'fz.floor.jobs', people: 'fz.floor.people', pics: 'fz.floor.pics', taps: 'fz.floor.taps', ticks: 'fz.floor.ticks', waits: 'fz.floor.waits', heard: 'fz.floor.heard', called: 'fz.floor.called', office: 'fz.floor.office', store: 'fz.floor.store',
    ring: 'fz.floor.ring', ringAsk: 'fz.floor.ringask', ringSaved: 'fz.floor.ringsaved', rd: 'fz.floor.rd', via: 'fz.floor.via', role: 'fz.floor.role' };
  const WORDS = {
    start: { en: 'Start', gu: 'શરૂ કરો', hi: 'शुरू करें' }, finish: { en: 'Finish', gu: 'પૂરું કરો', hi: 'पूरा करें' },
    hold: { en: 'Hold started', gu: 'હોલ્ડ શરૂ', hi: 'होल्ड शुरू' }, serial: { en: 'Serial', gu: 'સીરીયલ', hi: 'सीरियल' },
    out: { en: 'Sign out', gu: 'બહાર નીકળો', hi: 'बाहर निकलें' },
    people: { en: 'People', gu: 'લોકો', hi: 'लोग' },   /* 97 (28DEC 1 (1)): drafts for Divyal to check */
    yes: { en: 'YES', gu: 'હા', hi: 'हाँ' }, no: { en: 'NO', gu: 'ના', hi: 'नहीं' },
    'No material': { en: 'No material', gu: 'મટીરીયલ નથી', hi: 'मटीरियल नहीं' }, 'Waiting for QC': { en: 'Waiting for QC', gu: 'QC ની રાહ', hi: 'QC का इंतज़ार' },
    'Machine down': { en: 'Machine down', gu: 'મશીન બંધ', hi: 'मशीन बंद' }, 'Called away': { en: 'Called away', gu: 'બીજે બોલાવ્યા', hi: 'कहीं और बुलाया' },
    next: { en: 'Next job', gu: 'આગળનું કામ', hi: 'अगला काम' },
    newsop: { en: 'New SOP', gu: 'નવી SOP', hi: 'नई SOP' },
    /* 89 (16DEC 2 c): the Maintenance call; drafts, Divyal checks (guesses doc) */
    onway: { en: 'On my way', gu: 'રસ્તામાં છું', hi: 'रास्ते में हूँ' }, fixed: { en: 'Fixed', gu: 'ઠીક થયું', hi: 'ठीक हुआ' }, called: { en: 'Called', gu: 'બોલાવ્યા', hi: 'बुलाया' },
    /* 88 (FROM_UI_CHAT_14DEC 2 and 3): the store; drafts, Divyal checks (guesses doc) */
    tostore: { en: 'Done, send to the store', gu: 'પૂરું, સ્ટોરમાં મોકલો', hi: 'पूरा, स्टोर में भेजें' }, given: { en: 'Given', gu: 'આપ્યું', hi: 'दिया' },
    accept: { en: 'Accept', gu: 'લઈ લો', hi: 'ले लें' }, notaccepted: { en: 'Not accepted', gu: 'લીધું નથી', hi: 'नहीं लिया' },
    damaged: { en: 'Damaged', gu: 'નુકસાન', hi: 'नुकसान' }, incomplete: { en: 'Not complete', gu: 'અધૂરું', hi: 'अधूरा' },
    storewait: { en: 'Waiting for the store', gu: 'સ્ટોરની રાહ', hi: 'स्टोर का इंतज़ार' }, finished: { en: 'Finished', gu: 'પૂરું થયું', hi: 'पूरा हुआ' },
    /* 86 (8 a, c): the office sign-in and the switch; drafts, Divyal checks (guesses doc) */
    office: { en: 'Office sign-in', gu: 'ઓફિસ સાઇન-ઇન', hi: 'ऑफ़िस साइन-इन' }, signin: { en: 'Sign in', gu: 'સાઇન ઇન', hi: 'साइन इन' },
    email: { en: 'Email', gu: 'ઇમેઇલ', hi: 'ईमेल' }, password: { en: 'Password', gu: 'પાસવર્ડ', hi: 'पासवर्ड' },
    Lead: { en: 'Lead', gu: 'લીડ', hi: 'लीड' }, Helper: { en: 'Helper', gu: 'હેલ્પર', hi: 'हेल्पर' }, Supervisor: { en: 'Supervisor', gu: 'સુપરવાઇઝર', hi: 'सुपरवाइज़र' }, QC: { en: 'QC', gu: 'QC', hi: 'QC' },   /* 84f (FROM_UI_CHAT_15DEC 2 a): the tile for an SOP person; a draft, Divyal checks */   /* 83: drafts, Divyal checks (guesses doc) */
    /* 84 (FROM_UI_CHAT_11DEC part 6, item 11 and 17 to 19): one word under each icon; drafts, Divyal checks (guesses doc) */
    help: { en: 'Help', gu: 'મદદ', hi: 'मदद' }, pause: { en: 'Pause', gu: 'રોકો', hi: 'रोकें' }, tools: { en: 'Tools', gu: 'સાધનો', hi: 'औज़ार' },
    drawing: { en: 'Drawing', gu: 'ડ્રોઇંગ', hi: 'ड्रॉइंग' }, sign: { en: 'Sign', gu: 'સહી', hi: 'साइन' }, skip: { en: 'Skip', gu: 'છોડો', hi: 'छोड़ें' },
    again: { en: 'Again', gu: 'ફરી', hi: 'फिर से' }, waiting: { en: 'Waiting', gu: 'બાકી', hi: 'बाकी' }, refused: { en: 'Stuck', gu: 'અટક્યું', hi: 'अटका' },
    callqc: { en: 'Call QC', gu: 'QCને બોલાવો', hi: 'QC को बुलाएँ' },   /* 84b (12DEC 4 g) */
    crewsign: { en: 'You worked on this section. Call another supervisor.', gu: 'તમે આ વિભાગમાં કામ કર્યું. બીજા સુપરવાઇઝરને બોલાવો.', hi: 'आपने इस भाग में काम किया। दूसरे सुपरवाइज़र को बुलाएँ।' },   /* 96 (22DEC part 2): drafts, Divyal checks */
    noqc: { en: 'No QC person: the supervisor signs', gu: 'QC વ્યક્તિ નથી: સુપરવાઇઝર સહી કરે', hi: 'QC व्यक्ति नहीं: सुपरवाइज़र साइन करें' },   /* 84e (14DEC 3): drafts, Divyal checks */
    callsup: { en: 'Call supervisor', gu: 'સુપરવાઇઝરને બોલાવો', hi: 'सुपरवाइज़र को बुलाएँ' },
    callother: { en: 'Call another', gu: 'બીજાને બોલાવો', hi: 'दूसरे को बुलाएँ' }, callsyou: { en: 'calls you', gu: 'તમને બોલાવે છે', hi: 'आपको बुला रहे हैं' }, firstcalled: { en: 'Called first', gu: 'પહેલા બોલાવ્યા', hi: 'पहले बुलाया' },   /* 90 (16DEC 3 b): drafts, Divyal checks */   /* 84c (12DEC 5 j, k) */ nowork: { en: 'No work now', gu: 'હમણાં કામ નથી', hi: 'अभी काम नहीं' },
    unclear: { en: 'Not clear', gu: 'સમજાતું નથી', hi: 'समझ नहीं आया' }, tool: { en: 'Tool', gu: 'સાધન', hi: 'औज़ार' }, material: { en: 'Material', gu: 'મટીરીયલ', hi: 'मटीरियल' },
    machine: { en: 'Machine', gu: 'મશીન', hi: 'मशीन' }, safety: { en: 'Safety', gu: 'સલામતી', hi: 'सुरक्षा' }, other: { en: 'Other', gu: 'બીજું', hi: 'अन्य' },
    saved: { en: 'Saved here', gu: 'અહીં સાચવ્યું', hi: 'यहाँ रखा' }, sent: { en: 'Sent', gu: 'મોકલ્યું', hi: 'भेजा' }, seen: { en: 'Seen', gu: 'જોયું', hi: 'देखा' },
    done: { en: 'Done', gu: 'થઈ ગયું', hi: 'हो गया' }, solved: { en: 'Solved?', gu: 'ઉકેલાયું?', hi: 'हल हुआ?' }, nohelper: { en: 'No helper today', gu: 'આજે હેલ્પર નથી', hi: 'आज हेल्पर नहीं' },
    pass: { en: 'Pass to', gu: 'આને આપો', hi: 'इसे दें' }, start_timer: { en: 'Start', gu: 'શરૂ', hi: 'शुरू' }, list: { en: 'Steps', gu: 'સ્ટેપ', hi: 'स्टेप' },
    Safety: { en: 'Safety', gu: 'સલામતી', hi: 'सुरक्षा' },
    goggles: { en: 'Goggles', gu: 'ગોગલ્સ', hi: 'चश्मा' }, gloves: { en: 'Gloves', gu: 'મોજા', hi: 'दस्ताने' }, shoes: { en: 'Safety shoes', gu: 'સેફ્ટી શૂઝ', hi: 'सेफ्टी जूते' },
    sleeves: { en: 'Full sleeves', gu: 'આખી બાંય', hi: 'पूरी बाँह' }, chain: { en: 'Chain', gu: 'સાંકળ', hi: 'चेन' }, mask: { en: 'Mask', gu: 'માસ્ક', hi: 'मास्क' },
    ear: { en: 'Ear plugs', gu: 'કાનના પ્લગ', hi: 'कान के प्लग' }, ppe: { en: 'Safety', gu: 'સલામતી', hi: 'सुरक्षा' },
    /* 91: ringing and the R&D and Service time; drafts, Divyal checks (guesses doc) */
    ring: { en: 'Ring this phone', gu: 'આ ફોન વગાડો', hi: 'यह फ़ोन बजाएँ' }, ringstop: { en: 'Stop ringing', gu: 'રિંગ બંધ', hi: 'रिंग बंद' },
    testring: { en: 'Test ring', gu: 'ટેસ્ટ રિંગ', hi: 'टेस्ट रिंग' }, rd: { en: 'R&D / Service', gu: 'R&D / સર્વિસ', hi: 'R&D / सर्विस' },
    'R&D': { en: 'R&D', gu: 'R&D', hi: 'R&D' }, Service: { en: 'Service', gu: 'સર્વિસ', hi: 'सर्विस' }, resume: { en: 'Resume', gu: 'ફરી શરૂ', hi: 'फिर शुरू' },
    stop: { en: 'Stop', gu: 'બંધ કરો', hi: 'बंद करें' }, note: { en: 'Note', gu: 'નોંધ', hi: 'नोट' }, helpers: { en: 'Helpers', gu: 'હેલ્પર', hi: 'हेल्पर' },
    still: { en: 'Still working?', gu: 'હજી કામ ચાલુ છે?', hi: 'अभी भी काम चल रहा है?' }, save: { en: 'Save', gu: 'સાચવો', hi: 'सहेजें' },
    rdbusy: { en: 'A job is open: stop it first', gu: 'એક કામ ચાલુ છે: પહેલાં બંધ કરો', hi: 'एक काम चालू है: पहले बंद करें' },
    rdsection: { en: 'Pause or leave the section first', gu: 'પહેલાં વિભાગ રોકો અથવા છોડો', hi: 'पहले सेक्शन रोकें या छोड़ें' },
    rdlong: { en: 'Open 12 hours', gu: '12 કલાકથી ચાલુ', hi: '12 घंटे से चालू' }, why: { en: 'Why', gu: 'કેમ', hi: 'क्यों' },
    /* 92: Work as with the ERP login; drafts, Divyal checks (guesses doc) */
    view: { en: 'View', gu: 'જુઓ', hi: 'देखें' }, Store: { en: 'Store', gu: 'સ્ટોર', hi: 'स्टोर' }, Maintenance: { en: 'Maintenance', gu: 'મેઇન્ટેનન્સ', hi: 'मेंटेनेंस' }
  };
  /* 84 (item 16): one word under each refusal icon of the red cloud (drafts) */
  const WHY_WORD = { hold: 'waiting', run_paused: 'pause', run_stopped: 'refused', stopped: 'refused', needs: 'waiting', role: 'refused', not_yours: 'refused', taken: 'refused',
    defect_code: 'refused', photo: 'refused', sign_in: 'refused', steps_open: 'waiting', asked: 'waiting', not_open: 'refused', why: 'refused', kind: 'refused',
    crew: 'crewsign', own: 'crewsign' };   /* 96 (22DEC part 2): the crew's sign refused, in words */
  /* 83 (5.4): the three tiles of the top bar, Vishal 12:41 IST "not gu but ga, ha, e" */
  const LANG_TILES = [['gu', 'ગ'], ['hi', 'ह'], ['en', 'E']];
  /* 84b (FROM_UI_CHAT_12DEC answer 1): ONE tile with the phone's language; a tap opens the three to pick (the name gets its room back) */
  const langTiles = () => '<span class="langtiles"><button class="langtile on" data-act="lang-open">' + (LANG_TILES.find(l => l[0] === S.lang) || LANG_TILES[2])[1] + '</button></span>';
  const langPick = () => '<div class="langpick">' + LANG_TILES.map(l => '<button class="langtile big' + (S.lang === l[0] ? ' on' : '') + '" data-act="lang" data-k="' + l[0] + '">' + l[1] + '</button>').join('') + '</div>';
  const WARN_ICON = { goggles: '🥽', fire: '🔥', fumes: '💨', cylinder: '🧯', lifting: '👥', wet: '💧', warning: '⚠️' };
  const PPE_ICON = [[/goggle|glass|eye/i, '🥽', 'goggles'], [/glove/i, '🧤', 'gloves'], [/shoe|boot/i, '🥾', 'shoes'], [/sleeve|apron|cloth/i, '🥼', 'sleeves'], [/chain|cylinder/i, '⛓️', 'chain'], [/mask|respirat/i, '😷', 'mask'], [/ear/i, '🎧', 'ear']];
  /* 84: an icon button with its one word under it (item 11) */
  const lab = (act, icon, word, cls, extra) => '<button class="icon-btn lab' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (extra || '') + '><span class="ic">' + icon + '</span><small>' + esc(w(word)) + '</small></button>';
  /* a text in the phone's language: <field>_gu / <field>_hi when given ("(draft)" off), else English */
  const tx = (o, f) => { const v = o && S.lang !== 'en' ? o[f + '_' + S.lang] : null; return v && String(v).trim() ? String(v).replace(/\s*\(draft\)\s*$/i, '') : ((o && o[f]) || ''); };
  /* the step number in its own chip (part 6.9: "6.5 3 થી 4" read as 6.53) */
  const chip = no => '<span class="num chip">' + esc(no) + '</span>';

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
    token: ls.get(K.token, null), store: ls.get(K.store, null), person: ls.get(K.person, null), lang: ls.get(K.lang, 'gu'), jobs: ls.get(K.jobs, null), queue: ls.get(K.queue, []),
    people: ls.get(K.people, []), screen: 'jobs', pick: null, pin: '', pinBad: false, wo: null, section: null, run: null, crewPick: [], entry: '', slip: false,
    flash: null, defect: null, shot: null, shotUrl: null, noPhotoOk: false, overlay: null, syncing: false, online: true, summary: null, sign: null,
    kept: ls.get(K.pics, { have: {}, missing: {} }), picUrl: {}, picBusy: false, photoName: null,
    taps: ls.get(K.taps, {}), ticks: ls.get(K.ticks, {}), waits: ls.get(K.waits, {}), heard: ls.get(K.heard, []), called: ls.get(K.called, {}), call: null, noHelperBy: null, helpPick: null, checkOpen: false,
    rd: ls.get(K.rd, null), rdKind: null, rdOther: null, ringMsg: null,
    via: ls.get(K.via, null), role: ls.get(K.role, null), officeMe: null   /* 92: 'ERP login' and the role picked; null for a PIN sign-in */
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
  /* 89 (16DEC 1 a): while viewing (no floor token) the door is asked with the office login, never with a p_token */
  const readDoor = async function (names) {
    let access = null;
    if (!S.token && S.viewing) { try { const c = await supa(); const g = await c.auth.getSession(); access = g && g.data && g.data.session && g.data.session.access_token; } catch (e) { access = null; } }
    const ask = E.flDoorAsk(S.token, access, names);
    if (!ask) { return { status: 401, j: { why: 'sign_in' } }; }
    return fetch(O.url + '/functions/v1/floor-photo-read', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: O.key, Authorization: 'Bearer ' + (ask.bearer === 'site' ? O.key : access) },
      body: JSON.stringify(ask.body) }).then(r => r.json().catch(() => ({})).then(j => ({ status: r.status, j: j })));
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
    if (S.picBusy || !(S.token || S.viewing) || !S.jobs) { return; }
    S.picBusy = true;
    try {
      const names = [];
      (S.jobs.work_orders || []).forEach(x => E.flPhotoNames(x.plan).forEach(n => { if (names.indexOf(n) < 0) { names.push(n); } }));
      E.flHoldPhotoNames(S.jobs.holds).forEach(n => { if (names.indexOf(n) < 0) { names.push(n); } });   /* 84d (12DEC 5 k): the serial's photo of a hold */
      for (const part of E.flPhotoAsk(names, S.kept, nowIso())) {
        const a = await readDoor(part);
        if (a.status === 401 && S.token) { S.picBusy = false; return signInAgain(); }
        if (E.flDoorWhy(a, 'en')) { S.doorNo = a; S.picBusy = false; return draw(); }   /* 89 (16DEC 1 b): said on the phone, in its language */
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
    const help = (J.help || []).map(h => Object.assign({}, h));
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
      } else if (q.kind === 'sign_undo') {   /* 96 (22DEC part 1): the hold back on the signer's list at once */
        if (q.hold && !holds.some(h => h.rec_id === q.rec_id)) { holds.push(Object.assign({}, q.hold)); }
      } else if (q.kind === 'answer') {
        const i = calls.findIndex(c => c.call_id === q.call_id); if (i >= 0) { calls.splice(i, 1); }
      } else if (q.kind === 'people') {
        if (q.left_at) { const c = crew.find(x => x.run_id === q.run_id && x.person_id === q.person_id && !x.left_at); if (c) { c.left_at = q.left_at; } }
        else if (!crew.some(x => x.run_id === q.run_id && x.person_id === q.person_id && x.joined_at === q.joined_at)) { crew.push({ run_id: q.run_id, person_id: q.person_id, joined_at: q.joined_at, left_at: null }); }
      } else if (q.kind === 'finish') {
        const r = runs.find(x => x.run_id === q.run_id); if (r) { r.status = 'Finished'; r.finished_at = q.at; }
      } else if (q.kind === 'help') {   /* 84: ☁ saved here until the server has it; 🛡️ stops the section at once on this phone */
        if (!help.some(h => h.help_id === q.id) && !(q.note === 'open_already')) {
          help.push({ help_id: q.id, person_id: me, wo_id: q.wo_id, section: q.section, run_id: q.run_id, key: q.key, reason: q.reason, at: q.at, local: !q.sent,
            called: q.called || undefined, to_role: q.called ? 'Maintenance' : undefined });   /* 89: a called Maintenance call */
          const r = q.reason === 'safety' && runs.find(x => x.run_id === q.run_id);
          if (r && r.status !== 'Finished') { r.status = 'Stopped'; r.stop_why = 'safety'; }
        }
      } else if (q.kind === 'help_seen' || q.kind === 'help_done' || q.kind === 'help_solved' || q.kind === 'help_pass' || q.kind === 'help_call') {
        const h = help.find(x => x.help_id === q.help_id);
        if (h && q.kind === 'help_seen') { h.seen_at = h.seen_at || q.at; }
        if (h && q.kind === 'help_done') { h.done_at = h.done_at || q.at; const r = h.reason === 'safety' && runs.find(x => x.run_id === h.run_id && x.stop_why === 'safety'); if (r) { r.status = 'Running'; r.stop_why = null; } }
        if (h && q.kind === 'help_pass') { h.passed_to = q.person_id; }
        if (h && q.kind === 'help_call' && !h.done_at) { h.called = q.person_id; h.seen_at = null; }   /* 89: another Maintenance person */
        if (h && q.kind === 'help_solved') { if (q.solved) { h.solved = true; } else { h.done_at = null; } }
      }
    }
    runs.forEach(function (r) {
      const wo = woOf(r.wo_id);
      const n = wo ? E.flView(E.flRunSteps(E.flSteps(wo.plan.steps, r.section), r), records.filter(x => x.run_id === r.run_id), r).filter(Boolean).length : records.filter(x => x.run_id === r.run_id).length;
      if (r.local || records.some(x => x.local && x.run_id === r.run_id) || n > (r.done || 0)) { r.done = n; }
    });
    return { J: J, runs: runs, records: records, crew: crew, pauses: pauses, holds: holds, calls: calls, help: help };
  }
  const woOf = id => ((S.jobs && S.jobs.work_orders) || []).find(x => x.wo_id === id);
  const secOf = (wo, n) => wo.plan.sections.find(s => s.section === n) || { section: n, name: '' };
  const secName = s => E.flSecName(s, S.lang);   /* 84b (12DEC 2 a): Gujarati and Hindi, the (draft) mark off */
  const nameOf = id => { const p = (S.people || []).concat((S.jobs && S.jobs.people) || []).find(x => x.id === id); return p ? p.name : '?'; };

  /* ---- sync: the waiting rows in order, then My jobs again ---- */
  async function sync() {
    if (!S.token) { return; }
    if (S.syncing) { S.again = true; return; }   /* a row made during a sync goes in the next one, at once */
    S.syncing = true; S.again = false;
    try {
      const q = E.flQueue(S.queue);
      for (const r of q.send) {
        if (r.photo_local && !r.photo_file && !isRd(r)) {
          const blob = await photos.get(r.photo_local);
          if (blob) {
            const a = await sendPhoto(blob, r.key);
            if (a.status === 401) { return signInAgain(); }
            if (!a.j.ok) { r.refused = 'photo_' + a.j.why; saveQueue(); continue; }
            r.photo_file = a.j.path; await photos.del(r.photo_local); delete r.photo_local; saveQueue();
          }
        }
      }
      /* 88: the store's taps (issued, to_store, accepted, not_accepted) go one by one to sop_store_mark */
      for (const r of E.flQueue(S.queue).send.filter(x => x.kind === 'store')) {
        const o = await rpc('sop_store_mark', { p_token: S.token, p_row: Object.assign({ id: r.id, at: r.at, recorded_at: r.recorded_at }, r.store) });
        if (!o.ok && o.why === 'sign_in') { return signInAgain(); }
        if (o.ok) { r.sent = true; } else { r.refused = o.why; }
        saveQueue();
      }
      /* 91 (18DEC 5): the R&D and Service rows go to sop_rd_sync, a note's photo first through the photo door (its Key: the note's id) */
      for (const r of E.flQueue(S.queue).send.filter(isRd)) {
        if (r.photo_local && !r.photo_file) {
          const blob = await photos.get(r.photo_local);
          if (blob) {
            const a = await sendPhoto(blob, r.id);
            if (a.status === 401) { return signInAgain(); }
            if (!a.j.ok) { r.refused = 'photo_' + a.j.why; saveQueue(); continue; }
            r.photo_file = a.j.path; await photos.del(r.photo_local); delete r.photo_local; saveQueue();
          }
        }
      }
      const rdSend = E.flQueue(S.queue).send.filter(r => isRd(r) && !r.photo_local);
      if (rdSend.length) {
        const o = await rpc('sop_rd_sync', { p_token: S.token, p_rows: rdSend.map(clean) });
        if (!o.ok && o.why === 'sign_in') { return signInAgain(); }
        const rr = {}; (o.results || []).forEach(x => { rr[x.id] = x; });
        rdSend.forEach(function (r) { const x = rr[r.id]; if (x && x.ok) { r.sent = true; } else if (x) { r.refused = x.why; } });
        saveQueue();
      }
      const send = E.flQueue(S.queue).send.filter(r => !r.photo_local && r.kind !== 'store' && !isRd(r));   /* a row whose photo is not sent yet waits for the next round */
      if (send.length < E.flQueue(S.queue).send.filter(r => r.kind !== 'store' && !isRd(r)).length) { S.again = true; }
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
      /* 88: the store part (before the step of 88 the call is not there: no store cards, nothing waits) */
      if (j.ok) { try { const st = await rpc('sop_store_jobs', { p_token: S.token }); if (st && st.ok) { S.store = st; ls.set(K.store, st); } } catch (e) { console.log('[floor] store: ' + e.message); } }
      /* 91: the R&D and Service jobs, read once the person has opened the tile (then on every sync), so a phone that never uses it asks
         nothing more */
      if (j.ok && (S.rd || S.screen === 'rd' || S.queue.some(isRd))) { await rdFetch(); }
      if (j.ok) { setTimeout(ringKeep, 0); }
      if (j.ok) { S.jobs = j; ls.set(K.jobs, j); S.person = asMe(j.person); ls.set(K.person, S.person); S.queue = S.queue.filter(r => !r.sent); saveQueue(); setTimeout(fetchPics, 0); }
      S.online = true;
    } catch (e) {
      S.online = false; console.log('[floor] sync: ' + e.message);
    } finally { S.syncing = false; draw(); if (S.again && S.online && S.token) { S.again = false; sync(); } }
  }
  const isRd = r => /^rd_/.test(String((r && r.kind) || ''));
  async function rdFetch() {   /* 91: the open jobs and my open job (public.sop_rd_floor) */
    if (!S.token) { return; }
    try { const rd = await rpc('sop_rd_floor', { p_token: S.token }); if (rd && rd.ok) { S.rd = rd; ls.set(K.rd, rd); } else if (rd && rd.why === 'sign_in') { return signInAgain(); } }
    catch (e) { console.log('[floor] rd: ' + e.message); }
  }
  const clean = function (r) { const o = Object.assign({}, r); delete o.n; delete o.refused; delete o.photo_local; delete o.stop; delete o.hold; return o; };   /* 96: the hold copy of a sign_undo stays on the phone */
  function signInAgain() {
    S.syncing = false; S.token = null; ls.del(K.token);
    if (S.via === 'ERP login') { workAsClear(); return officeOpen(); }   /* 92: an ERP login's token ended (link changed, login off, 7 days): Work as again */
    S.pick = S.person; S.screen = 'pin'; S.pin = ''; draw();
  }
  /* 92: the phone's person while working as one role (the role picked is the phone's choice of screens) */
  const asMe = p => (S.via === 'ERP login' && S.role ? E.flWorkAsPerson(p, S.role) : p);
  function workAsClear() { S.via = null; S.role = null; ls.del(K.via); ls.del(K.role); }
  function queue(row) { if (S.viewing) { console.log('[floor] viewing: nothing is recorded'); return { id: null }; }   /* 86 (8 d): look only */
    const id = row.id ? { id: row.id, n: nextId().n } : nextId(); const r = Object.assign({ recorded_at: nowIso(), at: nowIso() }, row, id); S.queue.push(r); saveQueue(); sync(); return r; }

  /* ---- 91: ringing a shut phone (web push; handover\FLOOR_PEOPLE.md part 12 A). Only for this phone's own sign-in (S.token), never a
     guest's; the database rings only while the sign-in that saved the phone is on ---- */
  const pushThere = () => typeof window !== 'undefined' && 'PushManager' in window && 'serviceWorker' in navigator && typeof Notification !== 'undefined' && /^https?:$/.test(location.protocol);
  const perm = () => (typeof Notification !== 'undefined' ? Notification.permission : 'denied');
  const workerReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((ok, no) => setTimeout(() => no(new Error('no worker')), 4000))]);
  async function ringSave() {   /* steps 1 b to 1 d: the key, this phone's subscription (made again when its key differs), saved for this sign-in */
    const k = await rpc('floor_push_key', {});
    const key = k && k.ok ? E.flRingKey(k.key) : null;
    if (!key) { return 'not_ready'; }
    const reg = await workerReady();
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      const had = sub.options && sub.options.applicationServerKey ? Array.from(new Uint8Array(sub.options.applicationServerKey)) : null;
      if (!E.flRingSameKey(had, key)) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(key) }); }
    const o = await rpc('floor_push_save', { p_token: S.token, p_sub: sub.toJSON(), p_lang: S.lang, p_device: 'Floor App ' + CONFIG.floor_build + ' ' + dev });
    if (!o || !o.ok) { return (o && o.why) || 'service'; }
    ls.set(K.ringSaved, { token: S.token, lang: S.lang, at: nowIso() });
    return 'on';
  }
  async function ringOn() {   /* step 1: always from a tap (an iPhone refuses without one) */
    S.ringMsg = null;
    if (!pushThere()) { S.ringMsg = 'service'; return draw(); }
    try {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { S.ringMsg = 'denied'; ls.set(K.ringAsk, S.token); return draw(); }
      const why = await ringSave();
      if (why === 'token') { return signInAgain(); }
      if (why === 'on') { ls.set(K.ring, 'on'); }
      S.ringMsg = why;
    } catch (e) { console.log('[floor] ring: ' + e.message); S.ringMsg = 'net'; }
    ls.set(K.ringAsk, S.token); draw();
  }
  async function ringKeep() {   /* step 2: quietly at a sign-in, an open, a new language or each hour */
    if (!pushThere() || S.viewing) { return; }
    if (!E.flRingKeep({ ring: ls.get(K.ring, null), permission: perm(), token: S.token, lang: S.lang, saved: ls.get(K.ringSaved, null) }, nowIso())) { return; }
    try { const why = await ringSave(); if (why !== 'on') { console.log('[floor] ring kept: ' + why); } } catch (e) { console.log('[floor] ring kept: ' + e.message); }
  }
  async function ringDrop() {   /* step 3: first thing at every sign out; the browser keeps its subscription for the next person */
    if (!pushThere()) { return null; }
    try {
      const reg = await workerReady(), sub = await reg.pushManager.getSubscription();
      if (sub) { await rpc('floor_push_drop', { p_endpoint: sub.endpoint }); }
      ls.del(K.ringSaved); return sub;
    } catch (e) { console.log('[floor] ring drop: ' + e.message); return null; }
  }
  async function ringOff() {   /* step 4 */
    const sub = await ringDrop();
    try { if (sub) { await sub.unsubscribe(); } } catch (e) { console.log('[floor] ring off: ' + e.message); }
    ls.set(K.ring, 'off'); S.ringMsg = 'off'; draw();
  }
  async function ringTest() {   /* step 5 */
    try {
      const o = await rpc('floor_push_test', { p_token: S.token });
      if (o && !o.ok && o.why === 'token') { return signInAgain(); }
      S.ringMsg = o && o.ok ? 'test' : ((o && o.why) || 'service');
    } catch (e) { S.ringMsg = 'net'; }
    draw();
  }

  /* ---- screens ---- */
  const app = document.getElementById('app');
  function cloud() {
    const q = S.queue, bad = E.flQueue(q).refused.length > 0, wait = q.some(r => !r.refused) || !S.online;
    /* 84 (item 11): a word under ☁ only when rows wait or were refused */
    return '<span class="cloud ' + (bad ? 'bad' : wait ? 'wait' : 'none') + '"' + (bad ? ' data-act="refused"' : '') + ' title="">☁' + (bad || wait ? '<small>' + esc(w(bad ? 'refused' : 'waiting')) + '</small>' : '') + '</span>';
  }
  /* 84 (item 17): 🙋 Help with its word in the top bar of My jobs, the step, pause and ✗ screens (in place of 🔔); the tiles ગ ह E on every
     screen (5.4: the name gives way, never the tiles) */
  function top(back, backAct, noHelp) {
    if (S.viewing) { noHelp = true; }   /* 86: no 🙋 while viewing (it would write) */
    /* 88b (FROM_UI_CHAT_18DEC 4 a; Vishal 18 Dec 2026 01:35 IST): the Home button (the ERP main page) for everyone but leads and helpers */
    const home = E.flHomeShown(E.flRoles(S.person), !!S.office) ? '<a class="homebtn" id="btn-erp-home" href="' + esc((CONFIG.online && CONFIG.online.home_url) || 'https://freezigo.github.io/') + '">🏠<small>ERP</small></a>' : '';
    /* 92: the role picked, a tap moves to another role or to View (only when there is one to move to) */
    const wa = E.flWorkAsShown({ via: S.via, roles: S.officeMe && S.officeMe.roles, view: S.officeMe && S.officeMe.view, viewing: !!S.viewing })
      ? '<button class="icon-btn lab workas-btn" data-act="workas-open"><span class="ic">' + (ROLE_ICON[S.role] || '👷') + '</span><small>' + esc(w(S.role)) + '</small></button>' : '';
    return '<div class="top">' + (back ? '<button class="icon-btn" data-act="' + (backAct || 'home') + '">‹</button>' : '') + home + '<span class="me">' + esc(S.person ? S.person.name : '') + '</span>' +
      wa + langTiles() + cloud() + (noHelp ? '' : lab('help', '🙋', 'help', 'helpbtn')) + (back ? '' : '<button class="icon-btn" data-act="settings">⚙</button>') + '</div>' +
      (S.token && S.jobs ? myHelp(view()) : '');   /* 84 (item 19): my open requests and their state under the top bar of every screen */
  }
  /* 84 (item 19): my open requests, each with its state: ☁ saved here, 📨 sent, 👀 seen, ✓ done ("solved?" ✓ ✗) */
  const STATE_ICON = { saved: '☁', sent: '📨', seen: '👀', done: '✓' };
  const reasonIcon = r => (E.HELP_REASONS.find(x => x[0] === r) || ['', '📝'])[1];
  function myHelp(v) {
    const me = S.person && S.person.id;
    const mine = v.help.filter(h => h.person_id === me && !h.solved);
    if (!mine.length) { return ''; }
    /* 84b (12DEC 2 d): a request marked done asks "Solved?" as a full card: the reason's icon and word big, ✓ and ✗ big at the bottom */
    const dn = mine.find(h => E.flHelpState(h) === 'done');
    if (dn) {
      return '<div class="solvedcard"><div class="sc-why"><span class="ic">' + reasonIcon(dn.reason) + '</span><b>' + esc(w(dn.reason)) + '</b></div><div class="sc-q">' + esc(w('solved')) + '</div>' +
        '<div class="grow"></div><div class="bottom yesno"><button class="no" data-act="help-solved" data-id="' + esc(dn.help_id) + '" data-k="0">✗</button><button class="yes" data-act="help-solved" data-id="' + esc(dn.help_id) + '" data-k="1">✓</button></div></div>';
    }
    return '<div class="myhelp">' + mine.map(function (h) {
      const ms = E.flMaintState(h);   /* 89 (16DEC 2 b, c): 📨 called, 🚶 on his way, with his name; Call another */
      if (ms && ms !== 'fixed') {
        return '<div class="hreq maint ' + ms + '"><span class="ic">' + reasonIcon(h.reason) + '</span><span class="st">' + (ms === 'onway' ? '🚶' : '📨') + '<small>' + esc(w(ms === 'onway' ? 'onway' : 'called')) + '</small></span>' +
          '<span class="who">' + esc(nameOf(h.called)) + '</span><button class="icon-btn callother" data-act="maint-change" data-id="' + esc(h.help_id) + '">🔁<small>' + esc(w('callother')) + '</small></button></div>' + alsoHtml(h.also);
      }
      const st = E.flHelpState(h);
      return '<div class="hreq ' + st + (h.reason === 'safety' ? ' safety' : '') + '"><span class="ic">' + reasonIcon(h.reason) + '</span><span class="st">' + STATE_ICON[st] + '<small>' + esc(w(st)) + '</small></span>' +
        (st === 'done' ? '<span class="solve"><small>' + esc(w('solved')) + '</small><button class="no" data-act="help-solved" data-id="' + esc(h.help_id) + '" data-k="0">✗</button><button class="yes" data-act="help-solved" data-id="' + esc(h.help_id) + '" data-k="1">✓</button></span>' : '') + '</div>' + alsoHtml(h.also);
    }).join('') + '</div>';
  }
  function drawSignIn() {
    const last = ls.get(K.person, null);
    /* build 82b (NEXT JOB 0t12, the thumb zone): the names fill from the bottom, the person last signed in on this phone last (nearest the thumb) */
    const list = E.flSignInTiles(S.people).slice().sort((a, b) => (last && a.id === last.id ? 1 : last && b.id === last.id ? -1 : b.name.localeCompare(a.name)));
    return '<div class="top"><span class="me"></span>' + langTiles() + '</div><div class="grow"></div><div class="tiles">' + list.map(p => '<button class="tile' + (last && p.id === last.id ? ' last' : '') + '" data-act="pick" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
      '<button class="office-link" data-act="office">' + esc(w('office')) + '</button>';   /* 86 (8 a): small, under the name tiles */
  }
  /* ---- build 86: the office sign-in and the switch (FROM_UI_CHAT_15DEC section 8) ---- */
  function drawOffice() {
    const o = S.officeForm || {};
    return '<div class="top"><button class="icon-btn" data-act="office-out">‹</button><span class="me">' + esc(w('office')) + '</span>' + langTiles() + '</div><div class="grow"></div>' +
      '<form class="office-form" onsubmit="return false"><label>' + esc(w('email')) + '<input id="office-email" type="email" autocomplete="username" value="' + esc(o.email || '') + '"></label>' +
      '<label>' + esc(w('password')) + '<input id="office-pass" type="password" autocomplete="current-password"></label>' +
      (S.officeErr ? '<div class="office-err">' + esc(S.officeErr) + '</div>' : '') + '</form>' +
      '<div class="bottom"><button class="main go" data-act="office-go">' + esc(w('signin')) + '</button></div>';
  }
  const ROLE_ICON = { Lead: '👷', Helper: '🤝', Supervisor: '🧑‍💼', QC: '✅', Store: '📦', Maintenance: '⚙️' };
  /* 92 (6 a, b): Work as: one big tile per floor role given to this ERP login, and 👁 View for one who holds floor_view; no roles: one line */
  function drawWorkAs() {
    const o = S.officeMe || {}, live = !!S.token;
    const tiles = (o.roles || []).map(r => '<button class="viewrole workrole' + (live && S.role === r ? ' on' : '') + '" data-act="workas" data-k="' + esc(r) + '"><span class="ic">' + (ROLE_ICON[r] || '👷') + '</span><small>' + esc(w(r)) + '</small></button>').join('') +
      (o.view ? '<button class="viewrole workview" data-act="workas-view"><span class="ic">👁</span><small>' + esc(w('view')) + '</small></button>' : '');
    return '<div class="top"><button class="icon-btn" data-act="' + (live ? 'home' : 'office-out') + '">‹</button><span class="me">' + esc(o.name || '') + '</span>' + langTiles() + '</div>' +
      (S.officeErr ? '<div class="office-err">' + esc(S.officeErr) + '</div>' : '') + '<div class="grow"></div>' + (tiles ? '<div class="viewroles workas">' + tiles + '</div>' : '');
  }
  function drawSwitch() {
    const o = S.office || {}, v = o.viewer || {};
    const rec = v.sop_edit ? '<a class="card rec" href="../record/"><span class="pic">🎥</span><span><div class="serial">' + esc(w('newsop')) + '</div></span><span class="state">●</span></a>' : '';   /* 8 h */
    const roles = '<div class="viewroles">' + (o.roles || []).map(r => '<button class="viewrole" data-act="view-role" data-k="' + esc(r) + '"><span class="ic">' + (ROLE_ICON[r] || '👁') + '</span><small>' + esc(w(r)) + '</small></button>').join('') + '</div>';
    const names = '<div class="tiles viewpeople">' + (o.people || []).map(p => '<button class="tile" data-act="view-person" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>';
    return '<div class="top"><button class="icon-btn" data-act="office-out">‹</button><span class="me">' + esc(v.name || '') + '</span>' + langTiles() + '</div>' +
      (S.officeErr ? '<div class="office-err">' + esc(S.officeErr) + '</div>' : '') + '<div class="grow"></div>' + rec + roles + names;
  }
  function viewBar() { return S.viewing ? '<button class="viewbar" data-act="view-back">👁 ' + esc(E.flViewBar(S.viewing, S.lang)) + '<span class="x">✕</span></button>' +
    (S.doorNo ? '<div class="doorwhy">🖼️ ' + esc(E.flDoorWhy(S.doorNo, S.lang)) + '</div>' : '') : ''; }   /* 89 (16DEC 1 b) */
  /* the ERP's Supabase client, loaded on the first office sign-in only (the floor's own pages need no login) */
  function supa() {
    if (S.client) { return Promise.resolve(S.client); }
    const make = () => { S.client = supabase.createClient(O.url, O.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); return S.client; };
    if (typeof supabase !== 'undefined' && supabase.createClient) { return Promise.resolve(make()); }
    return new Promise(function (ok, no) {
      const sc = document.createElement('script'); sc.src = '../vendor/supabase.js';
      sc.onload = () => ok(make()); sc.onerror = () => no(new Error('the Supabase script did not load'));
      document.head.appendChild(sc);
    });
  }
  async function officeView(as) {
    const c = await supa();
    const r = await c.rpc('sop_floor_view', { p_as: as || {} });
    if (r.error) { throw new Error(r.error.message || String(r.error)); }
    return r.data;
  }
  /* office(): the login the browser holds, else the form; a floor name signed in on this phone is signed out first (8 d) */
  async function officeOpen() {
    S.officeErr = null;
    if (S.token) { await ringDrop(); try { await rpc('floor_sign_out', { p_token: S.token }); } catch (e) { /* the token ends in 7 days */ } S.token = null; ls.del(K.token); }
    workAsClear();
    let sess = null;
    try { const c = await supa(); const g = await c.auth.getSession(); sess = g && g.data && g.data.session; } catch (e) { S.officeErr = e.message; }
    if (!sess) { S.screen = 'office'; return draw(); }
    return officeSwitch();
  }
  /* 92: after the office sign-in, the ERP's door says who this login is on the floor (floor_office_me); no door (an older database, or the
     call failed): the switch of 86 */
  async function officeMe() {
    try { const c = await supa(); const r = await c.rpc('floor_office_me'); return r && !r.error ? r.data : null; } catch (e) { return null; }
  }
  /* 97 (28DEC 1 (1)): the ERP's rule public.floor_people_rights() read with the ERP login's session; offline or refused: null (no 👥) */
  async function peopleRights() {
    if (!S.office) { S.peopleAns = null; return; }
    let a = null;
    try { const c = await supa(); const r = await c.rpc('floor_people_rights'); if (r && r.error) { console.log('[floor] people rights: ' + (r.error.message || r.error)); } else { a = r ? r.data : null; } }
    catch (e) { console.log('[floor] people rights: ' + e.message); }
    S.peopleAns = S.office ? a : null; if (S.screen === 'settings') { draw(); }
  }
  function keepMe(me, nx) { S.officeMe = { name: me && me.person ? me.person.name : '', roles: nx.roles || [], view: !!nx.view }; }
  async function officeSwitch() {
    const me = await officeMe(), nx = E.flOfficeNext(me);
    if (nx.screen === 'switch') { return officeViewSwitch(); }
    if (nx.screen === 'office') { S.officeMe = null; S.officeErr = nx.why ? E.flOfficeWhy(nx.why, S.lang) : null; S.screen = 'office'; return draw(); }
    keepMe(me, nx); S.office = { viewer: null }; ls.set(K.office, true); S.officeErr = nx.why ? E.flOfficeWhy(nx.why, S.lang) : null;
    setTimeout(peopleRights, 0);   /* 97: at each Office sign-in */
    if (nx.auto) { return workAs(nx.auto); }
    S.viewing = null; S.jobs = null; S.person = null; S.screen = 'workas'; draw();
  }
  /* 92 (6 a, b; part 14 C): work as one role: floor_office_sign_in gives a floor token; the old one (another role) is signed out */
  async function workAs(role) {
    if (S.token && S.via === 'ERP login' && S.role === role) { S.screen = 'jobs'; return draw(); }
    let r = null;
    try { const c = await supa(); const x = await c.rpc('floor_office_sign_in', { p_role: role, p_device: 'Floor App ' + CONFIG.floor_build + ' ' + dev }); if (x.error) { throw new Error(x.error.message || String(x.error)); } r = x.data; }
    catch (e) { S.officeErr = E.flOfficeWhy('net', S.lang); return draw(); }
    if (!r || !r.ok) { S.officeErr = E.flOfficeWhy((r && r.why) || 'net', S.lang); if (r && r.why === 'sign_in') { S.screen = 'office'; } return draw(); }
    const old = S.token;
    if (old) { await ringDrop(); rpc('floor_sign_out', { p_token: old }).catch(() => null); }
    S.token = r.token; S.via = 'ERP login'; S.role = r.role || role; S.viewing = null; S.office = S.office || { viewer: null };
    S.person = E.flWorkAsPerson(r.person, S.role);
    ls.set(K.token, S.token); ls.set(K.via, S.via); ls.set(K.role, S.role); ls.set(K.person, S.person); ls.set(K.office, true);
    S.officeErr = null; S.wo = null; S.run = null; S.overlay = null; S.summary = null; S.screen = 'jobs'; draw();
    return sync();
  }
  async function officeViewSwitch() {
    try {
      const d = await officeView({});
      S.office = { viewer: d.viewer, roles: d.roles, people: d.people }; ls.set(K.office, true); S.officeErr = null; setTimeout(peopleRights, 0);   /* 97 */
    } catch (e) { S.office = null; S.officeErr = e.message.replace(/^.*?(Not shown:)/, '$1'); S.screen = 'office'; return draw(); }
    S.viewing = null; S.jobs = null; S.person = null; S.screen = 'switch'; draw();
  }
  async function viewAs(as) {
    try {
      const d = await officeView(as);
      S.viewing = d.viewing; S.jobs = E.flViewScope(d); S.person = d.person; S.online = true; S.doorNo = null;
      S.wo = null; S.run = null; S.overlay = null; S.screen = 'jobs'; draw(); setTimeout(fetchPics, 0);   /* 89: the photos while viewing */
    } catch (e) { S.officeErr = e.message.replace(/^.*?(Not shown:)/, '$1'); S.viewing = null; S.screen = 'switch'; draw(); }
  }
  async function viewRefresh() {
    if (!S.viewing || S.viewBusy) { return; }
    S.viewBusy = true;
    try { const as = S.viewing.role ? { role: S.viewing.role } : { person: S.viewing.person }; const d = await officeView(as); if (S.viewing) { S.jobs = E.flViewScope(d); S.person = d.person; S.online = true; setTimeout(fetchPics, 0); } }
    catch (e) { S.online = false; console.log('[floor] view: ' + e.message); }
    S.viewBusy = false; draw();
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
    const sup = isSuper() ? E.flSuper(v.J.work_orders, v.holds, v.calls, S.person && S.person.id).map(function (x) {
      const wo = woOf(x.wo_id), s = wo ? secOf(wo, x.section) : { section: x.section, name: '' };
      const icon = x.kind === 'hold' ? '✍' : x.why === 'repair_limit' ? '🛑' : '🔔';
      const sub = x.kind === 'hold' ? esc(stepNo(wo, x.key)) : x.why === 'bell' ? esc(nameOf(x.person_id)) : '';
      const fc = x.kind === 'hold' ? E.flFirstCalled(x, S.person && S.person.id, (S.jobs && S.jobs.people) || []) : '';
      const who = (x.kind === 'hold' && x.called ? ' · 🙋 ' + esc(nameOf(x.lead)) : '') + (fc ? ' · ➕ ' + esc(fc) : '');   /* 84c (12DEC 5 k): who calls; 90: who was called first */
      return '<button class="card ' + (x.kind === 'hold' ? 'hold' : x.why === 'repair_limit' ? 'stopped' : 'call') + '" data-act="super" data-kind="' + x.kind + '" data-id="' + esc(x.rec_id || x.call_id) + '">' +
        '<span class="pic">' + icon + '</span><span><div class="serial">' + esc(x.serial || '') + '</div><div class="sec">' + (x.section || '') + ' · ' + esc(secName(s)) + who + '</div></span>' +
        '<span class="state">' + sub + '</span></button>';
    }).join('\u0001') : '';
    /* 96 (22DEC part 1, shape a): a hold I signed: its result with ↩️ and the seconds left, for 1 minute, as a tick */
    const me0 = S.person && S.person.id;
    S.mySigns = (S.mySigns || []).filter(x => E.flSignUndoLeft({ by: me0, at: x.at }, me0, nowIso()) > 0);
    const signed = S.viewing ? '' : S.mySigns.map(function (x) {
      const left = E.flSignUndoLeft({ by: me0, at: x.at }, me0, nowIso()), wo = woOf(x.wo), s = wo ? secOf(wo, x.section) : { section: x.section, name: '' };
      return '<button class="card signed ' + (x.result === 'OK' ? 'ok' : 'bad') + '" data-act="sign-undo" data-id="' + esc(x.rec_id) + '"><span class="pic">' + (x.result === 'OK' ? '✓' : '✗') + '</span><span><div class="serial">' +
        esc(wo ? wo.serial : '') + '</div><div class="sec">' + (x.section || '') + ' · ' + esc(secName(s)) + ' · ' + esc(wo ? stepNo(wo, x.key) : '') + '</div></span><span class="state">↩️<div class="count secs">' + left + '</div></span></button>';
    }).join('\u0001');
    if (signed) { clearTimeout(S.signTimer); S.signTimer = setTimeout(function () { if (S.screen === 'jobs') { draw(); } }, 1000); }
    /* 88 (FROM_UI_CHAT_14DEC 2 and 3): the store's cards: 🏁 a finished tank to send (Supervisor), 📦 a section's parts to give, 🏬 a tank to
       take in (Store); no minutes */
    const store = S.viewing ? [] : E.flStoreCards(S.store, S.queue).map(function (x) {
      const wo = woOf(x.wo_id), s = x.section ? (wo ? secOf(wo, x.section) : { section: x.section, name: '' }) : null;
      const icon = x.kind === 'send' ? '🏁' : x.kind === 'issue' ? '📦' : '🏬';
      const sub = x.kind === 'issue' ? x.section + (s ? ' · ' + esc(secName(s)) : '') : x.kind === 'send' ? (x.why ? '✗ ' + esc(x.why) + (x.by ? ' · ' + esc(x.by) : '') : esc(w('finished'))) : esc(x.by || '');
      return '<button class="card store ' + x.kind + '" data-act="store" data-kind="' + x.kind + '" data-wo="' + esc(x.wo_id) + '" data-sec="' + esc(x.section || '') + '">' +
        '<span class="pic">' + icon + '</span><span><div class="serial">' + esc(x.serial || '') + '</div><div class="sec">' + sub + '</div></span>' +
        '<span class="state">' + (x.kind === 'issue' ? '<div class="count">' + (x.items || []).length + '</div>' : '') + '</span></button>';
    }).join('\u0001');
    /* 84 (item 20): the open help requests on top of the list (🛡️ first, red; then oldest first; no minutes) */
    const inbox = E.flHelpInbox(v.help, S.person && S.person.id, E.flRoles(S.person)).map(function (id) {
      const h = v.help.find(x => x.help_id === id), wo = woOf(h.wo_id), st = wo && h.key ? stepNo(wo, h.key) : '';
      return '<button class="card help' + (h.reason === 'safety' ? ' safety' : '') + '" data-act="inbox" data-id="' + esc(id) + '"><span class="pic">' + reasonIcon(h.reason) + '</span><span><div class="serial">' +
        esc(wo ? wo.serial : '') + '</div><div class="sec">' + esc(nameOf(h.person_id)) + (h.section ? ' · ' + h.section : '') + (st ? ' · ' + esc(st) : '') + '</div></span><span class="state">' +
        (h.seen_at ? '👀' : '🙋') + '</span></button>';
    });
    if (inbox.length) { ring(inbox.length ? E.flHelpInbox(v.help, S.person && S.person.id, E.flRoles(S.person)) : []); }
    /* 84f (FROM_UI_CHAT_15DEC 2 a): an SOP person (edit or approve) gets one tile on top: record a new SOP on the floor (/sop/record/) */
    const recTile = E.flCanEdit(S.person) ? '<a class="card rec" href="../record/"><span class="pic">🎥</span><span><div class="serial">' + esc(w('newsop')) + '</div></span><span class="state">●</span></a>' : '';
    /* 91 (part 12 A step 1): once after a sign-in, from a tap; (18DEC 5 a) the tile R&D / Service beside the work, with my open job */
    const ringCard = E.flRingCard({ push: pushThere(), permission: perm(), ring: ls.get(K.ring, null), asked: ls.get(K.ringAsk, null), token: S.token, viewing: !!S.viewing })
      ? '<div class="tilecard ringcard"><span class="pic">🔔</span><span><div class="serial">' + esc(w('ring')) + '</div></span><span class="state"><button class="icon-btn go" data-act="ring-on">✓</button><button class="icon-btn" data-act="ring-no">✕</button></span></div>' : '';
    const rdSt = S.viewing || !S.token ? null : E.flRdState(S.rd, S.queue);
    const rdTile = S.viewing || !S.token ? '' : '<button class="tilecard rdtile" data-act="rd"><span class="pic">' + (rdSt && rdSt.kind === 'Service' ? '🛠' : '🔬') + '</span><span><div class="serial">' +
      esc(rdSt ? rdSt.name : w('rd')) + '</div>' + (rdSt ? '<div class="sec">' + esc(w(rdSt.kind)) + '</div>' : '') + '</span><span class="state">' + (rdSt ? (rdSt.status === 'Paused' ? '⏸' : '▶') : '') + '</span></button>';
    /* 82b (0t12): the cards stack from the bottom up: the first of the list (the running section, then the holds and calls) lowest */
    const body = (cards.length || sup || signed || store || inbox.length) ? '<div class="grow"></div>' + ringCard + recTile + rdTile + (signed + '\u0001' + sup + '\u0001' + store + '\u0001' + cards.map(function (c) {
      const wo = woOf(c.wo_id), s = secOf(wo, c.section);
      const sw = c.state === 'ready' && !S.viewing ? E.flStoreWait(S.store, c.wo_id, c.section) : null;   /* 88: the section's parts not given yet (the switch On) */
      const icon = sw ? '⏳' : c.state === 'running' ? '▶' : c.state === 'hold' ? '⏳' : c.state === 'paused' ? '⏸' : c.state === 'stopped' ? '🛑' : '✓';
      return '<button class="card ' + c.state + (sw ? ' storewait' : '') + '" data-act="' + (sw ? 'store-wait' : 'card') + '" data-wo="' + esc(c.wo_id) + '" data-sec="' + c.section + '" data-run="' + esc(c.run_id || '') + '">' +
        '<span class="pic">' + cardPic(wo) + '</span><span><div class="serial">' + esc(c.serial || '') + '</div><div class="sec">' + c.section + ' · ' + esc(secName(s)) + '</div></span>' +
        '<span class="state">' + icon + (c.state !== 'ready' ? '<div class="count">' + c.done + ' / ' + c.of + '</div>' : '') + '</span></button>';
    }).join('\u0001')).split('\u0001').filter(Boolean).reverse().join('') + inbox.join('') :
      /* 84 (item 15): no cards: the words for "No work now" and 🙋, in place of ⏳ */
      '<div class="grow"></div>' + ringCard + recTile + rdTile + '<div class="nowork">' + esc(w('nowork')) + '</div><div class="bottom"><button class="main helpmain" data-act="help">🙋 ' + esc(w('help')) + '</button></div>';
    return top(false, null, !(cards.length || sup || signed || store || inbox.length)) + body;   /* 85b (item 23): no work: the big 🙋 alone */
  }
  /* 84 (item 20): sound and vibration while the app is open, once per new request */
  function ring(ids) {
    const fresh = ids.filter(id => S.heard.indexOf(id) < 0);
    if (!fresh.length) { return; }
    S.heard = S.heard.concat(fresh).slice(-200); ls.set(K.heard, S.heard);
    beep();
  }
  function beep() {
    try { if (navigator.vibrate) { navigator.vibrate([300, 150, 300]); } } catch (e) { /* none */ }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) { return; }
      const a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(a.destination);
      o.start(); o.stop(a.currentTime + 0.6);
    } catch (e) { /* no sound */ }
  }
  /* build 82: one person, several roles (engine flRoles) */
  const isSuper = () => !!S.person && E.flRoles(S.person).some(r => r === 'Supervisor' || r === 'QC');
  const stepNo = (wo, key) => { const t = wo && wo.plan.steps.find(x => x.key === key); return t ? t.step_no : ''; };
  const stepCounts = function (x) { const o = {}; x.plan.steps.forEach(s => { o[s.section] = (o[s.section] || 0) + 1; }); return o; };
  function drawStart() {
    const wo = woOf(S.wo), s = secOf(wo, S.section);
    /* 84 (item 16): a word under each PPE icon (drafts); no confirm button (item 13 refused) */
    const ppe = (wo.plan.safety || []).map(a => { const m = (a.icon && PPE_ICON.find(p => p[2] === a.icon)) || PPE_ICON.find(p => p[0].test(a.item));   /* 84b: the icon picked (1.15) first */ return '<span class="ppei"><span>' + (m ? m[1] : '🦺') + '</span><small>' + esc(w(m ? m[2] : 'ppe')) + '</small></span>'; }).join('');
    const me = S.person.id;
    const crewIds = E.flCrewList(S.jobs.people || [], me), others = (S.jobs.people || []).filter(p => crewIds.indexOf(p.id) >= 0);   /* 85b (item 19): leads and helpers */
    /* 84 (item 14): the helpers the section needs (👤 each); Start stays grey until that many are picked, or a Supervisor or QC person
       lets it go with fewer ("no helper today", his PIN on this phone) */
    const need = E.flHelpers(s), picked = S.crewPick.length, ready = picked >= need || !!S.noHelperBy;
    const needRow = need ? '<div class="need">' + Array.from({ length: need }, (x, i) => '<span class="' + (i < picked ? 'in' : '') + '">👤</span>').join('<b>+</b>') +
      (picked < need ? (S.noHelperBy ? '<span class="ok">✓ ' + esc(nameOf(S.noHelperBy)) + '</span>' : '<button class="nohelp" data-act="no-helper">' + esc(w('nohelper')) + '</button>') : '') + '</div>' : '';
    return top(true) + '<div class="head"><span class="pic">' + cardPic(wo) + '</span><span><div class="serial">' + esc(wo.serial || '') + '</div><div class="sec">' + s.section + ' · ' + esc(secName(s)) + '</div></span></div>' +
      '<div class="ppe">' + ppe + lab('tools', '🧰', 'tools') + (E.flDrawings(wo.plan).some(x => picOf(x)) ? lab('drawings', '📐', 'drawing') : '') + '</div>' +
      '<div class="grow"></div>' + needRow + '<div class="crew"><button class="person in">' + esc(S.person.name) + '</button>' +
      others.map(p => '<button class="person' + (S.crewPick.indexOf(p.id) >= 0 ? ' in' : '') + '" data-act="crew" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
      '<div class="bottom"><button class="main go" data-act="start"' + (ready ? '' : ' disabled') + '>▶ ' + esc(w('start')) + '</button></div>';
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
    /* 84 (items 12 and 16): "3 / 12" with a thin progress bar; the serial big with the card photo on every step screen */
    const done = Math.min(at, c.list.length), pct = c.list.length ? Math.round(done * 100 / c.list.length) : 0;
    const bar = '<div class="bar"><button class="of" data-act="steps">' + Math.min(at + 1, c.list.length) + ' / ' + c.list.length + '<span class="prog"><i style="width:' + pct + '%"></i></span></button>' +
      '<span class="serialbar"><span class="pic">' + cardPic(c.wo) + '</span><span class="num">' + esc(c.wo.serial || '') + '</span></span>' +
      (c.run.attempt > 1 ? '<span class="num">🔁 ' + (c.run.attempt - 1) + '</span>' : '') + '</div>';
    /* 82b (0t12): ⏸ moves down beside ✗ (used every pause), in the bottom row of each step screen; 84: its word under it */
    const pz = canPause ? lab('pause', '⏸', 'pause', 'pause') : '';
    if (c.run.status === 'Paused') {
      const p = c.v.pauses.filter(x => x.run_id === S.run && !x.resumed_at).pop();
      const ic = p ? (E.PAUSE_REASONS.find(x => x[0] === p.reason) || ['', '⏸'])[1] : '⏸';
      return top(true) + '<div class="paused"><div class="big">⏸</div><div class="why">' + ic + ' ' + esc(p ? w(p.reason) : '') + '</div></div>' +
        '<div class="bottom"><button class="main go" data-act="resume">▶</button></div>';
    }
    if (c.run.status === 'Stopped') {   /* 84: 🛡️ a safety stop waits for a Supervisor or QC person; the repair limit as 79b */
      const safe = c.run.stop_why === 'safety';
      return top(true) + bar + '<div class="paused stop"><div class="big">' + (safe ? '🛡️' : '🛑') + '</div><div class="why">' + (safe ? '⏳ ' + esc(signers(c.run).join(' · ')) : '🔔 ' + esc(c.wo.serial || '') + ' · ' + S.section) + '</div></div>';
    }
    if (c.next.repair) {
      const failed = c.list.filter(s => c.next.failed.indexOf(s.key) >= 0);
      const rp = E.flRepeat(secOf(c.wo, S.section), c.list, c.recs, c.run);
      const lim = E.flRepairs(c.list, c.run);
      return top(true) + bar + helpers + '<div class="repair"><div class="big">🔧</div>' + failed.map(s => '<div class="fail">' + chip(s.step_no) + ' ✗ ' +
        esc(E.flIfFail(s, S.lang)).replace(/\n/g, '<br>') + '</div>').join('') + '</div>' +
        '<div class="bottom"><button class="main ' + (lim.stop ? 'stop' : 'go') + '" data-act="repeat">' + (lim.stop ? '🛑 🔔' : '🔁 ' + esc(rp ? rp.from : '')) + '</button></div>';
    }
    if (c.next.end) {
      return top(true) + bar + helpers + '<div class="grow"></div><div class="bottom"><button class="main go" data-act="finish">✓ ' + esc(w('finish')) + '</button></div>';
    }
    const warn = E.flWarnIcons(step.warning, step.hazards);   /* 84b (6.4): the icons picked on the step first */
    const gb = E.flGoodBad(step, c.wo.plan.defects || [], S.lang);
    const pic = gb && picOf(gb.good) ? goodBad(gb) : stepPic(step, c.wo);
    /* 84 (item 2): the warning's sentence under its icons, amber, in the phone's language */
    const warnText = E.flWarnText(step, S.lang);
    /* 84b (12DEC 2 b): on a reading screen the warning shows its icons and its first sentence; a tap shows all of it */
    const isRead = step.step_type === 'Reading';
    const first = String(warnText).split(/(?<=[.।])\s+/)[0];
    const wshow = isRead && !S.warnOpen && first !== warnText ? first + ' …' : warnText;
    const head = (warn.length ? '<div class="warn"' + (isRead && first !== warnText ? ' data-act="warn-more"' : '') + '><div class="wicons">' + warn.map(x => WARN_ICON[x] || WARN_ICON.warning).join(' ') + '</div>' + (warnText ? '<div class="wtext">' + esc(wshow) + '</div>' : '') + '</div>' : '') +
      lineHtml(step, c) + '</div>' + extraHtml(step, c);
    /* 83 (5.1): after ✓ on the ✗ screen: 🔁 do it again or 🙋 ask the supervisor; ‹ unticks the ✗ (within the minute, as ↩️) */
    if (c.next.choose || (c.next.wait && c.next.ask)) {
      const rec = E.flView([step], c.recs, c.run)[0] || {};
      const fv = E.flFailView(step, rec.reading === undefined || rec.reading === null ? '' : rec.reading);
      const failBox = '<div class="failbox">' + (fv.reading ? '<div class="failread"><b class="bad">' + esc(unitText(fv.reading, step)) + ' ✗</b>' + (fv.target ? '<span class="tgt">' + esc(unitText(fv.target, step)) + '</span>' : '') + '</div>' : '') +
        '<div class="failcode">✗ ' + esc(rec.defect_code || '') + codeName(c.wo, rec.defect_code) + '</div>' +
        (E.flIfFail(step, S.lang) ? '<div class="iffail">🔧 ' + esc(E.flIfFail(step, S.lang)).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
      if (c.next.ask) {
        return top(true) + bar + helpers + pic + head + failBox + calledHtml(c, step) + '<div class="grow"></div><div class="bottom">' + (calledOf(c, step) ? lab('recall', '🔁', 'callother', 'recall') : '<span class="asked">🙋 ⏳</span>') + lab('sign-here', '✍', 'sign', 'main sign') + '</div>';
      }
      const lim = E.flRepairs(c.list, c.run);
      return top(true, 'fail-undo') + bar + helpers + pic + head + failBox + '<div class="grow"></div><div class="bottom choose">' + pz +
        '<button class="ask" data-act="ask">🙋<small>' + esc(w('callsup')) + '</small></button><button class="again ' + (lim.stop ? 'stop' : '') + '" data-act="again">' + (lim.stop ? '🛑 🔔' : '🔁<small>' + esc(w('again')) + '</small>') + '</button></div>';
    }
    if (c.next.skip === 'auto') { return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom"><button class="main skipping" disabled>⏭</button></div>'; }
    if (step.step_type === 'Hold') {
      if (c.next.wait) {   /* the hold's line big, as on F4: what the supervisor checks (FLOOR_TRY_10DEC finding 3); 84: ⏳ and who can sign */
        return top(true) + bar + helpers + pic + '<div class="holdcard"><div class="big">⏳</div>' + head + calledHtml(c, step, true) + '</div>' +
          '<div class="bottom">' + pz + (calledOf(c, step) ? lab('recall', '🔁', 'callother', 'recall') : '') + lab('sign-here', '✍', 'sign', 'main sign') + '</div>';
      }
      /* 84 (item 11): "Hold started" becomes "🙋 call the supervisor" */
      return top(true) + bar + helpers + pic + '<div class="holdcard"><div class="big">⏳</div>' + head + noQcHtml(step) + '</div><div class="bottom">' + pz + '<button class="main stop" data-act="hold">🙋 ' + esc(w(E.flSignRole(step) === 'QC' ? 'callqc' : 'callsup')) + '</button></div>';
    }
    const wt = E.flWait(step), wk = S.run + '|' + step.key, ws = S.waits[wk];
    if (step.step_type === 'Reading' && !(wt && wt.reading && ws)) {
      const has = x => x !== null && x !== undefined;
      const unit = E.flUnitWord(step.unit, S.lang);
      const lim = step.limit_status === 'Given' && (has(step.min) || has(step.max));
      const tgt = lim ? '<div class="target"><b>' + (has(step.min) ? esc(step.min) : '') + '</b><span class="scale"><span class="ok"></span>' + markOf(step) + '</span><b>' + (has(step.max) ? esc(step.max) : '') + '</b> ' + esc(unit) + '</div>'
        : '<div class="target">' + esc(unit) + '</div>';
      const cls = S.flash ? (S.flash === 'OK' || S.flash === 'RECORDED' ? 'good' : 'bad') : S.slip ? 'slip' : '';
      const sh = stepShow(step, c.wo);
      const pb = !sh ? '' : sh.kind === 'photo' ? '<button class="icon-btn picbtn" data-act="photo" data-n="' + esc(sh.n) + '">🖼</button>'
        : '<button class="icon-btn picbtn" data-act="pics" data-key="' + esc(step.key) + '">🖼</button>';
      if (wt && wt.reading) {   /* 84 (item 5): 9.5.1, ▶ starts the countdown; the phone writes the minutes held at zero */
        return top(true) + bar.replace(/<\/div>$/, pb + '</div>') + helpers + head + '<div class="grow"></div>' + tgt + '<div class="bottom">' + pz +
          '<button class="no" data-act="notok">✗</button><button class="main go" data-act="wait-start">▶ ' + wt.min + ' ' + esc(E.flUnitWord('min', S.lang)) + '</button></div>';
      }
      /* 84b (12DEC 2 b): the keypad and ⏎ stay at the bottom (the dock); the part above scrolls */
      return top(true) + bar.replace(/<\/div>$/, pb + '</div>') + helpers + head + '<div class="grow"></div><div class="dock">' + tgt + '<div class="entry ' + cls + '">' + esc(S.entry || ' ') + (S.flash ? (cls === 'good' ? ' ✓' : ' ✗') : '') + '</div>' + pad('num') +
        '<div class="bottom">' + pz + '<button class="main go" data-act="enter">⏎</button></div></div>';
    }
    if (E.flAsks(step, c.list) === 'yesno') {
      /* 84 (item 9): the phone answers from the set-ups it knows: one exists → its serial with one ✓ (the newest); none → NO by itself */
      const su = E.flSetups(c.v.J.setups || [], c.wo.sop_id, S.section, nowIso()), an = E.flSetupAnswer(su);
      if (S.setupPick) {
        return top(true) + bar + head + '<div class="tiles">' + su.map(x => '<button class="tile" data-act="setup-from" data-wo="' + esc(x.wo_id) + '">' + esc(x.serial || x.wo_id) + '</button>').join('') +
          (su.length ? '' : '<div class="empty">✗</div>') + '</div><div class="bottom"><button class="icon-btn" data-act="setup-back">‹</button></div>';
      }
      /* 84b (12DEC 2 e): NO is the one thing to tap: a live button (no longer grey, no longer by itself) */
      if (an.auto) { return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom">' + pz + '<button class="main go autono" data-act="ans-no">' + esc(w('no')) + ' ⏭</button></div>'; }
      return top(true) + bar + helpers + pic + head + '<div class="setupuse"><span class="ic">🔧</span><b>' + esc(an.use.serial || an.use.wo_id) + '</b></div><div class="grow"></div><div class="bottom yesno">' + pz +
        '<button class="no small" data-act="ans-no">' + esc(w('no')) + '</button><button class="yes" data-act="setup-from" data-wo="' + esc(an.use.wo_id) + '">✓</button></div>';
    }
    /* 84 (item 5): a wait the SOP gives: ▶ starts it; ✓ comes at zero (by itself), or at once for "about" */
    if (wt) {
      if (!ws) {
        return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="bottom">' + pz + '<button class="no" data-act="notok">✗</button>' +
          '<button class="main go" data-act="wait-start">▶ ' + (wt.about ? '≈' : '') + wt.min + ' ' + esc(E.flUnitWord('min', S.lang)) + '</button>' + (wt.about ? '<button class="yes" data-act="ok">✓</button>' : '') + '</div>';
      }
      const left = E.flWaitLeft(ws, wt.min, nowIso());
      return top(true) + bar + helpers + pic + head + '<div class="grow"></div><div class="countdown' + (left ? '' : ' zero') + '" data-wait="' + esc(wk) + '">' + clock(left) + '</div><div class="bottom">' + pz +
        '<button class="no" data-act="notok">✗</button>' + (wt.about || !left ? '<button class="yes" data-act="ok">✓</button>' : '') + '</div>';
    }
    /* 84 (item 4): Repeat count over 1: each ✓ counts one ("1 / 12"); the record goes at the count */
    const rep = E.flRepeatOf(step) > 1 ? E.flTapView(step, S.taps[wk] || []) : null;
    /* 84 (item 7): a list step: ✓ opens when every item is ticked */
    const items = E.flListItems(step, S.lang), tk = S.ticks[wk] || [];
    const allTicked = !items || items.every((x, i) => tk.indexOf(i) >= 0);
    return top(true) + bar + helpers + pic + head + '<div class="grow"></div>' + (rep ? '<div class="reps"><b>' + (rep.n + 1 > rep.of ? rep.of : rep.n + 1) + '</b> / ' + rep.of + '</div>' : '') +
      '<div class="bottom">' + pz + '<button class="no" data-act="notok">✗</button>' +
      (c.next.skip === 'may' ? lab('skip', '⏭', 'skip', 'skipbtn') : '') + '<button class="yes" data-act="ok"' + (allTicked ? '' : ' disabled') + '>✓</button></div>';
  }
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  /* the names of the people who can sign a hold or an asked ✗ of this run (84 item 11: while waiting) */
  function signers(run, step) { return ((S.jobs && S.jobs.people) || []).filter(p => E.flCanSign(p, crewRun(run), step, qcNone())).map(p => p.name); }
  /* 96 (FROM_UI_CHAT_22DEC part 2): the run with its crew (everyone ever on it, a helper who left included): nobody in it is offered the sign */
  function crewRun(run) { return run ? Object.assign({}, run, { crew: view().crew.filter(x => x.run_id === run.run_id).map(x => x.person_id) }) : run; }   /* 84b (12DEC 4 g): the hold's role; 84e: the QC fallback */
  /* 84e (FROM_UI_CHAT_14DEC section 3): while no active floor person holds the QC role, a QC hold is signed by a supervisor; the card says so */
  function qcNone() { return E.flQcNone(S.jobs); }
  function noQcHtml(step) { return step && E.flSignRole(step) === 'QC' && qcNone() ? '<div class="noqc">👷 ' + esc(w('noqc')) + '</div>' : ''; }
  /* 84c (12DEC 5 i, j): the ONE person the lead called to sign this hold or asked ✗ (this phone's last call, else the server's record) */
  function calledOf(c, step) {
    const rec = E.flView([step], c.recs, c.run)[0];
    return S.called[c.run.run_id + '|' + step.key] || (rec && rec.called) || null;
  }
  /* the waiting card: the called person's name big; with nobody called (an older hold), the names who can sign, as in 84b */
  /* 90 (16DEC 3 b): the caller's "Also called: <names>" under the call, never minutes */
  const alsoHtml = also => { const t = E.flAlsoLine(also, S.lang); return t ? '<div class="also">➕ ' + esc(t) + '</div>' : ''; };
  function calledHtml(c, step, hold) {
    const id = calledOf(c, step);
    const rec = (c.recs || []).filter(r => r.key === step.key && !r.undone_at).pop();
    if (id) { return '<div class="called">🙋 <b>' + esc(nameOf(id)) + '</b></div>' + alsoHtml(rec && rec.also); }
    return '<div class="signers">' + (hold ? '' : '⏳ ') + esc(signers(c.run, hold ? step : undefined).join(' · ')) + '</div>';
  }
  /* 84c (12DEC 5 i): the lead picks ONE person of the role (big name tiles, as F1); 🔁 call another shows the list without him */
  function drawCall() {
    const g = S.call, wo = woOf(S.wo);
    const head = '<div class="head"><span class="pic">🙋</span><span><div class="serial">' + esc(wo ? wo.serial : '') + '</div><div class="sec">' + chip(g.step.step_no) + ' ' +
      esc(E.flLine(g.step, S.lang)) + '</div></span></div>';
    const tt = '<div class="top"><span class="me"></span>' + langTiles() + '</div>';
    const list = E.flCallList((S.jobs && S.jobs.people) || [], crewRun(g.run), g.kind === 'ask' ? undefined : g.step, g.not, qcNone());   /* 96: never the crew */
    return tt + head + (g.kind === 'ask' ? '' : noQcHtml(g.step)) + '<div class="grow"></div><div class="tiles">' + list.map(p => '<button class="tile" data-act="call-who" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
      (list.length ? '' : '<div class="empty">✗</div>') + '<div class="bottom"><button class="icon-btn" data-act="call-cancel">‹</button></div>';
  }
  const unitText = (t, step) => String(t).replace(new RegExp(' ' + String(step.unit || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), ' ' + E.flUnitWord(step.unit, S.lang));
  /* 84 (item 6): GOOD with ✓ and each BAD with ✗ and its name, side by side; tap = full screen */
  function goodBad(gb) {
    return '<div class="goodbad"><div class="gb good" data-act="photo" data-n="' + esc(gb.good) + '"><img src="' + picOf(gb.good) + '" alt=""><b>✓</b></div>' +
      gb.bad.filter(b => picOf(b.file)).map(b => '<div class="gb bad" data-act="photo" data-n="' + esc(b.file) + '"><img src="' + picOf(b.file) + '" alt=""><b>✗</b><small>' + esc(b.name) + '</small></div>').join('') + '</div>';
  }
  /* 84: under the line: the Check (item 1; 3 lines and … when long, a tap shows all), the tool's name (item 10), the serial to write (item 8),
     the list to tick (item 7) */
  function extraHtml(step, c) {
    const ck = E.flCheckLine(step, S.lang), tool = E.flToolName(step, S.lang, c.wo.plan.glossary);
    const items = E.flListItems(step, S.lang), wk = S.run + '|' + step.key, tk = S.ticks[wk] || [];
    let h = '';
    if (E.flSerialWrite(step)) { h += '<div class="serialbig">' + esc(c.wo.serial || '') + '</div>'; }
    if (items) {
      h += '<div class="items">' + items.map((x, i) => '<button class="item' + (tk.indexOf(i) >= 0 ? ' on' : '') + '" data-act="item" data-i="' + i + '"><span class="box">' + (tk.indexOf(i) >= 0 ? '✓' : '') + '</span>' + esc(x) + '</button>').join('') + '</div>';
    } else if (ck.text && !E.flParts(step, S.lang).parts.some(x => x.label)) {   /* 84b (12DEC 2 c): a clubbed step shows each Check part under its part, no second block */
      const one = step.step_type === 'Reading';   /* 85b (item 22): above the number pad one full line; a tap opens the rest */
      h += '<div class="checkline' + (one ? (S.checkOpen ? '' : ' one') : (ck.long && !S.checkOpen ? ' clamp' : '')) + '"' + (ck.long || one ? ' data-act="check-more"' : '') + '>' + esc(ck.text) + '</div>';
    }
    if (tool) { h += '<div class="toolname' + (step.step_type === 'Reading' && !S.checkOpen ? ' one' : '') + '">🔧 ' + esc(tool) + '</div>'; }   /* 85b (item 22): one line above the pad */
    return h;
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
  /* 84: the step number in its chip (6.9); the ? button and the 🔧 in the line go: the Check and the tool's name show under it (items 1, 10) */
  function lineHtml(step) {
    const p = E.flParts(step, S.lang), can = E.flCanEdit(S.person);   /* 85b (item 18): the amber ? only to an SOP person who can fill it */
    p.parts.forEach(x => { if (!can) { x.ask = false; } });
    const val = x => (x.values.length ? x.values.map(v => '<b class="val">' + esc(v) + '</b>').join('') : '') + (x.ask && E.flCanEdit(S.person) ? '<b class="val ask">?</b>' : '');
    const tool = '', q = '';
    if (p.parts.length === 1 && !p.parts[0].label) {
      const x = p.parts[0];
      return '<div class="line" data-key="' + esc(step.key) + '">' + chip(step.step_no) + newMark(step) + ' ' + esc(x.text) + tool + q +
        (x.values.length || x.ask ? '<div class="vals">' + val(x) + '</div>' : '');
    }
    const many = p.parts.length >= 5 ? ' many' : '';
    return '<div class="line parted' + many + '" data-key="' + esc(step.key) + '">' + chip(step.step_no) + newMark(step) + ' ' + (p.verb ? '<span class="verb">' + esc(p.verb) + '</span>' : '') + tool + q +
      '<div class="parts">' + p.parts.map(x => '<div class="part"><span class="pt"><span class="pl">' + esc(x.label) + '.</span>' + esc(x.text) + '</span>' +
        (x.values.length || x.ask ? '<span class="pv">' + val(x) + '</span>' : '') + (x.check ? '<div class="pcheck' + (S.checkOpen ? ' open' : '') + '" data-act="check-more">' + esc(x.check) + '</div>' : '') + '</div>').join('') + '</div>';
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
  /* 85b (item 17): the code's name in the phone's language wherever the lead reads a code; the ID is for the reports */
  function codeText(code) {
    const d = (((S.jobs && S.jobs.work_orders) || []).map(x => x.plan.defects || []).reduce((a, b) => a.concat(b), [])).find(x => x.code === code);
    return (d && E.flDefectName(d, S.lang)) || code || '';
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
    return top(true, 'fail-back') + '<div class="line">' + chip(step.step_no) + ' ' + esc(E.flLine(step, S.lang)) + '</div>' +
      (fv.reading ? '<div class="failread"><b class="bad">' + esc(unitText(fv.reading, step)) + ' ✗</b>' + (fv.target ? '<span class="tgt">' + esc(unitText(fv.target, step)) + '</span>' : '') + '</div>' : '') +
      (iff ? '<div class="iffail">🔧 ' + esc(iff).replace(/\n/g, '<br>') + '</div>' : '') +
      '<div class="grow"></div><div class="codes">' + codes.map(k => '<button class="code' + (S.defect === k ? ' on' : '') + '" data-act="code" data-k="' + esc(k) + '">' + codeIcon(wo0, k) + codeName(wo0, k) + '</button>').join('') + '</div>' +
      '<div class="bottom"><label class="shot camin">' + (S.shotUrl ? '<img src="' + S.shotUrl + '" alt="">' : '📷') +   /* 83: 📷 beside ✓, so ✓ stays on the screen */
      '<input id="cam" type="file" accept="image/*" capture="environment" hidden></label>' +
      '<button class="yes" data-act="save-notok"' + (S.defect ? '' : ' disabled style="opacity:.4"') + '>✓</button></div>';
  }
  /* ✍ the sign of a hold: on the lead's phone a Supervisor or QC person picks their name and types their PIN (their own token, signed
     out after); on their own phone they come from My jobs. Then ✓ or ✗ with a code */
  function drawSign() {
    const g = S.sign, wo = woOf(g.wo), step = wo && wo.plan.steps.find(x => x.key === g.key);
    const sp = g.own && picOf(g.serial_photo) ? '<span class="pic serialpic" data-act="photo" data-n="' + esc(g.serial_photo) + '"><img src="' + picOf(g.serial_photo) + '" alt=""></span>' : '<span class="pic">✍</span>';   /* 84d (12DEC 5 k) */
    const head = '<div class="head">' + sp + '<span><div class="serial">' + esc(wo ? wo.serial : '') + '</div><div class="sec">' + (step ? chip(step.step_no) : '') + ' ' +
      esc(step ? E.flLine(step, S.lang) : '') + '</div></span></div>';
    const back = '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button></div>';
    const tt = '<div class="top"><span class="me"></span>' + langTiles() + '</div>';   /* 83: the tiles on every screen */
    if (g.step === 'pick') {
      const list = ((S.jobs && S.jobs.people) || []).filter(p => E.flCanSign(p, crewRun({ run_id: g.run_id, lead: g.lead }), step && step.step_type === 'Hold' ? step : null, qcNone()));   /* 96: never the crew */   /* 84b (12DEC 4 g); 84e: the QC fallback */
      return tt + head + '<div class="grow"></div><div class="tiles">' + list.map(p => '<button class="tile" data-act="sign-who" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
        (list.length ? '' : '<div class="empty">✗</div>') + back;
    }
    if (g.step === 'pin') {
      let d = ''; for (let i = 0; i < 4; i++) { d += '<i class="' + (i < g.pin.length ? 'on' : '') + '"></i>'; }
      return tt + head + '<div class="grow"></div><div class="pin-name">' + esc(g.who.name) + '</div><div class="dots' + (g.bad ? ' bad' : '') + '">' + d + '</div>' + pad('sign') + back;
    }
    if (g.step === 'code') {
      const s = secOf(wo, g.section), codes = E.flDefects(wo.plan.defects || [], s.name), wo0 = wo;
      return tt + head + '<div class="grow"></div><div class="codes">' + codes.map(k => '<button class="code' + (g.defect === k ? ' on' : '') + '" data-act="sign-code" data-k="' + esc(k) + '">' + codeIcon(wo0, k) + codeName(wo0, k) + '</button>').join('') + '</div>' +
        '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button><button class="yes" data-act="sign-save"' + (g.defect ? '' : ' disabled style="opacity:.4"') + '>✓</button></div>';
    }
    /* 84c (12DEC 5 k): on the called person's own phone: who calls him, the Check line, the helpers on the section */
    const ck = step ? E.flCheckLine(step, S.lang).text : '';
    const mine = g.own ? '<div class="callinfo"><div class="caller">🙋 <b>' + esc(nameOf(g.lead)) + '</b> ' + esc(w('callsyou')) + '</div>' + (ck ? '<div class="check">' + esc(ck) + '</div>' : '') +
      ((g.crew || []).length ? '<div class="crew">👥 ' + g.crew.map(id => esc(nameOf(id))).join(' · ') + '</div>' : '') + '</div>' : '';
    const errLine = g.err === 'crew' || g.err === 'own' ? '<div class="empty bad crewsign">✋ ' + esc(w('crewsign')) + '</div>' : g.err ? '<div class="empty bad">☁ ✗</div>' : '';   /* 96 (22DEC part 2) */
    return tt + head + mine + (g.by ? '<div class="pin-name">' + esc(g.by) + '</div>' : '') + errLine + '<div class="grow"></div>' +
      '<div class="bottom"><button class="icon-btn" data-act="sign-cancel">‹</button><button class="no" data-act="sign-no">✗</button><button class="yes" data-act="sign-ok">✓</button></div>';
  }
  async function sendSign(result, code) {
    const g = S.sign, t = nowIso();
    const row = { kind: 'sign', rec_id: g.rec_id, result: result, defect_code: code || undefined };
    if (g.own) {   /* 96 (22DEC part 1): the sign kept on My jobs for its minute, with ↩️ and the seconds left; no second screen, no extra tap */
      const hold = view().holds.find(h => h.rec_id === g.rec_id);
      const r = queue(row);
      if (r && r.id) { S.mySigns = (S.mySigns || []).filter(x => x.rec_id !== g.rec_id).concat([{ rec_id: g.rec_id, sign_id: r.id, at: r.at, result: result, wo: g.wo, section: g.section, key: g.key, hold: hold || null }]); }
      S.sign = null; return go('jobs');
    }
    try {
      const id = nextId();
      Object.assign(row, { id: id.id, at: t, recorded_at: t });
      const out = await rpc('sop_floor_sync', { p_token: g.token, p_rows: [row] });
      const x = (out.results || [])[0] || {};
      if (!x.ok) { g.err = x.why || out.why || 'x'; g.step = 'result'; return draw(); }
    } catch (e) { g.err = 'net'; g.step = 'result'; return draw(); }
    /* 96 (22DEC part 1, shape a): the lead goes on at once; a bar keeps the result with ↩️ and the seconds left for the minute, the signer's
       token kept for it, then signed out */
    signBarEnd();
    S.signBar = { rec_id: g.rec_id, sign_id: row.id, at: row.at, token: g.token, who: g.who || null, result: result };
    S.sign = null; S.screen = 'step'; draw(); return sync();
  }
  /* 96: the minute is over (or another sign came): the signer's token signed out */
  function signBarEnd() {
    const b = S.signBar; if (!b) { return; }
    S.signBar = null; clearTimeout(S.signBarTimer);
    rpc('floor_sign_out', { p_token: b.token }).catch(() => null);   /* the token ends in 7 days anyway */
  }
  function signBarHtml() {
    const b = S.signBar; if (!b) { return ''; }
    const who = b.who && b.who.id, left = E.flSignUndoLeft({ by: who, at: b.at }, who, nowIso());
    if (!left) { setTimeout(signBarEnd, 0); return ''; }
    clearTimeout(S.signBarTimer); S.signBarTimer = setTimeout(function () { if (S.signBar === b) { draw(); } }, 1000);
    return '<div class="signbar ' + (b.result === 'OK' ? 'ok' : 'bad') + '"><span>✍ ' + esc(b.who ? b.who.name : '') + ' ' + (b.result === 'OK' ? '✓' : '✗') + '</span>' +
      (b.err ? '<span class="bad">☁ ✗</span>' : '') + '<button class="signundo" data-act="sign-undo-bar">↩️ <span class="secs">' + left + '</span></button></div>';
  }
  /* 96: ↩️ on the lead's phone: the signer's own token sends the undo; the hold waits for its sign again */
  async function signUndoBar() {
    const b = S.signBar, t = nowIso(); if (!b) { return; }
    try {
      const id = nextId();
      const out = await rpc('sop_floor_sync', { p_token: b.token, p_rows: [{ kind: 'sign_undo', rec_id: b.rec_id, sign_id: b.sign_id, id: id.id, at: t, recorded_at: t }] });
      const x = (out.results || [])[0] || {};
      if (!x.ok) { b.err = x.why || 'x'; return draw(); }
    } catch (e) { b.err = 'net'; return draw(); }
    signBarEnd(); draw(); return sync();
  }
  /* F6 after Finish: the names and ✓ ✗ only (79d, FLOOR RULES "No work time on the floor": no minutes on any floor screen; the times stay
     recorded on every tap and in the summary, shown later only to a person with See time) */
  /* 83 (5.3): the ✗ steps named (number and code) and one 🏠 button "next job" at the bottom; no hidden "tap anywhere" */
  function drawFinish() {
    const m = E.flDoneView(S.summary);
    return top(false) + '<div class="done"><div class="big">✓</div><div>' + m.people.map(p => esc(nameOf(p))).join(' · ') + '</div><div style="margin-top:12px">✓ ' + m.ok + ' · ✗ ' + m.notok + '</div>' +
      ((S.doneFails || []).length ? '<div class="fails">' + S.doneFails.map(x => '<div>✗ ' + esc(x.step_no) + ' ' + esc(codeText(x.code)) + '</div>').join('') + '</div>' : '') +
      '<div class="grow"></div><div class="bottom"><button class="main go" data-act="home">🏠 ' + esc(w('next')) + '</button></div></div>';
  }
  /* ---- 91 (FROM_UI_CHAT_18DEC part 5): R&D and Service; no minutes and no clock on the phone ---- */
  function rdRunOf(st) {
    const m = ((S.rd && S.rd.mine) || []).find(x => x.run_id === st.run_id) || {};
    const q0 = S.queue.find(r => r.id === st.run_id), still = S.queue.filter(r => r.kind === 'rd_still' && r.run_id === st.run_id && !r.refused).map(r => r.at).sort().pop();
    return { status: st.status, started_at: m.started_at || (q0 && q0.at), still_at: still || m.still_at };
  }
  function drawRd() {
    const st = E.flRdState(S.rd, S.queue), F = S.rd || { jobs: [], long: [] }, me = S.person && S.person.id;
    const nm = id => (((S.jobs && S.jobs.people) || []).find(p => p.id === id) || {}).name || '';
    const icon = k => (k === 'Service' ? '🛠' : '🔬');
    let h = top(true, 'home');
    if (st) {
      h += '<div class="card rdhead"><span class="pic">' + icon(st.kind) + '</span><span><div class="serial">' + esc(st.name) + '</div><div class="sec">' + esc(w(st.kind)) +
        (st.helpers.length ? ' · 👥 ' + st.helpers.map(id => esc(nm(id))).join(' · ') : '') + '</div></span><span class="state">' + (st.status === 'Paused' ? '⏸' : '▶') + '</span></div>';
      if (E.flRdLong(rdRunOf(st), nowIso())) {
        h += '<div class="card stillcard"><span class="pic">⏰</span><span><div class="serial">' + esc(w('still')) + '</div></span><span class="state"><button class="icon-btn go" data-act="rd-still">✓</button></span></div>';
      }
      return h + '<div class="grow"></div><div class="bottom rdbtns">' + (st.status === 'Paused' ? lab('rd-resume', '▶', 'resume', 'go') : lab('rd-pause', '⏸', 'pause')) +
        lab('rd-note', '📝', 'note') + lab('rd-helpers', '👥', 'helpers') + lab('rd-stop', '⏹', 'stop', 'stopbtn') + '</div>';
    }
    const why = E.flRdCanStart(null, view().runs, (S.jobs && S.jobs.crew) || [], me);
    const long = (F.long || []).map(x => '<div class="card rdlong"><span class="pic">⏰</span><span><div class="serial">' + esc(x.name) + '</div><div class="sec">' + esc(nm(x.lead)) + ' · ' + esc(w('rdlong')) +
      '</div></span><span class="state"><input class="rdwhyin" data-run="' + esc(x.run_id) + '" maxlength="80" placeholder="' + esc(w('why')) + '"><button class="icon-btn" data-act="rd-stop-other" data-run="' + esc(x.run_id) + '">⏹</button></span></div>').join('');
    h += '<div class="grow"></div>' + long + (why ? '<div class="rdwhy">' + esc(w(why === 'section' ? 'rdsection' : 'rdbusy')) + '</div>' : '');
    if (!S.rdKind) {
      return h + '<div class="bottom rdkinds"><button class="main rdkind" data-act="rd-kind" data-k="R&amp;D">🔬 ' + esc(w('R&D')) + '</button><button class="main rdkind" data-act="rd-kind" data-k="Service">🛠 ' + esc(w('Service')) + '</button></div>';
    }
    const dis = why ? ' disabled' : '';
    return h + (F.jobs || []).filter(j => j.kind === S.rdKind).map(j => '<button class="card rdjob" data-act="rd-start" data-id="' + esc(j.job_id) + '"' + dis + '><span class="pic">' + icon(j.kind) + '</span><span><div class="serial">' + esc(j.name) + '</div>' +
      (j.note ? '<div class="sec">' + esc(j.note) + '</div>' : '') + '</span><span class="state">▶</span></button>').join('') +
      '<div class="rdother"><input id="rd-other" maxlength="120" placeholder="' + esc(w('other')) + '" value="' + esc(S.rdOther || '') + '"><button class="icon-btn go" data-act="rd-start-other"' + dis + '>▶</button></div>';
  }
  function drawSettings() {
    /* 85b (item 21): Sign out and the build line; the language is the tile in the top bar of every screen (84b) */
    /* 91 (part 12 A steps 1, 4, 5): 🔔 ring this phone, 🔕 stop, Test ring, and the line of the last answer */
    const on = ls.get(K.ring, null) === 'on' && perm() === 'granted';
    const ring = pushThere() && !S.viewing ? '<div class="ringrow">' + (on ? lab('ring-off', '🔕', 'ringstop', 'ringbtn') + lab('ring-test', '🔔', 'testring', 'ringbtn') : lab('ring-on', '🔔', 'ring', 'ringbtn on')) + '</div>' +
      (S.ringMsg ? '<div class="ringmsg" id="ring-msg">' + esc(E.flRingWhy(S.ringMsg, S.lang)) + '</div>' : '') : '';
    /* 97 (FROM_UI_CHAT_28DEC part 1 (1)): 👥 the ERP's Production people page in a new tab, for an ERP login the ERP's rule lets in */
    const purl = E.flPeopleShown(S.peopleAns, !!S.office) ? E.flPeopleUrl(CONFIG.online && CONFIG.online.home_url) : '';
    const people = purl ? '<a class="icon-btn lab peoplebtn" data-act="people" href="' + esc(purl) + '" target="_blank" rel="noopener"><span class="ic">👥</span><small>' + esc(w('people')) + '</small></a>' : '';
    return top(true) + people + '<button class="out-btn" data-act="signout">' + esc(w('out')) + '</button>' + ring +
      '<div class="builds">Floor App ' + esc(CONFIG.floor_build) + ' · SOP Builder ' + esc(CONFIG.builder_build) + ' · ' + esc(dev) + '</div><div class="grow"></div>';
  }
  function drawOverlay() {
    if (!S.overlay) { return ''; }
    const wo = woOf(S.wo);
    let inner = '';
    if (S.overlay === 'lang') { inner = langPick(); }
    if (S.overlay === 'rdnote') {   /* 91: a note, text and a photo (18DEC 5 c) */
      inner = '<div class="rdnote"><textarea id="rd-note-text" maxlength="500">' + esc(S.rdNoteText || '') + '</textarea><label class="shot camin">' + (S.shotUrl ? '<img src="' + S.shotUrl + '" alt="">' : '📷') +
        '<input id="cam" type="file" accept="image/*" capture="environment" hidden></label><button class="main go" data-act="rd-note-save">✓ ' + esc(w('save')) + '</button></div>';
    }
    if (S.overlay === 'rdhelpers') {   /* 91 (18DEC 5 f): helpers join and leave (no phone) */
      const st = E.flRdState(S.rd, S.queue);
      const hp = ((S.jobs && S.jobs.people) || []).filter(p => p.id !== (S.person && S.person.id) && (p.floor_roles || [p.floor_role]).indexOf('Helper') >= 0);
      inner = '<div class="tiles rdhelpers">' + hp.map(p => '<button class="tile' + (st && st.helpers.indexOf(p.id) >= 0 ? ' on' : '') + '" data-act="rd-helper" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>';
    }
    if (S.overlay === 'refused') {   /* the red cloud: each refused row, its step and its reason as an icon; ✕ lets it go (finding 2) */
      inner = '<div class="list refused">' + E.flQueue(S.queue).refused.map(function (r) {
        const w0 = woOf(r.wo_id || (view().runs.find(x => x.run_id === r.run_id) || {}).wo_id);
        const no = r.key && w0 ? stepNo(w0, r.key) : r.kind;
        return '<div><b>' + E.flWhyIcon(r.refused) + (WHY_WORD[r.refused] ? '<small> ' + esc(w(WHY_WORD[r.refused])) + '</small>' : '') + '</b> ' + esc(w0 ? w0.serial : '') + ' · ' + esc(no) + ' <button class="icon-btn" data-act="drop" data-id="' + esc(r.id) + '">✕</button></div>';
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
      const pw = woOf(S.wo), pp = (pw && pw.plan && pw.plan.pictures) || [];   /* 84e (13DEC 2 h): the caption under each picture in the phone's language */
      inner = '<div class="pics">' + (S.picList || []).filter(x => picOf(x)).map(x => '<img class="full" src="' + picOf(x) + '" alt="">' +
        (function (cap) { return cap ? '<div class="piccap">' + esc(cap) + '</div>' : ''; })(E.flPicCaption(pp.find(q => q.file === x), S.lang))).join('') + '</div>';
    }
    if (S.overlay === 'check') {   /* 80c: the Check of the step in the phone's language, as one big text (FROM_UI_CHAT_11DEC 2.3) */
      const c = current(), st = c.list[c.next.index];
      inner = st ? '<div class="checktext">' + chip(st.step_no) + '<br>' + esc(E.flCheckText(st, S.lang)).replace(/\n/g, '<br>') + '</div>' : '';
    }
    if (S.overlay === 'edit') {   /* 83: ✏ the Live edits page on this step (its rules stay: FROM_UI_CHAT_11DEC part 4) */
      const st = wo && wo.plan.steps.find(x => x.key === S.editKey);
      const href = new URL('../live/?sop=' + encodeURIComponent(wo.sop_id) + '&rev=' + encodeURIComponent(wo.rev) + '&key=' + encodeURIComponent(S.editKey || ''), location.href).href;
      inner = st ? '<div class="editmenu"><div>' + chip(st.step_no) + ' ' + esc(E.flLine(st, S.lang)) + '</div><a class="main go linkbtn" data-act="edit-step" href="' + esc(href) + '">✏</a></div>' : '';
    }
    if (S.overlay === 'tools') { inner = '<div class="list">' + (wo.plan.tools || []).map(t => '<div>🔧 ' + esc(E.flToolName({ tool: t.name }, S.lang, wo.plan.glossary) || t.name) + '</div>').join('') + '</div>'; }
    if (S.overlay === 'help') {   /* 84 (item 17): six tiles, an icon and one word each; 📷 optional (on a step) */
      const st = S.helpStep;
      inner = '<div class="helptiles">' + E.HELP_REASONS.map(r => '<button class="reason hr-' + r[0] + '" data-act="help-why" data-k="' + r[0] + '"><span class="ic">' + r[1] + '</span>' + esc(w(r[0])) + '</button>').join('') + '</div>' +
        (st ? '<label class="shot camin helpcam">' + (S.shotUrl ? '<img src="' + S.shotUrl + '" alt="">' : '📷') + '<input id="cam" type="file" accept="image/*" capture="environment" hidden></label>' : '');
    }
    if (S.overlay === 'maint') {   /* 89 (16DEC 2 b): the Maintenance people, one big button each, as the hold's call list */
      const cur = S.maintChange && view().help.find(x => x.help_id === S.maintChange);
      inner = '<div class="maintpick"><div class="big">⚙️ ' + esc(w('machine')) + '</div><div class="tiles">' + E.flMaintPeople((S.jobs && S.jobs.people) || [], S.person && S.person.id)
        .filter(p => !cur || p.id !== cur.called).map(p => '<button class="tile" data-act="maint-pick" data-id="' + esc(p.id) + '">🛠️ ' + esc(p.name) + '</button>').join('') + '</div></div>';
    }
    if (S.overlay === 'inbox' && E.flMaintState(view().help.find(x => x.help_id === S.inboxId))) {   /* 89 (16DEC 2 c): the Maintenance call: machine, section, serial, who */
      const h = view().help.find(x => x.help_id === S.inboxId), wo1 = woOf(h.wo_id), s1 = wo1 && h.section ? secOf(wo1, h.section) : null;
      const mach = wo1 ? E.flSectionMachines(wo1.plan, h.section) : [];
      inner = '<div class="inboxcard maintcard"><div class="big">⚙️ ' + esc(w('machine')) + '</div>' + mach.map(m => '<div class="line">🛠️ ' + esc(m) + '</div>').join('') +
        '<div>' + (h.section ? h.section + (s1 ? ' · ' + esc(secName(s1)) : '') : '') + '</div><div class="serial">' + esc(wo1 ? wo1.serial : '') + '</div>' +
        '<div>🙋 ' + esc(nameOf(h.person_id)) + ' ' + esc(w('callsyou')) + '</div>' +
        (E.flFirstCalled(h, S.person && S.person.id, (S.jobs && S.jobs.people) || []) ? '<div class="also">➕ ' + esc(w('firstcalled')) + ': ' + esc(E.flFirstCalled(h, S.person && S.person.id, (S.jobs && S.jobs.people) || [])) + '</div>' : '') +
        '<div class="bottom">' + (h.seen_at ? '' : '<button class="main onway" data-act="maint-onway">🚶 ' + esc(w('onway')) + '</button>') + '<button class="main go" data-act="help-done">✓ ' + esc(w('fixed')) + '</button></div></div>';
    } else if (S.overlay === 'inbox') {   /* 84 (item 20): seen at the tap; then ✓ done, or pass to another person who can take it */
      const v = view(), h = v.help.find(x => x.help_id === S.inboxId);
      const wo1 = h && woOf(h.wo_id), st = h && wo1 && h.key ? wo1.plan.steps.find(x => x.key === h.key) : null;
      const can = ((S.jobs && S.jobs.people) || []).filter(p => p.id !== (S.person && S.person.id) && E.flRoles(p).some(r => ['Supervisor', 'QC', 'Store', 'Maintenance'].indexOf(r) >= 0));
      inner = h ? '<div class="inboxcard"><div class="big">' + reasonIcon(h.reason) + ' ' + esc(w(h.reason)) + '</div><div>' + esc(nameOf(h.person_id)) + ' · ' + esc(wo1 ? wo1.serial : '') + (h.section ? ' · ' + h.section : '') + '</div>' +
        (st ? '<div class="line">' + chip(st.step_no) + ' ' + esc(E.flLine(st, S.lang)) + '</div>' : '') + (h.defect_code ? '<div>✗ ' + esc(codeText(h.defect_code)) + '</div>' : '') +
        '<div class="passto"><small>' + esc(w('pass')) + '</small>' + can.map(p => '<button data-act="help-pass" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
        '<div class="bottom"><button class="main go" data-act="help-done">✓ ' + esc(w('done')) + '</button></div></div>' : '';
    }
    if (S.overlay === 'store' && S.storeCard) {   /* 88: a store card opened: what it is and its one or two buttons */
      const x = S.storeCard, wo2 = woOf(x.wo_id), s2 = x.section && wo2 ? secOf(wo2, x.section) : null;
      const head = '<div class="big">' + (x.kind === 'send' ? '🏁' : x.kind === 'issue' ? '📦' : '🏬') + ' ' + esc(x.serial || '') + '</div>' + (x.section ? '<div>' + x.section + (s2 ? ' · ' + esc(secName(s2)) : '') + '</div>' : '');
      if (x.kind === 'issue') {
        inner = '<div class="storecard">' + head + '<div class="list">' + E.flStoreItems(x.items).map(t => '<div>📦 ' + esc(t) + '</div>').join('') + '</div>' +
          '<div class="bottom"><button class="main go" data-act="store-go" data-k="issued">✅ ' + esc(w('given')) + '</button></div></div>';
      } else if (x.kind === 'send') {
        inner = '<div class="storecard">' + head + (x.why ? '<div class="why">✗ ' + esc(x.why) + (x.by ? ' · ' + esc(x.by) : '') + '</div>' : '') +
          '<div class="bottom"><button class="main go" data-act="store-go" data-k="to_store">✅ ' + esc(w('tostore')) + '</button></div></div>';
      } else if (S.storeNo) {
        inner = '<div class="storecard">' + head + '<div class="reasons">' + [['damaged', '💥'], ['incomplete', '🧩'], ['other', '❓']].map(r => '<button class="reason" data-act="store-why" data-k="' + r[0] + '"><span class="ic">' + r[1] + '</span>' + esc(w(r[0])) + '</button>').join('') + '</div></div>';
      } else {
        inner = '<div class="storecard">' + head + (x.by ? '<div>🏁 ' + esc(x.by) + '</div>' : '') +
          '<div class="bottom"><button class="main stop" data-act="store-no">✗ ' + esc(w('notaccepted')) + '</button><button class="main go" data-act="store-go" data-k="accepted">✅ ' + esc(w('accept')) + '</button></div></div>';
      }
    }
    if (S.overlay === 'storewait' && S.storeWait) {   /* 88: the section waits for its parts: who gives them, and 🙋 */
      const g = S.storeWait;
      const ga = S.storeWaitAt || {}, gw = ((S.store && S.store.waits) || []).find(x => x.wo_id === ga.wo && Number(x.section) === ga.sec);   /* 90: also called */
      inner = '<div class="storecard"><div class="big">⏳ ' + esc(w('storewait')) + '</div>' + (g.store.length ? '<div>' + esc(g.store.join(', ')) + '</div>' : '') + alsoHtml(gw && gw.also) +
        '<div class="bottom"><button class="main helpmain" data-act="help">🙋 ' + esc(w('help')) + '</button></div></div>';
    }
    if (S.overlay === 'steps') {
      const c = current();
      inner = '<div class="list">' + c.list.map(function (s) {
        const r = E.flView([s], c.recs, c.run)[0];
        const m = !r ? '○' : r.result === 'NOT OK' || r.sign_result === 'NOT OK' ? '✗' : r.result === 'HOLD' ? '⏳' : r.result === 'SKIPPED' ? '⏭' : '✓';
        const can = r && E.flCanUndo(Object.assign({ operator_at: r.operator_at || r.at }, r), c.run, nowIso());   /* untick within a minute (finding 4) */
        return '<div data-key="' + esc(s.key) + '"' + (can ? ' class="undo" data-act="undo" data-rec="' + esc(r.rec_id) + '"' : '') + '><b>' + m + '</b> ' + chip(s.step_no) + ' ' + esc(E.flLine(s, S.lang)) + (can ? ' <span class="ic">↩️</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    return '<div class="overlay' + (S.overlay === 'check' ? ' solid' : '') + (S.overlay === 'pause' || S.overlay === 'help' ? ' low' : '') + '"><button class="icon-btn close" data-act="close">✕</button><div style="margin-top:64px">' + inner + '</div></div>';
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
    const live = !!(S.token || S.viewing);   /* 86: a viewed screen draws as the phone's own */
    if (S.screen === 'workas' && S.officeMe && !S.viewing) { app.innerHTML = drawWorkAs(); app.dataset.screen = 'workas'; return; }   /* 92 */
    if (!live && S.screen === 'office') { app.innerHTML = drawOffice(); app.dataset.screen = 'office'; return; }
    if (!live && S.screen === 'switch' && S.office) { app.innerHTML = drawSwitch(); app.dataset.screen = 'switch'; return; }
    if (!live && (S.install === 'install' || S.install === 'chrome' || S.install === 'ios')) { app.innerHTML = drawInstall(); app.dataset.screen = 'install'; return; }
    if (!live) { h = S.screen === 'pin' ? drawPin() : drawSignIn(); }
    else if (S.screen === 'start') { h = drawStart(); }
    else if (S.screen === 'step') { h = drawStep(); }
    else if (S.screen === 'defect') { h = drawDefect(); }
    else if (S.screen === 'finish') { h = drawFinish(); }
    else if (S.screen === 'settings') { h = drawSettings(); }
    else if (S.screen === 'rd') { h = drawRd(); }
    else if (S.screen === 'sign' && S.sign) { h = drawSign(); }
    else if (S.screen === 'call' && S.call) { h = drawCall(); }
    else { h = drawJobs(); }
    app.innerHTML = viewBar() + h + (live ? signBarHtml() : '') + drawOverlay();   /* 96: the sign bar on the lead's phone */
    if (S.lockUntil && Date.now() < S.lockUntil) { app.querySelectorAll(TICKS.map(t => '[data-act="' + t + '"]').join(',')).forEach(b => b.classList.add('locked')); }
    const fresh = app.querySelector('.line'); if (fresh && S.slideKey !== fresh.textContent) { S.slideKey = fresh.textContent; fresh.classList.add('slide'); }
    app.classList.toggle('reading', !!app.querySelector('[data-act="enter"]'));
    app.dataset.screen = live ? S.screen : (S.screen === 'pin' ? 'pin' : 'signin');
    app.classList.toggle('viewing', !!S.viewing);
    /* 82b (0t12): a list that grows up opens at its bottom (the running section and the last name nearest the thumb) */
    const shown = app.dataset.screen + '|' + app.querySelectorAll('.card, .tile').length;
    if (shown !== S.shownScreen) { S.shownScreen = shown; if (/^(jobs|signin)\|/.test(shown)) { try { window.scrollTo(0, document.documentElement.scrollHeight); } catch (e) { /* none */ } } }
    const cam = document.getElementById('cam');
    if (cam) { cam.onchange = () => cam.files[0] && takePhoto(cam.files[0]); }
    if (app.querySelector('.skipping:not(.autono)') && !S.skipTimer) { S.skipTimer = setTimeout(autoSkip, 350); }
    /* 84b (12DEC 2 e): 4.2's NO is tapped by the lead (autoNo kept for a phone of 84 still open) */
  }
  /* a step its rule skips (flSkip auto: 4.3 to 4.9 after 4.2 = YES, 9.7 after 9.6 PASS, 3.7 after 3.1 to 3.6 OK) goes by itself */
  function autoSkip() {
    S.skipTimer = null;
    if (S.screen !== 'step' || !S.token) { return; }
    const c = current();
    if (!c.run || c.next.skip !== 'auto') { return; }
    queue({ kind: 'step', run_id: S.run, key: c.list[c.next.index].key, result: 'SKIPPED' }); draw();
  }
  /* 84: the taps, ticks and wait of a step end with its record */
  function clearStep(wk) { delete S.taps[wk]; delete S.ticks[wk]; delete S.waits[wk]; ls.set(K.taps, S.taps); ls.set(K.ticks, S.ticks); ls.set(K.waits, S.waits); }
  /* 84 (item 9): 4.2 with no set-up this shift: NO by itself; (item 5) at zero the phone rings and ticks the step (9.5.1: the minutes held) */
  function autoNo() {
    S.noTimer = null;
    if (S.screen !== 'step' || !S.token) { return; }
    const c = current(), st = c.run && c.list[c.next.index];
    if (!st || c.next.wait || c.next.end || E.flAsks(st, c.list) !== 'yesno') { return; }
    if (E.flSetupAnswer(E.flSetups(c.v.J.setups || [], c.wo.sop_id, S.section, nowIso())).auto) { queue({ kind: 'step', run_id: S.run, key: st.key, result: 'OK', answer: 'NO' }); draw(); }
  }
  function tickWait() {
    if (S.screen !== 'step' || !S.token || S.overlay) { return; }
    const el = app.querySelector('.countdown[data-wait]'), btn = app.querySelector('[data-act="wait-start"]');
    const c = current(), st = c.run && c.list[c.next.index]; if (!st) { return; }
    const wt = E.flWait(st), wk = S.run + '|' + st.key, ws = S.waits[wk];
    if (!wt || !ws || btn) { return; }
    const left = E.flWaitLeft(ws, wt.min, nowIso());
    if (el && left) { el.textContent = clock(left); return; }
    if (!left && (c.run.status === 'Running' || c.run.status === 'On hold') && S.waitDone !== wk) {
      S.waitDone = wk; beep();
      if (wt.reading) {
        const held = Math.floor((Date.now() - new Date(ws).getTime()) / 60000), j = E.flJudge(st, held);
        queue({ kind: 'step', run_id: S.run, key: st.key, reading: held, result: j.result });
      } else if (!wt.about) { queue({ kind: 'step', run_id: S.run, key: st.key, result: 'OK' }); }
      clearStep(wk); draw();
    }
  }
  setInterval(tickWait, 1000);
  function go(screen) { if (screen !== 'jobs' && S.screen === 'jobs') { try { history.pushState({ f: 1 }, ''); } catch (e) { /* file:// */ } } S.screen = screen; S.overlay = null; draw(); }
  window.addEventListener('popstate', function () { if (S.token || S.viewing) { S.screen = 'jobs'; S.overlay = null; draw(); } });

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
  /* 84's 🙋 sent (a row, the photo, the pause of 📦 and ⚙️); 89: from the tile or from the Maintenance pick */
  async function helpSend(row, hs, k) {
    {
      const id = nextId();
      if (S.shot && hs.key) { await photos.put(id.id, S.shot); row.photo_local = id.id; }
      queue(Object.assign(row, { id: id.id })); S.shot = null; S.shotUrl = null; S.overlay = null;
      /* 📦 pauses the section with "No material", ⚙️ with "Machine down" (the existing pauses) */
      const pr = k === 'material' ? 'No material' : k === 'machine' ? 'Machine down' : null;
      const run = hs.run_id && view().runs.find(r => r.run_id === hs.run_id);
      if (pr && run && (run.status === 'Running' || run.status === 'On hold')) { queue({ kind: 'pause', run_id: hs.run_id, reason: pr }); }
      return draw();
    }
  }
  async function act(a, el) {
    const c = (S.screen === 'step' || S.screen === 'defect') ? current() : null;
    if (a === 'no-install') { ls.set(INSTALL_KEYS.no, true); S.install = 'app'; return draw(); }
    if (a === 'install') {
      if (!S.bip) { return; }
      const bip = S.bip; S.bip = null; bip.prompt();
      try { const ch = await bip.userChoice; if (ch && ch.outcome === 'accepted') { ls.set(INSTALL_KEYS.installed, true); S.install = 'app'; } } catch (e) { /* no choice */ }
      return draw();
    }
    /* 86: the office sign-in and the switch */
    if (a === 'office') { return officeOpen(); }
    if (a === 'office-go') {
      const em = (document.getElementById('office-email') || {}).value || '', pw = (document.getElementById('office-pass') || {}).value || '';
      S.officeForm = { email: em };
      if (!em || !pw) { return; }
      try { const cl = await supa(); const r = await cl.auth.signInWithPassword({ email: em.trim(), password: pw }); if (r.error) { S.officeErr = r.error.message; return draw(); } }
      catch (e) { S.officeErr = e.message; return draw(); }
      return officeSwitch();
    }
    if (a === 'workas') { return workAs(el.dataset.k); }   /* 92 */
    if (a === 'workas-open') { S.overlay = null; S.screen = 'workas'; draw(); if (!S.officeMe) { const me = await officeMe(); const nx = E.flOfficeNext(me); if (nx.screen === 'workas') { keepMe(me, nx); } } return draw(); }
    if (a === 'workas-view') {   /* 92: View (86) holds no floor token */
      if (S.token) { await ringDrop(); rpc('floor_sign_out', { p_token: S.token }).catch(() => null); S.token = null; ls.del(K.token); }
      workAsClear(); S.person = null; S.jobs = null; return officeViewSwitch();
    }
    if (a === 'office-out') { S.peopleAns = null; S.officeMe = null; S.office = null; S.viewing = null; S.jobs = null; S.person = null; S.officeErr = null; ls.del(K.office); S.screen = 'signin'; loadPeople(); return draw(); }
    if (a === 'view-role') { return viewAs({ role: el.dataset.k }); }
    if (a === 'view-person') { return viewAs({ person: el.dataset.id }); }
    if (a === 'view-back') { S.viewing = null; S.jobs = null; S.person = null; S.wo = null; S.run = null; S.overlay = null; S.screen = 'switch'; return draw(); }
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
        if (r.ok && g.mode === 'nohelper') {   /* 84 (item 14): a Supervisor or QC person lets the section start with fewer helpers */
          rpc('floor_sign_out', { p_token: r.token }).catch(() => null);
          if (E.flRoles(r.person).some(x => x === 'Supervisor' || x === 'QC')) { S.noHelperBy = r.person.id; }
          S.sign = null; return go('start');
        }
        if (r.ok) { g.token = r.token; g.by = r.person.name; g.step = 'result'; g.pin = ''; return draw(); }
        g.bad = true; g.pin = ''; draw(); setTimeout(function () { g.bad = false; draw(); }, 1000);
      }
      return;
    }
    if (a === 'super') {
      const v = view();
      if (el.dataset.kind === 'call') { queue({ kind: 'answer', call_id: el.dataset.id }); return draw(); }
      const h = v.holds.find(x => x.rec_id === el.dataset.id); if (!h) { return; }
      S.sign = { rec_id: h.rec_id, wo: h.wo_id, section: h.section, key: h.key, lead: h.lead, own: true, step: 'result', ask: !!h.ask, crew: h.crew || [], called: h.called || null, serial_photo: h.serial_photo || null };
      return go('sign');
    }
    if (a === 'sign-here') {
      const c0 = current(), st = c0.list[c0.next.index], rec = E.flView([st], c0.recs, c0.run)[0];
      if (!rec || rec.local || !rec.rec_id) { return sync(); }   /* the hold must reach the server before it is signed */
      S.sign = { rec_id: rec.rec_id, wo: S.wo, section: S.section, key: st.key, lead: S.person.id, own: false, step: 'pick', pin: '', ask: rec.result === 'NOT OK', run_id: S.run };
      return go('sign');
    }
    if (a === 'call-who' && S.call) {   /* 84c: the call goes with the hold, the 🙋 or the 🔁 */
      const g = S.call, id = el.dataset.id;
      if (g.kind === 'hold') { queue({ kind: 'step', run_id: S.run, key: g.step.key, result: 'HOLD', called: id }); lockTicks(); }
      else if (g.kind === 'ask') { queue({ kind: 'ask', run_id: S.run, rec_id: g.rec_id, called: id }); }
      else { queue({ kind: 'recall', run_id: S.run, rec_id: g.rec_id, called: id }); }
      S.called[S.run + '|' + g.step.key] = id; ls.set(K.called, S.called); S.call = null; return go('step');
    }
    if (a === 'call-cancel') { S.call = null; return go('step'); }
    if (a === 'recall') {
      const c0 = current(), st = c0.list[c0.next.index], rec = E.flView([st], c0.recs, c0.run)[0];
      if (!rec || rec.local || !rec.rec_id) { return sync(); }   /* the first call must reach the server before another is called */
      S.call = { kind: 'recall', step: st, run: c0.run, rec_id: rec.rec_id, not: [calledOf(c0, st)] };
      return go('call');
    }
    if (a === 'sign-who') { const p = ((S.jobs && S.jobs.people) || []).find(x => x.id === el.dataset.id); S.sign.who = p; S.sign.step = 'pin'; S.sign.pin = ''; return draw(); }
    if (a === 'sign-cancel') {
      const g = S.sign; S.sign = null;
      if (g && g.token && !g.own) { rpc('floor_sign_out', { p_token: g.token }).catch(() => null); }
      return go(g && g.mode === 'nohelper' ? 'start' : g && g.own ? 'jobs' : 'step');
    }
    if (a === 'sign-ok') { return sendSign('OK'); }
    if (a === 'sign-undo-bar') { return signUndoBar(); }   /* 96 */
    if (a === 'sign-undo') {   /* 96 (22DEC part 1): ↩️ on My jobs, by the signer within the minute */
      const m = (S.mySigns || []).find(x => x.rec_id === el.dataset.id);
      if (!m || !E.flSignUndoLeft({ by: S.person && S.person.id, at: m.at }, S.person && S.person.id, nowIso())) { S.mySigns = (S.mySigns || []).filter(x => x !== m); return draw(); }
      queue({ kind: 'sign_undo', rec_id: m.rec_id, sign_id: m.sign_id, hold: m.hold || undefined });
      S.mySigns = S.mySigns.filter(x => x !== m); return draw();
    }
    if (a === 'sign-no') { if (S.sign.ask) { return sendSign('NOT OK'); } S.sign.step = 'code'; S.sign.defect = null; return draw(); }   /* 83: an asked ✗ keeps its code */
    if (a === 'sign-code') { S.sign.defect = el.dataset.k; return draw(); }
    if (a === 'sign-save') { if (!S.sign.defect) { return; } return sendSign('NOT OK', S.sign.defect); }
    if (a === 'check') { S.overlay = 'check'; return draw(); }
    if (a === 'pause') { queue({ kind: 'pause', run_id: S.run, reason: 'Called away' }); return draw(); }   /* 85b (item 20): one tap; the other reasons are Help's */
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
        if (r.ok) { workAsClear(); S.token = r.token; S.person = r.person; ls.set(K.token, r.token); ls.set(K.person, r.person); S.screen = 'jobs'; S.pin = ''; draw(); return sync(); }
        S.pinBad = true; S.pin = ''; draw(); setTimeout(function () { S.pinBad = false; draw(); }, 1000);
      }
      return;
    }
    if (a === 'home') { S.summary = null; return go('jobs'); }
    /* 91: ringing */
    if (a === 'ring-on') { return ringOn(); }
    if (a === 'ring-no') { ls.set(K.ringAsk, S.token); return draw(); }
    if (a === 'ring-off') { return ringOff(); }
    if (a === 'ring-test') { return ringTest(); }
    /* 91: R&D and Service */
    if (a === 'rd') { S.rdKind = null; S.rdOther = ''; go('rd'); await rdFetch(); return draw(); }
    if (a === 'rd-kind') { S.rdKind = el.dataset.k; return draw(); }
    if (a === 'rd-start' || a === 'rd-start-other') {
      const job = a === 'rd-start' ? ((S.rd && S.rd.jobs) || []).find(j => j.job_id === el.dataset.id) : null;
      const other = a === 'rd-start-other' ? String((document.getElementById('rd-other') || {}).value || S.rdOther || '').trim() : null;
      if ((a === 'rd-start' && !job) || (other !== null && E.flRdOtherCheck(other))) { return; }
      if (E.flRdCanStart(E.flRdState(S.rd, S.queue), view().runs, (S.jobs && S.jobs.crew) || [], S.person && S.person.id)) { return draw(); }
      queue({ kind: 'rd_start', rd_kind: job ? job.kind : S.rdKind, job_id: job ? job.job_id : null, other_note: other, name: job ? job.name : other, helpers: [] });
      S.rdOther = ''; return draw();
    }
    if (a === 'rd-pause' || a === 'rd-resume' || a === 'rd-stop' || a === 'rd-still') {
      const st = E.flRdState(S.rd, S.queue);
      if (st) { queue({ kind: a.replace('-', '_'), run_id: st.run_id }); }
      if (a === 'rd-stop') { S.rdKind = null; }
      return draw();
    }
    if (a === 'rd-note') { S.overlay = 'rdnote'; S.rdNoteText = ''; S.shot = null; S.shotUrl = null; return draw(); }
    if (a === 'rd-note-save') {
      const st = E.flRdState(S.rd, S.queue), text = String(((document.getElementById('rd-note-text') || {}).value) || S.rdNoteText || '').trim();
      if (!st || (!text && !S.shot)) { return; }
      const id = nextId(), row = { id: id.id, kind: 'rd_note', run_id: st.run_id, text: text || null };
      if (S.shot) { await photos.put(id.id, S.shot); row.photo_local = id.id; }
      queue(row); S.shot = null; S.shotUrl = null; S.overlay = null; S.rdNoteText = ''; return draw();
    }
    if (a === 'rd-helpers') { S.overlay = 'rdhelpers'; return draw(); }
    if (a === 'rd-helper') {
      const st = E.flRdState(S.rd, S.queue);
      if (!st) { return; }
      queue({ kind: st.helpers.indexOf(el.dataset.id) >= 0 ? 'rd_leave' : 'rd_join', run_id: st.run_id, person_id: el.dataset.id }); return draw();
    }
    if (a === 'rd-stop-other') {   /* 18DEC 5 g: a Supervisor stops another person's job open 12 hours, with a reason */
      const inp = app.querySelector('input.rdwhyin[data-run="' + el.dataset.run + '"]'), why = String((inp && inp.value) || '').trim();
      if (why.length < 2) { if (inp) { inp.focus(); } return; }
      queue({ kind: 'rd_stop', run_id: el.dataset.run, why: why }); return draw();
    }
    if (a === 'settings') { S.peopleAns = null; setTimeout(peopleRights, 0); return go('settings'); }   /* 97: read again each time ⚙ opens */
    /* 84 (items 17 to 21): 🙋 */
    if (a === 'help') {
      const c0 = S.screen === 'step' || S.screen === 'defect' ? current() : null, st = c0 && c0.list[c0.next.index];
      S.helpStep = st ? { key: st.key, wo_id: S.wo, section: S.section, run_id: S.run } : null;
      S.shot = null; S.shotUrl = null; S.overlay = 'help'; return draw();
    }
    if (a === 'help-why') {
      const k = el.dataset.k, hs = S.helpStep || {};
      const open = E.flHelpOpen(view().help, S.person && S.person.id, hs.key, k);
      if (open) { S.overlay = null; return draw(); }   /* a second tap: the open one (its state shows at the top) */
      const row = { kind: 'help', reason: k, key: hs.key || undefined, wo_id: hs.wo_id || undefined, section: hs.section || undefined, run_id: hs.run_id || undefined };
      /* 89 (16DEC 2 b): ⚙️ while somebody holds Maintenance: the lead picks one, as for a hold; nobody: as 84 (the Supervisors) */
      if (k === 'machine' && !S.maintRow && E.flMaintPeople((S.jobs && S.jobs.people) || [], S.person && S.person.id).length) { S.maintRow = row; S.maintChange = null; S.overlay = 'maint'; return draw(); }
      return helpSend(row, hs, k);
    }
    if (a === 'maint-pick') {
      if (S.maintChange) { queue({ kind: 'help_call', help_id: S.maintChange, person_id: el.dataset.id }); S.maintChange = null; S.overlay = null; return draw(); }
      const row = S.maintRow; S.maintRow = null;
      if (!row) { S.overlay = null; return draw(); }
      return helpSend(Object.assign(row, { called: el.dataset.id }), S.helpStep || {}, 'machine');
    }
    if (a === 'maint-change') { S.maintChange = el.dataset.id; S.maintRow = null; S.overlay = 'maint'; return draw(); }
    if (a === 'maint-onway') { queue({ kind: 'help_seen', help_id: S.inboxId }); return draw(); }
    if (a === 'help-solved') { queue({ kind: 'help_solved', help_id: el.dataset.id, solved: el.dataset.k === '1' }); return draw(); }
    /* 88: the store's taps */
    if (a === 'store') {
      const x = E.flStoreCards(S.store, S.queue).find(c => c.kind === el.dataset.kind && c.wo_id === el.dataset.wo && String(c.section || '') === String(el.dataset.sec || ''));
      if (!x) { return draw(); }
      S.storeCard = x; S.storeNo = false; S.overlay = 'store'; return draw();
    }
    if (a === 'store-go' && S.storeCard) {
      const x = S.storeCard; queue({ kind: 'store', store: { kind: el.dataset.k, wo_id: x.wo_id, section: x.section || null } });
      S.storeCard = null; S.overlay = null; return draw();
    }
    if (a === 'store-no') { S.storeNo = true; return draw(); }
    if (a === 'store-why' && S.storeCard) {
      const x = S.storeCard, k = el.dataset.k; queue({ kind: 'store', store: { kind: 'not_accepted', wo_id: x.wo_id, why: WORDS[k] ? WORDS[k].en : k } });
      S.storeCard = null; S.storeNo = false; S.overlay = null; return draw();
    }
    if (a === 'store-wait') {
      const sw = E.flStoreWait(S.store, el.dataset.wo, Number(el.dataset.sec));
      if (!sw) { el.dataset.act = 'card'; return act('card', el); }
      S.storeWait = sw; S.storeWaitAt = { wo: el.dataset.wo, sec: Number(el.dataset.sec) }; S.overlay = 'storewait'; return draw();
    }
    if (a === 'inbox') {
      S.inboxId = el.dataset.id; const h = view().help.find(x => x.help_id === S.inboxId);
      if (h && !h.seen_at && !E.flMaintState(h)) { queue({ kind: 'help_seen', help_id: S.inboxId }); }   /* 89: a Maintenance call says On my way by its button */
      S.overlay = 'inbox'; return draw();
    }
    if (a === 'help-done') { queue({ kind: 'help_done', help_id: S.inboxId }); S.overlay = null; return draw(); }
    if (a === 'help-pass') { queue({ kind: 'help_pass', help_id: S.inboxId, person_id: el.dataset.id }); S.overlay = null; return draw(); }
    if (a === 'no-helper') { S.sign = { mode: 'nohelper', wo: S.wo, section: S.section, key: null, lead: S.person.id, own: false, step: 'pick', pin: '' }; return go('sign'); }
    if (a === 'check-more') { S.checkOpen = !S.checkOpen; return draw(); }
    if (a === 'warn-more') { S.warnOpen = !S.warnOpen; return draw(); }
    if (a === 'lang-open') { S.overlay = 'lang'; return draw(); }
    if (a === 'lang') { S.lang = el.dataset.k; ls.set(K.lang, S.lang); if (S.overlay === 'lang') { S.overlay = null; } setTimeout(ringKeep, 0); return draw(); }
    if (a === 'signout') {
      await ringDrop();   /* 91 (part 12 A step 3): first, so the phone stops ringing for this person */
      try { await rpc('floor_sign_out', { p_token: S.token }); } catch (e) { /* offline: the token ends in 7 days */ }
      if (S.via === 'ERP login') { S.office = null; S.officeMe = null; ls.del(K.office); }   /* 92: the ERP login stays in the browser; Office sign-in again goes to Work as */
      S.peopleAns = null; workAsClear(); S.token = null; ls.del(K.token); S.screen = 'signin'; loadPeople(); return draw();
    }
    if (a === 'card') {
      S.wo = el.dataset.wo; S.section = Number(el.dataset.sec); S.run = el.dataset.run || null; S.entry = ''; S.slip = false; S.noHelperBy = null;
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
      const need = E.flHelpers(secOf(woOf(S.wo), S.section));
      if (S.crewPick.length < need && !S.noHelperBy) { return; }
      const r = queue({ kind: 'start', wo_id: S.wo, section: S.section, helpers: S.crewPick.slice(), no_helper_by: S.crewPick.length < need ? S.noHelperBy : undefined });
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
      const can = E.flCallList((S.jobs && S.jobs.people) || [], crewRun(c.run), undefined, []);   /* 84c: pick ONE (none online: as before) */
      if (can.length < 2) { queue(Object.assign({ kind: 'ask', run_id: S.run, rec_id: rec.rec_id }, can.length ? { called: can[0].id } : {})); if (can.length) { S.called[S.run + '|' + step.key] = can[0].id; ls.set(K.called, S.called); } return draw(); }   /* one person: called straight away (guess 357) */
      S.call = { kind: 'ask', step: step, run: c.run, rec_id: rec.rec_id, not: [] }; return go('call');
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
    if (a === 'item') {   /* 84 (item 7): tick an item of a list step */
      const wk = S.run + '|' + step.key, i = Number(el.dataset.i), tk = (S.ticks[wk] || []).slice(), j = tk.indexOf(i);
      if (j >= 0) { tk.splice(j, 1); } else { tk.push(i); }
      S.ticks[wk] = tk; ls.set(K.ticks, S.ticks); return draw();
    }
    if (a === 'wait-start') { S.waits[S.run + '|' + step.key] = nowIso(); ls.set(K.waits, S.waits); return draw(); }
    if (a === 'ok') {
      const wk = S.run + '|' + step.key;
      const items = E.flListItems(step, S.lang); if (items && !items.every((x, i) => (S.ticks[wk] || []).indexOf(i) >= 0)) { return; }
      if (E.flRepeatOf(step) > 1) {   /* 84 (item 4): each ✓ counts one; one record for the set at the count, with each tap's time */
        const taps = (S.taps[wk] || []).concat([nowIso()]); S.taps[wk] = taps; ls.set(K.taps, S.taps);
        if (!E.flTapView(step, taps).full) { lockTicks(); return draw(); }
        queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK', taps: taps }); delete S.taps[wk]; ls.set(K.taps, S.taps); lockTicks(); return draw();
      }
      queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK' }); clearStep(wk); lockTicks(); return draw();
    }
    if (a === 'hold') {   /* 84c (12DEC 5 i): 🙋 opens the list of the people of the hold's role; the lead picks one */
      const can = E.flCallList((S.jobs && S.jobs.people) || [], crewRun(c.run), step, [], qcNone());   /* 84e: the QC fallback */
      if (can.length < 2) {   /* nobody online: as 84b; one person of the role: called straight away, no list to tap (guess 357) */
        queue(Object.assign({ kind: 'step', run_id: S.run, key: step.key, result: 'HOLD' }, can.length ? { called: can[0].id } : {}));
        if (can.length) { S.called[S.run + '|' + step.key] = can[0].id; ls.set(K.called, S.called); }
        lockTicks(); return draw();
      }
      S.call = { kind: 'hold', step: step, run: c.run, not: [] }; return go('call');
    }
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
      const wk = S.run + '|' + step.key; if ((S.taps[wk] || []).length) { row.taps = S.taps[wk]; }
      queue(Object.assign(row, { id: id.id })); S.entry = ''; S.shot = null; S.shotUrl = null; clearStep(wk);
      /* 84 (item 21): an If fail that says "tell the store" or "tell the supervisor" makes the 🙋 by itself (reason other; the step and code) */
      const au = E.flAutoHelp(step);
      if (au) { queue({ kind: 'help', reason: 'other', auto: au, key: step.key, wo_id: S.wo, section: S.section, run_id: S.run, defect_code: S.defect }); }
      S.defect = null;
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
    const can = S.viewing ? !!(S.office && S.office.viewer && S.office.viewer.sop_edit) : E.flCanEdit(S.person);   /* 86 (8 e): the viewer's own right */
    if (!el || !can) { return; }
    const key = el.dataset.key;
    pressT = setTimeout(function () { pressT = null; S.editKey = key; S.overlay = 'edit'; draw(); }, 600);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => app.addEventListener(n, pressEnd));
  app.addEventListener('input', function (e) {   /* 91: the note and the Other text survive a redraw (a photo, a sync) */
    if (e.target.id === 'rd-note-text') { S.rdNoteText = e.target.value; }
    if (e.target.id === 'rd-other') { S.rdOther = e.target.value; }
  });
  app.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) { return; }
    if (S.viewing && !E.flViewAllowed(el.dataset.act)) { return; }   /* 86 (8 a, d): look only */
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
        if (!c.ok && S.via === 'ERP login') { S.token = null; ls.del(K.token); workAsClear(); return officeOpen(); }   /* 92: Work as again */
        if (!c.ok) { S.pick = S.person; S.token = null; ls.del(K.token); S.screen = 'pin'; await loadPeople(); return draw(); }
        if (c.via === 'ERP login') { S.via = 'ERP login'; S.role = c.role || S.role; ls.set(K.via, S.via); ls.set(K.role, S.role); S.office = S.office || { viewer: null }; }
        S.person = asMe(c.person); ls.set(K.person, S.person);
        if (S.via === 'ERP login') { officeMe().then(function (me) { const nx = E.flOfficeNext(me); if (nx.screen === 'workas') { keepMe(me, nx); draw(); } }); }
      } catch (e) { S.online = false; }
      return sync();
    }
    if (ls.get(K.office, false)) { return officeOpen(); }   /* 86: the office sign-in stays on this phone until ‹ */
    draw(); loadPeople();
  }
  window.addEventListener('online', () => sync());
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.bip = e; if (S.install === 'install') { draw(); } });
  window.addEventListener('appinstalled', function () { ls.set(INSTALL_KEYS.installed, true); S.install = 'app'; draw(); });
  setInterval(function () { if (S.token && !S.syncing && S.screen === 'jobs') { sync(); } if (S.viewing && (S.screen === 'jobs' || S.screen === 'step')) { viewRefresh(); } }, 20000);
  /* the SOP Builder's own worker (scope /sop/) keeps the floor files, so the page opens with no network (online only; never on file://) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('../sw_sop.js', { scope: '../' }).catch(function (e) { console.log('[floor] worker: ' + e.message); });
  }
  /* 91 (part 12 A step 6): a tap on a ringing notification: My jobs, read again (the call's card is there) */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.floorRing && S.token) { S.overlay = null; go('jobs'); sync(); } });
  }
  if (/^#(hold|help|machine|store|test)=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file:// */ } }
  window.FLOOR = { state: S, sync: sync, draw: draw, view: view, fetchPics: fetchPics, viewRefresh: viewRefresh, ringKeep: ringKeep };
  begin();
})();
