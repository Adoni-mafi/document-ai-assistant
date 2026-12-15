import path from 'node:path';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { storageFolder } from '../config.js';

const STORAGE_ROOT = storageFolder();

const ALLOWED_TYPES = new Set(['pdf', 'docx', 'pptx']);

function validateId(value, name) {
  if (
    typeof value !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(value)
  ) {
    throw new Error(`Invalid ${name}.`);
  }

  return value;
}

// Save one uploaded document to permanent local storage.
export async function saveFile(userId, documentId, type, buffer) {
  validateId(userId, 'user ID');
  validateId(documentId, 'document ID');

  const extension = String(type).toLowerCase();

  if (!ALLOWED_TYPES.has(extension)) {
    throw new Error('Unsupported file type.');
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Invalid or empty file.');
  }

  // Each user gets a separate directory.
  const userDirectory = path.join(STORAGE_ROOT, userId);

  await mkdir(userDirectory, { recursive: true });

  const filename = `${documentId}.${extension}`;
  const absolutePath = path.join(userDirectory, filename);

  // Prevent accidentally overwriting an existing document.
  await writeFile(absolutePath, buffer, { flag: 'wx' });

  // Store a portable relative path in the database.
  return `${userId}/${filename}`;
}

// Delete a previously saved document.
export async function deleteFile(storagePath) {
  if (typeof storagePath !== 'string' || !storagePath) {
    throw new Error('Invalid storage path.');
  }

  const segments = storagePath.replace(/\\/g, '/').split('/');

  if (
    segments.length !== 2 ||
    !/^[a-zA-Z0-9_-]+$/.test(segments[0]) ||
    !/^[a-zA-Z0-9_-]+\.(pdf|docx|pptx)$/.test(segments[1])
  ) {
    throw new Error('Invalid storage path.');
  }

  const absolutePath = path.resolve(STORAGE_ROOT, ...segments);

  // Ensure the resolved path stays inside the storage directory.
  if (!absolutePath.startsWith(`${STORAGE_ROOT}${path.sep}`)) {
    throw new Error('Storage path is outside the allowed directory.');
  }

  try {
    await unlink(absolutePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}