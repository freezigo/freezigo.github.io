/* SOP App contract 1.9: fixed sets (exact spelling, used everywhere).
   Plain-language version: schema/contract.md part 6.
   Classic script in the browser (global SETS); module in Node. */
const SETS = {
  level: ['L0', 'L1', 'L2', 'L3', 'L4', 'Site', 'Process'],
  sop_type: ['Main', 'Process'],
  sop_status: ['Built', 'Listed', 'On hold', 'Retired'],
  rev_status: ['Draft', 'Checked', 'Approved', 'Released', 'Superseded'],
  edited_in: ['SOP project', 'Builder'],
  step_type: ['Action', 'Reading', 'Hold'],
  limit_status: ['Given', 'Needed', 'Record only', 'Not applicable'],
  class: ['Critical', 'Major', 'Minor'],
  signed_by: ['Operator', 'Operator + Supervisor', 'Operator + QC'],   // 84e data, 84h (Sign mark QC): a hold signed by QC; set by the Builder, kept on a Hold
  item_status: ['Available', 'Soon', 'Later'],
  ppe_icon: ['goggles', 'gloves', 'shoes', 'sleeves', 'chain', 'mask', 'ear', 'fire', 'general'],   // 1.15 (build 84b): the phone's picture of a safety item
  hazard: ['goggles', 'fire', 'fumes', 'cylinder', 'lifting', 'wet', 'warning'],   // 1.15: the hazard icons of a step's warning
  tool_type: ['Tool', 'Machine'],
  store_kind: ['Tank part', 'Floor stock', 'Not from the store'],   // 1.17 (build 87): how a material comes from the store (FROM_UI_CHAT_14DEC section 2)
  vn_owner: ['Divyal', 'Hazrat', 'Raj', 'Samrat'],
  defect_section_type: ['Incoming', 'Fit-up', 'Weld', 'Dimension',
    'Leak test', 'Paint', 'Insulation', 'Final', 'Set-up'],   // 1.14 (build 83): Set-up (SET-OUT, a machine setting out of range)
  editor: ['Samrat', 'Raj', 'Divyal'],
  role: ['Editor', 'Approver', 'Production Manager', 'Supervisor', 'QC',
    'Lead operator', 'Helper'],
  wo_status: ['Released', 'In progress', 'Stopped', 'Done', 'Cancelled'],
  run_status: ['Running', 'Paused', 'Finished', 'Stopped', 'On hold'],   /* On hold: floor contract 1.5 (build 79), the lead's Hold started */
  pause_reason: ['No material', 'Waiting for QC', 'Machine down',
    'Called away', 'Safety'],   /* Safety: floor contract 1.9 (build 84), 🛡️ stops the section until a Supervisor or QC person releases it */
  result: ['OK', 'NOT OK', 'RECORDED', 'LIMIT NEEDED', 'NUMBER ONLY', 'HOLD', 'SKIPPED'],   /* HOLD: a hold step's record on the floor (build 79) */
  training_status: ['Trained', 'In training', 'Expired'],
  note_chart: ['sections', 'steps'],
  note_pin: ['box', 'arrow', 'free'],
  note_status: ['Open', 'Done', 'Deleted'],
  link_mode: ['Standard', 'Revised'],
  /* contract 1.9 (build 77, spec/example_requests_77.md part 9): the requests */
  /* contract 1.11 (build 78c, spec/example_lists_78c.md part 7): Row added and Row removed, and the six lists, with a copy's batch */
  request_kind: ['Field', 'Step added', 'Step retired', 'Step moved', 'Steps clubbed', 'Step split', 'Section added', 'Section retired', 'Section moved', 'Row added', 'Row removed', 'Note added', 'Note done'],   /* 1.19 (build 94): a copy's notes */
  request_table: ['steps', 'sections', 'sops', 'sop_revisions', 'values_needed', 'safety_items', 'materials', 'tools', 'worked_examples', 'ref_tables', 'pictures', 'chart_notes'],   /* 1.19 */
  request_status: ['Open', 'Accepted', 'Declined', 'Live', 'Waiting']
};
if (typeof module !== 'undefined') module.exports = SETS;
