export const PRODUCT_FIELDS = [
    { key: 'sku', label: 'SKU', isRequired: true },
    { key: 'name', label: 'Name', isRequired: true },
    { key: 'price', label: 'Price', isRequired: true },
    { key: 'stock', label: 'Stock', isRequired: false },
];

// Using textContent here means supplier data can never run as HTML
export function createElement(tagName, className = '', text = '') {
    const element = document.createElement(tagName);
    element.className = className;
    element.textContent = text;
    return element;
}

export function countLabel(count, singular, plural = `${singular}s`) {
    return `${count.toLocaleString('en-AU')} ${count === 1 ? singular : plural}`;
}
