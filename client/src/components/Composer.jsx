import { useState } from 'react';

export default function Composer({ disabled, waiting, onSend }) {
  const [question, setQuestion] = useState('');

  function submit(event) {
    event.preventDefault(); // do not reload the page
    const text = question.trim();
    if (!text || disabled || waiting) return;
    setQuestion('');
    onSend(text);
  }

  return (
    <div className="composer">
      <label className="switch" title="Agent Mode is built in Phase 5">
        <input type="checkbox" role="switch" disabled /> Agent Mode (coming in Phase 5)
      </label>
      <form onSubmit={submit}>
        <label htmlFor="question" className="visually-hidden">Your question</label>
        <input
          id="question"
          type="text"
          maxLength={500}
          autoComplete="off"
          placeholder={disabled ? 'Upload or select a document first' : 'Ask about your document'}
          value={question}
          disabled={disabled}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" disabled={disabled || waiting || !question.trim()}>
          {waiting ? 'Waiting...' : 'Send'}
        </button>
      </form>
    </div>
  );
}
