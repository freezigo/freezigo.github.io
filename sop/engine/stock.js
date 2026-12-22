/* Build 88b (spec/example_items_88b.md; FROM_UI_CHAT_18DEC parts 2 and 4; FROM_UI_CHAT_14DEC section 1): the item list, the BOM check and
   the stock entries to put in ERP. Answer key tests/golden90.js.
     itemOf(items, code)              the item of that code (case and spaces ignored), or null
     itemLabel(item)                  "CODE · name · unit", " · switched off" when active is false
     itemFind(items, text, max)       the items whose code or name holds every word typed; switched-on first, then by code; at most max
     bomCheck(materials, bom, items, sopId, rev)  the one BOM "to check" line of To release (never blocks a release), or null
     pmStockRows(entries)             the Work orders page's "Stock entries to put in ERP" rows (public.sop_stock_entries()), oldest first
     pmEnteredCheck(ref)              "Entered by hand": '' when the ERPNext voucher is right, else the plain reason
     pmUsedTotals(given)              96: the Used today report's table a, total per item code (no item code: per material, never left out)
     pmUsedBook(report, meta)         96: the sheets of its Excel download, each a named table
   Build 96 (FROM_UI_CHAT_22DEC part 4): pmStockRows, pmEnteredCheck and pmPutLink stay for the record; no page uses them (no request to
   anyone to change ERP stock).
   The item list and the BOM are the ERP's daily copies (public.erp_item_copy, public.erp_bom_copy) or a file loaded on the PC; the app
   keeps working with neither (Vishal 14 Dec 2026: the app stays independent of ERPNext). Classic script (global ENGINE_STOCK); module in Node. */
const ENGINE_STOCK = (function () {
  const norm = v => String(v === null || v === undefined ? '' : v).trim().toUpperCase();
  const empty = v => v === null || v === undefined || String(v).trim() === '';

  function itemOf(items, code) {
    if (!Array.isArray(items) || empty(code)) { return null; }
    const k = norm(code);
    return items.find(i => norm(i.item_code) === k) || null;
  }
  function itemLabel(item) {
    if (!item) { return ''; }
    return [item.item_code, item.item_name, item.unit].filter(x => !empty(x)).join(' · ') + (item.active === false ? ' · switched off' : '');
  }
  function itemFind(items, text, max) {
    if (!Array.isArray(items)) { return []; }
    const words = String(text || '').toLowerCase().split(/\s+/).filter(Boolean);
    const hit = i => { const t = (String(i.item_code || '') + ' ' + String(i.item_name || '')).toLowerCase(); return words.every(w => t.indexOf(w) >= 0); };
    return items.filter(hit).sort((a, b) => ((a.active === false) - (b.active === false)) || String(a.item_code).localeCompare(String(b.item_code)))
      .slice(0, max || 20);
  }

  /* units: the SOP's words and the ERPNext stock unit compared by these groups */
  const UNIT = [[/^(m|mtr|mtrs|meter|meters|metre|metres)$/i, 'm'], [/^(kg|kgs|kilo|kilogram|kilograms)$/i, 'kg'], [/^(l|ltr|ltrs|litre|litres|liter|liters)$/i, 'l'],
    [/^(no|nos|no\.|nos\.|pc|pcs|piece|pieces|unit|units|each|ea|number)$/i, 'nos'], [/^(set|sets)$/i, 'set'], [/^(roll|rolls)$/i, 'roll'], [/^(g|gm|gms|gram|grams)$/i, 'g'],
    [/^(mm)$/i, 'mm'], [/^(can|cans)$/i, 'can'], [/^(spool|spools)$/i, 'spool']];
  const unitOf = u => { const s = String(u || '').trim(); if (!s) { return ''; } const g = UNIT.find(x => x[0].test(s)); return g ? g[1] : s.toLowerCase(); };
  /* a quantity typed in the SOP: "13.2 m", "1 set", "2 nos" → { n, unit }; words ("as required", "2 per shift") → null */
  function qtyOf(text) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*([A-Za-z.]+)?\s*$/.exec(String(text || ''));
    return m ? { n: Number(m[1]), unit: m[2] || '' } : null;
  }
  /* the same job: a different item in the BOM and in the SOP for one of these jobs (FROM_UI_CHAT_14DEC 1 b: Argon in the BOM, nitrogen in
     the SOP) (guess 486) */
  const JOBS = [/\b(argon|nitrogen|co2|gas)\b/i, /\b(wire|filler)\b/i, /\b(tape)\b/i, /\b(cloth|rag)\b/i, /\b(coat|paint|primer)\b/i, /\b(sealant|sr998|silicone)\b/i];
  const jobOf = name => JOBS.findIndex(j => j.test(String(name || '')));

  function bomCheck(materials, bom, items, sopId, rev) {
    const line = (text, list) => ({ what: 'bom', where: '', text: text, items: list });
    if (!Array.isArray(items) || !items.length) { return line('BOM check: no item list (Copy now, or load the list from a file)', []); }
    const rows = (bom || []).filter(b => b.for_sop === sopId).sort((a, b) => Number(a.row_no) - Number(b.row_no));
    if (!rows.length) { return line('BOM check: no BOM in the BOM copy names ' + sopId, []); }
    const mats = (materials || []).filter(m => m.sop_id === sopId && m.rev === rev).sort((a, b) => Number(a.sr) - Number(b.sr));
    const name = m => 'M-' + m.sr + ' ' + String(m.material || '').trim() + (empty(m.item_code) ? '' : ' (' + norm(m.item_code) + ')');
    const inSop = {}; mats.forEach(m => { if (!empty(m.item_code)) { inSop[norm(m.item_code)] = true; } });
    const bomOnly = rows.filter(b => !inSop[norm(b.item_code)]);
    const used = {};
    const out = [];
    for (const m of mats) {
      const stocked = m.store_kind === 'Tank part' || m.store_kind === 'Floor stock';
      if (empty(m.item_code)) { if (stocked) { out.push(name(m) + ': no item code'); } continue; }
      const it = itemOf(items, m.item_code);
      if (!it) { out.push(name(m) + ': not on the item list'); }
      else if (it.active === false) { out.push(name(m) + ': switched off in ERPNext'); }
      const b = rows.find(r => norm(r.item_code) === norm(m.item_code));
      if (!b) {
        const j = jobOf(m.material);
        const pair = j >= 0 ? bomOnly.find(r => !used[r.row_no] && jobOf(r.item_name) === j) : null;
        if (pair) { used[pair.row_no] = true; out.push(name(m) + ': a different item for the same job: the BOM has ' + norm(pair.item_code) + ' ' + pair.item_name); }
        else { out.push(name(m) + ': in the SOP, not in the BOM'); }
        continue;
      }
      const q = qtyOf(m.qty);
      if (!q) { continue; }
      const su = unitOf(q.unit), bu = unitOf(b.unit);
      const said = 'the SOP ' + String(m.qty).trim() + ', the BOM ' + b.qty + ' ' + b.unit;
      if (su && bu && su !== bu) { out.push(name(m) + ': unit differs: ' + said); }
      else if (Math.abs(q.n - Number(b.qty)) > 1e-9) { out.push(name(m) + ': quantity differs: ' + said); }
    }
    bomOnly.filter(b => !used[b.row_no]).forEach(b => out.push(norm(b.item_code) + ' ' + b.item_name + ' (' + b.qty + ' ' + b.unit + '): in the BOM, not in the SOP'));
    if (!out.length) { return null; }
    return line('BOM check: ' + out.length + ' to check (never blocks a release)', out);
  }

  /* itemsFromText(text) → the item list of a file (build 88b, 14DEC 1 a: no ERP): a CSV with a header holding item_code (and item_name,
     unit, active), or a JSON list; a blank code dropped; active is false only for false, no, n or 0. Not a list: null */
  function itemsFromText(text) {
    const s = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!s) { return null; }
    const off = v => /^(false|no|n|0)$/i.test(String(v === undefined || v === null ? '' : v).trim());
    const mk = o => ({ item_code: String(o.item_code || '').trim(), item_name: String(o.item_name || '').trim(), unit: String(o.unit || '').trim(), active: !off(o.active) });
    if (s.charAt(0) === '[') {
      let a = null; try { a = JSON.parse(s); } catch (e) { return null; }
      return Array.isArray(a) ? a.map(mk).filter(i => i.item_code) : null;
    }
    const cells = line => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') { q = false; } else { cur += ch; } }
      else if (ch === '"') { q = true; } else if (ch === ',') { out.push(cur); cur = ''; } else { cur += ch; } } out.push(cur); return out; };
    const lines = s.split(/\r?\n/).filter(l => l.trim());
    const head = cells(lines[0]).map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    if (head.indexOf('item_code') < 0) { return null; }
    return lines.slice(1).map(l => { const c = cells(l), o = {}; head.forEach((h, i) => { o[h] = c[i]; }); return mk(o); }).filter(i => i.item_code);
  }

  /* the stock entries waiting (public.sop_stock_entries(): Raj, Samrat or Vishal only), oldest first */
  function pmStockRows(entries) {
    if (!Array.isArray(entries)) { return []; }
    const part = p => 'M-' + p.sr + ' ' + p.material + (empty(p.qty) ? '' : ' · ' + p.qty) + ' · ' + (empty(p.item_code) ? 'no item code' : p.item_code);
    return entries.slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).map(e => ({ kind: e.kind, wo_id: e.wo_id, section: e.section === undefined ? null : e.section, serial: e.serial,
      what: e.kind === 'issue' ? 'Parts given for section ' + e.section : 'Tank taken in by the store', who: e.who, at: e.at, parts: (e.parts || []).map(part) }));
  }
  function pmEnteredCheck(ref) {
    const s = String(ref || '').trim();
    if (!s) { return 'Type the ERPNext voucher, as TRF-WEB-1234.'; }
    if (s.length > 40) { return 'The voucher is at most 40 characters.'; }
    if (!/^[A-Za-z0-9][A-Za-z0-9\-\/_. ]*$/.test(s)) { return 'The voucher has letters, digits and dashes only, as TRF-WEB-1234.'; }
    return '';
  }

  /* pmPutLink(home, row) → the ERP's page for one waiting stock entry (build 92; handover\FLOOR_PEOPLE.md part 14 A, ERP w312): Home > Updates,
     Put in stock, the row opened in its side panel (put=issue with wo and section; put=receipt with wo); no row: the page */
  function pmPutLink(home, row) {
    const base = String(home || 'https://freezigo.github.io/').replace(/\/+$/, '') + '/#/approvals';
    if (!row || !row.wo_id) { return base; }
    const kind = row.kind === 'issue' ? 'issue' : 'receipt';
    return base + '?put=' + kind + '&wo=' + encodeURIComponent(row.wo_id) + (kind === 'issue' && row.section != null ? '&section=' + encodeURIComponent(row.section) : '');
  }

  /* ---- build 96 (FROM_UI_CHAT_22DEC part 5): the Used today report for the stock manager (public.sop_report_used) ---- */
  /* a quantity as the SOP writes it ("1 set", "16 m", "about 2.5 kg"): { n, unit, about } when it starts with a number, else null */
  function qtyOf(q) {
    const m = /^\s*(about\s+)?(\d+(?:\.\d+)?)\s*(.*?)\s*$/i.exec(String(q === null || q === undefined ? '' : q));
    return m ? { n: Number(m[2]), unit: m[3], about: !!m[1] } : null;
  }
  const NO_CODE = 'No item code';
  /* pmUsedTotals(given) → table a: one row per item code (a material with no item code: one row per material, "No item code", never left
     out); the total summed when every quantity is a number with the same unit ("about" kept), else each quantity with how many times; the
     number of tanks; item codes in order, "No item code" rows last, by material */
  function pmUsedTotals(given) {
    const groups = new Map();
    for (const r of given || []) {
      const code = empty(r.item_code) ? null : String(r.item_code).trim();
      const k = code ? 'C|' + norm(code) : 'M|' + String(r.material || '').trim().toLowerCase();
      if (!groups.has(k)) { groups.set(k, { code: code, materials: [], qtys: [], tanks: new Set() }); }
      const g = groups.get(k);
      const mat = String(r.material || '').trim();
      if (mat && g.materials.indexOf(mat) < 0) { g.materials.push(mat); }
      g.qtys.push(empty(r.qty) ? '' : String(r.qty).trim());
      g.tanks.add(r.wo_id || r.serial);
    }
    const out = [];
    groups.forEach(function (g) {
      const p = g.qtys.map(qtyOf);
      let total;
      if (p.length && p.every(x => x && x.unit.toLowerCase() === p[0].unit.toLowerCase())) {
        const sum = Math.round(p.reduce((a, x) => a + x.n, 0) * 1000) / 1000;
        total = (p.some(x => x.about) ? 'about ' : '') + String(sum) + (p[0].unit ? ' ' + p[0].unit : '');
      } else {
        const count = new Map();
        g.qtys.forEach(q => { const t = q || 'no quantity in the SOP'; count.set(t, (count.get(t) || 0) + 1); });
        total = Array.from(count.entries()).map(e => e[1] + ' × ' + e[0]).join('; ');
      }
      out.push({ item_code: g.code || NO_CODE, material: g.materials.join(' / '), total: total, tanks: g.tanks.size });
    });
    return out.sort(function (a, b) {
      const na = a.item_code === NO_CODE ? 1 : 0, nb = b.item_code === NO_CODE ? 1 : 0;
      if (na !== nb) { return na - nb; }
      const ka = na ? a.material.toLowerCase() : norm(a.item_code), kb = nb ? b.material.toLowerCase() : norm(b.item_code);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }
  /* pmUsedBook(report, meta) → the sheets of the Excel download (engine/xlsx.js xlsxBook): the day, table a, table b, table c, each a named
     table with filter arrows (project rule: real named tables, no frozen panes) */
  function pmUsedBook(rep, meta) {
    rep = rep || {}; meta = meta || {};
    const t = v => (v === null || v === undefined ? '' : String(v));
    const T = pmUsedTotals(rep.given || []);
    return [
      { name: 'Day', table: 'tUsedDay', cols: [{ name: 'Field', type: 'text' }, { name: 'Value', type: 'text' }],
        rows: [['Day', t(rep.day)], ['Made by', t(meta.made_by)], ['Made at', t(meta.made_at)], ['Builder build', t(meta.build)], ['Test work orders', 'left out']] },
      { name: 'Parts given', table: 'tUsedTotals', cols: [{ name: 'Item code', type: 'text' }, { name: 'Material', type: 'text' }, { name: 'Total quantity', type: 'text' }, { name: 'Tanks', type: 'number' }],
        rows: T.map(r => [r.item_code, r.material, r.total, r.tanks]) },
      { name: 'Parts by tank', table: 'tUsedByTank', cols: ['Serial', 'Work order', 'SOP', 'Revision', 'Section', 'Item code', 'Material', 'Quantity', 'Given by', 'Time'].map(n => ({ name: n, type: 'text' })),
        rows: (rep.given || []).map(r => [t(r.serial), t(r.wo_id), t(r.sop_id), t(r.rev), t(r.section) + (r.section_name ? ' ' + r.section_name : ''), empty(r.item_code) ? NO_CODE : String(r.item_code).trim(),
          t(r.material), t(r.qty), t(r.given_by), t(r.at)]) },
      { name: 'Tanks taken in', table: 'tUsedTakenIn', cols: ['Serial', 'Work order', 'SOP', 'Accepted by', 'Time', 'Store place'].map(n => ({ name: n, type: 'text' })),
        rows: (rep.taken || []).map(r => [t(r.serial), t(r.wo_id), t(r.sop_id), t(r.accepted_by), t(r.at), t(r.place)]) }];
  }

  return { itemOf, itemLabel, itemFind, itemsFromText, bomCheck, pmStockRows, pmEnteredCheck, pmPutLink, pmUsedTotals, pmUsedBook };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_STOCK;
