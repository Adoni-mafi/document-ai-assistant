import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../api/server.js';
import { findProblem } from './fileRules.js';

// A chat that has no saved conversation yet is filed under its document
export const newThreadKey = (documentId) => `new:${documentId}`;

function attachPendingActions(messages, pendingActions = []) {
  if (!Array.isArray(pendingActions) || pendingActions.length === 0) return messages;
  const normalized = pendingActions.map((item) => ({
    ...item,
    id: item.pendingActionId ?? item.id,
    status: item.status ?? 'pending',
  }));
  const lastIndex = messages.length - 1;
  return messages.map((msg, index) =>
    index === lastIndex && msg.role === 'assistant'
      ? { ...msg, pendingActions: normalized }
      : msg,
  );
}

// The logged-in user's documents and chats. The database is the real store;
// this is only what is on screen.
export function useWorkspace() {
  const [documents, setDocuments] = useState(null); // null while loading
  const [conversations, setConversations] = useState([]);
  const [threads, setThreads] = useState({}); // messages for each open chat
  const [summaries, setSummaries] = useState({}); // loading or error, per document
  const [upload, setUpload] = useState(null);
  const [error, setError] = useState('');
  const uploading = useRef(false);

  useEffect(() => {
    Promise.all([api.listDocuments(), api.listConversations()])
      .then(([docs, chats]) => {
        setDocuments(docs);
        setConversations(chats);
      })
      .catch((problem) => {
        setDocuments([]);
        setError(problem.message);
      });
  }, []);

  const setThread = useCallback((key, change) => {
    setThreads((all) => ({ ...all, [key]: change(all[key] ?? { messages: [] }) }));
  }, []);

  const dropThread = useCallback((key) => {
    setThreads(({ [key]: removed, ...rest }) => rest);
  }, []);

  const loadSummary = useCallback(async (id) => {
    setSummaries((all) => ({ ...all, [id]: { loading: true } }));
    try {
      const summary = await api.getSummary(id);
      setDocuments((list) => list.map((doc) => (doc.id === id ? { ...doc, summary } : doc)));
      setSummaries((all) => ({ ...all, [id]: {} }));
    } catch (problem) {
      setSummaries((all) => ({ ...all, [id]: { error: problem.message } }));
    }
  }, []);

  // Returns the new document's id, or null if the upload did not happen
  async function addFiles(files) {
    if (uploading.current || files.length === 0) return null;
    const problem = files.length > 1 ? 'Please choose one file at a time.' : findProblem(files[0]);
    if (problem) {
      setError(problem);
      return null;
    }

    const [file] = files;
    uploading.current = true;
    setError('');
    setUpload({ name: file.name, percent: 0 });
    try {
      const details = await api.uploadDocument(file, (percent) => setUpload({ name: file.name, percent }));
      setDocuments((list) => [details, ...(list ?? [])]);
      loadSummary(details.id);
      return details.id;
    } catch (failure) {
      setError(failure.message);
      return null;
    } finally {
      uploading.current = false;
      setUpload(null);
    }
  }

  async function removeDocument(id) {
    try {
      await api.deleteDocument(id);
    } catch (problem) {
      if (problem.status !== 404) return setError(problem.message);
    }
    setDocuments((list) => list.filter((doc) => doc.id !== id));
    // Its chats stay, but they can no longer be continued
    setConversations((list) => list.map((chat) => (chat.documentId === id ? { ...chat, documentId: null } : chat)));
    dropThread(newThreadKey(id));
  }

  async function removeConversation(id) {
    try {
      await api.deleteConversation(id);
    } catch (problem) {
      if (problem.status !== 404) return setError(problem.message);
    }
    setConversations((list) => list.filter((chat) => chat.id !== id));
    dropThread(id);
  }

  const openConversation = useCallback(async (id) => {
    try {
      const { messages } = await api.getConversation(id);
      setThread(id, (thread) => (thread.waiting ? thread : { messages }));
    } catch (problem) {
      setThread(id, () => ({ messages: [], loadError: problem.message }));
    }
  }, [setThread]);

  // Returns the id of a newly created conversation, otherwise null
  async function ask({ conversationId, documentId, mode = 'chat' }, question) {
    const key = conversationId ?? newThreadKey(documentId);
    const asked = { id: crypto.randomUUID(), role: 'user', content: question };
    const waitingReply = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: mode === 'agent' ? 'Running agent tools...' : 'Searching the document...',
      pending: true,
    };
    setThread(key, (thread) => ({ messages: [...thread.messages, asked, waitingReply], waiting: true }));

    // Swap the two temporary messages for the real ones
    const finish = (thread, replacements) => ({
      messages: [
        ...thread.messages.filter((m) => m.id !== asked.id && m.id !== waitingReply.id),
        ...replacements,
      ],
      waiting: false,
    });

    try {
      if (conversationId) {
        const { messages, pendingActions } = await api.sendMessage(conversationId, question, mode);
        setThread(key, (thread) => finish(thread, attachPendingActions(messages, pendingActions)));
        setConversations((list) => {
          const chat = list.find((c) => c.id === conversationId);
          return chat ? [chat, ...list.filter((c) => c !== chat)] : list; // newest first
        });
        return null;
      }

      const { messages, pendingActions, ...chat } = await api.startConversation(documentId, question, mode);
      setConversations((list) => [chat, ...list]);
      setThread(chat.id, () => ({ messages: attachPendingActions(messages, pendingActions) }));
      dropThread(key);
      return chat.id;
    } catch (problem) {
      const failed = { ...waitingReply, content: problem.message, pending: false, error: true };
      setThread(key, (thread) => finish(thread, [asked, failed]));
      return null;
    }
  }

  async function resolveAction(threadKey, actionId, decision) {
    try {
      const response =
        decision === 'confirm'
          ? await api.confirmAction(actionId)
          : await api.cancelAction(actionId);

      const nextStatus = response?.status ?? (decision === 'confirm' ? 'confirmed' : 'cancelled');
      const gradedResult = response?.result ?? null;

      setThread(threadKey, (thread) => ({
        ...thread,
        messages: thread.messages.map((msg) =>
          msg.pendingActions?.length
            ? {
                ...msg,
                pendingActions: msg.pendingActions.map((act) =>
                  act.id === actionId
                    ? { ...act, status: nextStatus, gradedResult }
                    : act,
                ),
              }
            : msg,
        ),
      }));
    } catch (problem) {
      if (problem.status === 409 || problem.status === 410) {
        const fallbackStatus = problem.status === 410 ? 'expired' : 'resolved';
        setThread(threadKey, (thread) => ({
          ...thread,
          messages: thread.messages.map((msg) =>
            msg.pendingActions?.length
              ? {
                  ...msg,
                  pendingActions: msg.pendingActions.map((act) =>
                    act.id === actionId ? { ...act, status: fallbackStatus } : act,
                  ),
                }
              : msg,
          ),
        }));
      }
      setError(problem.message);
    }
  }

  return {
    documents,
    conversations,
    threads,
    summaries,
    upload,
    error,
    clearError: () => setError(''),
    addFiles,
    removeDocument,
    removeConversation,
    openConversation,
    dropThread,
    loadSummary,
    ask,
    resolveAction,
  };
}