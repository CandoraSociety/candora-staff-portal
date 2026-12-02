import JSZip from 'jszip';

export const formatMoney = (value) =>
  new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(value) || 0);

export const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

const tags = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));

const colIndex = (ref) => {
  const letters = String(ref || '').replace(/[^A-Za-z]/g, '').toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

const colLetter = (index) => {
  let s = '';
  let n = index + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

const toNumber = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const negative = /^\(.*\)$/.test(raw);
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return negative ? -Math.abs(num) : num;
};

async function readSharedStrings(zip) {
  const file = zip.file('xl/sharedStrings.xml');
  if (!file) return [];
  const doc = new DOMParser().parseFromString(await file.async('string'), 'application/xml');
  return tags(doc, 'si').map((si) => tags(si, 't').map((t) => t.textContent).join(''));
}

// Reads the first sheet of an .xlsx workbook into plain rows of cell values.
export async function readWorkbookRows(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const sheets = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort();
  if (!sheets.length) {
    throw new Error('This does not look like an Excel workbook. Save it as .xlsx and try again.');
  }
  const shared = await readSharedStrings(zip);
  let best = null;
  for (const sheetName of sheets) {
    const rows = parseSheet(await zip.file(sheetName).async('string'), shared);
    const score = rows.reduce(
      (sum, row) => sum + row.filter((cell) => toNumber(cell) !== null).length,
      0,
    );
    if (!best || score > best.score) best = { rows, score };
  }
  return best.rows;
}

function parseSheet(xml, shared) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const rows = [];

  tags(doc, 'row').forEach((row) => {
    const cells = [];
    tags(row, 'c').forEach((cell) => {
      const index = colIndex(cell.getAttribute('r'));
      const type = cell.getAttribute('t');
      let value = '';
      if (type === 'inlineStr') {
        value = tags(cell, 't').map((t) => t.textContent).join('');
      } else {
        const v = tags(cell, 'v')[0];
        value = v ? v.textContent : '';
        if (type === 's') value = shared[Number(value)] ?? '';
      }
      cells[index >= 0 ? index : cells.length] = String(value ?? '').trim();
    });
    for (let i = 0; i < cells.length; i += 1) if (cells[i] === undefined) cells[i] = '';
    rows.push(cells);
  });

  return rows;
}

const HEADER_NAME = /desc|item|line|name|expense|particular|detail|account/i;
const HEADER_AMOUNT = /amount|budget|total|cost|value|requested|allocat|price/i;
const HEADER_CATEGORY = /categ|type|class|program|department/i;
const TOTAL_ROW = /^(grand\s+)?(sub)?total\b/i;

// Turns raw spreadsheet rows into budget sections and line items, reading the
// header row for the name/amount/category columns and treating text-only rows
// as section headings.
export function parseBudgetRows(rows) {
  const usable = (rows || []).filter((row) => row.some((cell) => String(cell).trim() !== ''));
  if (!usable.length) return { sections: [], lines: [] };

  const headerIndex = usable.findIndex((row) => {
    const texts = row.filter((cell) => String(cell).trim() !== '');
    return texts.length >= 2 && row.some((cell) => HEADER_AMOUNT.test(String(cell)));
  });

  let nameCol = 0;
  let amountCol = -1;
  let categoryCol = -1;
  let startIndex = 0;

  if (headerIndex >= 0) {
    const header = usable[headerIndex];
    const foundName = header.findIndex((cell) => HEADER_NAME.test(String(cell)));
    const foundAmount = header.findIndex((cell) => HEADER_AMOUNT.test(String(cell)));
    const foundCategory = header.findIndex((cell) => HEADER_CATEGORY.test(String(cell)));
    if (foundName >= 0) nameCol = foundName;
    if (foundAmount >= 0) amountCol = foundAmount;
    if (foundCategory >= 0 && foundCategory !== nameCol) categoryCol = foundCategory;
    startIndex = headerIndex + 1;
  }

  const dataRows = usable.slice(startIndex);

  if (amountCol < 0) {
    const counts = {};
    dataRows.forEach((row) =>
      row.forEach((cell, index) => {
        if (toNumber(cell) !== null) counts[index] = (counts[index] || 0) + 1;
      }),
    );
    const best = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    amountCol = best !== undefined ? Number(best) : -1;
  }

  const sections = [];
  const lines = [];
  let current = null;

  const ensureSection = (label) => {
    const clean = String(label || '').trim();
    const existing = sections.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const section = { id: newId(), name: clean || 'General', display_order: sections.length };
    sections.push(section);
    return section;
  };

  dataRows.forEach((row) => {
    const name = String(row[nameCol] ?? '').trim();
    const category = categoryCol >= 0 ? String(row[categoryCol] ?? '').trim() : '';

    let amount = amountCol >= 0 ? toNumber(row[amountCol]) : null;
    if (amount === null) {
      const fallback = row.find((cell) => toNumber(cell) !== null);
      amount = fallback !== undefined ? toNumber(fallback) : null;
    }

    if (!name && amount === null) return;

    if (amount === null) {
      const label = name || String(row.find((cell) => String(cell).trim() !== '') || '').trim();
      if (label) current = ensureSection(label);
      return;
    }

    if (!name) return;
    if (TOTAL_ROW.test(name) && !category) return;

    const section = current || ensureSection('General');
    lines.push({
      id: newId(),
      section_id: section.id,
      name,
      category,
      amount: Math.round(amount * 100) / 100,
    });
  });

  return { sections, lines };
}

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const cellXml = (ref, value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
  if (value === null || value === undefined || value === '') return '';
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
};

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;

const WORKBOOK = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Budget" sheetId="1" r:id="rId1"/></sheets></workbook>`;

const WORKBOOK_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`;

const budgetRows = (budget) => {
  const sections = [...(budget.sections || [])].sort(
    (a, b) => (a.display_order || 0) - (b.display_order || 0),
  );
  const lines = budget.lines || [];
  const rows = [[`${budget.name}${budget.fiscal_year ? ` — ${budget.fiscal_year}` : ''}`], ['Section', 'Line item', 'Category', 'Amount']];

  sections.forEach((section) => {
    const sectionLines = lines.filter((line) => line.section_id === section.id);
    if (!sectionLines.length) return;
    rows.push([section.name]);
    sectionLines.forEach((line) => rows.push([section.name, line.name, line.category || '', Number(line.amount) || 0]));
    rows.push([`${section.name} total`, '', '', sectionLines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0)]);
  });

  const unassigned = lines.filter((line) => !sections.some((section) => section.id === line.section_id));
  unassigned.forEach((line) => rows.push(['General', line.name, line.category || '', Number(line.amount) || 0]));

  rows.push(['', '', 'Total', lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0)]);
  return rows;
};

// Builds a real .xlsx workbook from a budget and downloads it.
export async function downloadBudgetWorkbook(budget) {
  const rows = budgetRows(budget);
  const sheetRows = rows
    .map(
      (row, r) =>
        `<row r="${r + 1}">${row
          .map((value, c) => cellXml(`${colLetter(c)}${r + 1}`, value))
          .join('')}</row>`,
    )
    .join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="2" width="46" customWidth="1"/><col min="3" max="3" width="24" customWidth="1"/><col min="4" max="4" width="16" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData></worksheet>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', CONTENT_TYPES);
  zip.file('_rels/.rels', ROOT_RELS);
  zip.file('xl/workbook.xml', WORKBOOK);
  zip.file('xl/_rels/workbook.xml.rels', WORKBOOK_RELS);
  zip.file('xl/styles.xml', STYLES);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${String(budget.name || 'budget').replace(/[^a-z0-9 _-]/gi, '').trim() || 'budget'}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}