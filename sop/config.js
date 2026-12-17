/* SOP Builder configuration: every path, name and setting. Nothing is
   written into code elsewhere. Classic script (global CONFIG). */
const CONFIG = {
  app_name: 'SOP Builder',
  builder_build: '90',     // build 90 (calls that move up the line: a hold, 🙋, ⚙️ or the store's parts not answered in 10 minutes also reach the next person with that role, after 20 minutes Samrat as well; the caller sees "Also called", never minutes; the Work orders page shows them amber and red, the times on the Work orders tab); build 89 (the photo door while viewing: the office login asks the read door; the Maintenance role: ⚙️ Machine down calls one Maintenance person, On my way, Fixed; the Work orders page says "section 3"); build 88 (the store part 2: the store's requests one section ahead, the wait for the store (switched Off), the supervisor's Done to the store, the store's Given, Accept and Not accepted, In store on the Work orders page); build 87 (the store part 1); build 85c (the data steps of the clean-up) came after 86: the plan's name kept (spec.md 0t25); raise by one on every delivery (build 74b was the plan's name, a label: no code compares it)
  floor_build: 22,             // Floor App (app/floor/), its own count: build 22 = 90 ("Also called: name" under a call not answered in time; a hold or ⚙️ call moved to the next person shows on his phone with who was called first; a Supervisor may give a section's parts the store did not), build 21 = 89 (the photos while viewing; ⚙️ Machine down picks one Maintenance person, his card with the machine, 🚶 On my way and ✓ Fixed, 🔁 call another), build 20 = 88 (the store: 📦 a section's parts to give, 🏁 a finished tank to send to the store, 🏬 a tank to take in, ⏳ waiting for the store while the switch is On), build 19 = 86 (the switch view: an office sign-in under the name tiles, the Floor App as a role or a person, look only, the bar on top), build 18 = 85b (the clean-up of the phone: code names without IDs, the amber ? only to an SOP person, leads and helpers at Start, ⏸ one tap, no languages in Settings, one line of the Check above the pad, no repeated wait or position chip, one Help with no work), build 17 = 84f (the tile New SOP for an SOP person: record a new SOP on the floor, /sop/record/), build 16 = 84e (a QC hold signed by a supervisor while nobody has the QC role, the card says so; the caption under each picture in the phone's language), build 1 = SOP App build 79 (S3), build 2 = 79b (S4), build 3 = 79c (the photo hook), build 4 = 79c2 (the Gujarati names of the codes), build 5 = 79c3 (the pictures by Key), build 6 = 79d (no work time on the floor; build 80, S5, changes no floor file), build 7 = 80b (a section stopped at the repair limit restarts at its Restart step; build 81, S6 the reports, changes no floor file), build 8 = 80c (a newcomer gets from the phone what to do: the verb once, the numbers of the Check on each part, the amber ? and the ? button), build 9 = 82 (installs like an app: manifest and icons; the "new" mark of a step changed live; one person, several roles), build 10 = 82b (the thumb zone: taps used often in the bottom half; one link installs the app; 82 never went live), build 11 = 83 (the ✗ screen with its target and If fail, 🔁 do again or 🙋 ask the supervisor, Finish with 🏠, the language tiles on every screen, the long press ✏), build 15 = 84d (the serial with its photo on the called person's sign card), build 14 = 84c (one named signer per hold: the lead picks one person of the role, 🔁 call another; only the called person gets the card, with who calls him), build 13 = 84b (one language tile, Gujarati and Hindi on every floor line, the keypad fixed at the bottom, each part's own Check, Solved? as a card, 4.2's NO tapped, a hold signed by the role it names), build 12 = 84 (the zero-question floor: the Check line, the warning's sentence, the tool's name, a word under each icon, Repeat count, the SOP's waits counted down, GOOD and BAD photos, list steps, the serial to write, 4.2 answered by the phone, helpers needed, 🙋 Help with six reasons, the step number in a chip)
  /* build 84 (FROM_UI_CHAT_11DEC 6.3 item 22): late answers to a 🙋 go to the next Supervisor, then the Production Manager, after these
     minutes; Samrat gives them (Vishal 11 Dec 15:55: none given): blank = switched off (engine flEscalate). Build 90: the times live in the
     database (public.sop_call_times, 10 and 20 minutes, set on the Work orders tab); this stays off and is not read by the phone */
  floor_help_escalate: { next_supervisor_min: null, manager_min: null },
  contract: '1.17',
  contract_reads: ['1.3', '1.4', '1.5', '1.6', '1.7', '1.8', '1.9', '1.10', '1.11', '1.12', '1.13', '1.14', '1.15', '1.16', '1.17'], // an older file reads as 1.17 (1.17 only adds materials store_kind and issue_section; 1.16 only adds pictures caption_gu and caption_hi; 1.15 only adds texts: steps action_hi to tool_hi and hazards, sections and defects name_hi, safety_items icon; 1.14 only widens defects.section_type with Set-up; 1.13 only widens requests.status with Waiting) (the new fields empty: 1.12 steps.check_gu, 1.10 defects.name_gu, manpower_people left out: TYPES.removed; no requests.json: no requests, TYPES.added; 1.11 only widens two sets); every write says 1.17
  data_dir: 'data',            // JSON tables, under the SOP App folder
  photos_dir: 'source/Photos',
  source_dir: 'source', // reference photos named by key
  pictures_dir: 'source/Pictures',
  prompt_dir: 'prompt',        // build 63: the draft prompt's rules file (skill.json), read after the login, never a file of the page
  skill_file: 'prompt/skill.json',
  timezone: 'Asia/Kolkata',
  /* build 52 (spec/example_online.md part 6): the ERP's Supabase project, the same URL and public key as the ERP's web app (its
     .env.production), so the SOP page shares the ERP's login; site = true only on the page at freezigo.github.io/sop (site.js) */
  online: {
    url: 'https://prsdbdxxxllepcdfbtcb.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InByc2RiZHh4eGxsZXBjZGZidGNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5OTIwNDUsImV4cCI6MjEwNzU2ODA0NX0.iG9Z0gZRFqInlOhZ96eu9JP0GZ9B-iQCNk1CCvqo_cI',
    bucket: 'sop-files',
    max_file_bytes: 20971520,   /* 20 MB a file (the store's file_size_limit); a bigger file stays on the PC (Samrat 2026-11-17 "1. b") */
    site: false,
    erp_url: '../'
  },
  start_sop: 'BMC-L1-TANK-01',
  idb_name: 'sop-builder',     // IndexedDB store for the folder handle
  idb_key: 'root-folder',
  tables: ['meta', 'sops', 'sop_revisions', 'sections', 'steps', 'retired_keys',
    'values_needed', 'glossary', 'gauges', 'defects', 'routing', 'revision_history',
    'safety_items', 'materials', 'tools', 'worked_examples', 'ref_tables', 'pictures',
    'history', 'validation_log', 'chart_notes', 'requests']   // validation_log: floor table, empty until S3, read by the release check; requests: contract 1.9 (build 77)
};
if (typeof module !== 'undefined') module.exports = CONFIG;
