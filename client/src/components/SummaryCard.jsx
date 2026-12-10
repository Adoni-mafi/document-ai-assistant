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

export default function SummaryCard({ doc, onRetry }) {
  const { characters, sectionCount, skipped, summaryStatus, summaryError, summary } = doc;

  return (
    <details className="card" open>
      <summary>Document summary</summary>
      <p className="hint">
        Read {characters} characters in {sectionCount} part(s).
        {skipped > 0 && ` ${skipped} part(s) had no readable text.`}
      </p>

      {summaryStatus === 'loading' && <p className="empty">Generating summary... this can take a little while.</p>}

      {summaryStatus === 'error' && <p className="error">Summary failed: {summaryError}</p>}
      {(summaryStatus === 'error' || summaryStatus === 'idle') && (
        <button type="button" onClick={onRetry}>
          {summaryStatus === 'error' ? 'Try again' : 'Generate summary'}
        </button>
      )}

      {summaryStatus === 'ready' && (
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
