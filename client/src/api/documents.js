// Every call to the Express server is in this one file.

const NO_SERVER = 'Cannot reach the server. Is it running?';

function apiError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Throws an Error with a readable message if the request fails
async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw apiError(NO_SERVER);
  }

  if (response.status === 204) return null; // success with no content

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw apiError(data.error || 'The request failed.', response.status);
  return data;
}

// fetch cannot report upload progress, so this one uses XMLHttpRequest
export function uploadDocument(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/documents/upload');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status === 201 && xhr.response) return resolve(xhr.response);
      reject(apiError(xhr.response?.error || 'The upload failed.', xhr.status));
    };
    xhr.onerror = () => reject(apiError(NO_SERVER));

    const form = new FormData();
    form.append('document', file); // the field name the server expects
    xhr.send(form);
  });
}

export const getDocument = (id) => request(`/api/documents/${id}`);

export const getSummary = (id) => request(`/api/documents/${id}/summary`);

export const deleteDocument = (id) => request(`/api/documents/${id}`, { method: 'DELETE' });

export const askQuestion = (id, question) =>
  request(`/api/documents/${id}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });

export const getHealth = () => request('/api/health');
