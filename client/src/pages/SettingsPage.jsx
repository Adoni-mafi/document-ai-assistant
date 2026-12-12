import { useEffect, useState } from 'react';
import { getHealth } from '../api/server.js';

export default function SettingsPage({ user }) {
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
          <h2>Profile</h2>
          <p>Name: {user.name}</p>
          <p>Email: {user.email}</p>
        </section>
        <section className="card">
          <h2>Settings</h2>
          <p>Server: {server}</p>
          <p>Files: PDF, DOCX or PPTX, up to 10 MB each, 20 documents. Questions: up to 500 characters.</p>
          <p>Your documents and chats are saved until you delete them.</p>
          <p>Document text is sent to Google. Do not upload private files.</p>
        </section>
      </div>
    </div>
  );
}
