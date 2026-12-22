import { analyseFile, cleanRows, exportCsv, getTemplates, saveTemplate } from './api.js';
import { countLabel } from './helpers.js';
import { renderMatchScreen } from './matchScreen.js';
import { countProblemProducts, getReadyProducts, renderReviewScreen } from './reviewScreen.js';

const errorMessage = document.querySelector('#error-message');
const fileInput = document.querySelector('#file-input');
const dropArea = document.querySelector('#drop-area');
const dropTitle = document.querySelector('#drop-title');
const templateForm = document.querySelector('#template-form');
const templateNameInput = document.querySelector('#template-name');
const templateStatus = document.querySelector('#template-status');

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

function findMatchingTemplate(templates, headers) {
    // The newest template is last, so search backwards to prefer it
    return templates.findLast((template) => (
        Object.values(template.mapping).filter(Boolean).every((header) => headers.includes(header))
    ));
}

async function openFile(file) {
    if (!file || isUploading) {
        return;
    }

    isUploading = true;
    showError('');
    dropTitle.textContent = `Reading ${file.name}`;

    try {
        const [analysis, templates] = await Promise.all([analyseFile(file), getTemplates()]);
        const template = findMatchingTemplate(templates, analysis.headers);

        state = {
            fileName: file.name,
            headers: analysis.headers,
            rows: analysis.rows,
            firstRowNumber: analysis.first_row_number,
            mapping: { ...(template?.mapping ?? analysis.suggested_mapping) },
            appliedTemplate: template?.name ?? '',
        };
        templateNameInput.value = state.appliedTemplate;
        templateStatus.textContent = '';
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

async function openExportScreen() {
    await state.pendingRecheck;
    const readyCount = getReadyProducts(state).length;
    const problemCount = countProblemProducts(state);

    if (readyCount === 0) {
        throw new Error('No products are ready yet. Fix at least one row first.');
    }

    // Say what is being left out so missing products are never a surprise later
    document.querySelector('#export-count').textContent = readyCount.toLocaleString('en-AU');
    document.querySelector('#export-count-label').textContent = readyCount === 1
        ? 'product ready'
        : 'products ready';
    document.querySelector('#export-summary').textContent = problemCount > 0
        ? `${countLabel(problemCount, 'row')} still ${problemCount === 1 ? 'needs' : 'need'} fixing and will be left out.`
        : 'Everything is clean, so nothing will be left out.';
    showScreen('export');
}

async function downloadCsv() {
    const csvBlob = await exportCsv(
        state.fields,
        getReadyProducts(state).map((product) => product.values)
    );
    const downloadLink = document.createElement('a');
    downloadLink.href = URL.createObjectURL(csvBlob);
    downloadLink.download = `${state.fileName.replace(/\.[^.]+$/, '')}_clean.csv`;
    downloadLink.click();
    // Some browsers read the file after click() returns, so wait before releasing it
    setTimeout(() => URL.revokeObjectURL(downloadLink.href), 10000);
}

async function openSampleFile() {
    const response = await fetch('/samples/messy_supplier.csv');

    if (!response.ok) {
        throw new Error('The sample file could not be loaded.');
    }

    await openFile(new File([await response.blob()], 'messy_supplier.csv'));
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
// Clicking a button ends any cell edit first, so its recheck is already waiting by now
document.querySelector('#to-export-button').addEventListener('click', (event) => {
    runWithButton(event.currentTarget, openExportScreen);
});
document.querySelector('#download-button').addEventListener('click', (event) => {
    runWithButton(event.currentTarget, downloadCsv);
});
document.querySelector('#start-again-button').addEventListener('click', () => showScreen('upload'));
document.querySelector('#sample-button').addEventListener('click', (event) => {
    runWithButton(event.currentTarget, openSampleFile);
});

for (const backButton of document.querySelectorAll('[data-go-to]')) {
    backButton.addEventListener('click', () => showScreen(backButton.dataset.goTo));
}

templateForm.addEventListener('submit', (event) => {
    event.preventDefault();
    templateStatus.textContent = '';
    runWithButton(templateForm.querySelector('button'), async () => {
        const template = await saveTemplate(templateNameInput.value, state.mapping);
        templateStatus.textContent = `Saved as "${template.name}".`;
    });
});

showScreen('upload');
