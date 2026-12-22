import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

// A JSON file is enough for one person. Swap this module for a database when you add logins.
export function createTemplateStore(filePath) {
    let lastSave = Promise.resolve();

    async function listTemplates() {
        try {
            return JSON.parse(await readFile(filePath, 'utf8'));
        } catch (error) {
            // The file does not exist until the first template is saved
            if (error.code === 'ENOENT') {
                return [];
            }
            throw error;
        }
    }

    async function writeTemplate(newTemplate) {
        const templates = await listTemplates();
        const otherTemplates = templates.filter(
            (template) => template.name.toLowerCase() !== newTemplate.name.toLowerCase()
        );
        const temporaryPath = `${filePath}.tmp`;

        await mkdir(path.dirname(filePath), { recursive: true });
        // Renaming a finished file means a crash cannot leave half-written templates behind
        await writeFile(temporaryPath, JSON.stringify([...otherTemplates, newTemplate], null, 2));
        await rename(temporaryPath, filePath);
    }

    function saveTemplate(newTemplate) {
        // Saves run one at a time so two at once cannot overwrite each other
        const currentSave = lastSave.then(() => writeTemplate(newTemplate));
        lastSave = currentSave.catch(() => {});
        return currentSave;
    }

    return { listTemplates, saveTemplate };
}
