/* SOP Builder logic pieces on one step: parts (i, ii, iii), target text,
   the Result rule, picture refs and defect codes. Pure: values in, values
   out; no clock, no files, no screen. Classic script (global ENGINE_TEXT);
   module in Node. Answer key: tests/golden.js (T, R, D, P cases). */
const ENGINE_TEXT = (function () {
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  const PART_LINE = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x)\. (.*)$/;
  const FLOOR_FIELDS = ['action', 'warning', 'check', 'if_fail', 'skip_if'];

  function fail(place, msg) { throw new Error('engine.' + place + ': ' + msg); }
  function empty(v) { return v === null || v === undefined || (typeof v === 'string' && v.trim() === ''); }

  /* parts('i. A\nii. B') → ['A', 'B']; a text without part lines is one part; empty → [] */
  function parts(text) {
    if (empty(text)) { return []; }
    const out = [];
    let any = false;
    for (const line of String(text).split('\n')) {
      const m = PART_LINE.exec(line);
      if (m) { out.push(m[2]); any = true; }
      else if (out.length) { out[out.length - 1] += '\n' + line; }
      else { out.push(line); }
    }
    return any ? out : [String(text)];
  }
  function partLabel(n) {
    if (n < 1 || n > ROMAN.length) { fail('partLabel', 'part ' + n + ' is outside 1 to ' + ROMAN.length); }
    return ROMAN[n - 1];
  }
  /* joinParts(['A', 'B']) → 'i. A\nii. B'; one part → the part; none → null */
  function joinParts(list) {
    const kept = list.filter(p => !empty(p));
    if (!kept.length) { return null; }
    if (list.length === 1) { return list[0]; }
    return list.map((p, i) => (empty(p) ? null : partLabel(i + 1) + '. ' + p)).filter(p => p !== null).join('\n');
  }
  function firstPart(text) { const p = parts(text); return p.length ? p[0] : ''; }

  /* stepNoParts('3.5.1') → [3, 5, 1]; compare('3.5', '3.10') < 0 */
  function stepNoParts(stepNo) {
    if (empty(stepNo)) { fail('stepNoParts', 'empty step number'); }
    const p = String(stepNo).split('.');
    if (p.some(x => !/^\d+$/.test(x))) { fail('stepNoParts', '"' + stepNo + '" is not a step number'); }
    return p.map(Number);
  }
  function compareStepNo(a, b) {
    const x = stepNoParts(a), y = stepNoParts(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const d = (x[i] === undefined ? -1 : x[i]) - (y[i] === undefined ? -1 : y[i]);
      if (d !== 0) { return d; }
    }
    return 0;
  }

  /* targetText(step): the Target column (example.md part 6) */
  function targetText(step) {
    const hasMin = !empty(step.min), hasMax = !empty(step.max);
    const u = empty(step.unit) ? '' : ' ' + step.unit;
    switch (step.limit_status) {
      case 'Not applicable': return 'no reading';
      case 'Needed': return 'Limit needed';
      case 'Record only': return empty(step.unit) ? 'Record only' : 'Record only (' + step.unit + ')';
      case 'Given':
        if (!hasMin && !hasMax) { fail('targetText', 'Limit status Given with no Min and no Max' + (step.key ? ' (' + step.key + ')' : '')); }
        if (hasMin && hasMax) { return (step.min === step.max ? String(step.min) : String(step.min) + ' to ' + String(step.max)) + u; }
        if (hasMin) { return String(step.min) + u + ' or more'; }
        return 'up to ' + String(step.max) + u;
      default: fail('targetText', 'unknown limit_status "' + step.limit_status + '"' + (step.key ? ' (' + step.key + ')' : ''));
    }
  }

  /* result(reading, step): OK, NOT OK, RECORDED, LIMIT NEEDED, NUMBER ONLY; null when no reading yet */
  function result(reading, step) {
    if (step.limit_status === 'Not applicable') { fail('result', 'step ' + step.step_no + ' takes no reading (Limit status Not applicable)'); }
    if (empty(reading)) { return null; }
    const r = typeof reading === 'number' ? reading : (typeof reading === 'string' ? Number(reading.trim()) : NaN);
    if (isNaN(r)) { return 'NUMBER ONLY'; }
    switch (step.limit_status) {
      case 'Record only': return 'RECORDED';
      case 'Needed': return 'LIMIT NEEDED';
      case 'Given': return (empty(step.min) || r >= step.min) && (empty(step.max) || r <= step.max) ? 'OK' : 'NOT OK';
      default: fail('result', 'unknown limit_status "' + step.limit_status + '"');
    }
  }

  /* pictureRefs(step, pictures): "Picture n" named in the floor fields, once each, in order; then the pictures linked by the step's Key (79c3) */
  function pictureRefs(step, pictures) {
    const out = [];
    for (const f of FLOOR_FIELDS) {
      const text = step[f];
      if (empty(text)) { continue; }
      const re = /Picture (\d+)/g;
      let m;
      while ((m = re.exec(text)) !== null) {
        const id = 'Picture ' + m[1];
        if (out.indexOf(id) >= 0) { continue; }
        if (pictures.some(p => p.sop_id === step.sop_id && p.rev === step.rev && p.picture_id === id)) { out.push(id); }
      }
    }
    /* build 79c3 (spec/example_pictures_79c3.md part 2): then the pictures whose used_at holds the step's Key, in table order */
    for (const p of pictures) {
      if (p.sop_id !== step.sop_id || p.rev !== step.rev || out.indexOf(p.picture_id) >= 0) { continue; }
      if ((String(p.used_at === null || p.used_at === undefined ? '' : p.used_at).match(/\b[A-Z][A-Z0-9]*-\d{4}\b/g) || []).indexOf(step.key) >= 0) { out.push(p.picture_id); }
    }
    return out;
  }
  /* stepImages(step, pictureIds, pictures) → [{ kind, name, file, label }] (example_flow.md part 18.5): the OK photo first, then the
     other photos of Photo ref in their order, then the Pictures (pictureIds, as pictureRefs gives them). A photo's file is null (the
     screen adds the photos folder); its label is OK, "BAD: <defect>" from the name, or null. A Picture's label is its caption
     without "Picture n: ". A Picture not in the pictures table is left out. */
  function stepImages(step, pictureIds, pictures) {
    const refs = Array.isArray(step.photo_ref) ? step.photo_ref.filter(n => !empty(n)) : [];
    const ok = refs.filter(n => /-OK\.[a-z]+$/i.test(n)), rest = refs.filter(n => ok.indexOf(n) < 0);
    const label = n => {
      if (/-OK\.[a-z]+$/i.test(n)) { return 'OK'; }
      const m = /-BAD-(.+)\.[a-z]+$/i.exec(n);
      return m ? 'BAD: ' + m[1].replace(/-/g, ' ') : null;
    };
    const out = ok.concat(rest).map(n => ({ kind: 'photo', name: n, file: null, label: label(n) }));
    for (const id of (Array.isArray(pictureIds) ? pictureIds : [])) {
      const p = pictures.find(x => x.sop_id === step.sop_id && x.rev === step.rev && x.picture_id === id);
      if (!p) { continue; }
      const cap = empty(p.caption) ? null : String(p.caption).replace(/^Picture \d+:\s*/, '');
      out.push({ kind: 'picture', name: id, file: p.file, label: cap });
    }
    return out;
  }


  /* defectCodes(step, defects): codes whose Found at names the step ("TANK-01 3.3 to 3.6; IPBOX-01 3.1 ii") */
  function sopName(sopId) { return String(sopId).split('-').slice(-2).join('-'); }
  const RANGE = /^(\d+(?:\.\d+)+)\s+to\s+(\d+(?:\.\d+)+)$/;
  const SINGLE = /^(\d+(?:\.\d+)+)(?:\s+[ivx]+(?:\s+to\s+[ivx]+)?)?$/;
  function namesStep(itemText, stepNo) {
    let m = RANGE.exec(itemText);
    if (m) { return compareStepNo(stepNo, m[1]) >= 0 && compareStepNo(stepNo, m[2]) <= 0; }
    m = SINGLE.exec(itemText);
    return !!m && compareStepNo(stepNo, m[1]) === 0;
  }
  function defectCodes(step, defects) {
    const name = sopName(step.sop_id);
    const out = [];
    for (const d of defects) {
      if (empty(d.found_at)) { continue; }
      const text = String(d.found_at).replace(/\([^)]*\)/g, '');
      for (const clause of text.split(';')) {
        const c = clause.trim();
        if (c.indexOf(name + ' ') !== 0) { continue; }
        const items = c.slice(name.length + 1).split(',').map(s => s.trim()).filter(s => s);
        if (items.some(it => namesStep(it, step.step_no)) && out.indexOf(d.code) < 0) { out.push(d.code); }
      }
    }
    return out;
  }

  /* guDraft(text): a Gujarati line that ends with "(draft)" is a draft not yet checked; guChecked(text): the line without the mark
     (Samrat 2026-11-12: no status field; the floor PDF prints "(draft)", example_new_sop.md part 11) */
  const DRAFT = /\s*\(draft\)\s*$/i;
  function guDraft(text) { return !empty(text) && DRAFT.test(String(text)); }
  function guChecked(text) { return String(text).replace(DRAFT, '').trim(); }

  /* 84h (FROM_UI_CHAT_15DEC 3 d): a step made from a floor recording carries "From the floor: <his words> · ..." in its Remark (84g's
     rcDraft); Read puts who and the date in: "From the floor, read by Divyal 15.12.26: ...". floorRemark(remark) → { floor, read, words,
     by, date }: words = the floor words ('' for a photo only) */
  const FLOOR = /^From the floor(?:, read by (.+?) (\d{2}\.\d{2}\.\d{2}))?: ?([\s\S]*)$/;
  function floorRemark(remark) {
    const m = FLOOR.exec(String(remark === null || remark === undefined ? '' : remark).trim());
    if (!m) { return { floor: false, read: false, words: '', by: null, date: null }; }
    const w = m[3].split(' · ')[0].trim();
    return { floor: true, read: !!m[1], words: w === '(photo only)' ? '' : w, by: m[1] || null, date: m[2] || null };
  }
  /* floorReadRemark(remark, who, now) → the Remark after Read, or null when it is not from the floor or read already */
  function floorReadRemark(remark, who, now) {
    const f = floorRemark(remark);
    if (!f.floor || f.read || empty(who)) { return null; }
    const d = String(now || '').slice(0, 10).split('-');
    const date = d.length === 3 ? d[2] + '.' + d[1] + '.' + d[0].slice(2) : '';
    return String(remark).trim().replace(/^From the floor: ?/, 'From the floor, read by ' + String(who).trim() + ' ' + date + ': ');
  }

  /* shortReason(text) → a History reason without its build notes (build 85b, CHECKS_BY_UI_CHAT_15DEC item 13): a bracket that names a build,
     a chat note, a contract, a spec, a standing order, NEXT JOB or Vishal goes; at most 90 letters, cut at a word with "…". Empty for none. */
  const NOTE_RE = /\s*\((?:[^()]*\b(?:build|FROM_UI_CHAT|CHECKS_BY|contract|spec|standing order|NEXT JOB|Vishal|guess)\b[^()]*)\)/gi;
  function shortReason(text) {
    let t = String(text === null || text === undefined ? '' : text);
    for (let i = 0; i < 3; i++) { t = t.replace(NOTE_RE, ''); }
    t = t.replace(/\s{2,}/g, ' ').trim();
    if (t.length <= 90) { return t; }
    const cut = t.slice(0, 90), sp = t.charAt(90) === ' ' ? 90 : cut.lastIndexOf(' ');
    return (sp > 40 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, '') + '…';
  }
  /* revWorkbook(rows) → { before, own } (build 85c, CHECKS_BY_UI_CHAT_15DEC item 5): the revision history rows of one SOP in rh_id order, split
     at the SOP's first "Rev 00" row: before = the rows ahead of it (the draft workbook's count Rev 1 to Rev 7, written before Divyal's Rev 00),
     own = it and every row after; no "Rev 00" row: nothing before. The Revisions tab folds before; the floor copy prints only own. */
  function revWorkbook(rows) {
    const list = (rows || []).slice().sort((a, b) => Number(a.rh_id) - Number(b.rh_id));
    const at = list.findIndex(r => String(r.rev || '').trim() === 'Rev 00');
    return at <= 0 ? { before: [], own: list } : { before: list.slice(0, at), own: list.slice(at) };
  }
  /* historyGroups(rows) → the History tab's lines, rows newest first (build 85b, item 13): 10 or more rows in a row with the same Who, Reason,
     minute, table and field (the rows of one data step; a Builder action that changes several fields stays rows) fold into { kind: 'fold', n, at, who, reason, rows } (at = the newest); every
     other row is { kind: 'row', row } */
  const FOLD_AT = 10;   /* a data step writes tens of rows of one field; a Builder action (a club, a split) changes several fields and stays rows */
  function historyGroups(rows) {
    const out = [], list = rows || [];
    const same = (a, b) => a && b && a.who === b.who && (a.reason || '') === (b.reason || '') && String(a.at || '').slice(0, 16) === String(b.at || '').slice(0, 16) && a.table === b.table && a.field === b.field;
    for (let i = 0; i < list.length;) {
      let j = i + 1;
      while (j < list.length && same(list[i], list[j])) { j++; }
      if (j - i >= FOLD_AT) { out.push({ kind: 'fold', n: j - i, at: list[i].at, who: list[i].who, reason: list[i].reason, rows: list.slice(i, j) }); } else { for (let k = i; k < j; k++) { out.push({ kind: 'row', row: list[k] }); } }
      i = j;
    }
    return out;
  }

  return { shortReason, historyGroups, revWorkbook, parts, partLabel, joinParts, firstPart, stepNoParts, compareStepNo, targetText, result, pictureRefs, defectCodes, sopName, empty, stepImages, guDraft, guChecked,
    floorRemark, floorReadRemark };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_TEXT;
