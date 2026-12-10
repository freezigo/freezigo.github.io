/* SOP Builder: the live edits on a released revision as HTML (build 77b, spec/example_live_77b.md parts 3, 6 and 7): the buttons and the
   note of the live editor (liveButtons), the editor of a section's details row (rowForm), Give the value live (giveForm), the live group
   of the Requests tab (liveGroup), the orange and grey marks (mark) and the old value a card row shows struck through (oldValue). HTML
   from data only; the words come from the engine (ENGINE_LIVE). Classic script (global RENDER_LIVE); loaded after ui/render_requests.js. */
const RENDER_LIVE = (function () {
  const esc = RENDER.esc;
  const cell = v => (v === null || v === undefined || v === '' ? '<span class="muted">(empty)</span>' : esc(v));
  const NOTE = 'Enter saves: the change is live on the floor at once; another of the four (Divyal, Samrat, Raj, Vishal) accepts it. Esc cancels.';
  const TAG_NOTE = 'Only the [VALUE NEEDED] tag changes here: type the value in its place.';
  const TAG_FIELDS = ['action', 'check', 'if_fail'];

  /* liveButtons(fields): Save and Cancel with the live note (a tag field: its own note first) */
  function liveButtons(fields) {
    const tag = (fields || []).some(f => TAG_FIELDS.indexOf(f) >= 0);
    return (tag ? '<div class="note live-note">' + esc(TAG_NOTE) + '</div>' : '') +
      '<div class="ff-buttons"><button id="btn-lv-save" type="button" class="primary">Save</button> <button id="btn-lv-cancel" type="button">Cancel</button>' +
      '<div class="note">' + esc(NOTE) + '</div><div class="refusal" data-for="form"></div></div>';
  }
  /* rowForm(fields, values, row): the live editor of a section's details row (Est min, Skilled, Helper) */
  function rowForm(fields, values, row) {
    const defs = TYPES.tables.sections.fields;
    let h = '<div class="field-editor rq-editor lv-editor" id="lv-editor" data-row="' + esc(row) + '"><form id="lv-form" onsubmit="return false">';
    for (const f of fields) {
      const d = defs.find(x => x.name === f);
      if (!d) { throw new Error('ui liveRowForm: the contract has no field sections.' + f); }
      const n = ENGINE_FORMS.formNote('sections', f), v = values[f];
      h += '<div class="ff">' + (fields.length > 1 ? '<label for="lv-' + f + '">' + esc(row) + '</label>' : '') +
        '<input id="lv-' + f + '" name="' + f + '" size="8" inputmode="decimal" value="' + esc(v === null || v === undefined ? '' : String(v)) + '" placeholder="' + esc('Example: ' + n.example) + '">' +
        '<div class="note">' + esc(n.note) + ' <span class="ex">Example: ' + esc(n.example) + '</span></div><div class="refusal" data-for="' + f + '"></div></div>';
    }
    return h + liveButtons(fields) + '</form></div>';
  }
  /* giveForm(vn, step, thumbs): Give the value live (spec part 4, guess 65): the step line and its Gujarati line, the OK photo, Value with
     its unit, Save, Next ▸, Cancel */
  function giveForm(vn, step, thumbs) {
    const unit = vn.unit && String(vn.unit).trim().toLowerCase() !== 'text' ? ' <span class="unit">' + esc(vn.unit) + '</span>' : '';
    const line = step ? '<div class="rq-step"><b>' + esc(step.step_no) + '</b> ' + RENDER.lines(step.action) + (step.action_gu ? '<div class="gu">' + RENDER.lines(step.action_gu) + '</div>' : '') + '</div>' : '';
    const n = ENGINE_FORMS.formNote('values_needed', 'value');
    const v = vn.value === null || vn.value === undefined ? '' : String(vn.value);
    return '<div class="give-form rq-give lv-give">' + line + (thumbs || '') +
      '<div class="f"><label for="g-value">Value</label><div class="v"><input id="g-value" size="40" value="' + esc(v) + '" placeholder="' + esc('Example: ' + n.example) + '">' + unit +
      '<div class="note">' + esc(vn.value_needed) + '</div><div class="refusal" data-for="value"></div></div></div>' +
      '<div class="ff-buttons"><button id="btn-lv-save" type="button" class="primary">Save</button> <button id="btn-give-next" type="button">Next ▸</button> ' +
      '<button id="btn-lv-cancel" type="button">Cancel</button><div class="note">Enter saves the value: it is live at once, signed by you today; another of the four accepts it later. Next ▸ opens the next open row. Esc cancels.</div>' +
      '<div class="refusal" data-for="form"></div></div></div>';
  }
  /* liveGroup(v): "Live, to accept (n)" above Waiting on the Requests tab (spec part 7): v = requestsView plus { ticked, can_accept } */
  function liveGroup(v) {
    let h = '<h3>Live, to accept (' + esc(v.live_count) + ')</h3>';
    if (!v.live.length) { return h + '<p class="muted">No live edit waiting.</p>'; }
    for (const s of v.live) {
      h += '<div class="card req-send lv-send" data-batch="' + esc(s.batch) + '"><div class="req-head"><b>Live edit ' + esc(s.batch) + '</b> · ' + esc(s.by) + ' · ' + esc(s.when) + '</div>';
      h += '<table class="grid req-grid">' + s.rows.map(function (r) {
        const on = v.ticked[r.req_id] === undefined ? true : !!v.ticked[r.req_id];
        return '<tr class="req-row' + (r.stale ? ' stale' : '') + '" data-req="' + esc(r.req_id) + '">' + ((v.can_accept || v.can_decide_live) && !s.own && !s.page ? '<td><input type="checkbox" class="req-tick lv-tick" data-req="' + esc(r.req_id) + '"' + (on ? ' checked' : '') + ' aria-label="Accept or decline this live edit"></td>' : '') +
          '<td><b>' + esc(r.place) + '</b>' + (r.words && r.place !== 'About' ? ' <span class="muted">' + esc(r.words) + '</span>' : '') + '</td><td>' + esc(r.label) + '</td>' +
          '<td class="fc-old"><s>' + cell(r.old) + '</s></td><td class="fc-new">' + cell(r.new) + '</td>' +
          '<td>' + (r.stale ? '<span class="tag stale-tag">changed since (now ' + (r.now_value === null ? '(empty)' : esc(r.now_value)) + '): decline the newer live edit first</span>' : '') + '</td></tr>';
      }).join('') + '</table>';
      /* build 82: a Waiting one, a step added or removed live: on the Live edits page; one's own: another of the four decides it */
      if (s.page) {
        h += '<p class="muted lv-page">' + (s.status === 'Waiting' ? 'Waits for Raj or Samrat. ' : '') + 'Accept or Decline it on the <a href="live/?tab=confirm">Live edits page</a>.</p>';
      } else if (s.own) {
        h += '<p class="muted lv-own">Your live edit: another of the four (Divyal, Samrat, Raj, Vishal) accepts or declines it.</p>';
      } else if (v.can_accept || v.can_decide_live) {
        h += '<div class="req-acts"><button class="btn-lv-accept primary" type="button" data-batch="' + esc(s.batch) + '">Accept</button> ' +
          '<button class="btn-lv-decline" type="button" data-batch="' + esc(s.batch) + '">Decline</button> <input class="req-why lv-why" data-batch="' + esc(s.batch) + '" size="44" placeholder="Why it is declined: one line; the old value comes back" aria-label="Why it is declined">' +
          '<div class="refusal" data-for="reason" data-batch="' + esc(s.batch) + '"></div></div>';
      }
      h += '</div>';
    }
    return h;
  }
  /* mark(lines, grey): the small orange → of a live edit waiting (grey after a Decline, for a day); its words under the pointer */
  function mark(lines, grey) {
    return '<span class="ask-mark live-mark' + (grey ? ' grey' : '') + '" title="' + esc(lines.join('\n')) + '" aria-label="' + esc(lines.join('; ')) + '">→</span>';
  }
  /* oldValue(text): the value before the live edit, grey and struck through, on the card row */
  function oldValue(text) { return '<s class="live-old" title="Before the live edit">' + cell(text) + '</s> '; }

  return { liveButtons, rowForm, giveForm, liveGroup, mark, oldValue, NOTE, TAG_NOTE };
})();
