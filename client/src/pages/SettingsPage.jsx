import { useEffect, useState } from 'react';
import { getHealth } from '../api/documents.js';

export default function SettingsPage() {
  const [server, setServer] = useState('Checking...');

  useEffect(() => {
    getHealth()
      .then(() => setServer('Connected'))
      .catch((error) => setServer(error.message));
  }, []);

  return (
    <div className="scroll">
      <div className="column">
        <section className="card">
          <h2>Settings</h2>
          <p>Server: {server}</p>
          <p>Files: PDF, DOCX or PPTX, up to 10 MB. Questions: up to 500 characters.</p>
          <p>
            Documents are kept in the server's memory and removed after one unused hour or a restart.
            Chats are remembered until you close this browser tab.
          </p>
          <p>Document text is sent to Google. Do not upload private files.</p>
          <h3>Profile</h3>
          <p className="empty">Accounts arrive in Phase 4.</p>
        </section>
      </div>
    </div>
  );
}
