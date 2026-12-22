import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCsv } from '../csvWriter.js';

test('commas, quotes and line breaks survive the export', () => {
    const csvText = buildCsv(['sku', 'name'], [{ sku: 'A1', name: 'Belt, 5" wide\nred' }]);
    assert.equal(csvText, 'sku,name\r\nA1,"Belt, 5"" wide\nred"\r\n');
});
