// Every call to the Express server is in this one file.
// The login cookie is sent by the browser automatically; scripts cannot read it.

const NO_SERVER = 'Cannot reach the server. Is it running?';

// Set by useAuth: what to do when the server says the login has ended
let onLoggedOut = () => {};
export function whenLoggedOut(handler) {
  onLoggedOut = handler;
}

function apiError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Throws an Error with a readable message if the request fails
async function request(url, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw apiError(NO_SERVER);
  }

  if (response.status === 204) return null; // success with no content

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // A wrong password is also 401, but it does not end a session
    if (response.status === 401 && url !== '/api/auth/login') onLoggedOut();
    throw apiError(data.error || 'The request failed.', response.status);
  }
  return data;
}

// Accounts
export const getMe = () => request('/api/auth/me');
export const register = (details) => request('/api/auth/register', { method: 'POST', body: details });
export const login = (details) => request('/api/auth/login', { method: 'POST', body: details });
export const logout = () => request('/api/auth/logout', { method: 'POST' });

// Documents
export const listDocuments = () => request('/api/documents');
export const getSummary = (id) => request(`/api/documents/${id}/summary`);
export const deleteDocument = (id) => request(`/api/documents/${id}`, { method: 'DELETE' });

// Conversations
export const listConversations = () => request('/api/conversations');
export const getConversation = (id) => request(`/api/conversations/${id}`);
export const startConversation = (documentId, question, mode = 'chat') =>
  request('/api/conversations', { method: 'POST', body: { documentId, question, mode } });
export const sendMessage = (id, question, mode = 'chat') =>
  request(`/api/conversations/${id}/messages`, { method: 'POST', body: { question, mode } });
export const deleteConversation = (id) => request(`/api/conversations/${id}`, { method: 'DELETE' });

// Agent Actions
export const confirmAction = (actionId) =>
  request(`/api/actions/${actionId}/confirm`, { method: 'POST' });
export const cancelAction = (actionId) =>
  request(`/api/actions/${actionId}/cancel`, { method: 'POST' });

export const getHealth = () => request('/api/health');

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
      if (xhr.status === 401) onLoggedOut();
      reject(apiError(xhr.response?.error || 'The upload failed.', xhr.status));
    };
    xhr.onerror = () => reject(apiError(NO_SERVER));

    const form = new FormData();
    form.append('document', file); // the field name the server expects
    xhr.send(form);
  });
}