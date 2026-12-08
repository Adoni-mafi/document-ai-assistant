// Everything that draws the summary section
const summaryText = document.getElementById('summary-text');
const keyPointsList = document.getElementById('key-points');
const topicsList = document.getElementById('topics');
const conceptsList = document.getElementById('concepts');

// textContent keeps AI and document text from being run as HTML
function makeElement(tag, text, className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function fillList(list, items, emptyMessage) {
  const rows = items.map((item) => makeElement('li', item));
  if (rows.length === 0) rows.push(makeElement('li', emptyMessage, 'empty'));
  list.replaceChildren(...rows);
}

function fillConcepts(concepts, emptyMessage) {
  const rows = concepts.flatMap(({ term, definition }) => [
    makeElement('dt', term),
    makeElement('dd', definition),
  ]);
  if (rows.length === 0) rows.push(makeElement('dt', emptyMessage, 'empty'));
  conceptsList.replaceChildren(...rows);
}

function showSummaryMessage(message) {
  summaryText.textContent = message;
  summaryText.className = 'empty';
}

function clearSummary() {
  showSummaryMessage('Upload a document to see its summary.');
  fillList(keyPointsList, [], 'No key points yet.');
  fillList(topicsList, [], 'No topics yet.');
  fillConcepts([], 'No concepts yet.');
}

async function loadSummary(documentId) {
  showSummaryMessage('Generating summary... this can take a little while.');
  try {
    const summary = await callServer(`/api/documents/${documentId}/summary`);
    summaryText.textContent = summary.executiveSummary;
    summaryText.className = '';
    fillList(keyPointsList, summary.keyPoints, 'None found.');
    fillList(topicsList, summary.topics, 'None found.');
    fillConcepts(summary.concepts, 'No definitions found in this document.');
  } catch (error) {
    showSummaryMessage(`Summary failed: ${error.message}`);
  }
}