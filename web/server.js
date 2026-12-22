import path from 'node:path';
import { createApp } from './createApp.js';

const PORT = process.env.PORT || 3000;

const app = createApp({
    pythonServiceUrl: process.env.PYTHON_SERVICE_URL || 'http://127.0.0.1:8000',
    templatesFile: process.env.TEMPLATES_FILE
        || path.join(import.meta.dirname, 'data', 'templates.json'),
});

// Listening on localhost only keeps supplier data off the rest of your network
app.listen(PORT, '127.0.0.1', () => {
    console.log(`Import Mapper is running at http://localhost:${PORT}`);
});
