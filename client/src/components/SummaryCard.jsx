import { useEffect } from 'react';
import Markdown from 'react-markdown';

function resolveSummaryData(docSummary, stateSummary) {
  const candidate =
    docSummary && typeof docSummary === 'object'
      ? docSummary
      : stateSummary && typeof stateSummary === 'object'
        ? stateSummary
        : null;

  if (candidate) {
    return {
      executiveSummary:
        typeof candidate.executiveSummary === 'string'
          ? candidate.executiveSummary
          : typeof candidate.summary === 'string'
            ? candidate.summary
            : typeof candidate.text === 'string'
              ? candidate.text
              : typeof candidate.content === 'string'
                ? candidate.content
                : '',
      keyPoints: Array.isArray(candidate.keyPoints) ? candidate.keyPoints : [],
      topics: Array.isArray(candidate.topics) ? candidate.topics : [],
      concepts: Array.isArray(candidate.concepts) ? candidate.concepts : [],
    };
  }

  const rawText =
    typeof docSummary === 'string'
      ? docSummary
      : typeof stateSummary === 'string'
        ? stateSummary
        : '';

  return {
    executiveSummary: rawText,
    keyPoints: [],
    topics: [],
    concepts: [],
  };
}

export default function SummaryCard({ doc, state, startOpen = false, onLoad }) {
  useEffect(() => {
    if (!doc?.summary && !state?.loading && !state?.error && onLoad) {
      onLoad();
    }
  }, [doc?.id, doc?.summary, state?.loading, state?.error, onLoad]);

  const loading = Boolean(state?.loading);
  const { executiveSummary, keyPoints, topics, concepts } = resolveSummaryData(
    doc?.summary,
    state?.summary,
  );
  const hasContent =
    Boolean(executiveSummary.trim()) ||
    keyPoints.length > 0 ||
    topics.length > 0 ||
    concepts.length > 0;

  return (
    <details className="card" open={startOpen}>
      <summary>Document Summary — {doc?.name}</summary>
      {loading && <p className="pending">Generating or loading summary...</p>}
      {state?.error && <p className="error">{state.error}</p>}

      {!loading && !state?.error && hasContent && (
        <div>
          {executiveSummary && (
            <Markdown disallowedElements={['img']}>{executiveSummary}</Markdown>
          )}

          {keyPoints.length > 0 && (
            <>
              <h3>Key Points</h3>
              <ul>
                {keyPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </>
          )}

          {topics.length > 0 && (
            <>
              <h3>Topics</h3>
              <p>{topics.join(' • ')}</p>
            </>
          )}

          {concepts.length > 0 && (
            <>
              <h3>Key Concepts</h3>
              <dl>
                {concepts.map((item, index) => (
                  <div key={index}>
                    <dt>{item.term}</dt>
                    <dd>{item.definition}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </div>
      )}

      {!loading && !state?.error && !hasContent && (
        <p className="hint">No summary available yet for this document.</p>
      )}
    </details>
  );
}