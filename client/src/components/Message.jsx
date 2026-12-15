import { useState } from 'react';
import Markdown from 'react-markdown';

// Text from the AI or a document is never inserted as HTML. react-markdown
// ignores raw HTML, and images are switched off so that nothing in a document
// can make the browser load an outside address.
export default function Message({ message, onResolveAction }) {
  const { role, content, pending, error, grounding, sources, toolActivity, pendingActions } = message;
  const [submittingId, setSubmittingId] = useState(null);

  if (role === 'user') {
    return (
      <div className="message user">
        <p>{content}</p>
      </div>
    );
  }

  async function handleAction(actionId, decision) {
    if (!actionId || submittingId || !onResolveAction) return;
    setSubmittingId(actionId);
    try {
      await onResolveAction(actionId, decision);
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="message assistant">
      {grounding && (
        <span className={grounding === 'document' ? 'badge' : 'badge muted'}>
          {grounding === 'document' ? 'From your document' : 'Not found in document'}
        </span>
      )}

      {pending && <p className="pending">{content}</p>}
      {error && <p className="error">Error: {content}</p>}
      {!pending && !error && <Markdown disallowedElements={['img']}>{content}</Markdown>}

      {toolActivity?.length > 0 && (
        <details className="sources">
          <summary>Agent steps ({toolActivity.length})</summary>
          <ul>
            {toolActivity.map((step, index) => (
              <li key={index}>{typeof step === 'string' ? step : (step?.label ?? step?.tool ?? 'Step')}</li>
            ))}
          </ul>
        </details>
      )}

      {pendingActions?.length > 0 && (
        <div className="actions">
          {pendingActions.map((action) => {
            const actionId = action.pendingActionId ?? action.id;
            const isPending = !action.status || action.status === 'pending';
            const isSubmitting = submittingId === actionId;

            return (
              <div key={actionId} className="action-card" role="region" aria-label="Pending action confirmation">
                <p>
                  <strong>Action:</strong> {action.tool ?? 'save_quiz_result'}
                </p>
                {action.quizId && <p>Quiz ID: {action.quizId}</p>}
                {action.gradedResult && (
                  <p>
                    Saved Score: {action.gradedResult.score} / {action.gradedResult.total}
                  </p>
                )}

                {isPending ? (
                  <div className="action-buttons">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleAction(actionId, 'confirm')}
                    >
                      {isSubmitting ? 'Saving...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={isSubmitting}
                      onClick={() => handleAction(actionId, 'cancel')}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <p className="status">Status: {action.status}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {sources?.length > 0 && (
        <div className="sources">
          <p>Sources (click to check):</p>
          {sources.map((source, index) => (
            <details key={index}>
              <summary>{source.ref}</summary>
              <p>{source.excerpt}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}