import path from 'node:path';

const root = path.join(import.meta.dirname, '..');

// Private folder for the database and uploaded files. It is never served.
export function storageFolder() {
  return path.resolve(root, process.env.STORAGE_DIR || 'storage');
}

export function databaseUrl() {
  // Forward slashes also work on Windows
  return `file:${path.join(storageFolder(), 'app.db').replaceAll('\\', '/')}`;
}
