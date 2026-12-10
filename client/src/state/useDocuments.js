import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../api/documents.js';
import { findProblem } from './fileRules.js';

// Remembered until this browser tab is closed. A database replaces this in Phase 4.
const STORAGE_KEY = 'docassist';

function loadSaved() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved?.documents)) throw new Error('nothing saved');

    // Anything that was still loading when the page closed cannot finish now
    const documents = saved.documents.map((doc) => ({
      ...doc,
      waiting: false,
      summaryStatus: doc.summaryStatus === 'loading' ? 'idle' : doc.summaryStatus,
      messages: doc.messages.map((message) =>
        message.pending
          ? { ...message, pending: false, error: true, text: 'The page was reloaded before the answer arrived.' }
          : message),
    }));
    return { documents, selectedId: saved.selectedId };
  } catch {
    return { documents: [], selectedId: null };
  }
}

// All the app's data and the actions that change it
export function useDocuments() {
  const [saved] = useState(loadSaved);
  const [documents, setDocuments] = useState(saved.documents);
  const [selectedId, setSelectedId] = useState(saved.selectedId);
  const [upload, setUpload] = useState(null); // { name, percent } while uploading
  const [error, setError] = useState('');
  const uploading = useRef(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ documents, selectedId }));
    } catch {
      // Storage full or blocked: the app still works, it just forgets on reload
    }
  }, [documents, selectedId]);

  // Change one document and leave the others alone
  const update = useCallback((id, change) => {
    setDocuments((list) => list.map((doc) => (doc.id === id ? { ...doc, ...change(doc) } : doc)));
  }, []);

  // The server no longer has this document (restarted, or unused for an hour)
  const forget = useCallback((id, message) => {
    setDocuments((list) => list.filter((doc) => doc.id !== id));
    setSelectedId((current) => (current === id ? null : current));
    if (message) setError(message);
  }, []);

  const expired = (name) => `The server no longer has ${name}. Please upload it again.`;

  // After a reload, check which saved documents the server still has
  useEffect(() => {
    for (const doc of saved.documents) {
      api.getDocument(doc.id).catch((problem) => {
        if (problem.status === 404) forget(doc.id, expired(doc.name));
      });
    }
  }, [saved, forget]);

  const loadSummary = useCallback(async (id, name) => {
    update(id, () => ({ summaryStatus: 'loading', summaryError: '' }));
    try {
      const summary = await api.getSummary(id);
      update(id, () => ({ summaryStatus: 'ready', summary }));
    } catch (problem) {
      if (problem.status === 404) return forget(id, expired(name));
      update(id, () => ({ summaryStatus: 'error', summaryError: problem.message }));
    }
  }, [update, forget]);

  const addFiles = useCallback(async (files) => {
    if (uploading.current || files.length === 0) return;
    if (files.length > 1) return setError('Please choose one file at a time.');

    const file = files[0];
    const problem = findProblem(file);
    if (problem) return setError(problem);

    uploading.current = true;
    setError('');
    setUpload({ name: file.name, percent: 0 });
    try {
      const details = await api.uploadDocument(file, (percent) => setUpload({ name: file.name, percent }));
      // The other documents are kept, so a failed upload never loses anything
      setDocuments((list) => [
        { ...details, summaryStatus: 'idle', summary: null, messages: [], waiting: false, chatId: 0 },
        ...list,
      ]);
      setSelectedId(details.id);
      loadSummary(details.id, details.name);
    } catch (failure) {
      setError(failure.message);
    } finally {
      uploading.current = false;
      setUpload(null);
    }
  }, [loadSummary]);

  async function remove(id) {
    try {
      await api.deleteDocument(id);
    } catch (problem) {
      if (problem.status !== 404) return setError(problem.message);
    }
    forget(id);
  }

  async function ask(doc, question) {
    const { id, chatId } = doc;
    const replyId = crypto.randomUUID();
    update(id, (current) => ({
      waiting: true,
      messages: [
        ...current.messages,
        { id: crypto.randomUUID(), role: 'user', text: question },
        { id: replyId, role: 'assistant', text: 'Searching the document...', pending: true },
      ],
    }));

    let result;
    try {
      const data = await api.askQuestion(id, question);
      result = { text: data.answer, found: data.found, sources: data.sources };
    } catch (problem) {
      if (problem.status === 404) return forget(id, expired(doc.name));
      result = { text: problem.message, error: true };
    }

    update(id, (current) => {
      // "New conversation" was pressed meanwhile, so ignore this late reply
      if (current.chatId !== chatId) return {};
      return {
        waiting: false,
        messages: current.messages.map((message) =>
          message.id === replyId ? { ...message, ...result, pending: false } : message),
      };
    });
  }

  const newConversation = (id) =>
    update(id, (current) => ({ messages: [], waiting: false, chatId: current.chatId + 1 }));

  return {
    documents,
    selected: documents.find((doc) => doc.id === selectedId) ?? null,
    select: setSelectedId,
    upload,
    error,
    clearError: () => setError(''),
    addFiles,
    remove,
    ask,
    newConversation,
    loadSummary,
  };
}
