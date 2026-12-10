/* SOP Builder logic piece for the Gujarati lines and the Glossary (build 78d3, spec/example_gu_78d3.md; claude/ui_builder_changes.md F2
   and F4).
   F2, the Gujarati draft path: guExportFile makes one file of the English lines that have no Gujarati line, by Key, with the Glossary's
   Gujarati words and the rules for the chat that drafts them (the skill: "Claude drafts it with the Glossary words and Divyal checks it");
   guFills reads the drafted file back and says which empty Gujarati lines it fills, each ending with "(draft)" until Divyal checks it.
   A line that has a Gujarati line already is never overwritten (a draft too). Lines link by Key, never by step number.
   F4, the Glossary check: glossaryGaps lists the words of Action, Check and If fail that are neither a Glossary word nor a plain English
   word (the skill: every term used is in the Glossary), most used first, each with its steps.
   Pure. Classic script (global ENGINE_GUJARATI); module in Node. Answer key: tests/golden64.js. */
const ENGINE_GUJARATI = (function () {
  const T = (typeof ENGINE_TEXT !== 'undefined') ? ENGINE_TEXT : require('./text.js');
  const FORMAT = 'freezigo-gujarati-1';
  const HOW = [
    'Write action_gu for each line: the action in Gujarati, with the Gujarati word of the glossary list for each term.',
    'A term with no Gujarati word in the glossary list: write the English term as it sounds, in Gujarati letters, and add it to new_terms.',
    'A clubbed row keeps its part labels: i., ii., iii. at the start of each line, one part per line, as in the action.',
    'Change nothing else in the file. The Builder fills only empty Gujarati lines and adds (draft) to each; Divyal checks it.'
  ];
  const GUJARATI = /[઀-૿]/;
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
  const fail = (place, msg) => { throw new Error('engine.' + place + ': ' + msg); };
  const bySeq = list => list.slice().sort((a, b) => a.seq - b.seq);

  /* guExportFile(sop, rev, steps, glossary, made) → the file: the steps of the revision with no Gujarati line, in Seq order */
  function guExportFile(sop, rev, steps, glossary, made) {
    if (!sop || !sop.sop_id) { fail('guExportFile', 'the SOP row is missing'); }
    const gl = (glossary || []).filter(g => !T.empty(g.gujarati)).map(g => ({ term: g.term, gujarati: g.gujarati }))
      .sort((a, b) => (a.term.toLowerCase() < b.term.toLowerCase() ? -1 : a.term.toLowerCase() > b.term.toLowerCase() ? 1 : 0));
    const lines = bySeq((steps || []).filter(s => T.empty(s.action_gu))).map(s => ({ key: s.key, step_no: s.step_no, action: s.action, action_gu: '' }));
    return { format: FORMAT, sop_id: sop.sop_id, rev: rev, made: made, how: HOW.slice(), glossary: gl, lines: lines, new_terms: [] };
  }

  /* guFills(steps, text, sopId) → { fills: [{ key, step_no, action_gu }], skipped: [{ key, step_no, why }], refusals } */
  function guFills(steps, text, sopId) {
    const no = m => ({ fills: [], skipped: [], refusals: [{ field: 'file', message: m }] });
    let f;
    try { f = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { f = null; }
    if (!f || typeof f !== 'object' || Array.isArray(f)) { return no('Not a Gujarati draft file: the text is not a file the Builder made.'); }
    if (f.format !== FORMAT) { return no('Not a Gujarati draft file: format is not ' + FORMAT + '.'); }
    if (f.sop_id !== sopId) { return no('The file is for ' + f.sop_id + ', not ' + sopId + '.'); }
    if (!Array.isArray(f.lines)) { return no('The file has no lines.'); }
    const byKey = {};
    for (const s of steps || []) { byKey[s.key] = s; }
    const fills = [], skipped = [], seen = {};
    for (const l of f.lines) {
      const key = l && l.key ? String(l.key) : '';
      const st = byKey[key];
      const skip = why => skipped.push({ key: key || null, step_no: st ? st.step_no : null, why: why });
      if (!st) { skip('No step with this Key.'); continue; }
      if (seen[key]) { skip('This Key is in the file twice: the first line is used.'); continue; }
      seen[key] = true;
      const gu = l.action_gu === null || l.action_gu === undefined ? '' : String(l.action_gu).replace(/\r\n/g, '\n').trim();
      if (!T.empty(st.action_gu)) { skip('Step ' + st.step_no + ' has a Gujarati line already.'); continue; }
      if (String(l.action || '') !== String(st.action || '')) { skip('The English line of ' + st.step_no + ' changed since the file was made. Save for a draft again.'); continue; }
      if (!gu) { skip('No Gujarati line in the file.'); continue; }
      if (!GUJARATI.test(gu)) { skip('Not in Gujarati letters.'); continue; }
      const body = T.guChecked(gu);
      const en = T.parts(st.action), parts = T.parts(body);
      if (en.length > 1 && parts.length !== en.length) {
        skip('Step ' + st.step_no + ' has ' + en.length + ' parts (' + en.map((x, i) => T.partLabel(i + 1) + '.').join(', ') + '): write the Gujarati line with the same parts.');
        continue;
      }
      fills.push({ key: key, step_no: st.step_no, action_gu: body + ' (draft)', seq: st.seq });
    }
    fills.sort((a, b) => a.seq - b.seq);
    return { fills: fills.map(x => ({ key: x.key, step_no: x.step_no, action_gu: x.action_gu })), skipped: skipped, refusals: [] };
  }

  /* plain English words of the SOPs (the skill's simple English): not terms, never listed. A word is known when it, or the word without
     its ending (-s, -es, -ies, -ed, -d, -ing, -ly, -er), is here or is a word of a Glossary term. */
  const PLAIN = ('a about above after again against all already also always an and any anywhere apply area around as at away back bad bar be before '
    + 'been behind below between both bottom break bring broken but by can carefully centre change clean close cloth colour come complete '
    + 'completely correct count cover covered cut damage dark deep did direction do does done down draw dry during each edge either empty end '
    + 'enough even every face fall far fault faulty feed few fewer fill find finish finished first fit fix flat flow flush for force from front '
    + 'full fully get give go good grind hand handle has have height held here high hold hole how if in inch inside into is it its keep kept '
    + 'large last lay leave left length less let level lift light like line list long look loose low lower make manual mark match may measure '
    + 'middle minus minute missing more move much must name near nearby need needed never new next no none not nothing now number of off ok '
    + 'old on once one only onto open or order other out outside over own pair part pass place plus point position press proof pull push put '
    + 're read ready record remove repeat replace report return right roll row run same scrap screen second see seen select set shake sharp '
    + 'shift short show side sign since size slow small smooth so some sort spot spray stand start stay step stick still stop straight strip '
    + 'such sure surface switch table take tell than that the then there these they thick thin this through tight tighten time tip to together '
    + 'told too top touch towards turn two under until up upright upwards outwards use value wait walk wall want was water way well wet what '
    + 'when where which while white wide width will wipe with without work write written wrong year yes you your zero first second third half '
    + 'cm mm kg min sec hz psi deg check inspect ok trim adjust also brush dirty dust chip chips crack bend dent scratch corner shaken firmly '
    + 'lightly directly flush tape lying sit sits rock lined glue sticky bubble seam seams layer thickness lined stuck run runs running keep '
    + 'keeps restart permanent readable handed lifted vertical forced compare miss add per item blow blown continuous defect defective drain '
    + 'wrap floor month person persons repair wide along bent blank date depth follow hide hidden hook insert lay laid normal reference slid '
    + 'speed system unglued go goes drawn fail').split(' ');
  const NAMES = ['divyal', 'hazrat', 'samrat', 'raj', 'vishal'];
  function knownSet(glossary) {
    const set = {};
    for (const w of PLAIN) { if (w) { set[w] = true; } }
    for (const g of glossary || []) {
      for (const f of [g.term, g.bom_name, g.store_label]) {
        for (const w of String(f || '').toLowerCase().split(/[^a-z0-9]+/)) { if (w) { set[w] = true; } }
      }
    }
    return set;
  }
  function stems(w) {
    const out = [w];
    const cut = (end, add) => { if (w.length > end.length + 1 && w.slice(-end.length) === end) { out.push(w.slice(0, -end.length) + (add || '')); } };
    cut('ies', 'y'); cut('ied', 'y'); cut('ion'); cut('r'); cut('es'); cut('s'); cut('ed'); cut('d'); cut('ing'); cut('ing', 'e'); cut('ly'); cut('er'); cut('en'); cut('ers');
    /* a doubled last letter: stopped → stop, fitted → fit */
    for (const end of ['ed', 'ing']) {
      if (w.length > end.length + 3 && w.slice(-end.length) === end) { const b = w.slice(0, -end.length); if (b.slice(-1) === b.slice(-2, -1)) { out.push(b.slice(0, -1)); } }
    }
    return out;
  }
  function known(word, set) {
    /* two endings at most: settings → setting → set */
    if (stems(word).some(s => set[s] || stems(s).some(x => set[x]))) { return true; }
    const parts = word.split('-');
    return parts.length > 1 && parts.every(p => p.length < 3 || stems(p).some(s => set[s]));
  }

  /* glossaryGaps(steps, glossary) → [{ word, count, steps }]: most used first, then by word; steps in Seq order */
  function glossaryGaps(steps, glossary) {
    const set = knownSet(glossary);
    const found = {};
    for (const s of bySeq(steps || [])) {
      for (const f of ['action', 'check', 'if_fail']) {
        const words = String(s[f] === null || s[f] === undefined ? '' : s[f]).toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
        for (const w of words) {
          if (/\d/.test(w) || w.length < 3 || ROMAN.indexOf(w) >= 0 || NAMES.indexOf(w) >= 0 || known(w, set)) { continue; }
          const g = found[w] || (found[w] = { word: w, count: 0, steps: [] });
          g.count++;
          if (g.steps.indexOf(s.step_no) < 0) { g.steps.push(s.step_no); }
        }
      }
    }
    /* one line per word: "notches" counts under "notch" when both are found */
    for (const w of Object.keys(found)) {
      const base = stems(w).find(x => x !== w && found[x]);
      if (!base) { continue; }
      found[base].count += found[w].count;
      for (const n of found[w].steps) { if (found[base].steps.indexOf(n) < 0) { found[base].steps.push(n); } }
      delete found[w];
    }
    const seq = {};
    for (const s of steps || []) { seq[s.step_no] = s.seq; }
    for (const w of Object.keys(found)) { found[w].steps.sort((a, b) => seq[a] - seq[b]); }
    return Object.keys(found).map(k => found[k]).sort((a, b) => b.count - a.count || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
  }

  return { guExportFile, guFills, glossaryGaps, GU_FORMAT: FORMAT };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_GUJARATI;
