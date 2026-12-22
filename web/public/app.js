import { analyseFile, cleanRows } from './api.js';
import { renderMatchScreen } from './matchScreen.js';
import { renderReviewScreen } from './reviewScreen.js';

const errorMessage = document.querySelector('#error-message');
const fileInput = document.querySelector('#file-input');
const dropArea = document.querySelector('#drop-area');
const dropTitle = document.querySelector('#drop-title');

let state = {};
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

async function runWithButton(button, action) {
    button.disabled = true;
    showError('');

    try {
        await action();
    } catch (error) {
        showError(error.message);
    } finally {
        button.disabled = false;
    }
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

        state = {
            fileName: file.name,
            headers: analysis.headers,
            rows: analysis.rows,
            firstRowNumber: analysis.first_row_number,
            mapping: { ...analysis.suggested_mapping },
        };
        renderMatchScreen(state);
        showScreen('match');
    } catch (error) {
        showError(error.message);
    } finally {
        isUploading = false;
        dropTitle.textContent = 'Drop your CSV here';
        // Without this, choosing the same file twice would not trigger a change event
        fileInput.value = '';
    }
}

async function cleanAndReview() {
    const result = await cleanRows({
        headers: state.headers,
        rows: state.rows,
        mapping: state.mapping,
        first_row_number: state.firstRowNumber,
    });

    state.fields = result.fields;
    state.removed = result.removed;
    state.products = result.products.map((product) => ({ ...product, isIncluded: true }));
    state.productsByRow = new Map(state.products.map((product) => [product.row_number, product]));
    state.pendingRecheck = null;
    renderReviewScreen(state, showError);
    showScreen('review');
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

document.querySelector('#clean-button').addEventListener('click', (event) => {
    runWithButton(event.currentTarget, cleanAndReview);
});

for (const backButton of document.querySelectorAll('[data-go-to]')) {
    backButton.addEventListener('click', () => showScreen(backButton.dataset.goTo));
}

showScreen('upload');
