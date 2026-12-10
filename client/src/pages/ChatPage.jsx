import { useEffect, useRef, useState } from 'react';
import Composer from '../components/Composer.jsx';
import Message from '../components/Message.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import UploadPanel from '../components/UploadPanel.jsx';

export default function ChatPage({ store }) {
  const { selected, upload, error, clearError, addFiles, ask, loadSummary } = store;
  const [dragging, setDragging] = useState(false);
  const bottom = useRef(null);
  const messageCount = selected?.messages.length ?? 0;
  const waiting = selected?.waiting ?? false;

  // Keep the newest message in view
  useEffect(() => {
    if (messageCount > 0) bottom.current?.scrollIntoView({ block: 'end' });
  }, [selected?.id, messageCount, waiting]);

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

          {!selected && (
            <section className="welcome">
              <h2>Welcome</h2>
              <p>Upload a document to get a summary, then ask questions about it. Answers show their sources.</p>
              <UploadPanel upload={upload} onFiles={addFiles} />
            </section>
          )}

          {selected && (
            <>
              {upload && <UploadPanel upload={upload} onFiles={addFiles} />}
              <SummaryCard doc={selected} onRetry={() => loadSummary(selected.id, selected.name)} />
              <div aria-live="polite">
                {selected.messages.length === 0 && <p className="empty">Ask a question about your document.</p>}
                {selected.messages.map((message) => <Message key={message.id} message={message} />)}
              </div>
              <div ref={bottom} />
            </>
          )}
        </div>
      </div>

      <div className="column">
        <Composer
          key={selected?.id ?? 'none'}
          disabled={!selected}
          waiting={waiting}
          onSend={(question) => ask(selected, question)}
        />
      </div>
    </div>
  );
}
