import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createTemplateStore } from '../templateStore.js';

test('templates saved together are all kept, and the same name is replaced', async () => {
    const temporaryFolder = await mkdtemp(path.join(tmpdir(), 'import-mapper-'));

    try {
        const store = createTemplateStore(path.join(temporaryFolder, 'data', 'templates.json'));
        await Promise.all([
            store.saveTemplate({ name: 'Northside', mapping: { sku: 'Code' } }),
            store.saveTemplate({ name: 'Southside', mapping: { sku: 'Part' } }),
            store.saveTemplate({ name: 'northside', mapping: { sku: 'Prod Code' } }),
        ]);
        const templates = await store.listTemplates();

        assert.deepEqual(templates.map((template) => template.name), ['Southside', 'northside']);
        assert.equal(templates[1].mapping.sku, 'Prod Code');
    } finally {
        await rm(temporaryFolder, { recursive: true });
    }
});
