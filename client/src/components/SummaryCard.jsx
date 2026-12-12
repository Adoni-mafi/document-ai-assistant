import { useState } from 'react';

function List({ title, items }) {
  return (
    <>
      <h3>{title}</h3>
      {items.length === 0 ? <p className="empty">None found.</p> : (
        <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
      )}
    </>
  );
}

export default function SummaryCard({ doc, state = {}, startOpen, onLoad }) {
  const { characters, sectionCount, skipped, summary, status } = doc;
  const [open, setOpen] = useState(startOpen);

  return (
    <details className="card" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Document summary</summary>
      <p className="hint">
        Read {characters} characters in {sectionCount} part(s).
        {skipped > 0 && ` ${skipped} part(s) had no readable text.`}
      </p>

      {status === 'failed' && <p className="hint">Search indexing did not finish. It is tried again when you ask a question.</p>}
      {state.loading && <p className="empty">Generating summary... this can take a little while.</p>}
      {state.error && <p className="error">Summary failed: {state.error}</p>}
      {!summary && !state.loading && (
        <button type="button" onClick={onLoad}>{state.error ? 'Try again' : 'Generate summary'}</button>
      )}

      {summary && (
        <>
          <h3>Executive summary</h3>
          <p>{summary.executiveSummary}</p>
          <List title="Key points" items={summary.keyPoints} />
          <List title="Main topics" items={summary.topics} />
          <h3>Concepts and definitions</h3>
          {summary.concepts.length === 0 ? <p className="empty">No definitions found in this document.</p> : (
            <dl>
              {summary.concepts.map(({ term, definition }, index) => (
                <div key={index}>
                  <dt>{term}</dt>
                  <dd>{definition}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </details>
  );
}
