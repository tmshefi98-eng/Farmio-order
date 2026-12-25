import { DAILY_SHEET_SHOPS } from '../data/dailyOrderSheet';
import { DayRecord, ORDER_UNITS } from '../types/farmio';
import { DailyOrderSheetData, buildDailyOrderSheet } from './dailyOrderSheet';

function escapeXml(value: string | number): string {
  return String(value)
    // Strip illegal XML 1.0 control characters so Excel never flags the .xlsx as corrupt
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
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
 * Monochrome Black & White styles tuned for crisp single-page A4 Landscape printing:
 * 0 - Default
 * 1 - Title (Bold 13pt black)
 * 2 - Meta subtitle / signature (9pt dark gray)
 * 3 - Table Header (Bold 10pt black on #E5E5E5, medium bottom border)
 * 4 - Veg text (white bg, black text, left-aligned, readable 10pt)
 * 5 - Number / Unit cell (white bg, center)
 * 6 - Zebra veg text (#F5F5F5 bg, black text)
 * 7 - Zebra number / Unit cell (#F5F5F5 bg, center)
 * 8 - Row Total cell (bold black on #EDEDED, center)
 * 9 - Grand Total Label (bold black on #DCDCDC, left)
 * 10 - Grand Total Value (bold black on #DCDCDC, center)
 * 11 - Section Divider Header (bold 9pt white on #262626)
 * 12 - Total Header Col (bold 10pt black on #D4D4D4)
 * 13 - Dispatch Note banner (italic 9.5pt black on #F5F5F5)
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="6">
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF000000"/></font>
    <font><b/><sz val="13"/><name val="Calibri"/><color rgb="FF000000"/></font>
    <font><sz val="9"/><name val="Calibri"/><color rgb="FF262626"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF000000"/></font>
    <font><b/><sz val="9"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>
    <font><i/><sz val="9"/><name val="Calibri"/><color rgb="FF000000"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE5E5E5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F5F5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDCDCDC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF262626"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF595959"/></left>
      <right style="thin"><color rgb="FF595959"/></right>
      <top style="thin"><color rgb="FF595959"/></top>
      <bottom style="thin"><color rgb="FF595959"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF000000"/></left>
      <right style="thin"><color rgb="FF000000"/></right>
      <top style="medium"><color rgb="FF000000"/></top>
      <bottom style="medium"><color rgb="FF000000"/></bottom>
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
    <xf numFmtId="0" fontId="3" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function cellStr(ref: string, text: string, style: number): string {
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t>${escapeXml(text)}</t></is></c>`;
}

function cellNum(ref: string, num: number, style: number): string {
  const safe = Number.isFinite(num) ? num : 0;
  return `<c r="${ref}" s="${style}"><v>${safe}</v></c>`;
}

function cellFormula(ref: string, formula: string, cachedVal: number, style: number): string {
  const safe = Number.isFinite(cachedVal) ? cachedVal : 0;
  return `<c r="${ref}" s="${style}"><f>${escapeXml(formula)}</f><v>${safe}</v></c>`;
}

export function buildFarmioXlsxBytes(
  day: DayRecord,
  sheetData?: DailyOrderSheetData
): Uint8Array {
  const data = sheetData ?? buildDailyOrderSheet(day);
  const shopList = DAILY_SHEET_SHOPS;
  const totalCols = 3 + shopList.length + 1; // #, Vegetable, Unit, 8 shops, Total (12 cols: A..L)
  const lastCol = colLetter(totalCols - 1);

  const sheetRows: string[] = [];

  // Row 1: Compact Title & Date header
  sheetRows.push(
    `<row r="1" ht="20" customHeight="1">${cellStr('A1', `FARMIO ORDER — Daily Order Sheet (${day.date})`, 1)}</row>`
  );
  // Row 2: Metadata & Dispatch Notes (merged across A2:L2)
  const notePart = day.dayNote?.trim() ? `   |   Note: ${day.dayNote.trim()}` : '';
  const metaText = `Shops: ${data.activeShops}/${shopList.length}   |   Orders: ${data.totalLines} (${data.manualLines} manual, ${data.ocrLines} OCR)   |   Units kept separate (Box / KG / PCS)${notePart}`;
  sheetRows.push(`<row r="2" ht="15" customHeight="1">${cellStr('A2', metaText, 2)}</row>`);

  // Row 3: Blank tiny spacer
  sheetRows.push('<row r="3" ht="4" customHeight="1"/>');

  // Row 4: Table Header
  const headers = ['#', 'Vegetable', 'Unit', ...shopList, 'Total'];
  const headerCells = headers
    .map((h, i) => cellStr(`${colLetter(i)}4`, h, i === totalCols - 1 ? 12 : 3))
    .join('');
  sheetRows.push(`<row r="4" ht="18" customHeight="1">${headerCells}</row>`);

  const firstDataRow = 5;
  data.rows.forEach((row, idx) => {
    const r = firstDataRow + idx;
    const isAlt = idx % 2 === 1;
    const nameStyle = isAlt ? 6 : 4;
    const numStyle = isAlt ? 7 : 5;

    // Never abbreviate or alter exact vegetable name
    const cells: string[] = [
      cellNum(`A${r}`, idx + 1, numStyle),
      cellStr(`B${r}`, row.vegetable, nameStyle),
      cellStr(`C${r}`, row.unit, numStyle),
    ];

    shopList.forEach((shop, sIdx) => {
      const val = row.quantities[shop] ?? 0;
      const ref = `${colLetter(3 + sIdx)}${r}`;
      if (val > 0) {
        cells.push(cellNum(ref, val, numStyle));
      } else {
        cells.push(cellStr(ref, '', numStyle));
      }
    });

    const sumStart = `${colLetter(3)}${r}`;
    const sumEnd = `${colLetter(3 + shopList.length - 1)}${r}`;
    cells.push(cellFormula(`${lastCol}${r}`, `SUM(${sumStart}:${sumEnd})`, row.total, 8));

    sheetRows.push(`<row r="${r}" ht="13.5" customHeight="1">${cells.join('')}</row>`);
  });

  const lastDataRow = Math.max(firstDataRow, firstDataRow + data.rows.length - 1);
  const sectionRow = lastDataRow + 1;

  // Grand Total Section Banner
  const gtBannerCells: string[] = [
    cellStr(`A${sectionRow}`, 'GRAND TOTAL BY UNIT (BOX, KG, PCS)', 11),
  ];
  for (let i = 1; i < totalCols; i++) {
    gtBannerCells.push(cellStr(`${colLetter(i)}${sectionRow}`, '', 11));
  }
  sheetRows.push(`<row r="${sectionRow}" ht="15" customHeight="1">${gtBannerCells.join('')}</row>`);

  // Separate Grand Total rows per unit using real Excel SUMIF formulas
  ORDER_UNITS.forEach((unit, uIdx) => {
    const r = sectionRow + 1 + uIdx;
    const cells: string[] = [
      cellStr(`A${r}`, '', 9),
      cellStr(`B${r}`, `Grand Total — ${unit}`, 9),
      cellStr(`C${r}`, unit, 10),
    ];

    shopList.forEach((shop, sIdx) => {
      const col = colLetter(3 + sIdx);
      const cached = data.unitTotals[unit].byShop[shop] ?? 0;
      const formula = `SUMIF($C$${firstDataRow}:$C$${lastDataRow},"${unit}",${col}$${firstDataRow}:${col}$${lastDataRow})`;
      cells.push(cellFormula(`${col}${r}`, formula, cached, 10));
    });

    const sumFormula = `SUMIF($C$${firstDataRow}:$C$${lastDataRow},"${unit}",$${lastCol}$${firstDataRow}:$${lastCol}$${lastDataRow})`;
    cells.push(cellFormula(`${lastCol}${r}`, sumFormula, data.unitTotals[unit].grand, 10));

    sheetRows.push(`<row r="${r}" ht="15" customHeight="1">${cells.join('')}</row>`);
  });

  // Compact Signature line at bottom of single-page A4 sheet
  const sigRow = sectionRow + ORDER_UNITS.length + 1;
  const sigCol2 = colLetter(Math.floor(totalCols / 3));
  const sigCol3 = colLetter(Math.floor((totalCols * 2) / 3));
  sheetRows.push(
    `<row r="${sigRow}" ht="18" customHeight="1">${cellStr(`A${sigRow}`, 'Prepared by: ________________', 2)}${cellStr(`${sigCol2}${sigRow}`, 'Checked by: ________________', 2)}${cellStr(`${sigCol3}${sigRow}`, 'Driver: ________________', 2)}</row>`
  );

  // Suitable column widths for readable unabbreviated names + all 8 shops on A4 Landscape
  const colWidths = [
    3.8, // #
    22, // Vegetable (fits longest names cleanly on 1 line without abbreviation)
    5.5, // Unit
    ...shopList.map(() => 10.5), // 8 shops
    9.5, // Total
  ];
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  // Strict ECMA-376 element order: sheetPr -> sheetViews -> sheetFormatPr -> cols -> sheetData -> mergeCells -> pageMargins -> pageSetup
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="13.5"/>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <mergeCells count="3">
    <mergeCell ref="A1:${lastCol}1"/>
    <mergeCell ref="A2:${lastCol}2"/>
    <mergeCell ref="A${sectionRow}:${lastCol}${sectionRow}"/>
  </mergeCells>
  <pageMargins left="0.22" right="0.22" top="0.22" bottom="0.22" header="0.1" footer="0.1"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1" blackAndWhite="1"/>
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
  const escapedSheetName = escapeXml(sheetName);
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escapedSheetName}" sheetId="1" r:id="rId1"/>
  </sheets>
  <definedNames>
    <definedName name="_xlnm.Print_Area" localSheetId="0">'${escapedSheetName}'!$A$1:$${lastCol}$${sigRow}</definedName>
    <definedName name="_xlnm.Print_Titles" localSheetId="0">'${escapedSheetName}'!$1:$4</definedName>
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

export function createFarmioXlsxFile(
  day: DayRecord,
  sheetData?: DailyOrderSheetData
): File {
  const bytes = buildFarmioXlsxBytes(day, sheetData);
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

export function downloadFarmioXlsx(
  day: DayRecord,
  sheetData?: DailyOrderSheetData
): void {
  const file = createFarmioXlsxFile(day, sheetData);
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Android Chrome download manager reads the blob asynchronously; revoke after delay.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
