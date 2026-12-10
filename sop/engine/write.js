/* SOP Builder logic piece for Write fast (build 78d, spec/example_write_78d.md; build 78d2, spec/example_write_78d2.md; claude/
   ui_builder_changes.md C1, C2 and C5): parseLines reads the lines typed or pasted into the box at the end of a section on Steps. One line
   = one step's Action; a line that starts with "-" is a sub-step of the step above; a Tab splits the English line and its Gujarati line; a
   step number typed in front ("3.1", "2.", "3)") is left out; empty lines are skipped. 78d2: a line that starts with "i." begins a clubbed
   row and "ii.", "iii." … add its parts (2 or 3, up to 6 checks: the skill's clubbing rule, as engine/club.js). enterKey says what Enter
   does in the box (inside a clubbed row it writes the next part label); selNext moves the selection down the step list with the arrow keys.
   Nothing is saved here: the main engine (ENGINE.writeSteps) adds each row as Add step does. Pure. Classic script (global ENGINE_WRITE);
   module in Node. Answer key: tests/golden62.js, tests/golden63.js. */
const ENGINE_WRITE = (function () {
  const NUMBER = /^(\d+(\.\d+)*[.)]|\d+(\.\d+)+)\s+/;
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi'];
  /* a part label in small letters, as the skill writes them: "ii. Check the bolts" → [, 'ii', 'Check the bolts'] */
  const PART = /^(i|ii|iii|iv|v|vi)\.(?:\s+(.*))?$/;
  const CHECK_VERB = /^(check|inspect)\b/i;
  const MAX_PARTS = 6, MAX_PLAIN = 3;
  const one = s => String(s).replace(/\s+/g, ' ').trim();

  /* parseLines(text, stepAbove) → { lines: [{ no, action, action_gu, kind }], refusals: [{ field: 'lines', message }] }. stepAbove = true
     when the section has a step before the box, so a first line "-" is a sub-step of it. A clubbed row is one line object: no = its first
     line, action = "i. …\nii. …", action_gu the same with a part's place kept when it has none. Any refusal: lines is empty (all or nothing). */
  function parseLines(text, stepAbove) {
    const lines = [], refusals = [];
    const no = m => refusals.push({ field: 'lines', message: m });
    let above = !!stepAbove;
    let club = null;   /* the clubbed row being read: { no, last, kind, en: [], gu: [] } */
    const endClub = function () {
      if (!club) { return; }
      const c = club;
      club = null;
      if (c.bad) { return; }
      if (c.en.length < 2) { no('Line ' + c.no + ' starts a clubbed row: write "ii." on the next line, or take the "i." away.'); return; }
      const checks = c.en.every(p => CHECK_VERB.test(p));
      if (c.en.length > (checks ? MAX_PARTS : MAX_PLAIN)) {
        no('Lines ' + c.no + ' to ' + c.last + ': a clubbed row takes 2 or 3 parts, up to 6 when every part starts with Check or Inspect.'); return;
      }
      const gu = c.gu.some(g => !!g) ? c.gu.map((g, i) => (g ? ROMAN[i] + '. ' + g : null)).filter(g => g !== null).join('\n') : null;
      lines.push({ no: c.no, action: c.en.map((p, i) => ROMAN[i] + '. ' + p).join('\n'), action_gu: gu, kind: c.kind });
    };
    String(text === null || text === undefined ? '' : text).split(/\r?\n/).forEach(function (raw, i) {
      const n = i + 1;
      const cells = raw.split('\t');
      let en = one(cells[0]);
      const gu = one(cells.slice(1).join(' '));
      if (!en && !gu) { return; }
      if (!en) { endClub(); no('Line ' + n + ' has a Gujarati line but no English line.'); return; }
      let kind = 'step';
      if (/^[-–]/.test(en)) {
        kind = 'sub';
        en = one(en.replace(/^[-–]+/, ''));
        if (!en) { endClub(); no('Line ' + n + ' has no words after "-".'); return; }
      } else { en = one(en.replace(NUMBER, '')) || en; }
      const part = PART.exec(en);
      if (part) {
        const label = part[1], words = one(part[2] || '');
        if (label === 'i') {
          endClub();
          /* a refused first line still opens its row (bad), so its "ii." lines are not refused a second time */
          const bad = kind === 'sub' && !above;
          if (bad) { no('Line ' + n + ' starts with "-" but no step is above it. Take the "-" away.'); }
          else if (!words) { no('Line ' + n + ' has no words after "i.".'); above = true; return; }
          club = { no: n, last: n, kind: kind, en: [words], gu: [gu || null], bad: bad };
          above = true;
          return;
        }
        if (!club) { no('Line ' + n + ' starts with "' + label + '." but the line above is not "i.". Start a clubbed row with "i.".'); return; }
        const want = ROMAN[club.en.length];
        if (label !== want) { const c = club; club = null; no('Line ' + n + ' starts with "' + label + '." but the line above is "' + ROMAN[c.en.length - 1] + '.". Write "' + want + '.".'); return; }
        if (!words) { club = null; no('Line ' + n + ' has no words after "' + label + '.".'); return; }
        club.en.push(words); club.gu.push(gu || null); club.last = n;
        return;
      }
      endClub();
      if (kind === 'sub' && !above) { no('Line ' + n + ' starts with "-" but no step is above it. Take the "-" away.'); above = true; return; }
      above = true;
      lines.push({ no: n, action: en, action_gu: gu || null, kind: kind });
    });
    endClub();
    if (!lines.length && !refusals.length) { no('Type a step first.'); }
    return { lines: refusals.length ? [] : lines, refusals: refusals };
  }

  /* enterKey(text) → { act: 'save' | 'line', text }: what Enter does in the box. After a part of a clubbed row ("i. …", "- i. …", "ii. …")
     the next line starts with the next label ('line'); Enter on a label with no words ends the row: that line goes and the box saves. After
     the sixth part, or on any other line: save. */
  function enterKey(text) {
    const t = String(text === null || text === undefined ? '' : text).replace(/\s+$/, function (sp) { return sp.indexOf('\n') >= 0 ? '' : sp; });
    const all = t.split(/\r?\n/);
    const last = all[all.length - 1].split('\t')[0].replace(/^\s*[-–]\s*/, '').replace(NUMBER, '').trim();
    const m = PART.exec(last);
    if (!m) { return { act: 'save', text: t.replace(/\s+$/, '') }; }
    if (!one(m[2] || '')) { return { act: 'save', text: all.slice(0, -1).join('\n').replace(/\s+$/, '') }; }
    const at = ROMAN.indexOf(m[1]);
    if (at + 1 >= MAX_PARTS) { return { act: 'save', text: t.replace(/\s+$/, '') }; }
    return { act: 'line', text: t.replace(/\s+$/, '') + '\n' + ROMAN[at + 1] + '. ' };
  }

  /* selNext(keys, current, dir) → the key of the row to select ('down' or 'up'), 'box' below the last row (the Write fast box), null when
     there is no row. keys = the rows of the step list in order (sub-steps are rows). */
  function selNext(keys, current, dir) {
    const k = Array.isArray(keys) ? keys : [];
    const at = k.indexOf(current);
    if (dir === 'down') {
      if (at < 0) { return k.length ? k[0] : 'box'; }
      return at + 1 < k.length ? k[at + 1] : 'box';
    }
    if (dir === 'up') {
      if (!k.length) { return null; }
      if (at < 0) { return k[k.length - 1]; }
      return k[Math.max(0, at - 1)];
    }
    throw new Error('engine.selNext: dir is "' + dir + '", not down or up');
  }

  return { parseLines, enterKey, selNext };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_WRITE;
