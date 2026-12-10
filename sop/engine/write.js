/* SOP Builder logic piece for Write fast (build 78d, spec/example_write_78d.md; claude/ui_builder_changes.md C1 and C2): parseLines reads
   the lines typed or pasted into the box at the end of a section on Steps. One line = one step's Action; a line that starts with "-" is a
   sub-step of the step above; a Tab splits the English line and its Gujarati line; a step number typed in front ("3.1", "2.", "3)") is
   left out; empty lines are skipped. A line that starts with "i." (a clubbed row) is refused until 78d2. Nothing is saved here: the main
   engine (ENGINE.writeSteps) adds each line as Add step does. Pure. Classic script (global ENGINE_WRITE); module in Node.
   Answer key: tests/golden62.js. */
const ENGINE_WRITE = (function () {
  const NUMBER = /^(\d+(\.\d+)*[.)]|\d+(\.\d+)+)\s+/;
  const CLUB = /^(i|ii|iii|iv|v|vi)\.\s/i;
  const one = s => String(s).replace(/\s+/g, ' ').trim();

  /* parseLines(text, stepAbove) → { lines: [{ no, action, action_gu, kind }], refusals: [{ field: 'lines', message }] }. stepAbove = true
     when the section has a step before the box, so a first line "-" is a sub-step of it. Any refusal: lines is empty (all or nothing). */
  function parseLines(text, stepAbove) {
    const lines = [], refusals = [];
    const no = m => refusals.push({ field: 'lines', message: m });
    let above = !!stepAbove;
    String(text === null || text === undefined ? '' : text).split(/\r?\n/).forEach(function (raw, i) {
      const n = i + 1;
      const cells = raw.split('\t');
      let en = one(cells[0]);
      const gu = one(cells.slice(1).join(' '));
      if (!en && !gu) { return; }
      if (!en) { no('Line ' + n + ' has a Gujarati line but no English line.'); return; }
      if (CLUB.test(en + ' ')) { no('Line ' + n + ' starts with "' + en.split(/\s/)[0] + '": clubbed rows are not typed here yet. Add it as a step, then Club.'); return; }
      let kind = 'step';
      if (/^[-–]/.test(en)) {
        kind = 'sub';
        en = one(en.replace(/^[-–]+/, ''));
        if (!en) { no('Line ' + n + ' has no words after "-".'); return; }
        if (!above) { no('Line ' + n + ' starts with "-" but no step is above it. Take the "-" away.'); above = true; return; }
      } else { en = one(en.replace(NUMBER, '')) || en; }
      above = true;
      lines.push({ no: n, action: en, action_gu: gu || null, kind: kind });
    });
    if (!lines.length && !refusals.length) { no('Type a step first.'); }
    return { lines: refusals.length ? [] : lines, refusals: refusals };
  }

  return { parseLines };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_WRITE;
