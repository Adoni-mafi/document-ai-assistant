import { useId, useRef } from 'react';
import { ALLOWED_EXTENSIONS, MAX_SIZE_MB } from '../state/fileRules.js';

export default function UploadPanel({ upload, onFiles }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const busy = Boolean(upload?.busy);
  const acceptAttr = ALLOWED_EXTENSIONS.map((ext) => `.${ext.replace(/^\./, '')}`).join(',');
  const labelText = ALLOWED_EXTENSIONS.map((ext) => ext.toUpperCase()).join(', ');

  function handleChange(event) {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length > 0 && onFiles) {
      onFiles(files);
    }
  }

  return (
    <div className="drop-zone">
      <p>
        <strong>Upload a document</strong> to summarize, search, or generate quizzes
      </p>
      <label htmlFor={inputId}>
        Drag and drop files here, or choose ({labelText}) up to {MAX_SIZE_MB} MB
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple
        accept={acceptAttr}
        disabled={busy}
        onChange={handleChange}
      />
      {busy && (
        <div>
          <p className="hint">{upload.label || 'Uploading and processing document...'}</p>
          {typeof upload.progress === 'number' && (
            <progress max="100" value={Math.min(100, Math.max(0, upload.progress))} />
          )}
        </div>
      )}
      {upload?.error && <p className="error">{upload.error}</p>}
    </div>
  );
}