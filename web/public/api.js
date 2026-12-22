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

export async function analyseFile(file) {
    const formData = new FormData();
    formData.append('file', file);
    return (await sendRequest('/api/analyse', { method: 'POST', body: formData })).json();
}
