/* Build 81 (S6, the reports; REPORTS_S6.md part 4.6): the smallest writer of an Excel workbook with real named tables, made in the browser
   (the Builder carries no Excel library: SheetJS's free build writes no tables, ExcelJS is about 1 MB). Answer key tests/golden68.js.
     xlsxBook(sheets) → Uint8Array of the .xlsx file. sheets: [{ name, table, cols: [{ name, type: 'text' | 'number' | 'date', total: 'sum' |
       null }], rows: [[value, ...]] }]. One real Excel table per sheet (the name given, the style TableStyleMedium2, filter arrows on the
       header row) with Excel's own Total Row (SUBTOTAL 109 on the columns marked sum; the first column says Total); no frozen panes, no
       merged cells, no formula in the data, no colour beyond the table style. A date (YYYY-MM-DD) is an Excel date shown as 10 Dec 2026; a
       number is a number; a text is text (serials and step numbers stay text: 3.10). A sheet with no row keeps one empty row (a table
       needs one).
     xlsxCrc32(bytes), xlsxCol(n) (1 → A, 27 → AA, 28 → AB), xlsxDate('YYYY-MM-DD') → the Excel day number
   The zip is stored (no compression): the file stays small for a report. Classic script (global ENGINE_XLSX); module in Node. */
const ENGINE_XLSX = (function () {
  let TABLE = null;
  function xlsxCrc32(bytes) {
    if (!TABLE) { TABLE = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) { c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; } TABLE.push(c >>> 0); } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) { c = TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function xlsxCol(n) { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function xlsxDate(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
    if (!m) { return null; }
    return (Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(1899, 11, 30)) / 86400000;
  }
  const utf8 = s => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')));
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  /* a column name inside a structured reference: ' [ ] # escaped with ' */
  const ref = s => String(s).replace(/(['\[\]#])/g, "'$1");

  function zip(files) {
    const parts = [], dir = [];
    let off = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const f of files) {
      const name = utf8(f.name), data = f.data, crc = xlsxCrc32(data);
      const head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(Uint8Array.from(head), name, data);
      dir.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), name);
      off += head.length + name.length + data.length;
    }
    let dsize = 0;
    for (let i = 0; i < dir.length; i += 2) { parts.push(Uint8Array.from(dir[i]), dir[i + 1]); dsize += dir[i].length + dir[i + 1].length; }
    parts.push(Uint8Array.from([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(dsize), u32(off), u16(0))));
    const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  function cell(ref0, v, type) {
    if (v === null || v === undefined || v === '') { return ''; }
    if (type === 'date') { const d = xlsxDate(v); if (d !== null) { return '<c r="' + ref0 + '" s="1"><v>' + d + '</v></c>'; } }
    if (type === 'number' && typeof v === 'number' && isFinite(v)) { return '<c r="' + ref0 + '"><v>' + v + '</v></c>'; }
    return '<c r="' + ref0 + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + '</t></is></c>';
  }
  function xlsxBook(sheets) {
    const files = [];
    const add = (name, s) => files.push({ name: name, data: utf8(s) });
    const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
    add('[Content_Types].xml', XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/tables/table' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>').join('') + '</Types>');
    add('_rels/.rels', XML + '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    add('xl/workbook.xml', XML + '<workbook xmlns="' + NS + '" xmlns:r="' + R + '"><bookViews><workbookView/></bookViews><sheets>' +
      sheets.map((s, i) => '<sheet name="' + x(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>');
    add('xl/_rels/workbook.xml.rels', XML + '<Relationships xmlns="' + PR + '">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>');
    add('xl/styles.xml', XML + '<styleSheet xmlns="' + NS + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="d mmm yyyy"/></numFmts>' +
      '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    sheets.forEach(function (s, i) {
      const n = s.cols.length, last = xlsxCol(n), rows = s.rows.length ? s.rows : [s.cols.map(() => null)];
      const hasTotal = s.cols.some(c => c.total === 'sum');
      const end = 1 + rows.length + (hasTotal ? 1 : 0);
      let body = '<row r="1">' + s.cols.map((c, j) => cell(xlsxCol(j + 1) + '1', c.name, 'text')).join('') + '</row>';
      rows.forEach(function (r, k) { body += '<row r="' + (k + 2) + '">' + s.cols.map((c, j) => cell(xlsxCol(j + 1) + (k + 2), r[j], c.type)).join('') + '</row>'; });
      if (hasTotal) {
        const tr = end;
        body += '<row r="' + tr + '">' + s.cols.map(function (c, j) {
          const a = xlsxCol(j + 1) + tr;
          if (j === 0) { return '<c r="' + a + '" t="inlineStr"><is><t>Total</t></is></c>'; }
          if (c.total !== 'sum') { return ''; }
          const v = s.rows.reduce((m, r) => m + (typeof r[j] === 'number' ? r[j] : 0), 0);
          return '<c r="' + a + '"><f>SUBTOTAL(109,' + x(s.table) + '[' + x(ref(c.name)) + '])</f><v>' + v + '</v></c>';
        }).join('') + '</row>';
      }
      const widths = s.cols.map((c, j) => Math.min(60, Math.max(8, String(c.name).length + 4, ...s.rows.map(r => (r[j] === null || r[j] === undefined ? 0 : String(r[j]).length + 2)))));
      add('xl/worksheets/sheet' + (i + 1) + '.xml', XML + '<worksheet xmlns="' + NS + '" xmlns:r="' + R + '"><dimension ref="A1:' + last + end + '"/><sheetViews><sheetView workbookViewId="0"' + (i === 0 ? ' tabSelected="1"' : '') + '/></sheetViews>' +
        '<cols>' + widths.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' +
        '<sheetData>' + body + '</sheetData><tableParts count="1"><tablePart r:id="rId1"/></tableParts></worksheet>');
      add('xl/worksheets/_rels/sheet' + (i + 1) + '.xml.rels', XML + '<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + R + '/table" Target="../tables/table' + (i + 1) + '.xml"/></Relationships>');
      const dataEnd = 1 + rows.length;
      add('xl/tables/table' + (i + 1) + '.xml', XML + '<table xmlns="' + NS + '" id="' + (i + 1) + '" name="' + x(s.table) + '" displayName="' + x(s.table) + '" ref="A1:' + last + end + '"' +
        (hasTotal ? ' totalsRowCount="1"' : ' totalsRowShown="0"') + '><autoFilter ref="A1:' + last + dataEnd + '"/><tableColumns count="' + n + '">' +
        s.cols.map((c, j) => '<tableColumn id="' + (j + 1) + '" name="' + x(c.name) + '"' + (hasTotal && j === 0 ? ' totalsRowLabel="Total"' : '') + (hasTotal && c.total === 'sum' && j > 0 ? ' totalsRowFunction="sum"' : '') + '/>').join('') +
        '</tableColumns><tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>');
    });
    return zip(files);
  }
  return { xlsxBook, xlsxCrc32, xlsxCol, xlsxDate };
})();
if (typeof module !== 'undefined') module.exports = ENGINE_XLSX;
