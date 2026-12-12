// Starts a real copy of the app with its own temporary database
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import JSZip from 'jszip';

const root = path.join(import.meta.dirname, '..', '..');

// Apply the same migration files that "npm run db:setup" uses
export function createDatabase() {
  const storage = mkdtempSync(path.join(tmpdir(), 'docassist-'));
  const database = new Database(path.join(storage, 'app.db'));
  const migrations = path.join(root, 'prisma', 'migrations');
  for (const entry of readdirSync(migrations, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      database.exec(readFileSync(path.join(migrations, entry.name, 'migration.sql'), 'utf8'));
    }
  }
  database.close();
  return storage;
}

// With fakeAi, calls to Google are answered locally. Without it, there is no key.
export async function startApp({ port, storage = createDatabase(), fakeAi = false }) {
  const fake = pathToFileURL(path.join(import.meta.dirname, 'fake-gemini.js')).href;
  const server = spawn(process.execPath, [...(fakeAi ? ['--import', fake] : []), 'src/server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      STORAGE_DIR: storage,
      GEMINI_API_KEY: fakeAi ? 'fake' : '',
      GEMINI_MODEL: 'test-model',
      GEMINI_EMBEDDING_MODEL: 'test-embedding',
    },
  });

  let errors = '';
  server.stderr.on('data', (data) => { errors += data; });
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve); // it printed "Server running"
    server.once('exit', () => reject(new Error(`Server did not start:\n${errors}`)));
  });

  const stop = () => new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill();
  });
  return { base: `http://127.0.0.1:${port}`, storage, stop, remove: () => rmSync(storage, { recursive: true, force: true }) };
}

// A "browser" that remembers its own login cookie
export function client(base) {
  let cookie = '';
  async function call(url, { method = 'GET', body, form, headers = {} } = {}) {
    const response = await fetch(base + url, {
      method,
      headers: { ...(cookie && { cookie }), ...(body && { 'Content-Type': 'application/json' }), ...headers },
      body: form ?? (body && JSON.stringify(body)),
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null, setCookie };
  }

  call.register = (email) =>
    call('/api/auth/register', { method: 'POST', body: { name: 'Test', email, password: 'correct horse' } });
  call.upload = (content, name) => {
    const form = new FormData();
    form.append('document', new Blob([content]), name);
    return call('/api/documents/upload', { method: 'POST', form });
  };
  return call;
}

// Build a tiny one-slide presentation in memory
export async function makePptx(text) {
  const zip = new JSZip();
  zip.file('ppt/presentation.xml',
    '<p:presentation><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>');
  zip.file('ppt/_rels/presentation.xml.rels',
    '<Relationships><Relationship Id="rId1" Target="slides/slide1.xml"/></Relationships>');
  zip.file('ppt/slides/slide1.xml', `<p:sld><a:p><a:r><a:t>${text}</a:t></a:r></a:p></p:sld>`);
  return zip.generateAsync({ type: 'nodebuffer' });
}
