import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DAILY_SHEET_SHOPS,
  DAILY_SHEET_VEGETABLES,
} from '../data/dailyOrderSheet';
import { createInitialFarmioStore } from '../data/farmioSeed';
import { DayRecord } from '../types/farmio';
import {
  buildDailyOrderSheet,
  formatDailySheetWhatsApp,
  isSameDailySheetVegetable,
  resolveDailySheetVegetableName,
} from './dailyOrderSheet';
import { buildFarmioXlsxBytes } from './xlsx';

const EXPECTED_SHOPS = [
  'Alavikuty',
  'AKR',
  'New',
  'Madeena',
  'GPAS',
  'Rotty',
  'Bonza',
  'Retails',
];

const EXPECTED_VEGETABLES = [
  'onion',
  'tomato',
  'potato',
  'green chili',
  'ginger',
  'garlic',
  'Corot',
  'lemon',
  'curry leaves',
  'Air bindi',
  'kovakka',
  'chow-chow',
  'Small onion',
  'dramstic',
  'flowers',
  'kass',
  'cucumber',
  'koosa',
  'cos',
  'B chilli',
  'Iceberg',
  'capsicum',
  'Red capsicum',
  'coriander',
  'mint',
  'sp.onion',
  'palac',
  'beetroot',
  'watermelon',
  'Banana leaf',
  'egg',
  'mango',
  'orange',
  'avocado',
  'YB',
  'pineapple',
  'Bananna',
  'grapes',
  'yam',
  'coconut',
  'karala',
  'curry',
  'varavu',
  'bindi',
  'payar',
  'baigon',
  'GT',
  'GB',
  'mooli',
  'thoori',
  'beens',
  'kadhu',
  'Aravi',
  'Green papaya',
  'elavan',
  'mathan',
  'vellari',
  'mix veg',
  'G mango',
  'w.onion',
];

test('shop columns match the exact 8 required shops in order', () => {
  assert.deepEqual([...DAILY_SHEET_SHOPS], EXPECTED_SHOPS);
});

test('vegetable rows preserve exact spelling, casing, and order for all 60 items', () => {
  assert.equal(DAILY_SHEET_VEGETABLES.length, 60);
  assert.deepEqual(
    DAILY_SHEET_VEGETABLES.map((v) => v.name),
    EXPECTED_VEGETABLES
  );
});

test('buildDailyOrderSheet maps existing seed orders onto exact 60 rows without data loss', () => {
  const store = createInitialFarmioStore();
  const todayKey = Object.keys(store.days).sort().pop()!;
  const sheet = buildDailyOrderSheet(store.days[todayKey]);

  assert.deepEqual([...sheet.shops], EXPECTED_SHOPS);
  assert.equal(sheet.rows.length, 60);
  assert.deepEqual(
    sheet.rows.map((r) => r.vegetable),
    EXPECTED_VEGETABLES
  );

  const onionRow = sheet.rows[0];
  assert.equal(onionRow.vegetable, 'onion');
  assert.equal(onionRow.quantities['Alavikuty'], 20);
  assert.equal(onionRow.quantities['New'], 15);
  assert.equal(onionRow.quantities['Retails'], 10);
  assert.equal(onionRow.total, 45);

  const tomatoRow = sheet.rows[1];
  assert.equal(tomatoRow.vegetable, 'tomato');
  assert.equal(tomatoRow.unit, 'Box');
  assert.equal(tomatoRow.total, 8);

  const corotRow = sheet.rows[6];
  assert.equal(corotRow.vegetable, 'Corot');
  assert.equal(corotRow.quantities['New'], 8);
  assert.equal(corotRow.quantities['Bonza'], 5);
  assert.equal(corotRow.total, 13);

  assert.equal(sheet.unitTotals.Box.grand, 8);
  assert.equal(sheet.unitTotals.KG.grand, 111);
  assert.equal(sheet.unitTotals.PCS.grand, 41);
  assert.equal(sheet.activeShops, 8);
});

test('separates Box, KG, and PCS if same vegetable ordered in multiple units and preserves extras', () => {
  const day: DayRecord = {
    date: '2026-12-25',
    updatedAt: 1,
    photos: [],
    lines: [
      { id: '1', shop: 'Alavikuty', vegetable: 'Tomato', quantity: 2, unit: 'Box', source: 'manual', createdAt: 1 },
      { id: '2', shop: 'AKR', vegetable: 'tomato', quantity: 5, unit: 'KG', source: 'manual', createdAt: 2 },
      { id: '3', shop: 'Retails', vegetable: 'Snake Gourd', quantity: 3, unit: 'KG', source: 'manual', createdAt: 3 },
    ],
  };

  const sheet = buildDailyOrderSheet(day);
  const tomatoRows = sheet.rows.filter((r) => r.vegetable === 'tomato');
  assert.equal(tomatoRows.length, 2);
  assert.equal(tomatoRows[0].unit, 'Box');
  assert.equal(tomatoRows[0].total, 2);
  assert.equal(tomatoRows[1].unit, 'KG');
  assert.equal(tomatoRows[1].total, 5);

  const extra = sheet.rows.find((r) => r.vegetable === 'Snake Gourd');
  assert.ok(extra);
  assert.equal(extra.quantities['Retails'], 3);
  assert.equal(sheet.unitTotals.Box.grand, 2);
  assert.equal(sheet.unitTotals.KG.grand, 8);
});

test('alias matching connects Red Onion and onion cleanly', () => {
  assert.equal(resolveDailySheetVegetableName('Red Onion'), 'onion');
  assert.equal(resolveDailySheetVegetableName('Carrot'), 'Corot');
  assert.equal(resolveDailySheetVegetableName('Drumstick'), 'dramstic');
  assert.equal(isSameDailySheetVegetable('Red Onion', 'onion'), true);
  assert.equal(isSameDailySheetVegetable('Small onion', 'onion'), false);
});

test('buildFarmioXlsxBytes generates single A4 Landscape black-and-white print sheet with Print_Area', () => {
  const store = createInitialFarmioStore();
  const todayKey = Object.keys(store.days).sort().pop()!;
  const day = store.days[todayKey];
  const sheet = buildDailyOrderSheet(day);
  const bytes = buildFarmioXlsxBytes(day, sheet);
  const xmlText = Buffer.from(bytes).toString('utf8');

  // All 8 shops present
  for (const shop of EXPECTED_SHOPS) {
    assert.ok(xmlText.includes(`<t>${shop}</t>`), `Missing shop column ${shop}`);
  }

  // All 60 vegetable rows present in exact spelling without abbreviation
  for (const veg of EXPECTED_VEGETABLES) {
    assert.ok(xmlText.includes(`<t>${veg}</t>`), `Missing exact vegetable ${veg}`);
  }

  // Single worksheet & strict OOXML print settings
  assert.ok(xmlText.includes('xl/worksheets/sheet1.xml'));
  assert.equal(xmlText.includes('sheet2.xml'), false);
  assert.ok(xmlText.includes('<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'));
  assert.ok(
    xmlText.indexOf('<sheetPr>') < xmlText.indexOf('<sheetViews>'),
    'sheetPr must precede sheetViews in OOXML worksheet'
  );
  assert.ok(xmlText.includes('paperSize="9"'), 'Must use A4 paper size (9)');
  assert.ok(xmlText.includes('orientation="landscape"'), 'Must use landscape orientation');
  assert.ok(xmlText.includes('fitToWidth="1"'), 'Must fit to 1 page wide');
  assert.ok(xmlText.includes('fitToHeight="1"'), 'Must fit to 1 page tall');
  assert.ok(xmlText.includes('blackAndWhite="1"'), 'Must enable black and white printing');
  assert.ok(xmlText.includes('name="_xlnm.Print_Area"'), 'Must define Excel Print_Area');
  assert.ok(xmlText.includes(`!$A$1:$L$69</definedName>`), 'Print_Area must cover A1:L69');
  assert.ok(xmlText.includes('name="_xlnm.Print_Titles"'), 'Must define repeating Print_Titles');
  assert.ok(xmlText.includes('<pageMargins left="0.22" right="0.22" top="0.22" bottom="0.22"'));

  // No green color ink in monochrome styles
  assert.equal(xmlText.includes('1B6B3A'), false);
  assert.equal(xmlText.includes('14532D'), false);

  const summary = formatDailySheetWhatsApp(day, sheet);
  assert.ok(summary.includes('Grand Total'));
});
