/* SOP App floor contract 1.5 (build 79, S3; spec/example_floor_79.md part 5): the floor tables (machine version of schema/contract.md
   part 5), as the database step 20261210100000_sop_floor_79 makes them (public.sop_<table>; tools/floor_sql.js). 1.5 against 1.4: people
   are private.floor_people.id (uuid; the ERP's floor people, handover\FLOOR_PEOPLE.md) wherever 1.4 had a username, and the 1.4 table
   people is not made; work_orders take test and plan (the revision's rows locked at release); section_runs.status takes On hold;
   step_records take limit_min and limit_max (the limits the phone judged against) and photo_file holds the photo door's path; the new
   table floor_calls (the bell). Approved in Vishal's standing order of 7 Dec 2026 (spec.md decision log, 9 Dec, build 79).
   1.6 (build 79b, S4; spec/example_floor_79b.md; the standing order of 7 Dec 2026): fields marked since '1.6' are added at the end of
   their table by the step 20261210110000_sop_floor_79b: step_records answer (the YES or NO of a step others skip on: TANK-01 4.2) and
   sign_result (the hold's result signed by a Supervisor or QC person; defect_code holds the code of a NOT OK sign), the result SKIPPED;
   section_runs round_keys (the steps done again in this attempt), stop_why, released_at, released_by, last_repeat; floor_calls why,
   run_id, answered_by; pauses is made (sop_pauses) with status_before.
   1.7 (build 80, S5; spec/example_pm_80.md; the standing order of 7 Dec 2026, Vishal's Change of row 211): work_orders closed_why,
   closed_by, closed_at (a work order Cancelled before it started or Stopped after, with the reason), added at the end by the step
   20261210160000_sop_pm_80; section_runs.stop_why takes work_order (the run stopped with its work order).
   1.10 (build 84c; FROM_UI_CHAT_12DEC.md section 5, Vishal 12 Dec 2026 20:04 IST): step_records called, called_by, called_at and calls (one
   named signer per hold: the lead picks one person of the role; 🔁 call another keeps the first call), added at the end by the step
   20261213090000_sop_floor_84c.
   1.9 (build 84; FROM_UI_CHAT_11DEC.md part 6, Vishal 11 Dec 2026 15:55 IST): the tables floor_help and floor_help_log (🙋), step_records taps,
   section_runs no_helper_by, the pause reason Safety.
   1.8 (build 83; FROM_UI_CHAT_11DEC.md part 5, Vishal 11 Dec 2026 12:38 to 12:45 IST): step_records asked_at and asked_by (🙋 the lead asks
   a Supervisor or QC person to let a NOT OK go ahead; the sign keeps the code: sign_result OK = passed by the supervisor), added at the end
   by the step 20261211130000_sop_floor_83.
   Every floor row carries recorded_at (device clock when made) and
   synced_at (server clock when stored; null while offline).
   Classic script in the browser (global TYPES_FLOOR); module in Node. */
const TYPES_FLOOR = (function () {
  function f(name, type, req, note, example, extra) {
    const d = { name: name, type: type, req: req, note: note, example: example };
    if (extra) { for (const k in extra) { d[k] = extra[k]; } }
    return d;
  }
  const STAMP = [
    f('recorded_at', 'datetime', true, 'Device clock when the row was made.', '2026-11-20T08:20:00+05:30'),
    f('synced_at', 'datetime', false, 'Server clock when stored. Empty while offline.', '2026-11-20T08:21:05+05:30')
  ];
  const tables = {};

  /* 1.4's table people is not made (1.5): the floor people are the ERP's private.floor_people (id uuid, name, floor_role, PIN) */
  const PERSON = 'private.floor_people.id (uuid).';

  tables.work_orders = { key: ['wo_id'], fields: [
    f('wo_id', 'text', true, 'WO-nnnn; WO-Tnnnn for a test work order.', 'WO-0001', { pattern: '^WO-T?[0-9]{4,}$' }),
    f('sop_id', 'text', true, 'SOP ID.', 'BMC-L1-TANK-01'),
    f('rev', 'text', true, 'Revision locked at release.', 'Rev 02'),
    f('serial', 'text', false, 'Serial given at the incoming check. Empty before.', 'B1K001SST1026'),
    f('product', 'text', true, 'Product.', 'BMC 1000 L'),
    f('status', 'set', true, 'Released, In progress, Stopped, Done, Cancelled.', 'Released', { set: 'wo_status' }),
    f('parent_order', 'text', false, 'Order that splits into serials.', 'PO-2026-011'),
    f('erp_order_id', 'text', false, 'ERPNext order ID. Empty in v1.', ''),
    f('released_by', 'text', true, 'Production Manager username.', 'samrat'),
    f('released_at', 'datetime', true, 'When released.', '2026-11-20T08:00:00+05:30'),
    f('started_at', 'datetime', false, 'First section start.', '2026-11-20T08:30:00+05:30'),
    f('finished_at', 'datetime', false, 'Last section finish.', ''),
    f('current_section', 'int', false, 'Section the serial is in.', '9'),
    f('consumed_serials', 'list_text', false, 'Serials or lots picked for this unit.', '["Lot LC2-0007"]'),
    f('note', 'text', false, 'Note.', ''),
    f('test', 'bool', true, 'true for a test work order (data step fl2): never a real unit.', 'false'),
    f('plan', 'json', true, 'The revision\'s sections, steps, safety items, tools and defect codes, locked at release.', '{"sections": [], "steps": []}')
  ].concat(STAMP).concat([
    f('closed_why', 'text', false, 'Why the Production Manager Cancelled or Stopped it.', 'Tank damaged in handling', { since: '1.7' }),
    f('closed_by', 'text', false, 'Who Cancelled or Stopped it (the SOP person\'s name).', 'Samrat', { since: '1.7' }),
    f('closed_at', 'datetime', false, 'When it was Cancelled or Stopped.', '', { since: '1.7' })
  ]) };

  tables.section_runs = { key: ['run_id'], fields: [
    f('run_id', 'text', true, 'Device id + running number.', 'P01-000123'),
    f('wo_id', 'text', true, 'Work order.', 'WO-0001'),
    f('section', 'int', true, 'Section number.', '9'),
    f('attempt', 'int', true, '1 the first time; 2 after a restart or a repeat test.', '1'),
    f('lead', 'uuid', true, 'Lead: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1'),
    f('status', 'set', true, 'Running, Paused, Finished, Stopped, On hold.', 'Running', { set: 'run_status' }),
    f('started_at', 'datetime', true, 'Start tap.', '2026-11-20T14:00:00+05:30'),
    f('finished_at', 'datetime', false, 'Finish tap.', ''),
    f('restart_step', 'text', false, 'Step the run started from after a stop.', '9.1'),
    f('setup_from_wo', 'text', false, 'Work order whose machine set-up was used when section 4 is skipped.', 'WO-0001')
  ].concat(STAMP, [
    f('round_keys', 'list_text', false, 'Keys done again in this attempt (after a failed test). Empty on attempt 1.', '["TANK01-2200", "TANK01-2420"]', { since: '1.6' }),
    f('stop_why', 'text', false, 'Why the run Stopped: repair_limit, work_order (the Production Manager stopped the work order, 1.7), or safety (🛡️, 1.9).', 'repair_limit', { since: '1.6' }),
    f('released_at', 'datetime', false, 'When the supervisor answered the repair-limit call: the section may start again.', '', { since: '1.6' }),
    f('released_by', 'uuid', false, 'Who answered it: ' + PERSON, '', { since: '1.6' }),
    f('last_repeat', 'text', false, 'Id of the last repeat row taken (a row sent twice is taken once).', 'P01-000140', { since: '1.6' }),
    f('no_helper_by', 'uuid', false, 'The Supervisor or QC person who let the section start with fewer helpers than it needs: ' + PERSON, '', { since: '1.9' })
  ]) };

  tables.run_people = { key: ['run_id', 'person_id', 'joined_at'], fields: [
    f('run_id', 'text', true, 'Section run.', 'P01-000123'),
    f('person_id', 'uuid', true, 'Helper or lead: ' + PERSON, '06bc8d5d-0c5f-43f6-a7af-4377b8e36954'),
    f('joined_at', 'datetime', true, 'Join time. Default = section start.', '2026-11-20T14:00:00+05:30'),
    f('left_at', 'datetime', false, 'Leave time. Default = section finish.', '')
  ].concat(STAMP) };

  tables.pauses = { key: ['pause_id'], fields: [
    f('pause_id', 'text', true, 'Device id + running number.', 'P01-000124'),
    f('run_id', 'text', true, 'Section run.', 'P01-000123'),
    f('reason', 'set', true, 'No material, Waiting for QC, Machine down, Called away; Safety (1.9: 🛡️ stopped the section).', 'Waiting for QC', { set: 'pause_reason' }),
    f('paused_at', 'datetime', true, 'Pause tap.', '2026-11-20T14:20:00+05:30'),
    f('resumed_at', 'datetime', false, 'Resume tap.', ''),
    f('by', 'uuid', true, 'Who paused: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1')
  ].concat(STAMP, [
    f('status_before', 'set', true, 'Running or On hold: the status Resume gives back.', 'On hold', { since: '1.6' })
  ]) };

  tables.step_records = { key: ['rec_id'], fields: [
    f('rec_id', 'text', true, 'Device id + running number.', 'P01-000125'),
    f('wo_id', 'text', true, 'Work order.', 'WO-0001'),
    f('run_id', 'text', true, 'Section run.', 'P01-000123'),
    f('key', 'text', true, 'Step key.', 'TANK01-2420'),
    f('section', 'int', true, 'Section number.', '9'),
    f('reading', 'number', false, 'Number read. Empty on an Action step.', '1288'),
    f('result', 'set', false, 'Worked out from the reading and the limits when the row was made.', 'OK', { set: 'result' }),
    f('done', 'bool', false, 'true when ticked. Empty on a Reading step.', 'true'),
    f('defect_code', 'text', false, 'Defect code when NOT OK.', 'LEAK-DYE'),
    f('operator', 'uuid', true, 'Lead: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1'),
    f('operator_at', 'datetime', true, 'Tick time; on a hold, when the hold started.', '2026-11-20T14:35:00+05:30'),
    f('supervisor', 'uuid', false, 'Supervisor or QC on a hold: ' + PERSON, ''),
    f('supervisor_at', 'datetime', false, 'When the hold result was signed.', ''),
    f('attempt', 'int', true, '1, then 2 for a repeat after a repair.', '1'),
    f('remark', 'text', false, 'Remark.', 'Pink spot on W3, back left.'),
    f('photo_file', 'text', false, 'Path of the photo in sop-files, from the photo door floor-photo.', 'floor/2026-12-09/464f3f4d-f9a8-4074-8579-4cf861c714a7.jpg'),
    f('limit_min', 'number', false, 'Min the phone judged the reading against.', '13.5'),
    f('limit_max', 'number', false, 'Max the phone judged the reading against.', '16.5')
  ].concat(STAMP, [
    f('answer', 'text', false, 'YES or NO on a step other steps skip on (TANK-01 4.2: machine set this shift).', 'YES', { since: '1.6' }),
    f('sign_result', 'text', false, 'OK or NOT OK, signed on a hold by a Supervisor or QC person.', 'OK', { since: '1.6' }),
    f('undone_at', 'datetime', false, 'When the lead unticked it (within one minute of the tick); the record stays and floor_edits keeps the edit.', '', { since: '1.6' }),
    f('asked_at', 'datetime', false, 'When the lead asked a Supervisor or QC person to let this NOT OK go ahead (🙋).', '', { since: '1.8' }),
    f('asked_by', 'uuid', false, 'Who asked: ' + PERSON, '', { since: '1.8' }),
    f('taps', 'json', false, 'A step with Repeat count over 1: the time of each ✓ (one record for the set).', '["2026-12-12T10:00:05+05:30", "2026-12-12T10:01:40+05:30"]', { since: '1.9' }),
    f('called', 'uuid', false, 'The ONE person the lead called to sign this hold or asked NOT OK (🙋); only that person gets the card. ' + PERSON, '', { since: '1.10' }),
    f('called_by', 'uuid', false, 'Who made the call (the lead): ' + PERSON, '', { since: '1.10' }),
    f('called_at', 'datetime', false, 'When the call was made.', '', { since: '1.10' }),
    f('calls', 'json', false, 'The earlier calls of this record (🔁 call another), oldest first, each with person, by, at, ended "changed, did not come" and ended_at; never deleted.', '[{"person": "…", "ended": "changed, did not come"}]', { since: '1.10' })
  ]) };

  /* 1.9 (build 84; FROM_UI_CHAT_11DEC.md part 6.3, Vishal 11 Dec 2026 15:55 IST): 🙋 a help request and every change of it */
  tables.floor_help = { key: ['help_id'], fields: [
    f('help_id', 'text', true, 'Device id + running number.', 'PJE0M-000201', { since: '1.9' }),
    f('person_id', 'uuid', true, 'Who asked: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1', { since: '1.9' }),
    f('wo_id', 'text', false, 'Work order.', 'WO-0001', { since: '1.9' }),
    f('section', 'int', false, 'Section.', '5', { since: '1.9' }),
    f('run_id', 'text', false, 'Section run.', 'PJE0M-000123', { since: '1.9' }),
    f('key', 'text', false, 'Step key, when asked on a step.', 'TANK01-1220', { since: '1.9' }),
    f('reason', 'text', true, 'unclear, tool, material, machine, safety or other.', 'unclear', { since: '1.9' }),
    f('auto', 'text', false, 'store or supervisor: made by a ✗ whose If fail says "tell the store" or "tell the supervisor".', '', { since: '1.9' }),
    f('defect_code', 'text', false, 'The code of that ✗.', '', { since: '1.9' }),
    f('to_role', 'text', true, 'Supervisor, Store, Maintenance or All (safety).', 'Supervisor', { since: '1.9' }),
    f('photo_file', 'text', false, 'Path of a photo from the photo door.', '', { since: '1.9' }),
    f('at', 'datetime', true, 'The tap.', '2026-12-12T10:05:00+05:30', { since: '1.9' })
  ].concat(STAMP.map(x => Object.assign({}, x, { since: '1.9' })), [
    f('seen_at', 'datetime', false, 'When a person who answers it opened it.', '', { since: '1.9' }),
    f('seen_by', 'uuid', false, 'Who: ' + PERSON, '', { since: '1.9' }),
    f('done_at', 'datetime', false, 'When it was marked done.', '', { since: '1.9' }),
    f('done_by', 'uuid', false, 'Who: ' + PERSON, '', { since: '1.9' }),
    f('solved', 'bool', false, 'The worker\'s answer to "solved?": true; ✗ reopens it.', '', { since: '1.9' }),
    f('solved_at', 'datetime', false, 'When.', '', { since: '1.9' }),
    f('passed_to', 'uuid', false, 'Passed to: ' + PERSON, '', { since: '1.9' }),
    f('passed_at', 'datetime', false, 'When.', '', { since: '1.9' })
  ]) };
  tables.floor_help_log = { key: ['log_id'], fields: [
    f('log_id', 'text', true, 'Device id + running number of the row that made the change.', 'PJE0M-000205', { since: '1.9' }),
    f('help_id', 'text', true, 'The request.', 'PJE0M-000201', { since: '1.9' }),
    f('field', 'text', true, 'seen, done, solved or passed_to.', 'done', { since: '1.9' }),
    f('old_value', 'text', false, 'Before.', '', { since: '1.9' }),
    f('new_value', 'text', false, 'After.', '2026-12-12T10:09:00+05:30', { since: '1.9' }),
    f('by', 'uuid', true, 'Who: ' + PERSON, '', { since: '1.9' }),
    f('at', 'datetime', true, 'The tap.', '2026-12-12T10:09:00+05:30', { since: '1.9' })
  ].concat(STAMP.map(x => Object.assign({}, x, { since: '1.9' }))) };

  /* 1.6: an edit of a floor record (spec FLOOR RULES: edits keep old value, new value, who, when); the untick of 79b is the first */
  tables.floor_edits = { key: ['edit_id'], fields: [
    f('edit_id', 'text', true, 'Device id + running number.', 'P01-000131', { since: '1.6' }),
    f('wo_id', 'text', true, 'Work order.', 'WO-0001', { since: '1.6' }),
    f('rec_id', 'text', true, 'The step record edited.', 'P01-000125', { since: '1.6' }),
    f('field', 'text', true, 'The field changed.', 'result', { since: '1.6' }),
    f('old_value', 'text', false, 'Before.', 'OK', { since: '1.6' }),
    f('new_value', 'text', false, 'After.', 'UNDONE', { since: '1.6' }),
    f('by', 'uuid', true, 'Who: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1', { since: '1.6' }),
    f('at', 'datetime', true, 'The tap.', '2026-12-10T10:00:40+05:30', { since: '1.6' })
  ].concat(STAMP.map(x => Object.assign({}, x, { since: '1.6' }))) };

  tables.floor_calls = { key: ['call_id'], fields: [
    f('call_id', 'text', true, 'Device id + running number.', 'PJE0M-000031'),
    f('person_id', 'uuid', true, 'Who rang the bell: ' + PERSON, '7332f89d-8cd7-4166-adb8-8323bad44ab1'),
    f('wo_id', 'text', false, 'Work order.', 'WO-0001'),
    f('section', 'int', false, 'Section.', '3'),
    f('at', 'datetime', true, 'The tap.', '2026-12-09T14:35:00+05:30'),
    f('answered_at', 'datetime', false, 'When the supervisor answered (S4).', '')
  ].concat(STAMP, [
    f('why', 'text', true, 'bell (the 🔔) or repair_limit (the app stopped the run at the limit of failed repairs).', 'bell', { since: '1.6' }),
    f('run_id', 'text', false, 'Section run the call is about (repair_limit).', '', { since: '1.6' }),
    f('answered_by', 'uuid', false, 'Who answered: ' + PERSON, '', { since: '1.6' })
  ]) };

  tables.operator_training = { key: ['username', 'sop_id'], fields: [
    f('username', 'text', true, 'Operator.', 'ramesh'),
    f('sop_id', 'text', true, 'SOP ID.', 'BMC-L1-TANK-01'),
    f('role', 'text', true, 'Role trained for.', 'Welder'),
    f('trained_by', 'text', true, 'Trainer.', 'Divyal'),
    f('date_trained', 'date', true, 'Date.', '2026-11-20'),
    f('status', 'set', true, 'Trained, In training, Expired.', 'Trained', { set: 'training_status' }),
    f('note', 'text', false, 'Note.', 'Did one tank with Divyal watching.')
  ] };

  tables.validation_log = { key: ['val_id'], fields: [
    f('val_id', 'int', true, 'Running number.', '1'),
    f('sop_id', 'text', true, 'SOP ID.', 'BMC-L1-TANK-01'),
    f('rev', 'text', true, 'Revision walked.', 'Rev 02'),
    f('date', 'date', true, 'Date.', '2026-11-20'),
    f('walked_by', 'text', true, 'Operator who ran the SOP.', 'Ramesh'),
    f('watched_by', 'text', true, 'Who watched.', 'Divyal'),
    f('questions_asked', 'int', true, 'Questions asked. 0 twice in a row = trial passed.', '0'),
    f('defects_found', 'text', false, 'Defects in the SOP found.', ''),
    f('fixed_in_rev', 'text', false, 'Revision that fixed them.', '')
  ] };

  return { version: '1.10', tables: tables };
})();
if (typeof module !== 'undefined') module.exports = TYPES_FLOOR;
