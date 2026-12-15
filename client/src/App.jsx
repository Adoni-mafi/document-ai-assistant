import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import Sidebar from './components/Sidebar.jsx';
import AuthPage from './pages/AuthPage.jsx';
import ChatPage from './pages/ChatPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { useAuth } from './state/useAuth.js';
import { useWorkspace } from './state/useWorkspace.js';

export default function App() {
  const auth = useAuth();

  if (auth.user === undefined) return <p className="loading">Loading...</p>;

  if (!auth.user) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage key="login" mode="login" auth={auth} />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" auth={auth} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  // The key throws away everything on screen if a different user logs in
  return <Workspace key={auth.user.id} auth={auth} />;
}

function Workspace({ auth }) {
  const store = useWorkspace();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  if (pathname === '/login' || pathname === '/register') return <Navigate to="/" replace />;

  const chatPage = <ChatPage store={store} />;

  return (
    <div className="layout">
      <Sidebar store={store} auth={auth} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button
            type="button"
            className="menu-btn"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
            </svg>
          </button>
          <Title store={store} />
        </header>

        <Routes>
          <Route path="/" element={chatPage} />
          <Route path="/documents/:documentId" element={chatPage} />
          <Route path="/chats/:conversationId" element={chatPage} />
          <Route path="/settings" element={<SettingsPage user={auth.user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Title({ store }) {
  const { pathname } = useLocation();
  const [, section, id] = pathname.split('/');

  let title = 'Document AI Assistant';
  if (section === 'settings') title = 'Settings';
  if (section === 'documents') title = store.documents?.find((d) => d.id === id)?.name ?? title;
  if (section === 'chats') title = store.conversations.find((c) => c.id === id)?.title ?? title;
  return <h1>{title}</h1>;
}