import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../createApp.js';

const openServers = [];
let appUrl;
let offlineAppUrl;

function listen(server) {
    openServers.push(server);
    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
    });
}

function createUpload() {
    const formData = new FormData();
    formData.append('file', new Blob(['sku,name\nA1,Drill']), 'products.csv');
    return { method: 'POST', body: formData };
}

before(async () => {
    // A stand-in for Python keeps these tests about the Node server only
    const pythonServiceUrl = await listen(createServer((request, response) => {
        request.resume();
        response.writeHead(422, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ detail: 'That file is empty.' }));
    }));

    appUrl = await listen(createServer(createApp({ pythonServiceUrl })));
    // Nothing listens on port 1, so this behaves like a stopped Python service
    offlineAppUrl = await listen(createServer(
        createApp({ pythonServiceUrl: 'http://127.0.0.1:1' })
    ));
});

after(() => {
    for (const server of openServers) {
        server.close();
        server.closeAllConnections();
    }
});

test('passes on messages from the Python service', async () => {
    const response = await fetch(`${appUrl}/api/analyse`, createUpload());
    assert.equal(response.status, 422);
    assert.equal((await response.json()).message, 'That file is empty.');
});

test('says so when the Python service is not running', async () => {
    const response = await fetch(`${offlineAppUrl}/api/analyse`, createUpload());
    assert.equal(response.status, 503);
});

test('asks for a file when none was sent', async () => {
    const response = await fetch(`${appUrl}/api/analyse`, { method: 'POST', body: new FormData() });
    assert.equal(response.status, 400);
});

test('exports only known product fields', async () => {
    const exportProducts = (fields) => fetch(`${appUrl}/api/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields, products: [{ sku: 'A1', secret: 'x' }] }),
    });

    assert.equal(await (await exportProducts(['sku'])).text(), 'sku\r\nA1\r\n');
    assert.equal((await exportProducts(['secret'])).status, 400);
});
