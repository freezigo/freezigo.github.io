/* SOP Builder engine piece: the duplicate values offer (build 76c, spec/example_words_76c.md part 2; claude/ui_builder_changes.md H3).
   A Values Needed row that asks what an older row of the same SOP asks, at the same place, shows "Same as VN-0010 · Merge"; Merge is a
   person's decision (Divyal or Samrat) and takes the newer row out, as note 3's merge did on 2 Dec 2026. Pure functions, no screen.
   Classic script (global ENGINE_VN_MERGE); also a Node module. */
const ENGINE_VN_MERGE = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const empty = T.empty;
  /* the words that carry no ask (5 Dec: tried on the 10 rows note 3 merged and on the rows of that day) */
  const STOP = new Set(('the a an of and or to in on at for from per with is are be by as so it its this that what which how much each any no not ' +
    'rev 01 02 confirm min max mm value values').split(' '));
  const SHARE = 0.75;

  /* askWords(text) → the set of words of an ask: small letters, numbers kept (not step numbers), the [VALUE NEEDED …] tag and the stop words left out */
  function askWords(text) {
    /* step numbers (3.2, 4.4.1) belong to the place, not to the ask: two "All" rows with long step lists matched on them alone (found on
       the screen while building 76c: VN-0025 against VN-0024) */
    const t = String(text || '').toLowerCase().replace(/\[value needed[^\]]*\]/g, ' ').replace(/\d+(?:\.\d+)+/g, ' ');
    return new Set((t.match(/[a-z0-9]+/g) || []).filter(w => (w.length >= 2 || /^\d+$/.test(w)) && !STOP.has(w)));
  }
  /* how much of the shorter ask is inside the longer one, 0 to 1 */
  function shareOf(a, b) {
    const A = askWords(a), B = askWords(b);
    if (!A.size || !B.size) { return 0; }
    let n = 0;
    const [small, big] = A.size <= B.size ? [A, B] : [B, A];
    for (const w of small) { if (big.has(w)) { n++; } }
    return n / small.size;
  }
  /* the same place: the Step texts equal (case and spaces aside), or a step number in both */
  const stepNos = t => new Set(String(t || '').match(/\d+(?:\.\d+)+/g) || []);
  function samePlace(a, b) {
    const x = String(a || '').trim().toLowerCase().replace(/\s+/g, ' '), y = String(b || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (x && x === y) { return true; }
    const nx = stepNos(a);
    for (const n of stepNos(b)) { if (nx.has(n)) { return true; } }
    return false;
  }
  const sameAsk = (older, newer) => older.sop_id === newer.sop_id && samePlace(older.step_text, newer.step_text) && shareOf(older.value_needed, newer.value_needed) >= SHARE;

  /* vnSameAs(rows) → { newer vn_id: older vn_id }: an open row that asks what an older row of its SOP asks; the best older match, the
     oldest on a tie */
  function vnSameAs(rows) {
    const out = {};
    const list = (rows || []).slice().sort((a, b) => Number(a.no) - Number(b.no));
    for (let i = 0; i < list.length; i++) {
      const newer = list[i];
      if (!empty(newer.value)) { continue; }
      let best = null, bestShare = 0;
      for (let j = 0; j < i; j++) {
        const older = list[j];
        if (!sameAsk(older, newer)) { continue; }
        const s = shareOf(older.value_needed, newer.value_needed);
        if (s > bestShare) { best = older; bestShare = s; }
      }
      if (best) { out[newer.vn_id] = best.vn_id; }
    }
    return out;
  }

  /* vnMerge(rows, keepId, dropId, ctx) → { keep, drop: vn_id, history } or { refusals }: the newer row goes; the older keeps its owner,
     Blocks release and value, and takes the newer's words when they hold all of its own and more (the fuller words) */
  function vnMerge(rows, keepId, dropId, ctx) {
    const keep = (rows || []).find(v => v.vn_id === keepId), drop = (rows || []).find(v => v.vn_id === dropId);
    if (!keep || !drop) { throw new Error('engine.vnMerge: no Values Needed row ' + (keep ? dropId : keepId)); }
    if (!ctx || empty(ctx.who) || empty(ctx.now)) { throw new Error('engine.vnMerge: ctx needs who and now'); }
    if (!empty(drop.value)) { return { refusals: [{ field: 'form', message: drop.vn_id + ' has a value: merge needs it open.' }] }; }
    if (!sameAsk(keep, drop)) { return { refusals: [{ field: 'form', message: drop.vn_id + ' does not ask what ' + keep.vn_id + ' asks.' }] }; }
    if (empty(ctx.reason)) { return { refusals: [{ field: 'reason', message: 'Reason for change is empty' }] }; }
    const reason = String(ctx.reason).trim();
    const row = drop.vn_id + ' ' + String(drop.value_needed || '');
    let id = ctx.next_hist_id;
    const h = (rowId, field, oldV, newV, why) => ({ hist_id: id++, at: ctx.now, who: ctx.who, sop_id: drop.sop_id, rev: null, table: 'values_needed', row_id: rowId,
      field: field, old_value: oldV, new_value: newV, reason: why });
    const history = [h(drop.vn_id, 'row', row, 'removed: ' + row, 'Merged into ' + keep.vn_id + ': ' + reason)];
    const kw = askWords(keep.value_needed), dw = askWords(drop.value_needed);
    const fuller = String(drop.value_needed || '').trim().length > String(keep.value_needed || '').trim().length && [...kw].every(w => dw.has(w));
    const next = fuller ? Object.assign({}, keep, { value_needed: String(drop.value_needed).trim() }) : Object.assign({}, keep);
    if (fuller) { history.push(h(keep.vn_id, 'value_needed', keep.value_needed, next.value_needed, 'Takes the fuller words of ' + drop.vn_id + ': ' + reason)); }
    return { keep: next, drop: drop.vn_id, history: history };
  }

  return { vnSameAs, vnMerge };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_VN_MERGE;
