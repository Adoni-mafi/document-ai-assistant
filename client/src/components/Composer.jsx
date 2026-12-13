import { useState } from 'react';

export default function Composer({ disabled, waiting, onSend }) {
  const [question, setQuestion] = useState('');
  const [agentMode, setAgentMode] = useState(false);

  function submit(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || disabled || waiting) return;
    setQuestion('');
    onSend(text, agentMode);
  }

  return (
    <div className="composer">
      <div className="composer-bar">
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            checked={agentMode}
            disabled={disabled}
            onChange={(event) => setAgentMode(event.target.checked)}
          />
          <span>Agent Mode</span>
        </label>
        <span className="mode-hint">
          {agentMode
            ? 'Can run tools & ask confirmation before saving'
            : 'Grounded Q&A with document citations'}
        </span>
      </div>

      <form onSubmit={submit}>
        <label htmlFor="question" className="visually-hidden">Your question</label>
        <input
          id="question"
          type="text"
          maxLength={500}
          autoComplete="off"
          placeholder={
            disabled
              ? 'Upload or select a document first'
              : agentMode
                ? 'Ask the agent to search, quiz, or save results...'
                : 'Ask a question about your document...'
          }
          value={question}
          disabled={disabled}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" disabled={disabled || waiting || !question.trim()}>
          {waiting ? 'Thinking...' : 'Send'}
        </button>
      </form>
    </div>
  );
}