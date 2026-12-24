import { DayRecord, ORDER_UNITS, SHOPS } from '../types/farmio';
import { ConsolidatedMatrix } from './farmioMatrix';

function escapeXml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(indexZeroBased: number): string {
  let n = indexZeroBased;
  let letter = '';
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLength);
  let pos = 0;
  for (const p of localParts) {
    result.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    result.set(p, pos);
    pos += p.length;
  }
  result.set(eocd, pos);
  return result;
}

/**
 * Styles:
 * 0 - Default
 * 1 - Title (Bold 15pt green)
 * 2 - Meta subtitle
 * 3 - Table Header (White bold on #1B6B3A)
 * 4 - Veg text (white bg)
 * 5 - Number cell (white bg, center)
 * 6 - Zebra veg text (#F2F7F3)
 * 7 - Zebra number cell (#F2F7F3, center)
 * 8 - Row Total cell (bold #E6F4EB, center)
 * 9 - Grand Total Label (bold #D9ECE0, left)
 * 10 - Grand Total Value (bold #D9ECE0, center)
 * 11 - Section Divider Header (bold white on #14532D)
 * 12 - Total Header Col (bold white on #14532D)
 * 13 - Dispatch Note banner (italic/medium #142319 on #F2F7F3)
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="7">
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF142319"/></font>
    <font><b/><sz val="15"/><name val="Calibri"/><color rgb="FF1B6B3A"/></font>
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF4B5E50"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF142319"/></font>
    <font><b/><sz val="9"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><i/><sz val="10"/><name val="Calibri"/><color rgb="FF142319"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B6B3A"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2F7F3"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6F4EB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD9ECE0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF14532D"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFB8CBBF"/></left>
      <right style="thin"><color rgb="FFB8CBBF"/></right>
      <top style="thin"><color rgb="FFB8CBBF"/></top>
      <bottom style="thin"><color rgb="FFB8CBBF"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="14">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function cellStr(ref: string, text: string, style: number): string {
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t>${escapeXml(text)}</t></is></c>`;
}

function cellNum(ref: string, num: number, style: number): string {
  return `<c r="${ref}" s="${style}"><v>${num}</v></c>`;
}

function cellFormula(ref: string, formula: string, cachedVal: number, style: number): string {
  return `<c r="${ref}" s="${style}"><f>${escapeXml(formula)}</f><v>${cachedVal}</v></c>`;
}

export function buildFarmioXlsxBytes(day: DayRecord, matrix: ConsolidatedMatrix): Uint8Array {
  const totalCols = 3 + SHOPS.length + 1; // #, Vegetable, Unit, 8 shops, Total = 12 cols (A..L)
  const lastCol = colLetter(totalCols - 1);

  const sheetRows: string[] = [];

  // Row 1: Title
  sheetRows.push(
    `<row r="1" ht="27" customHeight="1">${cellStr('A1', 'FARMIO ORDER — Daily Consolidated Master Vegetable Sheet', 1)}</row>`
  );
  // Row 2: Date & Source Metadata
  const metaText = `Order Date: ${day.date}   |   Active Shops: ${matrix.activeShops}/${SHOPS.length}   |   Confirmed Lines: ${matrix.totalLines} (${matrix.manualLines} manual, ${matrix.ocrLines} OCR)   |   Units kept separate (Box / KG / PCS)`;
  sheetRows.push(`<row r="2" ht="18" customHeight="1">${cellStr('A2', metaText, 2)}</row>`);
  // Row 3: Dispatch Notes
  const noteText = `Dispatch Notes: ${day.dayNote?.trim() ? day.dayNote.trim() : '—'}`;
  sheetRows.push(`<row r="3" ht="20" customHeight="1">${cellStr('A3', noteText, 13)}</row>`);
  // Row 4: Blank spacer
  sheetRows.push('<row r="4" ht="8" customHeight="1"/>');

  // Row 5: Table headers (repeated on printed pages via _xlnm.Print_Titles)
  const headers = ['#', 'Vegetable', 'Unit', ...SHOPS, 'Row Total'];
  const headerCells = headers
    .map((h, i) => cellStr(`${colLetter(i)}5`, h, i === totalCols - 1 ? 12 : 3))
    .join('');
  sheetRows.push(`<row r="5" ht="26" customHeight="1">${headerCells}</row>`);

  const firstDataRow = 6;
  matrix.rows.forEach((row, idx) => {
    const r = firstDataRow + idx;
    const isAlt = idx % 2 === 1;
    const nameStyle = isAlt ? 6 : 4;
    const numStyle = isAlt ? 7 : 5;
    const label = row.malayalamName ? `${row.vegetable} (${row.malayalamName})` : row.vegetable;

    const cells: string[] = [
      cellNum(`A${r}`, idx + 1, numStyle),
      cellStr(`B${r}`, label, nameStyle),
      cellStr(`C${r}`, row.unit, numStyle),
    ];

    SHOPS.forEach((shop, sIdx) => {
      const val = row.quantities[shop];
      const ref = `${colLetter(3 + sIdx)}${r}`;
      if (val > 0) {
        cells.push(cellNum(ref, val, numStyle));
      } else {
        cells.push(cellStr(ref, '', numStyle));
      }
    });

    const sumStart = `${colLetter(3)}${r}`;
    const sumEnd = `${colLetter(3 + SHOPS.length - 1)}${r}`;
    cells.push(cellFormula(`${lastCol}${r}`, `SUM(${sumStart}:${sumEnd})`, row.total, 8));

    sheetRows.push(`<row r="${r}" ht="20" customHeight="1">${cells.join('')}</row>`);
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + matrix.rows.length - 1);
  const sectionRow = firstDataRow + matrix.rows.length + 1;

  // Spacer before Grand Total section
  sheetRows.push(`<row r="${sectionRow - 1}" ht="8" customHeight="1"/>`);

  // Grand Total Section header banner
  const gtBannerCells: string[] = [
    cellStr(`A${sectionRow}`, 'GRAND TOTAL SECTION — SEPARATE BY UNIT (BOX, KG, PCS)', 11),
  ];
  for (let i = 1; i < totalCols; i++) {
    gtBannerCells.push(cellStr(`${colLetter(i)}${sectionRow}`, '', 11));
  }
  sheetRows.push(`<row r="${sectionRow}" ht="20" customHeight="1">${gtBannerCells.join('')}</row>`);

  // Separate Grand Total rows per unit using real Excel SUMIF formulas
  ORDER_UNITS.forEach((unit, uIdx) => {
    const r = sectionRow + 1 + uIdx;
    const cells: string[] = [
      cellStr(`A${r}`, '', 9),
      cellStr(`B${r}`, `Grand Total — ${unit}`, 9),
      cellStr(`C${r}`, unit, 10),
    ];

    SHOPS.forEach((shop, sIdx) => {
      const col = colLetter(3 + sIdx);
      const cached = matrix.unitTotals[unit].byShop[shop];
      const formula = `SUMIF($C$${firstDataRow}:$C$${lastDataRow},"${unit}",${col}$${firstDataRow}:${col}$${lastDataRow})`;
      cells.push(cellFormula(`${col}${r}`, formula, cached, 10));
    });

    const sumFormula = `SUMIF($C$${firstDataRow}:$C$${lastDataRow},"${unit}",$${lastCol}$${firstDataRow}:$${lastCol}$${lastDataRow})`;
    cells.push(cellFormula(`${lastCol}${r}`, sumFormula, matrix.unitTotals[unit].grand, 10));

    sheetRows.push(`<row r="${r}" ht="21" customHeight="1">${cells.join('')}</row>`);
  });

  // Signature block at bottom for A4 printed dispatch sheet
  const sigRow = sectionRow + 1 + ORDER_UNITS.length + 2;
  sheetRows.push(
    `<row r="${sigRow}" ht="20" customHeight="1">${cellStr(`A${sigRow}`, 'Prepared by: _____________________', 2)}${cellStr(`E${sigRow}`, 'Packed / Checked by: _____________________', 2)}${cellStr(`I${sigRow}`, 'Dispatch Driver: _____________________', 2)}</row>`
  );

  // Column widths tuned for A4 landscape fit
  const colWidths = [
    4.5, // #
    24, // Vegetable
    7, // Unit
    ...SHOPS.map(() => 10.5),
    11, // Row Total
  ];
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="19"/>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <mergeCells count="4">
    <mergeCell ref="A1:${lastCol}1"/>
    <mergeCell ref="A2:${lastCol}2"/>
    <mergeCell ref="A3:${lastCol}3"/>
    <mergeCell ref="A${sectionRow}:${lastCol}${sectionRow}"/>
  </mergeCells>
  <pageMargins left="0.28" right="0.28" top="0.35" bottom="0.35" header="0.18" footer="0.18"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
</worksheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const sheetName = `Orders ${day.date}`;
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
  <definedNames>
    <definedName name="_xlnm.Print_Titles" localSheetId="0">'${escapeXml(sheetName)}'!$1:$5</definedName>
  </definedNames>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: STYLES_XML },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}

export function createFarmioXlsxFile(day: DayRecord, matrix: ConsolidatedMatrix): File {
  const bytes = buildFarmioXlsxBytes(day, matrix);
  const blob = new Blob(
    [bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
    {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }
  );
  return new File([blob], `FARMIO-ORDER-${day.date}.xlsx`, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function downloadFarmioXlsx(day: DayRecord, matrix: ConsolidatedMatrix): void {
  const file = createFarmioXlsxFile(day, matrix);
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
