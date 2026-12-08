// 1. Settings
const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'pptx'];
const MAX_SIZE_MB = 10;

// 2. Find the elements we need
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const statusText = document.getElementById('status');
const removeBtn = document.getElementById('remove-btn');

// 3. State: what the app currently remembers
let currentDocument = null; // { id, name, type, size } from the server
let busy = false;           // true while waiting for the server

// 4. Show a message to the user
function showStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.classList.toggle('error', isError);
}

// 5. Return an error message, or null if the file looks fine
function findProblem(file) {
  const extension = file.name.split('.').pop().toLowerCase();

  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return 'Unsupported file type. Choose a PDF, DOCX or PPTX file.';
  }
  if (file.size === 0) {
    return 'That file is empty.';
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return `That file is larger than ${MAX_SIZE_MB} MB.`;
  }
  return null;
}

// 6. Lock the controls while a request is running
function setBusy(value) {
  busy = value;
  fileInput.disabled = value;
  removeBtn.disabled = value || !currentDocument;
}

// 7. Send a request. Throws an Error with a readable message if it fails.
async function callServer(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }

  if (response.status === 204) return null; // success with no content

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'The request failed.');
    error.status = response.status;
    throw error;
  }
  return data;
}

// 8. Delete the current document on the server and forget it
async function removeCurrentDocument() {
  if (!currentDocument) return;
  try {
    await callServer(`/api/documents/${currentDocument.id}`, { method: 'DELETE' });
  } catch (error) {
    // 404 means the server no longer has it, which is fine
    if (error.status !== 404) throw error;
  }
  currentDocument = null;
  clearSummary();
  resetChat();
}

// 9. Check a file, then upload it
async function selectFile(file) {
  const problem = findProblem(file);
  if (problem) {
    fileInput.value = '';
    const kept = currentDocument ? ` Still using ${currentDocument.name}.` : '';
    showStatus(problem + kept, true);
    return;
  }

  setBusy(true);
  showStatus(`Uploading and reading ${file.name}...`);
  try {
    await removeCurrentDocument(); // one document at a time

    const formData = new FormData();
    formData.append('document', file); // same name the server expects
    currentDocument = await callServer('/api/documents/upload', {
      method: 'POST',
      body: formData,
    });

    const { name, sectionCount, characters, skipped } = currentDocument;
    let message = `Ready: ${name}. Read ${characters} characters in ${sectionCount} part(s).`;
    if (skipped) message += ` ${skipped} part(s) had no readable text.`;
    showStatus(message);
    enableChat(currentDocument.id);
    await loadSummary(currentDocument.id);
  } catch (error) {
    showStatus(error.message, true);
  } finally {
    fileInput.value = '';
    setBusy(false);
  }
}
// 10. Events: react to what the user does
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) selectFile(file);
});

removeBtn.addEventListener('click', async () => {
  setBusy(true);
  try {
    await removeCurrentDocument();
    showStatus('No document selected.');
  } catch (error) {
    showStatus(error.message, true);
  } finally {
    setBusy(false);
  }
});

// By default the browser opens a dropped file. Stop that everywhere.
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

dropZone.addEventListener('dragover', (event) => {
  event.preventDefault(); // tells the browser a drop is allowed here
  dropZone.classList.add('dragging');
});

dropZone.addEventListener('dragleave', (event) => {
  // Ignore moves between elements that are inside the box
  if (!dropZone.contains(event.relatedTarget)) {
    dropZone.classList.remove('dragging');
  }
});

dropZone.addEventListener('drop', (event) => {
  event.preventDefault();
  dropZone.classList.remove('dragging');

  const files = event.dataTransfer.files;
  console.log('Dropped files:', files.length, 'Busy:', busy); // temporary
  if (busy || files.length === 0) return;

  if (files.length > 1) {
    showStatus('Please drop one file at a time.', true);
    return;
  }
  selectFile(files[0]);
});

// The chat form has no behaviour yet, so stop it from reloading the page
document.getElementById('chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
});