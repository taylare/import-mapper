async function sendRequest(url, options) {
    let response;

    try {
        response = await fetch(url, options);
    } catch {
        throw new Error('Could not reach the server. Check it is running, then try again.');
    }

    if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.message || 'Something went wrong. Please try again.');
    }

    return response;
}

function postJson(url, body) {
    return sendRequest(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
}

export async function analyseFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    return (await sendRequest('/api/analyse', { method: 'POST', body: formData })).json();
}

export async function cleanRows(cleanRequest) {
    return (await postJson('/api/clean', cleanRequest)).json();
}

export async function recheckProducts(fields, products) {
    return (await postJson('/api/recheck', { fields, products })).json();
}

export async function exportCsv(fields, products) {
    return (await postJson('/api/export', { fields, products })).blob();
}

export async function getTemplates() {
    return (await sendRequest('/api/templates')).json();
}

export async function saveTemplate(name, mapping) {
    return (await postJson('/api/templates', { name, mapping })).json();
}
