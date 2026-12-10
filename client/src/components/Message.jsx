import Markdown from 'react-markdown';

// Text from the AI or a document is never inserted as HTML. react-markdown
// ignores raw HTML, and images are switched off so that nothing in a document
// can make the browser load an outside address.
export default function Message({ message }) {
  const { role, text, pending, error, found, sources = [] } = message;

  if (role === 'user') {
    return <div className="message user"><p>{text}</p></div>;
  }

  return (
    <div className="message assistant">
      {found !== undefined && (
        <span className={found ? 'badge' : 'badge muted'}>
          {found ? 'From your document' : 'Not found in document'}
        </span>
      )}

      {pending && <p className="pending">{text}</p>}
      {error && <p className="error">Error: {text}</p>}
      {!pending && !error && <Markdown disallowedElements={['img']}>{text}</Markdown>}

      {sources.length > 0 && (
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
