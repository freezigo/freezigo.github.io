/* Floor App, build 79 (S3: sign in, My jobs, start a section with helpers, one step at a time with ✓ and ✗, readings, NOT OK with a code
   and a photo, Hold started, Finish, Settings). spec/example_floor_79.md; project doc claude/ui_floor_screens_79.md; the calls of
   handover\FLOOR_PEOPLE.md (ERP w192) and of the database step 20261210100000_sop_floor_79 (tools/floor_sql.js).
   Offline first: every tap is a row in the phone's store first (rec_id = this phone's id + a running number), then the waiting rows go in
   the order they were made; the server keeps the phone's time and adds its own (synced_at). The rules of the screens are in
   engine/floor_run.js (tests/golden55.js); the database checks them again. No help text on the floor. Classic script. */
(function () {
  'use strict';
  const E = ENGINE_FLOOR_RUN;
  const O = CONFIG.online;
  const K = { token: 'fz.floor.token', person: 'fz.floor.person', lang: 'fz.floor.lang', dev: 'fz.floor.device', n: 'fz.floor.n', queue: 'fz.floor.queue',
    jobs: 'fz.floor.jobs', people: 'fz.floor.people' };
  const WORDS = {
    start: { en: 'Start', gu: 'શરૂ કરો', hi: 'शुरू करें' }, finish: { en: 'Finish', gu: 'પૂરું કરો', hi: 'पूरा करें' },
    hold: { en: 'Hold started', gu: 'હોલ્ડ શરૂ', hi: 'होल्ड शुरू' }, serial: { en: 'Serial', gu: 'સીરીયલ', hi: 'सीरियल' },
    out: { en: 'Sign out', gu: 'બહાર નીકળો', hi: 'बाहर निकलें' }
  };
  const WARN_ICON = { goggles: '🥽', fire: '🔥', fumes: '💨', cylinder: '🧯', lifting: '👥', wet: '💧', warning: '⚠️' };
  const PPE_ICON = [[/goggle|glass|eye/i, '🥽'], [/glove/i, '🧤'], [/shoe|boot/i, '🥾'], [/sleeve|apron|cloth/i, '🥼'], [/chain|cylinder/i, '⛓️'], [/mask|respirat/i, '😷'], [/ear/i, '🎧']];

  /* ---- the phone's store ---- */
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.log('[floor] store: ' + e.message); } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing */ } }
  };
  const photos = (function () {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise(function (ok, no) {
      const r = indexedDB.open('fz-floor', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise(function (ok, no) { const t = db.transaction('photos', mode); const q = fn(t.objectStore('photos')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }));
    return { put: (id, blob) => tx('readwrite', s => s.put(blob, id)), get: id => tx('readonly', s => s.get(id)), del: id => tx('readwrite', s => s.delete(id)) };
  })();
  let dev = ls.get(K.dev, null);
  if (!dev) { dev = 'P' + Math.random().toString(36).slice(2, 6).toUpperCase(); ls.set(K.dev, dev); }
  const nextId = function () { const n = ls.get(K.n, 0) + 1; ls.set(K.n, n); return { id: dev + '-' + String(n).padStart(6, '0'), n: n }; };
  const nowIso = () => new Date().toISOString();

  /* ---- state ---- */
  const S = {
    token: ls.get(K.token, null), person: ls.get(K.person, null), lang: ls.get(K.lang, 'gu'), jobs: ls.get(K.jobs, null), queue: ls.get(K.queue, []),
    people: ls.get(K.people, []), screen: 'jobs', pick: null, pin: '', pinBad: false, wo: null, section: null, run: null, crewPick: [], entry: '', slip: false,
    flash: null, defect: null, shot: null, shotUrl: null, noPhotoOk: false, overlay: null, syncing: false, online: true, summary: null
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

  /* ---- the view: the server's last answer and the rows waiting on this phone ---- */
  function view() {
    const J = S.jobs || { work_orders: [], runs: [], records: [], crew: [], people: [] };
    const runs = J.runs.map(r => Object.assign({}, r));
    const records = J.records.slice();
    const crew = J.crew.map(c => Object.assign({}, c));
    const me = S.person && S.person.id;
    for (const q of E.flQueue(S.queue).send.concat(E.flQueue(S.queue).refused)) {
      if (q.kind === 'start' && !runs.some(r => r.run_id === q.id)) {
        runs.push({ run_id: q.id, wo_id: q.wo_id, section: q.section, lead: me, status: 'Running', started_at: q.at, local: true });
        [me].concat(q.helpers || []).forEach(p => crew.push({ run_id: q.id, person_id: p, joined_at: q.at, left_at: null }));
      } else if (q.kind === 'step' && !records.some(r => r.rec_id === q.id)) {
        records.push({ rec_id: q.id, run_id: q.run_id, key: q.key, result: q.result, reading: q.reading, local: true });
        const r = runs.find(x => x.run_id === q.run_id);
        if (r && q.result === 'HOLD') { r.status = 'On hold'; }
      } else if (q.kind === 'people') {
        if (q.left_at) { const c = crew.find(x => x.run_id === q.run_id && x.person_id === q.person_id && !x.left_at); if (c) { c.left_at = q.left_at; } }
        else if (!crew.some(x => x.run_id === q.run_id && x.person_id === q.person_id && x.joined_at === q.joined_at)) { crew.push({ run_id: q.run_id, person_id: q.person_id, joined_at: q.joined_at, left_at: null }); }
      } else if (q.kind === 'finish') {
        const r = runs.find(x => x.run_id === q.run_id); if (r) { r.status = 'Finished'; r.finished_at = q.at; }
      }
    }
    runs.forEach(function (r) { const n = records.filter(x => x.run_id === r.run_id).length; if (r.local || n > (r.done || 0)) { r.done = n; } });
    return { J: J, runs: runs, records: records, crew: crew };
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
        S.queue = S.queue.filter(function (r) { const x = res[r.id]; if (x && !x.ok) { r.refused = x.why; } return !(x && x.ok); });
        saveQueue();
      }
      const j = await rpc('sop_floor_jobs', { p_token: S.token });
      if (!j.ok && j.why === 'sign_in') { return signInAgain(); }
      if (j.ok) { S.jobs = j; ls.set(K.jobs, j); S.person = j.person; ls.set(K.person, j.person); }
      S.online = true;
    } catch (e) {
      S.online = false; console.log('[floor] sync: ' + e.message);
    } finally { S.syncing = false; draw(); if (S.again && S.online && S.token) { S.again = false; sync(); } }
  }
  const clean = function (r) { const o = Object.assign({}, r); delete o.n; delete o.refused; delete o.photo_local; return o; };
  function signInAgain() { S.syncing = false; S.token = null; ls.del(K.token); S.pick = S.person; S.screen = 'pin'; S.pin = ''; draw(); }
  function queue(row) { const id = row.id ? { id: row.id, n: nextId().n } : nextId(); const r = Object.assign({ recorded_at: nowIso(), at: nowIso() }, row, id); S.queue.push(r); saveQueue(); sync(); return r; }

  /* ---- screens ---- */
  const app = document.getElementById('app');
  function cloud() {
    const q = S.queue, bad = q.some(r => r.refused), wait = q.some(r => !r.refused) || !S.online;
    return '<span class="cloud ' + (bad ? 'bad' : wait ? 'wait' : 'none') + '" title="">☁</span>';
  }
  function top(back) {
    return '<div class="top">' + (back ? '<button class="icon-btn" data-act="home">‹</button>' : '') + '<span class="me">' + esc(S.person ? S.person.name : '') + '</span>' +
      cloud() + (back ? '' : '<button class="icon-btn" data-act="bell">🔔</button><button class="icon-btn" data-act="settings">⚙</button>') + '</div>';
  }
  function drawSignIn() {
    const last = ls.get(K.person, null);
    const list = (S.people || []).slice().sort((a, b) => (last && a.id === last.id ? -1 : last && b.id === last.id ? 1 : a.name.localeCompare(b.name)));
    return '<div class="tiles">' + list.map(p => '<button class="tile' + (last && p.id === last.id ? ' last' : '') + '" data-act="pick" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>';
  }
  function drawPin() {
    let d = ''; for (let i = 0; i < 4; i++) { d += '<i class="' + (i < S.pin.length ? 'on' : '') + '"></i>'; }
    return '<div class="pin-name">' + esc(S.pick ? S.pick.name : '') + '</div><div class="dots' + (S.pinBad ? ' bad' : '') + '">' + d + '</div>' + pad('pin') +
      '<div class="bottom"><button class="icon-btn" data-act="signin-list">‹</button></div>';
  }
  function pad(kind) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', kind === 'pin' ? '' : '.', '0', '⌫'];
    return '<div class="pad">' + keys.map(k => k ? '<button data-act="key" data-k="' + k + '">' + k + '</button>' : '<span></span>').join('') + '</div>';
  }
  function drawJobs() {
    const v = view();
    const wos = v.J.work_orders.map(x => ({ wo_id: x.wo_id, serial: x.serial, status: x.status, sections: x.plan.sections, steps: stepCounts(x) }));
    const cards = E.flCards(wos, v.runs, S.person && S.person.id);
    const body = cards.length ? cards.map(function (c) {
      const wo = woOf(c.wo_id), s = secOf(wo, c.section);
      const icon = c.state === 'running' ? '▶' : c.state === 'hold' ? '⏳' : '✓';
      return '<button class="card ' + c.state + '" data-act="card" data-wo="' + esc(c.wo_id) + '" data-sec="' + c.section + '" data-run="' + esc(c.run_id || '') + '">' +
        '<span class="pic">🛢️</span><span><div class="serial">' + esc(c.serial || '') + '</div><div class="sec">' + c.section + ' · ' + esc(secName(s)) + '</div></span>' +
        '<span class="state">' + icon + (c.state !== 'ready' ? '<div class="count">' + c.done + ' / ' + c.of + '</div>' : '') + '</span></button>';
    }).join('') : '<div class="empty">⏳</div>';
    return top(false) + body;
  }
  const stepCounts = function (x) { const o = {}; x.plan.steps.forEach(s => { o[s.section] = (o[s.section] || 0) + 1; }); return o; };
  function drawStart() {
    const wo = woOf(S.wo), s = secOf(wo, S.section);
    const ppe = (wo.plan.safety || []).map(a => { const m = PPE_ICON.find(p => p[0].test(a.item)); return '<span>' + (m ? m[1] : '🦺') + '</span>'; }).join('');
    const me = S.person.id;
    const others = (S.jobs.people || []).filter(p => p.id !== me);
    return top(true) + '<div class="head"><span class="pic">🛢️</span><span><div class="serial">' + esc(wo.serial || '') + '</div><div class="sec">' + s.section + ' · ' + esc(secName(s)) + '</div></span></div>' +
      '<div class="ppe">' + ppe + '<span data-act="tools">🧰</span></div>' +
      '<div class="crew"><button class="person in">' + esc(S.person.name) + '</button>' +
      others.map(p => '<button class="person' + (S.crewPick.indexOf(p.id) >= 0 ? ' in' : '') + '" data-act="crew" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>' +
      '<div class="bottom"><button class="main go" data-act="start">▶ ' + esc(w('start')) + '</button></div>';
  }
  function current() {
    const v = view(), wo = woOf(S.wo);
    const run = v.runs.find(r => r.run_id === S.run);
    const list = E.flSteps(wo.plan.steps, S.section);
    const recs = v.records.filter(r => r.run_id === S.run);
    return { v: v, wo: wo, run: run, list: list, recs: recs, next: E.flNext(list, recs) };
  }
  function drawStep() {
    const c = current();
    if (!c.run) { S.screen = 'jobs'; return drawJobs(); }
    const at = c.next.index, step = c.list[at];
    const crew = helpersOf(c.v, S.run);
    const helpers = crew.length ? '<div class="helpers">' + crew.map(h => '<button class="' + (h.in ? '' : 'out') + '" data-act="helper" data-id="' + esc(h.id) + '">' + esc(nameOf(h.id)) + '</button>').join('') + '</div>' : '';
    const bar = '<div class="bar"><button class="of" data-act="steps">' + Math.min(at + 1, c.list.length) + ' / ' + c.list.length + '</button><span class="num">' + esc(c.wo.serial || '') + '</span></div>';
    if (c.next.end) {
      return top(true) + bar + helpers + '<div class="grow"></div><div class="bottom"><button class="main go" data-act="finish">✓ ' + esc(w('finish')) + '</button></div>';
    }
    const warn = E.flWarnIcons(step.warning);
    const head = (warn.length ? '<div class="warn">' + warn.map(x => WARN_ICON[x]).join(' ') + '</div>' : '') +
      '<div class="line"><span class="num">' + esc(step.step_no) + '</span> ' + esc(E.flLine(step, S.lang)).replace(/\n/g, '<br>') +
      (step.tool ? '<span class="tool">🔧</span>' : '') + '</div>';
    if (step.step_type === 'Hold') {
      if (c.next.wait) { return top(true) + bar + helpers + '<div class="holdcard"><div class="big">⏳</div>' + esc(step.step_no) + ' · ' + esc(step.hold || 'HOLD') + '</div>'; }
      return top(true) + bar + helpers + '<div class="holdcard"><div class="big">⏳</div>' + head + '</div><div class="bottom"><button class="main stop" data-act="hold">' + esc(w('hold')) + '</button></div>';
    }
    if (step.step_type === 'Reading') {
      const has = x => x !== null && x !== undefined;
      const lim = step.limit_status === 'Given' && (has(step.min) || has(step.max));
      const tgt = lim ? '<div class="target"><b>' + (has(step.min) ? esc(step.min) : '') + '</b><span class="scale"><span class="ok"></span>' + markOf(step) + '</span><b>' + (has(step.max) ? esc(step.max) : '') + '</b> ' + esc(step.unit || '') + '</div>'
        : '<div class="target">' + esc(step.unit || '') + '</div>';
      const cls = S.flash ? (S.flash === 'OK' || S.flash === 'RECORDED' ? 'good' : 'bad') : S.slip ? 'slip' : '';
      return top(true) + bar + helpers + head + tgt + '<div class="entry ' + cls + '">' + esc(S.entry || ' ') + (S.flash ? (cls === 'good' ? ' ✓' : ' ✗') : '') + '</div>' + pad('num') +
        '<div class="bottom"><button class="main go" data-act="enter">⏎</button></div>';
    }
    return top(true) + bar + helpers + head + '<div class="grow"></div><div class="bottom"><button class="no" data-act="notok">✗</button><button class="yes" data-act="ok">✓</button></div>';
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
  function drawDefect() {
    const c = current(), step = c.list[c.next.index], s = secOf(c.wo, S.section);
    const codes = E.flDefects(c.wo.plan.defects || [], s.name);
    return top(true) + '<div class="line"><span class="num">' + esc(step.step_no) + '</span> ✗' + (S.entry ? ' ' + esc(S.entry) + ' ' + esc(step.unit || '') : '') + '</div>' +
      '<div class="codes">' + codes.map(k => '<button class="code' + (S.defect === k ? ' on' : '') + '" data-act="code" data-k="' + esc(k) + '"><span class="ic">✗</span><small>' + esc(k) + '</small></button>').join('') + '</div>' +
      '<label class="shot" style="display:flex;align-items:center;justify-content:center;border-radius:14px">' + (S.shotUrl ? '<img src="' + S.shotUrl + '" alt="">' : '📷') +
      '<input id="cam" type="file" accept="image/*" capture="environment" hidden></label>' +
      '<div class="bottom"><button class="yes" data-act="save-notok"' + (S.defect ? '' : ' disabled style="opacity:.4"') + '>✓' + (S.defect && !S.shot && S.noPhotoOk ? ' ✓' : '') + '</button></div>';
  }
  function drawFinish() {
    const m = S.summary;
    return '<div class="done" data-act="home"><div class="big">' + m.minutes + ' min</div><div>' + m.people.map(p => esc(nameOf(p))).join(' · ') + '</div><div style="margin-top:12px">✓ ' + m.ok + ' · ✗ ' + m.notok + '</div></div>';
  }
  function drawSettings() {
    const L = [['gu', 'ગુજરાતી'], ['en', 'English'], ['hi', 'हिंदी']];
    return top(true) + '<div class="langs">' + L.map(l => '<button class="lang' + (S.lang === l[0] ? ' on' : '') + '" data-act="lang" data-k="' + l[0] + '"' + (l[0] === 'hi' ? ' disabled' : '') + '>' + l[1] + '</button>').join('') + '</div>' +
      '<div class="builds">Floor App ' + esc(CONFIG.floor_build) + ' · SOP Builder ' + esc(CONFIG.builder_build) + ' · ' + esc(dev) + '</div>' +
      '<button class="out-btn" data-act="signout">' + esc(w('out')) + '</button>';
  }
  function drawOverlay() {
    if (!S.overlay) { return ''; }
    const wo = woOf(S.wo);
    let inner = '';
    if (S.overlay === 'tools') { inner = '<div class="list">' + (wo.plan.tools || []).map(t => '<div>🔧 ' + esc(t.name) + '</div>').join('') + '</div>'; }
    if (S.overlay === 'steps') {
      const c = current();
      inner = '<div class="list">' + c.list.map(function (s) { const r = c.recs.find(x => x.key === s.key); const m = !r ? '○' : r.result === 'NOT OK' ? '✗' : r.result === 'HOLD' ? '⏳' : '✓'; return '<div><b>' + m + '</b> ' + esc(s.step_no) + ' ' + esc(E.flLine(s, S.lang)) + '</div>'; }).join('') + '</div>';
    }
    return '<div class="overlay"><button class="icon-btn close" data-act="close">✕</button><div style="margin-top:64px">' + inner + '</div></div>';
  }
  function draw() {
    let h;
    if (!S.token) { h = S.screen === 'pin' ? drawPin() : drawSignIn(); }
    else if (S.screen === 'start') { h = drawStart(); }
    else if (S.screen === 'step') { h = drawStep(); }
    else if (S.screen === 'defect') { h = drawDefect(); }
    else if (S.screen === 'finish') { h = drawFinish(); }
    else if (S.screen === 'settings') { h = drawSettings(); }
    else { h = drawJobs(); }
    app.innerHTML = h + drawOverlay();
    app.classList.toggle('reading', !!app.querySelector('[data-act="enter"]'));
    app.dataset.screen = S.token ? S.screen : (S.screen === 'pin' ? 'pin' : 'signin');
    const cam = document.getElementById('cam');
    if (cam) { cam.onchange = () => cam.files[0] && takePhoto(cam.files[0]); }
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
    if (a === 'pick') { S.pick = (S.people || []).find(p => p.id === el.dataset.id); S.pin = ''; S.screen = 'pin'; return draw(); }
    if (a === 'signin-list') { S.screen = 'signin'; S.pin = ''; return draw(); }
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
    if (a === 'ok') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'OK' }); return draw(); }
    if (a === 'hold') { queue({ kind: 'step', run_id: S.run, key: step.key, result: 'HOLD' }); return draw(); }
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
      S.flash = j.result; draw();
      await new Promise(r => setTimeout(r, 1000));
      S.flash = null; S.slip = false;
      if (j.result === 'NOT OK') { S.defect = null; S.shot = null; S.shotUrl = null; S.noPhotoOk = false; return go('defect'); }
      queue({ kind: 'step', run_id: S.run, key: step.key, reading: Number(S.entry), result: j.result }); S.entry = ''; return draw();
    }
    if (a === 'code') { S.defect = el.dataset.k; return draw(); }
    if (a === 'save-notok') {
      if (!S.defect) { return; }
      if (!S.shot && !S.noPhotoOk) { S.noPhotoOk = true; return draw(); }
      const row = { kind: 'step', run_id: S.run, key: step.key, result: 'NOT OK', defect_code: S.defect };
      if (step.step_type === 'Reading') { row.reading = Number(S.entry); }
      const id = nextId();
      if (S.shot) { await photos.put(id.id, S.shot); row.photo_local = id.id; }
      queue(Object.assign(row, { id: id.id })); S.entry = ''; S.shot = null; S.shotUrl = null; S.defect = null;
      return go('step');
    }
    if (a === 'finish') {
      const t = nowIso();
      queue({ kind: 'finish', run_id: S.run, at: t });
      const v = view(), run = v.runs.find(r => r.run_id === S.run);
      S.summary = E.flSummary({ started_at: run.started_at, finished_at: t }, v.crew.filter(x => x.run_id === S.run), v.records.filter(r => r.run_id === S.run));
      return go('finish');
    }
  }
  app.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]');
    if (el && !el.disabled) { act(el.dataset.act, el); }
  });

  /* ---- start ---- */
  function loadPeople() {
    return rpc('floor_people_list', {}).then(function (p) { S.people = p; ls.set(K.people, p); S.online = true; draw(); }).catch(function () { S.online = false; draw(); });
  }
  async function begin() {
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
  setInterval(function () { if (S.token && !S.syncing && S.screen === 'jobs') { sync(); } }, 20000);
  /* the SOP Builder's own worker (scope /sop/) keeps the floor files, so the page opens with no network (online only; never on file://) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('../sw_sop.js', { scope: '../' }).catch(function (e) { console.log('[floor] worker: ' + e.message); });
  }
  window.FLOOR = { state: S, sync: sync, view: view };
  begin();
})();
