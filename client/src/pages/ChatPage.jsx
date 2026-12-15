import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import Composer from '../components/Composer.jsx';
import Message from '../components/Message.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import UploadPanel from '../components/UploadPanel.jsx';
import { newThreadKey } from '../state/useWorkspace.js';

export default function ChatPage({ store }) {
  const { documents, conversations, threads, summaries, upload, error, clearError } = store;
  const params = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [dragging, setDragging] = useState(false);
  const bottom = useRef(null);
  const currentPath = useRef(pathname);
  currentPath.current = pathname; // lets a late reply see where the user is now

  // Which chat is this? The address says so.
  const { conversationId } = params;
  const conversation = conversations.find((c) => c.id === conversationId);
  const documentId = conversationId ? conversation?.documentId : params.documentId;
  const doc = documents?.find((d) => d.id === documentId);
  const key = conversationId ?? (documentId && newThreadKey(documentId));
  const thread = threads[key];
  const messages = thread?.messages ?? [];
  const waiting = thread?.waiting ?? false;

  const { openConversation } = store;
  useEffect(() => {
    if (conversationId && !threads[conversationId]) openConversation(conversationId);
  }, [conversationId, threads, openConversation]);

  // Keep the newest message in view
  useEffect(() => {
    if (messages.length > 0) bottom.current?.scrollIntoView({ block: 'end' });
  }, [key, messages.length, waiting]);

  // By default the browser opens a dropped file. Stop that everywhere.
  useEffect(() => {
    const stop = (event) => event.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  async function addFiles(files) {
    const from = pathname;
    const id = await store.addFiles(files);
    if (id && currentPath.current === from) navigate(`/documents/${id}`);
  }

  async function ask(question, agentMode) {
    const from = pathname;
    const created = await store.ask(
      { conversationId, documentId, mode: agentMode ? 'agent' : 'chat' },
      question,
    );
    if (created && currentPath.current === from) navigate(`/chats/${created}`, { replace: true });
  }

  const loading = documents === null;
  const showWelcome = !loading && !conversationId && !doc;
  const deletedDocument = conversation && !conversation.documentId;

  return (
    <div
      className={dragging ? 'chat dragging' : 'chat'}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        // Ignore moves between elements inside this area
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        addFiles([...event.dataTransfer.files]);
      }}
    >
      <div className="scroll">
        <div className="column">
          {error && (
            <div className="alert" role="alert">
              <span>{error}</span>
              <button type="button" className="link-btn" onClick={clearError}>Dismiss</button>
            </div>
          )}
          {loading && <p className="empty">Loading your documents...</p>}

          {showWelcome && (
            <section className="welcome">
              <h2>Welcome</h2>
              <p>Upload a document to get a summary, then ask questions about it. Answers show their sources.</p>
              <UploadPanel upload={upload} onFiles={addFiles} />
            </section>
          )}

          {!showWelcome && upload && <UploadPanel upload={upload} onFiles={addFiles} />}

          {doc && (
            <SummaryCard
              key={doc.id}
              doc={doc}
              state={summaries[doc.id]}
              startOpen={!conversationId}
              onLoad={() => store.loadSummary(doc.id)}
            />
          )}

          <div aria-live="polite">
            {doc && messages.length === 0 && !conversationId && <p className="empty">Ask a question about your document.</p>}
            {thread?.loadError && <p className="error">{thread.loadError}</p>}
            {messages.map((message) => (
              <Message
                key={message.id}
                message={message}
                onResolveAction={(actionId, decision) => store.resolveAction(key, actionId, decision)}
              />
            ))}
          </div>
          {deletedDocument && <p className="hint">The document for this chat was deleted, so it can only be read.</p>}
          <div ref={bottom} />
        </div>
      </div>

      <div className="column">
        <Composer key={key ?? 'none'} disabled={!doc || Boolean(conversationId && !thread)} waiting={waiting} onSend={ask} />
      </div>
    </div>
  );
}