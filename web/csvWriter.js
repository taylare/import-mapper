function escapeCell(value) {
    const cellText = String(value ?? '');
    return /[",\r\n]/.test(cellText) ? `"${cellText.replaceAll('"', '""')}"` : cellText;
}

export function buildCsv(fields, products) {
    const csvRows = products.map((product) => fields.map((field) => product[field]));
    return [fields, ...csvRows].map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}
