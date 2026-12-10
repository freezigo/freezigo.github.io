/* SOP Builder logic pieces for pictures on steps (spec/example_pictures.md, build 43): nextPictureId, pictureFile, namePicture,
   unnamePicture. A step shows a picture when its text names it, "(Picture 17)", as Divyal's Rev 02 does; the picture itself is a
   row of the pictures table and a file in source\Pictures. Pure. Classic script (global ENGINE_PICTURES); module in Node.
   Answer key: tests/golden24.js. */
const ENGINE_PICTURES = (function () {
  const CONFIGX = (typeof CONFIG !== 'undefined') ? CONFIG : require('../config.js');
  const empty = v => v === null || v === undefined || String(v).trim() === '';
  const ref = (field, message) => ({ field: field, message: message });
  const numberOf = id => { const m = /^Picture (\d+)$/.exec(String(id)); return m ? Number(m[1]) : null; };
  const escapeRe = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  /* nextPictureId(pictures, sopId, rev) → 'Picture n': one more than the highest Picture number of the revision (D-1 and the like do not count) */
  function nextPictureId(pictures, sopId, rev) {
    let top = 0;
    for (const p of pictures || []) {
      if (p.sop_id !== sopId || p.rev !== rev) { continue; }
      const n = numberOf(p.picture_id);
      if (n !== null && n > top) { top = n; }
    }
    return 'Picture ' + (top + 1);
  }

  /* pictureFile(short, sopId, rev, pictureId, uploadName, files) → { refusals } or { refusals: null, file, path }: TANK01-Rev02-Picture-17.png
     (a copy: TANK01-COPY1-Rev02-Picture-17.png) in source/Pictures, the extension of the picked file, -2, -3 when the name is taken */
  function pictureFile(short, sopId, rev, pictureId, uploadName, files) {
    const m = /\.(png|jpe?g)$/i.exec(String(uploadName || ''));
    if (!m) { return { refusals: [ref('file', 'A picture is a .png or .jpg file. Example: TANK01-3.3-bends-and-cut-out.png.')] }; }
    const ext = m[1].toLowerCase() === 'png' ? '.png' : '.jpg';
    const copy = /-COPY(\d+)$/.exec(String(sopId));
    const stem = String(short) + (copy ? '-COPY' + copy[1] : '') + '-' + String(rev).replace(/\s+/g, '') + '-' + String(pictureId).replace(/\s+/g, '-');
    const taken = {};
    for (const f of files || []) { taken[String(f).split('/').pop().toLowerCase()] = true; }
    let file = stem + ext, n = 1;
    while (taken[file.toLowerCase()]) { n++; file = stem + '-' + n + ext; }
    return { refusals: null, file: file, path: CONFIGX.pictures_dir + '/' + file };
  }

  const names = (text, id) => new RegExp('\\b' + escapeRe(id) + '\\b').test(String(text === null || text === undefined ? '' : text));

  /* namePicture(text, pictureId) → { refusals } or { refusals: null, text }: "(Picture n)" at the end of the text */
  function namePicture(text, pictureId) {
    if (names(text, pictureId)) { return { refusals: [ref('picture', 'names ' + pictureId + ' already.')] }; }
    const t = empty(text) ? '' : String(text).replace(/\s+$/, '');
    return { refusals: null, text: (t ? t + ' ' : '') + '(' + pictureId + ')' };
  }

  /* unnamePicture(text, pictureId) → { refusals } or { refusals: null, text }: every "(Picture n)" taken off with the space before it;
     a text left empty is null; refused when the text does not name it, or names it in its own words */
  function unnamePicture(text, pictureId) {
    const s = String(text === null || text === undefined ? '' : text);
    if (!names(s, pictureId)) { return { refusals: [ref('picture', 'does not name ' + pictureId + '.')] }; }
    const out = s.replace(new RegExp('[ \\t]?\\(' + escapeRe(pictureId) + '\\)', 'g'), '');
    if (names(out, pictureId)) { return { refusals: [ref('picture', 'names ' + pictureId + ' in its words: change the text in the step form.')] }; }
    const t = out.trim();
    return { refusals: null, text: t === '' ? null : t };
  }

  /* ---- build 79c3 (spec/example_pictures_79c3.md part 2): pictures.used_at holds the Keys of the steps a picture is on ---- */
  const KEY_RE = /\b[A-Z][A-Z0-9]*-\d{4}\b/g;
  /* pictureKeys(used_at) → the Keys in it, in order, each once; words and step numbers left out */
  function pictureKeys(usedAt) {
    const out = [];
    for (const k of (String(usedAt === null || usedAt === undefined ? '' : usedAt).match(KEY_RE) || [])) { if (out.indexOf(k) < 0) { out.push(k); } }
    return out;
  }
  /* keysText(list) → "TANK01-0110, TANK01-3450"; none = null */
  function keysText(list) { return (list || []).length ? list.join(', ') : null; }
  /* linkKey(used_at, key) → { refusals } or { refusals: null, used_at }: the Key added at the end */
  function linkKey(usedAt, key) {
    const l = pictureKeys(usedAt);
    if (l.indexOf(key) >= 0) { return { refusals: [ref('used_at', 'has ' + key + ' already.')] }; }
    return { refusals: null, used_at: keysText(l.concat([key])) };
  }
  /* unlinkKey(used_at, key) → { refusals } or { refusals: null, used_at }: the Key taken off; none left = null */
  function unlinkKey(usedAt, key) {
    const l = pictureKeys(usedAt);
    if (l.indexOf(key) < 0) { return { refusals: [ref('used_at', 'does not have ' + key + '.')] }; }
    return { refusals: null, used_at: keysText(l.filter(k => k !== key)) };
  }
  const capOf = c => String(c === null || c === undefined ? '' : c).replace(/^Picture \d+:\s*/, '').trim();
  const NAMED_FIELDS = ['action', 'warning', 'check', 'if_fail', 'skip_if'];
  /* readyPlan(pictures, steps, ready, sopId, rev) → { add, links, notices } (data step fl4): the pictures made per step (ready.json's
     "file" rows) become pictures of the revision from the next Picture number, the Keys of one file together; a picture with that caption
     there already gets the Keys only; the "use" rows go into used_at of the picture they name. Left out, with a notice: a Key not in the
     revision, a step whose text names the picture already. Rows of another SOP (short) are left out silently. A second run gives nothing. */
  function readyPlan(pictures, steps, ready, sopId, rev) {
    const mine = (pictures || []).filter(p => p.sop_id === sopId && p.rev === rev);
    const st = (steps || []).filter(s => s.sop_id === sopId && s.rev === rev);
    const short = st.length ? String(st[0].key).split('-')[0] : null;
    const byKey = {}; st.forEach(s => { byKey[s.key] = s; });
    const add = [], links = [], notices = [], used = {};   // used: picture_id → used_at as planned
    let top = 0; mine.forEach(p => { const n = numberOf(p.picture_id); if (n !== null && n > top) { top = n; } });
    const usedOf = id => (Object.prototype.hasOwnProperty.call(used, id) ? used[id] : (mine.find(p => p.picture_id === id) || {}).used_at || null);
    const linkTo = (id, key, stepNo) => {
      const s = byKey[key];
      if (!s) { notices.push(id + ': ' + key + ' (' + stepNo + ' when the picture was made) is not a step of ' + sopId + ' ' + rev + '.'); return; }
      if (NAMED_FIELDS.some(f => names(s[f], id))) { notices.push(id + ': step ' + s.step_no + ' (' + key + ') names it in its text already.'); return; }
      const r = linkKey(usedOf(id), key);
      if (!r.refusals) { used[id] = r.used_at; }
    };
    const files = [];
    (ready || []).forEach(x => { if (x.file && (!x.short || x.short === short) && files.indexOf(x.file) < 0) { files.push(x.file); } });
    const newIds = [];
    files.forEach(f => {
      const rows = ready.filter(x => x.file === f);
      const cap = String(rows[0].caption || '').trim();
      let p = mine.find(m => capOf(m.caption) === cap);
      let id;
      if (p) { id = p.picture_id; } else { top++; id = 'Picture ' + top; newIds.push(id); add.push({ sop_id: sopId, rev: rev, picture_id: id, caption: id + ': ' + cap, file: CONFIGX.pictures_dir + '/ready/' + f, used_at: null }); used[id] = null; }
      rows.forEach(x => linkTo(id, x.key, x.step_no));
    });
    (ready || []).forEach(x => {
      if (!x.use || (x.short && x.short !== short)) { return; }
      if (!mine.some(p => p.picture_id === x.use) && newIds.indexOf(x.use) < 0) { notices.push(x.use + ' is not a picture of ' + sopId + ' ' + rev + '.'); return; }
      linkTo(x.use, x.key, x.step_no);
    });
    add.forEach(a => { a.used_at = used[a.picture_id] || null; });
    mine.forEach(p => { if (Object.prototype.hasOwnProperty.call(used, p.picture_id) && (used[p.picture_id] || null) !== (p.used_at || null)) { links.push({ picture_id: p.picture_id, old: p.used_at || null, used_at: used[p.picture_id] }); } });
    return { add: add, links: links, notices: notices };
  }

  return { nextPictureId, pictureFile, namePicture, unnamePicture, pictureKeys, keysText, linkKey, unlinkKey, readyPlan };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_PICTURES;
