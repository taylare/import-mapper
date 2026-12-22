import { analyseFile } from './api.js';
import { countLabel } from './helpers.js';

const errorMessage = document.querySelector('#error-message');
const fileInput = document.querySelector('#file-input');
const dropArea = document.querySelector('#drop-area');
const dropTitle = document.querySelector('#drop-title');

let isUploading = false;

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = !message;
    if (message) {
        errorMessage.scrollIntoView({ block: 'center' });
    }
}

function showScreen(screenName) {
    showError('');

    for (const screen of document.querySelectorAll('.screen')) {
        screen.hidden = screen.id !== `screen-${screenName}`;
    }

    const steps = [...document.querySelectorAll('#steps li')];
    const currentIndex = steps.findIndex((step) => step.dataset.step === screenName);

    steps.forEach((step, stepIndex) => {
        step.classList.toggle('is-done', stepIndex < currentIndex);
        if (stepIndex === currentIndex) {
            step.setAttribute('aria-current', 'step');
        } else {
            step.removeAttribute('aria-current');
        }
    });

    window.scrollTo(0, 0);
    // Moving focus tells screen reader users that the screen has changed
    document.querySelector(`#screen-${screenName} h1`).focus();
}

async function openFile(file) {
    if (!file || isUploading) {
        return;
    }

    isUploading = true;
    showError('');
    dropTitle.textContent = `Reading ${file.name}`;

    try {
        const analysis = await analyseFile(file);

        document.querySelector('#upload-result').textContent = `Found ${
            countLabel(analysis.headers.length, 'column')
        } and ${countLabel(analysis.rows.length, 'row')}.`;
    } catch (error) {
        showError(error.message);
    } finally {
        isUploading = false;
        dropTitle.textContent = 'Drop your CSV here';
        // Without this, choosing the same file twice would not trigger a change event
        fileInput.value = '';
    }
}

fileInput.addEventListener('change', () => openFile(fileInput.files[0]));

dropArea.addEventListener('dragover', (event) => {
    event.preventDefault();
    dropArea.classList.add('is-dragging');
});
dropArea.addEventListener('dragleave', () => dropArea.classList.remove('is-dragging'));
dropArea.addEventListener('drop', (event) => {
    event.preventDefault();
    dropArea.classList.remove('is-dragging');
    openFile(event.dataTransfer.files[0]);
});

showScreen('upload');
