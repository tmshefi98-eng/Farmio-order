import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SHOPS,
  clearCustomerUnfinishedLines,
  deleteCustomCustomer,
  getAllShops,
  isDefaultShop,
  renameCustomCustomerInDays,
  sanitizeCustomShops,
  validateNewCustomerName,
  validateRenameCustomerName,
} from './farmioShops';

test('getAllShops preserves built-in 8 shops and appends multiple unique custom customers', () => {
  const merged = getAllShops(['Bismi', 'Malabar']);
  assert.deepEqual(merged, [...DEFAULT_SHOPS, 'Bismi', 'Malabar']);
  assert.equal(merged.length, 10);
});

test('validateNewCustomerName prevents case-insensitive duplicates and empty names', () => {
  const existing = getAllShops(['Bismi', 'Malabar']);

  assert.equal(validateNewCustomerName('   ', existing).ok, false);
  assert.equal(validateNewCustomerName('alavikuty', existing).ok, false);
  assert.equal(validateNewCustomerName('ALAVIKUTY', existing).ok, false);
  assert.equal(validateNewCustomerName('bismi', existing).ok, false);
  assert.equal(validateNewCustomerName('  malabar  ', existing).ok, false);

  const valid = validateNewCustomerName('  Green Valley  ', existing);
  assert.deepEqual(valid, { ok: true, name: 'Green Valley' });
});

test('sanitizeCustomShops removes case-insensitive duplicates and built-in shop shadows', () => {
  const cleaned = sanitizeCustomShops(['Bismi', 'bismi', 'Madeena', 'Malabar', '']);
  assert.deepEqual(cleaned, ['Bismi', 'Malabar']);
});

test('validateRenameCustomerName protects built-in shops and prevents duplicates while allowing self casing edits', () => {
  const existing = getAllShops(['bismi', 'Malabar']);

  assert.equal(validateRenameCustomerName('Alavikuty', 'Alavikuty 2', existing).ok, false);
  assert.equal(validateRenameCustomerName('bismi', 'malabar', existing).ok, false);
  assert.equal(validateRenameCustomerName('bismi', 'AKR', existing).ok, false);
  assert.equal(validateRenameCustomerName('bismi', 'bismi', existing).ok, false);
  assert.equal(validateRenameCustomerName('bismi', '   ', existing).ok, false);

  assert.deepEqual(validateRenameCustomerName('bismi', 'Bismi', existing), {
    ok: true,
    name: 'Bismi',
  });
  assert.deepEqual(validateRenameCustomerName('Malabar', 'Malabar Mart', existing), {
    ok: true,
    name: 'Malabar Mart',
  });
});

test('renameCustomCustomerInDays renames matching lines and photos across past and future dates only', () => {
  const days = {
    '2026-12-26': {
      lines: [
        { shop: 'Malabar', vegetable: 'onion' },
        { shop: 'Alavikuty', vegetable: 'tomato' },
      ],
      photos: [{ shop: 'Malabar', id: 'p1' }],
      updatedAt: 100,
    },
    '2026-12-27': {
      lines: [{ shop: 'Malabar', vegetable: 'potato' }],
      photos: [],
      updatedAt: 200,
    },
  };

  const updated = renameCustomCustomerInDays(days, 'Malabar', 'Malabar Mart');
  assert.equal(updated['2026-12-26'].lines[0].shop, 'Malabar Mart');
  assert.equal(updated['2026-12-26'].lines[1].shop, 'Alavikuty');
  assert.equal(updated['2026-12-26'].photos[0].shop, 'Malabar Mart');
  assert.equal(updated['2026-12-27'].lines[0].shop, 'Malabar Mart');
});

test('deleteCustomCustomer deletes only custom customers and never deletes built-in 8 shops', () => {
  assert.equal(isDefaultShop('alavikuty'), true);
  assert.equal(isDefaultShop('Bismi'), false);

  const afterDefaultDelete = deleteCustomCustomer(['Bismi', 'Malabar'], 'Alavikuty');
  assert.deepEqual(afterDefaultDelete, ['Bismi', 'Malabar']);

  const afterCustomDelete = deleteCustomCustomer(['Bismi', 'Malabar'], 'Bismi');
  assert.deepEqual(afterCustomDelete, ['Malabar']);
});

test('clearCustomerUnfinishedLines clears only target shop unfinished lines', () => {
  const lines = [
    { id: '1', shop: 'Bismi', source: 'manual' as const, confirmed: false },
    { id: '2', shop: 'Bismi', source: 'ocr' as const, confirmed: true },
    { id: '3', shop: 'Alavikuty', source: 'manual' as const },
  ];
  const { nextLines, cleared } = clearCustomerUnfinishedLines(lines, 'Bismi');
  assert.equal(cleared, 1);
  assert.deepEqual(
    nextLines.map((l) => l.id),
    ['2', '3']
  );
});
