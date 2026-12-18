# SOP App data contract, version 1.17 (1.0 frozen at Stage 2; 1.1 and 1.2 on 2026-11-07, 1.3 and 1.4 on 2026-11-12, 1.5 on 2026-11-13, 1.6 on 2026-11-16, 1.7 on 2026-11-27, 1.8 on 2026-12-02, 1.9 on 2026-12-09, 1.10 and 1.11 on 2026-12-10, 1.12 and 1.13 on 2026-12-11, 1.14 and 1.15 on 2026-12-11 and 12, 1.16 on 2026-12-14, 1.17 on 2026-12-16, see the end)

Written 2026-11-05, Builder step 2. Machine version: schema\types.js,
schema\types_floor.js, schema\sets.js, schema\source_map.json. Both say the
same thing; this file is the one people read. Every name below is the one
spelling used everywhere: files, screens, logic, tests, Supabase.

## 1. Rules that hold for every table

- Names are snake_case, ASCII, lower case: sop_id, step_no, limit_status.
  The master workbook's column names ("Step no", "Limit status") map to
  these one to one in schema\source_map.json. One concept, one name.
- Types: text, int, number (decimal), bool, date (YYYY-MM-DD), datetime
  (ISO 8601 with offset: 2026-11-06T09:41:00+05:30), list of text, list
  of int, one of a fixed set (schema\sets.js).
- Optional = may be null. Null means "not given". Never an empty string,
  never 0 for a missing number. Text that the source has as "None" or
  "No limit" stays as written: it is a given value.
- Time: every datetime is stored with its offset and shown in
  Asia/Kolkata as YYYY-MM-DD HH:MM. "Today" is the device's local date.
  Logic never reads the clock; the screen hands "now" in.
- Quantities: minutes as numbers; readings as typed, in the gauge unit.
  Labour minutes = sum over people of (left minus joined), whole minutes,
  rounded half up, once, at the end.
- Step numbers (step_no, restart_step) are text
  exactly as written: "3.1", "3.1.1", "7.0", "11.10". Never a number.
- Records link by key, never by step_no.
- Stored and recalculated: seq, class, signed_by and hold are stored and
  renumbered or recomputed on every Builder save (so they cannot drift).
  Target text, release check, compare, record sheet, Values Needed links,
  open/given, ready list: recalculated every time, never stored.

## 2. Files (S0 to S2) and the saved shape

One JSON file per table in \data: data\steps.json, data\sections.json.
Shape, fixed now:

```
{ "table": "steps", "contract": "1.3",
  "saved_at": "2026-11-05T18:30:00+05:30", "saved_by": "import build 14",
  "rows": [ { ...one row per object, field names as below... } ] }
```

store.js is the only code that reads or writes these files. From S3 the
same tables live in Supabase; saved_at and saved_by become columns
written by the server. The Builder reaches \data with the browser's
folder picker (File System Access API): the editor picks the SOP App
folder once, the Builder keeps the handle and asks for permission with
one click at each open. Tested 2026-11-05: Chromium on file:// has
showDirectoryPicker, IndexedDB and classic scripts; module scripts and
fetch are blocked on file://, so all scripts are classic scripts.

## 3. Identity: who makes which ID

| ID | Form | Made by |
|---|---|---|
| sop_id | PRODUCT-LEVEL-NAME-NN: BMC-L1-TANK-01 | SOP project (import); Builder later |
| short | NAME + NN of the sop_id: TANK01 | Import, from sop_id |
| key | short-nnnn: TANK01-2420. Never changed, never reused | Import as given. Builder for a new step: the smallest free multiple of 10 (then 5, then 1) strictly between the key numbers of the Seq neighbours; if there is none, the next free multiple of 100 above the highest key number of the SOP (used or retired). The Builder says which rule it used |
| rev | "Rev 02"; next is "Rev 03" | Builder: last + 1 |
| hold | "N" or "H1", "H2" in Seq order through the SOP | Builder renumbers on save |
| seq | 1, 2, 3 in order through the SOP | Builder renumbers on save |
| vn_id | VN-0001 | Import from the master's No.; Builder: highest + 1 |
| rh_id, hist_id, val_id | 1, 2, 3 | store.js gives the next number; logic receives it |
| wo_id | WO-0001 | Production Manager screen (S5); ERPNext later |
| run_id, pause_id, rec_id | device id + "-" + running number: P01-000123 | Floor App on the phone (works offline) |
| username | lower case, no spaces: ramesh | Editor (S3) |

## 4. SOP tables (imported from the master, edited in the Builder)

### sops (one row per SOP ID; key: sop_id)
| Field | Type | Required | Example |
|---|---|---|---|
| sop_id | text | yes | BMC-L1-TANK-01 |
| sop_type | set sop_type | yes | Main (1.4) |
| short | text | yes | TANK01 |
| level | set level | yes | L1 (Process for a Process SOP, 1.4) |
| product | text | yes | BMC 1000 L cooling unit, heat-exchanger SS tank |
| title | text | yes | BMC heat-exchanger SS tank: welding, leak test and insulation |
| status | set sop_status | yes | Built |
| current_rev | text | no (null = no revision yet) | Rev 02 |
| who_does_it | text | no | Welder + helper (5.3: 2 persons) ... |
| input_from | text | no | Tank set (C plate, L plate, 12 angles ...) |
| output_to | text | no | Store (Vishal 5 Nov): one welded ... |
| output_serial_tracked | bool | yes | true |
| edited_in | set edited_in | yes | SOP project |
| copy_of | text | no (null = not a copy) | BMC-L1-TANK-01 (1.5) |
| copy_name | text | no (null = not a copy) | Club trial 13 Nov (1.5) |
| owner | text | no (null = not a copy) | Samrat: the person who saved the copy; only this person changes it (1.6) |
| card_photo | text | no (null = the grey tile "Photo to take") | BMC-L1-TANK-01-card.jpg: a file in source/Photos, the photo on the SOP's card (1.8) |

### sop_revisions (one row per SOP and revision; key: sop_id, rev)
| Field | Type | Required | Example |
|---|---|---|---|
| sop_id, rev | text | yes | BMC-L1-TANK-01, Rev 02 |
| status | set rev_status | yes | Draft |
| rev_date | date | no | 2026-10-27 |
| purpose, scope, process_flow, reference_drawings, how_to_use | text | no | (SOP sheet header rows) |
| setup_rule | text | no | 4.2: if this machine was set and test-welded in this shift ... |
| hold_points | text | no | HOLD H1 at 3.8 (incoming check, supervisor) ... |
| est_min_total | number | no (null = [VALUE NEEDED]) | null |
| prepared_by | text | yes | Divyal Patel |
| checked_by, checked_date | text, date | no | null, null |
| approved_by, approved_date | text, date | no | null, null |
| revision_note | text | no | Build 14: Divyal's Rev 02 as is ... |
| release_note | text | no | Not released (build 14): not checked ... |

A sign is a name AND a date. "Raj (name, date). Not the preparer." in
build 14 is a placeholder, not a sign: import stores it in checked_by as
written and checked_date stays null, so the release check fails until a
date is given. status moves Draft → Checked → Approved → Released →
Superseded; only Released reaches the Floor App.

### sections (process sections 3 onwards; key: sop_id, rev, section)
| Field | Type | Required | Example (TANK-01 section 9) |
|---|---|---|---|
| sop_id, rev | text | yes | BMC-L1-TANK-01, Rev 02 |
| section | int (3 or more) | yes | 9 |
| name | text | yes | Leak test and repair |
| name_gu | text | no (empty until the .docx import) | null |
| needs_note | text | no | 7 and 8 |
| ends_with | text | no | 9.6 PASS: no pink spot (PASS written on the record sheet) |
| max_wait | text | no | Before 10.1: [VALUE NEEDED: Divyal] (water standing in the tank) |
| restart_step | text | no | 9.1 (the full test) |
| manpower | text | no | 2 to stand the tank on blocks (9.4); test [VALUE NEEDED: Divyal] |
| skilled | int, 0 or more (1.7) | no (null = not given) | null (from the chart, build 69: section 5 gets 1) |
| helper | int, 0 or more (1.7) | no (null = not given; 0 = no helper) | null (from the chart, build 69: section 5 gets 1) |
| est_min | number | no (null = [VALUE NEEDED]) | null |
| needs_sections | list of int | no | null (build 15: [7, 8]) |
| needs_sops | list of text | no | null |
| needs_setup | bool | no | null (build 15: false) |
| wait_after | int | no | null (section 11 from build 15: 10) |
| wait_min | number | no | null (section 11 from build 15: 20) |
| any_time_steps | list of text | no | null (section 8 from build 15: ["8.1", "8.2"]) |
| source_ref | text | no | null (a kickstarted section: AC01, the chart box ref) |

The seven clean Needs fields are filled by the SOP project from build 15
(spec.md). Meaning, 85% sure from the build 14 free text: needs_sections
= sections of this SOP finished first; needs_sops = SOP IDs whose output
is needed; needs_setup = the machine set-up must be done this shift;
wait_after and wait_min = this section starts at least wait_min minutes
after section wait_after ends; any_time_steps = steps of this section
that may be done before the Needs are met. skilled and helper (1.7) =
the crew: skilled people (the chart's employee) and helpers; crew =
skilled + helper; standard minutes (S6) = (skilled + helper) x est_min.
Sections 1 (Safety and PPE) and 2 (Materials, tools and machines) are not
rows here: the Builder shows them from safety_items, materials and tools.

### steps (one row per step; key: sop_id, key, rev (1.6: a copy has the same Keys))
| Field | Type | Required | Example (TANK-01 9.5) |
|---|---|---|---|
| key | text, short-nnnn | yes | TANK01-2420 |
| sop_id, rev | text | yes | BMC-L1-TANK-01, Rev 02 |
| step_no | text | yes | 9.5 |
| seq | int | yes | 53 |
| section | int | yes | 9 |
| step_type | set step_type | yes | Reading |
| action | text, parts on separate lines "i. ", "ii. " | yes | Fill water to the test level |
| action_gu | text | no (empty until the .docx import) | null |
| why | text | no | The plugged pipe is under water, so W5 is tested too (Rev 02). |
| warning | text | no | A tank filled to 1290 mm holds about 600 litres ... |
| tool | text | no | 1 HP water pump and pipes, measuring tape |
| gauge_id | text, a gauges.gauge_id | no | G-TAPE |
| material | text | no | Clean water, about 600 L |
| min, max | number | no (null = not given) | 1285, 1295 |
| unit | text | no (null on an Action step) | mm |
| limit_status | set limit_status | yes | Given |
| check | text | no | Fill with the 1 HP pump. Measure the water level ... |
| check_gu | text | no (1.12; empty: the English Check shows) | 1 HP પંપથી ભરો. મેઝરિંગ ટેપથી પાણીનું લેવલ માપો. ... (draft) |
| if_fail | text | no | Add water or pump water out. Measure again. |
| skip_if | text | no | null |
| hold | text, N or Hn | yes | N |
| signed_by | set signed_by | yes | Operator |
| class | set class | yes | Major |
| repeat_count | int | yes | 1 |
| photo_ref | list of text (file names) | no | null (5.9: ["TANK01-1220-OK.jpg", "TANK01-1220-BAD-low-power.jpg", "TANK01-1220-BAD-high-power.jpg"]) |
| photo_required | bool | yes | false |
| est_min | number | no | null |
| remark | text | no | Rev 02 9.5: 1290 ±5 mm. See worked example WE-12. |
| link_sop, link_rev, link_key | text | no (1.4) | empty (a Process SOP step: BRAZE-CU, Rev 01, BRAZECU-0100) |
| link_mode | set link_mode | no (1.4) | empty (Standard or Revised) |

Derived on save: class = Critical when step_type is Hold, Major when
Reading, Minor when Action. signed_by = "Operator + Supervisor" when hold
is not N, else "Operator" (84h: a Hold signed by "Operator + QC" keeps it). photo_required = the operator takes a photo
at this step (floor); photo_ref = the reference photos a check compares
with. A clubbed row keeps its parts in action, why, check and if_fail,
one part per line, each starting "i. ", "ii. ", "iii. ".

### retired_keys (key: sop_id, key (1.6))
key, sop_id, range_to (text, optional: last key of a retired range such
as TANK01-0410 to TANK01-0470; every number in between is retired),
retired_in (text: "build 14" or "Rev 5"), reason (text), source (text:
"Key_Map build 13 to 14" or "Revision_History 2026-10-14"). A key here is
never used again.

### values_needed (key: vn_id)
| Field | Type | Required | Example (No. 12) |
|---|---|---|---|
| vn_id | text VN-nnnn | yes | VN-0012 |
| no | int | yes | 12 |
| sop_id | text as written (may be "BOM by SOP") | yes | BMC-L1-TANK-01 |
| step_text | text as written | yes | 9.5 |
| value_needed | text | yes | Water level 1290 ±5 mm: datum (inside floor or outside bottom) |
| unit | text | no | text |
| owner | set vn_owner | yes | Divyal |
| blocks_release | bool | yes | true |
| value, date_given, sign | text, date, text | no (null = open) | null |

Open = value is null; given = value filled. Links to steps are
recalculated from step_text: "9.5" → the step 9.5 of the SOP; "9.2, 9.3"
→ both; "9 to 10" → sections 9 and 10; "11.9 to 11.13" → every step from
11.9 to 11.13 by seq; other text → the SOP only.

### glossary (key: term)
no (int), term (text), meaning (text), bom_name, store_label, gujarati,
hindi (text, optional), used_in (text).

### gauges (key: gauge_id)
gauge_id (G-TAPE), name, measures, range, calibration, cal_due (text as
written: a date, "Not needed" or "[VALUE NEEDED: Divyal]").

### defects (key: code)
code (LEAK-DYE), name, section_type (set defect_section_type), found_at
(text), looks_like (text), photo (text, optional), name_gu (text, optional;
1.10: the code's name in Gujarati, "(draft)" at its end until Divyal checks it).

### routing (key: no)
no (int), from_id (text: SOP ID, "Purchase", "Vendor", "Store"), to_id
(text), qty (int), serial_consumed (bool), note (text, optional).

### revision_history (key: rh_id)
rh_id (int), sop_id, rev (text as written), date (date), what_changed,
changed_by, approved_by (text). The human log; one row per change.

### safety_items (key: sop_id, rev, no)
no (int), status (set item_status), item, who, used_at (text), tag
(text, optional: Rev 02 tag UPCOMING or FUTURE). From table P-1.

### materials (key: sop_id, rev, sr)
sr (int), status (set item_status), material, qty (text), note (text,
optional), used_at (text). From table M-1. 1.17: store_kind (set
store_kind, optional: how the store gives it) and issue_section (int,
optional: the section a tank part is given for).

### tools (key: sop_id, rev, no)
no (int), type (set tool_type), name, used_at (text). From table T-1.

### worked_examples (key: sop_id, rev, we_id)
we_id (WE-12), step_text, what, how, decide, example (text).

### ref_tables (key: sop_id, rev, table_id)
table_id (W-1, N-1, D), title (text), columns (list of text), rows (list
of lists; a cell is text or number). Reference tables of an SOP that are
not steps: weld joints, nitrile cut list, drawing views.

### pictures (key: sop_id, rev, picture_id)
picture_id (Picture 1), caption, file (text: source\Pictures\...png),
used_at (text). Drawn from CAD; photos are files in source\Photos named
by key and are not a table. Since build 79c3 (contract 1.10, the type
unchanged): used_at holds the Keys of the steps the picture is on, comma
and space between ("TANK01-0110, TANK01-3450"); a step shows a picture its
text names ("(Picture 2)") or whose used_at has its Key
(spec\example_pictures_79c3.md part 2).

### history (key: hist_id)
hist_id (int), at (datetime), who (set editor until S3, then a username),
sop_id, rev (text, optional), table (text), row_id (text: the row's key
as text, e.g. TANK01-2420 or 9 for a section), field, old_value,
new_value (text, null when none), reason (text). One row per field
changed. Floor edits (S3+) use the same table.

### validation_log (key: val_id; 1.6, in the files since build 36)
val_id (int), sop_id, rev, date (date: the walk), walked_by (text: the
newcomer), watched_by (text), questions_asked (int: 0 = the walk counts
for release), defects_found (text, optional), fixed_in_rev (text,
optional).

### requests (key: req_id; 1.9, build 77)
req_id (int, from store.js), batch (int: the Send it came in; the requests
sent together share it), sop_id, rev (the main SOP and the revision it
changes), kind (set request_kind: Field in build 77), target_table (set
request_table), target_id (text: a step's Key, a section number, the SOP ID
for sops and sop_revisions, or a VN number), field (text: the contract's
name), old_value (text, optional: the value at Send, as History writes it),
new_value (text, optional: the value asked for), why (text, optional: one
line for the Send, empty in draft mode), status (set request_status),
asked_by (text), asked_at (datetime), decided_by (text, optional),
decided_at (datetime, optional), decline_reason (text, optional).

### meta (one row)
contract_version (1.9), data_build (int: 14), imported_at (datetime),
import_note (text), builder_build (int).

## 5. Floor tables (shape fixed now, not used until S3; see part 8)

schema\types_floor.js. All floor rows carry recorded_at (device clock
when made) and synced_at (server clock when stored; null while offline).

- people (username): name, roles (list of set role), active (bool),
  password_hash (null until S3), created_at.
- work_orders (wo_id): sop_id, rev, serial (null until the incoming
  check gives it), product, status (set wo_status), parent_order,
  erp_order_id (null in v1), released_by, released_at, started_at,
  finished_at, current_section (int), consumed_serials (list of text),
  note. Floor contract 1.7 (build 80, S5): closed_why, closed_by,
  closed_at (a work order Cancelled before it started, or Stopped after,
  by the Production Manager with a reason; the serial stays with it).
  The machine version is app\schema\types_floor.js.
- section_runs (run_id): wo_id, section, attempt (int: 1, then 2 after a
  restart or a repeat test), lead (username), status (set run_status),
  started_at, finished_at, restart_step (text), setup_from_wo (text:
  the work order whose set-up was used when section 4 is skipped).
- run_people (run_id, username, joined_at): left_at.
- pauses (pause_id): run_id, reason (set pause_reason), paused_at,
  resumed_at, by (username).
- step_records (rec_id): wo_id, run_id, key, section, reading (number),
  result (set result), done (bool), defect_code, operator, operator_at
  (for a hold: when the hold started), supervisor, supervisor_at (for a
  hold: when the result was signed), attempt (int), remark, photo_file.
  Floor contract 1.8 (build 83): asked_at, asked_by (🙋: the lead asked a
  Supervisor or QC person to let a NOT OK go ahead; sign_result OK =
  passed by the supervisor, NOT OK = do it again).
- operator_training (username, sop_id): role, trained_by, date_trained
  (date), status (set training_status), note.
- validation_log (val_id): sop_id, rev, date, walked_by, watched_by,
  questions_asked (int), defects_found (text), fixed_in_rev (text).

## 6. Fixed sets (exact spelling; schema\sets.js)

level: L0, L1, L2, L3, L4, Site, Process (1.4) · sop_type: Main, Process
(1.4) · link_mode: Standard, Revised (1.4) · sop_status: Built, Listed, On hold,
Retired · rev_status: Draft, Checked, Approved, Released, Superseded ·
edited_in: SOP project, Builder · step_type: Action, Reading, Hold ·
limit_status: Given, Needed, Record only, Not applicable · class:
Critical, Major, Minor · signed_by: Operator, Operator + Supervisor, Operator + QC (84h) ·
item_status: Available, Soon, Later · tool_type: Tool, Machine ·
store_kind: Tank part, Floor stock, Not from the store (1.17) ·
vn_owner: Divyal, Hazrat, Raj, Samrat · defect_section_type:
Incoming, Fit-up, Weld, Dimension, Leak test, Paint, Insulation, Final ·
editor: Samrat, Raj, Divyal · role: Editor, Approver, Production Manager,
Supervisor, QC, Lead operator, Helper · wo_status: Released, In progress,
Stopped, Done, Cancelled · run_status: Running, Paused, Finished, Stopped
· pause_reason: No material, Waiting for QC, Machine down, Called away ·
result: OK, NOT OK, RECORDED, LIMIT NEEDED, NUMBER ONLY ·
training_status: Trained, In training, Expired · request_kind (1.9): Field,
Step added, Step retired, Step moved, Steps clubbed, Step split, Section
added, Section retired, Section moved, Row added (1.11), Row removed (1.11)
· request_table (1.9): steps, sections, sops, sop_revisions, values_needed,
safety_items (1.11), materials (1.11), tools (1.11), worked_examples
(1.11), ref_tables (1.11), pictures (1.11) · request_status (1.9): Open,
Accepted, Declined, Live.

An illegal value is refused by the Builder with a red line naming the
field and the allowed values. Nothing is saved.

## 7. Gate 2: the example mapped to the contract

| Example part | Contract items |
|---|---|
| 4 SOP list | sops.sop_id, current_rev, status, edited_in, title; Release = release check (recalculated); Steps = count of steps rows; meta.data_build, builder_build |
| 5 SOP header | sops.*; sop_revisions.hold_points, est_min_total, prepared_by, checked_by, checked_date, approved_by, approved_date |
| 6 Section 9 card | sections.* (needs_note, ends_with, restart_step, max_wait, manpower, est_min, the 7 clean fields) |
| 6 Step list and cards | steps.* ; Target = rule from min, max, unit, limit_status; "Values Needed on this step" = values_needed links; "Defects found" = defects.found_at |
| 7 Edit form | steps.* with the note and example of each field in schema\types.js; history.* (who, at, reason) |
| 8 Section 3, step 3.8 | sections.*, steps.* (hold, class, signed_by, photo_required) |
| 9 Values Needed | values_needed.* |
| 10 Compare | steps.key, step_no, action of two revs; retired_keys.* |
| 11 Floor page, record sheet | steps.*, sections.name, name_gu, needs_note, restart_step; record rows from steps where step_type is Reading or Hold |
| 12 Release check | sop_revisions.checked_date, approved_date, prepared_by; steps floor fields; safety_items.status; steps.photo_ref against the files in source\Photos; validation_log |

Not used on the example yet, and why: glossary, gauges (gauge list in
the edit form), routing, revision_history, worked_examples, ref_tables,
pictures, tools, materials: shown on the SOP page tabs in Builder step 6
(S1 read-only) and on the floor PDF (step 14). sop_revisions.purpose,
scope, process_flow, reference_drawings, how_to_use, setup_rule,
rev_date, revision_note, release_note: the header tab of step 6 and page
1 of the floor PDF. sops.short: new keys (step 8).
sops.output_serial_tracked: Routing and work orders (S5). meta: Settings.
retired_keys: compare (step 12) and new keys (step 8). people,
work_orders, section_runs, run_people, pauses, step_records,
operator_training, validation_log: Floor App, S3 to S6; the shape is
fixed now so store.js is the only change at S3 (spec.md). Fixed sets
wo_status, run_status, pause_reason, result, training_status, role:
floor, S3+.

## 8. Changing this contract

After the Builder works (Builder step 14 passed), any change follows
BUILD_PROTOCOL Part 8 and is asked first. Until then each change is
logged in spec.md's decision log with its reason.


## Changes in 1.1 (2026-11-07, Samrat's yes on items 1, 2 remove, 3, 4)
- sections.source_ref added: text, optional, the box reference in the
  Planner chart file a section came from (AC01). Null for every section
  imported from a master build.
- sections.first_step and sections.last_step removed. The first and last
  step of a section are worked out from its steps each time (stepCount:
  sub-steps such as 9.5.1 not counted). The import no longer reads the
  "First step" and "Last step" columns of Sections_buildN.csv.
- sections.needs_note, ends_with, max_wait, restart_step and manpower are
  optional: a section added on the chart or made from a chart box starts
  with a name only.
- Every table file says contract 1.1; tools/migrate_1_1.py moved the build
  14 files once (2026-11-07) and the fixture was made again from them.

## Changes in 1.2 (2026-11-07, Samrat: notes on the charts, answers 1c 2b 3a 4a 5a 6a)
- New table chart_notes (key: note_id, rev): note_id, sop_id, rev, chart
  (sections | steps), section (steps chart only), pin (box | arrow |
  free), pin_ref (section number or step key; "from>to" for an arrow;
  null when free), x, y (free notes only), text (300 characters at most),
  status (Open | Done), written_by, written_at, closed_by, closed_at.
  Example: 1, BMC-L1-TANK-01, Rev 02, sections, null, box, 9, null, null,
  "Ask Divyal: max repairs?", Open, Samrat, 2026-11-07T06:40:00+05:30.
- New sets: note_chart, note_pin, note_status.
- Notes are not SOP content: they never change a revision's status or
  Edited in, never print, never reach the Floor App, never block release.
  A new revision copies the Open notes with the same note_id.
- tools/migrate_1_2.py moved every table file to 1.2 and wrote an empty
  chart_notes.json.

## Changes in 1.3 (2026-11-12, Samrat: notes stay with their step and can be deleted, answers 1 yes and 2 yes)
- note_status adds Deleted: a deleted note keeps its row (status
  Deleted, closed_by and closed_at as for Done), is never drawn or
  counted, is not copied to a new revision, and its note_id is never used
  again (store.js gives max + 1). History: status Open → Deleted.
- chart_notes.x and y also hold the place of a pinned note: the distance
  from the top-right corner of its box (or from the label point of its
  arrow), chart units, whole numbers, below 0 allowed; empty = the
  automatic place. A free note keeps x and y as its place (0 or more).
  Example: 1, …, box, 9, 40, 90 = 40 right of box 9's right edge, 90
  below its top.
- 1.2 files read as 1.3 (config.js contract_reads); every write says
  1.3; tools/migrate_1_3.py moves the files and meta in one go.

## Changes in 1.4 (2026-11-12, Samrat: process SOPs, "yes" to contract 1.4; spec\example_process_sop.md)
- sops.sop_type (set sop_type: Main, Process), required, after sop_id.
  Main = makes a main part with its own serial (SOP ID
  PRODUCT-LEVEL-NAME-NN). Process = one process used inside main SOPs
  (brazing, a pressure test); it can also run on its own on the floor.
  A Process SOP's sop_id is its code (3 to 20 capitals, digits or
  dashes, example BRAZE-CU), its short the code without dashes
  (BRAZECU, keys BRAZECU-0100), its title a free name (Copper brazing),
  its level Process, output_serial_tracked false.
- set level adds Process.
- steps adds, at the end, four fields, all empty for an ordinary step:
  link_sop (text: the Process SOP the step follows or was copied from),
  link_rev (text: that Process SOP's revision the step matches),
  link_key (text: the step's key in that Process SOP), link_mode (set
  link_mode: Standard = follows the Process SOP, Revised = an own copy).
- Every SOP of 1.3 becomes Main; every step of 1.3 gets the four fields
  empty. 1.3 files read as 1.4 (config.js contract_reads); every write
  says 1.4; tools/migrate_1_4.py moves the files and meta in one go.
- Nothing else changes (notes, History, sections, revisions).

## Changes in 1.5 (2026-11-13, Samrat: save a copy with his own name, answers 1a, 2a, 3 yes; spec\example_copy.md)
- sops adds, at the end, copy_of (text, optional: the SOP ID of the good
  version a copy was saved from) and copy_name (text, optional, 40
  letters at most: the name the editor gave the copy). Both empty for an
  SOP that is not a copy.
- A copy is an SOP of its own (SOP ID: the good version's ID with -COPY1,
  -COPY2, never used twice) with the same short, so the same Keys; its
  revision keeps the label of the revision it was saved from, status
  Draft. A copy is never signed, released, routed or given values, and
  never reaches the Floor App.
- A step row is found by SOP ID, Key and revision: a copy has the same
  Keys as its good version. A new Key counts every Key of the family
  (the good version and its copies), so a Key made in a copy never
  clashes with one made in the good version or another copy. The Floor
  App never sees a copy, so its records still link by Key.
- "Make this the good version" writes the copy as the next revision of
  the good version and removes the copy's rows; the copy's retired Keys
  and the Keys of the good version that are not in the copy are retired
  in the new revision. "Delete this copy" removes the copy's rows and
  retires the Keys made only in the copy. History keeps the copy's rows.
- 1.4 files read as 1.5 (config.js contract_reads; the two fields read as
  empty); every write says 1.5; tools/migrate_1_5.py moves the files and
  meta in one go.

## Changes in 1.6 (2026-11-16, Samrat: "7. yes" to the copy owner field; spec\example_online.md)
- sops adds, at the end, owner (text, optional): the person who saved
  the copy; only this person changes it, makes it the good version or
  deletes it (build 50). Empty for an SOP that is not a copy. A copy
  saved before 1.6 has its owner on its "added: copy" History row, and
  that row still counts when owner is empty.
- The key of steps is sop_id, key, rev and the key of retired_keys is
  sop_id, key: since 1.5 a copy carries the same Keys under its own SOP
  ID (\data on 16 Nov: 82 step rows share Key and revision with their
  good version). No row changes.
- validation_log, in the files since build 36, joins the contract.
- ref_tables.rows holds rows of cells (text or numbers), not a list of
  text: online it is jsonb (types.js: db 'jsonb'). The files do not
  change.
- The tables go online (Supabase, build 51 onwards) under the same names
  with "sop_" in front, the same fields and these keys (spec\
  example_online.md part 4).
- 1.3 to 1.5 files read as 1.6 (config.js contract_reads; owner reads as
  empty); every write says 1.6; tools/migrate_1_6.py moves the files and
  meta in one go and fills owner from the History rows.

## Changes in 1.7 (2026-11-27, Vishal in the "app ui design" chat: "dont keep manpower ppl, keep 2 types- skilled ... and helper", "sections only for now"; spec\example_people_69.md)
- sections adds, after manpower, skilled (int, 0 or more, optional: the
  skilled people of the section, a chart's "employee") and helper (int,
  0 or more, optional). Empty = not given yet; 0 = a real zero. The
  words of manpower stay.
- sections.manpower_people goes. On 27 Nov it was filled in only in two
  test copies that build 68 deletes; no editor ever changed it.
- Steps keep est_min only: no skilled or helper on steps for now.
- A chart box gives skilled, helper and est_min by one rule
  (engine\kickstart.js chartPeople): a box with 0 minutes gives nothing;
  else employee, helper and minutes; a blank gives nothing for its field.
- 1.3 to 1.6 files read as 1.7 (config.js contract_reads): manpower_people
  is left out (types.js removed), skilled and helper read as empty. Every
  write says 1.7. The PC's \data stays as it is (the archive of switch
  day; nothing in it fills manpower_people).
- Online: the database step 20261127200000_sop_crew_69 adds the two
  columns, drops manpower_people (refused while it is filled in), sets
  sop_meta to 1.7 and makes sop_save refuse a page of another layout
  (the page sends its layout with each save). A page whose layout differs
  from the database's only reads.

## Changes in 1.8 (2026-12-02, Vishal 27 Nov in the "app ui design" chat: contract 1.8, Card photo, "yes"; spec\example_cards_75.md part 2)
- sops adds, at the end, card_photo (text, optional): the file in
  source/Photos shown on the SOP's card on the SOPs page. Empty = the grey
  tile "Photo to take". A main SOP only: a copy has none (refused with
  "A copy has no card photo: set it on the main SOP's card.").
- Change photo writes the field and one History row (table sops, row the
  SOP ID, field card_photo, old, new), with a reason as for a header
  change. A new photo is put in source/Photos as <SOP ID>-card.jpg, or
  -card-2.jpg, -card-3.jpg when that name is taken: a file is never
  written over. A Released revision does not lock it (it is the SOP's
  picture, not a step).
- 1.3 to 1.7 files read as 1.8 (config.js contract_reads): card_photo reads
  as empty. Every write says 1.8. The PC's \data stays as it is.
- Online: the database step 20261202150000_sop_card_75 adds the column,
  sets sop_meta to 1.8, lets a save change a main SOP's row when Card
  photo is the only field that changes, and says "(About tab)" in the
  good-version lines. A page whose layout differs from the database's only
  reads, as since 1.7.

## Changes in 1.9 (2026-12-09, Vishal's standing order of 7 Dec 2026: "Contract 1.9 (batches, requests, live edits with the status Live) ... approved now"; spec\example_requests_77.md part 9)
- New table requests (above): every change to a main SOP's values goes as
  a request (job 2): Request a change on a row, Give the value, Final
  change and Send; Samrat or Raj accept or decline. Reason: the main SOP
  changes only through a batch that Samrat or Raj accept (plan v2.4 4.2);
  a request is a row of its own so the asker, the decider and the reason
  stay with it.
- Three sets: request_kind (Field is build 77's; the step and section
  kinds come with a copy's batch, build 78), request_table, request_status
  (Live: the live edits on a released revision, build 77b). They are in
  1.9 now so that 77b and 78 need no contract change.
- An accepted request writes its row through the edit of that row (the
  step, the section, About, Give the value), with a History row each and
  the reason "Request <batch> by <asker>: <why>"; the request turns
  Accepted with decided_by and decided_at and a History row (table
  requests, field status). A Decline keeps the row as it is.
- 1.3 to 1.8 files read as 1.9 (config.js contract_reads); a data folder
  with no requests.json reads as no requests (TYPES.added); every write
  says 1.9. The PC's \data stays as it is.
- Online: the database step 20261208010000_sop_requests_77 adds
  public.sop_requests with its read rule, sets sop_meta to 1.9, and the
  rules of every request row and of what an accepted request may write
  (tools/online_sql.js requestsSql). A page whose layout differs from the
  database's only reads, as since 1.7; it reads a missing sop_requests as
  no requests.

## Changes in 1.10 (2026-12-10, Vishal's standing order of 7 Dec 2026 and his answers of 10 Dec 00:38 IST, FROM_UI_CHAT_10DEC part 3: "sop_defects gets name_gu (text, empty allowed)"; spec\example_defects_gu_79c2.md part 2)
- defects adds, at the end, name_gu (text, optional): the code's name in
  Gujarati, with the Glossary's words. A draft ends with "(draft)" until
  Divyal checks it (Gujarati checked on the Defects tab), as a step's
  Gujarati line. Empty: the floor shows the English name. Reason: the lead
  operator reads Gujarati; F4d showed the codes in English only (FOUND NOT
  FIXED of build 79 (2)).
- The Defects list is shared by every SOP, as the Glossary and the Gauges:
  changed from a main SOP's page any time, never from a copy. Only name_gu
  is typed in the Builder; the codes and their English words come from the
  master's Defects sheet (fixed codes), and no code is added or removed in
  the Builder. History: table defects, row the code, field name_gu.
- 1.3 to 1.9 files read as 1.10 (config.js contract_reads): name_gu reads as
  empty. Every write says 1.10. The PC's \data stays as it is.
- Online: the database step 20261210130000_sop_defects_gu_79c2 adds the
  column, sets sop_meta to 1.10, puts defects with the shared lists in
  private.sop_check_save, and makes private.sop_floor_plan carry name_gu on
  each code (a work order released after it; a running one keeps its plan).
  Data step fl3 (tools/data_fl3.js) writes the 23 drafts. A page whose
  layout differs from the database's only reads, as since 1.7.

## Changes in 1.11 (2026-12-10, Vishal's standing order of 7 Dec 2026: decide, log, go on; contract changes logged with their reason; spec\example_lists_78c.md part 7)
- request_kind adds Row added and Row removed: a row of a list a copy's
  batch adds to or takes out of its main SOP (target_id the row's number,
  field row; Row added's new_value is JSON {"fields": {...}} with the
  values as stored; Row removed's old_value is the row's words). A field of
  a list row is a Field request. Section retired, in the set since 1.9, is
  sent from build 78c (old_value "12 <name>", new_value the reason);
  Section moved stays unused: sections are compared by number, so a move
  goes as the sections' fields and the steps' moves.
- request_table adds the six lists of a revision: safety_items, materials,
  tools, worked_examples, ref_tables, pictures. A table's Columns and Rows
  go as JSON text.
- Reason: a copy's lists, pictures and a retired section stayed in the copy
  ("Not sent by a batch yet"); build 78c sends them (NEXT JOB 0u).
- No table or field changes. 1.3 to 1.10 files read as 1.11; every write
  says 1.11. The PC's \data stays as it is.
- Online: the database step 20261210150000_sop_lists_78c sets sop_meta to
  1.11 and makes the request rules take the new kinds and tables
  (tools/online_sql.js listsBatchSql). A page whose layout differs from the
  database's only reads, as since 1.7: the step and the page go together.

## Changes in 1.12 (2026-12-11, Vishal 11 Dec 2026 00:10 IST, FROM_UI_CHAT_11DEC.md part 2.3: "contract change: approved by Vishal's rule of 00:10, logged"; spec\example_check_gu_80c2.md part 2)
- steps adds, after check, check_gu (text, optional): the Check in Gujarati,
  with the Glossary words, for the lead operator (what a good result looks
  like: "no dent", "cloth stays clean"). A draft ends with "(draft)" until
  Divyal checks it (Gujarati checked takes the mark off the Gujarati line
  and the Gujarati Check together). Empty: the phone's ? button and the
  floor PDF show the English Check. Reason: a newcomer reads Gujarati and
  must get from the phone what a good result is (FLOOR RULES, 11 Dec).
- Where it shows: the step card (row Gujarati check under Check), the step
  form (under Check, a note and a worked example), the floor PDF (the
  Gujarati line under the English Check, the skill's layout), the plan of a
  work order (private.sop_floor_plan), the phone's ? button (engine
  flCheckText). It goes in a copy's batch as a Field request and in a
  Step added's fields, and takes a live edit on a released revision as the
  Gujarati line does.
- 1.3 to 1.11 files read as 1.12 (config.js contract_reads): check_gu reads
  as empty. Every write says 1.12. The PC's \data stays as it is.
- Online: the database step 20261211010000_sop_check_gu_80c2 adds the column
  (no rule change: sop_save writes a row's fields by name), sets sop_meta to
  1.12, and makes private.sop_live_ok, private.sop_batch_ok (check_gu among a
  new step's fields) and private.sop_floor_plan again. Data step gu2
  (tools/data_gu2.js) writes the 82 drafts of TANK-01 Rev 02 and the Values
  Needed row for 4.5 iv. A page whose layout differs from the database's
  only reads, as since 1.7: the step and the page go together.

## Changes in 1.13 (2026-12-11, Vishal 11 Dec 2026 01:07 to 01:13 IST, FROM_UI_CHAT_11DEC.md part 4: live edits on the floor, "approved as a contract change by Vishal's answers; log it"; spec\example_live_floor_82.md part 2)

- requests.status: one more value, Waiting: a live edit that removes a hold, a check or a safety item (or empties a Check, a Warning or
  an If fail). Nothing is written into the SOP until Samrat or Raj accepts it (the skill, Revision control).
- Live edits widen (build 82): every field of a step but its Key, numbers, Type, Hold, Signed by, Class and the link to a process SOP;
  a step added (kind Step added, new_value the JSON {after, place, fields}); a step removed (kind Step retired, old_value the step's row
  as JSON with _after, the Key before it). Made and decided online by public.sop_live_edit and public.sop_live_decide; decided by another
  of the four SOP people (roles edit or approve), never the one who made it; a Waiting one by Samrat or Raj.
- No table or field is added. 1.3 to 1.12 files read as 1.13. Every write says 1.13. The PC's \data stays as it is.

## Changes in 1.14 (2026-12-11, Vishal 11 Dec 2026 12:38 to 12:45 IST, FROM_UI_CHAT_11DEC.md part 5: "yes" to all items and to the new code SET-OUT, "approved as a contract change by these answers; log each change with its reason"; spec\example_floor_83.md part 2)

- defects.section_type (set defect_section_type): one more value, Set-up. Reason: a machine set-up reading out of range (TANK-01 4.4, gas
  regulator 1 bar against 1.5 to 2) had no code that fits; the weld codes were all the phone offered. Data step data_83 adds the code
  SET-OUT "Machine setting out of range" (Set-up; name_gu a draft for Divyal). The phone shows the Set-up codes first on a set-up section.
- No field is added to the SOP tables. 1.3 to 1.13 files read as 1.14. Every write says 1.14. The PC's \data stays as it is.
- Floor contract 1.8 (schema\types_floor.js; part 5): step_records add asked_at (when the lead asked a Supervisor or QC person to let a NOT
  OK go ahead: 🙋) and asked_by (who asked). The sign of an asked NOT OK keeps its code: sign_result OK = passed by the supervisor (the
  step stays NOT OK: first pass fails; the reports count it in "Passed by supervisor"), sign_result NOT OK = the lead must do it again
  (🔁, a new record in the next attempt; the first NOT OK stays). Reason: the defect codes cannot be skipped by the lead or helper, but they
  can ask the supervisor to move ahead in spite of the defect (Vishal 12:38 IST). The database step 20261211130000_sop_floor_83 adds the
  two columns (empty on every row there) and sets sop_meta to 1.14: the page of 83 and the step go together.
- Hindi (FROM_UI_CHAT_11DEC 5.8: the Hindi texts beside each Gujarati one) is not in 1.14: it comes as 1.15 with build 83b (spec.md
  NEXT JOB 0t16).

## Changes in 1.15 (2026-12-12, Vishal's standing order of 7 Dec 2026 (contract changes approved, logged with their reason); FROM_UI_CHAT_11DEC.md 5.8 and 6.4; FROM_UI_CHAT_12DEC.md 2 a; the fire of 12 Dec 08:06 IST; spec\example_floor_84b.md part 2)
- steps: action_hi, check_hi (Hindi beside the Gujarati line and Check); if_fail_gu, if_fail_hi; warning_gu, warning_hi; tool_gu, tool_hi
  (text, empty allowed; a draft ends with "(draft)" until a person checks it); hazards (list, the icons of the warning, from: goggles, fire,
  fumes, cylinder, lifting, wet, warning; empty: the phone finds them from the warning's words). Reason: a newcomer who reads Gujarati or
  Hindi meets no English sentence on a step (12DEC 2 a); the hazard icons are picked, not guessed (6.4).
- sections: name_hi. defects: name_hi. safety_items: icon (set ppe_icon). Reason: the same, on the cards, the codes and the PPE line.
- The fields are added at the end of each table. 1.3 to 1.14 files read as 1.15 (the new fields empty). Every write says 1.15.
- Online: the step 20261212090000_sop_floor_84b adds the columns, sets sop_meta 1.15, widens the live edit's fields and a copy's batch
  fields, and carries the fields in the plan of a work order: the page of 84b and the step go together.
- A batch or a live edit may carry the texts of 1.15; hazards changes only in a new revision (as a step's structure).

## Changes in 1.16 (2026-12-14, Vishal's standing order of 7 Dec 2026 (contract changes approved, logged with their reason); FROM_UI_CHAT_13DEC.md 2 h; spec.md NEXT JOB 0t21; the fire of 14 Dec 14:22 IST; spec\example_floor_84e.md part 3)
- pictures: caption_gu, caption_hi (text, empty allowed; the caption without its "Picture n:" label; a draft ends with "(draft)" until a
  person checks it). Reason: a newcomer who reads Gujarati or Hindi meets no English sentence under a picture (13DEC 2 h); the words drawn
  inside a picture stay as they are.
- The fields are added at the end of the table. 1.3 to 1.15 files read as 1.16 (the new fields empty). Every write says 1.16.
- Online: the step 20261214100000_sop_floor_84e adds the two columns, sets sop_meta 1.16 and carries them (and each step's Signed by, for
  the role of a hold) in the plan of a work order: the page of 84e and the step go together.
- Not a contract change, logged here as it rides in the same step: a hold's role is read from its Signed by first ("Operator + QC" → QC),
  then from its words (84b); while no active floor person holds the QC role, a supervisor signs a QC hold (FROM_UI_CHAT_14DEC section 3).

## Floor contract 1.11 (2026-12-15, build 84f; Vishal 15 Dec 2026 00:04 IST "ok thats gr8, go ahead for the build", FROM_UI_CHAT_15DEC.md section 5; the standing order of 7 Dec 2026: contract changes approved, logged with their reason; spec\example_record_84f.md part 3)

A new SOP recorded on the floor. Two online tables, made by the database step 20261215010000_sop_record_84f; the SOP tables and contract 1.16
do not change; no file of \data changes (the recordings live online only, as the floor tables).

- `recordings` (public.sop_recordings): rec_id (REC-yymmdd-XXXX, made on the phone), name, product (BMC, Reefer), made_by, user_id, status
  (Sent; Made in the next build), sections (sid, no from 3, name, skilled, helper), asks (the standard questions: id, found, state), step_count,
  open_count, sop_id (next build), made_at, sent_at, recorded_at, synced_at.
- `recording_steps` (public.sop_recording_steps): rec_id, uid (S1, S2, ...), seq, sid, step_no (text), words (as typed), script (en, gu, hi),
  marks (danger: hazard icons, measure: unit, sign: Supervisor or QC, tool, part), photo (source/Photos/<rec_id>-<uid>.jpg), key (next
  build), recorded_at (the phone's time of the tap), synced_at.
- Who: an SOP person with edit or approve reads all recordings (Row Level Security); nobody writes the tables directly: public.sop_record_send
  (the one write, every rule checked again; the same rows sent twice are taken once), public.sop_record_delete (only "test" in the name, by its
  maker); the times are not readable by a table read: public.sop_record_times, See time only.
- Why: a step is missed when an SOP is written from memory at a desk; the recording keeps what the floor did, the PC completes it
  (FROM_UI_CHAT_15DEC sections 1 and 4). Never a guessed value: a Measure mark gives the unit only (Limit status Needed when the SOP is made).

## Build 84h: Signed by "Operator + QC" (15 Dec 2026; no table change, contract 1.16 stays)
- What: the fixed set signed_by gains "Operator + QC". Still set by the Builder: renumber and derive keep it on a Hold (any other Hold
  "Operator + Supervisor", any other step "Operator"); a floor recording's Sign mark QC gives it (the reader of a draft file keeps it on a Hold).
- Why: 84e's data step made 9.6 and 12.7 of TANK-01 Rev 02 holds signed by QC, and the floor reads a hold's role from Signed by first; before
  84h the next renumber turned them back to Supervisor. Online: the column is text with no check, so no database step.

## Changes in 1.17 (2026-12-16, Vishal's standing order of 7 Dec 2026 (contract changes approved, logged with their reason); FROM_UI_CHAT_14DEC.md section 2; spec.md NEXT JOB 0t22; spec\example_store_87.md)
- What: materials gains store_kind (Tank part = counted for one tank, given section by section; Floor stock = kept on the floor, topped up in
  bulk, booked at the end from the BOM; Not from the store = scrap or water) and issue_section (the section a tank part is given for).
  Both optional; empty = not marked yet (the Builder's form shows the guess of section 2, engine matGuess).
- Why: the store gives parts section by section (Vishal 14 Dec 2026: "things are issued in parts"); the store's request one section ahead and
  the phone's "waiting for the store" (the store part 2) read these two fields.
- The fields are added at the end of the table. 1.3 to 1.16 files read as 1.17 (the new fields empty). Every write says 1.17.
- Online: the step 20261216010000_sop_store_87 adds the two columns and sets sop_meta 1.17; the page of build 87 goes with it.

## Build 93 (the job 78c2): a process SOP's steps in a copy's batch (18 Dec 2026; no table change, contract 1.18 stays)
- What: a Step added request of a copy's batch may carry, beside place and fields, "link": { sop, rev, key, mode } (the process SOP, its
  revision, its step and Standard or Revised): the Accept writes link_sop, link_rev, link_key and link_mode from it. A main SOP's Standard use
  made a Revised copy in a copy goes as Field requests on link_mode (Standard to Revised), one per step, with the use's other Field requests.
- Why: FROM_UI_CHAT_16DEC.md section 4 (78c2): until now a copy's process SOP insert was not sent ("later build"). spec\example_process_78c2.md.
- Online: the step 20261218060000_sop_process_93 (private.sop_batch_ok): such a step passes only with that link, a Standard one only as
  the Released revision of the process SOP has it. sop_meta stays 1.18; a page of 92 works with the step, and the page of 93 needs it for an
  Accept of a process SOP's steps.

## Changes in 1.19 (2026-12-18, build 94, the job 78c3; Vishal's standing order of 7 Dec 2026 (contract changes approved, logged with their reason); FROM_UI_CHAT_16DEC.md section 4; spec\example_notes_78c3.md)
- What: requests.kind gains Note added and Note done; requests.target_table gains chart_notes. A Note added carries the copy's note as
  new_value {"fields": {chart, section, pin, pin_ref, x, y, text}} (target_id the copy's note number, field row); a Note done names the main
  SOP's note (target_id its note number, field status, Open to Done).
- Why: a copy's notes went nowhere ("Notes stay with the copy", guess 96); 78c2's last line asks for them.
- Accept: a Note added becomes a new Open note of the main SOP's revision, with the next note number, written by the one who accepts; a Note
  done makes that note Done, closed by the one who accepts. No table or column changes. 1.3 to 1.18 files read as 1.19. Every write says 1.19.
- Online: the step 20261218070000_sop_notes_94 sets sop_meta 1.19 and lets an Accept write those notes (sop_req_kind_ok, sop_batch_ok,
  sop_check_save, sop_check_changes); the page of build 94 goes with it.
