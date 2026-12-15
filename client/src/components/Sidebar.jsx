import { NavLink, useLocation, useNavigate } from 'react-router';
import { newThreadKey } from '../state/useWorkspace.js';

export default function Sidebar({ store, auth, open, onClose }) {
  const { documents, conversations, removeDocument, removeConversation, dropThread } = store;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [, section, id] = pathname.split('/');

  // The document behind what is on screen, if any
  const currentDocumentId = section === 'documents'
    ? id
    : conversations.find((c) => section === 'chats' && c.id === id)?.documentId;

  function newConversation() {
    if (currentDocumentId) dropThread(newThreadKey(currentDocumentId));
    navigate(currentDocumentId ? `/documents/${currentDocumentId}` : '/');
    onClose();
  }

  async function remove(kind, item, label) {
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    await (kind === 'documents' ? removeDocument(item) : removeConversation(item));
    if (section === kind && id === item) navigate('/');
  }

  const list = (kind, items, nameOf) => (
    <ul className="item-list">
      {items.map((item) => (
        <li key={item.id}>
          <NavLink to={`/${kind}/${item.id}`} title={nameOf(item)} onClick={onClose}>
            {nameOf(item)}
          </NavLink>
          <button
            type="button"
            aria-label={`Delete ${nameOf(item)}`}
            onClick={() => remove(kind, item.id, nameOf(item))}
          >
            &times;
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <aside className={open ? 'sidebar open' : 'sidebar'}>
      <p className="brand">
        <span className="brand-mark" aria-hidden="true">DA</span>
        <span>DocAssist</span>
      </p>
      <button type="button" className="new-chat" onClick={newConversation}>
        + New conversation
      </button>

      <h2>Conversation history</h2>
      {conversations.length === 0 && <p className="hint">Your chats are saved here.</p>}
      {list('chats', conversations, (chat) => chat.title)}

      <h2>Documents</h2>
      {documents?.length === 0 && <p className="hint">No documents yet.</p>}
      {list('documents', documents ?? [], (doc) => doc.name)}
      <NavLink to="/" end className="side-link" onClick={onClose}>
        + Upload a document
      </NavLink>

      <div className="sidebar-bottom">
        <p className="profile" title={auth.user.email}>{auth.user.name}</p>
        <NavLink to="/settings" className="side-link" onClick={onClose}>
          Settings
        </NavLink>
        <button
          type="button"
          className="side-link"
          onClick={async () => {
            try {
              await auth.logout();
              navigate('/login');
            } catch (error) {
              window.alert(error.message);
            }
          }}
        >
          Logout
        </button>
      </div>
    </aside>
  );
}