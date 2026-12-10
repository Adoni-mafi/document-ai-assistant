import { NavLink, useNavigate } from 'react-router';

export default function Sidebar({ store, open, onClose }) {
  const { documents, selected, select, remove, newConversation } = store;
  const navigate = useNavigate();

  // Go to the chat page and close the mobile menu
  function showChat(action) {
    action();
    navigate('/');
    onClose();
  }

  return (
    <aside className={open ? 'sidebar open' : 'sidebar'}>
      <p className="brand">📄 DocAssist</p>

      <button
        type="button"
        className="new-chat"
        disabled={!selected}
        onClick={() => showChat(() => newConversation(selected.id))}
      >
        + New conversation
      </button>

      <h2>Conversation history</h2>
      <p className="hint">Saved chats arrive with accounts (Phase 4).</p>

      <h2>Documents</h2>
      {documents.length === 0 && <p className="hint">No documents yet.</p>}
      <ul className="doc-list">
        {documents.map((doc) => (
          <li key={doc.id} className={doc.id === selected?.id ? 'active' : ''}>
            <button
              type="button"
              className="doc-name"
              aria-current={doc.id === selected?.id}
              title={doc.name}
              onClick={() => showChat(() => select(doc.id))}
            >
              {doc.name}
            </button>
            <button type="button" className="doc-remove" aria-label={`Remove ${doc.name}`} onClick={() => remove(doc.id)}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      {documents.length > 0 && (
        <button type="button" className="link-btn" onClick={() => showChat(() => select(null))}>
          + Add another document
        </button>
      )}

      <div className="sidebar-bottom">
        <NavLink to="/settings" onClick={onClose}>Settings</NavLink>
        <p className="hint">Profile and logout arrive in Phase 4.</p>
      </div>
    </aside>
  );
}
