// Everything that runs the chat section
const messagesBox = document.getElementById('messages');
const chatForm = document.getElementById('chat-form');
const questionInput = document.getElementById('question');
const askBtn = document.getElementById('ask-btn');
const clearBtn = document.getElementById('clear-btn');

let chatDocumentId = null;
let chatVersion = 0; // changes on reset, so late replies are ignored
let waiting = false;

function updateChatControls() {
  const unavailable = !chatDocumentId || waiting;
  questionInput.disabled = unavailable;
  askBtn.disabled = unavailable;
  clearBtn.disabled = !chatDocumentId;
}

function showEmptyChat(text) {
  messagesBox.replaceChildren(makeElement('p', text, 'empty'));
}

function addMessage(text, kind) {
  messagesBox.querySelector('.empty')?.remove();
  const message = makeElement('div', '', `message ${kind}`);
  message.append(makeElement('p', text));
  messagesBox.append(message);
  messagesBox.scrollTop = messagesBox.scrollHeight;
  return message;
}

// Each source can be opened to read the exact passage
function showSources(message, sources) {
  if (sources.length === 0) return;
  message.append(makeElement('p', 'Sources (click to check):', 'sources'));

  for (const { ref, text } of sources) {
    const details = makeElement('details', '', 'sources');
    details.append(makeElement('summary', ref), makeElement('p', text));
    message.append(details);
  }
}

// Start fresh for the current document
function clearChat() {
  chatVersion += 1;
  waiting = false;
  showEmptyChat(chatDocumentId
    ? 'Ask a question about your document.'
    : 'Upload a document before asking questions.');
  questionInput.value = '';
  updateChatControls();
}

function enableChat(documentId) {
  chatDocumentId = documentId;
  clearChat();
}

function resetChat() {
  chatDocumentId = null;
  clearChat();
}

async function askQuestion(question) {
  const version = chatVersion;
  addMessage(question, 'user');
  const reply = addMessage('Searching the document...', 'assistant');
  waiting = true;
  updateChatControls();

  try {
    const data = await callServer(`/api/documents/${chatDocumentId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    if (version !== chatVersion) return; // chat was cleared meanwhile
    reply.firstChild.textContent = data.answer;
    showSources(reply, data.sources);
  } catch (error) {
    if (version !== chatVersion) return;
    reply.firstChild.textContent = `Error: ${error.message}`;
  }

  waiting = false;
  updateChatControls();
  messagesBox.scrollTop = messagesBox.scrollHeight;
  questionInput.focus();
}

chatForm.addEventListener('submit', (event) => {
  event.preventDefault(); // do not reload the page
  const question = questionInput.value.trim();
  if (!question || !chatDocumentId || waiting) return;
  questionInput.value = '';
  askQuestion(question);
});

clearBtn.addEventListener('click', clearChat);