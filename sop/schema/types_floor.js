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
   1.14 (build 90; FROM_UI_CHAT_16DEC.md section 3, Vishal's "start" 16 Dec 2026 02:20 IST): the table call_times (the two times of each
   call kind, 10 and 20 minutes; calls that move up the line), made by the step 20261218010000_sop_escalate_90.
   1.11 (build 84f; FROM_UI_CHAT_15DEC.md section 5, Vishal 15 Dec 2026 00:04 IST): the tables recordings and recording_steps (a new SOP
   recorded on the floor: one photo and 3 to 7 words per action, five marks), made by the step 20261215010000_sop_record_84f.
   1.12 (build 88; FROM_UI_CHAT_14DEC sections 2 and 3): the tables store_issues, store_handovers and store_switch (the store's part of a
   work order: the parts given per section, the finished tank sent to the store and the store's answer, the switch of the wait).
   1.15 (build 88b; FROM_UI_CHAT_18DEC 4 b): store_issues and store_handovers entry_state, entry_by_name, entry_at, entry_ref (the stock
   entry Raj, Samrat or Vishal put in ERP: a store issue or a receipt makes none by itself).
   1.16 (build 91; FROM_UI_CHAT_18DEC part 5, Vishal 18 Dec 2026 01:55 and about 02:05 IST): the R&D and Service time: rd_jobs (the jobs
   kept on the Work orders page), rd_runs (one time on a job, from a phone, Running, Paused or Stopped; Other with its note), rd_people
   (who was on it, join and leave), rd_pauses (a pause stops everyone), rd_notes (text and a photo), rd_log (every phone row taken, by its
   id), made by the step 20261218040100_sop_rd_91. No minutes on a phone; the minutes are counted for See time only.
   1.17 (build 96; FROM_UI_CHAT_22DEC parts 1, 2 and 4): no table or field added. The phone's row kind sign_undo (rec_id, sign_id): the
   signer takes back his hold sign within 60 seconds of it (by the two phone times); the old result goes to floor_edits (field sign, old
   value as JSON, new value UNDONE, who, when). Nobody in a run's crew (its lead and anyone ever on it) signs its hold (why: crew). The
   store's entry_state stays, unused: new rows leave it empty (no request to anyone to change ERP stock).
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
    f('passed_at', 'datetime', false, 'When.', '', { since: '1.9' }),
    f('called', 'uuid', false, 'The Maintenance person the lead picked for a ⚙️ Machine down (another by help_call): ' + PERSON, '', { since: '1.13' }),
    f('called_at', 'datetime', false, 'When he was called.', '', { since: '1.13' })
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

  /* 1.11 (build 84f): a new SOP recorded on the floor (public.sop_recordings, public.sop_recording_steps; written only by
     public.sop_record_send; the times read only through public.sop_record_times, See time) */
  tables.recordings = { key: ['rec_id'], since: '1.11', fields: [
    f('rec_id', 'text', true, 'Made on the phone: REC-yymmdd-XXXX.', 'REC-261215-AB12'),
    f('name', 'text', true, 'What is made, 2 or 3 words.', 'Aluminium coil'),
    f('product', 'set', true, 'BMC or Reefer.', 'BMC'),
    f('made_by', 'text', true, 'The SOP person who recorded it.', 'Divyal'),
    f('user_id', 'uuid', true, 'Their login (auth.users).', ''),
    f('status', 'text', true, 'Sent; Made once an SOP is made from it (next build).', 'Sent'),
    f('sections', 'json', true, 'Each section: sid, no (from 3), name, skilled, helper.', '[{"sid":"A","no":3,"name":"Check the coil","skilled":1,"helper":0}]'),
    f('asks', 'json', true, 'The standard questions: id, found (step number), state (yes, add, no or empty).', '[{"id":"incoming","found":"3.2","state":"yes"}]'),
    f('step_count', 'int', true, 'Steps sent.', '14'),
    f('open_count', 'int', true, 'To check lines open when sent.', '3'),
    f('sop_id', 'text', false, 'The SOP made from it (next build).', ''),
    f('made_at', 'datetime', false, 'Phone time the recording started (See time only).', ''),
    f('sent_at', 'datetime', false, 'Phone time of Send (See time only).', '')
  ].concat(STAMP) };
  tables.recording_steps = { key: ['rec_id', 'uid'], since: '1.11', fields: [
    f('rec_id', 'text', true, 'Recording.', 'REC-261215-AB12'),
    f('uid', 'text', true, 'Step id on the phone (S1, S2, ...).', 'S3'),
    f('seq', 'int', true, 'Order in the list.', '3'),
    f('sid', 'text', true, 'Section id.', 'A'),
    f('step_no', 'text', true, 'Number as text (x.1, x.2).', '3.3'),
    f('words', 'text', true, 'The floor words as typed (English, Gujarati or Hindi).', 'Wipe the tube ends'),
    f('script', 'text', false, 'en, gu or hi.', 'en'),
    f('marks', 'json', true, 'danger (hazard icons), measure (unit), sign (Supervisor or QC), tool, part.', '{"tool":"C-clamp"}'),
    f('photo', 'text', false, 'source/Photos file name: <rec_id>-<uid>.jpg.', 'REC-261215-AB12-S3.jpg'),
    f('key', 'text', false, 'The Key once the SOP is made (next build).', '')
  ].concat(STAMP) };

  /* 1.12 (build 88; FROM_UI_CHAT_14DEC sections 2 and 3; spec.md NEXT JOB 0t26 (1)): the store's part of a work order, on the SOP side's
     own tables (public.sop_store_issues, sop_store_handovers, sop_store_switch; written only by public.sop_store_mark and
     sop_store_switch_set; the ERP writes to the first two later, source ERP), made by the step 20261216020000_sop_store_88 */
  tables.store_issues = { key: ['wo_id', 'section'], since: '1.12', fields: [
    f('wo_id', 'text', true, 'Work order.', 'WO-0001'),
    f('section', 'int', true, 'The section the parts are given for (materials issue_section).', '3'),
    f('issued_by', 'uuid', false, 'The floor person who gave them (empty when the ERP wrote it).', ''),
    f('issued_by_name', 'text', true, 'Who gave them.', 'Alpesh'),
    f('issued_at', 'datetime', true, 'When they were given (phone time).', '2026-12-16T09:10:00+05:30'),
    f('source', 'text', true, 'SOP (the Store role on the phone) or ERP (the Transfer to Production).', 'SOP'),
    f('row_id', 'text', false, 'The phone row id.', 'A1B2-000123'),
    /* 1.15 (build 88b, FROM_UI_CHAT_18DEC 4 b): no stock entry by itself: Raj, Samrat or Vishal put it in ERP stock */
    f('entry_state', 'text', false, 'Waiting (for Raj, Samrat or Vishal to put it in ERP stock), Entered, or Not needed (a test work order).', 'Waiting'),
    f('entry_by_name', 'text', false, 'Who put it in ERP stock.', 'Vishal'),
    f('entry_at', 'datetime', false, 'When it was put in ERP stock.', '2026-12-18T10:05:00+05:30'),
    f('entry_ref', 'text', false, 'The ERPNext voucher.', 'TRF-WEB-1234')
  ].concat(STAMP) };
  tables.store_handovers = { key: ['wo_id'], since: '1.12', fields: [
    f('wo_id', 'text', true, 'Work order (Done).', 'WO-0001'),
    f('sent_by', 'uuid', false, 'The supervisor who sent the tank to the store.', ''),
    f('sent_by_name', 'text', true, 'Who sent it.', 'Umesh'),
    f('sent_at', 'datetime', true, 'When (phone time).', '2026-12-16T17:40:00+05:30'),
    f('state', 'text', true, 'Sent, Accepted (In store) or Not accepted (back to the supervisor).', 'Sent'),
    f('answer_by_name', 'text', false, 'Who in the store answered.', 'Alpesh'),
    f('answer_at', 'datetime', false, 'When the store answered.', ''),
    f('why', 'text', false, 'Why not accepted.', 'Damaged'),
    f('source', 'text', true, 'SOP or ERP.', 'SOP'),
    f('log', 'json', true, 'Every earlier send and answer.', '[]'),
    /* 1.15 (build 88b, FROM_UI_CHAT_18DEC 4 b): no stock entry by itself: Raj, Samrat or Vishal put it in ERP stock */
    f('entry_state', 'text', false, 'Waiting (for Raj, Samrat or Vishal to put it in ERP stock), Entered, or Not needed (a test work order).', 'Waiting'),
    f('entry_by_name', 'text', false, 'Who put it in ERP stock.', 'Vishal'),
    f('entry_at', 'datetime', false, 'When it was put in ERP stock.', '2026-12-18T10:05:00+05:30'),
    f('entry_ref', 'text', false, 'The ERPNext voucher.', 'TRF-WEB-1234')
  ].concat(STAMP) };
  tables.store_switch = { key: ['id'], since: '1.12', fields: [
    f('id', 'int', true, 'Always 1.', '1'),
    f('wait_on', 'bool', true, 'The floor waits for the store (Off until the ERP sends issued).', 'false'),
    f('changed_by', 'text', false, 'Raj, Samrat or Vishal.', 'Vishal'),
    f('changed_at', 'datetime', false, 'When.', '')
  ] };

  tables.call_times = { key: ['kind'], since: '1.14', fields: [
    f('kind', 'text', true, 'The call: hold (a hold to sign), help (🙋), machine (⚙️ Machine down) or store (the parts of a section).', 'hold'),
    f('first_min', 'int', true, 'Not answered in these minutes: the call also goes to the next person with that role (1 to 240).', '10'),
    f('second_min', 'int', true, 'Not answered in these minutes: to Samrat as well (more than first_min, at most 480).', '20'),
    f('changed_by', 'text', false, 'Raj, Samrat or Vishal.', 'Vishal'),
    f('changed_at', 'datetime', false, 'When.', '')
  ] };

  /* 1.16 (build 91, FROM_UI_CHAT_18DEC part 5): the R&D and Service time */
  tables.rd_jobs = { key: ['job_id'], since: '1.16', fields: [
    f('job_id', 'text', true, 'RD-0001 for R&D, SV-0001 for Service; made by the database.', 'RD-0001'),
    f('kind', 'text', true, 'R&D or Service.', 'R&D'),
    f('name', 'text', true, 'What the floor sees, 2 to 80 letters.', 'Heat exchanger trial'),
    f('note', 'text', false, 'The customer, the machine, what is wrong; at most 300 letters.', 'Amul Anand, BMC 2 KL'),
    f('status', 'text', true, 'Open (on the phones) or Closed.', 'Open'),
    f('added_by', 'text', true, 'Divyal, Samrat, Raj or Vishal.', 'Divyal'),
    f('added_at', 'datetime', true, 'When.', '2026-12-18T10:00:00+05:30'),
    f('closed_by', 'text', false, 'Who closed it.', 'Vishal'),
    f('closed_at', 'datetime', false, 'When.', '')
  ] };
  tables.rd_runs = { key: ['run_id'], since: '1.16', fields: [
    f('run_id', 'text', true, 'The phone\'s row id of the Start.', 'P7K2-000123'),
    f('job_id', 'text', false, 'The job of the list; empty for Other.', 'RD-0001'),
    f('kind', 'text', true, 'R&D or Service.', 'Service'),
    f('other_note', 'text', false, 'Other: the note typed on the phone, 2 to 120 letters; empty with a job of the list.', 'Amul BMC compressor'),
    f('lead', 'uuid', true, 'The floor person who started it.', ''),
    f('status', 'text', true, 'Running, Paused or Stopped; one Running or Paused per person.', 'Running'),
    f('started_at', 'datetime', true, 'Start, phone time.', ''),
    f('finished_at', 'datetime', false, 'Stop, phone time.', ''),
    f('still_at', 'datetime', false, 'The last "Still working?" yes (after 12 hours).', ''),
    f('stop_by', 'uuid', false, 'Who stopped it: the lead, or a Supervisor after 12 hours.', ''),
    f('stop_why', 'text', false, 'The Supervisor\'s reason, 2 to 80 letters.', 'Went home, forgot Stop')
  ].concat(STAMP) };
  tables.rd_people = { key: ['run_id', 'person_id', 'joined_at'], since: '1.16', fields: [
    f('run_id', 'text', true, 'The job\'s time.', ''), f('person_id', 'uuid', true, 'The lead or a helper (no phone).', ''),
    f('joined_at', 'datetime', true, 'Phone time.', ''), f('left_at', 'datetime', false, 'Phone time; empty while on it.', '')
  ].concat(STAMP) };
  tables.rd_pauses = { key: ['pause_id'], since: '1.16', fields: [
    f('pause_id', 'text', true, 'The phone\'s row id of the Pause.', ''), f('run_id', 'text', true, 'The job\'s time.', ''),
    f('paused_at', 'datetime', true, 'Phone time.', ''), f('resumed_at', 'datetime', false, 'Phone time of Resume or Stop.', ''), f('by', 'uuid', true, 'The lead.', '')
  ].concat(STAMP) };
  tables.rd_notes = { key: ['note_id'], since: '1.16', fields: [
    f('note_id', 'text', true, 'The phone\'s row id.', ''), f('run_id', 'text', true, 'The job\'s time.', ''), f('person_id', 'uuid', true, 'Who wrote it.', ''),
    f('text', 'text', false, 'At most 500 letters.', 'Brazed joint leaks at 12 bar'), f('photo_file', 'text', false, 'The photo door\'s path.', 'floor/2026-12-18/x.jpg'),
    f('at', 'datetime', true, 'Phone time.', '')
  ].concat(STAMP) };
  tables.rd_log = { key: ['id'], since: '1.16', fields: [
    f('id', 'text', true, 'The phone\'s row id (taken once).', ''), f('run_id', 'text', false, 'The job\'s time.', ''), f('kind', 'text', true, 'rd_start, rd_pause, rd_resume, rd_stop, rd_still, rd_join, rd_leave or rd_note.', 'rd_pause'),
    f('person_id', 'uuid', true, 'Who sent it.', ''), f('at', 'datetime', true, 'Phone time.', '')
  ].concat(STAMP) };

  return { version: '1.17', tables: tables };
})();
if (typeof module !== 'undefined') module.exports = TYPES_FLOOR;
