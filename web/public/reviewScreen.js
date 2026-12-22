import { recheckProducts } from './api.js';
import { PRODUCT_FIELDS, createElement } from './helpers.js';

const ROWS_PER_PAGE = 200;
const reviewHead = document.querySelector('#review-head');
const reviewBody = document.querySelector('#review-body');
const rowFilter = document.querySelector('#row-filter');
const showMoreButton = document.querySelector('#show-more');

let visibleRowLimit = ROWS_PER_PAGE;
let latestRecheckId = 0;

function hasIssues(product) {
    return Object.keys(product.issues).length > 0;
}

export function getReadyProducts(state) {
    return state.products.filter((product) => product.isIncluded && !hasIssues(product));
}

export function countProblemProducts(state) {
    return state.products.filter((product) => product.isIncluded && hasIssues(product)).length;
}

function updateSummary(state) {
    const { empty, duplicates } = state.removed;
    const problemCount = countProblemProducts(state);
    const readyCount = getReadyProducts(state).length;
    const showCount = (selector, count) => {
        document.querySelector(selector).textContent = count.toLocaleString('en-AU');
    };

    showCount('#ready-count', readyCount);
    showCount('#problem-count', problemCount);
    showCount('#removed-count', empty + duplicates);
    // The tile only turns red while there is something to do
    document.querySelector('.summary-tiles .is-problem').classList.toggle('is-clear', problemCount === 0);
    document.querySelector('#to-export-button').disabled = readyCount === 0;
}

function updateRow(rowElement, product) {
    rowElement.classList.toggle('is-excluded', !product.isIncluded);

    for (const cell of rowElement.querySelectorAll('[data-field]')) {
        const fieldKey = cell.dataset.field;
        const cellInput = cell.querySelector('input');
        const cellNote = cell.querySelector('.cell-note');
        const issue = product.issues[fieldKey];
        const wasChanged = product.values[fieldKey] !== product.original[fieldKey].trim();

        // Never replace text while someone is still typing in the cell
        if (cellInput !== document.activeElement) {
            cellInput.value = product.values[fieldKey];
        }

        cellInput.setAttribute('aria-invalid', Boolean(issue));
        cellNote.classList.toggle('is-problem', Boolean(issue));
        cellNote.textContent = issue
            || (wasChanged ? `Was ${product.original[fieldKey].trim() || 'blank'}` : '');
    }
}

function refreshVisibleRows(state) {
    for (const rowElement of reviewBody.querySelectorAll('[data-row-number]')) {
        updateRow(rowElement, state.productsByRow.get(Number(rowElement.dataset.rowNumber)));
    }
    updateSummary(state);
}

async function recheckAllProducts(state, showError) {
    latestRecheckId += 1;
    const recheckId = latestRecheckId;
    // Every included row is sent because fixing one SKU can clear the warning on another
    const includedProducts = state.products.filter((product) => product.isIncluded);

    try {
        const result = await recheckProducts(
            state.fields,
            includedProducts.map((product) => product.values)
        );

        // Ignore slow replies that arrive after a newer edit
        if (recheckId !== latestRecheckId) {
            return;
        }

        includedProducts.forEach((product, productIndex) => {
            product.values = result.products[productIndex].values;
            product.issues = result.products[productIndex].issues;
        });
        refreshVisibleRows(state);
    } catch (error) {
        showError(error.message);
    }
}

function createProductRow(state, product, showError) {
    // Kept as a promise so leaving the screen can wait for the last edit to be checked
    const startRecheck = () => {
        state.pendingRecheck = recheckAllProducts(state, showError);
    };
    const rowElement = createElement('tr');
    rowElement.dataset.rowNumber = product.row_number;

    const includeInput = createElement('input', 'form-check-input');
    includeInput.type = 'checkbox';
    includeInput.checked = product.isIncluded;
    includeInput.setAttribute('aria-label', `Include row ${product.row_number}`);
    includeInput.addEventListener('change', () => {
        product.isIncluded = includeInput.checked;
        refreshVisibleRows(state);
        startRecheck();
    });

    const includeCell = createElement('td');
    includeCell.append(includeInput);
    rowElement.append(includeCell, createElement('td', '', String(product.row_number)));

    for (const fieldKey of state.fields) {
        const fieldLabel = PRODUCT_FIELDS.find((field) => field.key === fieldKey).label;
        const cell = createElement('td', `cell-${fieldKey}`);
        const cellInput = createElement('input', 'cell-input');
        const cellNote = createElement('span', 'cell-note');

        cell.dataset.field = fieldKey;
        cellNote.id = `note-${product.row_number}-${fieldKey}`;
        cellInput.type = 'text';
        cellInput.setAttribute('aria-label', `${fieldLabel}, row ${product.row_number}`);
        cellInput.setAttribute('aria-describedby', cellNote.id);
        cellInput.addEventListener('change', () => {
            product.values = { ...product.values, [fieldKey]: cellInput.value };
            startRecheck();
        });

        cell.append(cellInput, cellNote);
        rowElement.append(cell);
    }

    updateRow(rowElement, product);
    return rowElement;
}

function renderRows(state, showError) {
    const matchingProducts = rowFilter.querySelector(':checked').value === 'issues'
        ? state.products.filter((product) => product.isIncluded && hasIssues(product))
        : state.products;
    const hiddenCount = matchingProducts.length - visibleRowLimit;

    // Thousands of inputs at once would make the page slow, so they are added in batches
    reviewBody.replaceChildren(
        ...matchingProducts.slice(0, visibleRowLimit)
            .map((product) => createProductRow(state, product, showError))
    );

    if (matchingProducts.length === 0) {
        const messageCell = createElement('td', 'p-4', 'No rows need fixing.');
        const messageRow = createElement('tr');
        messageCell.colSpan = state.fields.length + 2;
        messageRow.append(messageCell);
        reviewBody.append(messageRow);
    }

    showMoreButton.hidden = hiddenCount <= 0;
    showMoreButton.textContent = `Show ${Math.min(hiddenCount, ROWS_PER_PAGE)} more rows`;
}

export function renderReviewScreen(state, showError) {
    const headerRow = createElement('tr');
    for (const headerText of ['Include', 'Row']) {
        const headerCell = createElement('th');
        headerCell.append(createElement('span', '', headerText));
        headerRow.append(headerCell);
    }

    for (const fieldKey of state.fields) {
        const headerCell = createElement('th');
        const fieldLabel = PRODUCT_FIELDS.find((field) => field.key === fieldKey).label;
        headerCell.append(createElement('span', '', fieldLabel));
        headerCell.dataset.field = fieldKey;
        headerRow.append(headerCell);
    }

    visibleRowLimit = ROWS_PER_PAGE;
    rowFilter.querySelector('[value="all"]').checked = true;
    reviewHead.replaceChildren(headerRow);
    renderRows(state, showError);
    updateSummary(state);

    rowFilter.onchange = () => {
        visibleRowLimit = ROWS_PER_PAGE;
        renderRows(state, showError);
    };
    showMoreButton.onclick = () => {
        visibleRowLimit += ROWS_PER_PAGE;
        renderRows(state, showError);
    };
}
