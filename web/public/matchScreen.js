import { PRODUCT_FIELDS, createElement } from './helpers.js';

const columnList = document.querySelector('#column-list');
const fieldSlots = document.querySelector('#field-slots');
const matchStatus = document.querySelector('#match-status');
const cleanButton = document.querySelector('#clean-button');
const matchBoard = document.querySelector('#match-board');
const matchLines = document.querySelector('#match-lines');

function createColumnSamples(state, header) {
    const columnIndex = state.headers.indexOf(header);
    const filledValues = state.rows.map((row) => row[columnIndex].trim()).filter(Boolean);
    const sampleValues = [...new Set(filledValues)].slice(0, 3);
    const samples = createElement('span', 'column-samples', sampleValues.length ? '' : 'No values');

    // Spaces between the samples stop screen readers running the values together
    for (const sampleValue of sampleValues) {
        samples.append(createElement('span', '', sampleValue), ' ');
    }

    return samples;
}

function assignColumn(state, fieldKey, header) {
    // A column can only fill one field, so clear it from anywhere it was used before
    for (const { key } of PRODUCT_FIELDS) {
        if (state.mapping[key] === header) {
            state.mapping[key] = null;
        }
    }

    if (fieldKey) {
        state.mapping[fieldKey] = header || null;
    }

    renderMatchScreen(state);
}

function makeDraggable(element, header) {
    element.draggable = true;
    element.addEventListener('dragstart', (event) => {
        event.dataTransfer.setData('text/plain', header);
    });
}

function makeDropTarget(element, state, fieldKey) {
    element.ondragover = (event) => {
        event.preventDefault();
        element.classList.add('is-dragging');
    };
    element.ondragleave = () => element.classList.remove('is-dragging');
    element.ondrop = (event) => {
        event.preventDefault();
        element.classList.remove('is-dragging');
        const header = event.dataTransfer.getData('text/plain');

        // Text or files dragged in from elsewhere are not columns
        if (state.headers.includes(header)) {
            assignColumn(state, fieldKey, header);
        }
    };
}

function createColumnCard(state, header) {
    const card = createElement('div', 'column-card');
    const matchedField = PRODUCT_FIELDS.find(({ key }) => state.mapping[key] === header);

    if (matchedField) {
        card.dataset.field = matchedField.key;
    }

    card.append(
        createElement('strong', '', header),
        createColumnSamples(state, header)
    );
    makeDraggable(card, header);
    return card;
}

function createFieldSlot(state, field) {
    const matchedHeader = state.mapping[field.key];
    const slot = createElement('div', 'field-slot');
    slot.dataset.field = field.key;

    const label = createElement('label', 'field-label', field.label);
    label.htmlFor = `match-${field.key}`;
    label.append(createElement('small', '', field.isRequired ? 'Required' : 'Optional'));

    // The dropdown gives keyboard and touch users the same control as dragging
    const columnSelect = createElement('select', 'form-select');
    columnSelect.id = `match-${field.key}`;
    columnSelect.append(new Option('Choose a column', ''));
    for (const header of state.headers) {
        columnSelect.append(new Option(header, header, false, header === matchedHeader));
    }
    columnSelect.addEventListener('change', () => {
        assignColumn(state, field.key, columnSelect.value);
        // Rendering replaces the dropdown, so put keyboard users back where they were
        document.querySelector(`#match-${field.key}`).focus();
    });

    slot.append(label, columnSelect);
    makeDropTarget(slot, state, field.key);
    return slot;
}

function drawMatchLines() {
    const boardBox = matchBoard.getBoundingClientRect();
    const lineShapes = [];

    for (const card of columnList.querySelectorAll('[data-field]')) {
        const slot = fieldSlots.querySelector(`[data-field="${card.dataset.field}"]`);
        const cardBox = card.getBoundingClientRect();
        const slotBox = slot.getBoundingClientRect();
        const startX = cardBox.right - boardBox.left;
        const startY = cardBox.top + cardBox.height / 2 - boardBox.top;
        const endX = slotBox.left - boardBox.left;
        const endY = slotBox.top + slotBox.height / 2 - boardBox.top;
        const middleX = (startX + endX) / 2;
        const linePath = document.createElementNS('http://www.w3.org/2000/svg', 'path');

        linePath.dataset.field = card.dataset.field;
        linePath.setAttribute(
            'd',
            `M ${startX} ${startY} C ${middleX} ${startY}, ${middleX} ${endY}, ${endX} ${endY}`
        );
        lineShapes.push(linePath);

        for (const [dotX, dotY] of [[startX, startY], [endX, endY]]) {
            const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            dot.dataset.field = card.dataset.field;
            dot.setAttribute('cx', dotX);
            dot.setAttribute('cy', dotY);
            dot.setAttribute('r', 6);
            lineShapes.push(dot);
        }
    }

    matchLines.replaceChildren(...lineShapes);
}

// Also runs when the screen first appears, because hidden elements have no positions to measure
new ResizeObserver(drawMatchLines).observe(matchBoard);

export function renderMatchScreen(state) {
    const missingFields = PRODUCT_FIELDS.filter(
        (field) => field.isRequired && !state.mapping[field.key]
    );

    document.querySelector('#match-intro').textContent = state.appliedTemplate
        ? `These columns match your saved "${state.appliedTemplate}" file, so it's been filled in for you.`
        : 'The likely matches are filled in. To change one, drag a column across or use the list.';

    columnList.replaceChildren(...state.headers.map((header) => createColumnCard(state, header)));
    // Dropping a column back on its own list unmatches it
    makeDropTarget(columnList, state, null);

    fieldSlots.replaceChildren(...PRODUCT_FIELDS.map((field) => createFieldSlot(state, field)));

    cleanButton.disabled = missingFields.length > 0;
    drawMatchLines();
    matchStatus.textContent = missingFields.length > 0
        ? `Still to match: ${missingFields.map((field) => field.label).join(', ')}`
        : '';
}
