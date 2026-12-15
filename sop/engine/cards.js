/* SOP Builder logic pieces for the SOPs page of build 75 (spec/example_cards_75.md parts 1 to 3): sopCards (the products, one card per
   main SOP with a revision, the listed and retired lines), levelWords, cardPhotoPath (the name of a new card photo), cardPhotoChoices
   (the step photos to pick), cardPhotoRow (the card photo set: the SOP row and its History row) and todayCounts (the Today strip).
   Pure. Classic script (global ENGINE_CARDS); module in Node. Answer key: tests/golden47.js. */
const ENGINE_CARDS = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const SEL = (typeof ENGINE_SELECT !== 'undefined') ? ENGINE_SELECT : require('./select.js');
  const E = (typeof ENGINE_EDIT !== 'undefined') ? ENGINE_EDIT : require('./edit.js');
  const NO = (typeof ENGINE_NOTES !== 'undefined') ? ENGINE_NOTES : require('./notes.js');
  const CP = (typeof ENGINE_COPIES !== 'undefined') ? ENGINE_COPIES : require('./copies.js');
  const RT = (typeof ENGINE_RIGHTS !== 'undefined') ? ENGINE_RIGHTS : require('./rights.js');
  const R = (typeof ENGINE_RELEASE !== 'undefined') ? ENGINE_RELEASE : require('./release.js');
  /* build 77: the requests (spec/example_requests_77.md part 8), looked up when called */
  const REQ = () => ((typeof ENGINE_REQUESTS !== 'undefined') ? ENGINE_REQUESTS : require('./requests.js'));
  const LIVE = () => ((typeof ENGINE_LIVE !== 'undefined') ? ENGINE_LIVE : require('./live.js'));   /* build 77b */
  const CFG = () => ((typeof CONFIG !== 'undefined') ? CONFIG : require('../config.js'));
  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }
  const empty = T.empty;
  const first = v => (empty(v) ? '' : String(v).trim().split(/\s+/)[0].toLowerCase());
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = at => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(at || '')); return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1] : null; };

  /* the making order of the levels (the skill's SOP ID levels) and their words on a card */
  const LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'Site', 'Process'];
  const WORDS = { L0: 'incoming check', L1: 'part', L2: 'sub-assembly', L3: 'final assembly', L4: 'test and handover', Site: 'set' };
  /* levelWords(level) → "L1 part", "Site set", "Process"; an unknown level as it is */
  function levelWords(level) {
    if (empty(level)) { return ''; }
    const l = String(level).trim();
    return WORDS[l] ? l + ' ' + WORDS[l] : l;
  }
  const levelAt = l => { const i = LEVELS.indexOf(String(l || '').trim()); return i < 0 ? LEVELS.length : i; };
  const byLevel = (a, b) => (levelAt(a.level) - levelAt(b.level)) || String(a.sop_id).localeCompare(String(b.sop_id));
  /* the product heading of an SOP: Processes for a process SOP, else the first part of its SOP ID */
  const productOf = s => (s.sop_type === 'Process' ? 'Processes' : String(s.sop_id).split('-')[0]);
  const copyNo = id => { const m = /-COPY(\d+)$/.exec(String(id)); return m ? Number(m[1]) : 0; };
  const openNotes = (t, id, rev) => (empty(rev) ? 0 : NO.notesCount(t.chart_notes || [], id, rev, 'sections', null).open);

  /* sopCards(tables, files, me) → { products: [{ code, cards, listed, retired }], totals }: me = the name signed in (your copies first).
     A card: { sop_id, title, level_text, rev, rev_status, copies, on_hold, open_notes, card_photo, photo_found, steps, vn_open,
     copy_rows: [{ sop_id, number, owner, at, name, open_notes, yours }] }; a line: { sop_id, title, level_text, on_hold } */
  function sopCards(tables, files, me) {
    if (!tables || !Array.isArray(tables.sops)) { fail('sopCards', 'table sops is missing'); }
    const t = tables, have = new Set(files || []), dir = CFG().photos_dir;
    const goods = t.sops.filter(s => !CP.isCopy(s));
    const codes = Array.from(new Set(goods.map(productOf))).sort((a, b) => ((a === 'Processes') - (b === 'Processes')) || a.localeCompare(b));
    const line = s => ({ sop_id: s.sop_id, title: s.title, level_text: levelWords(s.level), on_hold: s.status === 'On hold' });
    const products = codes.map(function (code) {
      const mine = goods.filter(s => productOf(s) === code).sort(byLevel);
      const cards = mine.filter(s => s.status !== 'Retired' && !empty(s.current_rev)).map(function (s) {
        const rv = SEL.revisionOf(t, s.sop_id, s.current_rev);
        const copies = CP.copiesOf(t, s.sop_id).map(function (c) {
          const cp = SEL.sopOf(t, c.sop_id), owner = RT.ownerOf(t, c.sop_id);
          return { sop_id: c.sop_id, number: copyNo(c.sop_id), owner: owner, at: day(c.saved_at), saved_at: c.saved_at || null, name: c.copy_name,
            open_notes: openNotes(t, c.sop_id, cp.current_rev), yours: !empty(me) && first(owner) === first(me) };
        }).sort((a, b) => (b.yours - a.yours) || String(b.saved_at || '').localeCompare(String(a.saved_at || '')) || (b.number - a.number));
        const photo = empty(s.card_photo) ? null : String(s.card_photo).trim();
        return { sop_id: s.sop_id, title: s.title, level_text: levelWords(s.level), rev: s.current_rev,
          /* a release for a floor trial says so, as the SOP line does (ENGINE_RELEASE.releaseLabel) */
          rev_status: rv ? (rv.status === 'Released' ? R.releaseLabel(rv.status, { fail_count: 0 }, rv.release_note) : rv.status) : null,
          copies: copies.length, on_hold: s.status === 'On hold', open_notes: openNotes(t, s.sop_id, s.current_rev),
          card_photo: photo, photo_found: !!photo && have.has(dir + '/' + photo),
          steps: SEL.stepCount(SEL.stepsOf(t, s.sop_id, s.current_rev)).steps,
          vn_open: (t.values_needed || []).filter(v => v.sop_id === s.sop_id && empty(v.value)).length, copy_rows: copies,
          requests: REQ().requestCounts(t, s.sop_id).waiting,   /* build 77: the requests waiting, orange on the card */
          live: LIVE().liveCounts(t, s.sop_id).live };   /* build 77b: the live edits waiting */
      });
      return { code: code, cards: cards, listed: mine.filter(s => s.status !== 'Retired' && empty(s.current_rev)).map(line),
        retired: mine.filter(s => s.status === 'Retired').map(line) };
    });
    const all = f => products.reduce((n, p) => n + p[f].length, 0);
    return { products: products, totals: { built: all('cards'), listed: all('listed'), retired: all('retired'),
      on_hold: goods.filter(s => s.status === 'On hold').length, copies: t.sops.length - goods.length } };
  }

  /* cardPhotoPath(files, sopId) → { file, path }: a new card photo is "<SOP ID>-card.jpg", then -card-2.jpg, -card-3.jpg: a file is
     never written over */
  function cardPhotoPath(files, sopId) {
    if (empty(sopId)) { fail('cardPhotoPath', 'no SOP ID'); }
    const have = new Set(files || []), dir = CFG().photos_dir;
    for (let n = 1; n < 1000; n++) {
      const file = sopId + '-card' + (n === 1 ? '' : '-' + n) + '.jpg';
      if (!have.has(dir + '/' + file)) { return { file: file, path: dir + '/' + file }; }
    }
    fail('cardPhotoPath', 'no free name for ' + sopId);
  }

  /* cardPhotoChoices(tables, files, sopId) → the OK photos of the steps of the SOP's current revision that are in the files, in Seq
     order, once each */
  function cardPhotoChoices(tables, files, sopId) {
    const s = SEL.sopOf(tables, sopId);
    if (empty(s.current_rev)) { return []; }
    const have = new Set(files || []), dir = CFG().photos_dir, out = [];
    for (const st of SEL.stepsOf(tables, s.sop_id, s.current_rev).slice().sort((a, b) => a.seq - b.seq)) {
      for (const f of (Array.isArray(st.photo_ref) ? st.photo_ref : [])) {
        if (/-OK\.jpe?g$/i.test(String(f)) && have.has(dir + '/' + f) && out.indexOf(f) < 0) { out.push(f); }
      }
    }
    return out;
  }

  /* cardPhotoRow(tables, sopId, file, ctx) → { refusals } or { sop, history }: Card photo of a main SOP, one History row */
  function cardPhotoRow(tables, sopId, file, ctx) {
    E.checkCtx(ctx, 'cardPhotoRow');
    const s = SEL.sopOf(tables, sopId);
    const say = m => ({ refusals: [{ field: 'card_photo', message: m }] });
    if (CP.isCopy(s)) { return say('A copy has no card photo: set it on the main SOP\'s card.'); }
    if (empty(file)) { return say('Choose a photo first: take one, or pick a step photo.'); }
    const f = String(file).trim();
    if (!/\.jpe?g$/i.test(f)) { return say('The card photo must be a JPEG file. Example: ' + s.sop_id + '-card.jpg'); }
    if (!empty(s.card_photo) && String(s.card_photo).trim() === f) { return say('This is the card photo already.'); }
    if (empty(ctx.reason)) { return { refusals: [{ field: 'reason', message: 'Reason for change is empty' }] }; }
    const next = Object.assign({}, s, { card_photo: f });
    return { sop: next, history: E.historyRows({ table: 'sops', row_id: s.sop_id, sop_id: s.sop_id, rev: null, old: s, new: next, fields: ['card_photo'], ctx: ctx, after: [] }) };
  }

  /* todayCounts(tables, me, now) → [{ kind, label, count, lines: [{ sop_id, title, count, tab, section, key }] }], the counts that are not 0,
     for me = { name, roles }: values (Values to give: open values whose owner is me), gu (Gujarati lines to check: draft lines of the
     revisions I prepared, not Released), approve (To approve: Checked revisions, for an approver), notes (Notes for me: open notes that
     name me, on a main SOP or my copy); build 77: accept, sent and declined (engine/requests.js todayRequests; now = the time, for Declined) */
  /* shortId("BMC-L1-COIL-01") → "COIL-01": the SOP ID without its product and level */
  function shortId(id) { const p = String(id || '').split('-'); return p.length > 2 ? p.slice(2).join('-') : String(id || ''); }
  function todayCounts(tables, me, now) {
    if (!tables || !Array.isArray(tables.sops)) { fail('todayCounts', 'table sops is missing'); }
    const who = first(me && me.name), roles = (me && Array.isArray(me.roles)) ? me.roles : [];
    if (!who) { return []; }
    const t = tables, out = [];
    const mains = t.sops.filter(s => !CP.isCopy(s) && !empty(s.current_rev) && s.status !== 'Retired');
    const add = (kind, label, lines) => { const n = lines.reduce((a, l) => a + l.count, 0); if (n) { out.push({ kind: kind, label: label, count: n, lines: lines }); } };
    add('values', 'Values to give', mains.map(function (s) {
      const n = (t.values_needed || []).filter(v => v.sop_id === s.sop_id && empty(v.value) && first(v.owner) === who).length;
      return { sop_id: s.sop_id, title: s.title, count: n, tab: 'vn', section: null, key: null };
    }).filter(l => l.count));
    add('gu', 'Gujarati lines to check', mains.map(function (s) {
      const rv = SEL.revisionOf(t, s.sop_id, s.current_rev);
      if (!rv || rv.status === 'Released' || rv.status === 'Superseded' || first(rv.prepared_by) !== who) { return null; }
      const d = SEL.stepsOf(t, s.sop_id, s.current_rev).slice().sort((a, b) => a.seq - b.seq).filter(x => T.guDraft(x.action_gu));
      return { sop_id: s.sop_id, title: s.title, count: d.length, tab: 'sections', section: d.length ? d[0].section : null, key: d.length ? d[0].key : null };
    }).filter(l => l && l.count));
    /* build 85 (CHECKS_BY_UI_CHAT_15DEC item 4): the count is of the SOPs I prepared: the line names them (one SOP: its short ID) */
    const guItem = out.find(x => x.kind === 'gu');
    if (guItem) { guItem.name = guItem.lines.length === 1 ? shortId(guItem.lines[0].sop_id) : guItem.lines.length + ' SOPs'; }
    if (roles.indexOf('approve') >= 0) {
      add('approve', 'To approve', mains.filter(s => { const rv = SEL.revisionOf(t, s.sop_id, s.current_rev); return rv && rv.status === 'Checked'; })
        .map(s => ({ sop_id: s.sop_id, title: s.title, count: 1, tab: 'release', section: null, key: null })));
    }
    /* build 77 (spec/example_requests_77.md part 8): To accept after To approve; Sent, waiting and Declined (now given) after Notes for me */
    const req = REQ().todayRequests(t, me, now);
    for (const x of req.filter(x => x.kind === 'accept')) { out.push(x); }
    /* build 77b (spec/example_live_77b.md part 6): Live edits to accept after To accept; Live, waiting after Sent, waiting */
    const lv = LIVE().todayLive(t, me);
    for (const x of lv.filter(x => x.kind === 'live_accept')) { out.push(x); }
    const named = new RegExp('(^|[^A-Za-z])' + who.replace(/[^a-z0-9]/g, '') + '([^A-Za-z]|$)', 'i');
    const mineToo = t.sops.filter(s => !empty(s.current_rev) && (!CP.isCopy(s) ? s.status !== 'Retired' : first(RT.ownerOf(t, s.sop_id)) === who));
    add('notes', 'Notes for me', mineToo.map(function (s) {
      const n = (t.chart_notes || []).filter(x => x.sop_id === s.sop_id && x.rev === s.current_rev && x.status === 'Open' && named.test(String(x.text || ''))).length;
      return { sop_id: s.sop_id, title: CP.isCopy(s) ? s.copy_name : s.title, count: n, tab: 'flow', section: null, key: null };
    }).filter(l => l.count));
    for (const x of req.filter(x => x.kind !== 'accept')) { out.push(x); }
    for (const x of lv.filter(x => x.kind !== 'live_accept')) { out.push(x); }
    return out;
  }

  return { sopCards, levelWords, cardPhotoPath, cardPhotoChoices, cardPhotoRow, todayCounts, LEVELS };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_CARDS;
