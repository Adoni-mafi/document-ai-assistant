import { useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import Sidebar from './components/Sidebar.jsx';
import ChatPage from './pages/ChatPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { useDocuments } from './state/useDocuments.js';

export default function App() {
  // Kept here, above the pages, so changing page does not lose anything
  const store = useDocuments();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const title = pathname === '/settings' ? 'Settings' : store.selected?.name ?? 'Document AI Assistant';

  return (
    <div className="layout">
      <Sidebar store={store} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button type="button" className="menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            ☰
          </button>
          <h1>{title}</h1>
        </header>

        <Routes>
          <Route path="/" element={<ChatPage store={store} />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
