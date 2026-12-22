import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { buildCsv } from './csvWriter.js';
import { createTemplateStore } from './templateStore.js';

const PRODUCT_FIELDS = ['sku', 'name', 'price', 'stock'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PUBLIC_FOLDER = path.join(import.meta.dirname, 'public');
const PACKAGES_FOLDER = path.join(import.meta.dirname, 'node_modules');
const SAMPLES_FOLDER = path.join(import.meta.dirname, '..', 'samples');

class UserFacingError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export function createApp({ pythonServiceUrl, templatesFile }) {
    const templateStore = createTemplateStore(templatesFile);
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: MAX_FILE_BYTES },
    });
    const app = express();

    app.use(helmet({
        contentSecurityPolicy: {
            // Safari would otherwise upgrade http://localhost to https and fail to load anything
            directives: { upgradeInsecureRequests: null },
        },
    }));
    // Rows travel back as JSON, which takes more space than the original CSV
    app.use(express.json({ limit: '25mb' }));
    app.use(express.static(PUBLIC_FOLDER));
    app.use('/vendor/bootstrap', express.static(path.join(PACKAGES_FOLDER, 'bootstrap', 'dist')));
    app.use('/vendor/fonts', express.static(path.join(PACKAGES_FOLDER, '@fontsource-variable')));
    app.use('/samples', express.static(SAMPLES_FOLDER));

    async function callPythonService(endpoint, requestOptions) {
        let response;

        try {
            response = await fetch(`${pythonServiceUrl}${endpoint}`, { method: 'POST', ...requestOptions });
        } catch {
            throw new UserFacingError(503, 'The cleaning service is not running. Start it, then try again.');
        }

        const responseBody = await response.json().catch(() => null);

        if (!response.ok) {
            // FastAPI sends a plain string for our own errors and a list for invalid requests
            const detail = responseBody?.detail;
            const message = typeof detail === 'string' ? detail : detail?.[0]?.msg;
            throw new UserFacingError(response.status, message || 'The cleaning service hit a problem.');
        }

        return responseBody;
    }

    function forwardJson(endpoint) {
        return async (request, response) => {
            response.json(await callPythonService(endpoint, {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(request.body),
            }));
        };
    }

    app.post('/api/analyse', upload.single('file'), async (request, response) => {
        if (!request.file) {
            throw new UserFacingError(400, 'Choose a CSV file first.');
        }

        const formData = new FormData();
        formData.append('file', new Blob([request.file.buffer]), 'supplier.csv');
        response.json(await callPythonService('/analyse', { body: formData }));
    });

    app.post('/api/clean', forwardJson('/clean'));
    app.post('/api/recheck', forwardJson('/recheck'));

    app.get('/api/templates', async (request, response) => {
        response.json(await templateStore.listTemplates());
    });

    app.post('/api/templates', async (request, response) => {
        const templateName = String(request.body?.name ?? '').trim().slice(0, 60);
        const requestedMapping = request.body?.mapping ?? {};

        if (!templateName) {
            throw new UserFacingError(400, 'Give the template a name.');
        }

        // Copying only known fields keeps unexpected data out of the saved file
        const mapping = Object.fromEntries(PRODUCT_FIELDS.map((field) => [
            field,
            typeof requestedMapping[field] === 'string' ? requestedMapping[field] : null,
        ]));

        await templateStore.saveTemplate({ name: templateName, mapping });
        response.status(201).json({ name: templateName, mapping });
    });

    app.post('/api/export', (request, response) => {
        const { fields, products } = request.body ?? {};
        const hasValidFields = Array.isArray(fields) && fields.length > 0
            && fields.every((field) => PRODUCT_FIELDS.includes(field));

        if (!hasValidFields || !Array.isArray(products) || products.length === 0) {
            throw new UserFacingError(400, 'There are no products to export.');
        }

        response.type('text/csv').send(buildCsv(fields, products));
    });

    // Express recognises error handlers by their four parameters, so this one has to stay
    // eslint-disable-next-line no-unused-vars
    app.use((error, request, response, next) => {
        if (error.code === 'LIMIT_FILE_SIZE') {
            response.status(413).json({ message: 'That file is over 5 MB. Split it up and try again.' });
            return;
        }

        if (!(error instanceof UserFacingError)) {
            console.error(error);
        }

        const isUserFacing = error instanceof UserFacingError;
        response.status(error.status || 500).json({
            message: isUserFacing ? error.message : 'Something went wrong. Please try again.',
        });
    });

    return app;
}
