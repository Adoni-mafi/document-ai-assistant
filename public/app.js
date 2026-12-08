// 1. Settings
const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'pptx'];
const MAX_SIZE_MB = 10;

// 2. Find the elements we need
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const statusText = document.getElementById('status');
const removeBtn = document.getElementById('remove-btn');

// 3. State: what the app currently remembers
let selectedFile = null;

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

// 6. Forget the current file
function clearSelection() {
  selectedFile = null;
  fileInput.value = '';
  removeBtn.disabled = true;
}

// 7. Handle a file from either the picker or drag-and-drop
function selectFile(file) {
  const problem = findProblem(file);

  if (problem) {
    clearSelection();
    showStatus(problem, true);
    return;
  }

  selectedFile = file;
  removeBtn.disabled = false;
  const sizeKB = Math.ceil(file.size / 1024);
  showStatus(`Selected: ${file.name} (${sizeKB} KB). Not uploaded yet: the server comes later.`);
}

// 8. Events: react to what the user does
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) selectFile(file);
});

removeBtn.addEventListener('click', () => {
  clearSelection();
  showStatus('No document selected.');
});

// By default the browser opens a dropped file. Stop that everywhere.
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

dropZone.addEventListener('dragover', () => {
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
  if (files.length === 0) return;

  clearSelection();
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