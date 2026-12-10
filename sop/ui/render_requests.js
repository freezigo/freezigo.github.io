/* SOP Builder: the requests on a main SOP as HTML (build 77, spec/example_requests_77.md parts 3 to 6): the request editor of a section's
   or the About tab's row (askForm; a step card's row uses RENDER_EDIT.fieldForm with opts.ask), Give the value as a request (giveAskForm),
   the list Final change (finalPanel; build 78: a copy's, batchPanel), the Requests tab (tab) and the orange mark (mark). HTML from data only; the words come from the
   engine (ENGINE_REQUESTS). Classic script (global RENDER_REQUESTS); loaded after ui/render.js and ui/render_edit.js. */
const RENDER_REQUESTS = (function () {
  const esc = RENDER.esc;
  const cell = v => (v === null || v === undefined || v === '' ? '<span class="muted">(empty)</span>' : esc(v));
  const val = v => (v === null || v === undefined ? '' : (Array.isArray(v) ? v.join(' | ') : (v === true ? 'Y' : (v === false ? 'N' : String(v)))));
  const NOTE_ASK = 'Enter adds the change to Final change; nothing is sent yet. Esc cancels.';
  const LABEL = { needs_note: 'Needs', ends_with: 'Ends with', est_min: 'Est min', skilled: 'Skilled', helper: 'Helper', restart_step: 'Restart', max_wait: 'Max wait', manpower: 'Manpower' };
  const labelOf = (table, f) => (table === 'sections' ? LABEL[f] || f : ENGINE_LISTS.LABEL[f] || f);

  /* the box of one field: a list for a set or Y/N, a number box, a box of lines for a long text, else one line; the example in the empty box */
  function input(table, f, d, v, ex) {
    const id = 'rq-' + f, ph = ' placeholder="' + esc('Example: ' + ex) + '"';
    if (d.type === 'bool') {
      const y = v === true || v === 'Y';
      return '<select id="' + id + '" name="' + f + '"><option value="N"' + (y ? '' : ' selected') + '>N</option><option value="Y"' + (y ? ' selected' : '') + '>Y</option></select>';
    }
    if (d.type === 'set') {
      return '<select id="' + id + '" name="' + f + '">' + (SETS[d.set] || []).map(o => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    }
    if (d.type === 'int' || d.type === 'number') { return '<input id="' + id + '" name="' + f + '" size="8" inputmode="decimal" value="' + esc(val(v)) + '"' + ph + '>'; }
    if (val(v).length > 60 || val(v).indexOf('\n') >= 0) { return '<textarea id="' + id + '" name="' + f + '" rows="3"' + ph + '>' + esc(val(v)) + '</textarea>'; }
    return '<input id="' + id + '" name="' + f + '" size="60" value="' + esc(val(v)) + '"' + ph + '>';
  }
  /* askForm(table, fields, values, row): the editor of a section details row (table sections) or an About row (sops, sop_revisions) on a
     main SOP: values = the value asked and not sent, else the SOP's, by field; Request and Cancel */
  function askForm(table, fields, values, row) {
    const defs = TYPES.tables[table].fields;
    let h = '<div class="field-editor rq-editor" id="rq-editor" data-table="' + esc(table) + '" data-row="' + esc(row) + '"><form id="rq-form" onsubmit="return false">';
    for (const f of fields) {
      const d = defs.find(x => x.name === f);
      if (!d) { throw new Error('ui askForm: the contract has no field ' + table + '.' + f); }
      const n = ENGINE_FORMS.formNote(table, f);
      h += '<div class="ff">' + (fields.length > 1 ? '<label for="rq-' + f + '">' + esc(labelOf(table, f)) + '</label>' : '') + input(table, f, d, values[f], n.example) +
        '<div class="note">' + esc(n.note) + ' <span class="ex">Example: ' + esc(n.example) + '</span></div><div class="refusal" data-for="' + f + '"></div></div>';
    }
    h += '<div class="ff-buttons"><button id="btn-rq-ask" type="button" class="primary">Request</button> <button id="btn-rq-cancel" type="button">Cancel</button>' +
      '<div class="note">' + NOTE_ASK + '</div><div class="refusal" data-for="form"></div></div>';
    return h + '</form></div>';
  }

  /* giveAskForm(vn, step, asked): Give the value as a request (spec part 3.3): the step line and its Gujarati line (none for a row of no
     step), the step's OK photo (data: thumbs), Value with the unit after the box, Request, Next ▸, Cancel */
  function giveAskForm(vn, step, asked, thumbs) {
    const unit = vn.unit && String(vn.unit).trim().toLowerCase() !== 'text' ? ' <span class="unit">' + esc(vn.unit) + '</span>' : '';
    const line = step ? '<div class="rq-step"><b>' + esc(step.step_no) + '</b> ' + RENDER.lines(step.action) + (step.action_gu ? '<div class="gu">' + RENDER.lines(step.action_gu) + '</div>' : '') + '</div>' : '';
    const n = ENGINE_FORMS.formNote('values_needed', 'value');
    return '<div class="give-form rq-give">' + line + (thumbs || '') +
      '<div class="f"><label for="g-value">Value</label><div class="v"><input id="g-value" size="40" value="' + esc(val(asked)) + '" placeholder="' + esc('Example: ' + n.example) + '">' + unit +
      '<div class="note">' + esc(vn.value_needed) + '</div><div class="refusal" data-for="value"></div></div></div>' +
      '<div class="ff-buttons"><button id="btn-give-ask" type="button" class="primary">Request</button> <button id="btn-give-next" type="button">Next ▸</button> ' +
      '<button id="btn-give-cancel" type="button">Cancel</button><div class="note">Enter adds the value to Final change and opens the next open row; nothing is sent yet. Esc cancels.</div>' +
      '<div class="refusal" data-for="form"></div></div></div>';
  }

  /* finalPanel(list, o): the list Final change under the SOP line (spec part 5.1). list = ENGINE_REQUESTS.finalList; o = { sop_id, rev,
     ticked: { i: bool }, why (asked: the Revision is not in draft mode), whyText, sign (the sign line) } */
  function finalPanel(list, o) {
    let h = '<div class="card final-change" id="final-change"><h3>Final change: ' + esc(o.sop_id) + ' ' + esc(o.rev) + '</h3>';
    if (!list.rows.length) { return h + '<p class="muted">Nothing asked.</p><p><button id="btn-fc-cancel" type="button">Close</button></p></div>'; }
    h += '<table class="grid fc-grid"><tr><th></th><th>Where</th><th>Field</th><th>Previous</th><th>New</th><th></th></tr>';
    let group = null;
    list.rows.forEach(function (r, i) {
      if (r.group !== group) { group = r.group; h += '<tr class="fc-group"><td colspan="6">' + esc(group) + '</td></tr>'; }
      const off = r.same || r.gone;
      const on = !off && (o.ticked[i] === undefined ? true : !!o.ticked[i]);
      const why = r.gone ? 'not in ' + esc(o.rev) + ' now' : (r.same ? 'same as the SOP now' : '');
      h += '<tr class="fc-row' + (off ? ' off' : '') + '" data-i="' + i + '"><td><input type="checkbox" class="fc-tick" data-i="' + i + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + ' aria-label="Send this change"></td>' +
        '<td><b>' + esc(r.place) + '</b>' + (r.words && r.place !== 'About' ? ' <span class="muted">' + esc(r.words) + '</span>' : '') + '</td><td>' + esc(r.label) + '</td>' +
        '<td class="fc-old"><s>' + cell(r.old) + '</s></td><td class="fc-new">' + cell(r.new) + (why ? ' <span class="tag">' + why + '</span>' : '') + '</td>' +
        '<td><button class="fc-del" type="button" data-i="' + i + '" title="Take this change out of the list">✕</button></td></tr>';
    });
    h += '</table>';
    if (o.why) {
      h += '<div class="f"><label for="fc-why">Why</label><div class="v"><input id="fc-why" size="60" value="' + esc(o.whyText || '') + '" placeholder="Example: Datum from Divyal\'s check">' +
        '<div class="note">One line for the Send: the reason of every change it makes.</div><div class="refusal" data-for="reason"></div></div></div>';
    }
    h += '<p class="fc-sign muted" id="fc-sign">' + esc(o.sign) + '</p>' +
      '<div class="fc-buttons"><button id="btn-fc-cancel" type="button">Cancel</button> <button id="btn-fc-send" type="button" class="send-round" title="Send the ticked changes">Send</button>' +
      '<div class="refusal" data-for="form"></div></div></div>';
    return h;
  }

  /* build 78 (spec/example_batch_78.md part 2.3): the bracket of a group's rows, "┌ │ └" before the place */
  const brace = (k, n) => (n > 1 ? '<span class="fc-brace" aria-hidden="true">' + (k === 0 ? '┌' : (k === n - 1 ? '└' : '│')) + '</span> ' : '');
  /* the old value of a step or section added (none) shows nothing; a Field row's empty value shows (empty) */
  const oldCell = r => (r.kind && r.kind !== 'Field' && (r.old === null || r.old === undefined) ? '' : '<s>' + cell(r.old) + '</s>');
  /* a step clubbed into another has no new words of its own: nothing, not (empty) */
  const newCell = r => (r.kind && r.kind !== 'Field' && (r.new === null || r.new === undefined) ? '' : cell(r.new));
  /* batchPanel(b, o): your copy's Final change (build 78, spec/example_batch_78.md part 2). b = ENGINE_REQUESTS_MAIN.copyFinal; o = { ticked:
     { gid: bool }, why (asked: the main SOP's revision is not in draft mode), whyText, sign } */
  function batchPanel(b, o) {
    let h = '<div class="card final-change batch-change" id="final-change"><h3>Final change: ' + esc(b.copy_id) + ' → ' + esc(b.main_id) + ' ' + esc(b.rev || '') + '</h3>';
    if (!b.open.ok) { h += '<p class="refusal fc-lock" id="fc-lock">' + esc(b.open.line) + '</p>'; }
    else if (b.open.line) { h += '<p class="muted fc-floor" id="fc-floor">' + esc(b.open.line) + '</p>'; }   /* build 78b2: a main SOP on the floor */
    const later = (b.later.length ? '<p class="muted fc-later" id="fc-later">Not sent by a batch yet: ' + esc(b.later.join(' · ')) + ' · later build</p>' : '') +
      /* build 78b: what only the main SOP changed since the copy was saved is not the copy's to send */
      (b.main_only ? '<p class="muted fc-main-only" id="fc-main-only">Changed only in ' + esc(b.main_id) + ' since this copy was saved: ' + esc(b.main_only) +
        (b.main_only === 1 ? ' change' : ' changes') + ', not sent. Use or Decline them on the About tab.</p>' : '');
    if (!b.rows.length) { return h + '<p class="muted">Nothing differs from ' + esc(b.main_id) + ' ' + esc(b.rev || '') + '.</p>' + later + '<p><button id="btn-fc-cancel" type="button">Close</button></p></div>'; }
    h += '<table class="grid fc-grid"><tr><th></th><th>Where</th><th>Change</th><th>Previous</th><th>New</th><th></th></tr>';
    for (const g of b.groups) {
      const rows = b.rows.filter(r => r.gid === g.gid);
      const can = b.open.ok && (g.state === 'send' || g.state === 'declined' || g.state === 'both');
      /* build 78b: a change both made starts unticked */
      const on = can && (o.ticked[g.gid] === undefined ? g.state !== 'both' : !!o.ticked[g.gid]);
      rows.forEach(function (r, k) {
        let tag = '';
        if (r.state === 'waiting') { tag = '<span class="tag fc-waiting">waiting, request ' + esc(r.req) + '</span>'; }
        if (r.state === 'declined') { tag = '<span class="tag fc-declined">declined by ' + esc(r.declined.by) + ' · ' + esc(r.declined.when) + (r.declined.reason ? ' · ' + esc(r.declined.reason) : '') + '</span>'; }
        if (r.state === 'blocked') { tag = '<span class="refusal fc-blocked">' + esc(r.why) + '</span>'; }
        if (r.state === 'both') { tag = '<span class="refusal fc-both">changed in ' + esc(b.main_id) + ' too' + (r.kind === 'Field' ? ' · when the copy was saved: ' + cell(r.base) : '') + '</span>'; }
        h += '<tr class="fc-row st-' + esc(g.state) + (can ? '' : ' off') + (k > 0 ? ' fc-in-group' : '') + '" data-gid="' + esc(g.gid) + '">' +
          '<td>' + (k === 0 ? '<input type="checkbox" class="fc-tick fc-gtick" data-gid="' + esc(g.gid) + '"' + (on ? ' checked' : '') + (can ? '' : ' disabled') +
            ' aria-label="' + (rows.length > 1 ? 'Send this group of ' + rows.length + ' changes' : 'Send this change') + '">' : '') + '</td>' +
          '<td>' + brace(k, rows.length) + '<b>' + esc(r.place) + '</b></td><td>' + esc(r.label) + '</td>' +
          '<td class="fc-old">' + oldCell(r) + '</td><td class="fc-new">' + newCell(r) + '</td><td>' + tag + '</td></tr>';
      });
    }
    h += '</table>' + later;
    if (!b.open.ok) { return h + '<div class="fc-buttons"><button id="btn-fc-cancel" type="button">Close</button></div></div>'; }
    if (o.why) {
      h += '<div class="f"><label for="fc-why">Why</label><div class="v"><input id="fc-why" size="60" value="' + esc(o.whyText || '') + '" placeholder="Example: Club trial of 9 Dec">' +
        '<div class="note">One line for the Send: the reason of every change it makes.</div><div class="refusal" data-for="reason"></div></div></div>';
    }
    h += '<p class="fc-sign muted" id="fc-sign">' + esc(o.sign) + '</p>' +
      '<div class="fc-buttons"><button id="btn-fc-cancel" type="button">Cancel</button> <button id="btn-fc-send" type="button" class="send-round" title="Send the ticked changes">Send</button>' +
      '<div class="refusal" data-for="form"></div></div></div>';
    return h;
  }

  /* tab(v): the Requests tab (spec part 6). v = ENGINE_REQUESTS.requestsView plus { sop_id, rev, ticked: { req_id: bool }, accOpen }; build 78
     (spec/example_batch_78.md part 3): the rows of a group sit together with one tick (data-reqs: the group's requests) */
  function tab(v) {
    let h = '<div class="req-tab"><h2>Requests: ' + esc(v.sop_id) + ' ' + esc(v.rev || '') + (v.can_accept && (v.waiting_count || v.live_count) ? ' <button id="btn-req-accept-all" type="button" class="primary">Accept all</button>' : '') + '</h2>';
    h += '<div class="refusal" id="req-refusal" data-for="form"></div>';
    /* build 78b2 (spec/example_rev_78b2.md part 3): on a main SOP on the floor, Accept makes the next revision */
    if (v.floor_line && v.can_accept) { h += '<p class="muted req-floor" id="req-floor">' + esc(v.floor_line) + '</p>'; }
    /* build 77b (spec/example_live_77b.md part 7): the live edits to accept, above Waiting, on a revision on the floor */
    if (v.live && (v.live.length || v.live_ok)) { h += RENDER_LIVE.liveGroup(v); }
    h += '<h3>Waiting (' + esc(v.waiting_count) + ')</h3>';
    if (!v.waiting.length) { h += '<p class="muted">No request waiting.</p>'; }
    for (const s of v.waiting) {
      h += '<div class="card req-send" data-batch="' + esc(s.batch) + '"><div class="req-head"><b>Request ' + esc(s.batch) + '</b> · ' + esc(s.by) + ' · ' + esc(s.when) + (s.why ? ' · ' + esc(s.why) : '') + '</div>';
      const byId = {};
      for (const r of s.rows) { byId[r.req_id] = r; }
      const groups = Array.isArray(s.groups) && s.groups.length ? s.groups : s.rows.map(r => [r.req_id]);
      h += '<table class="grid req-grid">' + groups.map(function (ids) {
        const rows = ids.map(id => byId[id]).filter(Boolean);
        const on = !rows.some(r => r.stale) && (v.ticked[ids[0]] === undefined ? true : !!v.ticked[ids[0]]);
        return rows.map(function (r, k) {
          const tick = k === 0 ? '<input type="checkbox" class="req-tick" data-req="' + esc(r.req_id) + '" data-reqs="' + esc(ids.join(',')) + '"' + (on ? ' checked' : '') +
            ' aria-label="' + (rows.length > 1 ? 'Accept or decline this group of ' + rows.length + ' requests' : 'Accept or decline this request') + '">' : '';
          const stale = !r.stale ? '' : (r.kind && r.kind !== 'Field' ? '<span class="tag stale-tag">changed since it was asked: decline it or ask again</span>'
            : '<span class="tag stale-tag">changed since it was asked (now ' + (r.now_value === null ? '(empty)' : esc(r.now_value)) + '): decline it or ask again</span>');
          return '<tr class="req-row' + (r.stale ? ' stale' : '') + (k > 0 ? ' fc-in-group' : '') + '" data-req="' + esc(r.req_id) + '">' + (v.can_accept ? '<td>' + tick + '</td>' : '') +
            /* the step's words once for the rows of a group on the same step */
            '<td>' + brace(k, rows.length) + '<b>' + esc(r.place) + '</b>' + (r.words && r.place !== 'About' && !(k > 0 && rows[k - 1].place === r.place) ? ' <span class="muted">' + esc(r.words) + '</span>' : '') + '</td><td>' + esc(r.label) + '</td>' +
            '<td class="fc-old">' + oldCell(r) + '</td><td class="fc-new">' + newCell(r) + '</td><td>' + stale + '</td></tr>';
        }).join('');
      }).join('') + '</table>';
      if (v.can_accept) {
        h += '<div class="req-acts"><button class="btn-req-accept primary" type="button" data-batch="' + esc(s.batch) + '">Accept</button> ' +
          '<button class="btn-req-decline" type="button" data-batch="' + esc(s.batch) + '">Decline</button> <input class="req-why" data-batch="' + esc(s.batch) + '" size="44" placeholder="Why it is declined: one line" aria-label="Why it is declined">' +
          '<div class="refusal" data-for="reason" data-batch="' + esc(s.batch) + '"></div></div>';
      }
      h += '</div>';
    }
    if (v.declined.length) {
      h += '<h3>Declined (' + esc(v.declined.length) + ')</h3><table class="grid req-grid">' + v.declined.map(r => '<tr class="req-declined"><td><b>' + esc(r.place) + '</b></td><td>' + esc(r.label) + '</td>' +
        '<td class="fc-old">' + cell(r.old) + '</td><td>→ ' + cell(r.new) + '</td><td class="muted">declined by ' + esc(r.by) + ' · ' + esc(r.when) + ' · ' + esc(r.reason || '') + '</td></tr>').join('') + '</table>';
    }
    if (v.accepted.length) {
      h += '<p><button class="plus" id="btn-req-accepted" aria-expanded="' + (v.accOpen ? 'true' : 'false') + '">' + (v.accOpen ? '− ' : '+ ') + esc(v.accepted.length) + ' accepted' + (v.accOpen ? '' : ' ▸') + '</button></p>' +
        '<table class="grid req-grid" id="req-accepted"' + (v.accOpen ? '' : ' hidden') + '>' + v.accepted.map(r => '<tr class="req-accepted"><td><b>' + esc(r.place) + '</b></td><td>' + esc(r.label) + '</td>' +
          '<td class="fc-old">' + cell(r.old) + '</td><td>→ ' + cell(r.new) + '</td><td class="muted">accepted by ' + esc(r.by) + ' · ' + esc(r.when) + '</td></tr>').join('') + '</table>';
    }
    return h + '</div>';
  }

  /* mark(lines): the small orange → after a row that has a change asked or waiting; its words under the pointer */
  function mark(lines) {
    return '<span class="ask-mark" title="' + esc(lines.join('\n')) + '" aria-label="' + esc(lines.join('; ')) + '">→</span>';
  }

  return { askForm, giveAskForm, finalPanel, batchPanel, tab, mark };
})();
